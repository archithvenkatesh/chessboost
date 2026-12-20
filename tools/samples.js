// Generates site/samples.json: clearly-labelled sample games for the Insights demo.
// A made-up player: Italian/Ruy as White, Caro-Kann/King's Indian as Black, with a few habits
// (recurring deviations) and recurring opponent surprises, so the dashboard has something to find.
const fs = require('fs');
const { Chess } = require('chess.js');
const T = require('../site/tactics.js');
const courses = JSON.parse(fs.readFileSync(__dirname + '/../site/courses.json', 'utf8'));
const byId = Object.fromEntries(courses.map(c => [c.id, c]));
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rnd() * a.length)];
const lineMoves = (c, L) => L.path.map(i => c.nodes[i].m);

function weight(m, ply) {
  let s = 1;
  if (m.flags.includes('k') || m.flags.includes('q')) s += 6;
  if ((m.piece === 'n' || m.piece === 'b') && /[18]/.test(m.from[1])) s += 5;
  if (m.piece === 'p' && 'cdef'.includes(m.from[0])) s += 3;
  if (m.piece === 'p' && 'ah'.includes(m.from[0])) s -= .6;
  if (m.piece === 'k' && !/[kq]/.test(m.flags)) s -= 3;
  if (m.piece === 'q' && ply < 12) s -= .8;
  if (m.captured) s += 2.5;
  return Math.max(.15, s);
}
// sample a reasonable move by weight; reject blunders unless allowed (checks only the sampled moves)
function plausible(ch, allowBlunder) {
  const fen = ch.fen(), ply = ch.history().length, moves = ch.moves({ verbose: true });
  if (!moves.length) return null;
  const w = moves.map(m => weight(m, ply)), tot = w.reduce((a, b) => a + b, 0);
  for (let tries = 0; tries < 8; tries++) {
    let r = rnd() * tot, k = 0;
    while ((r -= w[k]) > 0) k++;
    const m = moves[Math.min(k, moves.length - 1)];
    if (allowBlunder || !T.mistakeReasons(fen, m.san, null).length) return m.san;
  }
  return moves[0].san;
}

