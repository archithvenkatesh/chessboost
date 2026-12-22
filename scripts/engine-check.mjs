#!/usr/bin/env node
/**
 * Engine check (npm run engine). Searches every repertoire move with src/core/search.js and reports
 * moves that look tactically worse than the engine's best move.
 *
 *   node scripts/engine-check.mjs                 # all courses, depth 4
 *   node scripts/engine-check.mjs italian ruy     # some courses
 *   node scripts/engine-check.mjs --depth 5 --threshold 120
 *   node scripts/engine-check.mjs italian --lines id-one,id-two   # only some lines
 *
 * A flag is not automatically a content error: gambits and planned sacrifices show up too. Lines whose
 * `gambit` field is true, and moves listed in a line's `reviewed` object ({ san: reason }), are reported
 * separately as reviewed.
 * The built-in engine is club strength. It catches hanging pieces and short tactics, not positional
 * nuances. For a real verdict, run it with Stockfish installed locally (brew install stockfish):
 *   node scripts/engine-check.mjs --stockfish            # uses `stockfish` on PATH, depth 18
 *   node scripts/engine-check.mjs --stockfish /path/to/stockfish --depth 22 --threshold 80
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildOpening } from '../src/core/repertoire.js';
import { Searcher } from '../src/core/search.js';
import { UciEngine } from '../src/core/uci.js';
import { spawn } from 'node:child_process';
import { Chess } from '../src/core/engine.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? +args[i + 1] : d; };
const sfIdx = args.indexOf('--stockfish');
const sfPath = sfIdx >= 0 ? (args[sfIdx + 1] && !args[sfIdx + 1].startsWith('--') && !fs.existsSync(path.join(root, `content/openings/${args[sfIdx + 1]}.json`)) ? args[sfIdx + 1] : 'stockfish') : null;
const depth = opt('--depth', sfPath ? 18 : 4), threshold = opt('--threshold', sfPath ? 80 : 150);
const linesIdx = args.indexOf('--lines'), lineSet = linesIdx >= 0 ? new Set(args[linesIdx + 1].split(',')) : null; // --lines id,id: only these lines
const only = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1] || '').startsWith('--') && a !== sfPath);
const partArg = args.indexOf('--part'), [part, parts] = partArg >= 0 ? args[partArg + 1].split('/').map(Number) : [1, 1]; // --part 1/4: every fourth course
const ids = (only.length ? only : JSON.parse(fs.readFileSync(path.join(root, 'content/index.json'))).openings).filter((_, i) => i % parts === part - 1);

let flagged = 0, checked = 0, planned = 0;
const t0 = Date.now();
let sf = null;
if (sfPath) {
  const proc = spawn(sfPath, [], { stdio: ['pipe', 'pipe', 'inherit'] });
  proc.on('error', e => { console.error(`Could not start ${sfPath}: ${e.message}. Install Stockfish or pass its path.`); process.exit(2); });
  sf = new UciEngine(proc); await sf.init();
  console.log(`Using ${sfPath} at depth ${depth}, flagging moves worse than the best by ${threshold} centipawns or more.`);
}
const uciOf = (fen, san) => { const c = new Chess(fen), m = c.move(san); const f = 'abcdefgh'; return f[m.from & 7] + ((m.from >> 3) + 1) + f[m.to & 7] + ((m.to >> 3) + 1) + (m.promo ? m.promo.toLowerCase() : ''); };
async function judge(fen, san) {
  if (sf) {
    const best = await sf.score(fen, { depth });
    const mine = await sf.score(fen, { depth, move: uciOf(fen, san) });
    return { bestSan: (() => { const c = new Chess(fen); const m = c.moves().find(x => uciOf(fen, c.san(x)) === best.best); return m ? c.san(m) : best.best; })(), bestScore: best.score, myScore: mine.score };
  }
  const best = new Searcher({ maxNodes: 250000 }).search(fen, { depth });
  if (!best || best.san === san) return { bestSan: san, bestScore: 0, myScore: 0 };
  const mine = new Searcher({ maxNodes: 250000 }).search(fen, { depth, only: san });
  return { bestSan: best.san, bestScore: best.score, myScore: mine.score };
}
for (const id of ids) {
  const o = JSON.parse(fs.readFileSync(path.join(root, `content/openings/${id}.json`)));
  const b = buildOpening(o);
  const seen = new Set();
  for (const l of b.lines) {
    if (lineSet && !lineSet.has(l.id)) continue;
    const src = o.lines.find(x => x.id === l.id);
    const sacs = new Set([...(src.sacrifices || []), ...Object.keys(src.reviewed || {})]);
    for (const [i, p] of l.plies.entries()) {
      if (p.by !== o.side) continue;
      const k = p.key + ' ' + p.san;
      if (seen.has(k)) continue; seen.add(k);
      if (i < 2) continue; // first moves are never tactical errors
      const r = await judge(p.fen, p.san);
      checked++;
      if (r.bestSan === p.san) continue;
      const best = { san: r.bestSan, score: r.bestScore }, mine = { score: r.myScore };
      const loss = best.score - mine.score;
      if (loss < threshold) continue;
      const tag = src.gambit || sacs.has(p.san) ? 'reviewed' : 'CHECK';
      if (tag === 'reviewed') planned++; else flagged++;
      console.log(`${tag.padEnd(8)} ${id}/${l.id} move ${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'}${p.san}: engine prefers ${best.san} by ${(loss / 100).toFixed(1)} (${(mine.score / 100).toFixed(1)} vs ${(best.score / 100).toFixed(1)})`);
    }
  }
}
if (sf) sf.quit();
console.log(`\n${checked} repertoire moves searched at depth ${depth} in ${((Date.now() - t0) / 1000).toFixed(0)}s: ${flagged} to check, ${planned} reviewed.`);
process.exitCode = flagged ? 1 : 0;
