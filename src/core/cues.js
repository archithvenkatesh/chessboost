/**
 * Finds the squares and moves that a sentence talks about, so the board can show them while the text marks them.
 * "The bishop eyes f7" marks f7. "Next comes d4" gives an arrow, because d4 can be played in the position on the board.
 * Only real squares and legal moves count, so a mark never points at something the text does not say. Pure module.
 */
import { Chess, squareName } from './engine.js';
import { uci } from './repertoire.js';

const TOKEN = /(\.\.\.)?(O-O(?:-O)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8]|[a-h][1-8](?:[–-][a-h][1-8])?)(?:=[QRBN])?[+#]?(?![\w])/g;
/** Words before a bare pawn move ("play d4", "with ...c5"). After anything else, "d4" is a square. */
const MOVE_BEFORE = /(?:^|\b(?:play|plays|playing|push|pushes|pushing|with|then|and|or|next|now|reply is|prepare|prepares|preparing|break|via|by|comes|like|allows|threatens|to play|answer|answers|against|after|meet|meets|before|for))\s*$/i;
/** Words after it that make it a square after all ("the d4 pawn", "d5-square"). */
const SQUARE_AFTER = /^[\s-]*(?:pawn|pawns|square|squares|point|knight|bishop|rook|queen|king|outpost|file|diagonal|hole|weakness)\b/i;

function turnTo(fen, side) {
  const f = fen.split(' '); if (f[1] === side) return fen;
  if (new Chess(fen).inCheck()) return null; // the side in check cannot pass
  f[1] = side; f[3] = '-'; return f.join(' ');
}
function legal(fen, side, san) {
  const at = turnTo(fen, side); if (!at) return null;
  let c; try { c = new Chess(at); } catch { return null; }
  const m = c.move(san);
  return m && (!san.includes('x') === !m.captured || /^O/.test(san)) ? uci(m) : null;
}

/**
 * @param {string} text
 * @param {string} fen   The position on the board.
 * @param {number} max   Marks at most this many different things.
 * @returns {{ parts: {text: string, cue?: boolean}[], marks: ({square: string}|{uci: string})[] }}
 */
export function cues(text, fen, max = 3) {
  const parts = [], marks = [], seen = new Set();
  let at = 0;
  text = String(text || '');
  const mover = fen.split(' ')[1], other = mover === 'w' ? 'b' : 'w', pieces = new Chess(fen).b, has = sq => { for (let i = 0; i < 64; i++) if (pieces[i] && squareName(i) === sq) return true; return false; };
  for (const m of text.matchAll(TOKEN)) {
    const [whole, dots, body] = m, i = m.index, before = text.slice(0, i), after = text.slice(i + whole.length);
    if (/[\w.]$/.test(before) && !/\d\.$/.test(before)) continue; // part of another word or number
    const bare = /^[a-h][1-8]$/.test(body);
    let mark = null;
    if (!bare || dots || (MOVE_BEFORE.test(before) && !SQUARE_AFTER.test(after))) {
      const san = whole.replace(/^\.\.\./, '');
      if (/[–-][a-h]/.test(body) && !/^O/.test(body)) { const [a, b] = body.split(/[–-]/); mark = has(a) ? { uci: a + b } : null; }
      else { const u = legal(fen, dots ? 'b' : mover, san) || (dots ? null : legal(fen, other, san)); mark = u ? { uci: u } : null; }
    }
    if (!mark && bare) mark = { square: body };
    if (!mark) continue;
    const key = mark.uci || mark.square;
    if (!seen.has(key)) { if (seen.size >= max) continue; seen.add(key); marks.push(mark); }
    if (i > at) parts.push({ text: text.slice(at, i) });
    parts.push({ text: whole, cue: true }); at = i + whole.length;
  }
  if (at < text.length) parts.push({ text: text.slice(at) });
  return { parts, marks };
}
