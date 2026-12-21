/**
 * Engine evaluation bar, as on Chess.com and Lichess: a vertical bar beside the board, white from the
 * bottom when White is better. The number shows pawns (+1.2) or mate (M3). Evaluations come from the
 * built-in engine in a worker (src/core/eval.worker.js), a few moves deep: a guide, not Stockfish.
 */
import { get } from '../core/store.js';

const MATE = 90000;
let worker = null, seq = 0;
const waiting = new Map();
function engine() {
  if (worker !== null) return worker;
  try {
    worker = new Worker(new URL('../core/eval.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = e => { const f = waiting.get(e.data.id); waiting.delete(e.data.id); f && f(e.data); };
  } catch { worker = false; }
  return worker;
}
/** @returns {Promise<{cp:number,best:string}|null>} */
export function evaluate(fen, depth = 4) {
  const w = engine(); if (!w) return Promise.resolve(null);
  const id = ++seq;
  return new Promise(res => { waiting.set(id, d => res(d.error ? null : d)); w.postMessage({ id, fen, depth }); });
}
export const fmt = cp => Math.abs(cp) >= MATE ? `M${Math.max(1, Math.ceil((100000 - Math.abs(cp)) / 2))}` : `${cp > 0 ? '+' : cp < 0 ? '−' : ''}${(Math.abs(cp) / 100).toFixed(1)}`;
const share = cp => Math.abs(cp) >= MATE ? (cp > 0 ? 1 : 0) : 1 / (1 + Math.exp(-cp / 300));

/** Creates the bar inside `el`. Returns { set(fen), orient(side), last }. */
export function createEvalBar(el, orient = 'w') {
  el.classList.add('evalbar');
  el.innerHTML = '<div class="eb-fill"></div><span class="eb-n"></span>';
  const fill = el.firstChild, num = el.lastChild;
  let token = 0, side = orient;
  const api = {
    last: null,
    orient(s) { side = s; el.classList.toggle('flip', side === 'b'); if (api.last) draw(api.last.cp); },
    async set(fen) {
      if (get().settings.evalbar === false) { el.hidden = true; return null; }
      el.hidden = false;
      const my = ++token; el.classList.add('busy');
      const r = await evaluate(fen);
      if (my !== token || !r) return null;
      el.classList.remove('busy'); api.last = r; draw(r.cp);
      return r;
    },
  };
  function draw(cp) {
    const p = share(cp);
    fill.style.height = `${p * 100}%`;
    num.textContent = fmt(cp);
    el.classList.toggle('blackwins', cp < 0);
  }
  api.orient(orient);
  return api;
}
