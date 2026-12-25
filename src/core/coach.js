/**
 * The coach: reads whole games and says where a player gives points away. Pure: games, engine scores and dates go in,
 * plain objects come out. Used by src/views/coach.js and Home.
 *
 *   readGames(games, io)      scores every position of every game, one game after another (the engine is passed in)
 *   costly(game, evals)       every costly move of one game, for both players, each in one area
 *   assess(games, evals)      what each area cost the player, next to what it cost the players they met
 *   examples(games, evals)    positions from those games worth practising, the most costly first
 *   confirm(example, engine)  checks one example again, deeper, before anyone is asked to learn from it
 *   goals(rating), planToday(...)  the next round ratings, and what to do today
 *
 * The yardstick is the opponent. Both players of a game are rated about the same, so whatever a player loses more of
 * than the people they meet is worth training. Nothing here predicts a rating.
 *
 * A game is worth one point. A move that takes the expected result from 0.6 to 0.4 costs 0.2 points. The curve from
 * engine score to expected result and the sizes of a slip, a mistake and a blunder are the ones Lichess uses.
 */
import { Chess } from './engine.js';
import { posHash } from './poskey.js';
import { uci } from './repertoire.js';
import { OPENING_PLIES, dateKey } from './report.js';
import { material, settle } from './verify.js';
import { explainWrong } from './why.js';
import { pass, pointOf, replyAims } from './point.js';

export const SLIP = .05, MISTAKE = .1, BLUNDER = .15;
/** From here a position counts as won, and below LOST there is little left to lose. */
export const WON = .8, LOST = .25;
/** The areas, in the order they appear before anything is known. */
export const AREAS = ['opening', 'blunder', 'gift', 'ahead', 'quiet', 'clock'];

/** What White can expect from a position, 0 to 1. */
export const chance = cp => 1 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, cp))));
export const chanceOf = (cp, color) => color === 'w' ? chance(cp) : 1 - chance(cp);
const other = c => c === 'w' ? 'b' : 'w';
const round = n => Math.round(n * 10) / 10;

const lines = new WeakMap();
/** Every position of a game: { id, fen, san, uci, by, left }. The last one has no move. `left`: seconds on the mover's clock before the move, or null. */
export function wholeGame(g) {
  if (lines.has(g)) return lines.get(g);
  const c = new Chess(), out = [], base = baseTime(g.headers);
  for (let i = 0; i <= g.moves.length; i++) {
    const p = { id: posHash(c.key()), fen: c.fen(), san: null, uci: null, by: c.turn, left: g.clocks ? (i < 2 ? base : g.clocks[i - 2]) : null };
    const mv = g.moves[i] ? c.move(g.moves[i]) : null;
    if (mv) { p.san = mv.san; p.uci = uci(mv); }
    out.push(p);
    if (!mv) break;
  }
  lines.set(g, out);
  return out;
}

/** Starting time in seconds, or null for daily games and unknown time controls. */
export function baseTime(h) { const m = /^(\d+)(?:\+\d+)?$/.exec(h.TimeControl || ''); return m ? +m[1] : null; }
/** Below this many seconds the clock decides more than the position: a tenth of the starting time, 6 to 60 seconds. */
export const lowTime = base => Math.max(6, Math.min(60, base / 10));
/** Who lost this game on time ('w', 'b') or null. */
export function flagged(h) { return !/won on time|time forfeit/i.test(h.Termination || '') ? null : h.Result === '1-0' ? 'b' : h.Result === '0-1' ? 'w' : null; }

/**
 * Scores the positions of whole games. Known positions come from `evals` and the explorer, the rest from the engine.
 * Once a game is decided and ends that way, the rest of it is skipped.
 * @param {object[]} games  analyseGames().games
 * @param {object} io
 * @param {Map} io.evals    Filled in place: position id -> { cp, best }.
 * @param {(fen: string) => Promise<{cp:number, best:string}|null>} io.engine
 * @param {(fen: string) => Promise<{cp:number, best:string}|null>} [io.lookup]
 * @param {(g: object, i: number, k: number) => (Promise|void)} [io.onMove]  Position i of game number k is scored. Waits for a promise.
 * @param {(g: object, k: number) => void} [io.onGame]
 * @param {() => boolean} [io.stopped]
 * @param {() => boolean} [io.late]  True once it has taken long enough: finish the current game and stop.
 * @returns {Promise<object[]>} the games that were read
 */
