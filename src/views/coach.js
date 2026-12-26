/**
 * The coach: Dart reads a player's games and says what to train.
 *   #coach                        the report, or the start box when there is none
 *   #coach-you                    is this you, and which time control
 *   #coach-why, -time, -goal      three questions, asked while he is already reading
 *   #coach-read                   the games going by on a board
 *   #coach-openings, #coach-fix   the other two pages of the report
 *   #coach-again, #coach-new      read the same player's new games, or start over with another one
 * Reading and the answers live in ui/reading.js, the analysis in core/coach.js, the daily plan in ui/today.js.
 */
import * as store from '../core/store.js';
import { MINUTES, goals, guess, level, costly, slipped, wholeGame, chanceOf } from '../core/coach.js';
import { moveLabel } from '../core/repertoire.js';
import { SITES } from '../core/sites.js';
import { ctx, go } from '../app.js';
import { html, mount, on, plural, $, $$ } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { glyph } from '../ui/glyphs.js';
import { staticBoard, createBoard, arrowFor } from '../ui/board.js';
import { F, report, meet, startReading, onReading, progress, answer } from '../ui/reading.js';
import { AREA, TIME, areaPic, tipFor, says, startBox, bindStartBox, exampleMoves, bindExample, fromGame, versus } from '../ui/coach.js';
import { feel } from '../ui/dart.js';
import { work, learnLine, fixPosition, winAgain } from '../ui/today.js';

const swap = hash => { location.replace(hash); }; // like go(), without a step to come back to

export function coachView(root, step = '') {
  const r = report();
  if (!step) step = r ? 'report' : 'start';
  if (/^(you|why|time|goal|read)$/.test(step) && !F.player) return void swap('#coach');
  if (/^(report|openings|fix)$/.test(step) && !r) return void swap('#coach');
  return (STEPS[step] || STEPS.start)(root, r);
}

/* ---------- The way in ---------- */

let wasAt = 0;
/** A step on the way to the report: a way out, how far along, Dart with the question, and the answers. */
function stepPage(root, at, say, body, mood) {
  mount(root, html`<div class="page wz"><div class="wz-top"><a class="iconbtn" href="#home" aria-label="Close" title="Close">${icon('x', 20)}</a><div class="sp-bar" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${at}"><i style="width:${wasAt}%"></i></div></div>
    <div class="wz-in">${says(html`<h1>${say}</h1>`, { mood, size: 116 })}${body}</div></div>`);
  requestAnimationFrame(() => { const el = $('.sp-bar i', root); if (el) el.style.width = at + '%'; });
  wasAt = at;
}
const foot = (next, text, back) => html`<div class="wz-foot"><button class="btn primary xl" data-go="${next}">${text}</button>${back ? html`<a class="btn" href="${back}">Back</a>` : ''}</div>`;

