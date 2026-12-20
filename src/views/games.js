/** My games: import from Chess.com (or PGN), then show where the games left the repertoire. */
import * as store from '../core/store.js';
import { parsePGN } from '../core/engine.js';
import { analyseGames } from '../core/insights.js';
import { fetchRecentGames, ChessComError } from '../core/chesscom.js';
import { numbered, moveLabel } from '../core/repertoire.js';
import { ctx, paywall, startSession, canAccess } from '../app.js';
import { gameMistakeRounds } from './train.js';
import { html, mount, on, $, $$, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { staticBoard, createBoard, arrowFor } from '../ui/board.js';

const FREE_GAMES = 50, PRO_GAMES = 300, FREE_MISTAKES = 6;
let tab = 'overview';

export function gamesView(root) {
  const s = store.get();
  mount(root, html`<div class="page">
    <header class="phead"><div><h1 class="h1">My games</h1><p class="lede">See exactly where your games leave your preparation, which mistakes you repeat, and turn them into drills.</p></div></header>
    <section class="card connect">
      <form id="uform" class="connect-row">
        <label class="field grow"><span>Chess.com username</span><input id="uname" type="text" autocomplete="off" spellcheck="false" placeholder="e.g. magnuscarlsen" value="${s.profile.chesscom}"></label>
        <button class="btn primary" type="submit" id="ubtn">Analyse my games</button>
        <button class="btn" type="button" data-act="sample">Try sample games</button>
      </form>
      <details class="pgn"><summary>Or paste or upload a PGN file</summary>
        <p class="muted small">On Chess.com, open your game archive, select games and choose Download. Lichess exports work too.</p>
        <textarea id="pgnbox" spellcheck="false" placeholder='[Event "Live Chess"] ...'></textarea>
        <div class="row"><label class="btn sm">${icon('upload', 16)} Upload .pgn<input id="pgnfile" type="file" accept=".pgn,.txt" hidden></label><button class="btn sm" type="button" data-act="pgn">Analyse PGN</button></div>
      </details>
      <div id="ustatus" aria-live="polite"></div>
    </section>
    <div id="results">${ctx.analysis ? '' : html`<ol class="how">
      <li><span class="sn">1</span><div><b>Enter your username</b><p>We fetch your recent rapid, blitz and daily games from Chess.com.</p></div></li>
      <li><span class="sn">2</span><div><b>We compare every game</b><p>Each game is checked against the courses, move by move, until someone leaves the lines.</p></div></li>
      <li><span class="sn">3</span><div><b>Play the positions again</b><p>Every move you got wrong becomes a position you can play from, with the right move explained.</p></div></li>
    </ol>`}</div>
  </div>`);

  const status = v => mount($('#ustatus', root), v || '');
  const run = (pgn, user, sample) => {
    const A = analyseGames(parsePGN(pgn), user, ctx.catalog.books);
    if (!A.games.length) return status(html`<div class="notice">${icon('alert', 16)} No games found for <b>${user || 'that player'}</b>. The username must match the White or Black name in the games.</div>`);
    A.sample = sample; ctx.analysis = A; status(''); tab = 'overview'; results(root);
  };
  $('#uform', root).addEventListener('submit', async e => {
    e.preventDefault();
    const u = $('#uname', root).value.trim(); if (!u) return;
    store.update(x => { x.profile.chesscom = u; });
    const btn = $('#ubtn', root); btn.disabled = true;
    status(html`<p class="muted small">Fetching your recent games from Chess.com…</p>`);
    try {
      const pgn = await fetchRecentGames(u, { max: store.get().pro ? PRO_GAMES : FREE_GAMES, onProgress: n => status(html`<p class="muted small">Fetched ${n} games…</p>`) });
      if (!pgn) status(html`<div class="notice">No standard games found for <b>${u}</b>.</div>`); else run(pgn, u, false);
    } catch (err) {
      status(err instanceof ChessComError && err.code !== 'network'
        ? html`<div class="notice">${icon('alert', 16)} ${err.message}</div>`
        : html`<div class="notice">${icon('alert', 16)} Could not reach Chess.com from this page. In a preview sandbox outside requests are blocked; on the deployed site this works. You can paste or upload a PGN instead.</div>`);
    }
    btn.disabled = false;
  });
  on(root, 'click', '[data-act="sample"]', async () => {
    const pgn = await (await fetch('content/samples/sample-games.pgn')).text();
    $('#uname', root).value = 'sample_player'; run(pgn, 'sample_player', true);
  });
  on(root, 'click', '[data-act="pgn"]', () => { const t = $('#pgnbox', root).value; if (t.trim()) run(t, $('#uname', root).value.trim(), false); });
  $('#pgnfile', root).addEventListener('change', e => { const f = e.target.files[0]; if (f) f.text().then(t => { $('#pgnbox', root).value = t; run(t, $('#uname', root).value.trim(), false); }); });
  if (ctx.analysis) results(root);
}

/** Lines of the course that reach the deviation and that this user may open. */
const linesFor = d => { const e = d.expected[0], b = ctx.catalog.byId.get(e.opening.id); return { b, e, lines: [...e.edge.lines].filter(i => canAccess(b.opening.lines[i])) }; };
function playFrom(d) {
  const { b, e, lines } = linesFor(d);
  if (!lines.length) return paywall({ built: b, line: b.opening.lines[[...e.edge.lines][0]], index: [...e.edge.lines][0], reason: 'The line that answers this position is part of Pro.' });
  startSession({ title: 'Your game mistakes', back: '#games', rounds: [{ built: b, lines, mode: 'drill', startFen: e.node.fen, fromGame: { count: d.games.length, played: d.played } }] });
}

function results(root) {
  const A = ctx.analysis, out = $('#results', root), n = A.games.length;
  const repeated = A.deviations.filter(d => d.games.length > 1);
  const rounds = gameMistakeRounds(A);
  const devs = store.get().pro ? A.deviations : A.deviations.slice(0, FREE_MISTAKES);
  const tabs = [['overview', 'Overview'], ['mistakes', `Mistakes (${A.deviations.length})`], ['openings', 'Openings'], ['games', `Games (${n})`]];
  const exp = d => d.expected.map(e => html`<span class="mv good">${moveLabel(e.edge.san, d.ply)}</span>`).reduce((a, b, i) => i ? html`${a} or ${b}` : b, '');
  const devCard = (d, i) => {
    const e = d.expected[0];
    return html`<button class="devcard" data-dev="${i}">
      ${staticBoard(e.node.fen, d.color, 'thumb', [arrowFor(d.uci, 'r'), arrowFor(e.edge.uci, 'g')])}
      <div><div class="dc-top"><span class="count ${d.games.length > 1 ? 'hot' : ''}">${d.games.length}×</span><span class="muted small">${e.opening.name}</span></div>
      <p>You played <span class="mv bad">${moveLabel(d.played, d.ply)}</span> instead of ${exp(d)}</p>
      <p class="muted small mono">${numbered(d.sans) || 'Starting position'}</p><span class="dc-cta">See why ${icon('right', 14)}</span></div></button>`;
  };
  mount(out, html`
    ${A.sample ? html`<p class="sample">Sample data: made-up games for a demo player.</p>` : ''}
    <div class="kpis">
      <div class="kpi"><b>${n}</b><span>games analysed for ${A.user}</span></div>
      <div class="kpi"><b>${(A.bookPlies / n / 2).toFixed(1)}</b><span>moves in book per game</span></div>
      <div class="kpi"><b>${Math.round(A.leftFirst / n * 100)}%</b><span>games where you left the repertoire first</span></div>
      <div class="kpi ${repeated.length ? 'hot' : ''}"><b>${repeated.length}</b><span>mistakes you repeated</span></div>
    </div>
    <div class="tabs" role="tablist">${tabs.map(([k, l]) => html`<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${l}</button>`)}</div>
    <div id="tabbody"></div>`);

  const body = $('#tabbody', out);
  const draw = () => {
    $$('[data-tab]', out).forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
    if (tab === 'overview') mount(body, html`
      ${A.deviations.length ? leak(A.deviations[0]) : html`<p class="muted">You never left the repertoire first. Well prepared.</p>`}
      ${A.deviations.length > 1 ? html`<div class="shead mt"><h2 class="h2">More mistakes</h2>${rounds.length > 1 ? html`<button class="btn primary" data-act="drill">${icon('target', 16)} Play all ${rounds.length} positions</button>` : ''}</div>
      <div class="devgrid">${A.deviations.slice(1, 4).map((d, i) => devCard(d, i + 1))}</div>` : ''}
      <div id="inspect"></div>
      ${A.surprises.length ? html`<h2 class="h2 mt">Where opponents surprised you</h2><p class="muted">Your opponent left the course lines here. These are the next lines worth learning or adding.</p>
        <div class="tlist">${A.surprises.slice(0, 5).map(s => html`<div class="trow"><div><b class="mono">${moveLabel(s.played, s.ply)}</b> <span class="muted small">after ${numbered(s.sans)}</span></div><span class="muted small">${plural(s.count, 'game')} · ${s.openings.slice(0, 2).join(', ')}</span></div>`)}</div>` : ''}`);
    if (tab === 'overview' && A.deviations.length) mountLeakBoard(out, A.deviations[0]);
    if (tab === 'mistakes') mount(body, html`<div id="inspect"></div><div class="devgrid">${devs.map(devCard)}</div>
      ${!store.get().pro && A.deviations.length > FREE_MISTAKES ? html`<div class="upsell">${icon('lock', 16)} ${A.deviations.length - FREE_MISTAKES} more mistakes with Pro <button class="btn sm pro" data-act="pro">Unlock</button></div>` : ''}`);
    if (tab === 'openings') mount(body, html`<div class="card"><div class="legend"><span><i class="w"></i>Win</span><span><i class="d"></i>Draw</span><span><i class="l"></i>Loss</span></div>
      ${A.openings.map(o => html`<div class="wdl"><span title="${o.name}">${o.name}</span><div class="track"><i class="w" style="width:${o.W / o.n * 100}%"></i><i class="d" style="width:${o.D / o.n * 100}%"></i><i class="l" style="width:${o.L / o.n * 100}%"></i></div><b>${o.n}</b></div>`)}</div>`);
    if (tab === 'games') mount(body, html`<div class="tablewrap"><table class="otable"><thead><tr><th>Date</th><th>Opponent</th><th>Result</th><th>Opening</th><th>Left the book</th><th></th></tr></thead><tbody>
      ${A.games.map(g => html`<tr><td class="small">${(g.headers.Date || '').replace(/\./g, '-')}</td><td><span class="side-dot ${g.color}"></span>${g.opponent}</td><td><span class="res ${g.res}">${g.res}</span></td><td class="small">${g.opening}</td>
        <td class="small">${g.status === 'you' ? html`<span class="bad-t">You, move ${Math.floor(g.at / 2) + 1}</span>` : g.status === 'them' ? `Opponent, move ${Math.floor(g.at / 2) + 1}` : g.status === 'end' ? 'Stayed in book' : 'Not covered yet'}</td>
        <td>${(() => { const di = g.status === 'you' ? A.deviations.findIndex(d => d.games.includes(g.headers)) : -1; return di >= 0 ? html`<button class="btn sm" data-play="${di}">${icon('play', 14)} Play from here</button>` : ''; })()}</td></tr>`)}</tbody></table></div>`);
  };
  on(out, 'click', '[data-tab]', (e, el) => { tab = el.dataset.tab; draw(); });
  on(out, 'click', '[data-dev]', (e, el) => inspect(out, A.deviations[+el.dataset.dev]));
  on(out, 'click', '[data-play]', (e, el) => playFrom(A.deviations[+el.dataset.play]));
  on(out, 'click', '[data-act="drill"]', () => startSession({ title: 'Your game mistakes', back: '#games', rounds }));
  on(out, 'click', '[data-act="pro"]', () => paywall('Pro shows every mistake from your games and tracks how often you repeat each one.'));
  draw();
}

/** The single most repeated mistake, shown first, with the board and a one-click way to play it again. */
function leak(d) {
  const { b, e, lines } = linesFor(d), m = e.node.mistakes.get(d.played);
  return html`<section class="leak card">
    <div class="leak-board"><div id="leakb"></div></div>
    <div class="leak-body">
      <span class="eyebrow">${icon('target', 14)} Your biggest leak</span>
      <h2 class="h2">You play <span class="mv bad">${moveLabel(d.played, d.ply)}</span> here. The move is <span class="mv good">${moveLabel(e.edge.san, d.ply)}</span>.</h2>
      <p class="muted small">${b.opening.name} · after ${numbered(d.sans) || 'the start'} · ${plural(d.games.length, 'game')} (${d.results.W}W ${d.results.D}D ${d.results.L}L)</p>
      <p>${m ? m.why : e.edge.note || 'This is the move the course plays in this position.'}</p>
      <div class="row"><button class="btn primary lg" data-play="0">${icon('play', 17)} Play from this position</button>${lines.length ? html`<a class="btn lg" href="#opening-${b.opening.id}">Open course</a>` : ''}</div>
    </div></section>`;
}
function mountLeakBoard(out, d) {
  const el = $('#leakb', out); if (!el) return;
  const e = d.expected[0], bd = createBoard(el, { orient: d.color, fen: e.node.fen });
  bd.arrows([arrowFor(d.uci, 'r'), arrowFor(e.edge.uci, 'g')]);
}

function inspect(out, d) {
  const box = $('#inspect', out), e = d.expected[0], b = ctx.catalog.byId.get(e.opening.id);
  const node = e.node, m = node.mistakes.get(d.played), li = [...e.edge.lines].find(i => canAccess(b.opening.lines[i]));
  mount(box, html`<div class="inspect card">
    <div class="boardwrap sm"><div id="ib"></div></div>
    <div class="ins-body">
      <div class="row between"><span class="muted small">${b.opening.name}${li !== undefined ? ` · ${b.opening.lines[li].name}` : ''}</span><button class="iconbtn" data-act="close" aria-label="Close">${icon('x', 18)}</button></div>
      <h2 class="h3">After ${numbered(d.sans) || 'the start'}</h2>
      <p>You played <span class="mv bad">${moveLabel(d.played, d.ply)}</span> in ${plural(d.games.length, 'game')} (${d.results.W}W ${d.results.D}D ${d.results.L}L). The repertoire move is <span class="mv good">${moveLabel(e.edge.san, d.ply)}</span>.</p>
      ${m ? html`<div class="coach ${m.kind === 'dubious' ? 'warn' : 'bad'}"><div class="who">Why ${d.played} is ${m.kind === 'dubious' ? 'dubious' : 'a mistake'}</div><div class="msg">${m.why}</div>${m.punish.length ? html`<div class="reply mono">${numbered([d.played, ...m.punish.map(x => x.san)], d.ply)}</div>` : ''}</div>` : ''}
      <div class="coach good"><div class="who">Why ${e.edge.san}</div><div class="msg">${e.edge.note || 'This is the move the course plays in this position.'}</div></div>
      <div class="row">${li !== undefined ? html`<button class="btn primary" data-act="drillone">${icon('play', 16)} Play from this position</button><a class="btn" href="#opening-${b.opening.id}">Open course</a>` : html`<button class="btn pro" data-act="pro">${icon('lock', 16)} Pro line</button>`}</div>
    </div></div>`);
  const bd = createBoard($('#ib', box), { orient: d.color, fen: node.fen });
  bd.arrows([arrowFor(d.uci, 'r'), arrowFor(e.edge.uci, 'g')]);
  box.querySelector('[data-act="close"]').onclick = () => mount(box, '');
  const one = box.querySelector('[data-act="drillone"]');
  if (one) one.onclick = () => playFrom(d);
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
