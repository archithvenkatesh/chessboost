/**
 * A small chess engine on top of engine.js: material + piece-square evaluation, alpha-beta with
 * iterative deepening, a transposition table, quiescence search, MVV-LVA and killer-move ordering.
 *
 * Two jobs:
 *  - scripts/engine-check.mjs uses it to flag repertoire moves that lose material tactically.
 *  - the trainer's "Play on" mode uses it as a sparring bot at several levels.
 *
 * It is club strength, not Stockfish: trust it for tactics a few moves deep, not for fine positional
 * judgement. Scores are in centipawns from the side to move's point of view unless noted.
 */
import { Chess } from './engine.js';

const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
// Piece-square tables from White's point of view, a8 first (index 0 = a8). Source: the widely used
// "simplified evaluation function" tables by Tomasz Michniewski.
const PST = {
  p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
};
const MATE = 100000;

// engine.js squares: index = file + rank * 8, rank 0 = rank 1. PST index: (7 - rank) * 8 + file for White.
const pstW = (t, s) => PST[t][(7 - (s >> 3)) * 8 + (s & 7)];
const pstB = (t, s) => PST[t][(s >> 3) * 8 + (s & 7)];

/** Static evaluation in centipawns from White's point of view. */
export function evaluateWhite(c) {
  let s = 0;
  for (let i = 0; i < 64; i++) {
    const p = c.b[i]; if (!p) continue;
    const t = p.toLowerCase();
    if (p === t) s -= VAL[t] + pstB(t, i); else s += VAL[t] + pstW(t, i);
  }
  return s;
}
const evaluate = c => (c.turn === 'w' ? 1 : -1) * evaluateWhite(c);

const key = c => c.fen().split(' ').slice(0, 4).join(' ');
const mvv = m => (m.captured ? VAL[m.captured.toLowerCase()] * 10 - VAL[m.piece.toLowerCase()] / 10 : 0) + (m.promo ? 800 : 0);
const sameMove = (a, b) => a && b && a.from === b.from && a.to === b.to && a.promo === b.promo;

export class Searcher {
  constructor({ maxNodes = 400000 } = {}) { this.maxNodes = maxNodes; this.tt = new Map(); }

  _quiesce(c, alpha, beta, depth) {
    this.nodes++;
    const stand = evaluate(c);
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (depth <= 0) return alpha;
    const moves = c.moves().filter(m => m.captured || m.promo).sort((a, b) => mvv(b) - mvv(a));
    for (const m of moves) {
      c._make(m); const v = -this._quiesce(c, -beta, -alpha, depth - 1); c.undo();
      if (v >= beta) return beta;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }

  _search(c, depth, alpha, beta, ply) {
    this.nodes++;
    if (this.nodes > this.maxNodes) this.stopped = true;
    if (this.stopped) return 0;
    const moves = c.moves();
    if (!moves.length) return c.inCheck() ? -MATE + ply : 0;
    if (depth <= 0) return this._quiesce(c, alpha, beta, 8);
    const k = key(c), hit = this.tt.get(k);
    if (hit && hit.depth >= depth && ply > 0) {
      if (hit.flag === 0) return hit.score;
      if (hit.flag === 1 && hit.score >= beta) return hit.score;
      if (hit.flag === 2 && hit.score <= alpha) return hit.score;
    }
    const killer = this.killers[ply];
    moves.sort((a, b) => (sameMove(b, hit?.best) ? 1e6 : 0) - (sameMove(a, hit?.best) ? 1e6 : 0) || (mvv(b) + (sameMove(b, killer) ? 50 : 0)) - (mvv(a) + (sameMove(a, killer) ? 50 : 0)));
    const a0 = alpha; let best = null, bestV = -Infinity;
    for (const m of moves) {
      c._make(m);
      // check extension keeps short tactics (forks with check, back-rank mates) inside the horizon
      const ext = c.inCheck() && ply < 12 ? 1 : 0;
      const v = -this._search(c, depth - 1 + ext, -beta, -alpha, ply + 1);
      c.undo();
      if (this.stopped) return 0;
      if (v > bestV) { bestV = v; best = m; }
      if (v > alpha) alpha = v;
      if (alpha >= beta) { if (!m.captured) this.killers[ply] = m; break; }
    }
    this.tt.set(k, { depth, score: bestV, flag: bestV <= a0 ? 2 : bestV >= beta ? 1 : 0, best });
    return bestV;
  }

  /**
   * Best move and score for the side to move.
   * Returns { score, san, uci, depth, nodes } with score in centipawns for the side to move.
   */
  search(fen, { depth = 4, exclude = null, only = null } = {}) {
    const c = new Chess(fen);
    this.nodes = 0; this.stopped = false; this.killers = [];
    let result = null;
    const roots = c.moves().filter(m => (!exclude || c.san(m) !== exclude) && (!only || c.san(m) === only));
    if (!roots.length) return { score: c.inCheck() ? -MATE : 0, san: null, depth: 0, nodes: 0 };
    for (let d = 1; d <= depth; d++) {
      let best = null, bestV = -Infinity;
      const order = result ? [roots.find(m => c.san(m) === result.san), ...roots.filter(m => c.san(m) !== result.san)] : roots.slice().sort((a, b) => mvv(b) - mvv(a));
      for (const m of order) {
        const san = c.san(m);
        c._make(m); const v = -this._search(c, d - 1, -Infinity, -bestV, 1); c.undo();
        if (this.stopped) break;
        if (v > bestV) { bestV = v; best = { m, san }; }
      }
      if (this.stopped && result) break;
      if (best) result = { score: bestV, san: best.san, uci: uciOf(best.m), depth: d, nodes: this.nodes };
      if (this.stopped) break;
    }
    return result;
  }
}

const FILES = 'abcdefgh';
const sq = s => FILES[s & 7] + ((s >> 3) + 1);
const uciOf = m => sq(m.from) + sq(m.to) + (m.promo || '');

/**
 * Bot levels for the "Play on" mode. Lower levels search shallower and sometimes pick a
 * slightly worse move, so they play like a human club player rather than a wall.
 */
export const LEVELS = [
  { id: 1, name: 'Beginner', rating: '~800', depth: 1, slack: 150 },
  { id: 2, name: 'Casual', rating: '~1100', depth: 2, slack: 40 },
  { id: 3, name: 'Club', rating: '~1400', depth: 3, slack: 15 },
  { id: 4, name: 'Strong', rating: '~1700', depth: 4, slack: 0 },
];

export function botMove(fen, levelId = 2) {
  const L = LEVELS.find(l => l.id === levelId) || LEVELS[1];
  const s = new Searcher({ maxNodes: 120000 });
  const best = s.search(fen, { depth: L.depth });
  if (!best?.san || !L.slack) return best;
  // pick randomly among moves within `slack` centipawns of the best, each judged at the same depth
  // (one less for the deeper levels, to keep the bot quick)
  const c = new Chess(fen), cands = [];
  const d = L.depth <= 2 ? L.depth : L.depth - 1;
  for (const m of c.moves()) {
    const san = c.san(m);
    const r = new Searcher({ maxNodes: 20000 }).search(fen, { depth: d, only: san });
    if (r && r.score >= best.score - L.slack) cands.push({ san, uci: uciOf(m), score: r.score });
  }
  return cands.length ? cands[Math.floor(Math.random() * cands.length)] : best;
}
