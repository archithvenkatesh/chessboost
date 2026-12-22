/**
 * My games: import from Chess.com (or PGN) and turn the games into an opening report.
 *   Report      the verdict, the positions that cost most, every opening with its results, courses that fit
 *   Mistakes    every costly opening move: your courses say so, or Stockfish does (core/report.js)
 *   Your moves  your own opening tree on a board (ui/gametree.js)
 *   Games       every game as a board, with the move that mattered
 * Stockfish scores the openings in the background (core/scan.js); scores are saved in this browser.
 */
import * as store from '../core/store.js';
import { Chess, parsePGN } from '../core/engine.js';
import { analyseGames } from '../core/insights.js';
import { verdict, openingReport, outcome, band, gameLine, dateKey } from '../core/report.js';
import { scanGames } from '../core/scan.js';
import { available, analyse } from '../core/stockfish.js';
import { lookup } from '../core/explorer.js';
import { fetchRecentGames, ChessComError } from '../core/chesscom.js';
import { moveLabel, buildBook, uci } from '../core/repertoire.js';
import { ctx, paywall, allBuilt, introFen, startedOpenings } from '../app.js';
import { html, mount, on, $, $$ } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { staticBoard, createBoard, arrowFor, ringOn } from '../ui/board.js';
import { createEvalBar } from '../ui/evalbar.js';
import { evals, currentFixes, fixCard, practise, whyBad, whyGood } from '../ui/fixes.js';
import { treeTab } from '../ui/gametree.js';
import { dropdown, bindDropdown } from '../ui/controls.js';
import { fetchAvatar } from '../ui/topbar.js';
import { chesscomMark } from './home.js';

const FREE_GAMES = 50, PRO_GAMES = 300, FREE_MISTAKES = 6;
const GF = { tc: 'all', color: 'both', res: 'all' }; // game filters
const TC = { bullet: ['bolt', 'Bullet'], blitz: ['flame', 'Blitz'], rapid: ['clock', 'Rapid'], daily: ['calendar', 'Daily'] };
const RES = { W: 'Won', L: 'Lost', D: 'Draw', '-': 'Unfinished' };

