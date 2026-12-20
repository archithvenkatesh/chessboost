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
import { ctx, paywall, startSession, canAccess } from '../app.js';
import { gameMistakeRounds } from './train.js';
import { html, mount, on, $, $$, plural, sleep } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { staticBoard, createBoard, arrowFor, ringOn } from '../ui/board.js';
import { fetchAvatar } from '../ui/topbar.js';

const FREE_GAMES = 50, PRO_GAMES = 300, FREE_MISTAKES = 6;
let filter = 'mistakes';
const GF = { tc: 'all', color: 'both', scope: 'all' }; // game filters

export function gamesView(root) {
  const s = store.get();
  mount(root, html`<div class="page">
    <header class="phead g-head"><div><h1 class="h1">My games</h1><p class="lede">Every game as a board, set at the move where you left your preparation.</p></div></header>
    <form id="uform" class="connect-bar">
      <label class="ub-field">${icon('user', 18)}<input id="uname" type="text" autocomplete="off" spellcheck="false" placeholder="Chess.com username" value="${s.profile.chesscom}" aria-label="Chess.com username"></label>
      <button class="btn primary" type="submit" id="ubtn">Analyse ${store.get().pro ? PRO_GAMES : FREE_GAMES} games</button>
      <button class="btn" type="button" data-act="sample">Sample games</button>
      <button class="btn" type="button" data-act="pgnopen">${icon('upload', 16)} PGN</button>
    </form>
    <div class="pgnbox" id="pgnwrap" hidden>
      <textarea id="pgnbox" spellcheck="false" placeholder="Paste PGN here: Chess.com and Lichess exports both work"></textarea>
      <div class="row"><label class="btn sm">${icon('upload', 16)} Upload .pgn<input id="pgnfile" type="file" accept=".pgn,.txt" hidden></label><button class="btn sm primary" type="button" data-act="pgn">Analyse PGN</button></div>
    </div>
    <div id="ustatus" aria-live="polite"></div>
    <div id="results">${ctx.analysis ? '' : html`<ol class="how">
      <li><span class="sn">1</span><div><b>Enter your username</b><p>We fetch your recent rapid, blitz and daily games from Chess.com.</p></div></li>
      <li><span class="sn">2</span><div><b>Every game becomes a board</b><p>Set at the move where you left the course, with your move in red.</p></div></li>
      <li><span class="sn">3</span><div><b>Try from here</b><p>Play the position again, find the right move and finish the line.</p></div></li>
    </ol>`}</div>
  </div>`);

  const status = v => mount($('#ustatus', root), v || '');
  const run = (pgn, user, sample) => {
    const raw = parsePGN(pgn);
    const A = analyse({ raw, user, sample });
    if (!A.games.length) return status(html`<div class="notice">${icon('alert', 16)} No games found for <b>${user || 'that player'}</b>. The username must match the White or Black name in the games.</div>`);
    status(''); filter = A.games.some(g => g.status === 'you') ? 'mistakes' : 'all'; results(root);
  };
  $('#uform', root).addEventListener('submit', async e => {
    e.preventDefault();
    const u = $('#uname', root).value.trim(); if (!u) return $('#uname', root).focus();
    if (store.get().profile.chesscom !== u) { store.update(x => { x.profile.chesscom = u; x.profile.avatar = ''; }); fetchAvatar(u); }
    const btn = $('#ubtn', root); btn.disabled = true;
    status(html`<div class="loading-bar"><i></i></div><p class="muted small">Fetching your games from Chess.com…</p>`);
    try {
      const pgn = await fetchRecentGames(u, { max: store.get().pro ? PRO_GAMES : FREE_GAMES, onProgress: n => status(html`<div class="loading-bar"><i style="width:${Math.min(100, n / (store.get().pro ? PRO_GAMES : FREE_GAMES) * 100)}%"></i></div><p class="muted small">Fetched ${n} games…</p>`) });
      if (!pgn) status(html`<div class="notice">No standard games found for <b>${u}</b>.</div>`); else run(pgn, u, false);
    } catch (err) {
      status(err instanceof ChessComError && err.code !== 'network'
        ? html`<div class="notice">${icon('alert', 16)} ${err.message}</div>`
        : html`<div class="notice">${icon('alert', 16)} Could not reach Chess.com from this page. In a preview sandbox outside requests are blocked; on the live site this works. You can paste or upload a PGN instead.</div>`);
    }
    btn.disabled = false;
  });
  on(root, 'click', '[data-act="sample"]', async () => {
    const pgn = await (await fetch('content/samples/sample-games.pgn')).text();
    $('#uname', root).value = 'sample_player'; run(pgn, 'sample_player', true);
  });
  on(root, 'click', '[data-act="pgnopen"]', () => { const w = $('#pgnwrap', root); w.hidden = !w.hidden; if (!w.hidden) $('#pgnbox', root).focus(); });
  on(root, 'click', '[data-act="pgn"]', () => { const t = $('#pgnbox', root).value; if (t.trim()) run(t, $('#uname', root).value.trim(), false); });
  $('#pgnfile', root).addEventListener('change', e => { const f = e.target.files[0]; if (f) f.text().then(t => { $('#pgnbox', root).value = t; run(t, $('#uname', root).value.trim(), false); }); });
  if (ctx.analysis) results(root);
}

