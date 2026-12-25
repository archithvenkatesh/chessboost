/** The outline of a page while its data loads. The same shapes are in index.html for the first load; styles are in pro-ui.css. */
import { html } from './dom.js';

const sk = (n, cls = '') => Array.from({ length: n }, () => html`<i class="sk ${cls}"></i>`);

/** @param {'page'|'board'} kind */
export const skeleton = kind => html`<div class="page boot" role="status"><span class="sr">Loading</span>${kind === 'board'
  ? html`<div class="bt bt-board show"><i class="sk-board"></i><div class="bt-panel">${sk(1, 't1')}${sk(1, 't2')}${sk(1, 'b')}${sk(3, 'l')}</div></div>`
  : html`<div class="bt bt-page show">${sk(1, 't1')}${sk(1, 't2')}<div class="bt-grid">${sk(8)}</div></div>`}</div>`;