const STEPS = {
  start(root) {
    wasAt = 0;
    mount(root, html`<div class="page wz"><div class="wz-in first">${says(html`<h1>I am Dart, your coach. Show me your games and I will find what costs you most.</h1>`, { size: 150 })}${startBox()}
      <ol class="wz-how"><li>${glyph('games', 44)}<b>He reads your last games</b><span>Every move, checked by Stockfish.</span></li><li>${areaPic('blunder', 44)}<b>You see where you lose points</b><span>Next to the players you met.</span></li><li>${glyph('train', 44)}<b>You get a plan for each day</b><span>Built from your own positions.</span></li></ol></div></div>`);
    bindStartBox(root, async o => { await meet(o); go('#coach-you'); });
  },

  you(root) {
    const p = F.player, tcs = ['rapid', 'blitz', 'bullet'].filter(k => p.ratings[k]);
    const text = tcs.length > 1 ? `You play ${TIME[F.tc][1].toLowerCase()} most, so I will read those games.` : `I will read your ${TIME[F.tc][1].toLowerCase()} games.`;
    const face = () => p.avatar ? html`<img class="meet-av" src="${p.avatar}" alt="" referrerpolicy="no-referrer">` : html`<span class="meet-av">${p.name.slice(0, 1).toUpperCase()}</span>`;
    stepPage(root, 12, `Is this you? ${text}`, html`
      <div class="meet">${face()}<b>${p.name}</b><small>${p.site === 'sample' ? 'Made-up games, to show how it works' : SITES[p.site]?.name || 'PGN file'}</small>
        <div class="meet-tc" role="radiogroup" aria-label="Time control">${tcs.map(k => html`<button class="opt opt-mini" role="radio" data-tc="${k}" aria-checked="${k === F.tc}">${icon(TIME[k][0], 18)}<b>${p.ratings[k].rating || '–'}</b><span>${TIME[k][1]}</span></button>`)}</div></div>
      ${foot('why', p.site === 'sample' ? 'Read the games' : 'Yes, read my games')}<a class="wz-alt" href="#coach-new">Use another name</a>`);
    on(root, 'click', '[data-tc]', (e, el) => { F.tc = el.dataset.tc; $$('[data-tc]', root).forEach(b => b.setAttribute('aria-checked', b === el)); $('h1', root).textContent = `Is this you? I will read your ${TIME[F.tc][1].toLowerCase()} games.`; });
    on(root, 'click', '[data-go]', () => { startReading(); go('#coach-why'); });
  },

  why(root) {
    stepPage(root, 28, 'What do you think holds you back?', html`
      <div class="opts opts-2">${Object.entries(AREA).map(([k, a]) => html`<button class="opt opt-area" role="checkbox" data-pick="${k}" aria-checked="${F.picks.includes(k)}">${areaPic(k, 46)}<b>${a.name}</b><span>${a.self}</span><i class="tick">${icon('check2', 15)}</i></button>`)}</div>
      <p class="wz-hint">Pick one or two.</p>${foot('time', F.picks.length ? 'Next' : 'Not sure', '#coach-you')}`);
    on(root, 'click', '[data-pick]', (e, el) => {
      const k = el.dataset.pick, has = F.picks.includes(k);
      answer({ picks: has ? F.picks.filter(x => x !== k) : [...F.picks, k].slice(-2) });
      $$('[data-pick]', root).forEach(b => b.setAttribute('aria-checked', F.picks.includes(b.dataset.pick)));
      $('[data-go]', root).textContent = F.picks.length ? 'Next' : 'Not sure';
    });
    on(root, 'click', '[data-go]', () => go('#coach-time'));
  },

  time(root) {
    const what = { 5: 'Two of your positions and one new line.', 15: 'Four of your positions, two new lines and a won game to finish.', 30: 'Eight of your positions, three new lines and a won game to finish.' };
    stepPage(root, 44, 'How long can you train each day?', html`${radios('min', MINUTES.map(m => [m, `${m} minutes`, what[m]]), F.minutes, 15)}${foot('goal', 'Next', '#coach-why')}`);
    bindRadios(root, 'min', v => answer({ minutes: v }));
    on(root, 'click', '[data-go]', () => go(F.player.ratings[F.tc]?.rating ? '#coach-goal' : '#coach-read'));
  },

  goal(root) {
    const now = F.player.ratings[F.tc].rating, list = goals(now);
    if (!list.includes(F.goal)) answer({ goal: list[0] });
    stepPage(root, 60, 'What rating are you aiming for?', html`${radios('goal', list.map(g => [g, String(g), `${g - now} points from here`]), F.goal, list[0])}${foot('read', 'Show me how', '#coach-time')}`);
    bindRadios(root, 'goal', v => answer({ goal: v }));
    on(root, 'click', '[data-go]', () => go('#coach-read'));
  },

  read: readPage,
  report: (root, r) => pointsPage(root, r),
  openings: openingsPage,
  fix: fixPage,
  new(root) { F.player = null; STEPS.start(root); },
  again(root, r) {
    if (!r || r.site === 'sample' || r.site === 'pgn') return void swap('#coach-new');
    stepPage(root, 60, 'Let me see your new games.', '', 'look');
    meet({ site: r.site, name: r.name }).then(() => {
      Object.assign(F, { tc: F.player.ratings[r.tc] ? r.tc : F.tc, picks: r.picks || [], minutes: r.minutes || 15, goal: r.goal || 0 });
      startReading(); swap('#coach-read');
    }, e => { if (root.isConnected) stepPage(root, 60, e.message, html`<div class="wz-foot"><a class="btn primary xl" href="#coach">Back to your report</a></div>`); });
  },
};

