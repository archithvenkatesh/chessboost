/**
 * The playable board at the top of Home. New visitors play the first moves of a real lesson there,
 * which shows what the app does faster than any text. Dart talks them through it. Three moves, then a button into the full lesson.
 */
import { html, mount, $ } from './dom.js';
import { icon } from './icons.js';
import { dartFace } from './dart.js';
import { createBoard, arrowFor } from './board.js';

const STUDENT_MOVES = 3;

/** @param {HTMLElement} el @param {object} built a course @param {() => void} onContinue @returns {() => void} cleanup */
export function playableDemo(el, built, onContinue) {
  const side = built.opening.side, plies = built.lines[0].plies;
  let i = 0, done = 0, timer = 0;
  mount(el, html`<div class="demo-b" id="demoB"></div><div class="demo-c" id="demoC" aria-live="polite"></div>`);
  const say = (mood, title, text = '', cta = false) => mount($('#demoC', el), html`${dartFace(52, mood)}<div class="demo-t"><b>${title}</b>${text ? html`<p>${text}</p>` : ''}</div>${cta ? html`<button class="btn primary" id="demoGo">Keep going ${icon('right', 15)}</button>` : ''}`);
  const board = createBoard($('#demoB', el), {
    orient: side, fen: plies[0].fen, sound: false,
    onMove(f, t) {
      const want = plies[i], sq = s => (s.charCodeAt(0) - 97) + (+s[1] - 1) * 8;
      if (sq(want.uci.slice(0, 2)) !== f || sq(want.uci.slice(2, 4)) !== t) { board.set(want.fen, i ? plies[i - 1].uci : null); board.arrows([arrowFor(want.uci, 'g')]); return say('look', 'Try again', 'Follow the green arrow.'); }
      i++; done++;
      board.set(plies[i].fen, want.uci); board.arrows([]); board.interactive(null);
      say('glad', want.san, want.edge.note, done === STUDENT_MOVES);
      if (done === STUDENT_MOVES) { $('#demoGo', el).onclick = onContinue; return; }
      timer = setTimeout(() => { i++; board.set(plies[i].fen, plies[i - 1].uci); prompt(false); }, 900);
    },
  });
  function prompt(first) {
    board.interactive(side);
    board.arrows([arrowFor(plies[i].uci, 'g')]);
    if (first) say('hi', 'Your move', 'Drag the pawn along the arrow.');
  }
  prompt(true);
  return () => clearTimeout(timer);
}
