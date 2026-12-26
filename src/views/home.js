/**
 * Home. New visitors get a board they can play on at once, the coach for whoever plays already, and signposts to the parts
 * of the app. Returning players get the coach: today's work once he has read their games, and a box to start him before
 * that, next to a "Carry on" card. Then this week's league, and the catalog: big boards in three shelves, with picture
 * filters. Search lives in the top bar only.
 */
import * as store from '../core/store.js';
import { ctx, allBuilt, progress, dueLines, startedOpenings, introFen, lineStatus, canAccess, startSession, go } from '../app.js';
import { html, mount, on, $, $$, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { glyph, levelBars } from '../ui/glyphs.js';
import { staticBoard } from '../ui/board.js';
import { pieceSrc } from '../ui/pieces.js';
import { thisWeek } from '../ui/league.js';
import { playableDemo } from '../ui/demo.js';
import { AREA, TIME, areaPic, says, startBox, bindStartBox, trend } from '../ui/coach.js';
import { busy, meet, onReading, progress as readSoFar, report } from '../ui/reading.js';
import { today, startTask } from '../ui/today.js';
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
const SHELF_SIZE = 8;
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

/** New visitors: what this is, a board to play on at once, and the coach. */
const newTop = () => html`<div class="hhw"><section class="hh">
    <div class="hh-t"><h1>Learn chess openings by playing them</h1><p>Every move explained, right on the board.</p></div>
    <div class="hh-b" id="demo"></div>
    <div class="hh-a"><button class="btn primary xl" data-act="try">${icon('play', 18)} Start learning</button></div>
    <div class="hh-c">${says(html`<h2>I am Dart, your coach. Show me your games and I will find what costs you most.</h2>`, { size: 128 })}${startBox()}</div>
  </section></div>
  <nav class="where" aria-label="What you can do here">
    <button data-act="browse">${glyph('learn', 44)}<b>Learn</b><small>Pick an opening</small></button>
    <a href="#games">${glyph('games', 44)}<b>My games</b><small>Find your mistakes</small></a>
    <a href="#train">${glyph('train', 44)}<b>Train</b><small>Play from memory</small></a>
    <a href="#leaderboard">${glyph('leaderboard', 44)}<b>Leaderboard</b><small>Climb the leagues</small></a>
    <a href="#library">${glyph('explorer', 44)}<b>Explorer</b><small>Look up any opening</small></a>
  </nav>`;

/** Someone who has started a course, before the coach has seen any games. What he says is the headline. */
const askTop = side => html`<section class="ctop">
    <div class="ctop-m">${says(html`<h1>Show me your games. I will find what costs you the most.</h1>`, { size: 190, cls: 'big' })}
      <p class="ctop-p">Dart checks every move of your last games with Stockfish and gives you a short plan for each day.</p>
      ${startBox()}</div>
    <aside class="ctop-s">${side}</aside>
  </section>`;
/** He is still reading: the player left the coach's page before he was done. */
const readTop = side => html`<section class="ctop"><div class="ctop-m">${says(html`<h1>I am still reading your games. It will not take long.</h1>`, { size: 128, mood: 'look' })}
      <div class="bar big" role="progressbar" aria-label="Games read"><i id="readbar" style="width:${readSoFar() * 100}%"></i></div><a class="btn primary xl" href="#coach-read">Watch him read</a></div>
    <aside class="ctop-s">${side}</aside></section>`;
const tryCard = () => html`<h2>Or start with an opening</h2><div id="demo"></div><button class="btn lg full" data-act="try">${icon('play', 17)} Start learning</button>`;

/** A small card for whoever has started a course: the next line, and what is due. */
function carryOn(started, due) {
  const b = started[0], o = b.opening, p = progress(b), li = o.lines.findIndex(l => lineStatus(o.id, l) === 'new' && canAccess(l));
  return html`<h2>Carry on</h2>
    <a class="carry" href="#opening-${o.id}">${staticBoard(li >= 0 ? b.lines[li].finalFen : introFen(b), o.side)}<span><b>${o.name}</b><small>${li >= 0 ? o.lines[li].name : 'Every open line learned'}</small><span class="bar"><i style="width:${p.learned / p.total * 100}%"></i></span></span></a>
    ${li >= 0 ? html`<button class="btn lg full" data-act="learn" data-id="${o.id}" data-li="${li}">${icon('play', 17)} Next line</button>` : ''}
    ${due.length ? html`<button class="btn lg full" data-act="review">${icon('clock', 17)} Review ${plural(due.length, 'line')}</button>` : li < 0 ? html`<a class="btn lg full" href="#train">${icon('target', 17)} Train</a>` : ''}`;
}

/** Today's work, set by the coach. */
function planTop(r, t) {
  const left = t.tasks.filter(x => !x.ok).length, all = t.tasks.length, top = AREA[r.areas[0].k], days = Math.floor((Date.now() - r.at) / 864e5);
  const say = days >= 7 && r.site !== 'pgn' ? `I last read your games ${days} days ago. Show me the new ones.` : !all ? 'You have done everything I had for you. Play some games, then let me read them.' : !left ? 'That is today done. Come back tomorrow.' : left < all ? `Good. ${left === 1 ? 'One thing' : `${left} things`} left today.` : `Your points go to ${top.short}. We work on that first.`;
  const T = {
    review: x => ['train', `Review ${plural(x.n, 'line')}`, 'From memory, before they fade'],
    fix: x => ['blunder', `Fix ${plural(x.n, 'position')}`, 'From your own games'],
    learn: x => ['learn', x.n === 1 ? 'Learn a new line' : `Learn ${x.n} new lines`, t.learn ? `${t.learn.built.opening.name}, ${t.learn.line.name}` : ''],
    win: () => ['trophy', 'Win a won position', t.win?.vs ? `The one that slipped against ${t.win.vs}` : 'From your own games'],
  };
  return html`<section class="ctop ctoday"><div class="ctop-m">${says(html`<h1>${say}</h1>`, { size: 128, mood: left ? 'hi' : 'glad' })}
      <ul class="td">${t.tasks.map(x => { const [pic, name, sub] = T[x.k](x); return html`<li><button class="opt opt-task ${x.ok ? 'ok' : ''}" data-task="${x.k}">${glyph(pic, 42)}<span><b>${name}</b><small>${sub}</small></span><i class="tick">${x.ok ? icon('check2', 16) : x.n > 1 ? `${x.done}/${x.n}` : ''}</i></button></li>`; })}</ul>
      ${t.next ? html`<button class="btn primary xl" data-task="${t.next.k}">${icon('play', 18)} ${left < all ? 'Carry on' : 'Start today'}</button>` : html`<a class="btn xl" href="#coach">See your report</a>`}</div>
    <aside class="ctop-s"><h2>${r.goal ? 'Your goal' : 'Your games'}</h2>
      ${r.rating ? html`<div class="goalr"><span><b>${r.rating}</b><small>${(TIME[r.tc] || ['', 'Now'])[1]} now</small></span>${r.goal ? html`${icon('right', 20)}<span class="g"><b>${r.goal}</b><small>Goal</small></span>` : ''}</div>` : ''}
      ${trend(r.ratings || [], r.goal)}
      <a class="ctop-l" href="#coach">${areaPic(r.areas[0].k, 34)}<span><b>${top.name}</b><small>Costs you the most</small></span>${icon('right', 18)}</a>
      <a class="btn lg full ${days >= 7 ? 'primary' : ''}" href="#coach-again">${r.site === 'sample' || r.site === 'pgn' ? 'Use my games' : 'Read my new games'}</a></aside>
  </section>`;
}
/** The other courses in progress. */
const strip = list => list.length ? html`<section class="strip" aria-label="Your openings">${list.slice(0, 4).map(x => {
    const q = progress(x);
    return html`<a class="scard" href="#opening-${x.opening.id}">${staticBoard(introFen(x), x.opening.side)}<span><b>${x.opening.name}</b><span class="bar"><i style="width:${q.learned / q.total * 100}%"></i></span></span></a>`;
  })}</section>` : '';

export function homeView(root) {
  if (ctx.offer) { ctx.offer = false; if (report() || !maybeOfferBuilder()) maybeAskToSignUp(); } // the coach knows the level and the openings already
  const s = store.get(), v = ctx.openingsView;
  const all = allBuilt().slice().sort((a, b) => a.opening.popularity - b.opening.popularity);
  const order = id => { const i = (s.recent || []).indexOf(id); return i < 0 ? 99 : i; };
  const started = startedOpenings().sort((a, b) => order(a.opening.id) - order(b.opening.id)), due = dueLines();
  const starred = new Set(s.starred || []);
  if (!FILTERS.some(([k]) => k === v.filter)) v.filter = 'all';
  const reading = busy(), r = reading ? null : report(), t = r ? today(r) : null;
  let stopDemo = null, stopReading = null;

  mount(root, html`<div class="page home">
    ${r ? planTop(r, t) : reading ? readTop(started.length ? carryOn(started, due) : tryCard()) : started.length ? askTop(carryOn(started, due)) : newTop()}
    ${strip(r ? started : started.slice(1))}
    <section id="thisweek" aria-label="This week"></section>
    <div class="catbar" id="catbar">
      <div class="ftabs" role="group" aria-label="Filter openings">${FILTERS.map(([k, l, ic]) => (k === 'mine' && !starred.size) || (k === 'level' && !s.profile.level) ? '' : html`<button data-f="${k}" aria-pressed="false">${ic ? ic() : ''}<span>${l}</span></button>`)}</div>
      <button class="btn sm" data-act="build">${icon('sliders', 15)} ${starred.size ? 'Edit my set' : 'Help me choose'}</button>
    </div>
    <div class="cat" id="cat"></div>
    <a class="xpromo2" href="#library">${glyph('explorer', 34)}<b>Look up any other opening</b>${icon('right', 20)}</a>
  </div>`);

  if (reading) stopReading = onReading(R => { if (busy()) $('#readbar', root).style.width = `${readSoFar(R) * 100}%`; else if (root.isConnected) go('#home'); });
  else if (!r) bindStartBox(root, async o => { await meet(o); go('#coach-you'); });
  if (!r && !started.length) stopDemo = playableDemo($('#demo', root), ctx.catalog.byId.get('italian'), () => learn(ctx.catalog.byId.get('italian'), 0));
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
    if (a === 'try') learn(ctx.catalog.byId.get('italian'), 0);
    if (a === 'build') openBuilder(0);
    if (a === 'browse') $('#catbar', root).scrollIntoView({ block: 'start', behavior: 'smooth' });
    if (a === 'review') startSession({ title: 'Review', back: '#train', rounds: due.map(d => ({ built: d.built, lines: [d.index], mode: 'drill' })) });
  });
  on(root, 'click', '[data-task]', (e, el) => startTask(el.dataset.task, t));
  draw();
  return () => { stopDemo?.(); stopReading?.(); };
}

/** Course card: the board, the name, and small pictures for level, traps and progress. */
export function openingCard(b, starred = false) {
  const o = b.opening, p = progress(b), traps = o.lines.some(l => l.trap);
  return html`<a class="ocard calm" href="#opening-${o.id}" title="${o.summary}">
    <div class="oc-boardw">${staticBoard(introFen(b), o.side)}${starred ? html`<span class="oc-star" title="Saved">${icon('star', 14)}</span>` : ''}</div>
    <div class="oc-row"><h3>${o.name}</h3>${traps ? html`<span class="oc-trap" role="img" aria-label="Has traps" title="Has traps">${icon('flag', 15)}</span>` : ''}${levelBars(o.level)}</div>
    ${p.learned ? html`<div class="bar oc-bar"><i style="width:${p.learned / p.total * 100}%"></i></div>` : ''}</a>`;
}
