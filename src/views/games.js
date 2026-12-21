/**
 * My games: import from Chess.com (or PGN) and show every game as a small board.
 * The board is set where you left the repertoire: red arrow = what you played, green = the course move.
 * Opening a game replays your move with a red ring, takes it back, and offers "Try from here",
 * which drops you into a drill from that exact position that runs to the end of the line.
 */
import * as store from '../core/store.js';
import { Chess, parsePGN } from '../core/engine.js';
import { analyseGames } from '../core/insights.js';
import { fetchRecentGames, ChessComError } from '../core/chesscom.js';
import { numbered, moveLabel, buildBook } from '../core/repertoire.js';
import { ctx, paywall, startSession, canAccess, allBuilt } from '../app.js';
import { gameMistakeRounds } from './train.js';
import { html, mount, on, $, $$, plural, sleep } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { staticBoard, createBoard, arrowFor, ringOn } from '../ui/board.js';
import { dropdown, bindDropdown } from '../ui/controls.js';
import { introFen } from '../app.js';
import { fetchAvatar } from '../ui/topbar.js';
import { chesscomMark } from './home.js';

const FREE_GAMES = 50, PRO_GAMES = 300, FREE_MISTAKES = 6;
let filter = 'all';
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
          <div><h1 class="h2">${A?.sample ? 'Sample games' : (A?.src.user || u)}</h1><p class="muted small">${A ? `${plural(A.allCount, 'game')}${A.sample ? ' · made-up demo data' : ' from Chess.com'}` : 'Chess.com'}</p></div></div>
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
        <p class="lede">Every game becomes a board, set at the move where you left your preparation. Your move in red, the course move in green, and one click to play it again.</p>
        <form id="uform" class="gx-form">
          <label class="gx-field">${chesscomMark()}<input id="uname" type="text" autocomplete="off" spellcheck="false" placeholder="Chess.com username or link" aria-label="Chess.com username or profile link"></label>
          <button class="btn primary lg" type="submit">Show my games ${icon('right', 16)}</button>
        </form>
        <p class="muted small">No password and no sign-in: Chess.com games are public. We read your last ${store.get().pro ? PRO_GAMES : FREE_GAMES} games.</p>
        <button class="gx-drop" type="button" data-act="pick" id="dropzone">${icon('upload', 22)}<span><b>Drop a PGN file here</b><small>or click to choose one. Lichess and Chess.com exports both work.</small></span></button>
        <button class="linkbtn" data-act="sample">Or try it with sample games ${icon('right', 13)}</button>
      </div>
      <div class="gx-art" aria-hidden="true">${fan()}</div>
    </section>
    <section class="gx-feats">
      <div>${icon('grid', 20)}<b>Every game is a board</b><p>All your recent games at a glance, won or lost, sorted newest first.</p></div>
      <div>${icon('target', 20)}<b>See where you left the book</b><p>The exact move you went wrong, against the move your course plays.</p></div>
      <div>${icon('play', 20)}<b>Try from here</b><p>Play that position again and finish the line, until it sticks.</p></div>
    </section>`);
    $('#uname', root)?.focus();
  }

  const run = (pgn, user, sample) => {
    const raw = parsePGN(pgn);
    const A = analyse({ raw, user, sample });
    if (!A.allCount) return status(html`<div class="notice">${icon('alert', 16)} No games found for <b>${user || 'that player'}</b>. The username must match the White or Black name in the games.</div>`);
    status(''); filter = 'all'; top(); results(root);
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
function analyse(src) {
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

/** Lines of the course that reach a deviation and that this user may open. */
const linesFor = d => { const e = d.expected[0], b = ctx.catalog.byId.get(e.opening.id); return { b, e, lines: [...e.edge.lines].filter(i => canAccess(b.opening.lines[i])) }; };
function playFrom(d) {
  const { b, e, lines } = linesFor(d);
  if (!lines.length) return paywall({ built: b, line: b.opening.lines[[...e.edge.lines][0]], index: [...e.edge.lines][0], reason: 'The line that answers this position is part of Pro.' });
  startSession({ title: 'From your game', back: '#games', rounds: [{ built: b, lines, mode: 'drill', startFen: e.node.fen, fromGame: { count: d.games.length, played: d.played } }] });
}
function fenAfter(moves, n) { const c = new Chess(); for (let i = 0; i < n && i < moves.length; i++) if (!c.move(moves[i])) break; return c.fen(); }
const dateOf = g => (g.headers.Date || g.headers.UTCDate || '').replace(/\./g, '-').replace(/-\?\?/g, '');

/** Your openings: one card per course that your games reached, with results and how often you left the book. */
function openings(A) {
  const by = new Map();
  for (const g of A.games) if (g.openingId) { const o = by.get(g.openingId) || { id: g.openingId, games: [], left: 0, W: 0, D: 0, L: 0 }; o.games.push(g); if (g.status === 'you') o.left++; if (g.res in o) o[g.res]++; by.set(g.openingId, o); }
  const list = [...by.values()].sort((a, b) => b.games.length - a.games.length).slice(0, 6);
  if (!list.length) return '';
  return html`<section class="gx-ops"><div class="shead"><h2 class="h3">Your openings</h2><span class="muted small">From the games above</span></div>
    <div class="gx-opgrid">${list.map(o => { const b = ctx.catalog.byId.get(o.id); if (!b) return ''; const n = o.games.length, sc = Math.round((o.W + o.D / 2) / n * 100);
      return html`<button class="opcard" data-op="${o.id}">${staticBoard(introFen(b), b.opening.side, 'thumb')}
        <span class="opc-t"><b>${b.opening.name}</b><small>${plural(n, 'game')} · ${sc}% score</small>
        <span class="wdl-bar sm"><i class="W" style="flex:${o.W || 0.001}"></i><i class="D" style="flex:${o.D || 0.001}"></i><i class="L" style="flex:${o.L || 0.001}"></i></span>
        <small class="${o.left ? 'hot' : ''}">${o.left ? `Left your prep in ${o.left} of ${n}` : 'Stayed in your prep every time'}</small>
        ${o.left ? html`<span class="btn sm primary" data-op-drill>${icon('target', 13)} Fix these</span>` : ''}</span></button>`; })}</div></section>`;
}

/** The broad name used to group games: "Sicilian Defense: Alapin Variation" rather than every sub-variation. */
function groupName(nm) { const [fam, rest = ''] = nm.name.split(/:\s*/, 2); const v = rest.split(',')[0]; return v ? `${fam}: ${v}` : fam; }
/** Openings you played that no course covers: grouped, with a button that builds a database course. */
function uncovered(A) {
  if (!ctx.names) return '';
  const by = new Map();
  for (const g of A.games) {
    if ((g.openingId && g.status !== 'other') || !g.named || g.status === 'you') continue;
    const k = groupName(g.named) + '|' + g.color;
    const o = by.get(k) || { name: groupName(g.named), color: g.color, games: [], W: 0, D: 0, L: 0 };
    o.games.push(g); if (g.res in o) o[g.res]++; by.set(k, o);
  }
  const list = [...by.values()].sort((a, b) => b.games.length - a.games.length).slice(0, 6);
  if (!list.length) return '';
  const sel = !!checkIds();
  return html`<section class="gx-ops"><div class="shead"><h2 class="h3">${sel ? 'Outside the openings you picked' : 'Not in your courses yet'}</h2><span class="muted small">${sel ? 'Openings from your games that you are not checking. Add one to see where you left it.' : 'Openings from your games that no course covers yet.'}</span></div>
    <div class="gx-opgrid">${list.map((o, i) => {
      const g = o.games[0], e = ctx.names.bySlug.get(slugOf(o.name)) || ctx.names.bySlug.get(g.named.slug), n = o.games.length, sc = Math.round((o.W + o.D / 2) / n * 100);
      return html`<div class="opcard unc" data-unc="${i}" data-slug="${e.slug}" data-side="${o.color}">${staticBoard(fenAfter(e.moves, e.moves.length), o.color, 'thumb')}
        <span class="opc-t"><b>${o.name}</b><small>${plural(n, 'game')} as ${o.color === 'w' ? 'White' : 'Black'} · ${sc}% score</small>
        <span class="wdl-bar sm"><i class="W" style="flex:${o.W || 0.001}"></i><i class="D" style="flex:${o.D || 0.001}"></i><i class="L" style="flex:${o.L || 0.001}"></i></span>
        <span class="row">${(() => { const cb = o.games.map(x => coverOf(A, x)).find(Boolean); return cb ? html`<small class="unc-by">Covered by <b>${cb.opening.name}</b></small><button class="btn sm primary" data-add="${cb.opening.id}">${icon('plus', 13)} Add to checks</button>` : html`<span class="muted small">No course for it yet</span>`; })()}<a class="btn sm ghost" href="#lib-${e.slug}">Explore</a></span></span></div>`; })}</div></section>`;
}
const slugOf = n => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['\u2019]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function results(root) {
  const A = ctx.analysis, out = $('#results', root);
  if (!A || !A.src) return; // analysis from an older version of the page
  const pro = store.get().pro;
  const devOf = g => g.status === 'you' ? A.deviations.findIndex(d => d.games.includes(g.headers)) : -1;
  const items = A.games.map((g, i) => ({ g, i, di: devOf(g) }));
  const mistakes = items.filter(x => x.di >= 0);
  const rounds = gameMistakeRounds(A);
  const all = A.all || A.games, cnt = f => all.filter(f).length;

  const n = A.games.length || 1, inBook = A.games.filter(g => g.inBook > 0);
  const score = gs => gs.length ? Math.round(gs.reduce((a, g) => a + (g.res === 'W' ? 1 : g.res === 'D' ? .5 : 0), 0) / gs.length * 100) : null;
  const left = A.games.filter(g => g.status === 'you'), stayed = A.games.filter(g => g.inBook > 0 && g.status !== 'you');
  const sIn = score(stayed), sOut = score(left);
  const W = A.games.filter(g => g.res === 'W').length, D = A.games.filter(g => g.res === 'D').length, L = A.games.filter(g => g.res === 'L').length;
  const chip = (key, v, label, count, ic) => html`<button class="chip" data-gf="${key}:${v}" aria-pressed="${GF[key] === v}">${ic ? icon(ic, 14) : ''}${label}${count !== undefined ? html`<em>${count}</em>` : ''}</button>`;
  mount(out, html`
    <section class="gx-stats2">
      <div class="gx-wdl"><div class="wdl-t"><span class="W"><b>${W}</b> won</span><span class="D"><b>${D}</b> drawn</span><span class="L"><b>${L}</b> lost</span></div>
        <div class="wdl-bar"><i class="W" style="flex:${W || 0.001}"></i><i class="D" style="flex:${D || 0.001}"></i><i class="L" style="flex:${L || 0.001}"></i></div></div>
      <div class="gs"><b>${Math.round(inBook.length / n * 100)}%</b><span>reached your prep</span></div>
      <div class="gs"><b class="${left.length ? 'hot' : ''}">${left.length}</b><span>left it early</span></div>
      <div class="gs"><b>${sIn ?? '–'}%</b><span>score in book${sOut !== null ? `, ${sOut}% out` : ''}</span></div>
    </section>
    <div class="gx-tools">
      <div class="chips" role="group" aria-label="Time control">${chip('tc', 'all', 'All', all.length)}${['bullet', 'blitz', 'rapid', 'daily'].filter(t => A.tcs.includes(t)).map(t => chip('tc', t, TC[t][1], cnt(g => g.tc === t), TC[t][0]))}</div>
      <span class="gx-sep"></span>
      <div class="chips" role="group" aria-label="Result">${chip('res', 'all', 'Any')}${chip('res', 'W', 'Won')}${chip('res', 'L', 'Lost')}${chip('res', 'D', 'Drawn')}</div>
      <span class="gx-sep"></span>
      ${dropdown({ id: 'gfcolor', label: 'Colour', value: GF.color, options: [['both', 'Both'], ['w', 'White'], ['b', 'Black']] })}
      <button class="gx-check" data-act="check">${icon('target', 15)}<span><small>Checking against</small><b>${checkLabel()}</b></span>${icon('down', 15)}</button>
    </div>
    ${openings(A)}
    ${uncovered(A)}
    <div class="g-bar">
      <div class="seg" role="group" aria-label="Show"><button data-filter="all" aria-pressed="${filter === 'all'}">All games <em>${A.games.length}</em></button><button data-filter="mistakes" aria-pressed="${filter === 'mistakes'}">Left my prep <em>${mistakes.length}</em></button></div>
      ${rounds.length ? html`<button class="btn primary" data-act="drillall">${icon('target', 16)} Play all ${plural(rounds.length, 'mistake')}</button>` : ''}
    </div>
    <div id="gview"></div>
    <div class="ggrid2" id="ggrid"></div>`);

  bindDropdown(out, 'gfcolor', v => { GF.color = v; analyse(A.src); results(root); });
  on(out, 'click', '[data-act="check"]', () => openCheck(() => { analyse(A.src); results(root); }));
  on(out, 'click', '[data-add]', (e, el) => { const id = el.dataset.add; store.update(s => { s.gamesCheck = [...new Set([...(s.gamesCheck || []), id])]; }); analyse(A.src); results(root); });
  on(out, 'click', '[data-op]', (e, el) => {
    const id = el.dataset.op, list = mistakes.filter(x => x.g.openingId === id);
    if (e.target.closest('[data-op-drill]') && list.length) { const r = gameMistakeRounds({ deviations: [...new Set(list.map(x => A.deviations[x.di]))] }); if (r.length) return startSession({ title: 'Your game mistakes', back: '#games', rounds: r }); }
    location.hash = '#opening-' + id;
  });
  const grid = $('#ggrid', out);
  const draw = () => {
    $$('[data-filter]', out).forEach(b => b.setAttribute('aria-pressed', b.dataset.filter === filter));
    const list = filter === 'mistakes' ? mistakes : items;
    mount(grid, list.length ? html`${list.map(({ g, i, di }) => card(g, i, di))}` : html`<div class="empty"><p class="muted">${filter === 'mistakes' ? 'No game left your preparation with these filters.' : 'No games match these filters.'}</p><button class="btn sm" data-act="clearf">Clear filters</button></div>`);
  };
  const locked = di => !pro && di >= FREE_MISTAKES;
  function card(g, i, di) {
    const d = di >= 0 ? A.deviations[di] : null, lock = d && locked(di);
    const opp = g.color === 'w' ? g.headers.BlackElo : g.headers.WhiteElo, tc = TC[g.tc];
    let board, foot;
    if (d) {
      const e = d.expected[0];
      board = staticBoard(e.node.fen, g.color, 'thumb', lock ? [] : [arrowFor(d.uci, 'r'), arrowFor(e.edge.uci, 'g')]);
      foot = lock ? html`<span class="gc-foot">${icon('lock', 13)} Pro shows this mistake</span>`
        : html`<span class="gc-foot gc-dev"><span><i class="dot-r"></i>You played <b>${moveLabel(d.played, d.ply)}</b></span><span><i class="dot-g"></i>Course plays <b>${moveLabel(e.edge.san, d.ply)}</b></span></span>`;
    } else {
      board = staticBoard(fenAfter(g.moves, g.inBook), g.color, 'thumb', []);
      foot = html`<span class="gc-foot muted">${g.status === 'them' ? `Opponent left the book, move ${Math.floor(g.at / 2) + 1}` : g.status === 'end' || g.status === 'alt' ? 'Stayed in your preparation' : g.inBook && g.status !== 'other' ? `In book for ${Math.ceil(g.inBook / 2)} moves` : 'Not in your courses yet'}</span>`;
    }
    return html`<button class="gcard2 ${d ? 'has-mistake' : ''} ${lock ? 'locked' : ''}" data-g="${i}">
      <div class="gc-board">${board}<span class="res ${g.res}">${RES[g.res] || g.res}</span>${d && !lock ? html`<span class="gc-try">${icon('play', 15)} Try from here</span>` : ''}</div>
      <div class="gc-meta">
        <div class="gc-who"><span class="side-dot ${g.color}"></span><b>${g.opponent}</b>${opp ? html`<span class="muted">(${opp})</span>` : ''}</div>
        <div class="gc-sub">${tc ? html`<span>${icon(tc[0], 12)} ${tc[1]}</span>` : ''}${dateOf(g) ? html`<span>${dateOf(g)}</span>` : ''}</div>
        <div class="gc-open" title="${g.named?.name || g.opening}">${g.named ? html`<span class="eco">${g.named.eco}</span> ${g.named.name}` : g.opening}</div>
        ${foot}
      </div></button>`;
  }

  on(out, 'click', '[data-filter]', (e, el) => { filter = el.dataset.filter; draw(); });
  on(out, 'click', '[data-act="clearf"]', () => { Object.assign(GF, { tc: 'all', color: 'both', res: 'all' }); filter = 'all'; analyse(A.src); results(root); });
  on(out, 'click', '[data-gf]', (e, el) => {
    const [k, v] = el.dataset.gf.split(':');
    if (k === 'scope' && v === 'mine' && !(store.get().starred || []).length) { mount($('#gview', out), html`<p class="notice">${icon('star', 16)} Star openings on their course pages to build "My repertoire" first.</p>`); return; }
    GF[k] = v; analyse(A.src); results(root);
  });
  on(out, 'click', '[data-act="drillall"]', () => startSession({ title: 'Your game mistakes', back: '#games', rounds }));
  on(out, 'click', '[data-g]', (e, el) => {
    const x = items[+el.dataset.g];
    if (x.di >= 0 && locked(x.di)) return paywall('Free shows your 6 most repeated mistakes. Pro shows every mistake from up to 300 games and lets you play each one again.');
    if (e.target.closest('.gc-try')) return playFrom(A.deviations[x.di]);
    openGame(out, x, () => { const list = filter === 'mistakes' ? mistakes : items; const k = list.indexOf(x); return list[(k + 1) % list.length]; });
    $$('.gcard2', out).forEach(c => c.classList.toggle('sel', c === el));
  });
  draw();
}

/**
 * The game view: the whole game on a board you can step through, with the book moves marked, your
 * deviation in red, and a "Your prep" panel: the course move, other good moves, and how the course
 * continues from there (playable on the board). "Try from here" drills that position.
 */
function openGame(out, x, nextOf) {
  const A = ctx.analysis, { g, di } = x, box = $('#gview', out), d = di >= 0 ? A.deviations[di] : null;
  const e = d?.expected[0], m = d ? e.node.mistakes.get(d.played) : null;
  const dev = d ? d.ply : -1, book = d ? d.ply : g.inBook;
  // Positions after each move of the game.
  const fens = [new Chess().fen()], ucis = [null], c = new Chess();
  for (const san of g.moves) { const mv = c.move(san); if (!mv) break; fens.push(c.fen()); ucis.push(uciOf(mv)); }
  const n = fens.length - 1;
  // The course continuation from the deviation, from the first line that reaches it.
  const key = f => f.split(' ').slice(0, 4).join(' ');
  let cont = [], alts = [];
  if (d) {
    const b = ctx.catalog.byId.get(e.opening.id), li = [...e.edge.lines][0], plies = b.lines[li].plies;
    const k = plies.findIndex(p => key(p.fen) === key(e.node.fen));
    if (k >= 0) cont = plies.slice(k, k + 10);
    alts = [...(e.node.alts?.keys?.() || e.node.alts || [])].filter(a => typeof a === 'string');
  }
  const S = { ply: d ? dev : Math.min(book, n), mode: 'game', ci: 0 };

  mount(box, html`<section class="gv card gv2">
    <div class="gv-board"><div id="gvb"></div>
      <div class="gv-nav"><button class="iconbtn" data-gv="first" aria-label="Start">${icon('first', 18)}</button><button class="iconbtn" data-gv="prev" aria-label="Back">${icon('left', 18)}</button><button class="iconbtn" data-gv="next1" aria-label="Forward">${icon('right', 18)}</button><button class="iconbtn" data-gv="last" aria-label="End">${icon('last', 18)}</button>${d ? html`<button class="btn sm" data-gv="dev">${icon('flag', 14)} Where you left prep</button>` : ''}</div>
    </div>
    <div class="gv-panel">
      <div class="row between"><span class="gv-title"><span class="res ${g.res}">${RES[g.res] || g.res}</span> vs <b>${g.opponent}</b> <span class="muted small">${dateOf(g)}</span></span><button class="iconbtn" data-gv="close" aria-label="Close">${icon('x', 18)}</button></div>
      <p class="muted small">${g.named ? html`<a class="gv-name" href="#lib-${g.named.slug}">${g.named.eco} · ${g.named.name}</a>` : g.opening}${TC[g.tc] ? ` · ${TC[g.tc][1]}` : ''}</p>
      <div class="gv-moves mono" id="gvm"></div>
      ${d ? html`<div class="prep">
        <div class="prep-h">${icon('target', 16)} <b>Your prep</b></div>
        <div class="prep-row bad"><span class="mv bad">${moveLabel(d.played, d.ply)}</span><span>${m ? m.why : `You played ${d.played}. Your course plays something else here.`}</span></div>
        <div class="prep-row good"><span class="mv good">${moveLabel(e.edge.san, d.ply)}</span><span>${e.edge.note || 'The move your course plays here.'}</span></div>
        ${alts.length ? html`<div class="prep-row"><span class="muted small">Also good</span><span>${alts.map(a => html`<span class="mv">${moveLabel(a, d.ply)}</span> `)}</span></div>` : ''}
        ${cont.length > 1 ? html`<div class="prep-cont"><span class="muted small">The course continues</span><div class="mono" id="gvc2">${cont.map((p, i) => html`<button class="mv-b ${p.by === g.color ? 'me' : ''}" data-ci="${i + 1}">${i === 0 || (d.ply + i) % 2 === 0 ? `${Math.floor((d.ply + i) / 2) + 1}${(d.ply + i) % 2 ? '...' : '.'}` : ''}${p.san}</button>`)}</div>
          <button class="btn sm" data-gv="playcourse">${icon('play', 14)} Play the course moves</button></div>` : ''}
      </div>` : html`<div class="coach">${g.status === 'them' ? html`<div class="who">Your opponent left the book</div><div class="msg">On move ${Math.floor(g.at / 2) + 1} your opponent played ${g.moves[g.at]}, which your courses do not cover yet.</div>` : (!g.openingId || g.status === 'other') && g.named ? html`<div class="who">Not in your courses yet</div><div class="msg">This game was the ${g.named.name}.${coverOf(ctx.analysis, g) ? ` The ${coverOf(ctx.analysis, g).opening.name} course covers it: add it to your checks to see where you left it.` : ' No course covers it yet; you can explore its main moves.'}</div>
          <div class="row">${coverOf(ctx.analysis, g) ? html`<button class="btn sm primary" data-gv="add">${icon('plus', 14)} Check against ${coverOf(ctx.analysis, g).opening.name}</button>` : ''}<a class="btn sm" href="#lib-${g.named.slug}">${icon('book', 14)} Explore</a></div>` : html`<div class="who">No mistake in this game</div><div class="msg">You stayed inside your preparation for ${Math.ceil(book / 2)} moves.</div>`}</div>`}
      <div class="row gv-acts">
        ${d ? html`<button class="btn primary lg" data-gv="try">${icon('play', 17)} Try from here</button>` : g.openingId ? html`<a class="btn" href="#opening-${g.openingId}">Open course</a>` : ''}
        <button class="btn" data-gv="next">Next game ${icon('right', 16)}</button>
      </div>
    </div></section>`);
  const bd = createBoard($('#gvb', box), { orient: g.color });
  function show() {
    if (S.mode === 'course') {
      const p = cont[S.ci - 1];
      const after = S.ci < cont.length ? cont[S.ci].fen : (() => { const t = new Chess(p.fen); t.move(p.san); return t.fen(); })();
      bd.set(after, p.uci); bd.arrows(S.ci < cont.length ? [arrowFor(cont[S.ci].uci, cont[S.ci].by === g.color ? 'g' : 'b')] : []);
    } else {
      bd.set(fens[S.ply], ucis[S.ply]);
      bd.arrows(d && S.ply === dev ? [arrowFor(d.uci, 'r'), arrowFor(e.edge.uci, 'g')] : d && S.ply === dev + 1 ? [ringOn(d.uci.slice(2, 4), 'r')] : []);
    }
    let h = '';
    g.moves.slice(0, n).forEach((san, k) => {
      if (k % 2 === 0) h += `<span class="n">${k / 2 + 1}.</span>`;
      const cls = k === dev ? 'dev' : k < book ? 'bk' : '';
      h += `<button class="mv-b ${cls} ${S.mode === 'game' && k === S.ply - 1 ? 'cur' : ''}" data-ply="${k + 1}">${san}</button>`;
    });
    $('#gvm', box).innerHTML = h;
    $('#gvm .cur', box)?.scrollIntoView({ block: 'nearest' });
    box.querySelectorAll('[data-ci]').forEach(b => b.classList.toggle('cur', S.mode === 'course' && +b.dataset.ci === S.ci));
  }
  let timer = null;
  const stop = () => { clearInterval(timer); timer = null; };
  box.onclick = ev => {
    const t = ev.target.closest('[data-gv],[data-ply],[data-ci]'); if (!t) return;
    if (t.dataset.ply) { stop(); S.mode = 'game'; S.ply = +t.dataset.ply; return show(); }
    if (t.dataset.ci) { stop(); S.mode = 'course'; S.ci = +t.dataset.ci; return show(); }
    const a = t.dataset.gv;
    if (a !== 'playcourse') stop();
    if (a === 'first') { S.mode = 'game'; S.ply = 0; }
    if (a === 'prev') { if (S.mode === 'course') { S.ci--; if (S.ci < 1) { S.mode = 'game'; S.ply = dev; } } else S.ply = Math.max(0, S.ply - 1); }
    if (a === 'next1') { if (S.mode === 'course') S.ci = Math.min(cont.length, S.ci + 1); else S.ply = Math.min(n, S.ply + 1); }
    if (a === 'last') { S.mode = 'game'; S.ply = n; }
    if (a === 'dev') { S.mode = 'game'; S.ply = dev; }
    if (a === 'playcourse') { stop(); S.mode = 'course'; S.ci = 0; timer = setInterval(() => { S.ci++; show(); if (S.ci >= cont.length) stop(); }, 700); return; }
    if (a === 'close') { mount(box, ''); $$('.gcard2.sel', out).forEach(c2 => c2.classList.remove('sel')); return; }
    if (a === 'try') return playFrom(d);
    if (a === 'add') { const cb = coverOf(ctx.analysis, g); store.update(s => { s.gamesCheck = [...new Set([...(s.gamesCheck || []), cb.opening.id])]; }); analyse(ctx.analysis.src); return results(document.getElementById('main')); }
    if (a === 'next') { const nx = nextOf(); const el = $(`.gcard2[data-g="${nx.i}"]`, out); el ? el.click() : openGame(out, nx, nextOf); return; }
    show();
  };
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  show();
}
const uciOf = mv => 'abcdefgh'[mv.from & 7] + ((mv.from >> 3) + 1) + 'abcdefgh'[mv.to & 7] + ((mv.to >> 3) + 1);
