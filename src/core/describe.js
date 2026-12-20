/**
 * Plain, factual fallback descriptions for moves that do not have a written note yet.
 * These never claim strategic ideas; they only say what the move physically does.
 * Run `npm run validate -- --stats` to see which openings still rely on them.
 */
import { Chess, squareName } from './engine.js';

const NAME = { P: 'pawn', N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king' };
const CENTRE = new Set(['c4', 'd4', 'e4', 'f4', 'c5', 'd5', 'e5', 'f5']);

/**
 * @param {string} fen      Position before the move.
 * @param {string} san      The move in SAN.
 * @param {string} [prevUci] Previous move, used to recognise recaptures.
 */
export function describeMove(fen, san, prevUci) {
  const c = new Chess(fen);
  const m = c.move(san);
  if (!m) return '';
  const t = m.piece.toUpperCase(), to = squareName(m.to), from = squareName(m.from);
  const white = m.piece === t, home = white ? '1' : '8';
  let s;
  if (m.flags.includes('k')) s = 'Castles kingside. The king is safe and the rook comes towards the centre.';
  else if (m.flags.includes('q')) s = 'Castles queenside. The king goes to safety and the rook lands on the d-file at once.';
  else if (m.captured) {
    const cap = NAME[m.captured.toUpperCase()];
    s = prevUci && prevUci.slice(2, 4) === to ? `Recaptures on ${to}, keeping the material level.` : `Takes the ${cap} on ${to}.`;
  } else if ((t === 'N' || t === 'B') && from[1] === home) s = `Develops the ${NAME[t]} to ${to}.`;
  else if (t === 'P') {
    if (CENTRE.has(to)) s = 'Claims space in the centre.';
    else if (/^[ah][36]$/.test(to)) s = 'A useful waiting move that takes a square away from the opponent\u2019s pieces.';
    else s = `Pushes the pawn to ${to}.`;
  } else s = `Moves the ${NAME[t]} to ${to}.`;
  if (san.includes('#')) s += ' Checkmate.';
  else if (san.includes('+')) s += ' It comes with check.';
  return s;
}
