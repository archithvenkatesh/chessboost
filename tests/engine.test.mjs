import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess, parsePGN } from '../src/core/engine.js';

const perft = [
  ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 3, 8902],
  ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
  ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 4, 43238],
  ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 3, 9467],
  ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379],
];
for (const [fen, d, n] of perft) test(`perft ${d} ${fen.split(' ')[0].slice(0, 20)}`, () => assert.equal(new Chess(fen).perft(d), n));

test('SAN: castling, check, disambiguation, promotion', () => {
  const c = new Chess();
  for (const m of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'O-O']) assert.ok(c.move(m), m);
  assert.equal(c.hist.at(-1).m.san, 'O-O');
  const p = new Chess('8/P7/8/8/8/8/8/k6K w - - 0 1');
  assert.equal(p.move('a8=Q+').san, 'a8=Q+');
  const d = new Chess('k7/8/8/8/8/8/8/KN3N2 w - - 0 1');
  assert.equal(d.move('Nbd2').san, 'Nbd2');
});

test('PGN parser strips clocks, comments and variations', () => {
  const g = parsePGN('[White "a"]\n[Black "b"]\n\n1. e4 {[%clk 0:03:00]} 1... e5 (1... c5 2. Nf3) 2. Nf3 $1 Nc6 1-0\n');
  assert.deepEqual(g[0].moves, ['e4', 'e5', 'Nf3', 'Nc6']);
  assert.equal(g[0].headers.White, 'a');
});
