#!/usr/bin/env node
/**
 * Builds data/openings.json, every named opening (about 3,900), from the Lichess chess-openings list
 * vendored in vendor/chess-openings (CC0). Each entry: [eco, name, "e4 e5 Nf3", position id].
 *
 *   node scripts/build-openings.mjs          write data/openings.json
 *   node scripts/build-openings.mjs --check  fail if the file is out of date (used by npm run check)
 *
 * To update the list: copy a.tsv to e.tsv from github.com/lichess-org/chess-openings into vendor/chess-openings,
 * note the commit in vendor/chess-openings/SOURCE.md, then run this script.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { Chess } from '../src/core/engine.js';
import { posHash } from '../src/core/poskey.js';

const root = new URL('..', import.meta.url).pathname;
const out = root + 'data/openings.json';
const list = [], errors = [];
for (const f of 'abcde') {
  const rows = readFileSync(`${root}vendor/chess-openings/${f}.tsv`, 'utf8').trim().split('\n').slice(1);
  for (const row of rows) {
    const [eco, name, pgn] = row.split('\t');
    const c = new Chess(), sans = [];
    for (const t of pgn.replace(/\d+\.(\.\.)?/g, ' ').split(/\s+/).filter(Boolean)) {
      const m = c.move(t);
      if (!m) { errors.push(`${eco} ${name}: illegal move ${t}`); break; }
      sans.push(m.san);
    }
    list.push([eco, name, sans.join(' '), posHash(c.key())]);
  }
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
const json = JSON.stringify({ source: 'lichess-org/chess-openings (CC0 1.0)', count: list.length, list }) + '\n';
if (process.argv.includes('--check')) {
  if (!existsSync(out) || readFileSync(out, 'utf8') !== json) { console.error('data/openings.json is out of date: run node scripts/build-openings.mjs'); process.exit(1); }
  console.log(`data/openings.json up to date (${list.length} openings)`);
} else {
  writeFileSync(out, json);
  console.log(`wrote data/openings.json: ${list.length} openings, ${(json.length / 1024).toFixed(0)} KB`);
}
