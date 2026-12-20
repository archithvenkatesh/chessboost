#!/usr/bin/env node
/**
 * Content audit (npm run audit). Not a pass/fail check: it lists moves a reviewer should look at.
 *  1. Student moves after which the opponent can win material by force (intended sacrifices show up too).
 *  2. Every common-mistake refutation with the material swing it shows.
 * Uses the short material search in src/core/verify.js. Confirm anything surprising with a real engine.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
import { buildOpening } from '../src/core/repertoire.js';
import { Chess } from '../src/core/engine.js';
import { material, settle } from '../src/core/verify.js';
const idx = JSON.parse(fs.readFileSync('content/index.json')).openings;
for (const id of idx) {
  const o = JSON.parse(fs.readFileSync(`content/openings/${id}.json`)); const b = buildOpening(o);
  const seen = new Set();
  for (const l of b.lines) l.plies.forEach((p, i) => {
    if (p.by !== o.side || seen.has(p.key + p.san)) return; seen.add(p.key + p.san);
    const c = new Chess(p.fen); const before = material(c, o.side); c.move(p.san);
    const v = settle(c.fen(), o.side, 1);
    if (v <= before - 2) console.log(`  material  ${id}/${l.id} move ${Math.floor(i / 2) + 1} ${p.san}: ${before} -> ${v}`);
  });
}

console.log('\nRefutations (material swing for the student after the shown moves):');
for (const id of idx) {
  const o = JSON.parse(fs.readFileSync(`content/openings/${id}.json`)); const b = buildOpening(o);
  for (const n of b.nodes.values()) for (const m of n.mistakes.values()) {
    const c = new Chess(n.fen); const before = material(c, o.side);
    c.move(m.san); for (const p of m.punish) c.move(p.san);
    const res = c.isCheckmate() ? 'mate' : String(settle(c.fen(), o.side, 1) - before);
    console.log(`  ${m.kind.padEnd(8)} ${id}: ${m.san} instead of ${m.expected} -> ${res}`);
  }
}