/** "MagnusCarlsen", "@magnuscarlsen" or a Chess.com profile link all give the username. */
export function cleanUsername(v) {
  const t = String(v || '').trim();
  const m = /chess\.com\/(?:member|stats\/[a-z]+(?:\/[a-z]+)?|games\/archive)\/([A-Za-z0-9_-]+)/i.exec(t);
  return (m ? m[1] : t.replace(/^@/, '').replace(/[/?#].*$/, '')).trim();
}

export function gamesView(root) {
  const s = store.get(), user = s.profile.chesscom;
  mount(root, html`<div class="page games2">
    <div id="gtop"></div>
    <div id="ustatus" aria-live="polite"></div>
    <div id="results"></div>
    <input id="pgnfile" type="file" accept=".pgn,.txt" hidden>
    <div class="dropveil" id="dropveil" hidden><div>${icon('upload', 34)}<b>Drop your PGN file</b><span>Chess.com and Lichess exports both work</span></div></div>
  </div>`);
  const status = v => mount($('#ustatus', root), v || '');

  function top() {
    const u = store.get().profile.chesscom, A = ctx.analysis;
    if (A || u) {
      const av = store.get().profile.avatar;
      mount($('#gtop', root), html`<header class="gx-bar">
        <div class="gx-me">${av ? html`<img src="${av}" alt="" referrerpolicy="no-referrer">` : html`<span>${(A?.src.user || u || '?').slice(0, 1).toUpperCase()}</span>`}
          <div><h1 class="h2">${A?.sample ? 'Sample games' : (A?.src.user || u)}</h1><p class="muted small">${A ? A.sample ? 'Made-up demo data' : 'Your recent games' : 'Chess.com'}</p></div></div>
        <div class="row">
          <button class="btn sm" data-act="refresh" ${u && !A?.sample ? '' : 'hidden'}>${icon('refresh', 15)} Refresh</button>
          <button class="btn sm" data-act="pgnopen">${icon('upload', 15)} PGN</button>
          <button class="btn sm" data-act="change">${icon('user', 15)} ${u ? 'Change player' : 'Use my games'}</button>
        </div>
      </header>`);
    } else connectScreen();
  }

  // The first screen: one big username box, a drop zone for PGN files, and a picture of what you get.
  function connectScreen() {
    mount($('#gtop', root), html`<section class="gx-hero">
      <div class="gx-copy">
        <span class="eyebrow">${icon('chart', 15)} My games</span>
        <h1 class="h1">See your openings in your own games</h1>
        <p class="lede">Stockfish goes through your openings, finds the moves that keep costing you, and turns each one into a position you can practise.</p>
        <form id="uform" class="gx-form">
          <label class="gx-field">${chesscomMark()}<input id="uname" type="text" autocomplete="off" spellcheck="false" placeholder="Chess.com username or link" aria-label="Chess.com username or profile link"></label>
          <button class="btn primary lg" type="submit">Show my games ${icon('right', 16)}</button>
        </form>
        <p class="muted small">No password and no sign-in: Chess.com games are public. We read your most recent ones.</p>
        <button class="gx-drop" type="button" data-act="pick" id="dropzone">${icon('upload', 22)}<span><b>Drop a PGN file here</b><small>or click to choose one. Lichess and Chess.com exports both work.</small></span></button>
        <button class="linkbtn" data-act="sample">Or try it with sample games ${icon('right', 13)}</button>
      </div>
      <div class="gx-art" aria-hidden="true">${fan()}</div>
    </section>
    <section class="gx-feats">
      <div>${icon('target', 20)}<b>The mistakes you repeat</b><p>The opening moves that cost you the most, in any opening, with the reason and the better move.</p></div>
      <div>${icon('compass', 20)}<b>Your own opening tree</b><p>Walk through everything you play on a board and see where your results drop.</p></div>
      <div>${icon('check', 20)}<b>See them fixed</b><p>Practise a position, play on, and the report shows when you get it right in a real game.</p></div>
    </section>`);
    $('#uname', root)?.focus();
  }

  const run = (pgn, user, sample) => {
    const raw = parsePGN(pgn);
    const A = runAnalysis({ raw, user, sample });
    if (!A.allCount) return status(html`<div class="notice">${icon('alert', 16)} No games found for <b>${user || 'that player'}</b>. The username must match the White or Black name in the games.</div>`);
    status(''); ui.tab = 'report'; ui.tree = { color: 'w', sans: [] }; top(); results(root);
  };
  async function load(u) {
    status(html`<div class="gx-load"><div class="loading-bar"><i></i></div><p class="muted small">Fetching ${u}'s games from Chess.com…</p></div>${skeleton()}`);
    try {
      const max = store.get().pro ? PRO_GAMES : FREE_GAMES;
      const pgn = await fetchRecentGames(u, { max, onProgress: n => { const b = $('.gx-load i', root); if (b) b.style.width = Math.min(100, n / max * 100) + '%'; } });
      if (!pgn) status(html`<div class="notice">No standard games found for <b>${u}</b>.</div>`); else run(pgn, u, false);
    } catch (err) {
      status(html`<div class="notice gx-err">${icon('alert', 16)} <span>${err instanceof ChessComError && err.code !== 'network' ? err.message : 'Could not reach Chess.com from this page. In a preview, outside requests are blocked; on the live site this works.'}</span>
        <span class="row"><button class="btn sm" data-act="retry">Try again</button><button class="btn sm" data-act="pick">${icon('upload', 14)} Use a PGN file</button><button class="btn sm" data-act="sample">Sample games</button></span></div>`);
    }
  }
  const connect = u => {
    u = cleanUsername(u); if (!u) return;
    if (store.get().profile.chesscom !== u) { store.update(x => { x.profile.chesscom = u; x.profile.avatar = ''; }); fetchAvatar(u); }
    ctx.analysis = null; top(); load(u);
  };
  const readFile = f => f && f.text().then(t => { const u = store.get().profile.chesscom || inferUserName(t); run(t, u, false); });

  root.addEventListener('submit', e => { if (e.target.id === 'uform') { e.preventDefault(); connect($('#uname', root).value); } });
  on(root, 'click', '[data-act]', async (e, el) => {
    const a = el.dataset.act;
    if (a === 'sample') { const pgn = await (await fetch('content/samples/sample-games.pgn')).text(); run(pgn, 'sample_player', true); }
    if (a === 'pick' || a === 'pgnopen') $('#pgnfile', root).click();
    if (a === 'retry' || a === 'refresh') load(store.get().profile.chesscom);
    if (a === 'change') { ctx.analysis = null; store.update(x => { x.profile.chesscom = ''; x.profile.avatar = ''; }); mount($('#results', root), ''); status(''); top(); }
  });
  $('#pgnfile', root).addEventListener('change', e => readFile(e.target.files[0]));
  // Drag a PGN file anywhere on the page.
  const veil = $('#dropveil', root);
  let depth = 0;
  root.addEventListener('dragenter', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { depth++; veil.hidden = false; e.preventDefault(); } });
  root.addEventListener('dragover', e => { if (!veil.hidden) e.preventDefault(); });
  root.addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; veil.hidden = true; } });
  root.addEventListener('drop', e => { e.preventDefault(); depth = 0; veil.hidden = true; readFile(e.dataTransfer.files[0]); });

  top();
  if (ctx.analysis) results(root);
  else if (user) load(user);
}