const habits = {
  'italian-game': [{ prefix: 'e4 e5 Nf3 Nc6 Bc4 Bc5', move: 'Nc3' }, { prefix: 'e4 e5 Nf3 Nc6 Bc4 Nf6', move: 'Ng5' }],
  'ruy-lopez': [{ prefix: 'e4 e5 Nf3 Nc6 Bb5 a6', move: 'Bxc6' }, { prefix: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7', move: 'd3' }],
  'caro-kann': [{ prefix: 'e4 c6 d4 d5 e5', move: 'e6' }, { prefix: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4', move: 'Nf6' }],
  'kings-indian': [{ prefix: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2', move: 'c5' }],
};
const offbook = {
  w: [['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6'], ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4'], ['e4', 'c5', 'Nc3', 'Nc6'], ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Bb4'], ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5']],
  b: [['Nf3', 'Nf6', 'g3', 'g6', 'Bg2', 'Bg7'], ['c4', 'Nf6', 'Nc3', 'g6', 'e4', 'd6'], ['Nf3', 'd5', 'g3']],
};
const plans = [{ color: 'w', courses: ['italian-game', 'italian-game', 'ruy-lopez'] }, { color: 'b', courses: ['caro-kann', 'caro-kann', 'kings-indian'] }];
const games = [];
const today = new Date(2026, 11, 19);
for (let g = 0; g < 72; g++) {
  const plan = rnd() < 0.52 ? plans[0] : plans[1], color = plan.color;
  let book, kind, forced = null;
  const r = rnd();
  if (r < 0.16) { book = pick(offbook[color]).slice(); kind = 'offbook'; }
  else {
    const c = byId[pick(plan.courses)];
    const L = rnd() < 0.7 ? c.lines[Math.floor(rnd() * Math.min(2, c.lines.length))] : pick(c.lines);
    book = lineMoves(c, L);
    if (r < 0.56) {
      kind = 'user';
      const hs = habits[c.id] || [];
      if (hs.length && rnd() < 0.65) { const h = pick(hs); book = h.prefix.split(' '); forced = h.move; }
      else { const ups = book.map((_, i) => i).filter(i => (i % 2 === 0) === (color === 'w') && i >= 2); book = book.slice(0, pick(ups.slice(0, 7))); }
    } else if (r < 0.8) {
      kind = 'opp'; const ops = book.map((_, i) => i).filter(i => (i % 2 === 0) !== (color === 'w') && i >= 3); book = book.slice(0, pick(ops.slice(0, 6)));
    } else kind = 'full';
  }
  const ch = new Chess();
  for (const m of book) if (!ch.move(m)) throw new Error('bad sample ' + book.join(' '));
  if (forced) ch.move(forced);
  else if (kind === 'user' || kind === 'opp') ch.move(plausible(ch, kind === 'user' && rnd() < 0.3));
  const extra = 12 + Math.floor(rnd() * 16);
  for (let k = 0; k < extra && !ch.game_over(); k++) { const m = plausible(ch, rnd() < 0.06); if (!m) break; ch.move(m); }
  const p = rnd(), winP = kind === 'full' ? 0.62 : kind === 'user' ? (forced === 'e6' || forced === 'Ng5' ? 0.25 : 0.38) : kind === 'opp' ? 0.46 : 0.4;
  const res = p < winP ? 'win' : p < winP + 0.1 ? 'draw' : 'loss';
  const result = res === 'draw' ? '1/2-1/2' : (res === 'win') === (color === 'w') ? '1-0' : '0-1';
  const d = new Date(today.getTime() - Math.floor(rnd() * 80) * 86400000);
  const myElo = 1340 + Math.floor(rnd() * 70) - 35, oppElo = myElo + Math.floor(rnd() * 160) - 80;
  games.push({
    white: color === 'w' ? 'you' : `opponent_${100 + g}`, black: color === 'b' ? 'you' : `opponent_${100 + g}`,
    whiteElo: color === 'w' ? myElo : oppElo, blackElo: color === 'b' ? myElo : oppElo,
    result, end: d.getTime(), timeClass: pick(['blitz', 'blitz', 'rapid', 'bullet']), moves: ch.history().join(' ')
  });
}
// Results follow how the opening went (classified the same way the site does), so the demo tells a coherent story.
const key = f => f.split(' ').slice(0, 3).join(' ');
const idx = new Map(), add = (k, e) => { if (!idx.has(k)) idx.set(k, []); idx.get(k).push(e); };
for (const c of courses) { if (c.multi) continue; const ch = new Chess(), root = ch.fen(), fens = []; add(key(root), { c, n: -1 }); c.nodes.forEach((n, i) => { ch.load(n.p < 0 ? root : fens[n.p]); ch.move(n.m); fens[i] = ch.fen(); add(key(fens[i]), { c, n: i }); }); c.k = c.nodes.map(() => []); c.r = []; c.nodes.forEach((n, i) => (n.p < 0 ? c.r : c.k[n.p]).push(i)); }
const look = (f, col) => (idx.get(key(f)) || []).filter(e => e.c.side === col);
for (const g of games) {
  const col = g.white === 'you' ? 'w' : 'b', mv = g.moves.split(' '), ch = new Chess();
  let last = { i: 0, e: look(ch.fen(), col) }, ev = null;
  for (let i = 0; i < mv.length; i++) { ch.move(mv[i]); const e = look(ch.fen(), col); if (e.length) { last = { i: i + 1, e }; continue; } ev = i; break; }
  let type = 'stay';
  if (ev != null && last.e.some(x => (x.n < 0 ? x.c.r : x.c.k[x.n]).length) && (ev % 2 === 0) === (col === 'w')) type = 'dev';
  else if (last.i < 4) type = 'short';
  const winP = { dev: 0.3, stay: 0.6, short: 0.42 }[type], q = rnd();
  const res = q < winP ? 'win' : q < winP + 0.1 ? 'draw' : 'loss';
  g.result = res === 'draw' ? '1/2-1/2' : (res === 'win') === (col === 'w') ? '1-0' : '0-1';
}
games.sort((a, b) => b.end - a.end);
fs.writeFileSync(__dirname + '/../site/samples.json', '[\n' + games.map(x => JSON.stringify(x)).join(',\n') + '\n]\n');
console.log('sample games:', games.length);
