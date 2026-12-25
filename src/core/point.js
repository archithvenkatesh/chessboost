/**
 * The point of a move, for positions without a written note, such as those from a player's own games: what it wins,
 * what it attacks, which piece it saves, and what the reply to a bad move is after.
 *
 * Only claims what counting captures can prove. A piece counts as attacked when taking it wins material both on its own
 * square and on the whole board (core/verify.js exchange), so a defended knight that a rook looks at is not "attacked",
 * and a piece that can be taken itself does not attack anything. Pure module: no DOM.
 */
import { Chess, squareName } from './engine.js';
import { uci } from './repertoire.js';
import { exchange, material } from './verify.js';

const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const SIZE = 'pnbrqk';
const kind = p => p.toLowerCase();
const other = c => c === 'w' ? 'b' : 'w';
const list = a => a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0];
const sentence = s => s && `${s[0].toUpperCase()}${s.slice(1)}.`;

/** The same position with the other side to move, or null when the side that would pass is in check. */
export function pass(fen) {
  const c = new Chess(fen); if (c.inCheck()) return null;
  const f = fen.split(' '); f[1] = other(f[1]); f[3] = '-'; return f.join(' ');
}

/** What a capture wins once both sides have taken back on that square for as long as it pays, the smallest piece first. */
function winsThere(c, m) {
  c._make(m);
  const back = c.moves().filter(x => x.captured && x.to === m.to).sort((a, b) => SIZE.indexOf(kind(a.piece)) - SIZE.indexOf(kind(b.piece)))[0];
  const v = VALUE[kind(m.captured)] - (back ? Math.max(0, winsThere(c, back)) : 0);
  c.undo(); return v;
}
/** The same, but never more than what all captures on the board leave of it. */
function winsBy(c, m) {
  const there = winsThere(c, m); if (there < 1) return there;
  const side = c.turn, now = material(c, side); c._make(m); const all = exchange(c, side) - now; c.undo();
  return Math.min(there, all);
}

/**
 * What the side to move can win at once: one entry per square, the most valuable first, and a mate in one if there is one.
 * `from` holds every square it can be won from. Two pieces of the same kind attack each other: that is a trade on offer,
 * not a threat, so it is left out.
 * @returns {{ mate: {san: string, uci: string}|null, takes: {at: string, piece: string, gain: number, by: string, from: string[], san: string, uci: string}[] }}
 */
export function canWin(fen) {
  const c = new Chess(fen), legal = c.moves(), best = new Map();
  let mate = null;
  for (const m of legal) {
    if (m.captured && kind(m.captured) === 'k') continue; // a king "in passing" (see threatens)
    if (!mate) { c._make(m); if (c.isCheckmate()) mate = m; c.undo(); }
    if (!m.captured || kind(m.piece) === kind(m.captured)) continue;
    const gain = winsBy(c, m); if (gain < 1) continue;
    const at = squareName(m.to), have = best.get(at), from = [...(have?.from || []), squareName(m.from)];
    // Of two ways to take a piece, the one with the smaller piece is the one people see.
    if (!have || gain > have.gain || (gain === have.gain && VALUE[kind(m.piece)] < VALUE[have.by])) best.set(at, { at, piece: kind(m.captured), gain, by: kind(m.piece), from, san: c.san(m, legal), uci: uci(m) });
    else have.from = from;
  }
  return { mate: mate && { san: c.san(mate, legal), uci: uci(mate) }, takes: [...best.values()].sort((a, b) => VALUE[b.piece] - VALUE[a.piece] || b.gain - a.gain) };
}

/**
 * What a move threatens that was not there before it, as in canWin, and which of it the moved piece attacks itself
 * (`mine`). Pawns are left out as soon as a piece is under attack; `small` says that pawns are all there is.
 * Out of a check only what the moved piece does is new: before, nothing else could be played.
 */
