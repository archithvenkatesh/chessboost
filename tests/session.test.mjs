import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog } from './helpers.mjs';
import { Round, planSession } from '../src/core/session.js';

const cat = catalog();
const play = (built, lines, rand) => {
  const r = new Round({ built, lines, mode: 'drill', rand });
  for (let guard = 0; guard < 200; guard++) {
    const s = r.next();
    if (s.type === 'done') return { r, reached: s.lines };
    if (s.type === 'opponent') { r.play(s.edge); continue; }
    const res = r.attempt(...[s.edge.uci.slice(0, 2), s.edge.uci.slice(2, 4)].map(sq => 'abcdefgh'.indexOf(sq[0]) + (sq[1] - 1) * 8));
    assert.equal(res.result, 'correct');
    r.play(res.edge);
  }
  throw new Error('round did not finish');
};

test('a single-line round plays the whole line and reaches it', () => {
  const b = cat.byId.get('italian');
  const { r, reached } = play(b, [0]);
  assert.equal(r.history.length, b.lines[0].plies.length);
  assert.ok(reached.includes(0));
  assert.equal(r.slips, 0);
});

test('every line of every opening can be completed as a round', () => {
  for (const b of cat.built) b.lines.forEach((l, i) => { const { reached } = play(b, [i]); assert.ok(reached.includes(i), `${b.opening.id}/${l.id}`); });
});

test('spar covers different lines', () => {
  const b = cat.byId.get('caro');
  const all = b.lines.map((_, i) => i), uncovered = new Set(all), seen = new Set();
  let seed = 1; const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < all.length; k++) {
    const r = new Round({ built: b, lines: all, mode: 'drill', uncovered, rand });
    for (let g = 0; g < 200; g++) { const s = r.next(); if (s.type === 'done') { s.lines.forEach(l => { seen.add(l); uncovered.delete(l); }); break; } r.play(s.edge); }
  }
  assert.ok(seen.size >= Math.min(4, all.length), `only reached ${seen.size} lines`);
});

test('a known mistake is recognised with its explanation', () => {
  const b = cat.byId.get('italian');
  const r = new Round({ built: b, lines: [0], mode: 'drill' });
  for (const san of ['e4', 'e5', 'Nf3', 'Nc6']) r.play(r.next().edge);
  const s = r.next(); assert.equal(s.type, 'you'); r.play(s.edge); // Bc4
  r.play(r.next().edge); // ...Bc5
  const res = r.attempt(26, 53); // Bc4xf7+
  assert.equal(res.result, 'mistake');
  assert.match(res.mistake.why, /bishop/);
});

test('planSession builds rounds per mode', () => {
  const b = cat.byId.get('london');
  assert.equal(planSession({ built: b, lineIdx: [0, 1, 2], mode: 'learn' }).length, 3);
  assert.equal(planSession({ built: b, lineIdx: [0, 1], mode: 'spar', rounds: 5 }).length, 5);
});
