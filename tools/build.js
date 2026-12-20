// Builds site/courses.json from data/*.js
// - parses PGN-ish strings: SAN tokens, {notes}, [=alt1,alt2] also-playable moves
// - replays every move with chess.js (strict SAN) and fails on illegal moves
// - merges lines into one tree per course; fails if the student has two different moves in one position
// - sanity checks every student move: allows mate in 1 (error), leaves a piece en prise (warning)
const fs = require('fs');
const path = require('path');
const { Chess } = require('chess.js');
const T = require('../site/tactics.js');

const ROOT = path.join(__dirname, '..');
const files = fs.readdirSync(path.join(ROOT, 'data')).filter(f => f.endsWith('.js')).sort();
let courses = [];
for (const f of files) courses = courses.concat(require(path.join(ROOT, 'data', f)));

const errors = [], warnings = [];
const err = (c, m) => errors.push(`[${c}] ${m}`);
const warn = (c, m) => warnings.push(`[${c}] ${m}`);

function parse(pgn) {
  const out = [], re = /\{([^}]*)\}|\[=([^\]]*)\]|(\S+)/g;
  let m;
  while ((m = re.exec(pgn))) {
    if (m[1] !== undefined) { if (out.length) out[out.length - 1].note = (out[out.length - 1].note ? out[out.length - 1].note + ' ' : '') + m[1].trim().replace(/\s+/g, ' '); }
    else if (m[2] !== undefined) { if (out.length) out[out.length - 1].alts = m[2].split(/[,\s]+/).filter(Boolean); }
    else { const t = m[3]; if (/^\d+\.+$/.test(t) || /^\d+\.\.\.$/.test(t)) continue; out.push({ san: t.replace(/^\d+\.+/, '') }); }
  }
  return out;
}

const seenIds = new Set();
const output = [];
let totalLines = 0, totalNodes = 0, totalUserMoves = 0;

for (const c of courses) {
  if (seenIds.has(c.id)) err(c.id, 'duplicate course id');
  seenIds.add(c.id);
  const userColor = c.side; // 'w' or 'b'
  const nodes = []; // {m,p,n,a,fen}
  const kids = new Map(); // key parent|san -> idx
  const lines = [];
  for (const [li, L] of c.lines.entries()) {
    const toks = parse(L.pgn);
    const ch = new Chess();
    let parent = -1; const pathIdx = [];
    for (const [i, t] of toks.entries()) {
      const mover = ch.turn();
      const before = ch.fen();
      const mv = ch.move(t.san);
      if (!mv) { err(c.id, `line ${li + 1} "${L.name}": illegal move ${t.san} at ply ${i + 1} (after ${toks.slice(0, i).map(x => x.san).join(' ')})`); break; }
      if (mv.san !== t.san) warn(c.id, `SAN normalized ${t.san} -> ${mv.san}`);
      const key = parent + '|' + mv.san;
      let idx = kids.get(key);
      const isUser = mover === userColor;
      if (idx === undefined) {
        if (isUser && !c.multi) {
          for (const [k, v] of kids) if (k.startsWith(parent + '|') && nodes[v].m !== mv.san) err(c.id, `repertoire conflict at "${toks.slice(0, i).map(x => x.san).join(' ')}": ${nodes[v].m} vs ${mv.san}`);
        }
        idx = nodes.length;
        nodes.push({ m: mv.san, p: parent, n: t.note || null, a: t.alts || null, u: isUser ? 1 : 0, d: i });
        kids.set(key, idx);
        totalNodes++;
        if (isUser) {
          totalUserMoves++;
          const prob = T.mistakeReasons(before, mv.san, null);
          for (const r of prob) {
            if (r.kind === 'mate') err(c.id, `line ${li + 1}: student move ${mv.san} allows mate (${r.text})`);
            else if (!(L.sac || []).includes(i + 1)) warn(c.id, `line ${li + 1} "${L.name}" ply ${i + 1} ${mv.san}: ${r.text}`);
          }
        }
      } else {
        if (t.note) { if (!nodes[idx].n) nodes[idx].n = t.note; else if (nodes[idx].n !== t.note) warn(c.id, `two different notes for ${mv.san} at ply ${i + 1} (kept first)`); }
        if (t.alts) nodes[idx].a = Array.from(new Set([...(nodes[idx].a || []), ...t.alts]));
      }
      // validate alternatives are legal in the position before the move
      if (t.alts) {
        const tmp = new Chess(before);
        for (const a of t.alts) { if (!tmp.move(a)) err(c.id, `alt ${a} illegal at ply ${i + 1}`); tmp.load(before); }
      }
      pathIdx.push(idx);
      parent = idx;
    }
    if (pathIdx.length < 8) warn(c.id, `line ${li + 1} is short (${pathIdx.length} plies)`);
    const last = nodes[pathIdx[pathIdx.length - 1]];
    if (last && !last.u) warn(c.id, `line ${li + 1} "${L.name}" ends on the opponent's move`);
    if (lines.some(x => x.path[x.path.length - 1] === pathIdx[pathIdx.length - 1])) err(c.id, `line ${li + 1} duplicates an earlier line`);
    lines.push({ name: L.name, tag: L.tag || '', plan: L.plan || '', trap: !!L.trap, path: pathIdx });
    totalLines++;
  }
  // prefix lines (a line that ends inside another line)
  for (const [i, a] of lines.entries()) for (const [j, b] of lines.entries()) {
    if (i !== j && b.path.length > a.path.length && a.path.every((v, k) => b.path[k] === v)) warn(c.id, `line ${i + 1} is a prefix of line ${j + 1}`);
  }
  // notes coverage for student moves
  const missing = nodes.filter(n => n.u && !n.n).map(n => n.m + '@' + (n.d + 1));
  if (missing.length) warn(c.id, `student moves without notes: ${missing.join(', ')}`);
  // thumbnail position
  const th = new Chess();
  for (const s of (c.thumb || '').split(/\s+/).filter(Boolean)) if (!th.move(s)) err(c.id, `thumb move ${s} illegal`);
  output.push({
    id: c.id, name: c.name, side: c.side, group: c.group, eco: c.eco, level: c.level, style: c.style || [],
    blurb: c.blurb, about: c.about || '', ideas: c.ideas || [], free: c.free ?? 2, multi: !!c.multi,
    thumb: th.fen(), lines, nodes: nodes.map(n => { const o = { m: n.m, p: n.p }; if (n.n) o.n = n.n; if (n.a) o.a = n.a; return o; })
  });
}

console.log(`courses ${output.length} · lines ${totalLines} · nodes ${totalNodes} · student moves ${totalUserMoves}`);
if (warnings.length) { console.log(`\n${warnings.length} warnings:`); warnings.forEach(w => console.log('  ' + w)); }
if (errors.length) { console.log(`\n${errors.length} ERRORS:`); errors.forEach(e => console.log('  ' + e)); process.exitCode = 1; }
fs.mkdirSync(path.join(ROOT, 'site'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'site', 'courses.json'), '[\n' + output.map(o => JSON.stringify(o)).join(',\n') + '\n]\n');
