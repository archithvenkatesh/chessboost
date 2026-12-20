/**
 * Tiny rendering helpers. Views build HTML with the html`` tag, which escapes every
 * interpolated value unless it is itself the result of html`` or raw().
 */
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const raw = s => new Safe(String(s));

const render = v => v == null || v === false ? '' : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(render).join('') : esc(v);

export function html(strings, ...vals) {
  let out = '';
  strings.forEach((s, i) => { out += s; if (i < vals.length) out += render(vals[i]); });
  return new Safe(out);
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Delegated events: on(root, 'click', '[data-act="x"]', (e, el) => ...) */
export function on(root, type, sel, fn) {
  root.addEventListener(type, e => { const el = e.target.closest(sel); if (el && root.contains(el)) fn(e, el); });
}

export function mount(el, view) { el.innerHTML = String(view); return el; }

export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const sleep = ms => new Promise(r => setTimeout(r, ms));