export async function readGames(games, { evals, engine, lookup, onMove, onGame, stopped = () => false, late = () => false }) {
  const read = [];
  for (let k = 0; k < games.length; k++) {
    const g = games[k], L = wholeGame(g), winner = g.headers.Result === '1-0' ? 'w' : g.headers.Result === '0-1' ? 'b' : null;
    let sure = 0;
    for (let i = 1; i < L.length; i++) {
      let e = evals.get(L[i].id);
      if (!e) {
        e = (i <= OPENING_PLIES && lookup ? await lookup(L[i].fen) : null) || await engine(L[i].fen);
        if (stopped()) return read;
        if (!e) return read; // no engine: report what we have
        evals.set(L[i].id, e);
      }
      const wait = onMove?.(g, i, k); if (wait) { await wait; if (stopped()) return read; }
      sure = winner && chanceOf(e.cp, winner) > .96 ? sure + 1 : 0;
      if (sure > 5 && i >= OPENING_PLIES) break;
    }
    read.push(g); onGame?.(g, k);
    if (late()) break;
  }
  return read;
}

/** What the move at `i` cost the player who made it, in points, or null when a score is missing. */
export function costAt(g, i, evals) {
  const L = wholeGame(g), a = evals.get(L[i]?.id), b = evals.get(L[i + 1]?.id);
  if (!a || !b || !L[i].san) return null;
  return Math.max(0, chanceOf(a.cp, L[i].by) - chanceOf(b.cp, L[i].by));
}

/**
 * Every costly move of a game, for both players: { i, by, cost, was, area }. A move belongs to one area:
 *   opening  the first twelve moves
 *   clock    made with hardly any time left
 *   gift     the opponent had just gone wrong, and this lets them off
 *   ahead    a won position that is no longer won
 *   blunder  any other big mistake
 *   quiet    a small slip with nothing special going on
 * Moves in positions that were already lost, or that stay won, are left out: they change nothing.
 */
export function costly(g, evals) {
  const L = wholeGame(g), base = baseTime(g.headers), out = [];
  let before = 0;
  for (let i = 1; i < L.length - 1; i++) {
    const cost = costAt(g, i, evals);
    if (cost === null) { before = 0; continue; }
    const p = L[i], was = chanceOf(evals.get(p.id).cp, p.by);
    if (cost >= SLIP && was >= LOST && was - cost < WON) {
      const area = i < OPENING_PLIES ? 'opening' : base && p.left !== null && p.left < lowTime(base) ? 'clock'
        : before >= MISTAKE && cost >= MISTAKE * .8 ? 'gift' : was >= WON ? 'ahead' : cost >= BLUNDER ? 'blunder' : 'quiet';
      out.push({ i, by: p.by, cost, was, area });
    }
    before = cost;
  }
  return out;
}

const elo = (h, color) => { const n = parseInt(h[color === 'w' ? 'WhiteElo' : 'BlackElo'], 10); return n > 0 ? n : null; };
const mean = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;

/** How the player stands after the opening, 0 to 1, or null when the game was over before that or is not scored. */
export function afterOpening(g, evals) {
  const L = wholeGame(g), e = L.length > OPENING_PLIES ? evals.get(L[OPENING_PLIES].id) : null;
  return e ? chanceOf(e.cp, g.color) : null;
}

/**
 * The report. Every area has `you` and `them`: the points given away there by the player and by the opponents in the
 * same games, and the facts behind it. The area that costs most, compared with the opponents, comes first.
 * @param {object[]} games  The games that were read, newest first.
 */
