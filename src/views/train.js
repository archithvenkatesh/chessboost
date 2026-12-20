/** Train hub: review queue, sparring across openings, drills from your own games, and the schedule. */
import * as store from '../core/store.js';
import { dueInDays } from '../core/srs.js';
import { ctx, dueLines, startedOpenings, progress, lineStatus, canAccess, startSession, trapLabel, paywall, startMix } from '../app.js';
import { planSession } from '../core/session.js';
import { staticBoard, arrowFor } from '../ui/board.js';
import { shuffle } from '../core/session.js';
import { html, mount, on, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';

export function gameMistakeRounds(analysis) {
  const out = [];
  for (const d of (analysis?.deviations || [])) {
    const e = d.expected[0]; if (!e) continue;
    const built = ctx.catalog.byId.get(e.opening.id);
    if (![...e.edge.lines].some(i => canAccess(built.opening.lines[i]))) continue;
    out.push({ built, lines: [...e.edge.lines].filter(i => canAccess(built.opening.lines[i])), mode: 'drill', startFen: e.node.fen, fromGame: { count: d.games.length, played: d.played } });
  }
  return out;
}

export function trainView(root) {
  const due = dueLines(), started = startedOpenings(), s = store.get();
  const learnedIdx = b => b.opening.lines.map((l, i) => i).filter(i => canAccess(b.opening.lines[i]) && lineStatus(b.opening.id, b.opening.lines[i]) !== 'new');
  const bySide = side => started.filter(b => b.opening.side === side && learnedIdx(b).length);
  const cards = Object.entries(s.srs).map(([k, c]) => ({ k, c })).filter(x => x.c);
  const days = Array.from({ length: 7 }, (_, d) => cards.filter(x => dueInDays(x.c) === d).length);
  const mx = Math.max(1, ...days);
  const gameRounds = gameMistakeRounds(ctx.analysis);
  const dueBy = new Map(); due.forEach(d => dueBy.set(d.built.opening.name, (dueBy.get(d.built.opening.name) || 0) + 1));

  mount(root, html`<div class="page">
    <header class="phead"><div><h1 class="h1">Train</h1><p class="lede">Reviews keep lines fresh. Sparring tests them the way a real opponent would.</p></div></header>
    <section class="cards3">
      <article class="card"><span class="eyebrow">${icon('clock', 16)} Review</span><h2>${due.length ? plural(due.length, 'line') + ' due' : 'Nothing due'}</h2>
        <p class="muted">${due.length ? [...dueBy].map(([n, c]) => `${n} (${c})`).join(', ') : 'Learned lines come back on a schedule: 1, 3, 7, 16 and 35 days after clean runs.'}</p>
        ${due.length ? html`<button class="btn primary" data-act="review">Start review</button>` : html`<a class="btn" href="#openings">Learn a line</a>`}</article>
      <article class="card"><span class="eyebrow">${icon('bolt', 16)} Spar</span><h2>Spar your repertoire</h2>
        <p class="muted">Five rounds against moves picked from every line you have learned, across all your openings for that colour.</p>
        <div class="row">${['w', 'b'].map(side => html`<button class="btn" data-act="sparall" data-side="${side}" ${bySide(side).length ? '' : 'disabled'}>As ${side === 'w' ? 'White' : 'Black'}</button>`)}</div></article>
      <article class="card"><span class="eyebrow">${icon('chart', 16)} From your games</span><h2>${gameRounds.length ? plural(gameRounds.length, 'position') + ' to fix' : 'Fix your real mistakes'}</h2>
        <p class="muted">${gameRounds.length ? 'Positions where you left the repertoire in your own games.' : 'Analyse your Chess.com games and the positions you got wrong become drills.'}</p>
        ${gameRounds.length ? html`<button class="btn primary" data-act="games">Drill them</button>` : html`<a class="btn" href="#games">Analyse games</a>`}</article>
    </section>

    <section class="section"><div class="shead"><h2 class="h2">Traps</h2><span class="muted small">Every trap is checked by the app: it really wins.</span></div>
      <div class="trapgrid wide">${allTraps().map(({ b, i, l, bl }) => html`<button class="trapcard ${canAccess(l) ? '' : 'locked'}" data-gtrap="${b.opening.id}:${i}">
        ${staticBoard(l.trap.at + 1 < bl.plies.length ? bl.plies[l.trap.at + 1].fen : bl.finalFen, b.opening.side, 'thumb', [arrowFor(bl.plies[l.trap.at].uci, 'r')])}
        <div><span class="trap-tag ${l.trap.type}">${l.trap.type === 'avoid' ? 'Avoid it' : 'Set it'}</span><b>${l.name}</b><span class="trap-res">${b.opening.name} · ${trapLabel(bl)}</span></div>
        <span class="trap-go">${canAccess(l) ? html`${icon('play', 14)} Play` : html`${icon('lock', 14)} Pro`}</span></button>`)}</div></section>

    <div class="two">
      <section class="card"><h2 class="h3">Your openings</h2>
        ${started.length ? html`<div class="tlist">${started.map(b => { const p = progress(b), n = learnedIdx(b).length; return html`<div class="trow">
          <div><a href="#opening-${b.opening.id}"><b>${b.opening.name}</b></a><div class="meter tight"><div class="bar"><i style="width:${p.learned / p.total * 100}%"></i></div><span>${p.learned} learned · ${p.strong} strong</span></div></div>
          <div class="row"><button class="btn sm primary" data-act="mix" data-id="${b.opening.id}" ${n ? '' : 'disabled'} title="Every line you have learned, in random order">${icon('shuffle', 14)} Mix</button><a class="btn sm" href="#opening-${b.opening.id}" title="Choose which lines to train">Choose lines</a><button class="btn sm" data-act="spar" data-id="${b.opening.id}" ${n ? '' : 'disabled'}>${icon('bolt', 14)} Spar</button></div></div>`; })}</div>`
          : html`<p class="muted">Start a course and it shows up here.</p><a class="btn" href="#openings">Browse openings</a>`}
      </section>
      <section class="card"><h2 class="h3">Next 7 days</h2>
        ${days.map((n, d) => html`<div class="hbar"><span>${d === 0 ? 'Today' : new Date(Date.now() + d * 864e5).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })}</span><div class="track"><i style="width:${n / mx * 100}%"></i></div><b>${n}</b></div>`)}
      </section>
    </div>
  </div>`);

  on(root, 'click', '[data-gtrap]', (e, el) => {
    const [id, i] = el.dataset.gtrap.split(':'), b = ctx.catalog.byId.get(id), idx = +i, l = b.opening.lines[idx];
    if (!canAccess(l)) return paywall({ built: b, line: l, index: idx, reason: 'This trap is part of Pro.' });
    const mode = lineStatus(id, l) === 'new' ? 'learn' : 'drill';
    startSession({ title: b.opening.name, back: '#train', mode, lines: [idx], course: { id, line: idx, mode }, rounds: planSession({ built: b, lineIdx: [idx], mode }) });
  });
  on(root, 'click', '[data-act]', (e, el) => {
    const a = el.dataset.act;
    if (a === 'review') startSession({ title: 'Review', back: '#train', rounds: due.map(d => ({ built: d.built, lines: [d.index], mode: 'drill' })) });
    if (a === 'games') startSession({ title: 'Your game mistakes', back: '#games', rounds: gameRounds });
    if (a === 'mix') { const b = ctx.catalog.byId.get(el.dataset.id); startMix(b, learnedIdx(b)); }
    if (a === 'spar') {
      const b = ctx.catalog.byId.get(el.dataset.id), idx = learnedIdx(b);
      startSession({ title: b.opening.name, back: '#train', mode: 'spar', lines: idx, rounds: Array.from({ length: Math.min(5, Math.max(3, idx.length)) }, () => ({ built: b, lines: idx, mode: 'drill', spar: true })) });
    }
    if (a === 'sparall') {
      const pool = bySide(el.dataset.side);
      const rounds = shuffle(Array.from({ length: 5 }, (_, i) => pool[i % pool.length])).map(b => ({ built: b, lines: learnedIdx(b), mode: 'drill', spar: true }));
      startSession({ title: 'Repertoire spar', back: '#train', rounds });
    }
  });
}

/** Every trap line in the catalogue, free ones first. */
function allTraps() {
  const out = [];
  for (const b of ctx.catalog.built) b.opening.lines.forEach((l, i) => { if (l.trap) out.push({ b, i, l, bl: b.lines[i] }); });
  return out.sort((a, b) => (b.l.free - a.l.free) || (a.b.opening.popularity - b.b.opening.popularity));
}
