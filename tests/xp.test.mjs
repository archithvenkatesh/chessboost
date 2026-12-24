import test from 'node:test';
import assert from 'node:assert/strict';
import { levelOf, levelStart, lineXp, stars, totalXp, xpOn } from '../src/core/xp.js';
import { newCard, review } from '../src/core/srs.js';
import { merge } from '../src/core/cloud.js';

test('levels start where they should and never skip', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(levelStart), [0, 50, 150, 300, 500]);
  assert.equal(levelOf(0).level, 1); assert.equal(levelOf(49).level, 1); assert.equal(levelOf(50).level, 2);
  assert.equal(levelOf(150).rank, 'Knight'); assert.equal(levelOf(100).pct, 50); assert.equal(levelOf(100).left, 50);
  assert.equal(levelOf(1e6).rank, 'King');
});
test('a clean run from memory earns the most', () => {
  assert.ok(lineXp({ mode: 'drill', clean: true }) > lineXp({ mode: 'drill', clean: false }));
  assert.ok(lineXp({ mode: 'learn', fresh: true }) > lineXp({ mode: 'learn', fresh: false }));
});
test('stars follow the card: learned, remembered, strong', () => {
  assert.equal(stars(undefined), 0);
  let c = newCard(0); assert.equal(stars(c), 1);
  assert.equal(stars(review(c, false, 0)), 1);
  c = review(c, true, 0); assert.equal(stars(c), 2);
  c = review(review(c, true, 0), true, 0); assert.equal(stars(c), 3);
});
test('sync keeps the larger number of points per day', () => {
  const m = merge({ xp: { a: 10, b: 40 }, updatedAt: 1 }, { xp: { b: 20, c: 5 }, updatedAt: 2 });
  assert.deepEqual(m.xp, { a: 10, b: 40, c: 5 }); assert.equal(totalXp(m), 55); assert.equal(xpOn(m, 'c'), 5);
});
