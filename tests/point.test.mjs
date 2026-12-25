/** What a move is for, told from the board: every claim here is one a player can check by hand. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../src/core/engine.js';
import { canWin, pass, pointOf, replyAims, rescue } from '../src/core/point.js';
import { explainWrong } from '../src/core/why.js';
import { confirm } from '../src/core/coach.js';

const after = moves => { const c = new Chess(); for (const s of moves.split(' ')) assert.ok(c.move(s), s); return c.fen(); };
const then = (fen, san) => { const c = new Chess(fen); assert.ok(c.move(san), san); return c.fen(); };

test('passing gives the other side the move, but not out of check', () => {
  assert.equal(pass('4k3/8/8/8/8/8/8/4K2R w K - 3 9'), '4k3/8/8/8/8/8/8/4K2R b K - 3 9');
  assert.equal(pass('4k2R/8/8/8/8/8/8/4K3 b - - 0 1'), null);
});

test('only what really wins material counts as attacked', () => {
  assert.deepEqual(canWin(after('e4 e5 Nf3')).takes, []);                                      // nothing hangs yet
  assert.deepEqual(canWin(pass(after('e4 e5 Nf3'))).takes.map(t => t.san), ['Nxe5']);           // now e5 does
  assert.deepEqual(canWin(pass(after('e4 e5 Nf3 Nc6'))).takes, []);                            // defended
  assert.deepEqual(canWin('4k3/8/8/3q4/8/8/8/3QK3 w - - 0 1').takes, []);                       // two queens facing each other: a trade
  assert.equal(canWin(after('e4 e5 Bc4 Nc6 Qh5 Nf6')).mate.san, 'Qxf7#');
});

test('forks, mate threats, saves and trades', () => {
  assert.equal(pointOf('r3k2r/ppp2ppp/8/3N4/8/8/PPP2PPP/R3K2R w KQkq - 0 1', 'Nxc7+'), 'Wins the pawn on c7. Attacks the king and the rook on a8 at the same time.');
  assert.equal(pointOf(after('e4 e5 Bc4 Nc6'), 'Qh5'), 'Threatens Qxf7#.');
  assert.equal(pointOf(after('e4 e5 Bc4 Nc6 Qh5'), 'g6'), 'Stops Qxf7#. Attacks the queen on h5.');
  assert.equal(pointOf('r4rk1/5p1p/1bb1p3/2N5/1pPp4/pP3P2/B5PP/R3R1K1 w - - 0 28', 'Nd3'), 'The knight on c5 was under attack. On d3 it is safe.');
  assert.equal(pointOf('r1bqkb1r/ppp2ppp/2np3n/8/2B1P3/1Q3N2/PB3PPP/RN3RK1 b kq - 0 8', 'Na5'), 'Attacks the queen on b3.');
  assert.equal(pointOf('4k3/8/8/3q4/8/8/8/3QK3 w - - 0 1', 'Qxd5'), 'Wins the queen on d5.');
  assert.equal(pointOf('4k3/8/4p3/3q4/8/8/8/3QK3 w - - 0 1', 'Qxd5'), 'Trades queens on d5.');
  assert.equal(pointOf(after('e4 e5'), 'Ke2'), ''); // nothing to say is better than something made up
  assert.equal(pointOf(after('e4 e5 Bc4 Nc6 Qh5 Nf6'), 'Qxf7#'), '');
});

test('a piece that can be taken attacks nothing', () => {
  // Qg2+ looks like a fork of king and rook, but the rook takes the queen.
  assert.equal(replyAims(then('1n1Q4/1p2p3/1B2k1pb/2r5/P5q1/3P1p1p/2PN1R1P/1R4K1 w - - 0 38', 'Kh1'), 'Qg2+').text, '');
});

test('a check saves nothing: it only puts the danger off', () => {
  assert.equal(rescue('r6k/1p2N1pp/p2Bb3/8/1P1N2P1/7P/5r2/2RBb2K b - - 0 33', 'Rf1+'), null);
});

test('what the reply to a mistake is after', () => {
  const says = (fen, bad, reply) => replyAims(then(fen, bad), reply).text;
  assert.equal(says('r4rk1/5p1p/1bb1p3/2N5/1pPp4/pP3P2/B5PP/R3R1K1 w - - 0 28', 'Re5', 'Ra5'), 'attacks your knight on c5');
  assert.equal(says('r1b2rk1/pppn1ppp/2N1p3/5n2/1PpP3Q/P3P3/3N1PPP/R3KB1R b KQ - 0 14', 'f6', 'Qe4'), 'brings their queen to safety');
  assert.equal(says('3rk2r/1p2bppp/p1nq2P1/3n2N1/2P1p1P1/8/1PPB1P2/2RQKB1R w Kk - 0 22', 'Nxe4', 'Qxg6'), 'wins your pawn on g6 and attacks your knight on e4');
});

test('a trade is told to its end, and can be played out', () => {
  const w = explainWrong('r4q1r/pppkb2p/2npB2Q/6p1/4P1b1/8/PB1N1PPP/R4RK1 b - - 0 14', 'Kd8', 'Bxe6');
  assert.equal(w.text, 'Qxf8+ trades queens, and then Bxg4 takes your bishop.');
  const c = new Chess('r4q1r/pppkb2p/2npB2Q/6p1/4P1b1/8/PB1N1PPP/R4RK1 b - - 0 14'); c.move('Kd8');
  for (const p of w.punish) assert.ok(c.move(p.san), p.san);
  assert.equal(w.punish.length, 3);
  assert.equal(explainWrong('rn1qkbnr/p1pppppp/1p6/8/2B5/3P1b2/PPP2PPP/RNBQK2R w KQkq - 0 5', 'O-O', 'Qxf3').text, 'Bxd1 takes your queen on d1 for a bishop.');
});

test('a piece given up for a smaller one', () => {
  // The queen takes a pawn that the other queen guards.
  assert.equal(explainWrong('2kr1b1r/nppq1ppp/p3pn2/3p1b2/PP1P1P2/N1P1PN2/4B1PP/R1BQ1RK1 b - - 0 10', 'Qxa4', 'Ne4').text, 'Qxa4 takes your queen on a4, and all you got for it is a pawn.');
});

test('the engine adds what the board does not show: the bait, and the next threat', async () => {
  // 7.Nxf7 gives a knight; Kxf7 runs into Qf3+. A stand-in engine that knows this one position.
  const fen = 'r1bqkb1r/ppp2pp1/2n4p/3np1N1/2B5/3P4/PPP2PPP/RNBQK2R w KQkq - 0 7', c = new Chess(fen); c.move('Nh3');
  const m = { id: 'x', fen, color: 'w', played: 'Nh3', uci: 'g5h3', after: c.fen(), reply: 'c8h3', gift: false };
  const known = new Map([[fen, { cp: 150, best: 'g5f7' }], [m.after, { cp: -100, best: 'c8e6' }], [then(then(fen, 'Nxf7'), 'Kxf7'), { cp: 160, best: 'd1f3' }]]);
  const got = await confirm(m, async (f, not) => not ? { cp: 0, best: 'd1f3' } : known.get(f) || { cp: 0, best: '' });
  assert.deepEqual(got.bait, ['Kxf7', 'Qf3+']); assert.equal(got.only, true); assert.equal(got.bestSan, 'Nxf7');
  assert.equal(pointOf(fen, 'Nxf7', got.bait), 'Takes the pawn on f7. If Kxf7, then Qf3+.');
});
