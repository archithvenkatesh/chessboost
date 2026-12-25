import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = dir => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);

test('every pictogram the app shows is drawn, and small enough for a phone', () => {
  const used = new Set(['learn', 'coach', 'train', 'games', 'explorer', 'blunder', 'gift', 'trophy', 'sign', 'clock']); // the sidebar, the tab bar and the coach's areas name these in a list
  for (const f of files('src').filter(f => f.endsWith('.js'))) for (const m of fs.readFileSync(path.join(root, f), 'utf8').matchAll(/glyph\('([a-z]+)'/g)) used.add(m[1]);
  assert.ok(used.has('pro') && used.has('flame'));
  for (const name of used) {
    const b = fs.readFileSync(path.join(root, `assets/glyphs/${name}.webp`));
    assert.equal(b.toString('latin1', 8, 12), 'WEBP', name); assert.ok(b.length < 12000, `${name} is ${b.length} bytes`);
  }
});

test('the coach has a picture for every mood', () => {
  const moods = new Set(['hi']);
  for (const f of files('src').filter(f => f.endsWith('.js'))) for (const m of fs.readFileSync(path.join(root, f), 'utf8').matchAll(/(?:mood: (?:[^,}]*\? )?|: )'(hi|look|glad)'|coach\/(hi|look|glad)\.webp/g)) moods.add(m[1] || m[2]);
  assert.deepEqual([...moods].sort(), ['glad', 'hi', 'look']);
  for (const m of moods) { const b = fs.readFileSync(path.join(root, `assets/coach/${m}.webp`)); assert.equal(b.toString('latin1', 8, 12), 'WEBP', m); assert.ok(b.length < 20000, `${m} is ${b.length} bytes`); }
});
