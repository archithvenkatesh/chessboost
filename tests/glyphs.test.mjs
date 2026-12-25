import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = dir => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);

test('every pictogram the app shows is drawn, and small enough for a phone', () => {
  const used = new Set(['learn', 'train', 'games', 'explorer']); // the sidebar and the tab bar name these in a list
  for (const f of files('src').filter(f => f.endsWith('.js'))) for (const m of fs.readFileSync(path.join(root, f), 'utf8').matchAll(/glyph\('([a-z]+)'/g)) used.add(m[1]);
  assert.ok(used.has('pro') && used.has('flame'));
  for (const name of used) {
    const b = fs.readFileSync(path.join(root, `assets/glyphs/${name}.webp`));
    assert.equal(b.toString('latin1', 8, 12), 'WEBP', name); assert.ok(b.length < 12000, `${name} is ${b.length} bytes`);
  }
});
