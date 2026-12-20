import test from 'node:test';
import assert from 'node:assert/strict';
import { planMoves, planPoints, planTokens } from '../src/core/plan.js';

// Italian main line end: 13.Ng3, Black to move.
const ITALIAN = 'r2q2k1/1pp2pp1/p1npr2p/4p3/P3P3/2PP1NNP/1P3PP1/R1BQR1K1 b - - 0 13';

test('plan points split on sentences', () => {
  assert.deepEqual(planPoints('Play d4. Then b4! Keep it.'), ['Play d4.', 'Then b4!', 'Keep it.']);
});

test('piece moves and levers become legal arrows for the student', () => {
  const mv = planMoves(ITALIAN, 'w', 'Next comes d3–d4 to open the centre, or b2–b4, with Be3 and Qc2.');
  assert.deepEqual(mv.map(m => m.san), ['d4', 'b4', 'Be3']);
  assert.ok(mv.every(m => m.mine));
});

test('a square named in passing is not read as a move', () => {
  assert.equal(planTokens('Make d5 a permanent outpost and hit the d4 square.', 'w').length, 0);
});

test('a capture must capture', () => {
  assert.equal(planMoves(ITALIAN, 'w', 'Play Bxe3.').length, 0);
});

test('opponent moves are marked, and only one is drawn', () => {
  const mv = planMoves(ITALIAN, 'w', 'Watch for ...d5 and ...Nd4.');
  assert.equal(mv.length, 1);
  assert.equal(mv[0].mine, false);
});
