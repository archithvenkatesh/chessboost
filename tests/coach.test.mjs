/** The coach: reading whole games, where points go, examples, the daily plan, and the sample he is shown with. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { catalog } from './helpers.mjs';
import { Chess, parsePGN } from '../src/core/engine.js';
import { analyseGames } from '../src/core/insights.js';
import { AREAS, assess, baseTime, chance, chanceOf, confirm, costly, examples, flagged, goals, guess, level, lowTime, planToday, readGames, slipped, wholeGame } from '../src/core/coach.js';
import { readPlayer as chesscomPlayer } from '../src/core/chesscom.js';
import { readPlayer as lichessPlayer } from '../src/core/lichess.js';
import { merge } from '../src/core/cloud.js';

const { books } = catalog();
const file = f => readFileSync(new URL(`../content/samples/${f}`, import.meta.url), 'utf8');
const game = (moves, o = {}) => {
  const h = { White: 'me', Black: 'you', Result: '0-1', WhiteElo: '1200', BlackElo: '1210', TimeControl: '180+2', Date: '2026.12.20', ...o.h };
  const pgn = Object.entries(h).map(([k, v]) => `[${k} "${v}"]`).join('\n').replace(/^/, '[Event "x"]\n') + `\n\n${moves} ${h.Result}\n`;
  return analyseGames(parsePGN(pgn), o.user || 'me', books).games[0];
};
/** Scores for every position of a game: 0 unless `at` says otherwise ({ position: centipawns for White }). */
function scores(g, at = {}) { const E = new Map(); let cp = 0; wholeGame(g).forEach((p, i) => { cp = at[i] ?? cp; if (i) E.set(p.id, { cp, best: 'a2a3' }); }); return E; }
// Twenty quiet moves each, so the opening phase is over halfway.
const LONG = '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6 6. O-O O-O 7. Re1 a6 8. a4 Ba7 9. h3 h6 10. Nbd2 Re8 11. Nf1 Be6 12. Bxe6 Rxe6 13. Ng3 Ne7 14. Be3 Ng6 15. Bxa7 Rxa7 16. d4 Qa8 17. dxe5 Nxe5 18. Nxe5 Rxe5 19. Qd4 c5 20. Qd3 Qc6';

test('the clock after each move is read from Chess.com and Lichess files', () => {
  const [a, b] = parsePGN('[Event "a"]\n\n1. e4 {[%clk 0:02:58.9]} 1... e5 {[%clk 0:03:01]} 2. Nf3 {[%eval 0.3] [%clk 0:02:55]} 1-0\n\n[Event "b"]\n\n1. d4 d5 1/2-1/2');
  assert.deepEqual(a.clocks, [178.9, 181, 175]);
  assert.deepEqual(a.moves, ['e4', 'e5', 'Nf3']);
  assert.equal(b.clocks, undefined);
});

test('a point is worth what Stockfish says you can expect', () => {
  assert.equal(chance(0), .5);
  assert.ok(chance(100) > .58 && chance(100) < .6);
  assert.ok(Math.abs(chanceOf(300, 'w') + chanceOf(300, 'b') - 1) < 1e-9);
  assert.equal(chance(100000), chance(1000)); // mate and "ten pawns up" are both simply won
});

test('time controls, time trouble and losses on time', () => {
  assert.equal(baseTime({ TimeControl: '180+2' }), 180);
  assert.equal(baseTime({ TimeControl: '1/86400' }), null);
  assert.equal(lowTime(180), 18); assert.equal(lowTime(30), 6); assert.equal(lowTime(5400), 60);
  assert.equal(flagged({ Termination: 'you won on time', Result: '0-1' }), 'w');
  assert.equal(flagged({ Termination: 'Time forfeit', Result: '1-0' }), 'b');
  assert.equal(flagged({ Termination: 'you won by resignation', Result: '0-1' }), null);
});

