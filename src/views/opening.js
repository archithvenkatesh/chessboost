/** One opening: ideas, the line list grouped by chapter, and the session builder (learn, drill, spar). */
import * as store from '../core/store.js';
import { ctx, progress, lineStatus, canAccess, introMoves, introFen, paywall, startSession } from '../app.js';
import { planSession } from '../core/session.js';
import { numbered } from '../core/repertoire.js';
import { html, mount, on, $, $$, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { createBoard } from '../ui/board.js';

const MODES = {
  learn: { label: 'Learn', desc: 'New lines with arrows and an explanation for every move.' },
  drill: { label: 'Drill', desc: 'Play the lines from memory, in random order. No arrows.' },
  spar: { label: 'Spar', desc: 'Your opponent mixes the chosen lines. You never know which one is coming.' },
};
const STATUS = { new: 'New', learning: 'Learning', strong: 'Strong', due: 'Due' };

export function openingView(root, id) {
  const b = ctx.catalog.byId.get(id);
  if (!b) { location.hash = '#openings'; return; }
  const o = b.opening, p = progress(b);
  store.touchRecent(id);
  const state = { mode: p.learned ? 'drill' : 'learn', count: Math.min(3, o.lines.filter(canAccess).length), picked: new Set() };
  const chapters = [...new Set(o.lines.map(l => l.chapter))];

  mount(root, html`<div class="page">
    <a class="back" href="#openings">${icon('left', 16)} Openings</a>
    <header class="ohead">
      <div class="oh-text">
        <div class="tags"><span class="side-badge ${o.side}">You play ${o.side === 'w' ? 'White' : 'Black'}</span><span class="tag">${o.eco}</span><span class="tag lvl">${o.level}</span>${o.styles.map(s => html`<span class="tag">${s}</span>`)}</div>
        <h1 class="h1">${o.name}</h1>
        <p class="mono oh-moves">${introMoves(b)}</p>
        <p class="lede">${o.summary}</p>
        <div class="oh-stats"><div><b>${p.total}</b><span>lines</span></div><div><b>${b.nodes.size}</b><span>positions</span></div><div><b>${p.learned}</b><span>learned</span></div><div><b>${p.strong}</b><span>strong</span></div></div>
      </div>
    </header>

    <div class="olayout">
      <div class="ocol">
        <section class="card plan"><h2 class="h3">The plan</h2><p>${o.plan}</p><ul class="ideas">${o.ideas.map(i => html`<li>${i}</li>`)}</ul></section>
        <section class="lines" aria-label="Lines">
          ${chapters.map(ch => html`<div class="chapter"><h2 class="h3">${ch}</h2>${o.lines.map((l, i) => l.chapter !== ch ? '' : lineRow(b, l, i))}</div>`)}
        </section>
      </div>
      <aside class="trainbox">
        <div class="tb-board"><div id="preview"></div><p class="mono small muted" id="pvmoves">${introMoves(b)}</p></div>
        <div class="card tb-card">
          <h2 class="h3">Start a session</h2>
          <div class="seg full" role="group" aria-label="Mode">${Object.entries(MODES).map(([k, m]) => html`<button type="button" data-mode="${k}">${m.label}</button>`)}</div>
          <p class="muted small" id="mdesc"></p>
          <div class="stepper" id="stepper"><span>Lines</span><div><button type="button" data-step="-1" aria-label="Fewer lines">−</button><output id="cnt"></output><button type="button" data-step="1" aria-label="More lines">+</button></div></div>
          <p class="small" id="which"></p>
          <button class="btn primary full" data-act="go">${icon('play', 16)} <span id="golabel">Start</span></button>
        </div>
      </aside>
    </div>
  </div>`);

  const board = createBoard($('#preview', root), { orient: o.side, fen: introFen(b) });
  const access = o.lines.map((l, i) => i).filter(i => canAccess(o.lines[i]));

  function chooseLines() {
    if (state.picked.size) return [...state.picked];
    const st = i => lineStatus(o.id, o.lines[i]);
    let pool;
    if (state.mode === 'learn') pool = access.filter(i => st(i) === 'new').concat(access.filter(i => st(i) !== 'new'));
    else if (state.mode === 'drill') pool = access.filter(i => st(i) === 'due').concat(access.filter(i => st(i) === 'learning'), access.filter(i => st(i) === 'strong'), access.filter(i => st(i) === 'new'));
    else pool = access.filter(i => st(i) !== 'new').concat(access.filter(i => st(i) === 'new'));
    return pool.slice(0, state.count);
  }
  function draw() {
    $$('[data-mode]', root).forEach(x => x.setAttribute('aria-pressed', x.dataset.mode === state.mode));
    $('#mdesc', root).textContent = MODES[state.mode].desc;
    $('#cnt', root).textContent = state.picked.size || state.count;
    $('#stepper', root).classList.toggle('off', !!state.picked.size);
    const ls = chooseLines();
    $('#which', root).innerHTML = String(state.picked.size
      ? html`Using your ${plural(ls.length, 'selected line')}. <button class="linkbtn" data-act="unpick">Clear</button>`
      : html`<span class="muted">${state.mode === 'learn' ? 'Next new lines' : state.mode === 'drill' ? 'Due and weakest lines first' : 'Lines you have learned'}:</span> ${ls.map(i => o.lines[i].name).join(', ')}`);
    $('#golabel', root).textContent = `${MODES[state.mode].label} ${plural(ls.length, 'line')}`;
    $$('[data-pick]', root).forEach(x => { x.checked = state.picked.has(+x.dataset.pick); });
  }
  on(root, 'click', '[data-mode]', (e, el) => { state.mode = el.dataset.mode; draw(); });
  on(root, 'click', '[data-step]', (e, el) => { state.count = Math.max(1, Math.min(access.length, state.count + +el.dataset.step)); draw(); });
  on(root, 'click', '[data-act="unpick"]', () => { state.picked.clear(); draw(); });
  on(root, 'change', '[data-pick]', (e, el) => { const i = +el.dataset.pick; el.checked ? state.picked.add(i) : state.picked.delete(i); draw(); });
  on(root, 'click', '[data-lock]', (e, el) => paywall(`"${o.lines[+el.dataset.lock].name}" is part of Pro. Every course keeps its main lines free.`));
  on(root, 'click', '[data-act="go"]', () => run(chooseLines(), state.mode));
  on(root, 'click', '[data-quick]', (e, el) => run([+el.dataset.li], el.dataset.quick));
  const preview = i => { const l = b.lines[i]; board.set(l.finalFen, l.plies.at(-1).uci); $('#pvmoves', root).textContent = numbered(l.plies.map(x => x.san)); };
  on(root, 'mouseover', '.lrow', (e, el) => preview(+el.dataset.li));
  on(root, 'focusin', '.lrow', (e, el) => preview(+el.dataset.li));

  function run(lines, mode) {
    if (!lines.length) return;
    const rounds = planSession({ built: b, lineIdx: lines, mode, rounds: mode === 'spar' ? Math.max(lines.length, 3) : undefined });
    startSession({ title: o.name, back: `#opening-${o.id}`, mode, rounds, lines });
  }
  draw();
}

function lineRow(b, l, i) {
  const o = b.opening, ok = canAccess(l), st = lineStatus(o.id, l), n = Math.ceil(b.lines[i].plies.length / 2);
  return html`<div class="lrow ${ok ? '' : 'locked'}" data-li="${i}" tabindex="-1">
    <label class="pick">${ok ? html`<input type="checkbox" data-pick="${i}" aria-label="Select ${l.name}">` : icon('lock', 16)}</label>
    <div class="lr-main"><h3>${l.name}${l.free ? html`<span class="free">Free</span>` : ''}</h3><p class="muted">${l.idea}</p></div>
    <span class="lr-len muted small">${n} moves</span>
    <span class="status ${st}">${STATUS[st]}</span>
    <div class="lr-acts">${ok ? html`<button class="btn sm" data-quick="learn" data-li="${i}">Learn</button><button class="btn sm" data-quick="drill" data-li="${i}">Drill</button>` : html`<button class="btn sm pro" data-lock="${i}">${icon('lock', 14)} Unlock</button>`}</div>
  </div>`;
}
