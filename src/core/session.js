/**
 * Training rounds. A round walks the repertoire tree restricted to a set of lines:
 *   - one line            -> classic "learn" or "drill" of that line
 *   - many lines (spar)   -> the opponent picks among the selected lines, the student must answer
 *   - a start position    -> drill from a position taken from the student's own games
 * Pure logic: the UI calls next() and attempt() and renders whatever comes back.
 */
import { Chess } from './engine.js';
import { edgesFrom, pickOpponentEdge, uci } from './repertoire.js';

export class Round {
  /**
   * @param {object} o
   * @param {object} o.built        Result of buildOpening().
   * @param {Iterable<number>} o.lines  Allowed line indices.
   * @param {'learn'|'drill'} o.mode
   * @param {string} [o.startFen]  Start from this position instead of the initial one.
   * @param {Set<number>} [o.uncovered] Lines not yet reached in this session (spar prefers them).
   * @param {(key: string, san: string) => (object|null)} [o.elsewhere] The other course that plays this move here, if any.
   * @param {() => number} [o.rand]
   */
  constructor(o) {
    this.built = o.built;
    this.side = o.built.opening.side;
    this.mode = o.mode;
    this.allowed = new Set(o.lines);
    this.uncovered = o.uncovered || new Set(this.allowed);
    this.rand = o.rand || Math.random;
    this.elsewhere = o.elsewhere || (() => null);
    this.c = new Chess(o.startFen);
    this.startPly = o.startFen ? (this.c.full - 1) * 2 + (this.c.turn === 'b' ? 1 : 0) : 0;
    this.history = [];      // [{ san, uci, by, note, fenBefore }]
    this.fails = 0;          // at the current student move
    this.slips = 0;          // in the whole round
    this.done = false;
  }

  get ply() { return this.startPly + this.history.length; }
  get key() { return this.c.key(); }
  get node() { return this.built.nodes.get(this.c.key()); }

  /** What happens next: the opponent's move (already chosen), the student's turn, or the end. */
  next() {
    if (this.done) return { type: 'done', lines: this.reached() };
    const edges = edgesFrom(this.built, this.key, this.allowed);
    if (!edges.length) { this.done = true; return { type: 'done', lines: this.reached() }; }
    if (this.c.turn !== this.side) {
      const e = pickOpponentEdge(edges, this.allowed, this.uncovered, this.rand);
      return { type: 'opponent', edge: e };
    }
    const mine = edges.filter(e => e.by === this.side);
    if (!mine.length) { this.done = true; return { type: 'done', lines: this.reached() }; }
    return { type: 'you', edge: mine[0] };
  }

  /** Applies an edge (opponent move or the student's correct move) and narrows the allowed lines. */
  play(edge) {
    const fenBefore = this.c.fen();
    const m = this.c.move(edge.san);
    if (!m) throw new Error('Illegal edge ' + edge.san);
    this.history.push({ san: m.san, uci: uci(m), by: edge.by, note: edge.note, fenBefore });
    const narrowed = new Set([...this.allowed].filter(l => edge.lines.has(l)));
    if (narrowed.size) this.allowed = narrowed;
    this.fails = 0;
    return m;
  }

  /**
   * The student tried a move. Returns:
   *   { result: 'correct', edge } | { result: 'alt', course?, edge } | { result: 'mistake', mistake, edge } | { result: 'wrong', san, edge } | { result: 'illegal' }
   */
  attempt(from, to, promo = 'q') {
    const step = this.next();
    if (step.type !== 'you') return { result: 'illegal' };
    const legal = this.c.moves();
    const m = legal.find(x => x.from === from && x.to === to && (!x.promo || x.promo.toLowerCase() === promo));
    if (!m) return { result: 'illegal' };
    const san = this.c.san(m, legal);
    if (san === step.edge.san) return { result: 'correct', edge: step.edge };
    // A listed alternative is a good move: no slip, but the course still wants its own move.
    const alt = this.node && this.node.alts && this.node.alts.get(san);
    if (alt) return { result: 'alt', alt, edge: step.edge, san, uci: uci(m) };
    // A written mistake wins over another course: it was marked here on purpose.
    const mistake = this.node && this.node.mistakes.get(san);
    const course = mistake ? null : this.elsewhere(this.key, san);
    if (course) return { result: 'alt', course, edge: step.edge, san, uci: uci(m) };
    this.fails++; this.slips++;
    return mistake ? { result: 'mistake', mistake, edge: step.edge, san, uci: uci(m) } : { result: 'wrong', san, uci: uci(m), edge: step.edge };
  }

  /** Counts a hint as a slip so the line comes back for review sooner. */
  hint() { this.slips++; return this.next(); }

  /** Lines that end exactly at this position (or the remaining allowed ones if none do). */
  reached() {
    const k = this.c.key();
    const ended = [...this.allowed].filter(l => new Chess(this.built.lines[l].finalFen).key() === k);
    return ended.length ? ended : [...this.allowed];
  }
}

/** Builds a session plan: an ordered list of round specs. */
export function planSession({ built, lineIdx, mode, rounds, rand = Math.random }) {
  const idx = [...lineIdx];
  if (mode === 'spar') {
    const n = rounds || idx.length;
    return Array.from({ length: n }, () => ({ built, lines: idx, mode: 'drill', spar: true }));
  }
  const order = mode === 'drill' ? shuffle(idx, rand) : idx;
  return order.map(l => ({ built, lines: [l], mode }));
}

export function shuffle(a, rand = Math.random) {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}
