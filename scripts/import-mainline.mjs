#!/usr/bin/env node
/**
 * Imports lines from Sai's Mainline prototype (branch sai-v1, folder data/) into ChessBoost courses.
 *
 *   node scripts/import-mainline.mjs /path/to/mainline [--write]
 *
 * - Lines of openings ChessBoost already teaches are added to that course only if they agree with the
 *   course in every shared position (one repertoire move per position). Others are reported and skipped.
 * - Openings ChessBoost does not have become new courses.
 * - Notes are converted to British spelling. "[=Nf3,O-O]" alternatives become `alts`.
 * - Imported lines start as Pro lines; `scripts/free-lines.mjs` picks the free ones per course.
 * Without --write it only prints what it would do.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { buildOpening } from '../src/core/repertoire.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = process.argv[2], write = process.argv.includes('--write');
if (!src) { console.error('usage: node scripts/import-mainline.mjs /path/to/mainline [--write]'); process.exit(1); }
const require = createRequire(import.meta.url);

const MAP = {
  'italian-game': 'italian', 'ruy-lopez': 'ruy', 'scotch-game': 'scotch', 'vienna-game': 'vienna',
  'london-system': 'london', 'queens-gambit': 'qgambit', 'caro-kann': 'caro', 'french-defense': 'french',
  'scandinavian': 'scandi', 'sicilian-najdorf': 'najdorf', 'kings-indian': 'kid', 'queens-gambit-declined': 'qgd',
};
const NEW = {
  'kings-gambit': { id: 'kingsgambit', group: 'e4', family: '1.e4 e5', eco: 'C30–C39' },
  'four-knights': { id: 'fourknights', group: 'e4', family: '1.e4 e5', eco: 'C47–C49' },
  'english-botvinnik': { id: 'english', group: 'other', family: '1.c4', eco: 'A25–A26' },
  'reti-opening': { id: 'reti', group: 'other', family: '1.Nf3', eco: 'A04–A09' },
  'sicilian-kan': { id: 'kan', group: 'vs-e4', family: 'Sicilian', eco: 'B41–B43' },
  'alekhine-defense': { id: 'alekhine', group: 'vs-e4', family: '1...Nf6', eco: 'B02–B05' },
  'petrov-defense': { id: 'petrov', group: 'vs-e4', family: '1.e4 e5', eco: 'C42–C43' },
  'grunfeld-defense': { id: 'grunfeld', group: 'vs-d4', family: 'Indian defences', eco: 'D70–D99' },
};
const CHAPTER = { 'Main line': 'Main lines', 'Sideline': 'Sidelines', 'Transposition': 'Sidelines', 'Anti-Sicilian': 'Anti-Sicilians', 'Must know': 'Main lines', 'Punish it': 'Traps', 'Trap': 'Traps' };
const LEVEL = { 1: 'Beginner', 2: 'Intermediate', 3: 'Advanced' };

const BRIT = [[/\bcenter/g, 'centre'], [/\bCenter/g, 'Centre'], [/\bDefense\b/g, 'Defence'], [/\bdefense/g, 'defence'], [/\bmaneuver/g, 'manoeuvre'], [/\bManeuver/g, 'Manoeuvre'],
  [/\bfavorable/g, 'favourable'], [/\bfavor\b/g, 'favour'], [/\bfavors\b/g, 'favours'], [/\bcolor/g, 'colour'], [/\banalyz/g, 'analys'], [/\brecogniz/g, 'recognis'], [/\brealiz/g, 'realis'],
  [/\borganiz/g, 'organis'], [/\bneutraliz/g, 'neutralis'], [/\bcentraliz/g, 'centralis'], [/\bharmoniz/g, 'harmonis'], [/\bjeopardiz/g, 'jeopardis'], [/\bminimiz/g, 'minimis'], [/\bmaximiz/g, 'maximis'],
  [/\bsimplif/g, 'simplif'], [/\boffense/g, 'offence'], [/\bpracticing/g, 'practising'], [/\bbehavior/g, 'behaviour'], [/\bhonor/g, 'honour'], [/\bmold/g, 'mould']];
const brit = t => { let s = (t || '').replace(/\s*—\s*/g, ', ').replace(/\s+/g, ' ').trim(); for (const [a, b] of BRIT) s = s.replace(a, b); return s.replace(/, ([a-z])/g, ', $1'); };
const slug = s => brit(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const firstSentence = t => { const m = brit(t).match(/^.*?[.!?](\s|$)/); return (m ? m[0] : brit(t)).trim(); };

/** "e4 {note} e5 Nf3 {note} [=d4,Bc4]" -> [{ san, note?, alts? }] */
function parsePgn(pgn) {
  const out = []; const re = /\{([^}]*)\}|\[=([^\]]*)\]|([^\s{}[\]]+)/g; let m;
  while ((m = re.exec(pgn))) {
    if (m[1] !== undefined) { if (out.length) out.at(-1).note = brit(m[1]); }
    else if (m[2] !== undefined) { if (out.length) out.at(-1).alts = m[2].split(',').map(s => s.trim()).filter(Boolean); }
    else if (!/^\d+\.+$/.test(m[3])) out.push({ san: m[3].replace(/^\d+\.+/, '') });
  }
  return out;
}

