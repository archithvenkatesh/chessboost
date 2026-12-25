/**
 * Shared app context and helpers used by every view.
 * Views import from here instead of reaching into each other.
 */
import * as store from './core/store.js';
import { isDue, isStrong } from './core/srs.js';
import { planSession } from './core/session.js';
import { buildOpening, buildBook } from './core/repertoire.js';

export const ctx = {
  catalog: null,     // { built, byId, books, generated } from core/catalog.js; generated = database courses
  names: null,       // every named opening (core/names.js), loaded after boot
  session: null,     // plan handed from a view to #session
  analysis: null,    // last game analysis (in memory)
  openingsView: { filter: 'all' },
};

export const cardKey = (openingId, lineId) => `${openingId}/${lineId}`;
export const canAccess = line => line.free || (store.get().pro && !line.locked);

/** 'new' | 'due' | 'learning' | 'strong' */
export function lineStatus(openingId, line) {
  const c = store.get().srs[cardKey(openingId, line.id)];
  if (!c) return 'new';
  if (isDue(c)) return 'due';
  return isStrong(c) ? 'strong' : 'learning';
}

export function progress(built) {
  const o = built.opening;
  const st = o.lines.map(l => lineStatus(o.id, l));
  return {
    total: o.lines.length,
    free: o.lines.filter(l => l.free).length,
    learned: st.filter(s => s !== 'new').length,
    strong: st.filter(s => s === 'strong').length,
    due: o.lines.filter((l, i) => st[i] === 'due' && canAccess(l)).length,
  };
}

/** Verified courses plus the database courses the user created. */
export const allBuilt = () => ctx.catalog.generated?.length ? ctx.catalog.built.concat(ctx.catalog.generated) : ctx.catalog.built;

/** Adds (or replaces) a database course in the catalog and rebuilds the books My games uses. */
export function addGenerated(json) {
  const cat = ctx.catalog, b = buildOpening(json);
  if (b.errors.length) throw new Error(b.errors[0]);
  cat.generated = (cat.generated || []).filter(x => x.opening.id !== json.id).concat(b);
  cat.byId.set(json.id, b);
  const all = allBuilt();
  cat.books = { w: buildBook(all, 'w'), b: buildBook(all, 'b') };
  return b;
}

/** Every due line the user can access, oldest first: [{ built, index }] */
export function dueLines() {
  const s = store.get(), out = [];
  for (const b of allBuilt()) b.opening.lines.forEach((l, i) => {
    const c = s.srs[cardKey(b.opening.id, l.id)];
    if (c && isDue(c) && canAccess(l)) out.push({ built: b, index: i, due: c.due });
  });
  return out.sort((a, b) => a.due - b.due);
}

export function startedOpenings() {
  const s = store.get();
  return allBuilt().filter(b => b.opening.lines.some(l => s.srs[cardKey(b.opening.id, l.id)]));
}

/** Intro moves of an opening, e.g. "1.e4 e5 2.Nf3 Nc6 3.Bc4". */
export function introMoves(built) {
  const n = built.opening.intro || 4;
  const sans = built.lines[0].plies.slice(0, n).map(p => p.san);
  let out = '';
  sans.forEach((s, i) => { out += (i % 2 === 0 ? `${i / 2 + 1}.` : ' ') + s + (i % 2 === 1 ? ' ' : ''); });
  return out.trim();
}
export function introFen(built) {
  const n = built.opening.intro || 4, p = built.lines[0].plies;
  return n < p.length ? p[n].fen : built.lines[0].finalFen;
}

/** Short result of a trap line for cards: "Mate", "Wins a piece", "Avoid it". */
export function trapLabel(builtLine) {
  const t = builtLine.trap;
  if (!t) return '';
  if (t.type === 'avoid') return 'Sidestep it safely';
  if (/#$/.test(builtLine.plies.at(-1)?.san || '')) return 'Ends in mate';
  const g = t.gain ?? 2;
  return g >= 9 ? 'Wins the queen' : g >= 5 ? 'Wins a rook' : g >= 3 ? 'Wins a piece' : g >= 2 ? 'Wins material' : 'Wins a pawn';
}

export const go = hash => { if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = hash; };

let paywallFn = () => {};
export const setPaywall = fn => { paywallFn = fn; };
export const paywall = reason => paywallFn(reason);

/** Trains a set of lines of one opening in random order, each from memory. */
export function startMix(built, lineIdx) {
  const o = built.opening;
  startSession({ title: `${o.name}: mixed training`, back: `#opening-${o.id}`, mode: 'drill', lines: lineIdx, rounds: planSession({ built, lineIdx, mode: 'drill' }) });
}

/** Starts a training session from any view. rounds: [{ built, lines, mode, spar?, startFen? }] */
export function startSession(plan) {
  ctx.session = { ...plan, createdAt: Date.now() };
  try { if (plan.course) sessionStorage.setItem(LAST, JSON.stringify({ course: plan.course, back: plan.back })); else sessionStorage.removeItem(LAST); } catch { /* storage unavailable */ }
  go('#session');
}
const LAST = 'chessboost:lesson';
/** The course line that was open before the page was reloaded, as a session plan, or null. */
export function lastCourse() {
  try {
    const { course: c, back } = JSON.parse(sessionStorage.getItem(LAST)), built = ctx.catalog.byId.get(c.id);
    if (!canAccess(built.opening.lines[c.line])) return null;
    return ctx.session = { title: built.opening.name, back, mode: c.mode, lines: [c.line], course: c, rounds: planSession({ built, lineIdx: [c.line], mode: c.mode }) };
  } catch { return null; }
}