test('every costly move is in one area', () => {
  const g = game(LONG), area = at => costly(g, scores(g, at)).map(m => `${m.by}:${m.area}`);
  assert.deepEqual(area({ 11: -200 }), ['w:opening']);            // move 6 of White
  assert.deepEqual(area({ 29: -250 }), ['w:blunder']);            // out of the opening, a big mistake
  assert.deepEqual(area({ 29: -90 }), ['w:quiet']);               // a small one
  assert.deepEqual(area({ 28: 300, 29: 0 }), ['b:blunder', 'w:gift']);  // Black slips, White lets it go
  assert.deepEqual(area({ 25: 600, 31: 0 }), ['w:ahead']);        // a won position that is no longer won
  assert.deepEqual(area({ 25: -700, 31: -950 }), ['w:blunder']);  // the first loses the game, the second has nothing left to give away
  assert.deepEqual(area({ 25: 900, 31: 600 }), []);               // still won
});

test('a mistake with hardly any time left counts for the clock', () => {
  const g = game(LONG); g.clocks = g.moves.map((_, i) => i < 26 ? 120 : 5);
  assert.deepEqual(costly(g, scores(g, { 31: -250 })).map(m => m.area), ['clock']);
});

test('the report compares the player with the opponents of the same games', () => {
  const bad = game(LONG), good = game(LONG, { h: { Result: '1-0' } }), E = scores(bad, { 11: -300, 25: -300 });
  const r = assess([bad, good], E);
  assert.deepEqual([r.games, r.W, r.D, r.L, r.rating, r.vs], [2, 1, 0, 1, 1200, 1210]);
  assert.deepEqual(r.areas.map(a => a.k).sort(), AREAS.filter(k => k !== 'clock').sort()); // no clocks in the file, no word about the clock
  const o = r.areas[0];
  assert.equal(o.k, 'opening'); assert.equal(o.tone, 'worse'); assert.equal(o.them, 0);
  assert.deepEqual([o.worse, o.worseThem, o.of], [2, 0, 2]);
});

test('winning positions: had, and won', () => {
  const lost = game(LONG), won = game(LONG, { h: { Result: '1-0', Date: '2026.12.21' } }), E = scores(lost, { 25: 800, 35: 0 });
  const a = assess([lost, won], E).areas.find(x => x.k === 'ahead');
  assert.deepEqual([a.had, a.kept, a.hadThem], [2, 1, 0]);
});

test('reading stops early in decided games, reports every position, and stops when told to', async () => {
  const g = game(LONG, { h: { Result: '1-0' } }); let asked = 0, seen = 0;
  const E = new Map();
  assert.equal((await readGames([g], { evals: E, engine: async () => { asked++; return { cp: 2000, best: '' }; }, onMove: () => { seen++; } })).length, 1);
  assert.ok(asked < g.moves.length && asked === seen, `${asked} of ${g.moves.length}`);
  assert.equal((await readGames([g], { evals: new Map(), engine: async () => null })).length, 0);
  assert.equal((await readGames([g, g], { evals: E, engine: async () => null, late: () => true })).length, 1);
});

test('the guess, the goals and the plan of the day', () => {
  const areas = [{ k: 'opening' }, { k: 'blunder' }, { k: 'clock' }];
  assert.deepEqual([['opening'], ['blunder', 'quiet'], ['clock'], []].map(p => guess(p, areas)), ['right', 'second', 'wrong', '']);
  const close = [{ k: 'gift', rank: 4 }, { k: 'blunder', rank: 3.8 }, { k: 'quiet', rank: 1 }], clear = [{ k: 'gift', rank: 7 }, { k: 'blunder', rank: 5.4 }];
  assert.deepEqual([level(close), level(clear), level([{ k: 'gift', rank: 1 }])], [true, false, false]);
  assert.deepEqual([guess(['blunder'], close), guess(['blunder'], clear)], ['right', 'second']);
  assert.deepEqual(goals(1175), [1200, 1300, 1400]); assert.deepEqual(goals(1190), [1300, 1400, 1500]);
  const moments = [1, 2, 3].map(id => ({ id, only: true, was: .5, res: 'L' })).concat({ id: 4, was: .9, res: 'L', area: 'ahead' });
  const plan = o => planToday({ minutes: 15, moments, fresh: 5, ...o }).map(t => `${t.k} ${t.done}/${t.n}${t.ok ? ' ok' : ''}`);
  assert.deepEqual(plan({}), ['fix 0/3', 'learn 0/2', 'win 0/1']);
  assert.deepEqual(plan({ practised: { 1: 1 }, log: { fix: 1, learn: 2 } }), ['fix 1/3', 'learn 2/2 ok', 'win 0/1']);
  assert.deepEqual(plan({ due: 2, log: { review: 1 }, minutes: 5 }), ['review 1/3', 'fix 0/2', 'learn 0/1']);
  assert.deepEqual(planToday({ minutes: 5 }), []); // nothing to offer is not a task
});

