/**
 * Loads the opening catalog in the browser: content/all.json, one file with every opening (made by scripts/build-site.mjs).
 * The Node validator and tests read the same JSON files from disk.
 */
import { lazyOpening, buildBook } from './repertoire.js';

export async function loadCatalog(base = 'content') {
  const r = await fetch(`${base}/all.json`);
  if (!r.ok) throw new Error('all.json ' + r.status);
  return makeCatalog(await r.json());
}

export function makeCatalog(openings) {
  const built = openings.map(lazyOpening);
  const byId = new Map(built.map(b => [b.opening.id, b]));
  return { built, byId, books: booksOf(built) };
}

/** The books of both colours, made when they are first used: My games, the Explorer and lessons need them, Home does not. */
export function booksOf(built) {
  const made = {}, get = c => (made[c] ||= buildBook(built, c));
  return { get w() { return get('w'); }, get b() { return get('b'); } };
}

/** Builds the courses one at a time while the browser has nothing else to do, so the first click on one is instant. */
export function warmUp(catalog) {
  const todo = catalog.built.slice(), idle = window.requestIdleCallback || (fn => setTimeout(fn, 60));
  const next = () => { const b = todo.shift(); if (b) { void b.lines; idle(next); } };
  idle(next);
}

/** Puts the Pro lessons from the server in place of their locked stand-ins. rows: [{ id, data: [line] }] */
export function unlock(catalog, rows) {
  const full = new Map(rows.map(r => [r.id, new Map(r.data.map(l => [l.id, l]))]));
  return makeCatalog(catalog.built.map(({ opening: o }) => ({ ...o, lines: o.lines.map(l => (l.locked && full.get(o.id)?.get(l.id)) || l) })));
}

export const GROUPS = {
  e4: { label: '1.e4', side: 'w', hint: 'Openings that start with the king\u2019s pawn' },
  d4: { label: '1.d4', side: 'w', hint: 'Openings that start with the queen\u2019s pawn' },
  other: { label: 'Flank', side: 'w', hint: '1.c4, 1.Nf3 and others' },
  'vs-e4': { label: 'Against 1.e4', side: 'b', hint: 'Defences after 1.e4' },
  'vs-d4': { label: 'Against 1.d4', side: 'b', hint: 'Defences after 1.d4' },
  'vs-other': { label: 'Against flank', side: 'b', hint: 'Defences after 1.c4 and 1.Nf3' },
};
