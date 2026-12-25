/**
 * Reading a player's games for the coach: finds the player, fetches the games, lets Stockfish score them in the
 * background and builds the report. The answers to the three questions are kept here too (`F`), so the pages of
 * views/coach.js can come and go while the reading carries on.
 *
 * A report made from the player's own games is saved (store: `coach`). The one made from the sample games is not.
 */
import * as store from '../core/store.js';
import * as chesscom from '../core/chesscom.js';
import * as lichess from '../core/lichess.js';
import { Chess, parsePGN } from '../core/engine.js';
import { analyseGames, timeClass } from '../core/insights.js';
import { fixList, openingReport, outcome, dateKey, OPENING_PLIES } from '../core/report.js';
import { readGames, assess, examples, confirm, chance, chanceOf, slipped, wholeGame } from '../core/coach.js';
import { available, analyse } from '../core/stockfish.js';
import { lookup } from '../core/explorer.js';
import { slugify } from '../core/names.js';
import { posHash } from '../core/poskey.js';
import { uci } from '../core/repertoire.js';
import { ctx, canAccess, lineStatus } from '../app.js';
import { sleep } from './dom.js';
import { toast } from './toast.js';
import { evals, linesFor, whyGood } from './fixes.js';
import { aboutMove } from './coach.js';

/** Games fetched (their results and openings count), games read move by move, the fewest that say anything, and when to stop on a slow device. */
const FETCH = 50, READ = 20, FEWEST = 5, PATIENCE = 90e3, CHECKING = 8e3;
const SAMPLE = 'content/samples/coach-';

/** The flow so far: the player, the answers, and the reading in progress. */
export const F = { player: null, tc: '', picks: [], minutes: 15, goal: 0, read: null, report: null };
/** The report on show: the sample while it is open, else the saved one. */
export const report = () => F.report?.site === 'sample' ? F.report : store.get().coach || null;
/** Is he reading right now? */
export const busy = () => /^(fetch|read|check)$/.test(F.read?.state || '');
/** How far the reading is, 0 to 1. */
export function progress(R = F.read) {
  if (!R?.games.length) return 0;
  const now = R.state === 'read' && !R.finished.includes(R.k) ? R.i / Math.max(1, wholeGame(R.games[R.k]).length) : 0;
  return R.state === 'done' ? 1 : (R.finished.length + now) / R.games.length * .96;
}

const listeners = new Set();
/** Calls fn whenever the reading moves on. Returns a function that stops it. */
export const onReading = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const tell = () => listeners.forEach(fn => fn(F.read));

/** The time control played most, among those played lately. */
export function favourite(ratings) {
  const all = Object.entries(ratings), newest = Math.max(0, ...all.map(([, r]) => r.last || 0));
  return all.filter(([, r]) => !r.last || r.last > newest - 90 * 864e5).sort((a, b) => b[1].n - a[1].n)[0]?.[0] || '';
}

/** A player worked out from a file: the name that is in most games, and the latest rating per time control. */
function fromGames(raw, site, name) {
  const seen = new Map();
  for (const g of raw) for (const n of [g.headers.White, g.headers.Black]) if (n) seen.set(n, (seen.get(n) || 0) + 1);
  name ||= [...seen].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
  const ratings = {};
  for (const g of raw.slice().sort((a, b) => dateKey(b).localeCompare(dateKey(a)))) {
    const white = g.headers.White === name; if (!white && g.headers.Black !== name) continue;
    const tc = timeClass(g.headers); if (!/^(bullet|blitz|rapid)$/.test(tc)) continue;
    const r = ratings[tc] ||= { rating: parseInt(g.headers[white ? 'WhiteElo' : 'BlackElo'], 10) || 0, n: 0 }; r.n++;
  }
  return { site, name, avatar: '', ratings, raw };
}

