#!/usr/bin/env node
/**
 * Explorer step 2: keeps the positions reached in at least --min-games games and their main moves,
 * and finds each position's FEN by replaying kept moves from the start position.
 *
 *   node scripts/explorer/select.mjs --in counts.tsv --out positions.jsonl --min-games 50
 *
 * Output: one JSON object per line: { h, fen, n, moves: [[san, white, draws, black], ...] }, most played first.
 * A move is kept if it was played at least 3 times and in at least 0.5% of the games (up to 12 moves).
 */
import { createReadStream, createWriteStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { Chess } from '../../src/core/engine.js';
import { posHash } from '../../src/core/poskey.js';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const IN = arg('in', 'counts.tsv'), OUT = arg('out', 'positions.jsonl'), MIN = +arg('min-games', 50);

const pos = new Map();
let meta = null;
for await (const line of createInterface({ input: createReadStream(IN), crlfDelay: Infinity })) {
  const f = line.split('\t');
  if (f[0] === '#games') { meta = { games: +f[1], min: +f[2], max: +f[3], plies: +f[4] }; continue; }
  const [h, san, w, d, b] = f, n = +w + +d + +b;
  let p = pos.get(h);
  if (!p) { p = { n: 0, moves: [] }; pos.set(h, p); }
  p.n += n; p.moves.push([san, +w, +d, +b]);
}
// Only positions with enough games, and only their main moves.
for (const [h, p] of pos) {
  if (p.n < MIN) { pos.delete(h); continue; }
  p.moves = p.moves.filter(m => m[1] + m[2] + m[3] >= Math.max(3, p.n * 0.005)).sort((a, b) => (b[1] + b[2] + b[3]) - (a[1] + a[2] + a[3])).slice(0, 12);
}
// FENs by breadth-first replay from the start.
const start = new Chess(), out = createWriteStream(OUT), done = new Set();
let queue = [start.fen()], written = 0;
while (queue.length) {
  const next = [];
  for (const fen of queue) {
    const c = new Chess(fen), h = posHash(c.key());
    if (done.has(h) || !pos.has(h)) continue;
    done.add(h);
    const p = pos.get(h);
    out.write(JSON.stringify({ h, fen: c.key() + ' 0 1', n: p.n, moves: p.moves }) + '\n'); written++;
    for (const [san] of p.moves) { const d = new Chess(fen); if (d.move(san)) next.push(d.fen()); }
  }
  queue = next;
}
out.end(JSON.stringify({ meta: { ...meta, minGames: MIN, positions: written } }) + '\n');
await new Promise(r => out.on('finish', r));
console.error(`${written} positions (of ${pos.size} with ${MIN}+ games) written to ${OUT}`);
