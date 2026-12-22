import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog } from './helpers.mjs';
import { parsePGN, Chess } from '../src/core/engine.js';
import { analyseGames } from '../src/core/insights.js';
import { gameLine, gameTree, lossAt, firstMistake, fixList, openingReport, verdict, scoreOf, outcome } from '../src/core/report.js';
import { scanGames } from '../src/core/scan.js';
import { settle } from '../src/core/verify.js';

const game = (white, black, result, date, moves) => `[Event "t"]\n[White "${white}"]\n[Black "${black}"]\n[Result "${result}"]\n[Date "${date}"]\n\n${moves} ${result}`;
const pgn = [
  game('me', 'a', '0-1', '2026.12.01', '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Nxd5 6. d3 Be7'),
  game('me', 'b', '0-1', '2026.12.02', '1. e4 e5 2. Qh5 Nc6 3. Qxe5+ Nxe5'),
  game('me', 'c', '1-0', '2026.12.03', '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5'),
  game('d', 'me', '1/2-1/2', '2026.12.04', '1. e4 c6 2. d4 d5 3. e5 e6'),
].join('\n\n');
const A = analyseGames(parsePGN(pgn), 'me', catalog().books);
A.all = A.games;

/** A toy engine: material after the captures, with a fixed best move. */
const evals = new Map();
let deep = 0;
const io = { evals, engine: async (fen, d) => { if (d) deep++; return { cp: settle(fen, 'w', 1) * 100, best: 'g1f3' }; } };

test('the scan scores every opening position once and checks suspicious moves deeper', async () => {
  const steps = [];
  assert.equal(await scanGames(A.games, { ...io, onProgress: p => steps.push(p) }), true);
  assert.equal(steps.at(-1), 1);
  for (const g of A.games) for (const p of gameLine(g).slice(1)) assert.ok(evals.has(p.id));
  assert.ok(deep > 0);
});
test('a scan without an engine stops and says so', async () => assert.equal(await scanGames(A.games, { evals: new Map(), engine: async () => null }), false));

test('losing the queen is the first costly move; quiet moves cost nothing', () => {
  const g = A.games[1], m = firstMistake(g, evals);
  assert.equal(gameLine(g)[m.i].san, 'Qxe5+');
  assert.equal(firstMistake(A.games[2], evals), null);
  assert.equal(lossAt(A.games[2], 2, evals), 0);
});
test('the fix list joins course deviations and engine mistakes, and never lists one twice', () => {
  const list = fixList(A, evals), keys = list.map(f => f.key + f.played);
  assert.equal(new Set(keys).size, keys.length);
  assert.ok(list.some(f => f.kind === 'course' && f.played === 'e6' && f.bestSan === 'Bf5'));
});
test('a position played right in a later game counts as fixed', () => {
  const B = analyseGames(parsePGN([pgn, game('e', 'me', '0-1', '2026.12.09', '1. e4 c6 2. d4 d5 3. e5 Bf5')].join('\n\n')), 'me', catalog().books);
  B.all = B.games;
  assert.equal(fixList(B, evals).find(f => f.played === 'e6').state, 'fixed');
  assert.equal(fixList(A, evals).find(f => f.played === 'e6').state, 'open');
  const id = fixList(A, evals).find(f => f.played === 'e6').id;
  assert.equal(fixList(A, evals, { [id]: 1 }).find(f => f.played === 'e6').state, 'practised');
});
test('the tree keeps what the player chose in each position, with results', () => {
  const t = gameTree(A.games, 'w'), root = t.nodes.get(t.root);
  assert.equal(root.n, 3);
  const c = new Chess(); c.move('e4'); c.move('e5');
  const moves = t.nodes.get(c.key()).moves;
  assert.deepEqual([...moves.keys()].sort(), ['Nf3', 'Qh5']);
  assert.equal(scoreOf(moves.get('Nf3')), 50);
});
test('openings are grouped by colour and the verdict needs enough games', () => {
  const r = openingReport(A.games, evals);
  assert.ok(r.every(o => o.n === o.W + o.D + o.L));
  assert.equal(outcome({ ...A.games[2] }, new Map()), null);
  assert.equal(verdict(A.games.slice(0, 1), evals).tone, 'unknown');
});