/** Looks a player up and gets ready for the questions. Throws an error with a message for the player when that fails. */
export async function meet({ site, name, text }) {
  let p;
  if (site === 'sample') {
    const [pgn, scores] = await Promise.all([fetch(SAMPLE + 'games.pgn').then(r => r.text()), fetch(SAMPLE + 'scores.json').then(r => r.json())]);
    p = { ...fromGames(parsePGN(pgn), 'sample', 'sample_player'), scores };
  } else if (site === 'pgn') p = fromGames(parsePGN(text), 'pgn');
  else {
    try { p = await (site === 'lichess' ? lichess : chesscom).fetchPlayer(name); }
    catch (e) { throw e.code === 'network' ? new Error(`${e.message} Some previews block it; the live site does not. A PGN file works too.`) : e; }
  }
  const tc = favourite(p.ratings);
  if (!tc) throw new Error(site === 'pgn' ? 'No bullet, blitz or rapid games in that file.' : `${p.name} has no bullet, blitz or rapid games yet.`);
  Object.assign(F, { player: p, tc, picks: [], minutes: 15, goal: 0, read: null });
  return p;
}

const inEngine = r => r && { cp: r.cp, best: r.bestUci };
const quick = async fen => inEngine(await analyse(fen, { depth: 12, movetime: 150 }));
/** A longer look, for the positions a player is asked to learn from. `not` leaves one move out, to see how good the next one is. */
const look = (depth, movetime) => async (fen, not) => {
  const searchmoves = not ? new Chess(fen).moves().map(uci).filter(m => m !== not) : null;
  return searchmoves && !searchmoves.length ? null : inEngine(await analyse(fen, { depth, movetime, searchmoves }));
};
const known = async fen => { const x = await lookup(fen); if (!x || x.cp === null || !x.best) return null; const c = new Chess(fen), m = c.move(x.best); return m ? { cp: x.cp, best: uci(m) } : null; };