/** One choice out of a few, as raised tiles. `best` gets Dart's mark. */
const radios = (name, list, value, best) => html`<div class="opts" role="radiogroup" data-radios="${name}">${list.map(([v, title, sub]) => html`<button class="opt opt-row" role="radio" data-v="${v}" aria-checked="${v === value}"><span><b>${title}</b><span>${sub}</span></span>${v === best ? html`<em class="pickd">Dart's pick</em>` : ''}<i class="rdot"></i></button>`)}</div>`;
function bindRadios(root, name, onPick) {
  const all = $$(`[data-radios=${name}] .opt`, root), pick = el => { all.forEach(b => b.setAttribute('aria-checked', b === el)); onPick(+el.dataset.v); };
  all.forEach((b, i) => { b.onclick = () => pick(b); b.onkeydown = e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); const n = all[(i + d + all.length) % all.length]; n.focus(); pick(n); } }; });
}

/* ---------- Reading ---------- */

/** What stood out in a game that has just been read, and where, or null. */
function remark(R, k) {
  const g = R.games[k], worst = costly(g, R.evals).filter(m => m.by === g.color).sort((a, b) => b.cost - a.cost)[0], vs = g.opponent || 'your opponent';
  if (!worst || worst.cost < .15) return g.res === 'W' ? { text: `A clean win against ${vs}.` } : null;
  const mv = moveLabel(wholeGame(g)[worst.i].san, worst.i);
  const text = { opening: `${mv} against ${vs}. The trouble starts early there.`, gift: `${vs} had just slipped, and ${mv} let it go.`, ahead: `You were winning against ${vs}, until ${mv}.`, clock: `${mv} against ${vs}, with hardly any time left.` }[worst.area] || `${mv} against ${vs}. That one hurt.`;
  return { text, g, i: worst.i };
}
const LET = { W: 'W', L: 'L', D: 'D', '-': '' };
/** A game as a small graph: how much of the point the player could expect after every move. */
function spark(g, E, upto = Infinity) {
  const L = wholeGame(g), pts = [];
  for (let i = 1; i < L.length && i <= upto; i++) { const e = E.get(L[i].id); if (!e) break; pts.push([i / Math.max(40, L.length - 1) * 60, 30 - chanceOf(e.cp, g.color) * 28]); }
  if (pts.length < 2) return '';
  const p = pts.map(a => a.map(n => n.toFixed(1)).join(',')).join(' ');
  return html`<svg viewBox="0 0 60 32" preserveAspectRatio="none" aria-hidden="true"><path d="M${pts[0][0].toFixed(1)},32 L${p} L${pts.at(-1)[0].toFixed(1)},32Z"/><polyline points="${p}"/></svg>`;
}