export function threatens(fen, san) {
  const c = new Chess(fen), fled = c.inCheck(), before = canWin(fen), m = c.move(san); if (!m) return null;
  const at = squareName(m.to), check = c.inCheck();
  if (c.moves().some(x => x.captured && x.to === m.to && winsThere(c, x) > 0)) return { check, takes: [], mine: [], mate: null, small: false };
  const f = c.fen().split(' '); f[1] = other(f[1]); f[3] = '-';
  const now = canWin(f.join(' ')), had = new Set(before.takes.map(t => t.at));
  let takes = now.takes.filter(t => !had.has(t.at) && (!fled || t.from.includes(at)));
  const small = !takes.some(t => t.piece !== 'p');
  if (!small) takes = takes.filter(t => t.piece !== 'p');
  return { check, takes, mine: takes.filter(t => t.from.includes(at)), mate: !check && now.mate && !before.mate && (!fled || now.mate.uci.startsWith(at)) ? now.mate : null, small };
}
/** "the queen on b3 and the bishop on c4", or "your knight on c5" when `whose` says so. */
const names = (takes, whose) => list(takes.slice(0, 3).map(t => `${whose} ${NAME[t.piece]} on ${t.at}`));
/** What a move is after: 'attacks the queen on b3 and the rook on h8 at the same time', or '' when nothing can be proved. */
function after(t, whose) {
  if (t.mate) return `threatens ${t.mate.san}`;
  if (t.check && t.mine.length) return `attacks ${whose} king and ${names(t.mine, whose)} at the same time`;
  if (t.mine.length) return `attacks ${names(t.mine, whose)}${t.mine.length > 1 ? ' at the same time' : ''}`;
  return !t.check && t.takes.length ? `threatens ${t.takes[0].san}` : '';
}

/**
 * What a move brings to safety: { stops } a mate, { moved } the piece itself, or { safe } other pieces, or null.
 * A check only puts the danger off, so it saves nothing.
 */
export function rescue(fen, san) {
  const idle = pass(fen), c = new Chess(fen), m = idle && c.move(san); if (!m || c.inCheck()) return null;
  const was = canWin(idle), now = canWin(c.fen()), from = squareName(m.from), to = squareName(m.to), left = new Set(now.takes.map(t => t.at));
  if (was.mate) return now.mate ? null : { stops: was.mate.san };
  const hurt = was.takes.filter(t => t.piece !== 'p'), moved = hurt.find(t => t.at === from);
  if (moved) return left.has(to) ? null : { moved: moved.piece, from, to };
  const safe = hurt.filter(t => !left.has(t.at));
  return safe.length ? { safe } : null;
}

/**
 * What a move wins or is for, in one or two short sentences, or '' when only the engine knows.
 * @param {string[]} [bait]  The capture that looks strong against it and the answer to that (core/coach.js confirm).
 */
export function pointOf(fen, san, bait) {
  if (/#$/.test(san)) return '';
  const c = new Chess(fen), first = c.moves().find(x => x.captured && c.san(x) === san), gain = first ? winsBy(c, first) : 0, m = c.move(san); if (!m) return '';
  const out = [], t = threatens(fen, san), r = m.captured ? null : rescue(fen, san), aims = sentence(after(t, 'the'));
  if (m.captured) {
    const by = kind(m.piece), it = kind(m.captured), what = `the ${NAME[it]} on ${squareName(m.to)}`;
    out.push(gain >= VALUE[it] ? `Wins ${what}.` : gain > 0 && gain === VALUE[it] - VALUE[by] ? `Takes ${what} for a ${NAME[by]}.` : gain === 0 && by === it && it !== 'p' ? `Trades ${NAME[it]}s on ${squareName(m.to)}.` : `Takes ${what}.`);
  }
  if (bait) out.push(`If ${bait[0]}, then ${bait[1]}.`);
  if (r?.stops) out.push(`Stops ${r.stops}.`);
  if (aims && (!t.small || t.mate)) out.push(aims);
  if (r?.moved) out.push(`The ${NAME[r.moved]} on ${r.from} was under attack. On ${r.to} it is safe.`);
  if (r?.safe) out.push(`Saves ${names(r.safe, 'the')}, which ${r.safe.length > 1 ? 'were' : 'was'} under attack.`);
  if (!out.length && aims) out.push(aims); // an attack on a pawn, when there is nothing bigger to say
  return out.slice(0, 2).join(' ');
}

/**
 * What the reply to a move that went wrong does, to follow the move itself: 'attacks your knight on c5'. `weak` when it
 * is only about a pawn, or empty: then the engine may know more (core/coach.js confirm).
 * @returns {{ text: string, weak: boolean }}
 */
export function replyAims(fen, reply) {
  const c = new Chess(fen), can = canWin(fen), m = reply && c.move(reply); if (!m) return { text: '', weak: true };
  const t = threatens(fen, reply), hits = after(t, 'your'), big = hits && (!t.small || t.mate), at = squareName(m.to);
  const won = m.captured && can.takes.find(x => x.at === at && x.from.includes(squareName(m.from)));
  if (won) return { text: `wins your ${NAME[won.piece]} on ${at}${big ? ` and ${hits}` : ''}`, weak: false };
  if (big) return { text: hits, weak: false };
  const r = m.captured ? null : rescue(fen, reply);
  if (r) return { text: r.stops ? `stops ${r.stops}` : r.moved ? `brings their ${NAME[r.moved]} to safety` : `saves ${names(r.safe, 'their')}`, weak: false };
  return { text: hits, weak: true };
}