/** Starts reading (again). Runs on its own; onReading() reports every step. */
export async function startReading() {
  const p = F.player, R = F.read = { state: 'fetch', games: [], k: 0, i: 0, finished: [], evals: new Map(), tc: F.tc };
  const mine = () => F.read === R, stop = state => { if (mine()) { R.state = state; tell(); } };
  tell();
  try {
    const ownSite = p.site === 'chesscom' || p.site === 'lichess';
    if (!p.scores && !(await available())) return stop('noengine');
    const raw = p.raw || parsePGN(p.site === 'lichess' ? await lichess.fetchGames(p.name, { max: FETCH, tc: F.tc }) : await chesscom.fetchRecentGames(p.name, { max: FETCH, tc: F.tc, months: 12 }));
    if (!mine()) return;
    const A = analyseGames(raw, p.name, ctx.catalog.books, ctx.names);
    const played = A.games.filter(g => g.moves.length >= 10 && (ownSite || g.tc === F.tc)).sort((a, b) => dateKey(b).localeCompare(dateKey(a)));
    if (played.length < FEWEST) { R.have = played.length; return stop('few'); }
    const keep = new Set(played.map(g => g.headers));
    A.games = played; A.deviations = A.deviations.map(d => ({ ...d, games: d.games.filter(h => keep.has(h)) })).filter(d => d.games.length);
    R.A = A; R.games = played.slice(0, READ); R.state = 'read';
    R.evals = p.scores ? new Map(p.scores.evals.map(([id, cp, best]) => [id, { cp, best }])) : evals();
    tell();
    const t0 = Date.now(); let n = 0;
    const read = await readGames(R.games, {
      evals: R.evals, engine: p.scores ? async () => null : quick, lookup: p.scores ? null : known,
      // Scores that are known already would fly by in one go: pause now and then, longer for the sample, so there is something to see.
      onMove: (g, i, k) => { R.k = k; R.i = i; tell(); return ++n % (p.scores ? 3 : 24) === 0 ? sleep(p.scores ? 18 : 0) : null; },
      onGame: (g, k) => { R.finished.push(k); if (!p.scores && k % 4 === 3) store.saveEvals(R.evals); tell(); },
      stopped: () => !mine(), late: () => Date.now() - t0 > PATIENCE && R.finished.length >= 8,
    });
    if (!mine()) return;
    if (read.length < FEWEST) return stop('noengine');
    R.state = 'check'; tell();
    // The games he does not read: how the opening went, one position each.
    if (!p.scores) for (const g of played) {
      const at = read.includes(g) ? null : wholeGame(g)[OPENING_PLIES]; if (!at || R.evals.has(at.id)) continue;
      const e = Date.now() - t0 < PATIENCE ? await quick(at.fen) : null; if (!mine()) return; if (!e) break;
      R.evals.set(at.id, e);
    }
    if (!p.scores) store.saveEvals(R.evals);
    const r = R.report = build(R, read), list = examples(read, R.evals), sure = [];
    const known2 = async (fen, not) => p.scores.deep[fen.split(' ').slice(0, 4).join(' ') + (not ? ' ' + not : '')] || null, tried = new Set(), t1 = Date.now();
    const check = async (m, engine) => { tried.add(m.id); const c = await confirm(m, p.scores ? known2 : engine); if (c) sure.push(c); return c; }, soon = look(15, 350), slow = look(18, 1000);
    r.fix = await firstFix(A, R.evals, m => confirm(m, p.scores ? known2 : soon)); if (!mine()) return;
    // One good example per area, best with a single right move, then the report can be shown. The rest is checked while the player reads it.
    for (const a of r.areas) for (const m of list.filter(x => x.area === a.k).slice(0, 4)) { if (!mine()) return; if (Date.now() - t1 > CHECKING || (await check(m, soon))?.only) break; }
    const rank = () => r.areas.flatMap(a => sure.filter(m => m.area === a.k).sort((x, y) => y.only - x.only).slice(0, 5));
    r.moments = rank(); keepReport(r, p); R.state = 'done'; tell();
    if (!/^#coach/.test(location.hash)) toast({ ic: 'check', title: 'Your report is ready', text: 'Dart has read your games.', action: 'Show me', href: '#coach', ms: 15000 });
    const later = list.filter(m => (m.area !== 'quiet' || slipped(m)) && !tried.has(m.id)).slice(0, 16);
    for (const m of later) { if (!mine()) return; await check(m, slow); }
    if (!mine() || report()?.at !== r.at) return;
    r.moments = rank(); keepReport(r, p, false); tell();
  } catch (e) { if (mine()) { R.error = e.message; stop('error'); } }
}

/** Saves the report with the answers. Not for the sample: that one lasts until the page is closed. */
function keepReport(r, p, fresh = true) {
  Object.assign(r, { picks: F.picks, minutes: F.minutes, goal: F.goal });
  // The last report on other games of the same player, to see what has changed since.
  const last = store.get().coach;
  if (fresh && last && last.at !== r.at && last.name === r.name && last.tc === r.tc) r.prev = last.newest === r.newest ? last.prev || null : { at: last.at, games: last.games, you: Object.fromEntries(last.areas.map(a => [a.k, a.you])) };
  F.report = r;
  if (p.site === 'sample') return;
  store.update(s => {
    s.coach = r;
    if (!fresh) return;
    if (p.site === 'chesscom' && s.profile.chesscom !== p.name) { s.profile.chesscom = p.name; s.profile.avatar = p.avatar; }
    if (p.site === 'lichess') s.profile.lichess = p.name;
  });
}
/** An answer that comes after the reading is done goes into the report as well. */
export function answer(part) {
  Object.assign(F, part);
  if (F.read?.report && F.report === F.read.report) keepReport(F.report, F.player, false);
}

/** The report: areas, openings and the opening position to fix first. Plain data, so it can be saved and synced. */
function build(R, read) {
  const { A, evals: E } = R, p = F.player, courseOf = g => g.openingId && g.status !== 'other' ? ctx.catalog.byId.get(g.openingId) : null;
  // By family ("Caro-Kann Defense"), not by variation: twenty games are too few for that.
  const families = A.games.map(g => g.named ? { ...g, named: { ...g.named, name: g.named.family } } : g);
  const openings = openingReport(families, E, courseOf).map(o => {
    const e = ctx.names?.bySlug.get(slugify(o.name)), c = new Chess(), moves = e?.moves.length ? e.moves : o.games[0].moves.slice(0, 6);
    for (const m of moves) if (!c.move(m)) break;
    return { name: o.name, color: o.color, n: o.n, W: o.W, D: o.D, L: o.L, score: o.score, after: o.out === null ? null : Math.round(chance(o.out) * 100) / 100, seen: o.games.filter(g => outcome(g, E) !== null).length, fen: c.fen(), course: o.course?.opening.id || '' };
  });
  return { at: Date.now(), newest: dateKey(R.games[0]), site: p.site, name: p.name, avatar: p.avatar, tc: R.tc, ...assess(read, E), rating: p.ratings[R.tc]?.rating || null, openings: ['w', 'b'].flatMap(c => openings.filter(o => o.color === c).slice(0, 3)), fix: null, moments: [] };
}

/**
 * How much there is to learn from an opening mistake: what it cost, more when it keeps happening, less when the position
 * was bad already or the opening nearly over. A queen left hanging in a lost position teaches nothing.
 */
function teaches(f, E) {
  const a = E.get(f.id), b = E.get(posHash(new Chess(f.after).key())); if (!a || !b) return 0;
  const was = chanceOf(a.cp, f.color);
  return Math.min(was - chanceOf(b.cp, f.color), .35) * Math.sqrt(f.games.length) - (was < .42 ? .15 : 0) - f.ply * .005;
}
/**
 * The opening position to fix first: where the player left a course they can open, else the opening mistake that teaches
 * most and that the engine still calls one after a longer look (`sure`). `why` and `good` say what was wrong and what is better.
 */
async function firstFix(A, E, sure) {
  const all = fixList(A, E, {}), open = f => f.kind === 'course' ? linesFor(f).lines : [], course = f => f.kind === 'course' && open(f).length;
  const list = [...new Set([...all.filter(f => course(f) && f.loss >= 40).slice(0, 1), ...all.filter(f => f.kind === 'engine' && f.loss >= 100).sort((x, y) => teaches(y, E) - teaches(x, E)).slice(0, 4), ...all.filter(course).slice(0, 1)])];
  for (const f of list) {
    const g = f.games[0], lines = open(f), b = lines.length ? linesFor(f).b : null, a = E.get(f.id), next = E.get(posHash(new Chess(f.after).key()));
    const was = a ? chanceOf(a.cp, f.color) : .5, cost = next && a ? was - chanceOf(next.cp, f.color) : (f.loss || 0) / 1000;
    let m = { kind: f.kind, id: f.id, fen: f.fen, color: f.color, played: f.played, uci: f.uci, ply: f.ply, best: f.best, bestSan: f.bestSan, after: f.after, reply: f.reply || '', loss: f.loss, was, cost, sans: f.sans,
      n: f.games.length, name: g?.named?.name || g?.opening || '', vs: g?.opponent || '', res: g?.res || '' };
    if (f.kind === 'engine') { m = await sure(m); if (!m) continue; }
    // `lines` and `courseLine` are line numbers in the course; `line` (from confirm) are the moves to play.
    if (b) Object.assign(m, { course: b.opening.id, lines, courseLine: lines.find(i => lineStatus(b.opening.id, b.opening.lines[i]) === 'new' && canAccess(b.opening.lines[i])) ?? lines[0] });
    // The course's own words about this mistake when it has them.
    const known = f.kind === 'course' ? f.d.expected[0].node.mistakes.get(f.played) : null, t = aboutMove(m);
    return { ...m, why: known ? known.why : t.bad, good: f.kind === 'course' ? whyGood(f) : t.good, falls: known ? '' : t.reply };
  }
  return null;
}