function readPage(root) {
  const R0 = F.read; if (!R0) return void swap('#coach-you');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  stepPage(root, 74, 'Let me see your games.', html`<div class="rd">
      <div class="rd-b"><div class="rd-n" id="rdn"></div><div class="rd-bw"><div id="rdboard"></div></div></div>
      <div class="rd-s"><div class="rd-p"><b id="rdc"></b><span class="bar"><i id="rdbar"></i></span></div>
        <div class="rd-g" id="rdg"></div>
        <div class="wz-foot"><button class="btn primary xl" data-show disabled>Show me</button></div></div></div>`, 'look');
  $('.wz', root).classList.add('wide');
  const bd = createBoard($('#rdboard', root), { sound: false }), bub = $('.bub h1', root), pic = $('.says .dart', root);
  let hold = 0, said = -1, shown = '', drawn = new Set(), timer = 0, side = '';
  const talk = text => { if (bub.textContent !== text) bub.textContent = text; };
  const at = (R, g, i, arrow) => {
    const key = `${R.games.indexOf(g)}/${i}/${!!arrow}`; if (key === shown) return; shown = key;
    const L = wholeGame(g), p = L[Math.min(i, L.length - 1)];
    if (side !== g.color) { side = g.color; bd.orient(side); }
    bd.set(p.fen, i ? L[i - 1].uci : null); bd.arrows(arrow ? [arrowFor(L[i].uci, 'r')] : []);
    mount($('#rdn', root), html`<span class="side-dot ${g.color === 'w' ? 'b' : 'w'}"></span><b>${g.opponent || 'Opponent'}</b><span>${g.named?.family || g.opening || ''}</span>`);
  };
  const tiles = R => {
    const box = $('#rdg', root);
    if (box.childElementCount !== R.games.length) mount(box, html`${R.games.map(() => html`<i class="rt"></i>`)}`);
    R.games.forEach((g, k) => {
      const done = R.finished.includes(k), on1 = k === R.k && !done; if (drawn.has(k) || (!done && !on1)) return;
      const el = box.children[k]; el.className = `rt ${done ? 'done ' + g.res : 'on'}`; el.innerHTML = String(html`${spark(g, R.evals, done ? Infinity : R.i)}${done ? html`<b>${LET[g.res]}</b>` : ''}`); if (done) drawn.add(k);
    });
  };
  const PROBLEM = {
    few: () => [`I found ${plural(F.read.have, `${TIME[F.tc][1].toLowerCase()} game`)}. I need at least five to say something useful.`, 'Pick another time control', '#coach-you'],
    noengine: () => ['Stockfish cannot start in this browser, and I need it to check your moves. Another browser may work.', 'Try the sample games', 'sample'],
    error: () => [F.read.error || 'Something went wrong while I was reading.', 'Try again', 'again'],
  };
  function draw() {
    const R = F.read; if (!R || !root.isConnected) return;
    if (PROBLEM[R.state]) {
      clearInterval(timer);
      const [text, act, to] = PROBLEM[R.state](); talk(text); $('.wz', root).classList.add('stuck');
      return void mount($('.rd', root), html`<div class="wz-foot">${to[0] === '#' ? html`<a class="btn primary xl" href="${to}">${act}</a>` : html`<button class="btn primary xl" data-retry="${to}">${act}</button>`}<a class="btn" href="#coach-new">Start over</a></div>`);
    }
    if (!R.games.length) { talk(`Getting your games${SITES[F.player.site] ? ` from ${SITES[F.player.site].name}` : ''}.`); return; }
    const n = R.games.length, fin = R.finished.length, over = R.state === 'done', now = performance.now();
    $('#rdc', root).textContent = over ? `${plural(fin, 'game')} read` : R.state === 'check' ? 'Checking the key moments again' : `Game ${Math.min(n, R.k + 1)} of ${n}`;
    $('#rdbar', root).style.width = `${progress(R) * 100}%`;
    tiles(R);
    if (over) [...$('#rdg', root).children].forEach((el, k) => { el.hidden = !R.finished.includes(k); }); // a slow device: he stopped early
    if (over && now >= hold) { clearInterval(timer); feel(pic, 'glad'); talk('Done. I know what to work on.'); const b = $('[data-show]', root); if (b.disabled) { b.disabled = false; if (innerWidth > 900) b.focus({ preventScroll: true }); } return; }
    if (now < hold) return;
    // One remark per game, the latest one. The board stops at the move it is about; the reading does not wait.
    const k = R.finished.at(-1);
    if (k !== undefined && k > said) {
      said = k; const m = remark(R, k);
      if (m) { talk(m.text); if (m.g) at(R, m.g, m.i, true); hold = now + (m.g ? 1700 : 900); return; }
    }
    if (R.state === 'read' && !still) at(R, R.games[R.k], R.i);
  }
  const off = onReading(R => { if (R?.state !== 'read') draw(); });
  timer = setInterval(draw, 120); draw();
  on(root, 'click', '[data-show]', () => go('#coach-report'));
  on(root, 'click', '[data-retry]', async (e, el) => { if (el.dataset.retry === 'sample') { await meet({ site: 'sample' }); return go('#coach-you'); } startReading(); go('#coach-read'); });
  return () => { clearInterval(timer); off(); };
}

