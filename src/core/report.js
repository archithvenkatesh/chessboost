/**
 * Opening report: turns a player's games into things to work on. Pure: games, evaluations and dates go in,
 * plain objects come out. Used by src/views/games.js.
 *
 *   gameLine(game)          every position of the opening phase of one game
 *   gameTree(games, color)  the player's own opening tree: what they played in each position and how it scored
 *   engineMistakes(...)     moves that lost real value according to Stockfish, in any opening, grouped over games
 *   fixList(...)            course deviations and engine mistakes in one list, the most costly first
 *   openingReport(...)      results and quality per opening and colour
 *   verdict(...)            the one-sentence summary
 *
 * Evaluations are a Map: position id (core/poskey.js) -> { cp, best } with cp from White's side and best in UCI.
 */
import { Chess } from './engine.js';
import { posHash } from './poskey.js';
import { uci } from './repertoire.js';

/** The opening phase: the first twelve moves of both sides. */
export const OPENING_PLIES = 24;
/** Losing this much (centipawns) in one move is a mistake worth fixing; under FINE the move is good enough. */
export const COSTLY = 100, FINE = 40;
const clamp = cp => Math.max(-1000, Math.min(1000, cp));
const sign = color => color === 'w' ? 1 : -1;

const lines = new WeakMap();
/** @returns {{ id, key, fen, san, uci, by }[]} One entry per position; the last one has no move when the phase ends there. */
export function gameLine(g) {
  if (lines.has(g)) return lines.get(g);
  const c = new Chess(), out = [];
  for (let i = 0; i <= OPENING_PLIES; i++) {
    const key = c.key(), p = { id: posHash(key), key, fen: c.fen(), san: null, uci: null, by: c.turn };
    const mv = i < OPENING_PLIES && g.moves[i] ? c.move(g.moves[i]) : null;
    if (mv) { p.san = mv.san; p.uci = uci(mv); }
    out.push(p);
    if (!mv) break;
  }
  lines.set(g, out);
  return out;
}

/** Sortable date of a game ("2026.12.14 18:03:11"). */
export const dateKey = g => `${g.headers.UTCDate || g.headers.Date || ''} ${g.headers.UTCTime || g.headers.EndTime || ''}`;

const tally = () => ({ n: 0, W: 0, D: 0, L: 0 });
const add = (t, res) => { t.n++; if (res === 'W' || res === 'D' || res === 'L') t[res]++; return t; };
/** Score in percent, or null without finished games. */
export const scoreOf = t => { const n = t.W + t.D + t.L; return n ? Math.round((t.W + t.D / 2) / n * 100) : null; };

/**
 * The player's own opening tree for one colour.
 * @returns {{ root: string, nodes: Map<string, { key, fen, n, moves: Map<string, object> }> }}
 */
export function gameTree(games, color) {
  const nodes = new Map();
  for (const g of games) {
    if (g.color !== color) continue;
    const seen = new Set();
    for (const p of gameLine(g)) {
      if (!nodes.has(p.key)) nodes.set(p.key, { key: p.key, id: p.id, fen: p.fen, turn: p.by, n: 0, moves: new Map() });
      const node = nodes.get(p.key);
      if (seen.has(p.key)) continue; // a repeated position counts once per game
      seen.add(p.key); node.n++;
      if (!p.san) continue;
      if (!node.moves.has(p.san)) node.moves.set(p.san, { san: p.san, uci: p.uci, games: [], ...tally() });
      const m = node.moves.get(p.san); m.games.push(g); add(m, g.res);
    }
  }
  return { root: new Chess().key(), nodes };
}

/** What the player's move number `i` cost, in centipawns (never negative), or null when a score is missing. */
export function lossAt(g, i, evals) {
  const L = gameLine(g), a = evals.get(L[i]?.id), b = evals.get(L[i + 1]?.id);
  if (!a || !b || !L[i].san) return null;
  return Math.max(0, sign(L[i].by) * (clamp(a.cp) - clamp(b.cp)));
}

