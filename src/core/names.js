/**
 * Every named opening (Lichess chess-openings list, data/openings.json), looked up by position.
 * Names follow the position, not the move order, so transpositions get the right name, as on Lichess.
 * Pure once loaded: makeNames(json) works the same in Node tests and in the browser.
 */
import { Chess } from './engine.js';
import { posHash } from './poskey.js';

export const slugify = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['\u2019]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const british = s => s.replace(/\bDefense\b/g, 'Defence');

/** @returns {{ list: object[], byHash: Map, bySlug: Map, families: Map }} */
export function makeNames(json) {
  const seen = new Map(), list = [], byHash = new Map(), bySlug = new Map(), families = new Map();
  json.list.forEach(([eco, original, moves, hash], idx) => {
    // Addresses keep the original spelling; the app shows the British one, like the courses.
    const base = slugify(original), name = british(original), n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    const [family, variation = ''] = name.split(/:\s*/, 2);
    const e = { idx, eco, name, family, variation, moves: moves ? moves.split(' ') : [], hash, slug: n > 1 ? `${base}-${n}` : base };
    list.push(e); byHash.set(hash, e); bySlug.set(e.slug, e);
    if (!families.has(family)) families.set(family, []);
    families.get(family).push(e);
  });
  return { list, byHash, bySlug, families };
}

/**
 * The deepest named position reached by a move list (SAN).
 * @returns {{ entry: object, ply: number } | null} ply = number of moves played when the name was reached
 */
export function nameMoves(db, sans, maxPly = 40) {
  const c = new Chess();
  let best = null;
  for (let i = 0; i < sans.length && i < maxPly; i++) {
    if (!c.move(sans[i])) break;
    const e = db.byHash.get(posHash(c.key()));
    if (e) best = { entry: e, ply: i + 1 };
  }
  return best;
}

/** Name of the position given by a FEN, or null. */
export const nameAt = (db, fen) => db.byHash.get(posHash(new Chess(fen).key())) || null;

let loading = null;
/** Loads data/openings.json once (browser). */
export function loadNames(base = 'data') {
  return loading ||= fetch(`${base}/openings.json`).then(r => { if (!r.ok) throw new Error('openings.json ' + r.status); return r.json(); }).then(makeNames)
    .catch(e => { loading = null; throw e; }); // so a later visit to the page tries again
}
