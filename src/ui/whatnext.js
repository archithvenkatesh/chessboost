/**
 * The "What's next" block shown at the end of a line (trainer and course page): the line's plan as
 * short points and the moves it names as arrows on the board (green: your ideas, red: what to watch for).
 */
import { planPoints, planMoves } from '../core/plan.js';
import { arrowFor } from './board.js';
import { html } from './dom.js';

export function whatNext(plan, fen, side) {
  if (!plan) return { block: '', arrows: [], moves: [] };
  const moves = planMoves(fen, side, plan);
  const arrows = moves.map(m => arrowFor(m.uci, m.mine ? 'g' : 'r'));
  const mine = moves.filter(m => m.mine), theirs = moves.filter(m => !m.mine);
  const block = html`<div class="wnext">
    <b class="wn-h">What's next</b>
    <ul class="wn-pts">${planPoints(plan).map(p => html`<li>${p}</li>`)}</ul>
    ${moves.length ? html`<div class="wn-moves">${mine.length ? html`<span class="wn-l">Aim for</span>${mine.map(m => html`<button class="wn-mv g" data-wn="${m.uci}">${m.san}</button>`)}` : ''}${theirs.length ? html`<span class="wn-l">Watch for</span>${theirs.map(m => html`<button class="wn-mv r" data-wn="${m.uci}">${m.san}</button>`)}` : ''}</div>` : ''}
  </div>`;
  return { block, arrows, moves };
}
