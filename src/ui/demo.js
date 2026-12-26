/**
 * The playable board at the top of Home. It plays the moves that make an opening, then the visitor plays the next
 * moves of a real lesson, which shows what the app does faster than any text. Three moves, then a button into the lesson.
 */
import { html, mount, $ } from './dom.js';
import { icon } from './icons.js';
import { createBoard, arrowFor } from './board.js';
import { parseSquare } from '../core/engine.js';
import { introOf } from '../core/repertoire.js';

const STUDENT_MOVES = 3;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** @param {HTMLElement} el @param {object} built a course @param {() => void} onContinue @returns {() => void} cleanup */
export function playableDemo(el, built, onContinue) {
  const o = built.opening, side = o.side, plies = built.lines[0].plies;
  let i = 0, done = 0, timer = 0, n = introOf(o).plies.length;
  if (plies[n].fen.split(' ')[1] !== side) n++; // the visitor is the next to move
  mount(el, html`<div class="demo-b" id="demoB"></div><div class="demo-c" id="demoC" aria-live="polite"></div>`);
  const say = (tone, ic, title, text = '', cta = false) => mount($('#demoC', el), html`<span class="demo-i ${tone}">${icon(ic, 18)}</span><div class="demo-t"><b>${title}</b>${text ? html`<p>${text}</p>` : ''}</div>${cta ? html`<button class="btn primary" id="demoGo">Keep going ${icon('right', 15)}</button>` : ''}`);
  const board = createBoard($('#demoB', el), {
    orient: side, fen: plies[0].fen, sound: false, touchFrom: () => plies[i] ? parseSquare(plies[i].uci.slice(0, 2)) : -1,
    onMove(f, t) {
      const want = plies[i];
      if (parseSquare(want.uci.slice(0, 2)) !== f || parseSquare(want.uci.slice(2, 4)) !== t) { board.set(want.fen, i ? plies[i - 1].uci : null); board.arrows([arrowFor(want.uci, 'g')]); return say('bad', 'refresh', 'Try again', 'Follow the green arrow.'); }
      i++; done++;
      board.set(plies[i].fen, want.uci); board.arrows([]); board.interactive(null);
      say('good', 'check', want.san, want.edge.note, done === STUDENT_MOVES);
      if (done === STUDENT_MOVES) { const go = $('#demoGo', el); go.onclick = onContinue; go.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
      timer = setTimeout(() => { i++; board.set(plies[i].fen, plies[i - 1].uci); yours(); }, 900);
    },
  });
  function yours() { board.interactive(side); board.arrows([arrowFor(plies[i].uci, 'g')]); }
  /** Plays the opening one move at a time, then hands over. */
  function intro() {
    if (still()) i = n - 1;
    i++; board.set(plies[i].fen, plies[i - 1].uci);
    if (i < n) { timer = setTimeout(intro, 420); return; }
    timer = setTimeout(() => { yours(); say('', 'play', 'Your move', 'Follow the green arrow.'); }, 900);
  }
  say('', 'book', o.name, o.summary);
  timer = setTimeout(intro, 500);
  return () => clearTimeout(timer);
}
