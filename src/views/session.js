/**
 * Training session: plays a list of rounds (learn, drill or spar) on the board and shows a summary.
 * The rules of each round live in core/session.js; this file only renders and reacts.
 */
import * as store from '../core/store.js';
import { review, newCard } from '../core/srs.js';
import { Round, planSession } from '../core/session.js';
import { describeMove } from '../core/describe.js';
import { moveLabel, numbered } from '../core/repertoire.js';
import { ctx, cardKey, startSession } from '../app.js';
import { html, mount, on, $, sleep, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { createBoard, arrowFor } from '../ui/board.js';
import { parseSquare } from '../core/engine.js';

const SPEED = { fast: 250, normal: 520, slow: 900 };

export function sessionView(root) {
  const plan = ctx.session;
  if (!plan || !plan.rounds?.length) {
    mount(root, html`<div class="page"><div class="empty big"><h1 class="h2">No session in progress</h1><p class="muted">Pick an opening and start learning, drilling or sparring.</p><div class="row center"><a class="btn primary" href="#openings">Browse openings</a><a class="btn" href="#train">Train</a></div></div></div>`);
    return;
  }
  const delay = SPEED[store.get().settings.speed] || 520;
  const uncovered = new Map(); // opening id -> Set of lines not yet reached (spar)
  for (const r of plan.rounds) if (!uncovered.has(r.built.opening.id)) uncovered.set(r.built.opening.id, new Set(r.lines));
  const S = { i: 0, round: null, token: 0, busy: false, hints: 0, firstTry: 0, studentMoves: 0, missed: [], clean: 0, reached: [] };

  mount(root, html`<div class="sess">
    <div class="sess-board"><div class="boardwrap"><div id="board"></div></div></div>
    <aside class="sess-panel">
      <div class="sp-top"><a class="back" href="${plan.back || '#home'}">${icon('x', 16)} End session</a><span class="pill" id="mode"></span></div>
      <div><p class="muted small" id="where"></p><h1 class="h3" id="title"></h1></div>
      <div class="dots" id="dots" aria-hidden="true"></div>
      <div class="turn" id="turn" aria-live="polite"></div>
      <div class="coach" id="coach" aria-live="polite"></div>
      <div class="moves mono" id="moves"></div>
      <div class="tools"><button class="btn sm" data-act="hint">${icon('bulb', 16)} Hint <kbd>H</kbd></button><button class="btn sm" data-act="restart">${icon('refresh', 16)} Restart <kbd>R</kbd></button><button class="btn sm" data-act="flip" aria-label="Flip board" title="Flip board (F)">${icon('flip', 16)}</button></div>
      <p class="muted small keys">Drag or click a piece to move. Press <kbd>Enter</kbd> for the next round.</p>
    </aside></div>`);

  const board = createBoard($('#board', root), { orient: plan.rounds[0].built.opening.side, onMove });
  const coach = (kind, who, msg, extra = '') => { const el = $('#coach', root); el.className = 'coach' + (kind ? ' ' + kind : ''); mount(el, html`<div class="who">${who}</div><div class="msg">${msg}</div>${extra}`); return el; };
  const noteFor = h => h.note || describeMove(h.fenBefore, h.san, null);

  function dots() {
    mount($('#dots', root), html`${plan.rounds.map((r, i) => html`<i class="${i < S.i ? (S.reached[i]?.clean ? 'ok' : 'slip') : i === S.i ? 'cur' : ''}"></i>`)}`);
  }
  function renderMoves() {
    const r = S.round, hs = r.history;
    let h = '';
    hs.forEach((m, k) => { const ply = r.startPly + k; if (ply % 2 === 0 || k === 0) h += `<span class="n">${Math.floor(ply / 2) + 1}${ply % 2 ? '...' : '.'}</span>`; h += `<span class="${k === hs.length - 1 ? 'cur' : ''} ${m.by === r.side ? 'me' : ''}">${m.san}</span>`; });
    $('#moves', root).innerHTML = h || `<span class="muted">${r.startPly ? 'Starting from the position in your game.' : 'The moves appear here.'}</span>`;
    $('#moves', root).scrollTop = 1e6;
  }
  const turn = (who, text) => { const el = $('#turn', root); el.className = 'turn ' + who; el.innerHTML = String(html`<span class="piece-dot ${who === 'you' ? S.round.side : who === 'opp' ? (S.round.side === 'w' ? 'b' : 'w') : S.round.side}"></span>${text}`); };
  function lastUci() { const h = S.round.history; return h.length ? h[h.length - 1].uci : null; }

  async function startRound() {
    const spec = plan.rounds[S.i], my = ++S.token;
    const b = spec.built, o = b.opening;
    S.round = new Round({ built: b, lines: spec.lines, mode: spec.mode, startFen: spec.startFen, uncovered: spec.spar ? uncovered.get(o.id) : undefined });
    S.hints = 0;
    board.orient(o.side); board.arrows([]); board.mark([]); board.interactive(null);
    board.set(S.round.c.fen(), null);
    const single = spec.lines.length === 1 ? o.lines[spec.lines[0]] : null;
    $('#mode', root).textContent = spec.spar ? 'Spar' : spec.mode === 'learn' ? 'Learn' : spec.fromGame ? 'Your game' : 'Drill';
    $('#where', root).textContent = `${o.name} · ${plan.rounds.length > 1 ? `Round ${S.i + 1} of ${plan.rounds.length}` : 'One line'}`;
    $('#title', root).textContent = spec.fromGame ? 'Find the move you missed' : single ? single.name : 'Mixed lines';
    coach('', spec.mode === 'learn' ? 'Follow the arrows' : spec.fromGame ? 'From your game' : 'Play from memory',
      spec.fromGame ? `This position came up in ${plural(spec.fromGame.count, 'game')}. You played ${spec.fromGame.played}. What does the repertoire play?` : single ? single.idea : 'Your opponent picks from the lines you chose. Answer every move.');
    dots(); renderMoves();
    await step(my);
  }

  async function step(my) {
    S.busy = true;
    for (;;) {
      const s = S.round.next();
      if (s.type === 'done') { S.busy = false; return finishRound(); }
      if (s.type === 'you') break;
      turn('opp', 'Opponent is moving…');
      await sleep(S.round.history.length ? delay : delay + 200);
      if (my !== S.token) return;
      S.round.play(s.edge);
      board.set(S.round.c.fen(), lastUci()); renderMoves();
      const h = S.round.history.at(-1);
      const el = $('#coach', root), html2 = `<div class="reply"><b>${moveLabel(h.san, S.round.ply - 1)}</b> ${h.note ? escapeText(h.note) : ''}</div>`;
      const old = el.querySelector('.reply'); if (old) old.outerHTML = html2; else el.insertAdjacentHTML('beforeend', html2);
    }
    S.busy = false;
    const e = S.round.next().edge;
    board.interactive(S.round.side);
    turn('you', S.round.mode === 'learn' ? 'Your move: follow the arrow' : `Your move as ${S.round.side === 'w' ? 'White' : 'Black'}`);
    board.arrows(S.round.mode === 'learn' ? [arrowFor(e.uci, 'b')] : []);
    board.mark([]);
  }

  async function onMove(from, to) {
    if (S.busy || !S.round) return;
    const plyNo = S.round.ply;
    const res = S.round.attempt(from, to);
    if (res.result === 'illegal') return;
    if (res.result === 'correct') {
      if (S.round.fails === 0 && !S.hintedHere) S.firstTry++;
      S.studentMoves++; S.hintedHere = false;
      S.round.play(res.edge); store.logActivity(1);
      board.set(S.round.c.fen(), lastUci()); board.arrows([]); board.mark([]); board.flash('good'); board.interactive(null);
      const h = S.round.history.at(-1);
      coach('good', `Correct · ${moveLabel(h.san, plyNo)}`, noteFor(h));
      renderMoves();
      return step(S.token);
    }
    // Wrong: show the move, then take it back.
    S.busy = true; board.flash('bad');
    const t = new (S.round.c.constructor)(S.round.c.fen()); t.move(res.san); board.set(t.fen(), res.uci);
    if (!S.missed.some(m => m.key === S.round.key)) S.missed.push({ key: S.round.key, opening: S.round.built.opening.name, played: moveLabel(res.san, plyNo), expected: moveLabel(res.edge.san, plyNo), why: res.mistake?.why || res.edge.note || '' });
    await sleep(600);
    board.set(S.round.c.fen(), lastUci()); S.busy = false;
    const reveal = S.round.mode === 'learn' || S.round.fails >= 2;
    if (res.result === 'mistake') {
      const m = res.mistake;
      const el = coach(m.kind === 'dubious' ? 'warn' : 'bad', `${m.kind === 'dubious' ? 'Dubious' : 'Mistake'} · ${moveLabel(m.san, plyNo)}`, m.why,
        m.punish.length ? html`<div class="row"><button class="btn sm" data-act="punish">${icon('play', 14)} Show why on the board</button></div>` : '');
      el.dataset.mistake = m.san;
    } else if (reveal) {
      coach('bad', `The move is ${moveLabel(res.edge.san, plyNo)}`, res.edge.note || describeMove(S.round.c.fen(), res.edge.san));
    } else {
      coach('bad', `${moveLabel(res.san, plyNo)} is not the repertoire move`, 'Think about what the position needs and try again. Press Hint if you are stuck.');
    }
    if (reveal) board.arrows([arrowFor(res.edge.uci, 'g')]);
  }

  async function showPunish() {
    const node = S.round.node, san = $('#coach', root).dataset.mistake, m = node && node.mistakes.get(san);
    if (!m || S.busy) return;
    S.busy = true; board.interactive(null); board.arrows([]);
    const my = S.token, C = S.round.c.constructor, t = new C(S.round.c.fen()), plyNo = S.round.ply;
    t.move(m.san); board.set(t.fen(), m.uci);
    const seq = [m.san];
    for (const r of m.punish) {
      await sleep(delay + 250); if (my !== S.token) return;
      t.move(r.san); board.set(t.fen(), r.uci); seq.push(r.san);
      coach('bad', 'Why it fails', m.why, html`<div class="reply mono">${numbered(seq, plyNo)}</div>`);
    }
    await sleep(400); if (my !== S.token) return;
    coach('bad', 'Why it fails', m.why, html`<div class="reply mono">${numbered(seq, plyNo)}</div><div class="row"><button class="btn sm primary" data-act="back">Back to the position</button></div>`);
  }

  function finishRound() {
    const r = S.round, spec = plan.rounds[S.i], o = r.built.opening, lines = r.reached();
    const clean = r.slips === 0;
    if (!spec.fromGame) store.update(s => {
      for (const li of lines) {
        const k = cardKey(o.id, o.lines[li].id);
        if (spec.mode === 'learn') { if (!s.srs[k]) s.srs[k] = newCard(); }
        else s.srs[k] = review(s.srs[k], clean);
      }
    });
    if (spec.spar) lines.forEach(l => uncovered.get(o.id)?.delete(l));
    S.reached[S.i] = { clean, lines, opening: o };
    if (clean) S.clean++;
    board.interactive(null); board.arrows([]);
    turn('done', clean ? 'Line complete' : 'Line complete, with slips');
    const name = lines.length === 1 ? o.lines[lines[0]].name : 'these lines';
    const lastIdx = S.i === plan.rounds.length - 1;
    const h = r.history.at(-1);
    coach('good', clean ? 'Line complete' : 'Line complete, with slips', `${spec.spar ? `That was ${name}.` : ''} ${clean ? 'No mistakes.' : `${plural(r.slips, 'slip')}: this line comes back for review soon.`}`,
      html`${h?.note && spec.mode === 'learn' ? html`<div class="reply">${h.note}</div>` : ''}<div class="row"><button class="btn sm primary" data-act="next">${lastIdx ? 'See results' : 'Next round'} ${icon('right', 14)}</button></div>`);
    dots();
  }

  function summary() {
    S.token++;
    const acc = S.studentMoves ? Math.round(S.firstTry / S.studentMoves * 100) : 100;
    const linesDone = [...new Map(S.reached.flatMap(x => x.lines.map(l => [x.opening.id + l, x.opening.lines[l].name]))).values()];
    const b0 = plan.rounds[0].built;
    mount(root, html`<div class="page narrow"><div class="summary card">
      <span class="eyebrow">Session complete</span>
      <h1 class="h1">${acc}% first-try accuracy</h1>
      <div class="kpis"><div class="kpi"><b>${plan.rounds.length}</b><span>rounds</span></div><div class="kpi"><b>${S.clean}</b><span>clean rounds</span></div><div class="kpi"><b>${S.studentMoves}</b><span>moves played</span></div><div class="kpi"><b>${S.missed.length}</b><span>positions missed</span></div></div>
      ${S.missed.length ? html`<h2 class="h3">Positions to remember</h2><ul class="missed">${S.missed.map(m => html`<li><div><span class="mv bad">${m.played}</span> → <span class="mv good">${m.expected}</span> <span class="muted small">${m.opening}</span></div>${m.why ? html`<p class="muted small">${m.why}</p>` : ''}</li>`)}</ul>` : html`<p class="lede">Perfect session. These lines move up in your review schedule.</p>`}
      <p class="muted small">Lines covered: ${linesDone.join(', ')}</p>
      <div class="row"><button class="btn primary" data-act="again">${icon('refresh', 16)} Train again</button>${plan.lines && plan.lines.length > 1 && plan.mode !== 'spar' ? html`<button class="btn" data-act="spar">${icon('bolt', 16)} Spar these lines</button>` : ''}<a class="btn" href="${plan.back || '#home'}">Done</a></div>
    </div></div>`);
    on(root, 'click', '[data-act="again"]', () => startSession({ ...plan, rounds: plan.lines ? planSession({ built: b0, lineIdx: plan.lines, mode: plan.mode, rounds: plan.rounds.length }) : plan.rounds }));
    on(root, 'click', '[data-act="spar"]', () => startSession({ ...plan, mode: 'spar', rounds: planSession({ built: b0, lineIdx: plan.lines, mode: 'spar', rounds: Math.max(3, plan.lines.length) }) }));
  }

  function hint() {
    if (S.busy || !S.round) return;
    const s = S.round.next(); if (s.type !== 'you') return;
    S.round.hint(); S.hints++; S.hintedHere = true;
    if (S.hints === 1 && S.round.mode !== 'learn') { board.mark([parseSquare(s.edge.uci.slice(0, 2))]); coach('', 'Hint', 'Move the highlighted piece.'); }
    else { board.arrows([arrowFor(s.edge.uci, 'g')]); coach('', `Hint · ${moveLabel(s.edge.san, S.round.ply)}`, s.edge.note || describeMove(S.round.c.fen(), s.edge.san)); }
  }

  on(root, 'click', '[data-act]', (e, el) => {
    const a = el.dataset.act;
    if (a === 'hint') hint();
    if (a === 'restart') startRound();
    if (a === 'flip') board.orient(board.orient() === 'w' ? 'b' : 'w');
    if (a === 'punish') showPunish();
    if (a === 'back') { S.busy = false; board.set(S.round.c.fen(), lastUci()); step(S.token); coach('', 'Your move', 'Now find the repertoire move.'); }
    if (a === 'next') { if (S.i < plan.rounds.length - 1) { S.i++; startRound(); } else summary(); }
  });
  const key = e => {
    if (e.target.closest('input,textarea,select') || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'h') hint();
    else if (k === 'r') startRound();
    else if (k === 'f') board.orient(board.orient() === 'w' ? 'b' : 'w');
    else if (k === 'enter' || k === 'arrowright') { const nx = root.querySelector('[data-act="next"]'); if (nx) { e.preventDefault(); nx.click(); } }
  };
  addEventListener('keydown', key);
  startRound();
  return () => { S.token++; removeEventListener('keydown', key); };
}

function escapeText(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
