/** Home: one clear next step, then the most popular openings. */
import * as store from '../core/store.js';
import { ctx, progress, dueLines, startedOpenings, introFen, introMoves, lineStatus, canAccess, startSession, go } from '../app.js';
import { html, mount, on, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { staticBoard } from '../ui/board.js';
import { planSession } from '../core/session.js';
import { openingBadge, signatureMove } from '../ui/badge.js';

const STARTS = [
  { group: 'e4', side: 'w', title: 'White, 1.e4', sub: 'Italian, Spanish, Scotch' },
  { group: 'd4', side: 'w', title: 'White, 1.d4', sub: 'London, Queen\u2019s Gambit' },
  { group: 'vs-e4', side: 'b', title: 'Black vs 1.e4', sub: 'Sicilian, Caro-Kann, French' },
  { group: 'vs-d4', side: 'b', title: 'Black vs 1.d4', sub: 'King\u2019s Indian, Nimzo, Slav' },
];

export function homeView(root) {
  const s = store.get(), due = dueLines(), started = startedOpenings();
  const byPop = ctx.catalog.built.slice().sort((a, b) => a.opening.popularity - b.opening.popularity);
  const recent = s.recent.map(id => ctx.catalog.byId.get(id)).filter(b => b && started.includes(b))[0] || started[0];
  const nextLine = b => b.opening.lines.findIndex(l => lineStatus(b.opening.id, l) === 'new' && canAccess(l));
  const first = byPop[0], firstPly = first.lines[0].plies[first.opening.intro - 1];

  mount(root, html`<div class="page">
    ${started.length ? html`
      <header class="phead"><h1 class="h1">Welcome back</h1>
        <div class="stats-inline"><span class="stat">${icon('flame', 17)}<b>${store.streak()}</b> day streak</span><span class="stat">${icon('clock', 17)}<b>${due.length}</b> due</span></div></header>
      <section class="cards3">
        ${(() => { const p = progress(recent), nl = nextLine(recent); return html`<article class="card continue" style="grid-column: span 2">
          ${staticBoard(introFen(recent), recent.opening.side)}
          <div><span class="eyebrow">Continue</span><h2 class="h2">${recent.opening.name}</h2><p class="mono muted" style="margin:0 0 14px">${introMoves(recent)}</p>
            <div class="meter" style="margin-bottom:18px"><div class="bar"><i style="width:${p.learned / p.total * 100}%"></i></div><span>${p.learned}/${p.total}</span></div>
            <div class="row">${nl >= 0 ? html`<button class="btn primary" data-act="learn" data-id="${recent.opening.id}" data-li="${nl}">${icon('play', 16)} Next line</button>` : ''}<a class="btn" href="#opening-${recent.opening.id}">Open course</a></div></div></article>`; })()}
        <article class="card"><span class="eyebrow">${icon('clock', 15)} Review</span><h2>${due.length ? plural(due.length, 'line') + ' due' : 'All caught up'}</h2>
          <p class="muted">${due.length ? 'Play them from memory.' : 'Spar your lines instead.'}</p>
          ${due.length ? html`<button class="btn primary full" data-act="review">Start review</button>` : html`<a class="btn full" href="#train">${icon('bolt', 16)} Spar</a>`}</article>
      </section>`
    : html`
      <section class="hero">
        <div>
          <h1 class="h1">Learn openings by playing them.</h1>
          <p class="lede">Every move explained. Every common mistake refuted. Then see where your own games go wrong.</p>
          <div class="row" style="margin-top:26px"><button class="btn primary lg" data-act="learn" data-id="${first.opening.id}" data-li="0">${icon('play', 18)} Start the ${first.opening.name}</button><a class="btn lg" href="#games">Analyse my games</a></div>
        </div>
        <div class="hero-board">${staticBoard(introFen(first), first.opening.side, 'thumb', [])}
          <div class="float"><span><b>${Math.ceil(first.opening.intro / 2)}.${firstPly.san}</b> ${firstPly.edge.note.split('. ')[0]}.</span></div></div>
      </section>
      <section class="starts">${STARTS.map(x => html`<button class="start" data-act="start" data-group="${x.group}" data-side="${x.side}"><span class="piece-dot ${x.side}"></span><b>${x.title}</b><span>${x.sub}</span></button>`)}</section>`}

    ${started.length > 1 ? html`<section class="section"><div class="shead"><h2 class="h2">Your openings</h2><a href="#train" class="link">Train ${icon('right', 16)}</a></div>
      <div class="ogrid">${started.filter(b => b !== recent).slice(0, 4).map(openingCard)}</div></section>` : ''}
    <section class="section">
      <div class="shead"><h2 class="h2">Most popular</h2><a href="#openings" class="link">All ${ctx.catalog.built.length} openings ${icon('right', 16)}</a></div>
      <div class="ogrid">${byPop.filter(b => !started.includes(b)).slice(0, 6).map(openingCard)}</div>
    </section>
  </div>`);

  on(root, 'click', '[data-act]', (e, el) => {
    const a = el.dataset.act;
    if (a === 'start') { Object.assign(ctx.openingsView, { group: el.dataset.group, side: el.dataset.side }); go('#openings'); }
    if (a === 'learn') { const b = ctx.catalog.byId.get(el.dataset.id); store.touchRecent(b.opening.id); startSession({ title: b.opening.name, back: `#opening-${b.opening.id}`, rounds: planSession({ built: b, lineIdx: [+el.dataset.li], mode: 'learn' }) }); }
    if (a === 'review') startSession({ title: 'Review', back: '#train', rounds: due.map(d => ({ built: d.built, lines: [d.index], mode: 'drill' })) });
  });
}

/** Big-board course card, shared by Home and Openings. */
export function openingCard(b) {
  const o = b.opening, p = progress(b);
  return html`<a class="ocard" href="#opening-${o.id}">
    ${staticBoard(introFen(b), o.side)}
    <div class="oc-body">
      <div class="oc-top">${openingBadge(b)}<span class="side-badge ${o.side}">${o.side === 'w' ? 'White' : 'Black'}</span>${o.lines.some(l => l.trap) ? html`<span class="trapflag">${o.lines.filter(l => l.trap).length} traps</span>` : ''}<span class="oc-rank">#${o.popularity}</span></div>
      <h3>${o.name}</h3>
      <p class="mono oc-moves">${introMoves(b)}</p>
      <p class="oc-sum">${o.summary}</p>
      <div class="oc-foot">
        <div class="oc-count"><span>${p.total} lines</span><span>${p.learned ? `${p.learned} learned` : `${p.free} free`}</span></div>
        <div class="segs">${o.lines.map(l => html`<i class="${lineStatus(o.id, l)}"></i>`)}</div>
        <span class="oc-cta">${p.learned ? 'Continue' : 'Start learning'} ${icon('right', 16)}</span>
      </div>
    </div></a>`;
}
