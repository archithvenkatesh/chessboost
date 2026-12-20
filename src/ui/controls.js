/**
 * Themed form controls. Native <select> menus look different on every OS, so the app uses this
 * dropdown instead: a button that opens a listbox, with full keyboard support.
 *
 *   dropdown({ id: 'lvl', label: 'Level', value: 'all', options: [['all', 'Any level'], ...] })
 *   bindDropdown(root, 'lvl', value => ...)
 *
 * Checkboxes and switches stay native inputs (for accessibility) and are restyled in app.css
 * with the .check and .switch classes.
 */
import { html } from './dom.js';
import { icon } from './icons.js';

export function dropdown({ id, label, value, options, icon: ic }) {
  const cur = options.find(([v]) => v === value) || options[0];
  return html`<div class="dd" data-dd="${id}">
    <button type="button" class="dd-btn ${value !== options[0][0] ? 'set' : ''}" aria-haspopup="listbox" aria-expanded="false" aria-label="${label}: ${cur[1]}">
      ${ic ? icon(ic, 17) : ''}<span class="dd-label">${label}</span><span class="dd-val">${cur[1]}</span>${icon('down', 16)}
    </button>
    <ul class="dd-menu" role="listbox" tabindex="-1" hidden>
      ${options.map(([v, l]) => html`<li role="option" data-value="${v}" aria-selected="${v === value}">${l}${icon('check', 16)}</li>`)}
    </ul>
  </div>`;
}

/** Wires one dropdown inside root. onChange(value) runs when the user picks an option. */
export function bindDropdown(root, id, onChange) {
  const box = root.querySelector(`[data-dd="${id}"]`);
  if (!box) return;
  const btn = box.querySelector('.dd-btn'), menu = box.querySelector('.dd-menu');
  const items = () => [...menu.querySelectorAll('[role=option]')];
  let active = -1;
  const highlight = i => { const it = items(); active = (i + it.length) % it.length; it.forEach((x, k) => x.classList.toggle('active', k === active)); it[active].scrollIntoView({ block: 'nearest' }); };
  const close = (focus = true) => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', outside, true); if (focus) btn.focus(); };
  const open = () => {
    document.querySelectorAll('.dd-menu:not([hidden])').forEach(m => { m.hidden = true; m.previousElementSibling.setAttribute('aria-expanded', 'false'); });
    menu.hidden = false; btn.setAttribute('aria-expanded', 'true');
    highlight(Math.max(0, items().findIndex(x => x.getAttribute('aria-selected') === 'true')));
    menu.focus();
    document.addEventListener('pointerdown', outside, true);
  };
  const outside = e => { if (!box.contains(e.target)) close(false); };
  const pick = el => { close(); onChange(el.dataset.value); };

  btn.addEventListener('click', () => (menu.hidden ? open() : close()));
  btn.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(); } });
  menu.addEventListener('click', e => { const el = e.target.closest('[role=option]'); if (el) pick(el); });
  menu.addEventListener('pointermove', e => { const el = e.target.closest('[role=option]'); if (el) highlight(items().indexOf(el)); });
  menu.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); highlight(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(active - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(items()[active]); }
    else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); close(); }
  });
}
