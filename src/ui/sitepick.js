/** Two buttons, Chess.com and Lichess, in front of a username box. The box and its hint follow the choice. */
import { html, $, $$ } from './dom.js';
import { siteMark } from './logo.js';
import { SITES, linked, readUser } from '../core/sites.js';

let last = null; // stays the same between the menu and My games
export const chosen = () => last || linked()?.site || 'chesscom';
export const sitePick = () => html`<div class="sitepick" role="group" aria-label="Where do you play?">${Object.entries(SITES).map(([k, s]) => html`<button type="button" data-site="${k}" title="${s.name}" aria-pressed="${k === chosen()}">${siteMark(k, 16)}${s.name}</button>`)}</div>`;
/** @param {Element} box holds the buttons and one text input */
export function bindSitePick(box) {
  const input = $('input', box), show = () => {
    $$('[data-site]', box).forEach(b => b.setAttribute('aria-pressed', b.dataset.site === last));
    input.placeholder = `${SITES[last].name} username`; input.setAttribute('aria-label', `${SITES[last].name} username or profile link`);
  };
  last = chosen(); show();
  box.addEventListener('click', e => { const b = e.target.closest('[data-site]'); if (!b) return; last = b.dataset.site; show(); input.focus(); });
  // A pasted link says which site it is.
  input.addEventListener('input', () => { const r = readUser(input.value, last); if (r.site !== last) { last = r.site; show(); } });
  return () => { const r = readUser(input.value, last); last = r.site; return r; };
}
