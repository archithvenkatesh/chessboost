// Extra audit: for every student move, is there free material the course ignores?
// For every opponent move in non-trap lines, does it hang material?
const { Chess } = require('chess.js');
const T = require('../site/tactics.js');
const courses = JSON.parse(require('fs').readFileSync(__dirname + '/../site/courses.json', 'utf8'));
let n = 0;
for (const c of courses) {
  for (const L of c.lines) {
    const ch = new Chess();
    for (const [i, idx] of L.path.entries()) {
      const node = c.nodes[idx];
      const before = ch.fen();
      const mover = ch.turn();
      const isUser = mover === c.side;
      if (isUser) {
        const opp = mover === 'w' ? 'b' : 'w';
        const free = T.enPrise(before, opp).filter(h => h.loss >= 2);
        if (free.length) {
          const g = T.captureGain(before, node.m);
          if (g < free[0].loss) { console.log(`[${c.id}] ${L.name} ply ${i + 1}: course plays ${node.m} but ${free[0].by} wins ${free[0].type} (+${free[0].loss})`); n++; }
        }
      }
      ch.move(node.m);
      if (!isUser && !L.trap) {
        const hang = T.enPrise(ch.fen(), mover).filter(h => h.loss >= 2);
        const m = ch.history({ verbose: true }).slice(-1)[0];
        for (const h of hang) {
          const net = h.sq === m.to && m.captured ? h.loss - T.VAL[m.captured] : h.loss;
          if (net >= 2) { console.log(`[${c.id}] ${L.name} ply ${i + 1}: opponent ${node.m} hangs ${h.type} on ${h.sq} (${h.by})`); n++; }
        }
      }
    }
  }
}
console.log(n + ' findings');
