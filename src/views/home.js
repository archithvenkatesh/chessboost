/**
 * Home. New visitors pick a popular opening and play it on the board at once.
 * Returning players get one "Continue" card and what is due today. Below that sits the catalog:
 * big boards in three shelves, with picture filters, then the league and the opening of the week. Search lives in the top bar only.
 */
import * as store from '../core/store.js';
import { bothMarks } from '../ui/logo.js';
import { ctx, allBuilt, progress, dueLines, startedOpenings, introFen, lineStatus, canAccess, startSession } from '../app.js';
import { html, mount, on, $, $$, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { glyph, levelBars } from '../ui/glyphs.js';
import { staticBoard } from '../ui/board.js';
import { pieceSrc } from '../ui/pieces.js';
import { ring, DAILY_GOAL, levelLine } from '../ui/topbar.js';
import { xpOn } from '../core/xp.js';
import { thisWeek } from '../ui/league.js';
import { playableDemo } from '../ui/demo.js';
import { planSession } from '../core/session.js';
import { openBuilder, LEVELS, maybeOfferBuilder } from './onboard.js';
import { maybeAskToSignUp } from './auth.js';

const king = side => html`<img class="kg ${side}" src="${pieceSrc(side === 'w' ? 'K' : 'k')}" alt="">`;
const FILTERS = [
  ['all', 'All openings', null], ['w', 'White', () => king('w')], ['b', 'Black', () => king('b')],
  ['vs-e4', 'Against 1.e4', null], ['vs-d4', 'Against 1.d4', null],
  ['traps', 'Traps', null], ['level', 'My level', null], ['mine', 'Saved', null],
];
/** The unfiltered catalog is split into shelves, so it stays easy to scan as courses are added. */
const SHELVES = [['w', 'Play as White', 'w'], ['vs-e4', 'Black against 1.e4', 'b'], ['vs-d4', 'Black against 1.d4', 'b']];
const SHELF_SIZE = 4;
const match = (b, f, starred) => {
  const o = b.opening;
  if (f === 'level') { const L = LEVELS.find(l => l.id === store.get().profile.level); if (L && !L.fits.includes(o.level)) return false; }
  else if (f === 'w' || f === 'b') { if (o.side !== f) return false; }
  else if (f === 'traps') { if (!o.lines.some(l => l.trap)) return false; }
  else if (f === 'mine') { if (!starred.has(o.id)) return false; }
  else if (f !== 'all' && o.group !== f) return false;
  return true;
};

function learn(b, li) {
  startSession({ title: b.opening.name, back: `#opening-${b.opening.id}`, mode: 'learn', lines: [li], course: { id: b.opening.id, line: li, mode: 'learn' }, rounds: planSession({ built: b, lineIdx: [li], mode: 'learn' }) });
}

/** Popular openings to try on the board at the top, three for each side. */
const PICKS = ['italian', 'london', 'qgambit', 'caro', 'french', 'najdorf'];
const newHero = () => html`<section class="hh">
    <div class="hh-t"><h1>Learn chess openings by playing them</h1><p>Pick one and play it on the board.</p></div>
    <div class="hh-p" role="group" aria-label="Openings to try">${PICKS.map(id => ctx.catalog.byId.get(id)).filter(Boolean).map((b, i) => html`<button data-pick="${b.opening.id}" aria-pressed="${!i}">${staticBoard(introFen(b), b.opening.side)}<span><b>${b.opening.name}</b><small>${b.opening.side === 'w' ? 'White' : 'Black'}</small></span></button>`)}</div>
    <div class="hh-b" id="demo"></div>
    <div class="hh-a">
      <button class="btn primary xl" data-act="try">${icon('play', 18)} Start learning</button>
      <a class="btn xl" href="#games">${bothMarks()} Check my games</a>
    </div>
  </section>`;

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
      <div class="now-s"><span class="st ${streak ? 'on' : ''}" title="Days in a row">${icon('flame', 22)}<b>${streak}</b></span><span class="${due.length ? 'due' : ''}" title="Lines due for review">${icon('clock', 22)}<b>${due.length}</b></span></div>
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
    <div id="top">${started.length ? backHero(started, due, s) : newHero()}</div>
    <div class="catbar" id="catbar">
      <div class="ftabs" role="group" aria-label="Filter openings">${FILTERS.map(([k, l, ic]) => (k === 'mine' && !starred.size) || (k === 'level' && !s.profile.level) ? '' : html`<button data-f="${k}" aria-pressed="false">${ic ? ic() : ''}<span>${l}</span></button>`)}</div>
      <button class="btn sm" data-act="build">${icon('sliders', 15)} ${starred.size ? 'Edit my set' : 'Help me choose'}</button>
    </div>
    <div class="cat" id="cat"></div>
    <a class="xpromo2" href="#library">${glyph('explorer', 34)}<b>Look up any other opening</b>${icon('right', 20)}</a>
    <section id="thisweek" aria-label="This week"></section>
  </div>`);

  let pick = null;
  const show = id => { pick = ctx.catalog.byId.get(id); stopDemo?.(); stopDemo = playableDemo($('#demo', root), pick, () => learn(pick, 0)); $$('[data-pick]', root).forEach(x => x.setAttribute('aria-pressed', x.dataset.pick === id)); };
  if (!started.length) show(PICKS[0]);
  on(root, 'click', '[data-pick]', (e, el) => { show(el.dataset.pick); el.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); });

  thisWeek($('#thisweek', root));

  const draw = () => {
    const list = all.filter(b => (!b.opening.generated || v.filter === 'mine') && match(b, v.filter, starred));
    $$('.catbar [data-f]', root).forEach(x => x.setAttribute('aria-pressed', x.dataset.f === v.filter));
    const cards = l => l.map(b => openingCard(b, starred.has(b.opening.id)));
    const shelved = v.filter === 'all';
    $('#cat', root).classList.toggle('ogrid', !shelved);
    mount($('#cat', root), shelved ? html`${SHELVES.map(([k, title, side]) => {
      const l = list.filter(b => match(b, k, starred));
      return html`<section class="shelf"><div class="shead"><h2>${king(side)} ${title}</h2>${l.length > SHELF_SIZE ? html`<button class="more" data-f="${k}" data-jump>See all ${icon('right', 16)}</button>` : ''}</div>
        <div class="ogrid cat">${cards(l.slice(0, SHELF_SIZE))}</div></section>`;
    })}` : list.length ? html`${cards(list)}` : html`<div class="nores">${icon('search', 30)}<b>No course found</b><button class="btn sm" data-act="clear">Show all</button></div>`);
  };
  on(root, 'click', '[data-f]', (e, el) => {
    const jump = 'jump' in el.dataset;
    v.filter = el.dataset.f;
    draw();
    if (jump) $('#catbar', root).scrollIntoView({ block: 'start' });
  });
  on(root, 'click', '[data-act]', (e, el) => {
    const a = el.dataset.act;
    if (a === 'clear') { v.filter = 'all'; draw(); }
    if (a === 'learn') learn(ctx.catalog.byId.get(el.dataset.id), +el.dataset.li);
    if (a === 'try') learn(pick, 0);
    if (a === 'build') openBuilder(0);
    if (a === 'review') startSession({ title: 'Review', back: '#train', rounds: due.map(d => ({ built: d.built, lines: [d.index], mode: 'drill' })) });
  });
  draw();
  return () => stopDemo?.();
}

/** Course card: the board, the name, and small pictures for level, traps and progress. */
export function openingCard(b, starred = false) {
  const o = b.opening, p = progress(b), traps = o.lines.some(l => l.trap);
  return html`<a class="ocard calm" href="#opening-${o.id}" title="${o.summary}">
    <div class="oc-boardw">${staticBoard(introFen(b), o.side)}${starred ? html`<span class="oc-star" title="Saved">${icon('star', 14)}</span>` : ''}</div>
    <div class="oc-row"><h3>${o.name}</h3>${traps ? html`<span class="oc-trap" role="img" aria-label="Has traps" title="Has traps">${icon('flag', 15)}</span>` : ''}${levelBars(o.level)}</div>
    ${p.learned ? html`<div class="bar oc-bar"><i style="width:${p.learned / p.total * 100}%"></i></div>` : ''}</a>`;
}
