/**
 * Repertoire model. Turns an opening's JSON (see content/schema/opening.schema.json)
 * into a position tree that is aware of transpositions: notes and mistakes are attached
 * to positions, so a note written once applies to every line that reaches the position.
 *
 * Pure module: no DOM, no fetch. Used by the app, the validator and the tests.
 */
import { Chess, squareName } from './engine.js';

export const uci = m => squareName(m.from) + squareName(m.to) + (m.promo ? m.promo.toLowerCase() : '');

/**
 * @param {object} opening  Parsed opening JSON.
 * @returns {{ opening, nodes: Map<string, object>, lines: object[], errors: string[], warnings: string[] }}
 */
export function buildOpening(opening) {
  const nodes = new Map(), errors = [], warnings = [];
  const side = opening.side;
  const nodeFor = c => {
    const k = c.key();
    if (!nodes.has(k)) nodes.set(k, { key: k, fen: c.fen(), turn: c.turn, moves: new Map(), mistakes: new Map(), alts: new Map() });
    return nodes.get(k);
  };
  const lines = opening.lines.map((ln, li) => {
    const where = `${opening.id}/${ln.id}`;
    const c = new Chess();
    const plies = [];
    for (let i = 0; i < ln.moves.length; i++) {
      const mvSpec = ln.moves[i];
      const n = nodeFor(c);
      const before = c.fen();
      const mv = c.move(mvSpec.san);
      if (!mv) { errors.push(`${where}: illegal move "${mvSpec.san}" at ply ${i + 1}`); break; }
      if (mv.san.replace(/[+#]/g, '') !== mvSpec.san.replace(/[+#]/g, '')) warnings.push(`${where}: write "${mv.san}" instead of "${mvSpec.san}" at ply ${i + 1}`);
      const by = mv.piece === mv.piece.toUpperCase() ? 'w' : 'b';
      let edge = n.moves.get(mv.san);
      if (!edge) { edge = { san: mv.san, uci: uci(mv), note: '', lines: new Set(), by }; n.moves.set(mv.san, edge); }
      edge.lines.add(li);
      if (mvSpec.note) {
        if (!edge.note) edge.note = mvSpec.note;
        else if (edge.note !== mvSpec.note) warnings.push(`${where}: second note for ${mv.san} at ply ${i + 1} ignored (notes belong to positions; edit the first one)`);
      }
      if (by === side) {
        const mine = [...n.moves.values()].filter(e => e.by === side);
        if (mine.length > 1) errors.push(`${where}: two repertoire moves for the same position (${mine.map(e => e.san).join(', ')}) at ply ${i + 1}`);
      }
      // "Other good moves": playable alternatives the trainer accepts without counting a slip.
      for (const a of mvSpec.alts || []) {
        if (by !== side) { errors.push(`${where}: alts may only be attached to moves of the side being trained (ply ${i + 1})`); continue; }
        const am = new Chess(before).move(a);
        if (!am) { errors.push(`${where}: illegal alternative "${a}" at ply ${i + 1}`); continue; }
        if (am.san === mv.san) { errors.push(`${where}: alternative "${a}" is the repertoire move`); continue; }
        if (!n.alts.has(am.san)) n.alts.set(am.san, { san: am.san, uci: uci(am), expected: mv.san });
      }
      for (const ms of mvSpec.mistakes || []) {
        if (by !== side) { errors.push(`${where}: mistakes may only be attached to moves of the side being trained (ply ${i + 1})`); continue; }
        const t = new Chess(before);
        const bad = t.move(ms.san);
        if (!bad) { errors.push(`${where}: illegal mistake move "${ms.san}" at ply ${i + 1}`); continue; }
        if (bad.san === mv.san) { errors.push(`${where}: mistake "${ms.san}" is the repertoire move`); continue; }
        if ((mvSpec.alts || []).some(a => new Chess(before).move(a)?.san === bad.san)) { errors.push(`${where}: "${ms.san}" is listed both as a mistake and as a good alternative`); continue; }
        const punish = [];
        for (const r of ms.punish || []) {
          const rm = t.move(r);
          if (!rm) { errors.push(`${where}: illegal punishing move "${r}" after mistake ${ms.san}`); break; }
          punish.push({ san: rm.san, uci: uci(rm) });
        }
        if (!n.mistakes.has(bad.san)) n.mistakes.set(bad.san, { san: bad.san, uci: uci(bad), kind: ms.kind || 'mistake', why: ms.why, punish, expected: mv.san });
      }
      plies.push({ key: n.key, fen: before, san: mv.san, uci: uci(mv), by, edge });
    }
    nodeFor(c);
    return { ...ln, index: li, plies, finalFen: c.fen() };
  });
  return { opening, nodes, lines, errors, warnings };
}

/**
 * The same as buildOpening, but the work happens when someone first looks at the lines or positions. Replaying every
 * course at the start took seconds on a phone, while Home only needs names and one board per course.
 */
export function lazyOpening(opening) {
  let made = null;
  const get = () => (made ||= buildOpening(opening));
  return { opening, get nodes() { return get().nodes; }, get lines() { return get().lines; }, get errors() { return get().errors; }, get warnings() { return get().warnings; } };
}

const intros = new WeakMap();
/** The first moves of a course (its `intro`), without building the course: { plies: [{ fen, san, uci, by }], fen } */
export function introOf(opening) {
  if (!intros.has(opening)) {
    const c = new Chess(), plies = [];
    for (const { san } of opening.lines[0].moves.slice(0, opening.intro || 4)) { const fen = c.fen(), by = c.turn, m = c.move(san); if (!m) break; plies.push({ fen, san: m.san, uci: uci(m), by }); }
    intros.set(opening, { plies, fen: c.fen() });
  }
  return intros.get(opening);
}

/** Merges every opening for one colour into a single lookup: position key -> [{ opening, edge, node }]. */
export function buildBook(built, color) {
  const book = new Map();
  for (const b of built) {
    if (b.opening.side !== color) continue;
    for (const [k, n] of b.nodes) for (const e of n.moves.values()) {
      if (!book.has(k)) book.set(k, []);
      book.get(k).push({ opening: b.opening, edge: e, node: n });
    }
  }
  return book;
}

/**
 * Walks the tree restricted to a set of line indices. Used by the trainer for single lines (one index)
 * and for sparring (many indices: the opponent picks among them, the student must answer).
 * Returns the candidate edges from the given position that belong to at least one allowed line.
 */
export function edgesFrom(built, key, allowed) {
  const n = built.nodes.get(key);
  if (!n) return [];
  return [...n.moves.values()].filter(e => [...e.lines].some(l => allowed.has(l)));
}

/** Picks an opponent move, preferring lines that have not been covered yet in this session. */
export function pickOpponentEdge(edges, allowed, uncovered, rand = Math.random) {
  const weight = e => {
    const ls = [...e.lines].filter(l => allowed.has(l));
    const fresh = ls.filter(l => uncovered.has(l)).length;
    return fresh ? fresh * 10 : ls.length;
  };
  const total = edges.reduce((a, e) => a + weight(e), 0);
  let r = rand() * total;
  for (const e of edges) { r -= weight(e); if (r <= 0) return e; }
  return edges[edges.length - 1];
}

/** Short move list like "1.e4 e5 2.Nf3" from SAN moves, optionally starting at a given ply. */
export function numbered(sans, startPly = 0) {
  const out = [];
  sans.forEach((s, i) => {
    const ply = startPly + i, n = Math.floor(ply / 2) + 1;
    if (ply % 2 === 0) out.push(`${n}.${s}`); else out.push(i === 0 ? `${n}...${s}` : s);
  });
  return out.join(' ');
}
export const moveLabel = (san, ply) => `${Math.floor(ply / 2) + 1}${ply % 2 ? '...' : '.'}${san}`;
