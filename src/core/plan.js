/**
 * "What next" at the end of a line: the line's plan, split into short points, plus the moves it names
 * that can be played straight away in the final position, as arrows.
 *
 * Moves are read from the plan text only when they are written as moves:
 *   - a piece move or capture: Nf5, Rfe1, Bxf4, O-O, ...Qb6
 *   - a pawn lever written with its start square: e3–e4, f2-f4, b4–b5
 *   - a pawn move with Black's dots: ...c5, ...dxe4
 *   - a bare pawn move such as d4 or a4 only after "play", "push", "with", "then", "and", "or" or a comma,
 *     and never before "square", "outpost", "pawn" or "file" (so "the d5 outpost" is not read as a move).
 * A move counts only if it is legal for that side in the final position, so an arrow is always a real move.
 */
import { Chess } from './engine.js';

const PIECE = /^(?:\.\.\.)?(?:O-O(?:-O)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8])[+#]?$/;
const LEVER = /^([a-h])([1-8])[–-]([a-h])([1-8])$/;
const PAWN = /^(\.\.\.)?([a-h]x)?[a-h][1-8][+#]?$/;
const BEFORE_OK = /^(?:play|plays|push|pushes|with|then|and|or|next|prepare|prepares|preparing|break|breaks|follow|follows|like|via)$/i;
const AFTER_BAD = /^(?:square|squares|outpost|outposts|pawn|pawns|file|point|points|diagonal|knight|bishop|rook|queen|weakness|hole|structure)\b/i;

/** Split a plan into sentences for bullets. */
export function planPoints(text) {
  return String(text || '').split(/(?<=[.!?])\s+(?=[A-Z…(])/).map(s => s.trim()).filter(Boolean);
}

/** Candidate move tokens in the text, with the side that plays them: [{token, san, side}]. */
export function planTokens(text, studentSide) {
  const words = String(text || '').replace(/[“”"]/g, ' ').split(/\s+/);
  const out = [];
  for (let i = 0; i < words.length; i++) {
    const raw = words[i], w = raw.replace(/^[(]+|[),.;:!?]+$/g, '');
    if (!w) continue;
    const prev = (words[i - 1] || '').replace(/[(),.;:!?]+/g, ''), prevComma = /,$/.test(words[i - 1] || '');
    const next = (words[i + 1] || '').replace(/^[(]+/, '');
    const black = w.startsWith('...'), side = black ? 'b' : null;
    let san = null, lever = null;
    const lv = LEVER.exec(w.replace(/^\.\.\./, ''));
    if (lv) lever = { from: lv[1] + lv[2], to: lv[3] + lv[4] };
    else if (PIECE.test(w)) san = w.replace(/^\.\.\./, '');
    else if (PAWN.test(w)) {
      const explicit = black || w.includes('x');
      if (!explicit && !(BEFORE_OK.test(prev) || prevComma)) continue;
      if (AFTER_BAD.test(next)) continue;
      san = w.replace(/^\.\.\./, '');
    } else continue;
    if (lever && AFTER_BAD.test(next)) continue;
    out.push({ token: w, san, lever, side: side || (lever && black ? 'b' : null) });
  }
  // Unmarked tokens belong to White, except in a plan written for Black where "..." is the convention
  // and bare piece moves are White's. So the side of an unmarked token is White.
  for (const t of out) if (!t.side) t.side = 'w';
  return out;
}

function withTurn(fen, side) {
  const f = fen.split(' ');
  if (f[1] === side) return fen;
  f[1] = side; f[3] = '-';
  return f.join(' ');
}

const uciOf = m => 'abcdefgh'[m.from & 7] + ((m.from >> 3) + 1) + 'abcdefgh'[m.to & 7] + ((m.to >> 3) + 1);

/**
 * Moves from the plan that are legal now. Returns [{san, uci, mine}] with at most `max` of the
 * student's moves and one of the opponent's, in the order they appear in the text.
 */
export function planMoves(fen, studentSide, text, max = 3) {
  const out = [], seen = new Set();
  let mine = 0, theirs = 0;
  for (const t of planTokens(text, studentSide)) {
    const isMine = t.side === studentSide;
    if (isMine ? mine >= max : theirs >= 1) continue;
    let c;
    try { c = new Chess(withTurn(fen, t.side)); } catch { continue; }
    // Flipping the turn is only sound when the side that would be "passing" is not in check.
    if (c.turn !== fen.split(' ')[1]) { const k = new Chess(fen); if (k.inCheck()) continue; }
    let m = null;
    if (t.lever) {
      m = c.moves().find(x => x.piece.toLowerCase() === 'p' && uciOf(x) === t.lever.from + t.lever.to) || null;
      if (m) m.san = c.san(m);
    } else {
      m = c.move(t.san);
      if (m && t.san.includes('x') !== !!m.captured && !/^O-O/.test(t.san)) m = null; // "Bxg5" must capture, "Bg5" must not
    }
    if (!m) continue;
    const uci = uciOf(m);
    if (seen.has(uci)) continue;
    seen.add(uci);
    out.push({ san: m.san, uci, mine: isMine, token: t.token });
    if (isMine) mine++; else theirs++;
  }
  return out;
}
