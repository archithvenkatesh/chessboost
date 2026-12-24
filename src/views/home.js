/**
 * Home. New visitors get a board they can play on at once and four signposts to the parts of the app.
 * Returning players get one "Continue" card and what is due today. Below that sits the catalog:
 * big boards in three shelves, with picture filters. Search lives in the top bar only.
 */
import * as store from '../core/store.js';
import { ctx, allBuilt, progress, dueLines, startedOpenings, introFen, lineStatus, canAccess, startSession } from '../app.js';
import { html, mount, on, $, $$, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { glyph, levelBars } from '../ui/glyphs.js';
import { staticBoard } from '../ui/board.js';
import { pieceSrc } from '../ui/pieces.js';
import { ring, DAILY_GOAL, levelLine } from '../ui/topbar.js';
import { xpOn } from '../core/xp.js';
import { playableDemo } from '../ui/demo.js';
import { planSession } from '../core/session.js';
import { openBuilder, LEVELS, maybeOfferBuilder } from './onboard.js';
import { maybeAskToSignUp } from './auth.js';

const king = side => html`<img class="kg ${side}" src="${pieceSrc(side === 'w' ? 'K' : 'k')}" alt="">`;
const FILTERS = [
  ['all', 'All', () => icon('grid', 16)], ['w', 'White', () => king('w')], ['b', 'Black', () => king('b')],
  ['vs-e4', 'vs 1.e4', () => king('b')], ['vs-d4', 'vs 1.d4', () => king('b')],
  ['traps', 'Traps', () => icon('flag', 16)], ['level', 'My level', () => icon('chart', 16)], ['mine', 'Saved', () => icon('star', 16)],
];
/** The unfiltered catalog is split into shelves, so it stays easy to scan as courses are added. */
const SHELVES = [['w', 'Play as White', 'w'], ['vs-e4', 'Black against 1.e4', 'b'], ['vs-d4', 'Black against 1.d4', 'b']];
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

function learn(b, li) {
  startSession({ title: b.opening.name, back: `#opening-${b.opening.id}`, mode: 'learn', lines: [li], course: { id: b.opening.id, line: li, mode: 'learn' }, rounds: planSession({ built: b, lineIdx: [li], mode: 'learn' }) });
}

const newHero = s => html`<section class="hh">
    <div class="hh-t"><h1>Learn chess openings by playing them</h1><p>Every move explained, right on the board.</p></div>
    <div class="hh-b" id="demo"></div>
    <div class="hh-a">
      <button class="btn primary xl" data-act="try">${icon('play', 18)} Start learning</button>
      <a class="btn xl" href="#games">${chesscomMark()} ${s.profile.chesscom ? 'Check my games' : 'Check my Chess.com games'}</a>
    </div>
  </section>
  <nav class="where" aria-label="What you can do here">
    <button data-act="browse">${glyph('learn', 44)}<b>Learn</b><small>Pick an opening</small></button>
    <a href="#train">${glyph('train', 44)}<b>Train</b><small>Play from memory</small></a>
    <a href="#games">${glyph('games', 44)}<b>My games</b><small>Find your mistakes</small></a>
    <a href="#library">${glyph('explorer', 44)}<b>Explorer</b><small>Look up any opening</small></a>
  </nav>`;

function backHero(started, due, s) {
  const b = started[0], o = b.opening, p = progress(b), li = o.lines.findIndex(l => lineStatus(o.id, l) === 'new' && canAccess(l));
  const today = xpOn(s, store.today()), streak = store.streak();
  return html`<h1 class="sr">Home</h1><section class="now">
    <article class="now-c">
      <a class="now-b" href="#opening-${o.id}">${staticBoard(li >= 0 ? b.lines[li].finalFen : introFen(b), o.side)}</a>
      <div class="now-t"><small>${icon('play', 13)} Continue</small><h2>${o.name}</h2><p>${li >= 0 ? o.lines[li].name : 'Every open line learned'}</p>
        <div class="bar"><i style="width:${p.learned / p.total * 100}%"></i></div>
        ${li >= 0 ? html`<button class="btn primary lg" data-act="learn" data-id="${o.id}" data-li="${li}">${icon('play', 17)} Next line</button>` : html`<a class="btn primary lg" href="#opening-${o.id}">${icon('target', 17)} Train it</a>`}</div>
    </article>
    <article class="now-d">
      <div class="now-ring">${ring(today, DAILY_GOAL)}<span><b>${today}</b><small>of ${DAILY_GOAL} XP</small></span></div>
      <div class="now-s"><span class="${streak ? 'on' : ''}" title="Days in a row">${icon('flame', 22)}<b>${streak}</b></span><span class="${due.length ? 'due' : ''}" title="Lines due for review">${icon('clock', 22)}<b>${due.length}</b></span></div>
      ${levelLine(s)}
      ${due.length ? html`<button class="btn primary lg full" data-act="review">${icon('clock', 17)} Review ${plural(due.length, 'line')}</button>` : html`<a class="btn lg full" href="#train">${icon('target', 17)} Train</a>`}
    </article>
  </section>
  ${started.length > 1 ? html`<section class="strip" aria-label="Your openings">${started.slice(1, 5).map(x => {
    const q = progress(x);
    return html`<a class="scard" href="#opening-${x.opening.id}">${staticBoard(introFen(x), x.opening.side)}<span><b>${x.opening.name}</b><span class="bar"><i style="width:${q.learned / q.total * 100}%"></i></span></span></a>`;
  })}</section>` : ''}`;
}

export function homeView(root) {
  if (ctx.offer) { ctx.offer = false; if (!maybeOfferBuilder()) maybeAskToSignUp(); }
  const s = store.get(), v = ctx.openingsView;
  const all = allBuilt().slice().sort((a, b) => a.opening.popularity - b.opening.popularity);
  const order = id => { const i = (s.recent || []).indexOf(id); return i < 0 ? 99 : i; };
  const started = startedOpenings().sort((a, b) => order(a.opening.id) - order(b.opening.id)), due = dueLines();
  const starred = new Set(s.starred || []);
  if (!FILTERS.some(([k]) => k === v.filter)) v.filter = 'all';
  let stopDemo = null;

  mount(root, html`<div class="page home">
    <div id="top">${started.length ? backHero(started, due, s) : newHero(s)}</div>
    <div class="catbar" id="catbar">
      <div class="fchips" role="group" aria-label="Filter openings">${FILTERS.map(([k, l, ic]) => (k === 'mine' && !starred.size) || (k === 'level' && !s.profile.level) ? '' : html`<button data-f="${k}" aria-pressed="false">${ic()}<span>${l}</span></button>`)}</div>
      <button class="btn sm" data-act="build">${icon('sliders', 15)} ${starred.size ? 'Edit my set' : 'Help me choose'}</button>
    </div>
    <div class="qbar" id="qbar"></div>
    <div class="cat" id="cat"></div>
    <div id="libhits"></div>
    <a class="xpromo2" href="#library">${glyph('explorer', 34)}<b>Look up any other opening</b>${icon('right', 20)}</a>
  </div>`);

  if (!started.length) stopDemo = playableDemo($('#demo', root), ctx.catalog.byId.get('italian'), () => learn(ctx.catalog.byId.get('italian'), 0));

  const draw = () => {
    const q = (v.q || '').trim().toLowerCase().replaceAll('’', "'");
    const list = all.filter(b => (!b.opening.generated || v.filter === 'mine' || q) && match(b, v.filter, q, starred));
    $$('.catbar [data-f]', root).forEach(x => x.setAttribute('aria-pressed', x.dataset.f === v.filter));
    $('#top', root).hidden = !!q; // results sit right under the search box
    mount($('#qbar', root), q ? html`<button class="qchip" data-act="clear" aria-label="Clear search">${icon('search', 15)} ${v.q.trim()} ${icon('x', 15)}</button>` : '');
    const cards = l => l.map(b => openingCard(b, starred.has(b.opening.id)));
    const shelved = v.filter === 'all' && !q;
    $('#cat', root).classList.toggle('ogrid', !shelved);
    mount($('#cat', root), shelved ? html`${SHELVES.map(([k, title, side]) => {
      const l = list.filter(b => match(b, k, '', starred));
      return html`<section class="shelf"><div class="shead"><h2>${king(side)} ${title}</h2>${l.length > SHELF_SIZE ? html`<button class="more" data-f="${k}" data-jump>See all ${icon('right', 16)}</button>` : ''}</div>
        <div class="ogrid cat">${cards(l.slice(0, SHELF_SIZE))}</div></section>`;
    })}` : list.length ? html`${cards(list)}` : html`<div class="nores">${icon('search', 30)}<b>No course found</b><button class="btn sm" data-act="clear">Show all</button></div>`);
    const hits = q.length >= 3 && ctx.names ? ctx.names.list.filter(e => e.name.toLowerCase().includes(q)).sort((a, b) => a.moves.length - b.moves.length).slice(0, 8) : [];
    mount($('#libhits', root), hits.length ? html`<section class="libhits"><div class="shead"><h2>${glyph('explorer', 24)} In the Explorer</h2></div>
      <div class="lh-row">${hits.map(e => html`<a class="lh" href="#lib-${e.slug}"><span class="tag">${e.eco}</span><b>${e.name}</b></a>`)}</div></section>` : '');
  };
  on(root, 'click', '[data-f]', (e, el) => {
    const jump = 'jump' in el.dataset;
    v.filter = el.dataset.f;
    draw();
    if (jump) $('#catbar', root).scrollIntoView({ block: 'start' });
  });
  on(root, 'click', '[data-act]', (e, el) => {
    const a = el.dataset.act;
    if (a === 'clear') { v.filter = 'all'; v.q = ''; const box = $('#tbq'); if (box) box.value = ''; draw(); }
    if (a === 'learn') learn(ctx.catalog.byId.get(el.dataset.id), +el.dataset.li);
    if (a === 'try') learn(ctx.catalog.byId.get('italian'), 0);
    if (a === 'build') openBuilder(0);
    if (a === 'browse') $('#catbar', root).scrollIntoView({ block: 'start', behavior: 'smooth' });
    if (a === 'review') startSession({ title: 'Review', back: '#train', rounds: due.map(d => ({ built: d.built, lines: [d.index], mode: 'drill' })) });
  });
  addEventListener('cb:filter', draw); // typing in the top bar while Home is open
  draw();
  return () => { removeEventListener('cb:filter', draw); stopDemo?.(); };
}

/** A plain pawn mark for the Chess.com button. (Not Chess.com's own logo: see docs/DESIGN.md.) */
export const chesscomMark = () => html`<span class="cc-mark" aria-hidden="true">${icon('pawn', 15)}</span>`;

/** Course card: the board, the name, and small pictures for level, traps and progress. */
export function openingCard(b, starred = false) {
  const o = b.opening, p = progress(b), traps = o.lines.some(l => l.trap);
  return html`<a class="ocard calm" href="#opening-${o.id}" title="${o.summary}">
    <div class="oc-boardw">${staticBoard(introFen(b), o.side)}${starred ? html`<span class="oc-star" title="Saved">${icon('star', 14)}</span>` : ''}</div>
    <div class="oc-row"><h3>${o.name}</h3>${traps ? html`<span class="oc-trap" role="img" aria-label="Has traps" title="Has traps">${icon('flag', 15)}</span>` : ''}${levelBars(o.level)}</div>
    ${p.learned ? html`<div class="bar oc-bar"><i style="width:${p.learned / p.total * 100}%"></i></div>` : ''}</a>`;
}