/** Runs the analysis with the current filters and stores it (with the raw games, so filters can re-run it). */
function analyse(src) {
  const starred = new Set(store.get().starred || []);
  const books = GF.scope === 'mine' && starred.size ? { w: buildBook(ctx.catalog.built.filter(b => starred.has(b.opening.id)), 'w'), b: buildBook(ctx.catalog.built.filter(b => starred.has(b.opening.id)), 'b') } : ctx.catalog.books;
  const A = analyseGames(src.raw, src.user, books);
  const all = A.games;
  A.games = all.filter(g => (GF.tc === 'all' || g.tc === GF.tc) && (GF.color === 'both' || g.color === GF.color));
  const keep = new Set(A.games.map(g => g.headers));
  A.deviations = A.deviations.map(d => ({ ...d, games: d.games.filter(h => keep.has(h)) })).filter(d => d.games.length).sort((a, b) => b.games.length - a.games.length);
  A.allCount = all.length; A.tcs = [...new Set(all.map(g => g.tc))];
  A.src = src; A.sample = src.sample;
  ctx.analysis = A;
  return A;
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

function results(root) {
  const A = ctx.analysis, out = $('#results', root);
  if (!A.src) return; // analysis from an older version of the page
  const pro = store.get().pro;
  const devOf = g => g.status === 'you' ? A.deviations.findIndex(d => d.games.includes(g.headers)) : -1;
  const items = A.games.map((g, i) => ({ g, i, di: devOf(g) }));
  const mistakes = items.filter(x => x.di >= 0);
  const top = A.deviations[0];
  const rounds = gameMistakeRounds(A);

  const n = A.games.length || 1, inBook = A.games.filter(g => g.inBook > 0);
  const score = gs => gs.length ? Math.round(gs.reduce((a, g) => a + (g.res === 'W' ? 1 : g.res === 'D' ? .5 : 0), 0) / gs.length * 100) : null;
  const left = A.games.filter(g => g.status === 'you'), stayed = A.games.filter(g => g.inBook > 0 && g.status !== 'you');
  const sIn = score(stayed), sOut = score(left);
  const starredN = (store.get().starred || []).length;
  const fseg = (key, opts) => html`<div class="seg sm-seg" role="group">${opts.map(([v, l]) => html`<button data-gf="${key}:${v}" aria-pressed="${GF[key] === v}">${l}</button>`)}</div>`;
  mount(out, html`
    ${A.sample ? html`<p class="sample">Sample data: made-up games for a demo player.</p>` : ''}
    <div class="gfilters">
      <span class="gf-l">Time</span>${fseg('tc', [['all', 'All'], ...['bullet', 'blitz', 'rapid', 'daily'].filter(t => A.tcs.includes(t)).map(t => [t, t[0].toUpperCase() + t.slice(1)])])}
      <span class="gf-l">Colour</span>${fseg('color', [['both', 'Both'], ['w', 'White'], ['b', 'Black']])}
      <span class="gf-l">Compare with</span>${fseg('scope', [['all', 'All courses'], ['mine', `My repertoire (${starredN})`]])}
    </div>
    <div class="kpis gk">
      <div class="kpi"><b>${A.games.length}</b><span>games analysed</span></div>
      <div class="kpi"><b>${Math.round(inBook.length / n * 100)}%</b><span>reached your repertoire</span></div>
      <div class="kpi"><b>${(A.games.reduce((a, g) => a + g.inBook, 0) / n / 2).toFixed(1)}</b><span>moves in book on average</span></div>
      <div class="kpi hot"><b>${left.length}</b><span>games where you left your prep</span></div>
      <div class="kpi"><b>${sIn ?? '–'}%${sOut !== null ? html` <small>vs ${sOut}%</small>` : ''}</b><span>score when you stay in book${sOut !== null ? ' vs leave it' : ''}</span></div>
    </div>
    <div class="g-bar">
      <p class="g-sum"><b>${mistakes.length}</b> mistakes${top ? html` · most repeated <span class="mv bad">${moveLabel(top.played, top.ply)}</span> <em>${top.games.length}×</em>` : ''}</p>
      <div class="row">
        <div class="seg" role="group" aria-label="Show"><button data-filter="mistakes" aria-pressed="${filter === 'mistakes'}">Mistakes <em>${mistakes.length}</em></button><button data-filter="all" aria-pressed="${filter === 'all'}">All games <em>${A.games.length}</em></button></div>
        ${rounds.length ? html`<button class="btn primary" data-act="drillall">${icon('target', 16)} Play all mistakes</button>` : ''}
      </div>
    </div>
    <div id="gview"></div>
    <div class="ggrid" id="ggrid"></div>`);

  const grid = $('#ggrid', out);
  const draw = () => {
    $$('[data-filter]', out).forEach(b => b.setAttribute('aria-pressed', b.dataset.filter === filter));
    const list = filter === 'mistakes' ? mistakes : items;
    mount(grid, list.length ? html`${list.map(({ g, i, di }) => card(g, i, di))}` : html`<p class="muted">No mistakes found. You stayed in your preparation in every game.</p>`);
  };
  const locked = di => !pro && di >= FREE_MISTAKES;
  function card(g, i, di) {
    const d = di >= 0 ? A.deviations[di] : null, lock = d && locked(di);
    let board, foot;
    if (d) {
      const e = d.expected[0];
      board = staticBoard(e.node.fen, g.color, 'thumb', lock ? [] : [arrowFor(d.uci, 'r'), arrowFor(e.edge.uci, 'g')]);
      foot = lock ? html`<span class="gc-foot">${icon('lock', 13)} Pro shows this mistake</span>`
        : html`<span class="gc-foot"><span class="mv bad">${moveLabel(d.played, d.ply)}</span> ${icon('right', 12)} <span class="mv good">${moveLabel(e.edge.san, d.ply)}</span></span>`;
    } else {
      board = staticBoard(fenAfter(g.moves, g.inBook), g.color, 'thumb', []);
      foot = html`<span class="gc-foot muted">${g.status === 'them' ? `Opponent left the book, move ${Math.floor(g.at / 2) + 1}` : g.status === 'end' ? 'Stayed in book' : g.inBook ? `In book for ${Math.ceil(g.inBook / 2)} moves` : 'Not covered by your courses'}</span>`;
    }
    return html`<button class="gcard ${d ? 'has-mistake' : ''} ${lock ? 'locked' : ''}" data-g="${i}">
      <div class="gc-board">${board}${d && !lock ? html`<span class="gc-x">${icon('x', 12)}</span>` : ''}</div>
      <div class="gc-top"><span class="res ${g.res}">${g.res}</span><span class="gc-opp">${g.opponent}</span><span class="side-dot ${g.color}"></span></div>
      ${foot}</button>`;
  }

  on(out, 'click', '[data-filter]', (e, el) => { filter = el.dataset.filter; draw(); });
  on(out, 'click', '[data-gf]', (e, el) => {
    const [k, v] = el.dataset.gf.split(':');
    if (k === 'scope' && v === 'mine' && !(store.get().starred || []).length) { mount($('#gview', out), html`<p class="notice">${icon('star', 16)} Star openings on their course pages to build "My repertoire" first.</p>`); return; }
    GF[k] = v; analyse(A.src); results(root);
  });
  on(out, 'click', '[data-act="drillall"]', () => startSession({ title: 'Your game mistakes', back: '#games', rounds }));
  on(out, 'click', '[data-g]', (e, el) => {
    const x = items[+el.dataset.g];
    if (x.di >= 0 && locked(x.di)) return paywall('Free shows your 6 most repeated mistakes. Pro shows every mistake from up to 300 games and lets you play each one again.');
    openGame(out, x, () => { const list = filter === 'mistakes' ? mistakes : items; const k = list.indexOf(x); return list[(k + 1) % list.length]; });
    $$('.gcard', out).forEach(c => c.classList.toggle('sel', c === el));
  });
  draw();
}

/** The game view: replays your move, takes it back, shows the right one, and offers "Try from here". */
function openGame(out, x, nextOf) {
  const A = ctx.analysis, { g, di } = x, box = $('#gview', out), d = di >= 0 ? A.deviations[di] : null;
  const e = d?.expected[0], m = d ? e.node.mistakes.get(d.played) : null;
  const playedSans = g.moves.slice(0, d ? d.ply : g.inBook);
  mount(box, html`<section class="gv card">
    <div class="gv-board"><div id="gvb"></div></div>
    <div class="gv-panel">
      <div class="row between"><span class="gv-title"><span class="res ${g.res}">${g.res}</span> vs <b>${g.opponent}</b> <span class="muted small">${dateOf(g)}</span></span><button class="iconbtn" data-gv="close" aria-label="Close">${icon('x', 18)}</button></div>
      <p class="muted small">${g.opening}</p>
      <p class="gv-moves mono">${numbered(playedSans) || 'Starting position'}</p>
      <div class="coach" id="gvc" aria-live="polite"></div>
      <div class="row gv-acts">
        ${d ? html`<button class="btn primary lg" data-gv="try">${icon('play', 17)} Try from here</button><button class="btn" data-gv="replay">${icon('refresh', 16)} Show again</button>` : html`<a class="btn" href="#opening-${g.openingId || ''}" ${g.openingId ? '' : 'hidden'}>Open course</a>`}
        <button class="btn" data-gv="next">Next game ${icon('right', 16)}</button>
      </div>
    </div></section>`);
  const bd = createBoard($('#gvb', box), { orient: g.color });
  const coach = (kind, who, msg) => { const el = $('#gvc', box); el.className = 'coach' + (kind ? ' ' + kind : ''); mount(el, html`<div class="who">${who}</div><div class="msg">${msg}</div>`); };
  let token = 0;
  async function replay() {
    const my = ++token;
    if (!d) {
      bd.set(fenAfter(g.moves, g.inBook), null); bd.arrows([]);
      coach('', g.status === 'them' ? 'Your opponent left the book' : 'No mistake in this game', g.status === 'them' ? `On move ${Math.floor(g.at / 2) + 1} your opponent played ${g.moves[g.at]}, which your courses do not cover yet.` : 'You stayed inside your preparation as long as the course goes.');
      return;
    }
    bd.set(e.node.fen, null); bd.arrows([]);
    coach('', 'Your game', `This position came up in ${plural(d.games.length, 'game')}. Watch the move you played.`);
    await sleep(700); if (my !== token) return;
    const c = new Chess(e.node.fen), mv = c.move(d.played);
    bd.set(c.fen(), d.uci); bd.arrows([ringOn(mv.to, 'r'), arrowFor(d.uci, 'r')]); bd.flash('bad');
    coach('bad', `${moveLabel(d.played, d.ply)} is the wrong move`, m ? m.why : `Your course does not play ${d.played} here.`);
    await sleep(1600); if (my !== token) return;
    bd.set(e.node.fen, null); bd.arrows([arrowFor(e.edge.uci, 'g')]);
    coach('good', `The move is ${moveLabel(e.edge.san, d.ply)}`, e.edge.note || 'This is the move your course plays here. Press Try from here to play it and finish the line.');
  }
  box.onclick = ev => {
    const a = ev.target.closest('[data-gv]')?.dataset.gv;
    if (a === 'close') { token++; mount(box, ''); $$('.gcard.sel', out).forEach(c => c.classList.remove('sel')); }
    if (a === 'replay') replay();
    if (a === 'try') playFrom(d);
    if (a === 'next') { const n = nextOf(); const el = $(`.gcard[data-g="${n.i}"]`, out); el ? el.click() : openGame(out, n, nextOf); }
  };
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  replay();
}