test('a player is read the same way from both sites', () => {
  const a = chesscomPlayer({ username: 'expvalue', url: 'https://www.chess.com/member/ExpValue', avatar: 'https://x/y.png' }, { chess_blitz: { last: { rating: 1175, date: 1798000000 }, record: { win: 300, loss: 290, draw: 20 } }, chess_rapid: { last: { rating: 958, date: 1 }, record: { win: 0, loss: 0, draw: 0 } } });
  assert.deepEqual(a, { site: 'chesscom', name: 'ExpValue', avatar: 'https://x/y.png', ratings: { blitz: { rating: 1175, n: 610, last: 1798000000000 } } });
  const b = lichessPlayer({ id: 'thibault', username: 'thibault', perfs: { blitz: { games: 12036, rating: 1777 }, rapid: { games: 0, rating: 1500 }, atomic: { games: 9, rating: 1600 } } });
  assert.deepEqual(b, { site: 'lichess', name: 'thibault', avatar: '', ratings: { blitz: { rating: 1777, n: 12036 } } });
});

test('sync keeps the newer report and the larger count of today', () => {
  const m = merge({ coach: { at: 5 }, done: { day: '2026-12-25', fix: 2 } }, { coach: { at: 3 }, done: { day: '2026-12-25', fix: 1, learn: 1 } });
  assert.equal(m.coach.at, 5); assert.deepEqual(m.done, { day: '2026-12-25', fix: 2, learn: 1 });
  assert.equal(merge({ done: { day: '2026-12-24', fix: 4 } }, { done: { day: '2026-12-25', win: 1 } }).done.win, 1);
  assert.equal(merge({}, { coach: { at: 1 } }).coach.at, 1); assert.equal(merge({}, {}).coach, null);
});

test('the sample: every position has a score, the story holds, and every example is a real better move', async () => {
  const s = JSON.parse(file('coach-scores.json')), E = new Map(s.evals.map(([id, cp, best]) => [id, { cp, best }]));
  const A = analyseGames(parsePGN(file('coach-games.pgn')), 'sample_player', books);
  assert.equal(A.games.length, 20);
  assert.equal((await readGames(A.games, { evals: E, engine: async () => null })).length, 20);
  const r = assess(A.games, E);
  assert.equal(r.areas.length, AREAS.length); assert.equal(r.areas[0].k, 'opening'); assert.equal(r.areas[0].tone, 'worse');
  const look = async (fen, not) => s.deep[fen.split(' ').slice(0, 4).join(' ') + (not ? ` ${not}` : '')] || null, list = examples(A.games, E), sure = [];
  for (const m of list) {
    const c = new Chess(); for (const san of m.sans) assert.ok(c.move(san)); assert.equal(c.fen(), m.fen);
    assert.ok(new Chess(m.fen).move(m.bestSan)); assert.notEqual(m.best, m.uci);
    const ok = await confirm(m, look); if (ok) sure.push(ok);
  }
  assert.ok(sure.filter(m => m.only).length >= 8, 'enough positions with one right move to fill a day');
  assert.ok(sure.some(slipped), 'a won game to finish');
});
