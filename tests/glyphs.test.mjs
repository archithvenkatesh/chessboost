import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GLYPHS } from '../src/ui/glyphs.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = dir => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);

test('every pictogram the app shows is drawn', () => {
  const used = new Set(['learn', 'games', 'train', 'leaderboard', 'explorer']); // the sidebar and the tab bar name these in a list
  for (const f of files('src').filter(f => f.endsWith('.js'))) for (const m of fs.readFileSync(path.join(root, f), 'utf8').matchAll(/glyph\('([a-z]+)'/g)) used.add(m[1]);
  for (const name of used) assert.match(GLYPHS[name] || '', /^<(path|circle)/, name);
});
