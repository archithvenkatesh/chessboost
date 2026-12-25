/**
 * Says why a move that is not in the course is wrong, in one sentence, from what is on the board.
 * Only claims a short search can back up: mate in one, or material that is gone once every capture has been
 * played out. Anything less certain gets no tactical claim. Written mistakes in the content always come first.
 * Pure module: no DOM.
 */
import { Chess, squareName } from './engine.js';
import { uci } from './repertoire.js';
import { material, settle } from './verify.js';

const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 };

/**
 * A costly capture that can be taken back: a big piece for a small one ("takes your queen on d1 for a bishop"), or a
 * trade and what falls after it ("trades queens, and then Bxg4 takes your bishop"), with the moves that show it.
 * Null when it is neither.
 */
function playedOut(c, { m, lead }, s, side) {
  const by = m.piece.toLowerCase(), victim = m.captured.toLowerCase(), at = squareName(m.to);
  c._make(m);
  try {
    let back = null;
    for (const x of c.moves()) if (x.captured && x.to === m.to) { c._make(x); const v = settle(c.fen(), side, 1); c.undo(); if (!back || v > back.v) back = { x, v }; }
    if (!back || back.v < lead) return null;
    const line = [{ san: c.san(back.x, c.moves()), uci: uci(back.x) }];
    if (VALUE[victim] > VALUE[by]) return { text: `${s} takes your ${NAME[victim]} on ${at} for a ${NAME[by]}.`, line };
    c._make(back.x);
    try {
      const legal = c.moves(); let next = null;
      for (const x of legal) if (x.captured) { c._make(x); const v = settle(c.fen(), side, 1); c.undo(); if (v <= lead && (!next || VALUE[x.captured.toLowerCase()] > VALUE[next.captured.toLowerCase()])) next = x; }
      if (!next) return null;
      const then = c.san(next, legal); line.push({ san: then, uci: uci(next) });
      return { text: `${s} ${by === victim ? `trades ${NAME[by]}s` : `takes your ${NAME[victim]} on ${at}, you take back`}, and then ${then} takes your ${NAME[next.captured.toLowerCase()]}.`, line };
    } finally { c.undo(); }
  } finally { c.undo(); }
}

/**
 * @param {string} fen     Position before the move.
 * @param {string} san     The move the student played.
 * @param {string} course  The course move, used to leave out problems it has as well. Never named in the text.
 * @returns {{ kind: 'mate'|'loses'|'misses'|'calm', text: string, punish: {san: string, uci: string}[] } | null}
 */
export function explainWrong(fen, san, course) {
  const c = new Chess(fen), side = c.turn, them = side === 'w' ? 'Black' : 'White', own = c.move(san);
  if (!own) return null;
  const good = new Chess(fen);
  if (!good.move(course)) return null;
  if (c.gameOver()) return null;

  const replies = c.moves(), captures = [];
  for (const m of replies) {
    c._make(m); const mate = c.isCheckmate(); c.undo();
    if (mate) { const s = c.san(m, replies); return { kind: 'mate', text: `${them} has ${s}, which is checkmate.`, punish: [{ san: s, uci: uci(m) }] }; }
    if (m.captured) captures.push(m);
  }

  const now = material(new Chess(fen), side), courseLead = settle(good.fen(), side, 1);
  // The capture that costs the most, once the replies to it are played out.
  let worst = null;
  for (const m of captures) {
    c._make(m); const lead = settle(c.fen(), side, 1); c.undo();
    if (!worst || lead < worst.lead || (lead === worst.lead && VALUE[m.piece.toLowerCase()] < VALUE[worst.m.piece.toLowerCase()])) worst = { m, lead };
  }
  if (worst) {
    const lost = Math.min(now, courseLead) - worst.lead, victim = worst.m.captured.toLowerCase(), v = VALUE[victim];
    const got = own.captured && own.to === worst.m.to ? own.captured.toLowerCase() : null; // the piece was given up for this
    let out;
    if (lost >= 1 && lost < 100) {
      const s = c.san(worst.m, replies), at = squareName(worst.m.to);
      const text = lost === 1 && victim === 'p' ? `This leaves your pawn on ${at} without enough defence: ${s} takes it.`
        : lost === v ? `This leaves your ${NAME[victim]} on ${at} hanging: ${s} wins it.`
        : lost > v ? `${s} takes your ${NAME[victim]} on ${at}, and more material falls after it.`
        : got && lost === v - VALUE[got] ? `${s} takes your ${NAME[victim]} on ${at}, and all you got for it is a ${NAME[got]}.`
        : (out = playedOut(c, worst, s, side)) ? out.text
        : lost > 1 ? `${s} takes your ${NAME[victim]} on ${at}, and you do not get enough back for it.`
        : null;
      if (text) return { kind: 'loses', text, punish: [{ san: s, uci: uci(worst.m) }, ...(out?.line || [])] };
    }
  }

  const lead = settle(c.fen(), side);
  if (courseLead - lead >= 2) return { kind: 'misses', text: courseLead >= 100 ? 'This misses a forced mate.' : courseLead > now ? 'This misses a chance to win material.' : 'This does not deal with the threat to your pieces.', punish: [] };
  if (lead < now) return null; // something small is going on that this search cannot name
  return { kind: 'calm', text: 'This does not lose anything at once, but it leaves the plan of this line.', punish: [] };
}

/**
 * Another course for the same colour that plays `san` in this position, or null. It is a known opening move,
 * so the trainer does not count it as a slip. Courses built from the database are left out: their moves are not checked.
 * @param {{ opening: object, edge: object }[] | undefined} entries  Book entries of the position (buildBook).
 */
export function otherCourse(entries, san, ownId) {
  return (entries || []).find(e => e.edge.san === san && e.edge.by === e.opening.side && e.opening.id !== ownId && !e.opening.id.startsWith('db-'))?.opening || null;
}
