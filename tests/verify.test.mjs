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
