// Print a masters-explorer URL for the final position of each (non-trap) line
const { Chess } = require('chess.js');
const courses = JSON.parse(require('fs').readFileSync(__dirname + '/../site/courses.json', 'utf8'));
const only = process.argv.slice(2);
for (const c of courses) {
  if (c.multi) continue;
  c.lines.forEach((L, li) => {
    const key = `${c.id}#${li + 1}`;
    if (only.length && !only.includes(key)) return;
    const ch = new Chess(); const uci = [];
    for (const idx of L.path) { const m = ch.move(c.nodes[idx].m); uci.push(m.from + m.to + (m.promotion || '')); }
    console.log(key, L.path.length, `https://explorer.lichess.ovh/masters?play=${uci.join(',')}`);
  });
}
