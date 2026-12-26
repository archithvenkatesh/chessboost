/**
 * Stockfish in the browser: the single-threaded "lite" WebAssembly build of Stockfish 17.1 by Nathan Rugg
 * (github.com/nmrugg/stockfish.js, GPL-3.0), served from assets/engine/ as its own program in a worker.
 * The deploy workflow fetches it (see .github/workflows/engine.yml); when the files are missing, available()
 * resolves false and callers fall back to the built-in engine.
 *
 * analyse(fen, { depth, movetime, searchmoves }) runs searches one at a time, in the order asked. `searchmoves` (UCI moves)
 * limits the search to those moves.
 * Scores come back from White's point of view; mate in n is +-(100000 - (2n - 1)), as in core/search.js.
 */
const URL_JS = new URL('../../assets/engine/stockfish.js', import.meta.url);
let worker = null, ready = null, listener = null;
const queue = [];
let busy = false;

/** @returns {Promise<boolean>} */
export function available() {
  if (ready) return ready;
  ready = new Promise(resolve => {
    let done = false;
    const finish = ok => { if (!done) { done = true; resolve(ok); if (!ok) { try { worker?.terminate(); } catch { /* gone */ } worker = null; } } };
    fetch(URL_JS, { method: 'HEAD' }).then(r => {
      if (!r.ok) return finish(false);
      try { worker = new Worker(URL_JS); } catch { return finish(false); }
      worker.onerror = () => finish(false);
      worker.onmessage = e => { const l = String(e.data); if (l === 'uciok') { post('setoption name Hash value 32'); post('isready'); } else if (l === 'readyok') finish(true); else listener?.(l); };
      post('uci');
      setTimeout(() => finish(false), 15000);
    }).catch(() => finish(false));
  });
  return ready;
}
const post = s => worker.postMessage(s);

/** @returns {Promise<{cp:number, bestUci:string, depth:number, pv:string[], engine:'stockfish'}|null>} */
export function analyse(fen, { depth = 16, movetime = 1500, searchmoves = null } = {}) {
  return new Promise(res => { queue.push({ fen, depth, movetime, searchmoves, res }); pump(); });
}
async function pump() {
  if (busy || !queue.length) return;
  busy = true;
  const job = queue.shift();
  if (!(await available())) { busy = false; job.res(null); return pump(); }
  const turn = job.fen.split(' ')[1];
  let score = null, d = 0, pv = [];
  listener = l => {
    if (l.startsWith('info') && / score /.test(l) && !/ (lower|upper)bound/.test(l) && !/ multipv [2-9]/.test(l)) {
      const m = / score (cp|mate) (-?\d+)/.exec(l), dd = / depth (\d+)/.exec(l);
      if (m) { const v = +m[2]; score = m[1] === 'cp' ? v : Math.sign(v || 1) * (100000 - (2 * Math.abs(v) - 1)); d = dd ? +dd[1] : d; const line = / pv (.+)$/.exec(l); if (line) pv = line[1].trim().split(' '); }
      if (m && m[1] === 'mate' && +m[2] === 0) score = -100000;
    } else if (l.startsWith('bestmove')) {
      listener = null; busy = false;
      const best = l.split(' ')[1];
      job.res(score == null ? null : { cp: turn === 'w' ? score : -score, bestUci: best === '(none)' ? '' : best, depth: d, pv, engine: 'stockfish' });
      pump();
    }
  };
  post('position fen ' + job.fen);
  post(`go depth ${job.depth} movetime ${job.movetime}${job.searchmoves?.length ? ` searchmoves ${job.searchmoves.join(' ')}` : ''}`);
}
