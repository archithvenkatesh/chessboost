#!/usr/bin/env node
/**
 * Adds lines to courses from a plain text file (npm run add-lines -- file.txt [--write]).
 *
 *   @course italian
 *   @line two-knights-6-bd7 | Two Knights: 6...Bd7 | Main lines | One-sentence idea of the line.
 *   @plan What to aim for after the last move (shown at the end of the line).
 *   e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ Bd7 {Opponent note.} Qe2 {Why White plays this.} [=Be2]
 *
 * - `{...}` after a move is its note, `[=a,b]` lists other good moves (student moves only),
 *   `[!Bad: why | punish moves]` adds a common mistake to the move before it.
 * - Moves the course already explains (shared with other lines) need no note: the first note wins.
 * - Each line is checked with the full builder. A line that breaks the course (two answers to one
 *   position, an illegal move, a duplicate) is reported and not added.
 * `@trap set 11 2` marks a trap (see docs/CONTENT_GUIDE.md). `@extend line-id` in place of `@line`
 * makes an existing line longer: write only the new moves, and a new @plan for the new final position.
 * Without --write it only reports.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildOpening } from '../src/core/repertoire.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = process.argv[2], write = process.argv.includes('--write');
if (!file) { console.error('usage: node scripts/add-lines.mjs <file> [--write]'); process.exit(1); }

function parseMoves(text) {
  const out = []; const re = /\{([^}]*)\}|\[=([^\]]*)\]|\[!([^\]]*)\]|([^\s{}[\]]+)/g; let m;
  while ((m = re.exec(text))) {
    if (m[1] !== undefined) out.at(-1).note = m[1].replace(/\s+/g, ' ').trim();
    else if (m[2] !== undefined) out.at(-1).alts = m[2].split(',').map(s => s.trim()).filter(Boolean);
    else if (m[3] !== undefined) {
      const [head, punish = ''] = m[3].split('|');
      const mm = head.match(/^\s*(\S+?)(\?!)?:\s*(.*)$/);
      if (!mm) throw new Error(`bad mistake "${m[3]}"`);
      (out.at(-1).mistakes ||= []).push({ san: mm[1], kind: mm[2] ? 'dubious' : 'mistake', why: mm[3].trim(), punish: punish.trim().split(/\s+/).filter(Boolean) });
    } else if (!/^\d+\.+$/.test(m[4])) out.push({ san: m[4].replace(/^\d+\.+/, '') });
  }
  return out;
}

const blocks = [];
let course = null, cur = null;
for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
  const line = raw.trim();
  if (!line || line.startsWith('#')) continue;
  if (line.startsWith('@course ')) { course = line.slice(8).trim(); continue; }
  if (line.startsWith('@line ')) {
    const [id, name, chapter, idea] = line.slice(6).split('|').map(s => s.trim());
    cur = { course, line: { id, name, chapter, free: false, idea, moves: [] }, text: '' }; blocks.push(cur); continue;
  }
  if (line.startsWith('@plan ')) { cur.line.plan = line.slice(6).trim(); continue; }
  if (line.startsWith('@free')) { cur.line.free = true; continue; }
  if (line.startsWith('@trap ')) { const [type, at, gain] = line.slice(6).trim().split(/\s+/); cur.line.trap = { type, at: +at, ...(gain ? { gain: +gain } : {}) }; continue; }
  if (line.startsWith('@extend ')) { cur = { course, extend: line.slice(8).trim(), line: { moves: [] }, text: '' }; blocks.push(cur); continue; }
  if (line.startsWith('@reviewed ')) { const [san, why] = line.slice(10).split('|').map(s => s.trim()); (cur.line.reviewed ||= {})[san] = why; continue; }
  cur.text += ' ' + line;
}

const cache = new Map();
const load = id => { if (!cache.has(id)) cache.set(id, JSON.parse(fs.readFileSync(path.join(root, `content/openings/${id}.json`)))); return cache.get(id); };
let ok = 0, bad = 0;
for (const b of blocks) {
  const o = load(b.course);
  try { b.line.moves = parseMoves(b.text); } catch (e) { console.log(`FAIL ${b.course}/${b.line.id}: ${e.message}`); bad++; continue; }
  if (b.extend) {
    const i = o.lines.findIndex(l => l.id === b.extend), old = o.lines[i];
    if (!old) { console.log(`FAIL ${b.course}/${b.extend}: no such line`); bad++; continue; }
    const next = { ...old, ...(b.line.plan ? { plan: b.line.plan } : {}), ...(b.line.reviewed ? { reviewed: { ...old.reviewed, ...b.line.reviewed } } : {}), moves: [...old.moves, ...b.line.moves] };
    const built = buildOpening({ ...o, lines: o.lines.map((l, k) => (k === i ? next : l)) });
    const before = buildOpening(o).errors, errs = built.errors.filter(e => !before.includes(e)), bl = built.lines[i];
    if (!errs.length && bl.plies.at(-1).by !== o.side) errs.push("a line must end on the student's move");
    if (errs.length) { console.log(`FAIL ${b.course}/${b.extend}: ${errs.join('; ')}`); bad++; continue; }
    for (const w of built.warnings.filter(w => w.includes(`/${b.extend}:`) && w.includes('second note'))) { const k = +w.match(/at ply (\d+)/)[1] - 1; if (k >= old.moves.length) delete next.moves[k].note; }
    const missing = bl.plies.slice(old.moves.length).filter(p => p.by === o.side && !p.edge.note).map(p => p.san);
    o.lines[i] = next; ok++;
    console.log(`ok   ${b.course}/${b.extend} (+${b.line.moves.length} plies)${missing.length ? `  no note yet: ${missing.join(' ')}` : ''}`);
    continue;
  }
  if (o.lines.some(l => l.id === b.line.id)) { console.log(`FAIL ${b.course}/${b.line.id}: id already used`); bad++; continue; }
  const seq = b.line.moves.map(m => m.san).join(' ');
  const dup = o.lines.find(x => { const t = x.moves.map(m => m.san).join(' '); return t === seq || t.startsWith(seq + ' '); });
  if (dup) { console.log(`FAIL ${b.course}/${b.line.id}: same moves as "${dup.name}"`); bad++; continue; }
  const side = o.side;
  const built = buildOpening({ ...o, lines: [...o.lines, b.line] });
  const errs = built.errors.filter(e => e.includes(`/${b.line.id}:`));
  if (errs.length) { console.log(`FAIL ${b.course}/${b.line.id}: ${errs.join('; ')}`); bad++; continue; }
  const bl = built.lines.at(-1);
  if (bl.plies.at(-1).by !== side) { console.log(`FAIL ${b.course}/${b.line.id}: a line must end on the student's move`); bad++; continue; }
  // A note on a position the course already explains is redundant: the first note wins, so drop ours.
  for (const w of built.warnings.filter(w => w.includes(`/${b.line.id}:`) && w.includes('second note'))) delete b.line.moves[+w.match(/at ply (\d+)/)[1] - 1].note;
  const warn = built.warnings.filter(w => w.includes(`/${b.line.id}:`) && !w.includes('second note'));
  // note coverage for the student's moves in this line (after the tree has merged notes)
  const missing = bl.plies.map((p, i) => [p, i]).filter(([p]) => p.by === side && !p.edge.note).map(([p, i]) => `${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'}${p.san}`);
  o.lines.push(b.line); ok++;
  console.log(`ok   ${b.course}/${b.line.id} (${b.line.moves.length} plies)${missing.length ? `  no note yet: ${missing.join(' ')}` : ''}${warn.length ? `  warnings: ${warn.map(w => w.split(': ').slice(1).join(': ')).join('; ')}` : ''}`);
}
if (write) for (const [id, o] of cache) fs.writeFileSync(path.join(root, `content/openings/${id}.json`), JSON.stringify(o, null, 2) + '\n');
console.log(`\n${ok} added, ${bad} failed${write ? '' : ' (dry run: pass --write to save)'}`);
