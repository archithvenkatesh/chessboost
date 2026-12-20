/**
 * Opening badge: a small tile showing the piece that makes the opening's signature move
 * (the last move of its intro, e.g. the bishop of 3.Bc4 for the Italian) and that move.
 */
import { Chess } from '../core/engine.js';
import { pieceSrc } from './pieces.js';
import { raw } from './dom.js';

const cache = new Map();
export function signature(built) {
  const id = built.opening.id;
  if (cache.has(id)) return cache.get(id);
  const n = Math.max(1, built.opening.intro || 4), plies = built.lines[0].plies;
  // the last intro move made by the student's side
  let i = Math.min(n, plies.length) - 1;
  while (i > 0 && plies[i].by !== built.opening.side) i--;
  const p = plies[i], c = new Chess(p.fen), piece = c.b[sqIndex(p.uci.slice(0, 2))];
  const out = { san: p.san, piece, moveNo: Math.floor(i / 2) + 1, black: i % 2 === 1 };
  cache.set(id, out);
  return out;
}
const sqIndex = s => (s.charCodeAt(0) - 97) + (+s[1] - 1) * 8;

export function openingBadge(built, size = 'md') {
  const s = signature(built);
  return raw(`<span class="obadge ${size} ${built.opening.side}" aria-hidden="true"><img src="${pieceSrc(s.piece)}" alt=""></span>`);
}
export const signatureMove = built => { const s = signature(built); return `${s.moveNo}.${s.black ? '..' : ''}${s.san}`; };
