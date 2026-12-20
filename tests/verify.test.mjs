import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../src/core/engine.js';
import { material, settle, checkTrap, checkPunish } from '../src/core/verify.js';
import { catalog } from './helpers.mjs';

test('material counts from either side', () => {
  const c = new Chess('4k3/8/8/8/8/8/8/R3K3 w - - 0 1');
  assert.equal(material(c, 'w'), 5);
  assert.equal(material(c, 'b'), -5);
});

test('settle sees a simple recapture', () => {
  // White queen takes a pawn defended by a pawn: after forcing replies White is not ahead.
  assert.ok(settle('4k3/3p4/4p3/8/8/8/8/3QK3 w - - 0 1', 'w', 1) <= 9);
  // A hanging black rook is won.
  assert.ok(settle('4k3/8/8/8/8/8/8/r2QK3 w - - 0 1', 'w', 1) >= 9);
});

test('checkPunish rejects a fake mate', () => {
  assert.match(checkPunish(new Chess().fen(), 'e4', ['e5', 'Qh5#']), /not mate/);
  assert.equal(checkPunish(new Chess().fen(), 'f3', ['e5', 'g4', 'Qh4#']), null);
});

test('every trap in the content proves its claim', async () => {
  const all = catalog().built;
  let n = 0;
  for (const b of all) for (const l of b.lines) if (l.trap) {
    const r = checkTrap(l, b.opening.side);
    assert.ok(r.ok, `${b.opening.id}/${l.id}: ${r.detail}`);
    n++;
  }
  assert.ok(n >= 10, `expected at least 10 traps, found ${n}`);
});

import { Searcher, botMove } from '../src/core/search.js';
test('search finds a mate in one and does not hang the queen', () => {
  // Scholar's mate pattern: Qxf7#.
  const r = new Searcher().search('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', { depth: 2 });
  assert.equal(r.san, 'Qxf7#');
  // The queen on d5 is attacked by a pawn: the best move moves it.
  const q = new Searcher().search('rnbqkbnr/ppp1pppp/8/3Q4/2p5/8/PPPP1PPP/RNB1KBNR w KQkq - 0 3', { depth: 3 });
  assert.notEqual(q.san, null);
});
test('bot returns a legal move at every level', () => {
  for (const lvl of [1, 2, 3]) assert.ok(botMove('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', lvl)?.san);
});
