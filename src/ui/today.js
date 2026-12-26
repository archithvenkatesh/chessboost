/**
 * Today's work: the tasks the coach sets (core/coach.js planToday) and how each one starts. Used by Home and the report.
 * A task is ticked by doing it: lessons and drills write what was finished to the store (`logDone`), nobody ticks a box.
 */
import * as store from '../core/store.js';
import { planToday, slipped } from '../core/coach.js';
import { planSession } from '../core/session.js';
import { buildOpening } from '../core/repertoire.js';
import { ctx, canAccess, dueLines, lineStatus, startSession, startedOpenings } from '../app.js';
import { practise } from './fixes.js';
import { report } from './reading.js';
import { aboutMove } from './coach.js';

/** A position from a game in the shape the drills expect (ui/fixes.js). `tell`: what to say about the move played and the better one. */
const asFix = m => ({ ...m, tell: aboutMove(m), kind: 'engine', severity: m.loss >= 200 ? 'blunder' : 'mistake', chance: m.gift, state: 'open', games: [{ named: { name: m.name }, opening: m.name }] });
/** Positions from the player's games, one after another: find the better move, then play on. */
export const work = (moments, back = '#home') => practise(moments.map(asFix), back);

/** The opening position of the report: from the course when one covers it, otherwise the engine's line. */
export function fixPosition(f, back = '#home') {
  const b = f.course && ctx.catalog.byId.get(f.course), lines = b ? f.lines.filter(i => b.opening.lines[i] && canAccess(b.opening.lines[i])) : [];
  if (!lines.length) return work([f], back);
  startSession({ title: 'A position from your games', back, rounds: [{ built: b, lines, mode: 'drill', startFen: f.fen, fromGame: { id: f.id, played: f.played, vs: f.vs } }] });
}
export function learnLine(b, i, back = '#home') {
  const mode = lineStatus(b.opening.id, b.opening.lines[i]) === 'new' ? 'learn' : 'drill';
  startSession({ title: b.opening.name, back, mode, lines: [i], course: { id: b.opening.id, line: i, mode }, rounds: planSession({ built: b, lineIdx: [i], mode }) });
}
/** Plays a won position from a game out against the computer. */
export function winAgain(m, back = '#home') {
  const built = buildOpening({ id: 'from-game', name: m.name || 'Your game', side: m.color, intro: 1, lines: [{ id: 'win', name: `Win it this time`, chapter: 'From your games', free: true, idea: '', moves: m.sans.map(san => ({ san })) }] });
  startSession({ title: 'Win it this time', back, rounds: [{ built, lines: [0], mode: 'drill', startFen: m.fen, finish: { vs: m.vs, res: m.res } }] });
}

/** The next line to learn: from the course the report points to, then the courses already started, then any that fits. */
export function nextLine(r = report()) {
  const s = store.get(), ids = [r?.fix?.course, ...(s.recent || []), ...startedOpenings().map(b => b.opening.id), ...(s.starred || []), ...(r?.openings || []).slice().sort((a, b) => (a.after ?? 1) - (b.after ?? 1)).map(o => o.course), 'italian'];
  for (const id of new Set(ids.filter(Boolean))) {
    const b = ctx.catalog.byId.get(id); if (!b) continue;
    const at = id === r?.fix?.course ? r.fix.courseLine : 0, n = b.opening.lines.length;
    for (let k = 0; k < n; k++) { const i = (at + k) % n, l = b.opening.lines[i]; if (canAccess(l) && lineStatus(id, l) === 'new') return { built: b, i, line: l }; }
  }
  return null;
}
/** How many new lines are left in the course of the next one, counted up to `max`. */
const freshLines = (n, max = 5) => n ? Math.min(max, n.built.opening.lines.filter(l => canAccess(l) && lineStatus(n.built.opening.id, l) === 'new').length) : 0;

/** @returns {{ tasks: object[], next: object|null, learn: object|null, due: object[], open: object[], win: object|undefined }} `win`: the won game of the day. */
export function today(r = report()) {
  const s = store.get(), learn = nextLine(r), due = dueLines();
  const tasks = planToday({ minutes: r.minutes, moments: r.moments, practised: s.practised, log: store.done(), due: due.length, fresh: freshLines(learn) });
  return { tasks, next: tasks.find(t => !t.ok) || null, learn, due, open: r.moments.filter(m => m.only && !s.practised[m.id]), win: ((l, day) => l[day % l.length])(r.moments.filter(slipped), Math.floor(Date.now() / 864e5)) };
}
/** Starts a task where the player left it. */
export function startTask(k, t = today()) {
  const task = t.tasks.find(x => x.k === k), left = task ? Math.max(1, task.n - task.done) : 1;
  if (k === 'review') startSession({ title: 'Review', back: '#home', rounds: t.due.map(d => ({ built: d.built, lines: [d.index], mode: 'drill' })) });
  if (k === 'fix') work((t.open.length ? t.open : report().moments).slice(0, left));
  if (k === 'learn' && t.learn) learnLine(t.learn.built, t.learn.i);
  if (k === 'win' && t.win) winAgain(t.win);
}
