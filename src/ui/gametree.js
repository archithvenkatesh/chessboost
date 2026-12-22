/**
 * "Your moves": the player's own opening tree on a board. In every position it shows what they (or their
 * opponents) played, how it scored, what the course plays, and what strong players and Stockfish choose.
 */
import { Chess } from '../core/engine.js';
import { gameTree, scoreOf, lossAt, gameLine, COSTLY, FINE } from '../core/report.js';
import { nameAt } from '../core/names.js';
import { lookup } from '../core/explorer.js';
import { moveLabel } from '../core/repertoire.js';
import { ctx } from '../app.js';
import { html, mount, $ } from './dom.js';
import { icon } from './icons.js';
import { createBoard, staticBoard, arrowFor } from './board.js';
import { createEvalBar } from './evalbar.js';
import { evals, sanOf } from './fixes.js';

const wdl = m => html`<span class="wdl-bar sm"><i class="W" style="flex:${m.W || 0.001}"></i><i class="D" style="flex:${m.D || 0.001}"></i><i class="L" style="flex:${m.L || 0.001}"></i></span>`;
const total = nodeMoves => nodeMoves.reduce((a, m) => ({ W: a.W + m.W, D: a.D + m.D, L: a.L + m.L }), { W: 0, D: 0, L: 0 });
const played = share => share >= 0.995 ? 'Always' : share >= 0.6 ? 'Usually' : share >= 0.3 ? 'Often' : share >= 0.12 ? 'Sometimes' : 'Rarely';

/** Positions a few moves in where the player's results are poor, one per branch: the places to look first. */
export function weakSpots(tree, color) {
  const out = [];
  const walk = (key, sans) => {
    const n = tree.nodes.get(key); if (!n || sans.length > 14) return;
    for (const m of n.moves.values()) {
      if (m.games.length < 2) continue;
      const c = new Chess(n.fen); c.move(m.san);
      const path = [...sans, m.san], sc = scoreOf(m);
      if (path.length >= 4 && n.turn !== color && sc !== null && sc < 45) out.push({ sans: path, key: c.key(), fen: c.fen(), n: m.games.length, score: sc, weight: m.games.length * (50 - sc) });
      walk(c.key(), path);
    }
  };
  walk(tree.root, []);
  out.sort((a, b) => b.weight - a.weight || b.sans.length - a.sans.length);
  const pick = [];
  for (const x of out) if (!pick.some(p => p.key === x.key || p.sans.every((s, i) => x.sans[i] === s) || x.sans.every((s, i) => p.sans[i] === s))) pick.push(x);
  return pick.slice(0, 3);
}

