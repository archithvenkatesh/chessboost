/** Small notices in the corner: an icon, a title, a line of text and an optional button. */
import { html, mount } from './dom.js';
import { icon } from './icons.js';

let box = null;
export function toast({ ic = 'check', title, text = '', action, href, tone = '', ms = 6000 }) {
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
  const el = document.createElement('div');
  el.className = 'toast ' + tone;
  mount(el, html`<span class="t-ic">${icon(ic, 20)}</span><span class="t-t"><b>${title}</b>${text ? html`<small>${text}</small>` : ''}</span>${action ? html`<a class="btn sm primary" href="${href || '#'}">${action}</a>` : ''}<button class="iconbtn t-x" aria-label="Dismiss">${icon('x', 14)}</button>`);
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 250); };
  el.querySelector('.t-x').onclick = close;
  el.querySelector('a')?.addEventListener('click', close);
  box.appendChild(el);
  if (ms) setTimeout(close, ms);
}
