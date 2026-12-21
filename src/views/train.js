/** Train hub: review queue, sparring across openings, drills from your own games, and the schedule. */
import * as store from '../core/store.js';
import { dueInDays } from '../core/srs.js';
import { ctx, dueLines, startedOpenings, progress, lineStatus, canAccess, startSession, trapLabel, paywall, startMix, introFen } from '../app.js';
import { ring, DAILY_GOAL } from '../ui/topbar.js';
import { ACHIEVEMENTS, unlocked } from '../core/achievements.js';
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
  const todayN = s.activity[store.today()] || 0, streakN = store.streak();
  const learnedAll = started.reduce((a, b) => a + learnedIdx(b).length, 0);
  // The one thing to do now: reviews first, then a mix of what you know, then a new line.
  const next = due.length ? { act: 'review', label: `Review ${plural(due.length, 'line')}`, sub: 'They are due today. Clean runs push them further out.', ic: 'clock' }
    : learnedAll ? { act: 'mixall', label: 'Train a mix of your lines', sub: 'Every line you have learned, in random order, from memory.', ic: 'shuffle' }
    : { act: 'learn', label: 'Learn your first line', sub: 'Pick an opening and play it move by move.', ic: 'play' };

  mount(root, html`<div class="page train2">
    <section class="tr-hero">
      <div class="tr-today">
        <span class="eyebrow">${icon('target', 15)} Today</span>
        <h1 class="h1">${todayN >= DAILY_GOAL ? 'Goal done for today' : todayN ? 'Keep going' : 'Ready to train?'}</h1>
        <div class="tr-stats">
          <div class="tr-ring">${ring(todayN, DAILY_GOAL)}<span><b>${todayN}</b>/${DAILY_GOAL}</span></div>
          <div><b>${todayN}</b><small>moves today</small></div>
          <div><b class="fl">${icon('flame', 18)} ${streakN}</b><small>day streak</small></div>
          <div><b>${due.length}</b><small>due now</small></div>
          <div><b>${learnedAll}</b><small>lines learned</small></div>
        </div>
        <button class="tr-go" data-act="${next.act}">${icon(next.ic, 22)}<span><b>${next.label}</b><small>${next.sub}</small></span>${icon('right', 20)}</button>
      </div>
      <div class="tr-heat"><div class="row between"><b>Last 12 weeks</b><span class="muted small">Moves played per day</span></div>${heatmap(s.activity)}</div>
    </section>

    ${due.length ? html`<section class="section"><div class="shead"><h2 class="h2">Due for review</h2><button class="btn primary" data-act="review">${icon('clock', 16)} Review all</button></div>
      <div class="tr-strip">${due.slice(0, 8).map(d => { const l = d.built.opening.lines[d.index], bl = d.built.lines[d.index]; return html`<button class="tr-due" data-due1="${d.built.opening.id}:${d.index}">${staticBoard(bl.finalFen, d.built.opening.side, 'thumb')}<span><b>${l.name}</b><small>${d.built.opening.name}</small></span></button>`; })}</div></section>` : ''}

    <section class="section"><div class="shead"><h2 class="h2">Your openings</h2><span class="muted small">Mix: every learned line in random order. Spar: the opponent picks the line.</span></div>
      ${started.length ? html`<div class="tr-ops">${started.map(b => { const p = progress(b), n = learnedIdx(b).length, o = b.opening, pct = Math.round(p.learned / p.total * 100);
        return html`<article class="tr-op">
          <a class="tr-op-b" href="#opening-${o.id}">${staticBoard(introFen(b), o.side, 'thumb')}<span class="tr-pct" style="--p:${pct}">${pct}%</span></a>
          <div class="tr-op-t"><a href="#opening-${o.id}"><b>${o.name}</b></a><small>${p.learned} learned · ${p.strong} strong${p.due ? html` · <span class="due-t">${p.due} due</span>` : ''}</small>
            <div class="meter tight"><div class="bar"><i style="width:${pct}%"></i></div></div>
            <div class="row"><button class="btn sm primary" data-act="mix" data-id="${o.id}" ${n ? '' : 'disabled'}>${icon('shuffle', 14)} Mix</button><button class="btn sm" data-act="spar" data-id="${o.id}" ${n > 1 ? '' : 'disabled'}>${icon('bolt', 14)} Spar</button><a class="btn sm" href="#opening-${o.id}">Choose lines</a></div></div>
        </article>`; })}</div>`
        : html`<div class="tr-empty">${icon('book', 28)}<div><b>No openings started yet</b><p class="muted">Learn a line and it shows up here, ready to train.</p></div><a class="btn primary" href="#home">Browse openings</a></div>`}
    </section>

    <section class="tr-duo">
      <article class="tr-card spar"><div><span class="eyebrow">${icon('bolt', 15)} Spar</span><h2 class="h3">Spar your whole repertoire</h2><p class="muted">Five rounds. The opponent plays moves from every line you know, across all your openings for that colour.</p>
        <div class="row">${['w', 'b'].map(side => html`<button class="btn ${side === 'w' ? 'primary' : ''}" data-act="sparall" data-side="${side}" ${bySide(side).length ? '' : 'disabled'}>As ${side === 'w' ? 'White' : 'Black'}</button>`)}</div></div>
        <div class="tr-card-art">${staticBoard('r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', 'w', 'thumb', [arrowFor('f3g5', 'g'), arrowFor('d7d5', 'r')])}</div></article>
      <article class="tr-card games"><div><span class="eyebrow">${icon('chart', 15)} From your games</span><h2 class="h3">${gameRounds.length ? `${plural(gameRounds.length, 'position')} to fix` : 'Fix your real mistakes'}</h2>
        <p class="muted">${gameRounds.length ? 'Positions where you left the repertoire in your own games. Find the right move and finish the line.' : 'Connect Chess.com and every position you got wrong becomes a drill.'}</p>
        ${gameRounds.length ? html`<button class="btn primary" data-act="games">${icon('target', 16)} Drill them</button>` : html`<a class="btn primary" href="#games">${icon('chart', 16)} Open My games</a>`}</div>
        <div class="tr-card-art">${gameRounds.length ? staticBoard(gameRounds[0].startFen, gameRounds[0].built.opening.side, 'thumb', []) : staticBoard('rnbqkbnr/pp3ppp/4p3/2ppP3/3P4/2P5/PP3PPP/RNBQKBNR b KQkq - 0 4', 'b', 'thumb', [arrowFor('g8e7', 'r'), arrowFor('b8c6', 'g')])}</div></article>
    </section>

    <section class="section"><div class="shead"><h2 class="h2">Traps</h2><span class="muted small">Every trap is checked by the app: it really wins.</span></div>
      <div class="trapgrid wide">${allTraps().map(({ b, i, l, bl }) => html`<button class="trapcard ${canAccess(l) ? '' : 'locked'}" data-gtrap="${b.opening.id}:${i}">
        ${staticBoard(l.trap.at + 1 < bl.plies.length ? bl.plies[l.trap.at + 1].fen : bl.finalFen, b.opening.side, 'thumb', [arrowFor(bl.plies[l.trap.at].uci, 'r')])}
        <div><span class="trap-tag ${l.trap.type}">${l.trap.type === 'avoid' ? 'Avoid it' : 'Set it'}</span><b>${l.name}</b><span class="trap-res">${b.opening.name} · ${trapLabel(bl)}</span></div>
        <span class="trap-go">${canAccess(l) ? html`${icon('play', 14)} Play` : html`${icon('lock', 14)} Pro`}</span></button>`)}</div></section>

    <section class="section"><div class="shead"><h2 class="h2">Achievements</h2><span class="muted small">${unlocked(s, streakN).length} of ${ACHIEVEMENTS.length} unlocked</span></div>
      <div class="badges">${(() => { const on = new Set(unlocked(s, streakN)); return ACHIEVEMENTS.map(a => html`<div class="badge ${on.has(a.id) ? 'on' : ''}"><span class="md">${icon(a.icon, 24)}</span><b>${a.name}</b><small>${a.desc}</small></div>`); })()}</div></section>

    <section class="card tr-week"><div class="shead"><h2 class="h3">Coming up</h2><span class="muted small">Lines come back 1, 3, 7, 16 and 35 days after clean runs</span></div>
      <div class="tr-bars">${days.map((n, d) => html`<div class="tr-bar"><i style="height:${Math.max(4, n / mx * 100)}%" class="${n ? '' : 'z'}"></i><b>${n}</b><span>${d === 0 ? 'Today' : new Date(Date.now() + d * 864e5).toLocaleDateString(undefined, { weekday: 'short' })}</span></div>`)}</div></section>
  </div>`);

  on(root, 'click', '[data-gtrap]', (e, el) => {
    const [id, i] = el.dataset.gtrap.split(':'), b = ctx.catalog.byId.get(id), idx = +i, l = b.opening.lines[idx];
    if (!canAccess(l)) return paywall({ built: b, line: l, index: idx, reason: 'This trap is part of Pro.' });
    const mode = lineStatus(id, l) === 'new' ? 'learn' : 'drill';
    startSession({ title: b.opening.name, back: '#train', mode, lines: [idx], course: { id, line: idx, mode }, rounds: planSession({ built: b, lineIdx: [idx], mode }) });
  });
  on(root, 'click', '[data-due1]', (e, el) => {
    const [id, i] = el.dataset.due1.split(':'), b = ctx.catalog.byId.get(id);
    startSession({ title: b.opening.name, back: '#train', mode: 'drill', lines: [+i], course: { id, line: +i, mode: 'drill' }, rounds: planSession({ built: b, lineIdx: [+i], mode: 'drill' }) });
  });
  on(root, 'click', '[data-act]', (e, el) => {
    const a = el.dataset.act;
    if (a === 'learn') location.hash = '#home';
    if (a === 'review') startSession({ title: 'Review', back: '#train', rounds: due.map(d => ({ built: d.built, lines: [d.index], mode: 'drill' })) });
    if (a === 'mixall') startSession({ title: 'Mixed training', back: '#train', rounds: shuffle(started.flatMap(b => learnedIdx(b).map(i => ({ built: b, lines: [i], mode: 'drill' })))).slice(0, 10) });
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

/** Moves played per day over the last 12 weeks, as a calendar grid (columns are weeks, Monday on top). */
function heatmap(activity) {
  const end = new Date(); end.setHours(0, 0, 0, 0);
  const start = new Date(end); start.setDate(end.getDate() - 7 * 11 - ((end.getDay() + 6) % 7));
  const cells = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) { const n = activity[store.today(d)] || 0; cells.push(html`<i class="h${n === 0 ? 0 : n < 10 ? 1 : n < DAILY_GOAL ? 2 : n < DAILY_GOAL * 2 ? 3 : 4}" title="${d.toLocaleDateString()}: ${n} moves"></i>`); }
  return html`<div class="heat">${cells}</div><div class="heat-key"><span class="muted small">Less</span><i class="h0"></i><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i><span class="muted small">More</span></div>`;
}

/** Every trap line in the catalogue, free ones first. */
function allTraps() {
  const out = [];
  for (const b of ctx.catalog.built) b.opening.lines.forEach((l, i) => { if (l.trap) out.push({ b, i, l, bl: b.lines[i] }); });
  return out.sort((a, b) => (b.l.free - a.l.free) || (a.b.opening.popularity - b.b.opening.popularity));
}