/* ---------- The report ---------- */

const PAGES = [['report', 'Points lost'], ['openings', 'Openings'], ['fix', 'Fix this first']];
/** The frame of the three report pages. The next page is one large button at the end. */
function reportPage(root, r, page, say, body, next) {
  wasAt = 0;
  const tc = TIME[r.tc]?.[1] || '';
  mount(root, html`<div class="page rp">
    <header class="rp-h">${says(html`<h1>${say}</h1>`, { size: 108, mood: page === 'report' ? 'look' : 'hi' })}
      <div class="rp-me"><b>${r.name}</b><span>${tc}${r.rating ? html` <b>${r.rating}</b>` : ''}</span><a class="btn sm" href="#coach-again">${icon('refresh', 15)} ${r.site === 'sample' ? 'Use my games' : 'Read my new games'}</a></div></header>
    <nav class="ftabs" aria-label="Your report">${PAGES.map(([k, l]) => html`<a href="#coach-${k}" ${k === page ? 'aria-current="page"' : ''}>${l}</a>`)}</nav>
    ${body}${next ? html`<div class="rp-next">${next}</div>` : ''}</div>`);
}

/** One sentence: what costs most (two areas when they are close), and whether the player guessed it. */
function verdict(r) {
  const S = { opening: ['the opening', 'costs'], blunder: ['big mistakes', 'cost'], gift: ['missed chances', 'cost'], ahead: ['won positions that slip', 'cost'], quiet: ['quiet positions', 'cost'], clock: ['the clock', 'costs'] };
  const top = r.areas[0], [name, verb] = S[top.k], most = Math.max(...r.areas.map(a => a.you)) === top.you, cap = t => t[0].toUpperCase() + t.slice(1);
  const both = level(r.areas), main = both ? `${cap(name)} and ${S[r.areas[1].k][0]} cost you the most points.` : most ? `${cap(name)} ${verb} you the most points.` : `${cap(name)} ${verb} you more points than the players you meet.`;
  const said = (r.picks || []).filter(k => S[k]), g = guess(said, r.areas);
  if (g === 'right') return `You were right. ${main}`;
  if (g === 'second') return `${cap(S[r.areas[1].k][0])} ${S[r.areas[1].k][1]} you points, as you said. ${cap(name)} ${verb} you more.`;
  if (g === 'wrong') return `You said ${S[said[0]][0]}. Your games say ${name}${both ? ` and ${S[r.areas[1].k][0]}` : ''}.`;
  return main;
}

