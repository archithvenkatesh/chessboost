#!/usr/bin/env node
/**
 * Sets line plans from a text file (node scripts/add-plans.mjs file.txt [--write]).
 *   @course italian
 *   line-id | What to aim for after the last move. Moves written as moves (Nf5, ...c5, d3–d4) become arrows.
 * Prints the arrows each plan produces, so a wrong reading can be fixed in the wording.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildOpening } from '../src/core/repertoire.js';
import { planMoves } from '../src/core/plan.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = process.argv[2], write = process.argv.includes('--write');
let course = null, data = null, built = null, bad = 0;
const save = () => { if (data && write) fs.writeFileSync(path.join(root, 'content/openings', course + '.json'), JSON.stringify(data, null, 2) + '\n'); };
for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
  const line = raw.trim();
  if (!line || line.startsWith('#')) continue;
  if (line.startsWith('@course')) { save(); course = line.split(/\s+/)[1]; data = JSON.parse(fs.readFileSync(path.join(root, 'content/openings', course + '.json'), 'utf8')); built = buildOpening(data); continue; }
  const [id, ...rest] = line.split('|'), plan = rest.join('|').trim(), i = data.lines.findIndex(l => l.id === id.trim());
  if (i < 0) { console.log(`?? ${course}/${id.trim()}: no such line`); bad++; continue; }
  data.lines[i].plan = plan;
  const mv = planMoves(built.lines[i].finalFen, data.side, plan);
  console.log(`${course}/${id.trim()}: ${mv.map(m => (m.mine ? '' : '!') + m.san).join(' ') || '(no arrows)'}`);
}
save();
if (bad) process.exitCode = 1;