/** @param {(g: object) => void} openGame */
export function treeTab(el, games, openGame, state) {
  const has = c => games.some(g => g.color === c);
  if (!has(state.color)) state.color = has('w') ? 'w' : 'b';
  const color = state.color, tree = gameTree(games, color), spots = weakSpots(tree, color);
  mount(el, html`<div class="gt">
    <section class="gt-left">
      <div class="gt-top"><div class="seg" role="group" aria-label="Colour">${[['w', 'As White'], ['b', 'As Black']].map(([k, l]) => html`<button data-gt-color="${k}" aria-pressed="${k === color}" ${has(k) ? '' : 'disabled'}><span class="side-dot ${k}"></span>${l}</button>`)}</div></div>
      <div class="boardrow"><div id="gtev"></div><div class="boardwrap"><div id="gtb"></div></div></div>
      <div class="gv-nav"><button class="iconbtn" data-gt="start" aria-label="Start position">${icon('first', 18)}</button><button class="iconbtn" data-gt="back" aria-label="Take back">${icon('left', 18)}</button><div class="gt-path mono" id="gtp"></div></div>
    </section>
    <aside class="gt-right">
      <div class="cpanel gt-panel" id="gtm"></div>
      ${spots.length ? html`<div class="cpanel"><h2 class="h3">Where your results drop</h2><div class="gt-spots">${spots.map((s, i) => html`<button class="gt-spot" data-gt-spot="${i}">${staticBoard(s.fen, color, 'thumb')}<span><b>${ctx.names && nearestName(s.sans) || 'This position'}</b><small class="mono">${moveLabel(s.sans.at(-1), s.sans.length - 1)}</small><small class="hot">You score ${s.score}%</small></span>${icon('right', 16)}</button>`)}</div></div>` : ''}
    </aside></div>`);
  const evb = createEvalBar($('#gtev', el), color);
  const board = createBoard($('#gtb', el), { orient: color, onMove, onSet: fen => evb.set(fen), sound: true });
  let token = 0;

  async function show() {
    const c = new Chess(); let last = null;
    for (const s of state.sans) { const m = c.move(s); if (!m) { state.sans = []; return show(); } last = m; }
    const my = ++token, fen = c.fen(), node = tree.nodes.get(c.key()), mine = c.turn === color;
    const sq = i => 'abcdefgh'[i & 7] + ((i >> 3) + 1);
    board.set(fen, last ? sq(last.from) + sq(last.to) : null); board.interactive(c.turn);
    mount($('#gtp', el), html`${state.sans.length ? state.sans.map((s, i) => html`${i % 2 === 0 ? html`<span class="n">${i / 2 + 1}.</span>` : ''}<button class="mv-b ${i === state.sans.length - 1 ? 'cur' : ''}" data-gt-ply="${i + 1}">${s}</button>`) : html`<span class="muted">Starting position. Pick a move to follow your games.</span>`}`);
    $('#gtp .cur', el)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const moves = node ? [...node.moves.values()].sort((a, b) => b.games.length - a.games.length) : [];
    const n = moves.reduce((a, m) => a + m.games.length, 0), sc = scoreOf(total(moves));
    const course = mine ? (ctx.catalog.books[color].get(c.key()) || [])[0] : null;
    const ex = await lookup(fen);
    if (my !== token || !el.isConnected) return;
    const E = evals(), here = E.get(node?.id), best = here?.best ? sanOf(fen, here.best) : ex?.best || '';
    const lossOf = m => { const g = m.games[0]; return lossAt(g, gameLine(g).findIndex(p => p.key === node.key), E); };
    // Stockfish's own choice is only worth showing when the usual move is not already a good one.
    const l0 = moves[0] && mine ? lossOf(moves[0]) : null, tip = mine && best && !(moves[0] && (moves[0].san === best || (l0 !== null && l0 < FINE)));
    const judge = m => {
      if (!mine) return '';
      const loss = lossOf(m);
      return m.san === best || (loss !== null && loss < FINE) ? html`<span class="jd ok" title="Stockfish agrees">${icon('check', 11)}</span>` : loss !== null && loss >= COSTLY ? html`<span class="jd bad" title="Costly, according to Stockfish">!</span>` : '';
    };
    const arrows = moves.slice(0, 3).map(m => arrowFor(m.uci, 'b'));
    if (tip) { const d = new Chess(fen), mv = d.move(best); if (mv) arrows.push(arrowFor(sq(mv.from) + sq(mv.to), 'g')); }
    board.arrows(arrows);
    const nm = ctx.names && (nameAt(ctx.names, fen)?.name || nearestName(state.sans));
    mount($('#gtm', el), html`
      <div><h2 class="h3 gt-name">${nm || (state.sans.length ? 'Your games' : `Your games as ${color === 'w' ? 'White' : 'Black'}`)}</h2>
        ${sc !== null ? html`<div class="gt-score"><b class="${sc < 45 ? 'hot' : ''}">${sc}%</b><span>your score from here</span>${wdl(total(moves))}</div>` : ''}</div>
      ${moves.length ? html`<div class="xt"><div class="xt-h gt-h"><span>${mine ? 'You play' : 'They play'}</span><span>How often</span><span>Your score</span></div>
        ${moves.slice(0, 8).map(m => { const s = scoreOf(m); return html`<button class="xt-r gt-r" data-gt-san="${m.san}"><b class="mono">${m.san}${judge(m)}</b><span class="xt-n"><i style="width:${Math.max(4, Math.round(m.games.length / n * 100))}%"></i><em>${played(m.games.length / n)}</em></span><span class="gt-sc">${wdl(m)}<em class="${s !== null && s < 45 ? 'hot' : ''}">${s === null ? '–' : s + '%'}</em></span></button>`; })}</div>`
        : html`<p class="muted">None of your games went further here.${ex ? ' These are the moves other players choose.' : ''}</p>`}
      ${mine && (course || tip) ? html`<div class="gt-best">
        ${course ? html`<button class="gt-rec" data-gt-san="${course.edge.san}">${icon('book', 16)}<span><small>Your course plays</small><b class="mono">${course.edge.san}</b></span><em>${course.edge.note || ''}</em></button>` : ''}
        ${tip && best !== course?.edge.san ? html`<button class="gt-rec" data-gt-san="${best}">${icon('bolt', 16)}<span><small>Stockfish plays</small><b class="mono">${best}</b></span></button>` : ''}</div>` : ''}
      ${ex ? html`<div class="gt-club"><small class="muted">Other players choose</small><div class="row">${ex.moves.slice(0, 4).map(m => html`<button class="chip" data-gt-san="${m.san}"><span class="mono">${m.san}</span> ${Math.round(m.share * 100)}%</button>`)}</div></div>` : ''}
      ${node && state.sans.length >= 4 ? html`<div class="gt-games"><small class="muted">Latest games from here</small>${moves.flatMap(m => m.games).slice(0, 3).map(g => html`<button class="gt-game" data-gt-game="${games.indexOf(g)}"><span class="res ${g.res}">${{ W: 'Won', L: 'Lost', D: 'Draw' }[g.res] || '–'}</span><span>${g.opponent}</span>${icon('right', 14)}</button>`)}</div>` : ''}`);
  }
  function nearestName(sans) { const c = new Chess(); let nm = ''; for (const s of sans) { c.move(s); nm = nameAt(ctx.names, c.fen())?.name || nm; } return nm; }
  function onMove(from, to) {
    const c = new Chess(); for (const s of state.sans) c.move(s);
    const L = c.moves(), ms = L.filter(m => m.from === from && m.to === to), m = ms.find(x => !x.promo || /q/i.test(x.promo));
    if (m) { state.sans = [...state.sans, c.san(m, L)]; show(); }
  }
  el.onclick = e => {
    const t = e.target.closest('[data-gt],[data-gt-san],[data-gt-ply],[data-gt-color],[data-gt-spot],[data-gt-game]'); if (!t) return;
    const d = t.dataset;
    if (d.gtSan) state.sans = [...state.sans, d.gtSan];
    else if (d.gtPly) state.sans = state.sans.slice(0, +d.gtPly);
    else if (d.gtSpot) state.sans = spots[+d.gtSpot].sans.slice();
    else if (d.gtGame) return openGame(games[+d.gtGame]);
    else if (d.gtColor) { state.color = d.gtColor; state.sans = []; return treeTab(el, games, openGame, state); }
    else if (d.gt === 'back') state.sans = state.sans.slice(0, -1);
    else state.sans = [];
    show();
  };
  show();
}
