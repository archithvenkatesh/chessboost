import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog } from './helpers.mjs';

const cat = catalog();
for (const b of cat.built) {
  test(`${b.opening.id}: every move legal and one repertoire move per position`, () => {
    assert.deepEqual(b.errors, []);
  });
  test(`${b.opening.id}: has a free line and line ids are unique`, () => {
    assert.ok(b.opening.lines.some(l => l.free));
    assert.equal(new Set(b.opening.lines.map(l => l.id)).size, b.opening.lines.length);
  });
}
