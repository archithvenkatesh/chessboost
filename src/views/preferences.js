/** Preferences: board look, animation speed, progress export and reset. */
import * as store from '../core/store.js';
import { html, mount, on, $ } from '../ui/dom.js';
import { staticBoard } from '../ui/board.js';
import { START } from '../core/engine.js';

const BOARDS = [['steel', 'Steel'], ['slate', 'Slate'], ['green', 'Green'], ['walnut', 'Walnut']];
const SPEEDS = [['fast', 'Fast'], ['normal', 'Normal'], ['slow', 'Slow']];

export function preferencesView(root) {
  const s = store.get().settings;
  mount(root, html`<div class="page narrow">
    <header class="phead"><div><h1 class="h1">Preferences</h1><p class="lede">Saved in this browser.</p></div></header>
    <section class="card prefs">
      <h2 class="h3">Theme</h2>
      <div class="seg" role="group" aria-label="Theme">${[['dark', 'Dark'], ['light', 'Light']].map(([k, l]) => html`<button data-theme-set="${k}" aria-pressed="${(s.theme || 'dark') === k}">${l}</button>`)}</div>
      <h2 class="h3">Board</h2>
      <div class="swatches">${BOARDS.map(([k, l]) => html`<button class="swatch" data-board="${k}" aria-pressed="${s.board === k}"><span>${l}</span></button>`)}</div>
      <label class="toggle"><span>Show coordinates</span><input type="checkbox" class="switch" id="coords" role="switch" ${s.coords ? 'checked' : ''}></label>
      <h2 class="h3">Opponent speed</h2>
      <div class="seg" role="group" aria-label="Opponent speed">${SPEEDS.map(([k, l]) => html`<button data-speed="${k}" aria-pressed="${s.speed === k}">${l}</button>`)}</div>
    </section>
    <section class="card prefs">
      <h2 class="h3">Progress</h2>
      <p class="muted small">Copy your progress to move it to another browser, or paste a copy to restore it.</p>
      <textarea id="pjson" spellcheck="false" aria-label="Progress data"></textarea>
      <div class="row"><button class="btn sm" data-act="copy">Copy progress</button><button class="btn sm" data-act="restore">Restore from text</button><button class="btn sm danger" data-act="reset">Reset all progress</button></div>
      <p class="small" id="pmsg" aria-live="polite"></p>
    </section>
  </div>`);
  root.querySelectorAll('.swatch').forEach(b => b.insertAdjacentHTML('afterbegin', String(staticBoard(START, 'w', 'thumb sw')).replace(/data-board="[^"]*"/, `data-board="${b.dataset.board}"`)));
  const msg = t => { $('#pmsg', root).textContent = t; };
  let confirmReset = false;
  on(root, 'click', '[data-board]', (e, el) => { store.update(x => { x.settings.board = el.dataset.board; }); preferencesView(root); });
  on(root, 'click', '[data-theme-set]', (e, el) => { store.update(x => { x.settings.theme = el.dataset.themeSet; }); document.documentElement.dataset.theme = el.dataset.themeSet; preferencesView(root); });
  on(root, 'click', '[data-speed]', (e, el) => { store.update(x => { x.settings.speed = el.dataset.speed; }); preferencesView(root); });
  $('#coords', root).addEventListener('change', e => store.update(x => { x.settings.coords = e.target.checked; }));
  on(root, 'click', '[data-act]', async (e, el) => {
    const a = el.dataset.act, box = $('#pjson', root);
    if (a === 'copy') { box.value = JSON.stringify(store.get()); try { await navigator.clipboard.writeText(box.value); msg('Copied.'); } catch { box.select(); msg('Select the text above and copy it.'); } }
    if (a === 'restore') { try { const v = JSON.parse(box.value); if (!v || typeof v.srs !== 'object') throw 0; store.update(x => Object.assign(x, v)); msg('Progress restored.'); } catch { msg('That text is not valid progress data.'); } }
    if (a === 'reset') { if (!confirmReset) { confirmReset = true; el.textContent = 'Click again to erase everything'; return; } store.reset(); msg('All progress was reset.'); preferencesView(root); }
  });
}
