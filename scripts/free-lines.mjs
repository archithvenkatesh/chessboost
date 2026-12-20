#!/usr/bin/env node
/**
 * Picks the free lines of every course (npm run free-lines [-- --write]).
 * Rule: 8 free lines in courses with 24 or more lines, 6 in courses with 12 or more, otherwise half
 * (at least 2). Lines already marked free stay free. The rest are chosen main lines first, then one
 * trap (so free users see what traps are like), then sidelines, in file order.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const write = process.argv.includes('--write');
const index = JSON.parse(fs.readFileSync(path.join(root, 'content/index.json'))).openings;
const target = n => n >= 24 ? 8 : n >= 12 ? 6 : Math.max(2, Math.ceil(n / 2));
const rank = l => l.chapter === 'Main lines' ? 0 : l.trap ? 1 : 2;
for (const id of index) {
  const f = path.join(root, `content/openings/${id}.json`), o = JSON.parse(fs.readFileSync(f));
  const want = target(o.lines.length);
  let free = o.lines.filter(l => l.free).length;
  const order = o.lines.map((l, i) => [l, i]).filter(([l]) => !l.free).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]);
  let trapTaken = o.lines.some(l => l.free && l.trap);
  for (const [l] of order) {
    if (free >= want) break;
    if (l.trap && trapTaken) continue;
    if (rank(l) === 1) trapTaken = true;
    l.free = true; free++;
  }
  console.log(`${id.padEnd(12)} ${String(o.lines.length).padStart(3)} lines, ${free} free`);
  if (write) fs.writeFileSync(f, JSON.stringify(o, null, 2) + '\n');
}
