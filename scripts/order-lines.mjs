#!/usr/bin/env node
/**
 * Orders the lines of every course: Main lines first, then named chapters (in the order they first
 * appear), then Sidelines, then Traps. Lines keep their order inside a chapter. Ids never change, so
 * progress is safe. node scripts/order-lines.mjs [--write]   (also checked by npm run check)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const write = process.argv.includes('--write'), check = process.argv.includes('--check');
const index = JSON.parse(fs.readFileSync(path.join(root, 'content/index.json'))).openings;
let unsorted = 0;
for (const id of index) {
  const f = path.join(root, `content/openings/${id}.json`), o = JSON.parse(fs.readFileSync(f));
  const named = [...new Set(o.lines.map(l => l.chapter))].filter(c => !['Main lines', 'Sidelines', 'Traps'].includes(c));
  const rank = c => c === 'Main lines' ? -1 : c === 'Sidelines' ? 1000 : c === 'Traps' ? 1001 : named.indexOf(c);
  const sorted = o.lines.map((l, i) => [l, i]).sort((a, b) => rank(a[0].chapter) - rank(b[0].chapter) || a[1] - b[1]).map(([l]) => l);
  const changed = sorted.some((l, i) => l !== o.lines[i]);
  if (changed) { unsorted++; console.log(`${id}: ${write ? 'reordered' : 'not in order'}`); }
  if (changed && write) { o.lines = sorted; fs.writeFileSync(f, JSON.stringify(o, null, 2) + '\n'); }
}
if (check && unsorted) { console.error(`${unsorted} courses are not in chapter order: run node scripts/order-lines.mjs --write`); process.exitCode = 1; }
