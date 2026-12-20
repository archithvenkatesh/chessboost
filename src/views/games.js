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
import { chesscomMark } from './home.js';

const FREE_GAMES = 50, PRO_GAMES = 300, FREE_MISTAKES = 6;
let filter = 'all';
const GF = { tc: 'all', color: 'both', scope: 'all', res: 'all' }; // game filters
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
  const starred = new Set(store.get().starred || []);
  const books = GF.scope === 'mine' && starred.size ? { w: buildBook(ctx.catalog.built.filter(b => starred.has(b.opening.id)), 'w'), b: buildBook(ctx.catalog.built.filter(b => starred.has(b.opening.id)), 'b') } : ctx.catalog.books;
  const A = analyseGames(src.raw, src.user, books);
  const all = A.games;
  A.games = all.filter(g => (GF.tc === 'all' || g.tc === GF.tc) && (GF.color === 'both' || g.color === GF.color) && (GF.res === 'all' || g.res === GF.res));
  const keep = new Set(A.games.map(g => g.headers));
  A.deviations = A.deviations.map(d => ({ ...d, games: d.games.filter(h => keep.has(h)) })).filter(d => d.games.length).sort((a, b) => b.games.length - a.games.length);
  A.allCount = all.length; A.tcs = [...new Set(all.map(g => g.tc))]; A.all = all;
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
  const starredN = (store.get().starred || []).length;
  const chip = (key, v, label, count, ic) => html`<button class="chip" data-gf="${key}:${v}" aria-pressed="${GF[key] === v}">${ic ? icon(ic, 14) : ''}${label}${count !== undefined ? html`<em>${count}</em>` : ''}</button>`;
  mount(out, html`
    <section class="gx-stats">
      <div class="gx-wdl"><div class="wdl-bar"><i class="W" style="flex:${W || 0.001}"></i><i class="D" style="flex:${D || 0.001}"></i><i class="L" style="flex:${L || 0.001}"></i></div>
        <div class="wdl-t"><span class="W"><b>${W}</b> won</span><span class="D"><b>${D}</b> drawn</span><span class="L"><b>${L}</b> lost</span></div></div>
      <div class="kpi"><b>${Math.round(inBook.length / n * 100)}%</b><span>reached your repertoire</span></div>
      <div class="kpi"><b>${(A.games.reduce((a, g) => a + g.inBook, 0) / n / 2).toFixed(1)}</b><span>moves in book on average</span></div>
      <div class="kpi hot"><b>${left.length}</b><span>games where you left your prep</span></div>
      <div class="kpi"><b>${sIn ?? '–'}%${sOut !== null ? html` <small>vs ${sOut}%</small>` : ''}</b><span>score in book${sOut !== null ? ' vs out of book' : ''}</span></div>
    </section>
    <div class="gx-tools">
      <div class="chips" role="group" aria-label="Time control">${chip('tc', 'all', 'All', all.length)}${['bullet', 'blitz', 'rapid', 'daily'].filter(t => A.tcs.includes(t)).map(t => chip('tc', t, TC[t][1], cnt(g => g.tc === t), TC[t][0]))}</div>
      <div class="chips" role="group" aria-label="Result">${chip('res', 'all', 'Any result')}${chip('res', 'W', 'Won', cnt(g => g.res === 'W'))}${chip('res', 'L', 'Lost', cnt(g => g.res === 'L'))}${chip('res', 'D', 'Drawn', cnt(g => g.res === 'D'))}</div>
      <div class="chips" role="group" aria-label="Colour">${chip('color', 'both', 'Both colours')}${chip('color', 'w', 'White')}${chip('color', 'b', 'Black')}</div>
      <div class="chips" role="group" aria-label="Compare with">${chip('scope', 'all', 'All courses')}${chip('scope', 'mine', 'My repertoire', starredN)}</div>
    </div>
    <div class="g-bar">
      <div class="seg" role="group" aria-label="Show"><button data-filter="all" aria-pressed="${filter === 'all'}">All games <em>${A.games.length}</em></button><button data-filter="mistakes" aria-pressed="${filter === 'mistakes'}">Left my prep <em>${mistakes.length}</em></button></div>
      ${rounds.length ? html`<button class="btn primary" data-act="drillall">${icon('target', 16)} Play all ${plural(rounds.length, 'mistake')}</button>` : ''}
    </div>
    <div id="gview"></div>
    <div class="ggrid2" id="ggrid"></div>`);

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
        : html`<span class="gc-foot"><span class="mv bad">${moveLabel(d.played, d.ply)}</span> ${icon('right', 12)} <span class="mv good">${moveLabel(e.edge.san, d.ply)}</span></span>`;
    } else {
      board = staticBoard(fenAfter(g.moves, g.inBook), g.color, 'thumb', []);
      foot = html`<span class="gc-foot muted">${g.status === 'them' ? `Opponent left the book, move ${Math.floor(g.at / 2) + 1}` : g.status === 'end' || g.status === 'alt' ? 'Stayed in your preparation' : g.inBook ? `In book for ${Math.ceil(g.inBook / 2)} moves` : 'Not covered by your courses'}</span>`;
    }
    return html`<button class="gcard2 ${d ? 'has-mistake' : ''} ${lock ? 'locked' : ''}" data-g="${i}">
      <div class="gc-board">${board}<span class="res ${g.res}">${RES[g.res] || g.res}</span>${d && !lock ? html`<span class="gc-try">${icon('play', 15)} Try from here</span>` : ''}</div>
      <div class="gc-meta">
        <div class="gc-who"><span class="side-dot ${g.color}"></span><b>${g.opponent}</b>${opp ? html`<span class="muted">(${opp})</span>` : ''}</div>
        <div class="gc-sub">${tc ? html`<span>${icon(tc[0], 12)} ${tc[1]}</span>` : ''}${dateOf(g) ? html`<span>${dateOf(g)}</span>` : ''}</div>
        <div class="gc-open">${g.opening}</div>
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
    if (a === 'close') { token++; mount(box, ''); $$('.gcard2.sel', out).forEach(c => c.classList.remove('sel')); }
    if (a === 'replay') replay();
    if (a === 'try') playFrom(d);
    if (a === 'next') { const n = nextOf(); const el = $(`.gcard2[data-g="${n.i}"]`, out); el ? el.click() : openGame(out, n, nextOf); }
  };
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  replay();
}
