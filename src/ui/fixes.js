/**
 * "Positions to fix": game mistakes as cards, their explanations, and the drill that practises them.
 * A fix comes from core/report.js: either you left a course you know, or Stockfish found a costly move.
 * Shared by My games and Train.
 */
import * as store from '../core/store.js';
import { Chess } from '../core/engine.js';
import { material, settle } from '../core/verify.js';
import { describeMove } from '../core/describe.js';
import { pointOf } from '../core/point.js';
import { buildOpening, moveLabel, uci } from '../core/repertoire.js';
import { fixList } from '../core/report.js';
import { ctx, canAccess, paywall, startSession } from '../app.js';
import { html } from './dom.js';
import { icon } from './icons.js';
import { staticBoard, arrowFor } from './board.js';
import { evaluate } from './evalbar.js';

/** Engine scores by position id, kept for the visit and saved in this browser. */
export const evals = () => ctx.evals ||= store.loadEvals();
/** Every position to fix in the games on screen, the most costly first. */
export const currentFixes = () => ctx.analysis ? fixList(ctx.analysis, evals(), store.get().practised) : [];

export const sanOf = (fen, u) => { if (!u) return ''; const c = new Chess(fen), L = c.moves(), m = L.find(x => uci(x) === u); return m ? c.san(m, L) : ''; };
const pawns = cp => { const p = cp / 100; return p < 1.25 ? 'about a pawn' : p < 1.75 ? 'about a pawn and a half' : p < 2.5 ? 'about two pawns' : p < 3.5 ? 'about a piece' : 'most of your position'; };

/** Course lines through this position that the player may open (course fixes only). */
export function linesFor(f) {
  if (f.kind !== 'course') return { lines: [] };
  const e = f.d.expected[0], b = ctx.catalog.byId.get(e.opening.id);
  return { b, e, lines: [...e.edge.lines].filter(i => canAccess(b.opening.lines[i])) };
}

/** Why the played move is wrong: the course's own words when it has them, otherwise what the engine proves. */
export function whyBad(f) {
  const known = f.kind === 'course' ? f.d.expected[0].node.mistakes.get(f.played) : null;
  if (known) return known.why;
  if (f.severity === 'fine') return `A playable move. Your course plays ${f.bestSan} here, so its lines no longer help you after ${f.played}.`;
  if (f.loss === null) return `Your course plays something else here, so its lines no longer help you after ${f.played}.`;
  const reply = f.after ? sanOf(f.after, f.reply) : '';
  f.drop ??= f.after ? material(new Chess(f.fen), f.color) - settle(f.after, f.color) : 0;
  const lost = f.drop >= 100 ? 'and you are getting mated' : f.drop >= 9 ? 'and your queen is lost' : f.drop >= 5 ? 'and you lose a rook' : f.drop >= 3 ? 'and you lose a piece' : f.drop >= 1 ? 'and you lose material' : '';
  const start = f.chance ? 'Your opponent had just slipped, and this lets them off. ' : '';
  return `${start}${reply ? `The reply is ${reply}${lost ? `, ${lost}` : ''}. ` : ''}The move costs ${pawns(f.loss)}.`;
}
export function whyGood(f) {
  if (f.kind === 'course') return f.d.expected[0].edge.note || describeMove(f.fen, f.bestSan);
  const e = evals().get(f.id), cp = e ? (f.color === 'w' ? 1 : -1) * e.cp : null;
  const keeps = cp === null ? '' : cp >= 300 ? ' It leaves you winning.' : cp >= 100 ? ' It keeps a clear advantage.' : cp >= 40 ? ' It keeps you slightly better.' : cp > -60 ? ' It keeps the game level.' : ' It holds on in a slightly worse position.';
  return describeMove(f.fen, f.bestSan) + keeps;
}
export const SEVERITY = { blunder: ['Blunder', 'bad'], mistake: ['Mistake', 'bad'], inaccuracy: ['Inaccuracy', 'warn'], fine: ['Left your course', 'calm'], unknown: ['Left your course', 'calm'] };
export const often = n => n >= 4 ? 'A habit' : n >= 2 ? 'Keeps happening' : '';