let openArea = '';
function pointsPage(root, r) {
  const most = Math.max(1, ...r.areas.flatMap(a => [a.you, a.them]));
  if (!r.areas.some(a => a.k === openArea)) openArea = r.areas[0].k;
  const tag = (a, i) => i === 0 ? html`<em class="first">Start here</em>` : a.tone === 'worse' ? html`<em class="no">Worse than them</em>` : a.tone === 'better' ? html`<em>${icon('check2', 12)} Better than them</em>` : '';
  const row = (a, i) => html`<div class="pt" data-area="${a.k}"><button class="pt-b" aria-expanded="${a.k === openArea}" aria-controls="ld-${a.k}">${areaPic(a.k, 42)}<span class="pt-n"><b>${AREA[a.k].name}</b>${versus(a, most)}</span><span class="pt-v"><b>${a.you.toFixed(1)}</b>${tag(a, i)}</span></button>
    <div class="pt-d" id="ld-${a.k}" ${a.k === openArea ? '' : 'hidden'}></div></div>`;
  reportPage(root, r, 'report', verdict(r), html`
    <div class="pts" style="--n:${r.areas.length}"><p class="pts-key"><span>Points you gave away in ${plural(r.games, 'game')}</span><span class="kk me">You</span><span class="kk op">Players you met${r.vs ? `, ${r.vs} on average` : ''}</span></p>${r.areas.map(row)}
      <details class="how"><summary>How I count ${icon('down', 14)}</summary><p>A win is worth one point. Stockfish says how much of it you can expect in every position. A move that takes you from 60 to 40 in a hundred costs 0.2. The players you met are counted the same way, in the same games.</p></details></div>`,
    html`<a class="btn primary xl" href="#coach-openings">Show me my openings ${icon('right', 18)}</a>`);
  // The open area is drawn when it is first looked at: it has a board of its own.
  const draw = k => {
    const el = k && $(`#ld-${k}`, root); if (!el || el.firstChild) return;
    const a = r.areas.find(x => x.k === k), m = exampleOf(r, a);
    mount(el, detail(r, a, m)); if (m) bindExample(el, $('.ex-b', el), m);
  };
  draw(openArea);
  on(root, 'click', '.pt-b', (e, el) => {
    const k = el.parentElement.dataset.area, shut = openArea === k && innerWidth <= 1180;
    openArea = shut ? '' : k; draw(openArea);
    $$('.pt', root).forEach(l => { const o = l.dataset.area === openArea; $('.pt-b', l).setAttribute('aria-expanded', o); $('.pt-d', l).hidden = !o; });
  });
  // Positions that are still being checked while the page is open come in where there was none, never under the player's eyes.
  const off = onReading(() => { const now = report(); if (!now || now.at !== r.at) return; r = now; for (const a of r.areas) { const d = $(`#ld-${a.k}`, root); if (d && !$('.ex', d)) { mount(d, ''); if (a.k === openArea) draw(a.k); } } });
  on(root, 'click', '[data-do]', (e, el) => { const m = r.moments.find(x => x.id === el.dataset.id); if (el.dataset.do === 'win') winAgain(m, '#coach'); else work([m], '#coach'); });
  return off;
}
/** The position that shows what an area is about. Winning positions: a game that slipped, and none when all of them were won. */
function exampleOf(r, a) {
  const mine = r.moments.filter(x => x.area === a.k && x.id !== r.fix?.id);
  return a.k !== 'ahead' ? mine[0] : a.kept < a.had ? mine.find(slipped) || r.moments.find(slipped) || mine[0] : null;
}
function detail(r, a, m) {
  const was = r.prev?.you[a.k];
  return html`<h2>${AREA[a.k].name}</h2><p class="ld-f">${AREA[a.k].fact(a, r)}${was !== undefined && was !== a.you ? html` <b class="${was > a.you ? 'ok' : ''}">Last time you gave away ${was.toFixed(1)} points here, now ${a.you.toFixed(1)}.</b>` : ''}</p>
    ${m ? html`<div class="ex ld-ex"><div><div class="ex-b"></div></div>
      <div class="ex-t"><b class="ex-vs">${fromGame(m)}</b>${exampleMoves(m)}
        <div class="row">${slipped(m) ? html`<button class="btn primary" data-do="win" data-id="${m.id}">${icon('play', 15)} Win it this time</button>` : ''}<button class="btn ${slipped(m) ? '' : 'primary'}" data-do="fix" data-id="${m.id}">${icon('target', 15)} Play the better move</button></div></div></div>` : ''}
    <p class="ld-tip">${icon('bulb', 17)} ${tipFor(a)}</p>`;
}

/* ---------- Openings ---------- */

