#!/usr/bin/env node
/**
 * Explorer step 3: Stockfish score and best move for every kept position, then writes the shard files.
 *
 *   node scripts/explorer/evaluate.mjs --in positions.jsonl --out data/explorer --stockfish /usr/games/stockfish --nodes 150000
 *   (--nodes 0 skips Stockfish, for quick local runs)
 *
 * Output: data/explorer/<000..1ff>.json, each { "<position id>": [games, score, best, [[san, w, d, b], ...]] }
 *   score: centipawns from White's point of view; mate in n is +-(10000 - n). null without Stockfish.
 *   best:  Stockfish's move in SAN.
 * plus data/explorer/meta.json with the source month, game count, rating band and engine settings,
 * and data/explorer/named.json: { "<position id>": games } for every named opening in the data.
 */
import { createReadStream, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { Chess } from '../../src/core/engine.js';
import { uci } from '../../src/core/repertoire.js';
import { shardOf, SHARDS } from '../../src/core/poskey.js';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const IN = arg('in', 'positions.jsonl'), OUT = arg('out', 'data/explorer'), SF = arg('stockfish', 'stockfish');
const NODES = +arg('nodes', 150000), JOBS = +arg('threads', Math.max(1, cpus().length)), MONTH = arg('month', '');

const positions = [];
let meta = {};
for await (const line of createInterface({ input: createReadStream(IN), crlfDelay: Infinity })) {
  if (!line) continue;
  const o = JSON.parse(line);
  if (o.meta) meta = o.meta; else positions.push(o);
}

function engine() {
  const p = spawn(SF, [], { stdio: ['pipe', 'pipe', 'inherit'] });
  let buf = '', waiter = null;
  p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); waiter?.(l); } });
  const send = s => p.stdin.write(s + '\n');
  const until = (test, onLine) => new Promise(res => { waiter = l => { onLine?.(l); if (test(l)) { waiter = null; res(l); } }; });
  return {
    async init() { send('uci'); await until(l => l === 'uciok'); send('setoption name Hash value 64'); send('setoption name Threads value 1'); send('isready'); await until(l => l === 'readyok'); },
    async eval(fen) {
      let score = null;
      send('position fen ' + fen); send(`go nodes ${NODES}`);
      const last = await until(l => l.startsWith('bestmove'), l => {
        const m = / score (cp|mate) (-?\d+)/.exec(l);
        if (m && !/ multipv [2-9]/.test(l) && !/ (lowerbound|upperbound)/.test(l)) score = m[1] === 'cp' ? +m[2] : (m[2] > 0 ? 10000 - +m[2] : -10000 - +m[2]);
      });
      return { score, best: last.split(' ')[1] };
    },
    quit() { send('quit'); },
  };
}

const t0 = Date.now();
if (NODES > 0) {
  let next = 0, done = 0;
  await Promise.all([...Array(JOBS)].map(async () => {
    const e = engine(); await e.init();
    while (next < positions.length) {
      const p = positions[next++], c = new Chess(p.fen);
      if (!c.moves().length) continue;
      const { score, best } = await e.eval(p.fen);
      p.score = score == null ? null : c.turn === 'w' ? score : -score;
      const m = best && best !== '(none)' ? c.moves().find(x => uci(x) === best) : null;
      p.best = m ? c.san(m) : null;
      if (++done % 5000 === 0) console.error(`${done}/${positions.length} evaluated, ${((Date.now() - t0) / 60000).toFixed(1)} min`);
    }
    e.quit();
  }));
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const shards = new Map();
for (const p of positions) {
  const s = shardOf(p.h);
  if (!shards.has(s)) shards.set(s, {});
  shards.get(s)[p.h] = [p.n, p.score ?? null, p.best ?? null, p.moves];
}
let bytes = 0;
for (let i = 0; i < SHARDS; i++) {
  const s = i.toString(16).padStart(3, '0'), j = JSON.stringify(shards.get(s) || {});
  writeFileSync(`${OUT}/${s}.json`, j); bytes += j.length;
}
// Games that reached each named opening, so the app can sort the opening list by popularity.
const byHash = new Map(positions.map(p => [p.h, p.n])), named = {};
for (const [, , , h] of JSON.parse(readFileSync(new URL('../../data/openings.json', import.meta.url), 'utf8')).list) if (byHash.has(h)) named[h] = byHash.get(h);
writeFileSync(`${OUT}/named.json`, JSON.stringify(named));
writeFileSync(`${OUT}/meta.json`, JSON.stringify({ ...meta, month: MONTH, nodes: NODES, built: new Date().toISOString().slice(0, 10), source: 'database.lichess.org (CC0)' }, null, 1) + '\n');
console.error(`wrote ${positions.length} positions in ${SHARDS} shards, ${(bytes / 1e6).toFixed(1)} MB, ${((Date.now() - t0) / 60000).toFixed(1)} min`);