export function assess(games, evals) {
  const blank = () => ({ cost: 0, n: 0 }), sides = {}, tally = { W: 0, D: 0, L: 0 };
  for (const s of ['you', 'them']) sides[s] = { ...Object.fromEntries(AREAS.map(k => [k, blank()])), worse: 0, offered: 0, missed: 0, had: 0, kept: 0, flags: 0 };
  let opened = 0, timed = false;
  for (const g of games) {
    const L = wholeGame(g), who = c => sides[c === g.color ? 'you' : 'them'], C = costly(g, evals);
    if (g.res in tally) tally[g.res]++;
    if (g.clocks && baseTime(g.headers)) timed = true;
    for (const m of C) { const a = who(m.by)[m.area]; a.cost += m.cost; a.n++; }
    const after = afterOpening(g, evals);
    if (after !== null) { opened++; if (after <= .4) sides.you.worse++; else if (after >= .6) sides.them.worse++; }
    // Chances handed over after the opening, and the ones let go.
    for (let i = OPENING_PLIES; i < L.length - 2; i++) {
      const gift = costAt(g, i, evals), answer = costAt(g, i + 1, evals);
      if (gift === null || answer === null || gift < MISTAKE) continue;
      const s = who(L[i + 1].by); s.offered++; if (answer >= MISTAKE * .8) s.missed++;
    }
    // Won positions: still won after one's own move, so not a chance that came and went.
    for (const c of ['w', 'b']) {
      const held = L.some((p, i) => i >= OPENING_PLIES && i < L.length - 1 && p.by === c && evals.has(L[i + 1].id) && chanceOf(evals.get(L[i + 1].id).cp, c) >= .85);
      if (!held) continue;
      const s = who(c); s.had++; if (g.headers.Result === (c === 'w' ? '1-0' : '0-1')) s.kept++;
    }
    // Lost on time: what the position was still worth is gone as well.
    const f = flagged(g.headers);
    if (f) { const s = who(f), last = [...L].reverse().find(p => evals.has(p.id)); s.flags++; if (last) s.clock.cost += chanceOf(evals.get(last.id).cp, f); }
  }
  const areas = AREAS.filter(k => k !== 'clock' || timed).map(k => {
    const y = sides.you, t = sides.them, a = { k, you: round(y[k].cost), them: round(t[k].cost), n: y[k].n, nThem: t[k].n };
    if (k === 'opening') Object.assign(a, { worse: y.worse, worseThem: t.worse, of: opened });
    if (k === 'gift') Object.assign(a, { offered: y.offered, missed: y.missed, offeredThem: t.offered, missedThem: t.missed });
    if (k === 'ahead') Object.assign(a, { had: y.had, kept: y.kept, hadThem: t.had, keptThem: t.kept });
    if (k === 'clock') Object.assign(a, { flags: y.flags, flagsThem: t.flags });
    const gap = y[k].cost - t[k].cost, sure = Math.max(.5, t[k].cost * .15);
    a.tone = gap >= sure ? 'worse' : gap <= -sure ? 'better' : 'same';
    a.rank = y[k].cost + Math.max(-y[k].cost / 2, gap);
    return a;
  }).sort((a, b) => b.rank - a.rank);
  const mine = games.map(g => elo(g.headers, g.color)).filter(Boolean);
  return { games: games.length, ...tally, rating: mine[0] || null, ratings: mine.slice().reverse(), vs: mean(games.map(g => elo(g.headers, other(g.color))).filter(Boolean)), areas };
}

/** A game the player was winning at this point and did not win: worth playing out again. */
export const slipped = m => m.was >= WON && m.res !== 'W';

const sanOf = (fen, u) => { const c = new Chess(fen), l = c.moves(), m = l.find(x => uci(x) === u); return m ? c.san(m, l) : ''; };

/**
 * Positions from the player's own games where another move was much better, the most telling first, one per position.
 * `was` is what the player could expect before the move, `cost` what it threw away.
 * They have everything a drill needs, so they can be saved with the report.
 */
