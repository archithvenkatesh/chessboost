// Builds site/courses.json from data/*.js
// - a line is a PGN-ish string (SAN tokens, {notes}, [=alt1,alt2] also-playable moves)
//   or, for imported ChessBoost courses, an array of {san, note, mistakes}
// - replays every move with chess.js (strict SAN) and fails on illegal moves
// - merges lines into one tree per course; fails if the student has two different moves in one position
// - sanity checks every student move: allows mate in 1 (error), leaves a piece en prise (warning)
// - ChessBoost student moves without a note get a short factual description (flag f), as ChessBoost does
// - ChessBoost's common mistakes are checked move by move, and also attached to Mainline courses
//   that reach the same position with the same course move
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
const key4 = fen => fen.split(' ').slice(0, 4).join(' ');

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

// What a move physically does, for ChessBoost moves that have no written note yet.
// Same rules as ChessBoost's src/core/describe.js, in its British spelling.
const PNAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const CENTRE = new Set(['c4', 'd4', 'e4', 'f4', 'c5', 'd5', 'e5', 'f5']);
function describe(mv, prevTo) {
  const home = mv.color === 'w' ? '1' : '8';
  let s;
  if (mv.flags.includes('k')) s = 'Castles kingside. The king is safe and the rook comes towards the centre.';
  else if (mv.flags.includes('q')) s = 'Castles queenside. The king goes to safety and the rook lands on the d-file at once.';
  else if (mv.captured) s = prevTo === mv.to ? `Recaptures on ${mv.to}, keeping the material level.` : `Takes the ${PNAME[mv.captured]} on ${mv.to}.`;
  else if ((mv.piece === 'n' || mv.piece === 'b') && mv.from[1] === home) s = `Develops the ${PNAME[mv.piece]} to ${mv.to}.`;
  else if (mv.piece === 'p') s = CENTRE.has(mv.to) ? 'Claims space in the centre.' : /^[ah][36]$/.test(mv.to) ? 'A useful waiting move that takes a square away from the opponent’s pieces.' : `Pushes the pawn to ${mv.to}.`;
  else s = `Moves the ${PNAME[mv.piece]} to ${mv.to}.`;
  if (mv.san.includes('#')) s += ' Checkmate.'; else if (mv.san.includes('+')) s += ' It comes with check.';
  return s;
}

const seenIds = new Set();
const output = [];
const tot = { lines: 0, nodes: 0, user: 0, mistakes: 0, fallback: 0, attached: 0 };

