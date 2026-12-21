#!/usr/bin/env node
/**
 * Explorer step 1: counts moves per position in a Lichess database PGN read from stdin.
 * Keeps rated Blitz, Rapid and Classical games whose average rating is in [--min, --max], stops after --games
 * kept games, and counts every move of the first --plies plies with its result. Work is split across worker threads.
 *
 *   zstdcat lichess_db_standard_rated_2026-11.pgn.zst | node scripts/explorer/count.mjs --games 1000000 --out counts.tsv
 *
 * Output: one line per move, "<position id>\t<san>\t<white wins>\t<draws>\t<black wins>", moves seen at least twice.
 * Memory stays bounded by dropping single-game moves after each block of games (lossy counting; the effect on
 * moves played 10+ times is at most one game).
 */
import { createInterface } from 'node:readline';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createWriteStream } from 'node:fs';
import { cpus } from 'node:os';
import { Chess } from '../../src/core/engine.js';
import { posHash } from '../../src/core/poskey.js';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };

if (isMainThread) {
  const LIMIT = +arg('games', 1e6), MIN = +arg('min', 1600), MAX = +arg('max', 2400), PLIES = +arg('plies', 26);
  const OUT = arg('out', 'counts.tsv'), N = +arg('threads', Math.max(1, cpus().length));
  const workers = [...Array(N)].map(() => new Worker(new URL(import.meta.url), { workerData: { PLIES } }));
  let batch = [], w = 0, kept = 0, seen = 0, h = {}, body = '', started = Date.now();
  const flush = () => { if (batch.length) { workers[w++ % N].postMessage(batch); batch = []; } };
  const game = () => {
    seen++;
    const avg = (+h.WhiteElo + +h.BlackElo) / 2;
    if (/^Rated (Blitz|Rapid|Classical)\b/.test(h.Event || '') && avg >= MIN && avg <= MAX && /^(1-0|0-1|1\/2-1\/2)$/.test(h.Result) && body) {
      batch.push([body, h.Result]); kept++;
      if (batch.length >= 2000) flush();
      if (kept % 100000 === 0) console.error(`${kept} games kept of ${seen} read, ${((Date.now() - started) / 1000).toFixed(0)} s`);
    }
    h = {}; body = '';
  };
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of rl) {
    if (line.startsWith('[')) {
      if (body) game();
      const m = /^\[(\w+) "(.*)"\]$/.exec(line);
      if (m) h[m[1]] = m[2];
    } else if (line.trim()) body += ' ' + line;
    else if (body) game();
    if (kept >= LIMIT) break;
  }
  if (body && kept < LIMIT) game();
  flush();
  rl.close(); process.stdin.destroy();
  console.error(`read ${seen} games, kept ${kept}; merging`);
  const total = new Map();
  await Promise.all(workers.map(wk => new Promise(res => {
    wk.once('message', entries => { for (const [k, v] of entries) { const t = total.get(k); if (t) { t[0] += v[0]; t[1] += v[1]; t[2] += v[2]; } else total.set(k, v); } wk.terminate(); res(); });
    wk.postMessage('done');
  })));
  const out = createWriteStream(OUT);
  let lines = 0;
  for (const [k, v] of total) if (v[0] + v[1] + v[2] >= 2) { out.write(k.replace('|', '\t') + '\t' + v.join('\t') + '\n'); lines++; }
  out.end(`#games\t${kept}\t${MIN}\t${MAX}\t${PLIES}\n`);
  await new Promise(r => out.on('finish', r));
  console.error(`wrote ${lines} moves to ${OUT}`);
} else {
  const { PLIES } = workerData, edges = new Map();
  let games = 0, epoch = 0;
  const RES = { '1-0': 0, '1/2-1/2': 1, '0-1': 2 };
  parentPort.on('message', msg => {
    if (msg === 'done') {
      const arr = [];
      for (const [k, v] of edges) if (v[0] + v[1] + v[2] >= 1) arr.push([k, [v[0], v[1], v[2]]]);
      parentPort.postMessage(arr);
      return;
    }
    for (const [body, result] of msg) {
      const r = RES[result], c = new Chess();
      const toks = body.replace(/\{[^}]*\}/g, ' ').replace(/\d+\.(\.\.)?/g, ' ').split(/\s+/);
      let ply = 0;
      for (let t of toks) {
        if (!t || ply >= PLIES) continue;
        if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)) break;
        t = t.replace(/[?!]+$/, '');
        const k = posHash(c.key()), m = c.move(t);
        if (!m) break;
        const ek = k + '|' + m.san;
        let v = edges.get(ek);
        if (!v) { v = [0, 0, 0, epoch]; edges.set(ek, v); }
        v[r]++; ply++;
      }
      if (++games % 50000 === 0) {
        // Lossy counting: a move seen once in an older block is dropped.
        for (const [k, v] of edges) if (v[3] < epoch && v[0] + v[1] + v[2] === 1) edges.delete(k);
        epoch++;
      }
    }
  });
}