export function examples(games, evals, max = 30) {
  const out = [], seen = new Set();
  games.forEach((g, k) => {
    const L = wholeGame(g);
    for (const m of costly(g, evals)) {
      const p = L[m.i], a = evals.get(p.id), b = evals.get(L[m.i + 1].id);
      if (m.by !== g.color || !a.best || a.best === p.uci || seen.has(p.id)) continue;
      seen.add(p.id);
      const bestSan = sanOf(p.fen, a.best); if (!bestSan) continue;
      const h = g.headers;
      out.push({ id: p.id, area: m.area, fen: p.fen, color: g.color, played: p.san, uci: p.uci, ply: m.i, best: a.best, bestSan, after: L[m.i + 1].fen, reply: b.best || '',
        cost: Math.round(m.cost * 100) / 100, was: Math.round(m.was * 100) / 100, loss: Math.round(Math.abs(Math.max(-1000, Math.min(1000, a.cp)) - Math.max(-1000, Math.min(1000, b.cp)))), gift: m.area === 'gift',
        sans: L.slice(0, m.i).map(x => x.san), name: g.named?.name || g.opening || '', vs: g.opponent || '', res: g.res, day: dateKey(g).slice(0, 10).replaceAll('.', '-'), age: k, link: /^https:/.test(h.Link || h.Site || '') ? (h.Link || h.Site) : '' });
    }
  });
  // A huge swing is often a freak of one game. A position that was still a game teaches more, and so does a recent one.
  const worth = m => Math.min(m.cost, .4) - (m.was > .9 ? .2 : m.was > .8 && m.area !== 'ahead' ? .1 : 0) + (slipped(m) ? .15 : 0) - (m.area === 'opening' ? m.ply * .008 : 0) - (m.bestSan.includes('=') ? .15 : 0) - m.age * .004;
  return out.sort((a, b) => worth(b) - worth(a)).slice(0, max);
}

/** The best move at `fen`, and whether it is the only good one: nothing else comes within 0.07 points of it. */
async function onlyMove(fen, color, engine, first) {
  const a = first || await engine(fen); if (!a?.best) return null;
  const b = await engine(fen, a.best);
  return { best: a.best, only: !b || chanceOf(a.cp, color) - chanceOf(b.cp, color) >= .07 };
}
const after = (fen, u) => { const c = new Chess(fen), m = c.moves().find(x => uci(x) === u); if (!m) return null; c.move({ from: m.from, to: m.to, promo: m.promo }); return c.gameOver() ? null : c.fen(); };

/**
 * What the side that has just moved (`color`) is up to: its next move if the other side did nothing, when that is worth a
 * mistake or more. For threats that a search of captures does not see. `cp` is the score of the position at `fen`.
 */