/** A short course for one engine fix: the moves of the game, the better move, then the engine's main line. */
async function engineRound(f) {
  const c = new Chess(f.fen), moves = [];
  const add = u => { const L = c.moves(), m = L.find(x => uci(x) === u); if (!m) return false; const san = c.san(m, L); c.move(san); moves.push(san); return true; };
  if (!add(f.best)) return null;
  // The coach has worked out how far there is only one good move (core/coach.js); otherwise the engine's main line.
  const rest = f.line ? f.line.slice(1) : (await evaluate(c.fen()).catch(() => null))?.pv?.slice(0, 4) || [];
  for (const u of rest) if (!add(u)) break;
  if (moves.length % 2 === 0) moves.pop(); // end on the player's move
  const name = f.games[0]?.named?.name || f.games[0]?.opening || 'Your game';
  // From the coach: why the better move is good, what was wrong with the one played, and what the player's next move is for.
  const at = new Chess(f.fen), start = f.sans.length;
  const say = (san, i) => {
    if (i < start || !f.tell) return { san };
    const note = i === start ? f.tell.good : (i - start) % 2 ? '' : pointOf(at.fen(), san); at.move(san);
    return i === start ? { san, note, mistakes: [{ san: f.played, why: f.tell.bad, punish: f.tell.punish }] } : note ? { san, note } : { san };
  };
  const built = buildOpening({ id: 'from-game', name, side: f.color, intro: 1, lines: [{ id: 'fix', name, chapter: 'From your games', free: true, idea: '', moves: [...f.sans, ...moves].map(say) }] });
  return built.errors.length ? null : { built, lines: [0], mode: 'drill', startFen: f.fen, fromGame: { id: f.id, played: f.played, vs: f.vs, engine: true } };
}
async function roundFor(f) {
  if (f.kind === 'engine') return engineRound(f);
  const { b, lines } = linesFor(f);
  return lines.length ? { built: b, lines, mode: 'drill', startFen: f.fen, fromGame: { id: f.id, played: f.played } } : null;
}

/** Drills one or more positions, in the order given. */
export async function practise(fixes, back = '#games') {
  if (fixes.length === 1 && fixes[0].kind === 'course') {
    const { b, e, lines } = linesFor(fixes[0]);
    if (!lines.length) { const i = [...e.edge.lines][0]; return paywall({ built: b, line: b.opening.lines[i], index: i, reason: 'The line that answers this position is part of Pro.' }); }
  }
  const rounds = [];
  for (const f of fixes.slice(0, 10)) { const r = await roundFor(f); if (r) rounds.push(r); }
  if (rounds.length) startSession({ title: 'Positions from your games', back, rounds });
}

/** Large card: board with both moves, what went wrong, what to play, and the way to practise it. */
export function fixCard(f, i, { locked = false, big = false } = {}) {
  const [label, tone] = SEVERITY[f.severity], g = f.games[0], habit = often(f.games.length);
  return html`<article class="fx ${big ? 'big' : ''} ${locked ? 'locked' : ''}" data-fix="${i}">
    <button class="fx-board" data-fx="open" aria-label="Open the game">${staticBoard(f.fen, f.color, 'thumb', locked ? [] : [arrowFor(f.uci, 'r'), arrowFor(f.best, 'g')])}</button>
    <div class="fx-t">
      <div class="fx-tags"><span class="fx-sev ${tone}">${label}</span>${habit ? html`<span class="fx-habit">${icon('refresh', 12)} ${habit}</span>` : ''}${f.state === 'fixed' ? html`<span class="fx-ok">${icon('check', 12)} Fixed</span>` : f.state === 'practised' ? html`<span class="fx-ok soft">${icon('target', 12)} Practised</span>` : ''}</div>
      <b class="fx-name">${g?.named?.name || g?.opening || ''}</b>
      ${locked ? html`<p class="fx-lock">${icon('lock', 14)} Pro shows every position to fix.</p>` : html`
        <div class="fx-mv"><span class="mv bad">${moveLabel(f.played, f.ply)}</span><p>${whyBad(f)}</p></div>
        <div class="fx-mv"><span class="mv good">${moveLabel(f.bestSan, f.ply)}</span><p>${whyGood(f)}</p></div>
        <div class="row"><button class="btn sm primary" data-fx="go">${icon('target', 14)} ${f.state === 'open' ? 'Practise this' : 'Practise again'}</button><button class="btn sm" data-fx="open">${icon('chart', 14)} See the game</button></div>`}
    </div></article>`;
}
