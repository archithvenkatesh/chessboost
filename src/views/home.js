/**
 * Home is the catalog. A slim header, what you are working on (if anything), then every opening as a
 * big-board card with simple filters, most popular first. Like a shop window: pick one and start.
 */
import * as store from '../core/store.js';
import { ctx, allBuilt, progress, dueLines, startedOpenings, introFen, introMoves, lineStatus, canAccess, startSession } from '../app.js';
import { html, mount, on, $, $$, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { staticBoard } from '../ui/board.js';
import { planSession } from '../core/session.js';
import { openingBadge } from '../ui/badge.js';
import { openBuilder, LEVELS } from './onboard.js';

const FILTERS = [
  ['all', 'All'], ['level', 'For my level'], ['w', 'White'], ['b', 'Black'], ['vs-e4', 'Against 1.e4'], ['vs-d4', 'Against 1.d4'], ['traps', 'Traps'], ['mine', 'My repertoire'],
];
/** The unfiltered catalog is split into shelves, so it stays easy to scan as courses are added. */
const SHELVES = [['w', 'Play as White'], ['vs-e4', 'As Black against 1.e4'], ['vs-d4', 'As Black against 1.d4']];
const SHELF_SIZE = 8;
const match = (b, f, q, starred) => {
  const o = b.opening;
  if (f === 'level') { const L = LEVELS.find(l => l.id === store.get().profile.level); if (L && !L.fits.includes(o.level)) return false; }
  else if (f === 'w' || f === 'b') { if (o.side !== f) return false; }
  else if (f === 'traps') { if (!o.lines.some(l => l.trap)) return false; }
  else if (f === 'mine') { if (!starred.has(o.id)) return false; }
  else if (f !== 'all' && o.group !== f) return false;
  if (!q) return true;
  const hay = [o.name, o.family, o.eco, o.summary, ...o.lines.map(l => l.name)].join(' ').toLowerCase().replaceAll('’', "'");
  return q.split(/\s+/).every(w => hay.includes(w));
};

export function homeView(root) {
  const s = store.get(), v = ctx.openingsView;
  const all = allBuilt().slice().sort((a, b) => a.opening.popularity - b.opening.popularity);
  const started = startedOpenings(), due = dueLines();
  const starred = new Set(s.starred || []);
  if (!FILTERS.some(([k]) => k === v.filter)) v.filter = 'all';

  mount(root, html`<div class="page home">
    <header class="hero2 ${started.length ? 'back' : 'new'}">
      <div>
        <h1 class="h1">${started.length ? 'Pick up where you left off' : 'Learn openings by playing them'}</h1>
        <p class="lede">${started.length ? 'Your openings are below. Learn a new line, or train the ones you know from memory.' : 'Choose an opening and play the moves on a real board. Every move is explained, wrong moves are taken back, and lines come back for review until you know them.'}</p>
        ${started.length ? '' : html`<ol class="steps3"><li><b>1</b>Pick an opening</li><li><b>2</b>Learn it move by move</li><li><b>3</b>Train it from memory</li></ol>`}
      </div>
      <div class="row hero2-cta">
        ${due.length ? html`<button class="btn primary lg" data-act="review">${icon('clock', 16)} Review ${plural(due.length, 'line')}</button>`
          : started.length ? '' : html`<button class="btn primary lg" data-act="try">${icon('play', 16)} Try a free lesson</button>`}
        <button class="btn lg" data-act="build">${icon('layers', 16)} ${s.starred?.length ? 'Edit my repertoire' : 'Build my repertoire'}</button>
        <a class="btn lg cc-btn" href="#games">${chesscomMark()} ${s.profile.chesscom ? 'My Chess.com games' : 'Analyse my Chess.com games'}</a>
      </div>
    </header>

    ${started.length ? html`<section class="strip" aria-label="Continue">${started.slice(0, 3).map(b => {
      const p = progress(b), o = b.opening, nl = o.lines.findIndex(l => lineStatus(o.id, l) === 'new' && canAccess(l));
      return html`<article class="scard">
        <a href="#opening-${o.id}" class="scard-board">${staticBoard(introFen(b), o.side)}</a>
        <div class="scard-body"><a href="#opening-${o.id}" class="scard-name">${o.name}</a>
          <div class="meter tight"><div class="bar"><i style="width:${p.learned / p.total * 100}%"></i></div><span>${p.learned} learned</span></div>
          ${nl >= 0 ? html`<button class="btn sm primary" data-act="learn" data-id="${o.id}" data-li="${nl}">${icon('play', 14)} Next line</button>` : html`<a class="btn sm" href="#opening-${o.id}">Open</a>`}</div>
      </article>`;
    })}</section>` : ''}

    <div class="catbar">
      <div class="chips" role="group" aria-label="Filter openings">${FILTERS.map(([k, l]) => (k === 'mine' && !starred.size) || (k === 'level' && !s.profile.level) ? '' : html`<button class="chip" data-f="${k}" aria-pressed="${v.filter === k}">${l}</button>`)}</div>
      <label class="search sm">${icon('search', 17)}<input id="oq" type="search" placeholder="Search openings" value="${v.q || ''}" aria-label="Search openings"></label>
    </div>
    <div class="ogrid cat" id="cat"></div>
    <div id="libhits"></div>
    <a class="xpromo" href="#library">${icon('compass', 22)}<span><b>Your opening is not here?</b><small>Every named opening is in the Explorer, with the moves rated players choose and Stockfish's view.</small></span><span class="btn">Open the Explorer ${icon('right', 15)}</span></a>
  </div>`);

  const draw = () => {
    const q = (v.q || '').trim().toLowerCase().replaceAll('’', "'");
    const list = all.filter(b => (!b.opening.generated || v.filter === 'mine' || q) && match(b, v.filter, q, starred));
    $$('.catbar [data-f]', root).forEach(x => x.setAttribute('aria-pressed', x.dataset.f === v.filter));
    const cards = l => l.map(b => openingCard(b, starred.has(b.opening.id)));
    const shelved = v.filter === 'all' && !q;
    $('#cat', root).classList.toggle('ogrid', !shelved);
    mount($('#cat', root), shelved ? html`${SHELVES.map(([k, title]) => {
      const l = list.filter(b => match(b, k, '', starred));
      return html`<section class="shelf"><div class="shead"><h2 class="h2">${title}</h2>${l.length > SHELF_SIZE ? html`<button class="btn sm" data-f="${k}" data-jump>Show all ${icon('right', 14)}</button>` : ''}</div>
        <div class="ogrid cat">${cards(l.slice(0, SHELF_SIZE))}</div></section>`;
    })}` : list.length ? html`${cards(list)}` : html`<p class="muted empty">No course matches. <button class="linkbtn" data-act="clear">Show all</button></p>`);
    const hits = q.length >= 3 && ctx.names ? ctx.names.list.filter(e => e.name.toLowerCase().includes(q)).sort((a, b) => a.moves.length - b.moves.length).slice(0, 8) : [];
    mount($('#libhits', root), hits.length ? html`<section class="libhits"><div class="shead"><h2 class="h3">In the Explorer</h2><a class="linkbtn" href="#library">Search every opening</a></div>
      <div class="lh-row">${hits.map(e => html`<a class="lh" href="#lib-${e.slug}"><span class="tag">${e.eco}</span><b>${e.name}</b></a>`)}</div></section>` : '');
  };
  on(root, 'click', '[data-f]', (e, el) => {
    const jump = 'jump' in el.dataset;
    v.filter = el.dataset.f;
    draw();
    if (jump) $('.catbar', root).scrollIntoView({ block: 'center' });
  });
  on(root, 'click', '[data-act="clear"]', () => { v.filter = 'all'; v.q = ''; $('#oq', root).value = ''; draw(); });
  $('#oq', root).addEventListener('input', e => { v.q = e.target.value; draw(); });
  on(root, 'click', '[data-act="learn"]', (e, el) => {
    const b = ctx.catalog.byId.get(el.dataset.id), li = +el.dataset.li;
    startSession({ title: b.opening.name, back: `#opening-${b.opening.id}`, mode: 'learn', lines: [li], course: { id: b.opening.id, line: li, mode: 'learn' }, rounds: planSession({ built: b, lineIdx: [li], mode: 'learn' }) });
  });
  on(root, 'click', '[data-act="build"]', () => openBuilder(0));
  on(root, 'click', '[data-act="try"]', () => {
    const b = ctx.catalog.byId.get('italian');
    startSession({ title: b.opening.name, back: `#opening-${b.opening.id}`, mode: 'learn', lines: [0], course: { id: 'italian', line: 0, mode: 'learn' }, rounds: planSession({ built: b, lineIdx: [0], mode: 'learn' }) });
  });
  on(root, 'click', '[data-act="review"]', () => startSession({ title: 'Review', back: '#train', rounds: due.map(d => ({ built: d.built, lines: [d.index], mode: 'drill' })) }));
  draw();
}

/** A plain pawn mark for the Chess.com button. (Not Chess.com's own logo: see docs/DESIGN.md.) */
export const chesscomMark = () => html`<span class="cc-mark" aria-hidden="true">${icon('pawn', 15)}</span>`;

/** Big-board course card, shared by Home and the Train page. */
export function openingCard(b, starred = false) {
  const o = b.opening, p = progress(b), traps = o.lines.filter(l => l.trap).length;
  return html`<a class="ocard calm" href="#opening-${o.id}">
    <div class="oc-boardw">${staticBoard(introFen(b), o.side)}${starred ? html`<span class="oc-star" title="In your repertoire">${icon('star', 14)}</span>` : ''}</div>
    <div class="oc-body">
      <div class="oc-top">${openingBadge(b)}<h3>${o.name}</h3></div>
      <p class="mono oc-moves">${introMoves(b)}</p>
      <p class="oc-sum">${o.summary}</p>
      <div class="oc-foot">
        ${p.learned ? html`<div class="meter tight"><div class="bar"><i style="width:${p.learned / p.total * 100}%"></i></div></div>` : ''}
        <div class="oc-count"><span class="side-badge ${o.side}">${o.side === 'w' ? 'White' : 'Black'}</span><span class="tag">${o.level}</span>${traps ? html`<span class="tag trapt">${icon('flag', 12)} Traps</span>` : ''}${p.learned ? html`<span>${p.learned} learned</span>` : ''}</div>
      </div>
    </div></a>`;
}