for (const [ci, c] of courses.entries()) {
  if (seenIds.has(c.id)) err(c.id, 'duplicate course id');
  seenIds.add(c.id);
  const isCB = c.src === 'chessboost';
  const userColor = c.side; // 'w' or 'b'
  const nodes = []; // {m,p,n,a,x,f,u,d,b,mv}
  const kids = new Map(); // key parent|san -> idx
  const lines = [];
  for (const [li, L] of c.lines.entries()) {
    const toks = L.moves ? L.moves.map(m => ({ san: m.san, note: m.note ? m.note.trim().replace(/\s+/g, ' ') : undefined, mistakes: m.mistakes })) : parse(L.pgn);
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
        nodes.push({ m: mv.san, p: parent, n: t.note || null, a: t.alts || null, u: isUser ? 1 : 0, d: i, b: key4(before), mv });
        kids.set(key, idx);
        tot.nodes++;
        if (isUser) {
          tot.user++;
          const prob = T.mistakeReasons(before, mv.san, null);
          for (const r of prob) {
            if (r.kind === 'mate') err(c.id, `line ${li + 1}: student move ${mv.san} allows mate (${r.text})`);
            else if (!(L.sac || []).includes(i + 1) && !L.trap) warn(c.id, `line ${li + 1} "${L.name}" ply ${i + 1} ${mv.san}: ${r.text}`);
          }
        }
      } else {
        if (t.note) {
          if (!nodes[idx].n) nodes[idx].n = t.note;
          else if (nodes[idx].n !== t.note) warn(c.id, `two different notes for ${mv.san} at ply ${i + 1} (kept first)`);
        }
        if (t.alts) nodes[idx].a = Array.from(new Set([...(nodes[idx].a || []), ...t.alts]));
      }
      // validate alternatives are legal in the position before the move
      if (t.alts) {
        const tmp = new Chess(before);
        for (const a of t.alts) { if (!tmp.move(a)) err(c.id, `alt ${a} illegal at ply ${i + 1}`); tmp.load(before); }
      }
      // common mistakes: wrong moves the student might play instead of this one, with the refutation
      if (t.mistakes && t.mistakes.length) {
        if (!isUser) err(c.id, `line ${li + 1}: mistakes listed on an opponent move at ply ${i + 1}`);
        for (const x of t.mistakes) {
          const tmp = new Chess(before), wm = tmp.move(x.san);
          if (!wm) { err(c.id, `line ${li + 1}: mistake ${x.san} is illegal at ply ${i + 1}`); continue; }
          if (wm.san === mv.san) { err(c.id, `line ${li + 1}: mistake ${x.san} is the course move at ply ${i + 1}`); continue; }
          const r = [];
          for (const s of x.punish || []) { const pm = tmp.move(s); if (!pm) { err(c.id, `line ${li + 1}: refutation ${s} is illegal after ${x.san} at ply ${i + 1}`); break; } r.push(pm.san); }
          const list = nodes[idx].x || (nodes[idx].x = []);
          if (!list.some(y => y.s === wm.san)) { list.push({ s: wm.san, k: x.kind === 'dubious' ? 'dubious' : 'mistake', w: String(x.why || '').trim(), r }); tot.mistakes++; }
        }
      }
      pathIdx.push(idx);
      parent = idx;
    }
    if (pathIdx.length < 8) warn(c.id, `line ${li + 1} is short (${pathIdx.length} plies)`);
    const last = nodes[pathIdx[pathIdx.length - 1]];
    if (last && !last.u) warn(c.id, `line ${li + 1} "${L.name}" ends on the opponent's move`);
    if (lines.some(x => x.path[x.path.length - 1] === pathIdx[pathIdx.length - 1])) err(c.id, `line ${li + 1} duplicates an earlier line`);
    const out = { name: L.name, tag: L.tag || '', plan: L.plan || '', trap: !!L.trap, path: pathIdx };
    if (L.idea) out.idea = L.idea;
    if (L.trapType && Number.isInteger(L.trapAt)) {
      if (L.trapAt < 0 || L.trapAt >= pathIdx.length || nodes[pathIdx[L.trapAt]].u) err(c.id, `line ${li + 1}: trap marker ${L.trapAt} is not an opponent move`);
      else { out.trapType = L.trapType; out.trapAt = L.trapAt; }
    }
    lines.push(out);
    tot.lines++;
  }
  // prefix lines (a line that ends inside another line)
  for (const [i, a] of lines.entries()) for (const [j, b] of lines.entries()) {
    if (i !== j && b.path.length > a.path.length && a.path.every((v, k) => b.path[k] === v)) warn(c.id, `line ${i + 1} is a prefix of line ${j + 1}`);
  }
  // notes for student moves: ChessBoost gets factual fallbacks, Mainline must be complete
  if (isCB) {
    // ChessBoost writes a note once per position, so a move reached by another move order borrows it
    const byPos = new Map();
    for (const nd of nodes) if (nd.n) byPos.set(nd.b + '|' + nd.m, nd.n);
    for (const nd of nodes) if (!nd.n && byPos.has(nd.b + '|' + nd.m)) nd.n = byPos.get(nd.b + '|' + nd.m);
    for (const nd of nodes) if (nd.u && !nd.n) { nd.n = describe(nd.mv, nd.p >= 0 ? nodes[nd.p].mv.to : null); nd.f = 1; tot.fallback++; }
  } else {
    const missing = nodes.filter(n => n.u && !n.n).map(n => n.m + '@' + (n.d + 1));
    if (missing.length) warn(c.id, `student moves without notes: ${missing.join(', ')}`);
  }
  // thumbnail position
  const th = new Chess();
  for (const s of (c.thumb || '').split(/\s+/).filter(Boolean)) if (!th.move(s)) err(c.id, `thumb move ${s} illegal`);
  output.push({
    id: c.id, name: c.name, side: c.side, group: c.group, eco: c.eco, level: c.level, style: c.style || [],
    blurb: c.blurb, about: c.about || '', ideas: c.ideas || [], free: c.free ?? 2, multi: !!c.multi,
    src: isCB ? 'chessboost' : 'mainline', twin: c.twin || null, diff: 0,
    thumb: th.fen(), lines, nodes, order: ci
  });
}

