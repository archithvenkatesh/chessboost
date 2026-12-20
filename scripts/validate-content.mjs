#!/usr/bin/env node
/**
 * Validates every opening in content/openings against the rules in docs/CONTENT_GUIDE.md.
 * Errors fail CI. Warnings are printed and should be fixed when you touch a file.
 *
 *   node scripts/validate-content.mjs            # all openings
 *   node scripts/validate-content.mjs italian    # one opening
 *   node scripts/validate-content.mjs --stats    # also print coverage statistics
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildOpening } from '../src/core/repertoire.js';
import { checkTrap, checkPunish } from '../src/core/verify.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const stats = args.includes('--stats');
const only = args.filter(a => !a.startsWith('--'));
const index = JSON.parse(fs.readFileSync(path.join(root, 'content/index.json'), 'utf8'));

const REQUIRED = ['id', 'name', 'side', 'eco', 'group', 'family', 'level', 'styles', 'summary', 'plan', 'ideas', 'lines'];
const GROUPS = ['e4', 'd4', 'other', 'vs-e4', 'vs-d4', 'vs-other'];
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
let errors = 0, warnings = 0;
const totals = { openings: 0, lines: 0, free: 0, positions: 0, notes: 0, mistakes: 0 };
const err = (f, m) => { console.log(`  error   ${f}: ${m}`); errors++; };
const warn = (f, m) => { console.log(`  warning ${f}: ${m}`); warnings++; };

const files = fs.readdirSync(path.join(root, 'content/openings')).filter(f => f.endsWith('.json'));
for (const id of index.openings) if (!files.includes(id + '.json')) err('content/index.json', `lists "${id}" but content/openings/${id}.json does not exist`);
for (const f of files) if (!index.openings.includes(f.replace('.json', ''))) err('content/index.json', `does not list ${f}`);

for (const f of files) {
  const id = f.replace('.json', '');
  if (only.length && !only.includes(id)) continue;
  const file = `content/openings/${f}`;
  let o;
  try { o = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')); } catch (e) { err(file, 'invalid JSON: ' + e.message); continue; }
  for (const k of REQUIRED) if (o[k] === undefined) err(file, `missing field "${k}"`);
  if (o.id !== id) err(file, `id "${o.id}" must match the file name`);
  if (!['w', 'b'].includes(o.side)) err(file, 'side must be "w" or "b"');
  if (!GROUPS.includes(o.group)) err(file, `group must be one of ${GROUPS.join(', ')}`);
  if (!LEVELS.includes(o.level)) err(file, `level must be one of ${LEVELS.join(', ')}`);
  if (!Array.isArray(o.lines) || !o.lines.length) { err(file, 'needs at least one line'); continue; }
  if (!o.lines.some(l => l.free)) err(file, 'at least one line must be free');
  const ids = new Set();
  for (const l of o.lines) {
    if (!l.id || !/^[a-z0-9-]+$/.test(l.id)) err(file, `line "${l.name}" needs a kebab-case id`);
    if (ids.has(l.id)) err(file, `duplicate line id "${l.id}"`);
    ids.add(l.id);
    if (!l.name || !l.idea || !l.chapter || !l.plan) err(file, `line "${l.id}" needs name, chapter, idea and plan`);
    if (l.trap && !['set', 'avoid'].includes(l.trap.type)) err(file, `line "${l.id}": trap.type must be "set" or "avoid"`);
  }
  const b = buildOpening(o);
  b.errors.forEach(e => err(file, e));
  b.warnings.forEach(w => warn(file, w));
  for (const l of b.lines) {
    const last = l.plies[l.plies.length - 1];
    if (last && last.by !== o.side) warn(file, `line "${l.id}" ends on the opponent's move ${last.san}; end on a move the student plays`);
  }
  // Traps must prove what they claim: mate, or a material gain that survives the forcing captures.
  for (const l of b.lines) {
    if (!l.trap) continue;
    const r = checkTrap(l, o.side);
    if (!r.ok) err(file, `trap "${l.id}": ${r.detail}`);
    else totals.traps = (totals.traps || 0) + 1;
    if (stats && r.ok && r.type !== 'avoid') console.log(`  trap ${id}/${l.id}: ${r.mate ? 'mate' : `+${r.gain} material`}`);
  }
  // Every refutation that claims mate must really be mate.
  for (const n of b.nodes.values()) for (const m of n.mistakes.values()) {
    const p = checkPunish(n.fen, m.san, (m.punish || []).map(x => x.san || x));
    if (p) err(file, `mistake ${m.san}: ${p}`);
  }
  // Every student move should be explained somewhere in the tree.
  let bare = 0;
  for (const n of b.nodes.values()) for (const e of n.moves.values()) {
    if (e.by === o.side && !e.note) bare++;
    if (e.note) totals.notes++;
    if (e.note && e.note.length > 420) warn(file, `note on ${e.san} is ${e.note.length} characters; keep notes under 420`);
  }
  for (const n of b.nodes.values()) for (const m of n.mistakes.values()) {
    totals.mistakes++;
    if (!m.why || m.why.length < 40) warn(file, `mistake ${m.san} needs a fuller explanation`);
  }
  if (bare) warn(file, `${bare} student moves have no explanation`);
  totals.openings++; totals.lines += o.lines.length; totals.free += o.lines.filter(l => l.free).length; totals.positions += b.nodes.size;
  if (stats) console.log(`  ${id.padEnd(10)} ${String(o.lines.length).padStart(3)} lines  ${String(b.nodes.size).padStart(4)} positions  ${bare} unexplained student moves`);
}
console.log(`\n${totals.openings} openings, ${totals.lines} lines (${totals.free} free), ${totals.traps || 0} verified traps, ${totals.positions} positions, ${totals.notes} notes, ${totals.mistakes} mistake explanations`);
console.log(`${errors} errors, ${warnings} warnings`);
process.exit(errors ? 1 : 0);
