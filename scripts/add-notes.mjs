#!/usr/bin/env node
/**
 * Adds notes to existing moves (npm run add-notes -- file.txt [--write]).
 *   @course italian
 *   <line id> <move index> | <note>
 * The move index counts from 0 in the line's moves array (as printed by the missing-notes report).
 * A move that already has a note is left alone.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [file] = process.argv.slice(2), write = process.argv.includes('--write');
const cache = new Map(); let course, ok = 0, bad = 0;
const load = id => { if (!cache.has(id)) cache.set(id, JSON.parse(fs.readFileSync(path.join(root, `content/openings/${id}.json`)))); return cache.get(id); };
for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
  const l = raw.trim(); if (!l || l.startsWith('#')) continue;
  if (l.startsWith('@course ')) { course = l.slice(8).trim(); continue; }
  const m = l.match(/^(\S+)\s+(\d+)\s*\|\s*(.+)$/); if (!m) { console.log('bad line:', l); bad++; continue; }
  const line = load(course).lines.find(x => x.id === m[1]), mv = line?.moves[+m[2]];
  if (!mv) { console.log(`no move ${course}/${m[1]} ${m[2]}`); bad++; continue; }
  if (mv.note) { console.log(`has note already: ${course}/${m[1]} ${m[2]} ${mv.san}`); continue; }
  mv.note = m[3].trim(); ok++;
}
if (write) for (const [id, o] of cache) fs.writeFileSync(path.join(root, `content/openings/${id}.json`), JSON.stringify(o, null, 2) + '\n');
console.log(`${ok} notes added, ${bad} problems${write ? '' : ' (dry run)'}`);