/** The most frequent player name in a PGN, so a dropped file works without typing a username. */
function inferUserName(pgn) {
  const n = new Map();
  for (const m of pgn.matchAll(/\[(?:White|Black) "([^"]+)"\]/g)) n.set(m[1], (n.get(m[1]) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
}

/** Three tilted boards with a result badge and arrows: the picture on the first screen. */
function fan() {
  const P = [
    ['r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R w KQkq - 1 5', 'w', 'L', ['d1b3', 'd2d3']],
    ['rnbqkb1r/pp2pppp/3p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R b KQkq - 2 5', 'b', 'W', ['h7h6', 'a7a6']],
    ['rnbqkbnr/pp3ppp/4p3/2ppP3/3P4/2P5/PP3PPP/RNBQKBNR b KQkq - 0 4', 'b', 'W', ['g8e7', 'b8c6']],
  ];
  return html`<div class="fan">${P.map(([f, o, r, [bad, good]], i) => html`<div class="fan-c f${i}">${staticBoard(f, o, 'thumb', [arrowFor(bad, 'r'), arrowFor(good, 'g')])}<span class="res ${r}">${RES[r]}</span></div>`)}</div>`;
}
const skeleton = () => html`<div class="ggrid2 skel">${Array.from({ length: 8 }, () => html`<div class="gcard2"><div class="sk-board"></div><div class="sk-l"></div><div class="sk-l s"></div></div>`)}</div>`;

/** Runs the analysis with the current filters and stores it (with the raw games, so filters can re-run it). */
function runAnalysis(src) {
  const ids = checkIds();
  const sel = ids ? allBuilt().filter(b => ids.has(b.opening.id)) : null;
  const books = sel ? { w: buildBook(sel, 'w'), b: buildBook(sel, 'b') } : ctx.catalog.books;
  const A = analyseGames(src.raw, src.user, books, ctx.names);
  // Against every course too, so an opening outside the selection can point to the course that covers it.
  A.full = new Map((sel ? analyseGames(src.raw, src.user, ctx.catalog.books, ctx.names).games : A.games).map(g => [g.headers, g]));
  const all = A.games;
  A.games = all.filter(g => (GF.tc === 'all' || g.tc === GF.tc) && (GF.color === 'both' || g.color === GF.color) && (GF.res === 'all' || g.res === GF.res));
  const keep = new Set(A.games.map(g => g.headers));
  A.deviations = A.deviations.map(d => ({ ...d, games: d.games.filter(h => keep.has(h)) })).filter(d => d.games.length).sort((a, b) => b.games.length - a.games.length);
  A.allCount = all.length; A.tcs = [...new Set(all.map(g => g.tc))]; A.all = all;
  A.src = src; A.sample = src.sample;
  ctx.analysis = A;
  return A;
}

/** The courses My games checks against (null = all of them). */
function checkIds() { const c = store.get().gamesCheck; return c && c.length ? new Set(c.filter(id => ctx.catalog.byId.has(id))) : null; }
const coverOf = (A, g) => { const f = A.full?.get(g.headers); return f && f.openingId && f.status !== 'other' ? ctx.catalog.byId.get(f.openingId) : null; };

/** Sheet to choose the courses My games checks against. */
function openCheck(onDone) {
  const pw = document.getElementById('paywall'), cur = checkIds(), starred = store.get().starred || [];
  const pick = new Set(cur || allBuilt().map(b => b.opening.id));
  const tile = b => html`<button class="ck-t" data-ck="${b.opening.id}" aria-pressed="${pick.has(b.opening.id)}"><span class="ck-box">${icon('check', 13)}</span><span><b>${b.opening.name}</b><small>${b.opening.family}</small></span></button>`;
  const side = s => allBuilt().filter(b => b.opening.side === s).sort((a, b) => a.opening.popularity - b.opening.popularity);
  mount(pw, html`<div class="sheet ck-sheet" role="dialog" aria-modal="true" aria-labelledby="cktitle">
    <button class="iconbtn close" data-act="close" aria-label="Close">${icon('x', 18)}</button>
    <h2 class="h2" id="cktitle">Check my games against</h2>
    <p class="muted">Pick the openings you play. Each game is compared with these courses only, so you see exactly where you left your own repertoire.</p>
    <div class="ck-quick"><button class="btn sm" data-q="all">All courses</button>${starred.length ? html`<button class="btn sm" data-q="mine">${icon('star', 13)} My repertoire</button>` : ''}<button class="btn sm ghost" data-q="none">Clear</button></div>
    <h3 class="h3">As White</h3><div class="ck-grid">${side('w').map(tile)}</div>
    <h3 class="h3">As Black</h3><div class="ck-grid">${side('b').map(tile)}</div>
    <div class="ck-foot"><button class="btn primary lg" data-act="ckdone">Check my games</button></div>
  </div>`);
  pw.hidden = false;
  const sync = () => $$('[data-ck]', pw).forEach(t => t.setAttribute('aria-pressed', pick.has(t.dataset.ck)));
  pw.onclick = e => {
    const t = e.target.closest('[data-ck],[data-q],[data-act]');
    if (!t && e.target === pw) { pw.hidden = true; return; }
    if (!t) return;
    if (t.dataset.ck) { pick.has(t.dataset.ck) ? pick.delete(t.dataset.ck) : pick.add(t.dataset.ck); sync(); }
    if (t.dataset.q) { pick.clear(); (t.dataset.q === 'all' ? allBuilt().map(b => b.opening.id) : t.dataset.q === 'mine' ? starred : []).forEach(id => pick.add(id)); sync(); }
    if (t.dataset.act === 'close') pw.hidden = true;
    if (t.dataset.act === 'ckdone') {
      if (!pick.size) return toastNone(pw);
      const all = pick.size === allBuilt().length;
      store.update(s => { s.gamesCheck = all ? null : [...pick]; });
      pw.hidden = true; onDone();
    }
  };
}
function toastNone(pw) { const f = $('.ck-foot', pw); if (!$('.err', f)) f.insertAdjacentHTML('afterbegin', '<span class="err small">Pick at least one opening.</span>'); }
function checkLabel() {
  const ids = checkIds();
  if (!ids) return 'All courses';
  const names = [...ids].map(id => ctx.catalog.byId.get(id).opening.name);
  return names.length <= 2 ? names.join(' and ') : `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;
}

function fenAfter(moves, n) { const c = new Chess(); for (let i = 0; i < n && i < moves.length; i++) if (!c.move(moves[i])) break; return c.fen(); }
const dateOf = g => (g.headers.Date || g.headers.UTCDate || '').replace(/\./g, '-').replace(/-\?\?/g, '');
const slugOf = n => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['\u2019]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const bar = t => html`<span class="wdl-bar sm"><i class="W" style="flex:${t.W || 0.001}"></i><i class="D" style="flex:${t.D || 0.001}"></i><i class="L" style="flex:${t.L || 0.001}"></i></span>`;
const BAND = { better: ['Better after the opening', 'ok'], level: ['Level after the opening', ''], worse: ['Worse after the opening', 'bad'], unknown: ['', ''] };
const courseOf = A => g => g.openingId && g.status !== 'other' ? ctx.catalog.byId.get(g.openingId) : coverOf(A, g);

/* ---------- the engine scan ---------- */

const scan = { src: null, state: 'idle', at: 0, token: 0 };
/** Scores the opening of the newest games with the explorer data and Stockfish, a few at a time. */
async function startScan(A, live, step) {
  scan.step = step; // the newest render gets the updates
  const onStep = quiet => scan.step(quiet);
  if (scan.src === A.src && (scan.state === 'done' || scan.state === 'running' && scan.live())) return;
  const my = ++scan.token; Object.assign(scan, { src: A.src, state: 'running', at: 0, live }); step(true);
  if (!(await available())) { if (my === scan.token) { scan.state = 'off'; onStep(); } return; }
  const games = [...A.all].sort((a, b) => dateKey(b).localeCompare(dateKey(a))).slice(0, 100), E = evals();
  let shown = 0;
  const ok = await scanGames(games, {
    evals: E,
    engine: async (fen, deep) => { const r = await analyse(fen, deep ? { depth: 17, movetime: 1500 } : { depth: 12, movetime: 300 }); return r && { cp: r.cp, best: r.bestUci }; },
    lookup: async fen => { const x = await lookup(fen); if (!x || x.cp === null || !x.best) return null; const c = new Chess(fen), m = c.move(x.best); return m ? { cp: x.cp, best: uci(m) } : null; },
    stopped: () => my !== scan.token || !live(),
    onProgress: p => { scan.at = p; if (p - shown >= 0.2 || p === 1) { shown = p; store.saveEvals(E); onStep(); } else onStep(true); },
  });
  if (my !== scan.token) return;
  scan.state = ok ? 'done' : 'idle'; store.saveEvals(E);
  if (live()) onStep();
}

/* ---------- the results page ---------- */

const TABS = [['report', 'Report', 'chart'], ['fix', 'Mistakes', 'target'], ['tree', 'Your moves', 'compass'], ['games', 'Games', 'grid']];
const ui = { tab: 'report', fix: 'open', more: { w: false, b: false }, tree: { color: 'w', sans: [] } };

function results(root) {
  const A = ctx.analysis, out = $('#results', root);
  if (!A || !A.src) return; // analysis from an older version of the page
  const chip = (key, v, label, ic) => html`<button class="chip" data-gf="${key}:${v}" aria-pressed="${GF[key] === v}">${ic ? icon(ic, 14) : ''}${label}</button>`;
  mount(out, html`
    <nav class="gx-tabs" aria-label="My games">${TABS.map(([k, l, ic]) => html`<button data-tab="${k}" aria-pressed="${ui.tab === k}">${icon(ic, 17)}<span>${l}</span></button>`)}</nav>
    <div class="gx-tools">
      <div class="chips" role="group" aria-label="Time control">${chip('tc', 'all', 'All')}${['bullet', 'blitz', 'rapid', 'daily'].filter(t => A.tcs.includes(t)).map(t => chip('tc', t, TC[t][1], TC[t][0]))}</div>
      <span class="gx-sep"></span>
      ${dropdown({ id: 'gfres', label: 'Result', value: GF.res, options: [['all', 'Any'], ['W', 'Won'], ['L', 'Lost'], ['D', 'Drawn']] })}
      ${dropdown({ id: 'gfcolor', label: 'Colour', value: GF.color, options: [['both', 'Both'], ['w', 'White'], ['b', 'Black']] })}
      <button class="gx-check" data-act="check">${icon('book', 15)}<span><small>Checking against</small><b>${checkLabel()}</b></span>${icon('down', 15)}</button>
    </div>
    <div id="gscan"></div>
    <div id="gview"></div>
    <div id="gtab"></div>`);
  const tabEl = $('#gtab', out);
  let fixes = [];
  const again = () => { runAnalysis(A.src); results(root); };
  const live = () => out.isConnected && ctx.analysis?.src === A.src;

  function scanBar() {
    const r = scan.src === A.src ? scan.state : 'idle';
    mount($('#gscan', out), r === 'running' ? html`<div class="gx-scan"><span class="spin"></span><span><b>Stockfish is checking your openings</b><small>Results appear as it goes. You can keep using the page.</small></span><div class="loading-bar"><i style="width:${Math.round(scan.at * 100)}%"></i></div></div>`
      : r === 'off' ? html`<p class="notice">${icon('alert', 16)} Stockfish could not start in this browser, so the report only compares your games with your courses.</p>` : '');
  }
  function draw() {
    fixes = currentFixes();
    $$('[data-tab]', out).forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === ui.tab));
    scanBar(); tabEl.onclick = null;
    if (!A.games.length) return mount(tabEl, html`<div class="empty"><p class="muted">No games match these filters.</p><button class="btn sm" data-act="clearf">Clear filters</button></div>`);
    if (ui.tab === 'report') mount(tabEl, report());
    if (ui.tab === 'fix') mount(tabEl, fixTab());
    if (ui.tab === 'games') mount(tabEl, html`<div class="ggrid2">${A.games.map(gameCard)}</div>`);
    if (ui.tab === 'tree') treeTab(tabEl, A.games, openFrom, ui.tree);
  }
  const lockedAt = (f, i) => !store.get().pro && i >= FREE_MISTAKES;
  const openFixes = () => fixes.filter(f => f.state !== 'fixed' && f.severity !== 'fine');

  /* Report: the verdict, what to fix first, every opening with its results, and courses that fit. */
  function report() {
    const v = verdict(A.games, evals()), top = openFixes().slice(0, 3), rep = openingReport(A.games, evals(), courseOf(A)), fixed = fixes.filter(f => f.state === 'fixed').slice(0, 4);
    if (v.tone === 'unknown' && scan.src === A.src && scan.state === 'running') v.text = 'Stockfish is going through your games. The picture gets clearer as it goes.';
    const side = s => s.score === null ? '' : html`<button class="vd-side" data-side="${s.color}"><span class="vd-top"><span class="side-dot ${s.color}"></span>As ${s.color === 'w' ? 'White' : 'Black'}</span>
      <b class="${s.score < 45 ? 'hot' : ''}">${s.score}%</b><small>of the points</small>${bar(s)}
      ${s.band !== 'unknown' ? html`<span class="bandp ${BAND[s.band][1]}">${BAND[s.band][0]}</span>` : ''}</button>`;
    const learn = rep.filter(o => o.course && !startedOpenings().includes(o.course)).sort((a, b) => b.n * (110 - (b.score ?? 50)) - a.n * (110 - (a.score ?? 50))).filter((o, i, a) => a.findIndex(x => x.course === o.course) === i).slice(0, 3);
    return html`
      <section class="vd ${v.tone}"><div class="vd-t"><span class="eyebrow">${icon('chart', 15)} Your openings</span><h2 class="h1">${v.title}</h2><p class="lede">${v.text}</p>
        ${top.length ? html`<button class="btn primary lg" data-act="practise">${icon('target', 17)} Practise my mistakes</button>` : html`<button class="btn lg" data-tab="tree">${icon('compass', 17)} Browse your moves</button>`}</div>
        <div class="vd-sides">${side(v.w)}${side(v.b)}</div></section>
      ${top.length ? html`<section class="section"><div class="shead"><h2 class="h2">Fix these first</h2><button class="linkbtn" data-tab="fix">See all ${icon('right', 13)}</button></div><div class="fx-grid">${top.map(f => fixCard(f, fixes.indexOf(f)))}</div></section>` : ''}
      ${fixed.length ? html`<section class="section"><div class="shead"><h2 class="h2">Fixed in your later games</h2><span class="muted small">You got these wrong before and right since.</span></div><div class="fxd">${fixed.map(f => html`<button data-fix="${fixes.indexOf(f)}"><span data-fx="open">${staticBoard(f.fen, f.color, 'thumb', [arrowFor(f.best, 'g')])}<b>${icon('check', 14)} ${moveLabel(f.bestSan, f.ply)}</b></span></button>`)}</div></section>` : ''}
      <section class="section"><div class="shead"><h2 class="h2">Opening by opening</h2><span class="muted small">Most played first. The bar shows won, drawn and lost.</span></div>
        <div class="orep">${['w', 'b'].map(c => { const all = rep.filter(o => o.color === c), list = ui.more[c] ? all : all.slice(0, 5); return all.length ? html`<div class="or-col"><h3 class="h3"><span class="side-dot ${c}"></span> As ${c === 'w' ? 'White' : 'Black'}</h3>${list.map(o => orRow(o, rep.indexOf(o)))}${all.length > list.length ? html`<button class="btn sm ghost" data-more="${c}">Show the rest ${icon('down', 14)}</button>` : ''}</div>` : ''; })}</div></section>
      ${learn.length ? html`<section class="section"><div class="shead"><h2 class="h2">Courses that fit your games</h2><span class="muted small">Openings you already reach, but have not studied here.</span></div>
        <div class="gx-opgrid">${learn.map(o => html`<a class="opcard" href="#opening-${o.course.opening.id}">${staticBoard(introFen(o.course), o.color, 'thumb')}<span class="opc-t"><b>${o.course.opening.name}</b><small>${o.score !== null && o.score < 45 ? `You reach it as ${o.color === 'w' ? 'White' : 'Black'} and score ${o.score}%` : `You already play into it as ${o.color === 'w' ? 'White' : 'Black'}`}</small><span class="btn sm primary">${icon('play', 13)} Start the course</span></span></a>`)}</div></section>` : ''}`;
  }
  function orRow(o, k) {
    const g = o.games[0], e = ctx.names && (ctx.names.bySlug.get(slugOf(o.name)) || (g.named && ctx.names.bySlug.get(g.named.slug))), [bl, bt] = BAND[o.band];
    return html`<div class="or-row"><button class="or-b" data-or="${k}" aria-label="Your moves in the ${o.name}">${staticBoard(e ? fenAfter(e.moves, e.moves.length) : fenAfter(g.moves, 6), o.color, 'thumb')}</button>
      <div class="or-t"><button class="or-n" data-or="${k}">${o.name}</button><div class="or-s">${bar(o)}<b class="${o.score !== null && o.score < 45 ? 'hot' : ''}">${o.score === null ? '–' : o.score + '%'}</b></div>
        ${bl ? html`<small class="bandt ${bt}">${bl}</small>` : ''}</div>
      ${o.course ? html`<a class="btn sm" href="#opening-${o.course.opening.id}">${icon('book', 14)} Course</a>` : e ? html`<a class="btn sm ghost" href="#lib-${e.slug}">Explore</a>` : ''}</div>`;
  }

  /* Mistakes: every position to fix, by state. */
  function fixTab() {
    const groups = { open: fixes.filter(f => f.state === 'open' && f.severity !== 'fine'), practised: fixes.filter(f => f.state === 'practised'), fixed: fixes.filter(f => f.state === 'fixed'), fine: fixes.filter(f => f.severity === 'fine' && f.state === 'open') };
    const list = groups[ui.fix] || [];
    const empty = { open: scan.state === 'running' ? 'Nothing found yet. Stockfish is still looking.' : 'No costly opening moves in these games.', practised: 'Positions you practise to a clean finish move here.', fixed: 'When you get a position right in a later game, it moves here.', fine: 'You followed your courses, or left them only by mistake.' };
    return html`<div class="g-bar"><div class="seg" role="group" aria-label="Show">${[['open', 'To fix'], ['practised', 'Practised'], ['fixed', 'Fixed'], ['fine', 'Other choices']].map(([k, l]) => html`<button data-fstate="${k}" aria-pressed="${ui.fix === k}">${l}</button>`)}</div>
        ${ui.fix === 'open' && list.length ? html`<button class="btn primary" data-act="practise">${icon('target', 16)} Practise them in a row</button>` : ''}</div>
      ${ui.fix === 'fine' && list.length ? html`<p class="muted">Good moves that differ from your courses. Nothing to fix, but your course lines stop helping from there.</p>` : ''}
      ${list.length ? html`<div class="fx-grid">${list.slice(0, 30).map((f, i) => fixCard(f, fixes.indexOf(f), { locked: lockedAt(f, i) }))}</div>` : html`<div class="empty"><p class="muted">${empty[ui.fix]}</p></div>`}`;
  }

  /* Games: every game as a board, set at the move that mattered. */
  function gameCard(g, i) {
    const f = fixes.find(x => x.games.includes(g) && x.severity !== 'fine'), k = f ? openFixes().indexOf(f) : -1, lock = f && k >= 0 && lockedAt(f, k);
    const opp = g.color === 'w' ? g.headers.BlackElo : g.headers.WhiteElo, tc = TC[g.tc];
    const L = gameLine(g), board = f ? staticBoard(f.fen, g.color, 'thumb', lock ? [] : [arrowFor(f.uci, 'r'), arrowFor(f.best, 'g')]) : staticBoard(L[Math.min(L.length - 1, Math.max(g.inBook, 12))].fen, g.color, 'thumb');
    const o = outcome(g, evals()), [bl, bt] = BAND[band(o)];
    return html`<button class="gcard2" data-g="${i}">
      <div class="gc-board">${board}<span class="res ${g.res}">${RES[g.res] || g.res}</span></div>
      <div class="gc-meta">
        <div class="gc-who"><span class="side-dot ${g.color}"></span><b>${g.opponent}</b>${opp ? html`<span class="muted">(${opp})</span>` : ''}</div>
        <div class="gc-sub">${tc ? html`<span>${icon(tc[0], 12)} ${tc[1]}</span>` : ''}${dateOf(g) ? html`<span>${dateOf(g)}</span>` : ''}</div>
        <div class="gc-open" title="${g.named?.name || g.opening}">${g.named?.name || g.opening}</div>
        ${lock ? html`<span class="gc-foot">${icon('lock', 13)} Pro shows this mistake</span>`
          : f ? html`<span class="gc-foot gc-dev"><span><i class="dot-r"></i>You played <b>${moveLabel(f.played, f.ply)}</b></span><span><i class="dot-g"></i>Better is <b>${moveLabel(f.bestSan, f.ply)}</b></span></span>`
          : html`<span class="gc-foot ${bt === 'ok' ? 'okc' : 'muted'}">${bl || (g.inBook && g.status !== 'other' ? 'Followed your course' : 'No opening mistake found')}</span>`}
      </div></button>`;
  }
  const openFrom = g => { const i = A.games.indexOf(g); openGame(out, A, g, fixes, () => A.games[(i + 1) % A.games.length], openFrom); };

  bindDropdown(out, 'gfcolor', v => { GF.color = v; again(); });
  bindDropdown(out, 'gfres', v => { GF.res = v; again(); });
  // One listener per render of the results: `out` keeps its handlers between renders, so set, not add.
  out.onclick = e => {
    const t = e.target.closest('[data-tab],[data-act],[data-gf],[data-fx],[data-g],[data-or],[data-more],[data-fstate],[data-side]'); if (!t || t.closest('#gview')) return;
    const d = t.dataset;
    if (d.tab) { ui.tab = d.tab; mount($('#gview', out), ''); draw(); return void out.scrollIntoView({ block: 'nearest' }); }
    if (d.gf) { const [k, v] = d.gf.split(':'); GF[k] = v; return again(); }
    if (d.fstate) { ui.fix = d.fstate; return draw(); }
    if (d.more) { ui.more[d.more] = true; return draw(); }
    if (d.side) { ui.tab = 'tree'; ui.tree = { color: d.side, sans: [] }; return draw(); }
    if (d.g) return openFrom(A.games[+d.g]);
    if (d.or) { // the opening in "Your moves", at the point where its name starts
      const o = openingReport(A.games, evals(), courseOf(A))[+d.or], g = o.games[0];
      ui.tab = 'tree'; ui.tree = { color: o.color, sans: gameLine(g).slice(0, Math.min(g.named?.ply || 4, g.moves.length)).map(p => p.san).filter(Boolean) }; draw(); return void tabEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (d.fx) {
      const f = fixes[+t.closest('[data-fix]').dataset.fix];
      if (t.closest('.locked')) return paywall('Free shows the positions that cost you the most. Pro shows every one, over a longer history of games.');
      return d.fx === 'go' ? practise([f]) : openFrom(f.games[0]);
    }
    if (d.act === 'check') return openCheck(again);
    if (d.act === 'clearf') { Object.assign(GF, { tc: 'all', color: 'both', res: 'all' }); return again(); }
    if (d.act === 'practise') { const open = fixes.filter(f => f.state === 'open' && f.severity !== 'fine'), list = open.length ? open : openFixes(); t.disabled = true; return practise(store.get().pro ? list : list.slice(0, FREE_MISTAKES)); }
  };
  draw();
  startScan(A, live, quiet => {
    if (!live()) return;
    // Redraw the report as scores arrive, but never under the player's hands.
    if (quiet || ui.tab === 'tree' || $('#gview', out).childElementCount) return scanBar();
    draw();
  });
}

/** The opening's evaluation as a small graph: above the middle the player is better. */
function evalGraph(g, ply) {
  const L = gameLine(g), E = evals(), sg = g.color === 'w' ? 1 : -1, pts = L.map((p, i) => i === 0 ? 0 : E.has(p.id) ? sg * Math.max(-500, Math.min(500, E.get(p.id).cp)) : null);
  if (pts.filter(x => x !== null).length < 6) return '';
  const X = i => i / (L.length - 1) * 300, Y = v => 32 - v / 500 * 28, seq = pts.map((v, i) => v === null ? null : [X(i), Y(v)]).filter(Boolean);
  return html`<div class="evg"><div class="evg-h"><span>Better</span><span>Worse</span></div><svg viewBox="0 0 300 64" preserveAspectRatio="none" role="img" aria-label="How the opening went for you"><path class="a" d="M${seq[0][0]} 32 ${seq.map(p => `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')} L${seq.at(-1)[0]} 32Z"/><line x1="0" x2="300" y1="32" y2="32"/><polyline points="${seq.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ')}"/>
    ${L.map((p, i) => i && pts[i] !== null ? html`<rect data-ply="${i}" class="${i === ply ? 'cur' : ''}" x="${X(i) - 150 / (L.length - 1)}" y="0" width="${300 / (L.length - 1)}" height="64"/>` : '')}</svg></div>`;
}

/**
 * The game view: the whole game on a board with the engine bar, the opening as a graph, and the move that
 * mattered: what was played, what is better and why, and how the course goes on from there.
 */
function openGame(out, A, g, fixes, nextOf, open) {
  const box = $('#gview', out), f = fixes.find(x => x.games.includes(g) && x.severity !== 'fine') || fixes.find(x => x.games.includes(g));
  const open6 = fixes.filter(x => x.state !== 'fixed' && x.severity !== 'fine');
  if (f && !store.get().pro && open6.indexOf(f) >= FREE_MISTAKES) return paywall('Free shows the positions that cost you the most. Pro shows every one, over a longer history of games.');
  const dev = f ? f.ply : -1, book = f?.kind === 'course' ? f.ply : g.inBook, e = f?.kind === 'course' ? f.d.expected[0] : null;
  const fens = [new Chess().fen()], ucis = [null], c = new Chess();
  for (const san of g.moves) { const mv = c.move(san); if (!mv) break; fens.push(c.fen()); ucis.push(uci(mv)); }
  const n = fens.length - 1, key = x => x.split(' ').slice(0, 4).join(' ');
  // The course continuation from the position, from the first line that reaches it.
  let cont = [];
  if (e) { const b = ctx.catalog.byId.get(e.opening.id), plies = b.lines[[...e.edge.lines][0]].plies, k = plies.findIndex(p => key(p.fen) === key(e.node.fen)); if (k >= 0) cont = plies.slice(k, k + 12); }
  const S = { ply: f ? dev : Math.min(Math.max(book, 0), n), mode: 'game', ci: 0 }, cover = courseOf(A)(g), [bl, bt] = BAND[band(outcome(g, evals()))];

  mount(box, html`<section class="gv card gv2">
    <div class="gv-board"><div class="boardrow"><div id="gvev"></div><div class="boardwrap"><div id="gvb"></div></div></div>
      <div class="gv-nav"><button class="iconbtn" data-gv="first" aria-label="Start">${icon('first', 18)}</button><button class="iconbtn" data-gv="prev" aria-label="Back">${icon('left', 18)}</button><button class="iconbtn" data-gv="next1" aria-label="Forward">${icon('right', 18)}</button><button class="iconbtn" data-gv="last" aria-label="End">${icon('last', 18)}</button>${f ? html`<button class="btn sm" data-gv="dev">${icon('flag', 14)} The move that mattered</button>` : ''}</div>
    </div>
    <div class="gv-panel">
      <div class="row between"><span class="gv-title"><span class="res ${g.res}">${RES[g.res] || g.res}</span> vs <b>${g.opponent}</b> <span class="muted small">${dateOf(g)}</span></span><button class="iconbtn" data-gv="close" aria-label="Close">${icon('x', 18)}</button></div>
      <p class="muted small">${g.named ? html`<a class="gv-name" href="#lib-${g.named.slug}">${g.named.name}</a>` : g.opening}${TC[g.tc] ? ` · ${TC[g.tc][1]}` : ''}</p>
      <div id="gvg"></div>
      <div class="gv-moves mono" id="gvm"></div>
      ${f ? html`<div class="prep">
        <div class="prep-row bad"><span class="mv bad">${moveLabel(f.played, f.ply)}</span><span>${whyBad(f)}</span></div>
        <div class="prep-row good"><span class="mv good">${moveLabel(f.bestSan, f.ply)}</span><span>${whyGood(f)}</span></div>
        ${cont.length > 1 ? html`<div class="prep-cont"><span class="muted small">Your course goes on</span><div class="mono">${cont.map((p, i) => html`<button class="mv-b ${p.by === g.color ? 'me' : ''}" data-ci="${i + 1}">${i === 0 || (f.ply + i) % 2 === 0 ? `${Math.floor((f.ply + i) / 2) + 1}${(f.ply + i) % 2 ? '...' : '.'}` : ''}${p.san}</button>`)}</div>
          <button class="btn sm" data-gv="playcourse">${icon('play', 14)} Play the course moves</button></div>` : ''}
      </div>` : html`<div class="coach good"><div class="who">No opening mistake found</div><div class="msg">${bt === 'ok' ? 'You came out of the opening with the better position.' : g.status === 'them' ? `Your opponent left your course with ${moveLabel(g.moves[g.at], g.at)}, and you handled it.` : 'You played the opening soundly.'}</div></div>`}
      <div class="row gv-acts">
        ${f ? html`<button class="btn primary lg" data-gv="try">${icon('target', 17)} Practise this</button>` : cover ? html`<a class="btn primary" href="#opening-${cover.opening.id}">${icon('book', 16)} ${cover.opening.name}</a>` : ''}
        <button class="btn" data-gv="next">Next game ${icon('right', 16)}</button>
        ${g.headers.Link && /^https:\/\/(www\.)?chess\.com\//.test(g.headers.Link) ? html`<a class="btn" href="${g.headers.Link}" target="_blank" rel="noopener">Open on Chess.com</a>` : ''}
      </div>
    </div></section>`);
  const evb = createEvalBar($('#gvev', box), g.color), bd = createBoard($('#gvb', box), { orient: g.color, onSet: x => evb.set(x) });
  function show() {
    if (S.mode === 'course') {
      const p = cont[S.ci - 1], t = new Chess(p.fen); t.move(p.san);
      bd.set(t.fen(), p.uci); bd.arrows(S.ci < cont.length ? [arrowFor(cont[S.ci].uci, cont[S.ci].by === g.color ? 'g' : 'b')] : []);
    } else {
      bd.set(fens[S.ply], ucis[S.ply]);
      bd.arrows(f && S.ply === dev ? [arrowFor(f.uci, 'r'), arrowFor(f.best, 'g')] : f && S.ply === dev + 1 ? [ringOn(f.uci.slice(2, 4), 'r'), ...(f.reply ? [arrowFor(f.reply, 'b')] : [])] : []);
    }
    mount($('#gvm', box), html`${g.moves.slice(0, n).map((san, k) => html`${k % 2 === 0 ? html`<span class="n">${k / 2 + 1}.</span>` : ''}<button class="mv-b ${k === dev ? 'dev' : k < book ? 'bk' : ''} ${S.mode === 'game' && k === S.ply - 1 ? 'cur' : ''}" data-ply="${k + 1}">${san}</button>`)}`);
    mount($('#gvg', box), evalGraph(g, S.mode === 'game' ? S.ply : -1));
    const cur = $('#gvm .cur', box); if (cur) cur.parentElement.scrollTop = cur.offsetTop - cur.parentElement.offsetTop - 40;
    $$('[data-ci]', box).forEach(b => b.classList.toggle('cur', S.mode === 'course' && +b.dataset.ci === S.ci));
  }
  let timer = null;
  const stop = () => { clearInterval(timer); timer = null; };
  const act = a => {
    if (a !== 'playcourse') stop();
    if (a === 'first') { S.mode = 'game'; S.ply = 0; }
    if (a === 'prev') { if (S.mode === 'course') { S.ci--; if (S.ci < 1) { S.mode = 'game'; S.ply = dev; } } else S.ply = Math.max(0, S.ply - 1); }
    if (a === 'next1') { if (S.mode === 'course') S.ci = Math.min(cont.length, S.ci + 1); else S.ply = Math.min(n, S.ply + 1); }
    if (a === 'last') { S.mode = 'game'; S.ply = n; }
    if (a === 'dev') { S.mode = 'game'; S.ply = dev; }
    if (a === 'playcourse') { stop(); S.mode = 'course'; S.ci = 0; timer = setInterval(() => { if (!box.isConnected) return stop(); S.ci++; show(); if (S.ci >= cont.length) stop(); }, 700); return; }
    if (a === 'close') return void mount(box, '');
    if (a === 'try') return practise([f]);
    if (a === 'next') return open(nextOf());
    show();
  };
  box.onclick = ev => {
    const t = ev.target.closest('[data-gv],[data-ply],[data-ci]'); if (!t) return;
    if (t.dataset.ply) { stop(); S.mode = 'game'; S.ply = +t.dataset.ply; return show(); }
    if (t.dataset.ci) { stop(); S.mode = 'course'; S.ci = +t.dataset.ci; return show(); }
    act(t.dataset.gv);
  };
  box.tabIndex = -1;
  box.onkeydown = ev => { const a = { ArrowLeft: 'prev', ArrowRight: 'next1', Escape: 'close' }[ev.key]; if (a) { ev.preventDefault(); act(a); } };
  box.scrollIntoView({ behavior: 'smooth', block: 'start' }); box.focus({ preventScroll: true });
  show();
}
