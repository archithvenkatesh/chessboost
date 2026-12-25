/**
 * Content verification helpers used by scripts/validate-content.mjs and the tests.
 *
 * There is no full engine here. Instead, a small alpha-beta search (material only, with a capture
 * extension) proves the concrete claims a trap makes: that the trap ends in mate, or that the side
 * springing it is still clearly ahead in material once every forcing capture has been played out.
 * That catches the classic content bug: a "winning" trap where the opponent simply recaptures.
 */
import { Chess } from './engine.js';

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const MATE = 1000;

/** Material balance from `side`'s point of view. */
export function material(c, side) {
  let s = 0;
  for (const p of c.b) if (p) s += (p === p.toUpperCase() ? 1 : -1) * VALUE[p.toLowerCase()];
  return side === 'w' ? s : -s;
}

const capVal = m => (m.captured ? VALUE[m.captured.toLowerCase()] * 10 - VALUE[m.piece.toLowerCase()] : -1);

function quiesce(c, alpha, beta, qd) {
  const moves = c.moves();
  if (!moves.length) return c.inCheck() ? -MATE : 0;
  const stand = material(c, c.turn);
  if (qd <= 0) return stand;
  if (stand >= beta) return beta;
  if (stand > alpha) alpha = stand;
  const caps = moves.filter(m => m.captured || m.promo).sort((a, b) => capVal(b) - capVal(a));
  for (const m of caps) {
    c._make(m); const v = -quiesce(c, -beta, -alpha, qd - 1); c.undo();
    if (v >= beta) return beta;
    if (v > alpha) alpha = v;
  }
  return alpha;
}

function negamax(c, depth, alpha, beta) {
  const moves = c.moves();
  if (!moves.length) return c.inCheck() ? -MATE - depth : 0;
  if (depth <= 0) return quiesce(c, alpha, beta, 6);
  moves.sort((a, b) => capVal(b) - capVal(a));
  for (const m of moves) {
    c._make(m); const v = -negamax(c, depth - 1, -beta, -alpha); c.undo();
    if (v >= beta) return beta;
    if (v > alpha) alpha = v;
  }
  return alpha;
}

/** Best material outcome for `side` from this position after a short search. Mate scores are >= MATE. */
export function settle(fen, side, depth = 2) {
  const c = new Chess(fen);
  const v = negamax(c, depth, -Infinity, Infinity);
  return c.turn === side ? v : -v;
}

/** Material for `side` in the position of `c` once every capture has been played out; the side to move may also stop. Much faster than settle. */
export function exchange(c, side) {
  const v = quiesce(c, -Infinity, Infinity, 6);
  return c.turn === side ? v : -v;
}

export const isMate = fen => new Chess(fen).isCheckmate();

/**
 * Checks one trap line. `plies` are the built line's plies ({ fen, san, by }), `finalFen` the end position.
 * Returns { ok, gain, mate, detail }.
 */
export function checkTrap(line, side) {
  const t = line.trap, plies = line.plies;
  if (!t) return { ok: true };
  if (!Number.isInteger(t.at) || t.at < 0 || t.at >= plies.length) return { ok: false, detail: `trap.at ${t.at} is outside the line` };
  const atBy = plies[t.at].by;
  if (atBy === side) return { ok: false, detail: `trap.at points to ${plies[t.at].san}, a move by the student; it must be the opponent's move` };
  if (t.type === 'avoid') return { ok: true, type: 'avoid' };
  if (isMate(line.finalFen)) return { ok: true, mate: true };
  const need = t.gain ?? 2;                       // material lead the trap promises at the end
  const after = settle(line.finalFen, side);      // lead after the opponent's best forcing replies
  if (after >= MATE) return { ok: true, mate: true };
  return after >= need ? { ok: true, gain: after } : { ok: false, gain: after, detail: `the line promises a lead of ${need}, but after the opponent's best forcing replies the student is at ${after >= 0 ? '+' : ''}${after}` };
}

/** Checks a mistake's refutation: the replayed moves must be legal and, if they end with '#', really mate. */
export function checkPunish(fen, mistakeSan, punish) {
  const c = new Chess(fen);
  if (!c.move(mistakeSan)) return `the mistake ${mistakeSan} is illegal here`;
  for (const s of punish) if (!c.move(s)) return `refutation move ${s} is illegal`;
  if (punish.length && /#$/.test(punish[punish.length - 1]) && !c.isCheckmate()) return `refutation ends with ${punish[punish.length - 1]} but it is not mate`;
  return null;
}