/** The player's first costly move of a game: { i, loss, chance } (chance: the opponent had just blundered). */
export function firstMistake(g, evals) {
  const L = gameLine(g);
  for (let i = 0; i < L.length - 1; i++) {
    if (L[i].by !== g.color) continue;
    const loss = lossAt(g, i, evals);
    if (loss === null || loss < COSTLY) continue;
    const before = sign(g.color) * clamp(evals.get(L[i].id).cp);
    if (before < -250) return null; // the game had already gone wrong
    const gift = i > 0 ? lossAt(g, i - 1, evals) : 0;
    return { i, loss, chance: gift >= COSTLY && before >= COSTLY };
  }
  return null;
}

/** Costly moves over all games, grouped by position and move. */
export function engineMistakes(games, evals) {
  const by = new Map();
  for (const g of games) {
    const m = firstMistake(g, evals); if (!m) continue;
    const L = gameLine(g), p = L[m.i], k = p.key + '|' + p.san;
    if (!by.has(k)) by.set(k, { key: p.key, id: p.id, fen: p.fen, color: g.color, played: p.san, uci: p.uci, ply: m.i, loss: m.loss, chance: m.chance, best: evals.get(p.id).best, reply: evals.get(L[m.i + 1].id).best, after: L[m.i + 1].fen, sans: L.slice(0, m.i).map(x => x.san), games: [] });
    by.get(k).games.push(g);
  }
  return [...by.values()].filter(x => x.best && x.best !== x.uci);
}

/** Has the player answered this position well since the last time they got it wrong? */
export function isFixed(fix, games, evals) {
  const last = fix.games.map(dateKey).sort().at(-1);
  if (!last || !last.trim()) return false;
  const good = new Set(fix.good || []);
  const later = games.filter(g => g.color === fix.color && dateKey(g) > last).map(g => gameLine(g)).map(L => ({ L, i: L.findIndex(p => p.key === fix.key) })).filter(x => x.i >= 0 && x.L[x.i].san);
  if (!later.length) return false;
  return later.every(({ L, i }) => {
    if (good.has(L[i].san)) return true;
    const a = evals.get(L[i].id), b = evals.get(L[i + 1]?.id);
    return !!a && !!b && sign(fix.color) * (clamp(a.cp) - clamp(b.cp)) < FINE;
  });
}

/**
 * One ranked list of positions to fix.
 * @param {object} A       analyseGames() result; A.games must be the games in view.
 * @param {Map} evals
 * @param {object} practised  { [positionId]: time } positions the player has drilled since.
 */
export function fixList(A, evals, practised = {}) {
  const byHeaders = new Map(A.games.map(g => [g.headers, g])), out = [], have = new Set();
  for (const d of A.deviations) {
    const e = d.expected[0], games = d.games.map(h => byHeaders.get(h)).filter(Boolean);
    if (!e || !games.length) continue;
    const loss = lossAt(games[0], d.ply, evals);
    const L = gameLine(games[0]);
    have.add(d.key + '|' + d.played);
    out.push({ kind: 'course', key: d.key, id: posHash(d.key), fen: e.node.fen, color: d.color, played: d.played, uci: d.uci, ply: d.ply, loss, best: e.edge.uci, bestSan: e.edge.san, reply: evals.get(L[d.ply + 1]?.id)?.best || null, after: L[d.ply + 1]?.fen, sans: d.sans, games, d, good: [e.edge.san, ...(e.node.alts?.keys?.() || [])] });
  }
  for (const m of engineMistakes(A.games, evals)) {
    if (have.has(m.key + '|' + m.played)) continue;
    const c = new Chess(m.fen), L = c.moves(), mv = L.find(x => uci(x) === m.best);
    if (!mv) continue;
    const san = c.san(mv, L);
    out.push({ kind: 'engine', ...m, bestSan: san, good: [san] });
  }
  const all = A.all || A.games;
  for (const f of out) {
    f.results = f.games.reduce((t, g) => add(t, g.res), tally());
    f.severity = f.loss === null ? 'unknown' : f.loss >= 200 ? 'blunder' : f.loss >= COSTLY ? 'mistake' : f.loss >= FINE ? 'inaccuracy' : 'fine';
    f.state = isFixed(f, all, evals) ? 'fixed' : practised[f.id] ? 'practised' : 'open';
    f.weight = f.games.length * (30 + Math.min(500, f.loss ?? 80)) + f.results.L * 60;
    if (f.severity === 'fine') f.weight *= 0.2;
    if (f.state === 'fixed') f.weight *= 0.01; else if (f.state === 'practised') f.weight *= 0.3;
  }
  return out.sort((a, b) => b.weight - a.weight || a.ply - b.ply);
}

