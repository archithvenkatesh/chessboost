/** Home: what to do today. Kept short on purpose: one next step per card. */
import * as store from '../core/store.js';
import { ctx, progress, dueLines, startedOpenings, introFen, introMoves, lineStatus, canAccess, startSession, go } from '../app.js';
import { html, mount, on, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { staticBoard } from '../ui/board.js';
import { planSession } from '../core/session.js';

const STARTS = [
  { group: 'e4', side: 'w', title: 'I open with 1.e4', sub: 'Italian, Spanish, Scotch, Vienna and more' },
  { group: 'd4', side: 'w', title: 'I open with 1.d4', sub: 'London System and Queen\u2019s Gambit' },
  { group: 'vs-e4', side: 'b', title: 'Black against 1.e4', sub: 'Caro-Kann, Sicilian, French, 1...e5' },
  { group: 'vs-d4', side: 'b', title: 'Black against 1.d4', sub: 'King\u2019s Indian, Nimzo, QGD, Slav' },
];

export function homeView(root) {
  const s = store.get(), due = dueLines(), started = startedOpenings();
  const recent = s.recent.map(id => ctx.catalog.byId.get(id)).filter(Boolean)[0] || started[0];
  const streak = store.streak();
  const hour = new Date().getHours(), greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const nextLine = b => b.opening.lines.findIndex(l => lineStatus(b.opening.id, l) === 'new' && canAccess(l));
  const popular = ctx.catalog.built.slice().sort((a, b) => a.opening.popularity - b.opening.popularity).slice(0, 6);

  mount(root, html`<div class="page">
    <header class="phead">
      <div><h1 class="h1">${greet}</h1><p class="lede">${started.length ? 'Here is what to train today.' : 'Pick what you play and learn your first line in two minutes.'}</p></div>
      <div class="stats-inline">
        <span class="stat">${icon('flame', 18)}<b>${streak}</b> day streak</span>
        <span class="stat">${icon('clock', 18)}<b>${due.length}</b> due</span>
      </div>
    </header>

    ${started.length ? html`<section class="cards3">
      ${recent ? (() => { const p = progress(recent), nl = nextLine(recent); return html`<article class="card hero-card">
        <div class="hc-board">${staticBoard(introFen(recent), recent.opening.side, 'thumb lg')}</div>
        <div class="hc-body"><span class="eyebrow">Continue</span><h2>${recent.opening.name}</h2><p class="mono muted">${introMoves(recent)}</p>
          <div class="meter"><div class="bar"><i style="width:${p.learned / p.total * 100}%"></i></div><span>${p.learned}/${p.total} lines</span></div>
          <div class="row">${nl >= 0 ? html`<button class="btn primary" data-act="learn" data-id="${recent.opening.id}" data-li="${nl}">${icon('play', 16)} Learn next line</button>` : ''}<a class="btn" href="#opening-${recent.opening.id}">Open course</a></div></div></article>`; })() : ''}
      <article class="card"><span class="eyebrow">Review</span><h2>${due.length ? plural(due.length, 'line') + ' due' : 'All caught up'}</h2>
        <p class="muted">${due.length ? 'Play them from memory. Clean runs push the next review further out.' : 'Nothing to review right now. New lines come back tomorrow.'}</p>
        ${due.length ? html`<button class="btn primary" data-act="review">Start review</button>` : html`<a class="btn" href="#train">Spar instead</a>`}</article>
      <article class="card"><span class="eyebrow">Your games</span><h2>${ctx.analysis ? plural(ctx.analysis.deviations.filter(d => d.games.length > 1).length, 'repeated mistake') : 'Find your opening mistakes'}</h2>
        <p class="muted">${ctx.analysis ? `From ${plural(ctx.analysis.games.length, 'game')} by ${ctx.analysis.user}.` : 'Connect your Chess.com username and see where your games leave your preparation.'}</p>
        <a class="btn" href="#games">${ctx.analysis ? 'See mistakes' : 'Connect Chess.com'}</a></article>
    </section>` : html`<section class="starts">${STARTS.map(x => html`<button class="start" data-act="start" data-group="${x.group}" data-side="${x.side}"><span class="piece-dot ${x.side}"></span><b>${x.title}</b><span>${x.sub}</span>${icon('right', 18)}</button>`)}</section>`}

    <section class="section">
      <div class="shead"><h2 class="h2">Popular openings</h2><a href="#openings" class="link">All openings ${icon('right', 16)}</a></div>
      <div class="ogrid">${popular.map(b => openingCard(b))}</div>
    </section>
  </div>`);

  on(root, 'click', '[data-act]', (e, el) => {
    const a = el.dataset.act;
    if (a === 'start') { Object.assign(ctx.openingsView, { group: el.dataset.group, side: el.dataset.side }); go('#openings'); }
    if (a === 'learn') { const b = ctx.catalog.byId.get(el.dataset.id); store.touchRecent(b.opening.id); startSession({ title: b.opening.name, back: `#opening-${b.opening.id}`, rounds: planSession({ built: b, lineIdx: [+el.dataset.li], mode: 'learn' }) }); }
    if (a === 'review') startSession({ title: 'Review', back: '#train', rounds: due.map(d => ({ built: d.built, lines: [d.index], mode: 'drill' })) });
  });
}

export function openingCard(b) {
  const o = b.opening, p = progress(b);
  return html`<a class="ocard" href="#opening-${o.id}">
    ${staticBoard(introFen(b), o.side)}
    <div class="oc-body">
      <div class="oc-top"><h3>${o.name}</h3><span class="side-badge ${o.side}">${o.side === 'w' ? 'White' : 'Black'}</span></div>
      <p class="mono muted oc-moves">${introMoves(b)}</p>
      <div class="tags">${o.styles.slice(0, 2).map(t => html`<span class="tag">${t}</span>`)}<span class="tag lvl">${o.level}</span></div>
      <div class="meter"><div class="bar"><i style="width:${p.learned / p.total * 100}%"></i></div><span>${p.learned}/${p.total}</span></div>
    </div></a>`;
}
