import test from 'node:test';
import assert from 'node:assert/strict';
import { review, newCard, DAY } from '../src/core/srs.js';
test('clean reviews climb boxes, slips reset to box 1', () => {
  let c = newCard(0);
  c = review(c, true, 0); assert.equal(c.box, 1); assert.equal(c.due, DAY);
  c = review(c, true, 0); assert.equal(c.box, 2);
  c = review(c, false, 0); assert.equal(c.box, 1); assert.equal(c.lapses, 1);
});