// Twins: the same opening taught by both versions. Link both ways and count where they disagree.
const byId = Object.fromEntries(output.map(o => [o.id, o]));
for (const o of output.filter(o => o.src === 'chessboost' && o.twin)) {
  const m = byId[o.twin];
  if (!m) { err(o.id, `twin ${o.twin} not found`); o.twin = null; continue; }
  if (m.side !== o.side) { err(o.id, `twin ${o.twin} is for the other side`); o.twin = null; continue; }
  m.twin = o.id;
  const pick = c => { const r = new Map(); for (const n of c.nodes) if (n.u) r.set(n.b, n.m); return r; };
  const a = pick(m), b = pick(o);
  let d = 0; for (const [k, v] of a) if (b.has(k) && b.get(k) !== v) d++;
  m.diff = o.diff = d;
}

// ChessBoost's common mistakes also apply in Mainline courses that reach the same position and
// expect the same move. A move Mainline lists as playable there is not marked as a mistake.
const mk = new Map();
for (const o of output) if (o.src === 'chessboost') for (const n of o.nodes) if (n.x) {
  const k = n.b + '|' + n.m; mk.set(k, [...(mk.get(k) || []), ...n.x]);
}
for (const o of output) if (o.src === 'mainline') for (const n of o.nodes) {
  const xs = n.u && mk.get(n.b + '|' + n.m); if (!xs) continue;
  for (const x of xs) {
    if ((n.a || []).includes(x.s) || (n.x || []).some(y => y.s === x.s)) continue;
    (n.x || (n.x = [])).push(x); tot.attached++;
  }
}

// Catalog order: White e4, d4, flank, Black vs e4, vs d4, then traps; Mainline before ChessBoost.
const RANK = { e4: 0, d4: 1, flank: 2, 'vs-e4': 3, 'vs-d4': 4, 'vs-other': 5, traps: 6 };
output.sort((a, b) => (RANK[a.group] ?? 5) - (RANK[b.group] ?? 5) || (a.side === b.side ? 0 : a.side === 'w' ? -1 : 1) || (a.src === b.src ? 0 : a.src === 'mainline' ? -1 : 1) || a.order - b.order);
for (const o of output) {
  delete o.order;
  o.nodes = o.nodes.map(n => { const r = { m: n.m, p: n.p }; if (n.n) r.n = n.n; if (n.f) r.f = 1; if (n.a) r.a = n.a; if (n.x) r.x = n.x; return r; });
}

const nML = output.filter(o => o.src === 'mainline').length, nCB = output.length - nML;
console.log(`courses ${output.length} (Mainline ${nML}, ChessBoost ${nCB}) · lines ${tot.lines} · nodes ${tot.nodes} · student moves ${tot.user}`);
console.log(`ChessBoost: ${tot.mistakes} common mistakes (${tot.attached} also attached to Mainline courses) · ${tot.fallback} student moves with a factual description instead of a note`);
console.log(`twins: ${output.filter(o => o.src === 'mainline' && o.twin).map(o => `${o.id} (${o.diff} different choices)`).join(', ')}`);
if (warnings.length) { console.log(`\n${warnings.length} warnings:`); warnings.forEach(w => console.log('  ' + w)); }
if (errors.length) { console.log(`\n${errors.length} ERRORS:`); errors.forEach(e => console.log('  ' + e)); process.exitCode = 1; }
fs.mkdirSync(path.join(ROOT, 'site'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'site', 'courses.json'), '[\n' + output.map(o => JSON.stringify(o)).join(',\n') + '\n]\n');