const courses = [];
for (const f of fs.readdirSync(path.join(src, 'data')).filter(f => /^0\d-.*\.js$/.test(f)).sort()) courses.push(...require(path.join(src, 'data', f)));

const report = [];
let added = 0, skipped = 0;
const index = JSON.parse(fs.readFileSync(path.join(root, 'content/index.json')));
for (const c of courses) {
  const target = MAP[c.id] || NEW[c.id]?.id;
  if (!target) { report.push(`skip course ${c.id} (no mapping)`); continue; }
  const file = path.join(root, `content/openings/${target}.json`);
  let o;
  if (fs.existsSync(file)) o = JSON.parse(fs.readFileSync(file));
  else {
    const n = NEW[c.id];
    o = { id: n.id, name: brit(c.name), side: c.side, eco: n.eco, group: n.group, family: n.family, level: LEVEL[c.level] || 'Intermediate', styles: c.style || [],
      popularity: index.openings.length + 1, intro: Math.max(2, (c.thumb || '').split(/\s+/).filter(Boolean).length || 4),
      summary: brit(c.blurb), plan: brit(c.about), ideas: (c.ideas || []).map(brit), lines: [] };
    if (!index.openings.includes(n.id)) index.openings.push(n.id);
  }
  const ids = new Set(o.lines.map(l => l.id));
  for (const l of c.lines) {
    let id = slug(l.name); if (ids.has(id)) id = slug(l.name + ' mainline');
    if (ids.has(id)) { report.push(`skip ${target}: ${l.name} (id taken)`); skipped++; continue; }
    const moves = parsePgn(l.pgn).map(m => {
      const x = { san: m.san };
      if (m.note) x.note = m.note;
      if (m.alts) x.alts = m.alts;
      return x;
    });
    const line = { id, name: brit(l.name), chapter: CHAPTER[l.tag] || 'Sidelines', free: false, idea: firstSentence(l.plan || l.name), plan: brit(l.plan || ''), moves, source: 'mainline' };
    if (!line.plan) delete line.plan;
    // alternatives belong to the student's moves only
    const side = o.side; moves.forEach((m, i) => { if (m.alts && ((i % 2 === 0 ? 'w' : 'b') !== side)) delete m.alts; });
    // skip near-duplicates: same moves, or one line is the start of the other
    const seq = moves.map(m => m.san).join(' ');
    const dup = o.lines.find(x => { const t = x.moves.map(m => m.san).join(' '); return t === seq || t.startsWith(seq + ' ') || seq.startsWith(t + ' '); });
    if (dup) { report.push(`skip ${target}: ${l.name} (duplicates "${dup.name}")`); skipped++; continue; }
    const trial = { ...o, lines: [...o.lines, line] };
    const b = buildOpening(trial);
    const errs = b.errors.filter(e => e.includes(`/${id}:`));
    if (errs.length) { report.push(`skip ${target}: ${l.name} -> ${errs[0].split(': ').slice(1).join(': ')}`); skipped++; continue; }
    // drop a note that would clash with an existing note on the same position
    const warnClash = b.warnings.filter(w => w.includes(`/${id}:`) && w.includes('second note'));
    if (warnClash.length) for (const w of warnClash) { const ply = +w.match(/at ply (\d+)/)[1]; delete line.moves[ply - 1].note; }
    o.lines.push(line); ids.add(id); added++;
    report.push(`add  ${target}: ${l.name} (${moves.length} plies)`);
  }
  if (write) { fs.writeFileSync(file, JSON.stringify(o, null, 2) + '\n'); }
}
if (write) fs.writeFileSync(path.join(root, 'content/index.json'), JSON.stringify(index, null, 2) + '\n');
console.log(report.join('\n'));
console.log(`\n${added} lines added, ${skipped} skipped${write ? '' : ' (dry run: pass --write to save)'}`);