async function upTo(fen, color, cp, engine) {
  const idle = fen && pass(fen), t = idle && await engine(idle); if (!t?.best) return '';
  return chanceOf(t.cp, color) - chanceOf(cp, color) >= MISTAKE || (t.cp - cp) * (color === 'w' ? 1 : -1) >= 300 ? sanOf(idle, t.best) : '';
}
const SIZE = 'pnbrqk';
/** A better move that seems to give something away: the capture that looks strong against it, and the answer. ['exf4', 'Qe1#'] or null. */
async function baitOf(fen, san, color, was, engine) {
  const c = new Chess(fen), now = material(c, color), m = c.move(san); if (!m) return null;
  const legal = c.moves(), take = legal.filter(x => x.captured && x.to === m.to).sort((x, y) => SIZE.indexOf(x.piece.toLowerCase()) - SIZE.indexOf(y.piece.toLowerCase()))[0];
  if (!take || settle(c.fen(), color, 1) > now - 1) return null;
  const s = c.san(take, legal); c.move(s);
  const r = c.gameOver() ? null : await engine(c.fen()), answer = r?.best ? sanOf(c.fen(), r.best) : '';
  return /[x+#]/.test(answer) && chanceOf(r.cp, color) >= was - SLIP ? [s, answer] : null;
}

/**
 * Looks at one example again, deeper, and at the best move without its first choice. Returns the corrected example, or
 * null when the move was not so bad after all. `only` is true when nothing else is nearly as good, so it makes a fair
 * drill. `line` is what to play: the move, and the reply and next move as well when that one is the only good move too.
 *
 * It also finds out what to say when the board alone does not explain it (core/point.js): `next` is what the reply to the
 * bad move threatens, `goal` what the better move threatens; `trick` and `bait` are the captures that those two seem to
 * allow, with the answer to them.
 * @param {(fen: string, not?: string) => Promise<{cp:number, best:string}|null>} engine  `not`: a move to leave out.
 */
export async function confirm(m, engine) {
  const a = await engine(m.fen), b = await engine(m.after);
  if (!a?.best || !b || a.best === m.uci) return null;
  const was = chanceOf(a.cp, m.color), cost = was - chanceOf(b.cp, m.color);
  if (cost < SLIP) return null;
  const { only } = await onlyMove(m.fen, m.color, engine, a), line = [a.best], good = after(m.fen, a.best);
  const answer = only && good && await engine(good), then = answer?.best && after(good, answer.best), more = then && await onlyMove(then, m.color, engine);
  if (more?.only) line.push(answer.best, more.best);
  const bestSan = sanOf(m.fen, a.best), reply = b.best || m.reply, them = other(m.color), words = {};
  if (!/^(mate|loses)$/.test(explainWrong(m.fen, m.played, bestSan)?.kind)) {
    words.trick = await baitOf(m.after, sanOf(m.after, reply), them, chanceOf(b.cp, them), engine);
    const then = after(m.after, reply), taken = then && new Chess(then).moves().some(x => x.captured && uci(x).slice(2, 4) === reply.slice(2, 4));
    if (!words.trick && !taken && replyAims(m.after, sanOf(m.after, reply)).weak) words.next = await upTo(then, them, b.cp, engine);
  }
  words.bait = await baitOf(m.fen, bestSan, m.color, was, engine);
  if (!words.bait && !pointOf(m.fen, bestSan)) words.goal = await upTo(good, m.color, a.cp, engine);
  for (const k in words) if (!words[k]) delete words[k];
  return { ...m, best: a.best, bestSan, reply, cost: Math.round(cost * 100) / 100, was: Math.round(was * 100) / 100, loss: Math.round(Math.abs(Math.max(-1000, Math.min(1000, a.cp)) - Math.max(-1000, Math.min(1000, b.cp)))), only, line, ...words };
}

/** The next three round ratings to aim for: at least 20 points away, a hundred apart. */
export function goals(rating) { const first = Math.ceil((rating + 20) / 100) * 100; return [first, first + 100, first + 200]; }

/** Are the first two areas so close that naming one of them would say too much? Twenty games do not settle a small gap. */
export const level = areas => areas.length > 1 && areas[0].rank > 0 && areas[1].rank >= areas[0].rank * .88;

/** How the player's own guess compares with the games: 'right', 'second', 'wrong' or '' without a guess. */
export function guess(picks, areas) {
  if (!picks?.length) return '';
  if (picks.includes(areas[0]?.k)) return 'right';
  return picks.includes(areas[1]?.k) ? level(areas) ? 'right' : 'second' : 'wrong';
}

export const MINUTES = [5, 15, 30];
/** How much of each kind of work fits into the time: positions to fix, new lines, won games to finish. */
const LOAD = { 5: { fix: 2, learn: 1, win: 0 }, 15: { fix: 4, learn: 2, win: 1 }, 30: { fix: 8, learn: 3, win: 1 } };

/**
 * What to do today. Each task: { k, n, done, ok }. Tasks that have nothing to offer are left out.
 * @param {object} o
 * @param {number} o.minutes
 * @param {object[]} o.moments    Examples saved with the report.
 * @param {object} o.practised    { [id]: time } positions drilled to a clean finish.
 * @param {object} o.log          What was finished today: { fix, learn, review, win }.
 * @param {number} o.due          Lines due for review now.
 * @param {number} o.fresh        New lines the player can still learn.
 */
export function planToday({ minutes = 15, moments = [], practised = {}, log = {}, due = 0, fresh = 0 }) {
  const load = LOAD[minutes] || LOAD[15], open = moments.filter(m => m.only && !practised[m.id]);
  const won = moments.filter(slipped);
  const task = (k, want, have) => { const done = log[k] || 0, n = Math.min(want, done + have); return n ? { k, n, done: Math.min(done, n), ok: done >= n } : null; };
  return [
    task('review', (log.review || 0) + due, due),
    task('fix', load.fix, open.length),
    task('learn', load.learn, fresh),
    task('win', load.win, won.length),
  ].filter(Boolean);
}
