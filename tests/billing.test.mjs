import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { split } from '../scripts/split-pro.mjs';
import { loadCatalog, unlock } from '../src/core/catalog.js';
import { buildOpening } from '../src/core/repertoire.js';

const read = p => JSON.parse(fs.readFileSync(new URL(`../content/openings/${p}.json`, import.meta.url)));

test('Pro lines leave the public files and keep the free ones whole', () => {
  const o = read('italian'), { site, row } = split(o);
  assert.equal(site.lines.length, o.lines.length);
  for (const l of o.lines) {
    const s = site.lines.find(x => x.id === l.id);
    if (l.free) assert.deepEqual(s, l);
    else { assert.equal(s.locked, true); assert.ok(s.moves.length < l.moves.length); assert.ok(s.moves.every(m => !m.note)); assert.equal(s.plan, undefined); }
  }
  assert.deepEqual(row.data, o.lines.filter(l => !l.free));
});

test('every course still builds after the split, and unlocks to the same lines', () => {
  const ids = fs.readdirSync(new URL('../content/openings/', import.meta.url)).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
  for (const id of ids) {
    const o = read(id), { site, row } = split(o);
    assert.doesNotThrow(() => buildOpening(site), id);
    const back = { ...site, lines: site.lines.map(l => row.data.find(x => x.id === l.id) || l) };
    assert.deepEqual(back, o);
  }
  assert.equal(typeof unlock, 'function'); assert.equal(typeof loadCatalog, 'function');
});
