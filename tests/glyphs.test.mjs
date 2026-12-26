import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GLYPHS, glyph } from '../src/ui/glyphs.js';
import { dart, dartFace } from '../src/ui/dart.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = dir => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);

test('every pictogram the app shows is drawn', () => {
  const used = new Set(['learn', 'games', 'train', 'leaderboard', 'explorer']); // the sidebar and the tab bar name these in a list
  for (const f of files('src').filter(f => f.endsWith('.js'))) for (const m of fs.readFileSync(path.join(root, f), 'utf8').matchAll(/glyph\('([a-z]+)'/g)) used.add(m[1]);
  assert.equal(String(glyph('coach', 34)), String(dartFace(34))); used.delete('coach'); // the coach's pictogram is Dart himself
  for (const name of used) assert.match(GLYPHS[name] || '', /^<(path|circle)/, name);
});

test('Dart has three faces, large and small', () => {
  const all = ['hi', 'look', 'glad'].flatMap(m => [String(dart(m)), String(dartFace(40, m))]);
  assert.equal(new Set(all).size, 6);
  for (const f of all) { assert.match(f, /<g class="dart-f"><(path|ellipse|circle)/); assert.doesNotMatch(f, /undefined|NaN/); }
});