const as = c => c === 'w' ? 'White' : 'Black';
const short = n => n.split(':')[0];
function openingsPage(root, r) {
  // What he says about an opening needs three games of which he has seen how the opening went.
  const known = r.openings.filter(o => o.after !== null && (o.seen ?? o.n) >= 3), worst = known.slice().sort((a, b) => a.after - b.after)[0];
  const works = known.filter(o => o !== worst && o.after >= .5 && o.score > 50).sort((a, b) => b.n - a.n)[0], praise = works ? `The ${short(works.name)} works for you. ` : '';
  const say = !worst ? 'These are the openings you play most.' : worst.after < .45 ? `${praise}You come out of the ${short(worst.name)} worse.` : `${praise}You come out of your openings well. The points go later.`;
  const tone = o => o.after < .45 ? ['bad', 'Worse'] : o.after > .55 ? ['ok', 'Better'] : ['', 'Level'];
  const card = o => html`<article class="opn">${staticBoard(o.fen, o.color)}<div class="opn-t"><b>${o.name}</b>
      <span class="wdl-bar"><i class="W" style="flex:${o.W || .001}"></i><i class="D" style="flex:${o.D || .001}"></i><i class="L" style="flex:${o.L || .001}"></i></span><small>${[o.W && `${o.W} won`, o.D && `${o.D} drawn`, o.L && `${o.L} lost`].filter(Boolean).join(', ')}</small></div>
    <div class="opn-e">${o.after === null ? '' : html`<span class="scale" role="img" aria-label="${Math.round(o.after * 100)} percent by move 12"><i style="left:${Math.max(4, Math.min(96, o.after * 100))}%" class="${tone(o)[0]}"></i></span><small>${tone(o)[1]} by move 12</small>`}</div>
    ${o.course ? html`<a class="btn sm" href="#opening-${o.course}">${icon('book', 14)} Course</a>` : ''}</article>`;
  reportPage(root, r, 'openings', say, html`<div class="opns">${['w', 'b'].map(c => { const l = r.openings.filter(o => o.color === c); return l.length ? html`<section><h2><span class="side-dot ${c}"></span> As ${as(c)}</h2>${l.map(card)}</section>` : ''; })}</div>`,
    r.fix || r.moments.length ? html`<a class="btn primary xl" href="#coach-fix">Show me the fix ${icon('right', 18)}</a>` : html`<a class="btn primary xl" href="#home">Go to my plan ${icon('right', 18)}</a>`);
}

/* ---------- The first fix ---------- */

function fixPage(root, r) {
  const f = r.fix, more = r.moments.filter(m => m.id !== f?.id).slice(0, 6), b = f?.course ? ctx.catalog.byId.get(f.course) : null;
  const line = b?.opening.lines[f.courseLine];
  const played = f ? `${f.vs ? `Against ${f.vs} you` : 'You'} played ${moveLabel(f.played, f.ply)} here${f.n > 2 ? ', and it keeps happening' : f.n === 2 ? ', and once more in another game' : ''}.` : '';
  const t = f && { bad: f.why, good: f.good, reply: f.falls || f.reply };
  reportPage(root, r, 'fix', f ? 'This is the position I would fix first.' : 'Your openings hold up. Practise these positions from your games.', html`
    ${f ? html`<div class="ex fxp"><div class="fxp-b"><div class="ex-b"></div></div>
      <div class="ex-t"><p class="fxp-w">${played}</p>${exampleMoves(f, t)}
        ${line ? html`<div class="fxp-l">${areaPic('opening', 38)}<span><b>${line.name}</b><small>${b.opening.name}</small></span></div>` : ''}
        <div class="fxp-a">${line ? html`<button class="btn primary xl" data-act="learn">${icon('play', 18)} Learn this line</button><button class="btn" data-act="try">Try the position first</button>` : html`<button class="btn primary xl" data-act="try">${icon('target', 18)} Play the better move</button>`}</div></div></div>` : ''}
    ${more.length ? html`<section class="fxm"><div class="shead"><h2>More from your games</h2><button class="btn sm" data-act="all">${icon('target', 14)} Practise them in a row</button></div>
      <div class="fxm-g">${more.map(m => html`<button class="fxm-c" data-m="${m.id}">${staticBoard(m.fen, m.color)}<span>${areaPic(m.area, 26)}<b>${AREA[m.area].name}</b></span></button>`)}</div></section>` : ''}`,
    html`<a class="btn xl" href="#home">Go to my plan ${icon('right', 18)}</a>`);
  if (f) bindExample($('.fxp', root), $('.ex-b', root), f, t);
  on(root, 'click', '[data-act]', (e, el) => {
    if (el.dataset.act === 'learn') learnLine(b, f.courseLine, '#home');
    if (el.dataset.act === 'try') fixPosition(f, '#coach-fix');
    if (el.dataset.act === 'all') work(more, '#coach-fix');
  });
  on(root, 'click', '[data-m]', (e, el) => work([more.find(m => m.id === el.dataset.m)], '#coach-fix'));
}