/** How the player stood when the opening ended (centipawns, from their side), or null without a score. */
export function outcome(g, evals) {
  const L = gameLine(g);
  for (let i = L.length - 1; i >= 10; i--) { const e = evals.get(L[i].id); if (e) return sign(g.color) * clamp(e.cp); }
  return null;
}
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
export const band = cp => cp === null ? 'unknown' : cp >= 50 ? 'better' : cp <= -50 ? 'worse' : 'level';

/** "Sicilian Defense: Alapin Variation" rather than every sub-variation. */
export function groupName(nm) { const [fam, rest = ''] = nm.name.split(/:\s*/, 2); const v = rest.split(',')[0]; return v ? `${fam}: ${v}` : fam; }

/** Results per opening and colour, the most played first. */
export function openingReport(games, evals, courseOf = () => null) {
  const by = new Map();
  for (const g of games) {
    const name = g.named ? groupName(g.named) : g.opening, k = g.color + '|' + name;
    if (!by.has(k)) by.set(k, { name, color: g.color, games: [], left: 0, course: null, ...tally() });
    const o = by.get(k); o.games.push(g); add(o, g.res);
    if (g.status === 'you') o.left++;
    o.course ||= courseOf(g);
  }
  return [...by.values()].map(o => {
    const out = o.games.map(g => outcome(g, evals)).filter(x => x !== null);
    return { ...o, score: scoreOf(o), out: median(out), band: band(median(out)) };
  }).sort((a, b) => b.n - a.n || (a.score ?? 50) - (b.score ?? 50));
}

/** Per-colour totals and the headline. */
export function verdict(games, evals) {
  const side = color => {
    const gs = games.filter(g => g.color === color), t = gs.reduce((a, g) => add(a, g.res), tally());
    const out = median(gs.map(g => outcome(g, evals)).filter(x => x !== null));
    const slips = gs.filter(g => firstMistake(g, evals)).length;
    return { color, ...t, score: scoreOf(t), out, band: band(out), clean: gs.length ? Math.round((1 - slips / gs.length) * 100) : null };
  };
  const w = side('w'), b = side('b'), name = { w: 'White', b: 'Black' };
  const known = [w, b].filter(s => s.n >= 3 && s.out !== null);
  let tone = 'unknown', title = 'Your opening report', text = 'More games give a clearer picture.';
  if (known.length) {
    const worst = known.reduce((a, s) => s.out < a.out ? s : a), all = known.reduce((a, s) => ({ W: a.W + s.W, D: a.D + s.D, L: a.L + s.L }), { W: 0, D: 0, L: 0 }), sc = scoreOf(all);
    if (worst.band === 'worse') { tone = 'bad'; title = `Your openings as ${name[worst.color]} need work`; text = `You usually come out of the opening worse as ${name[worst.color]}. Start with the positions below: they cost you the most.`; }
    else if (known.some(s => s.clean !== null && s.clean < 50)) { tone = 'warn'; title = 'Good positions, but costly slips'; text = 'You usually reach a playable position, but one early move often gives it away. The positions below are where it happens.'; }
    else if (sc !== null && sc < 45) { tone = 'warn'; title = 'Your openings hold up. The games slip later'; text = 'You come out of the opening on level terms or better, so most points are lost in the middlegame and endgame. Keep your lines fresh and look there next.'; }
    else { tone = 'good'; title = 'Your openings are working'; text = 'You usually come out of the opening level or better. Tidy up the positions below to get even more from it.'; }
  }
  return { w, b, tone, title, text };
}
