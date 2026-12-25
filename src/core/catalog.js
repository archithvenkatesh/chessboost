/**
 * Loads the opening catalog in the browser: content/index.json, then every opening file in parallel.
 * The Node validator and tests read the same JSON files from disk.
 */
import { buildOpening, buildBook } from './repertoire.js';

export async function loadCatalog(base = 'content') {
  const index = await (await fetch(`${base}/index.json`)).json();
  const openings = await Promise.all(index.openings.map(async id => (await fetch(`${base}/openings/${id}.json`)).json()));
  return makeCatalog(openings);
}

export function makeCatalog(openings) {
  const built = openings.map(o => buildOpening(o));
  const byId = new Map(built.map(b => [b.opening.id, b]));
  return { built, byId, books: { w: buildBook(built, 'w'), b: buildBook(built, 'b') } };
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
