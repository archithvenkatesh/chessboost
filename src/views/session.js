/**
 * Training session: plays a list of rounds (learn, drill or spar) on the board and shows a summary.
 * The rules of each round live in core/session.js; this file only renders and reacts.
 */
import * as store from '../core/store.js';
import { review, newCard } from '../core/srs.js';
import { Round, planSession } from '../core/session.js';
import { describeMove } from '../core/describe.js';
import { moveLabel, numbered } from '../core/repertoire.js';
import { ctx, cardKey, startSession, paywall, startMix } from '../app.js';
import { html, mount, on, $, sleep, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { createBoard, arrowFor } from '../ui/board.js';
import { dropdown, bindDropdown } from '../ui/controls.js';
import { canAccess, trapLabel, lineStatus } from '../app.js';
import { whatNext } from '../ui/whatnext.js';
import { maybeAskToSignUp } from './auth.js';
import { maybeOfferBuilder } from './onboard.js';
import { parseSquare } from '../core/engine.js';
import { botMove, LEVELS } from '../core/search.js';
import { createEvalBar, evaluate, fmt } from '../ui/evalbar.js';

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
    <div class="sess-board"><div class="boardrow"><div id="evb"></div><div class="boardwrap"><div id="board"></div></div></div></div>
    <aside class="sess-panel">
      <div class="sp-top"><a class="back" href="${plan.back || '#home'}">${icon('left', 16)} ${plan.course ? 'Course' : 'End session'}</a>${plan.course ? '' : html`<span class="pill" id="mode"></span>`}</div>
      ${plan.course ? html`<div class="picker sp-picker"><button class="iconbtn" data-line="-1" aria-label="Previous line">${icon('left', 18)}</button><div id="lsel" class="lsel"></div><button class="iconbtn" data-line="1" aria-label="Next line">${icon('right', 18)}</button></div><p class="muted small" id="where"></p><h1 class="h3" id="title" hidden></h1>${modeTiles(plan)}`
        : html`<div><p class="muted small" id="where"></p><h1 class="h3" id="title"></h1></div><div class="dots" id="dots" aria-hidden="true"></div>`}
      <div class="turn" id="turn" aria-live="polite"></div>
      <div class="coach" id="coach" aria-live="polite"></div>
      <div class="moves mono" id="moves"></div>
      <div class="tools"><button class="btn sm" data-act="hint">${icon('bulb', 16)} Hint <kbd>H</kbd></button><button class="btn sm" data-act="restart">${icon('refresh', 16)} Restart <kbd>R</kbd></button><button class="btn sm" data-act="flip" aria-label="Flip board" title="Flip board (F)">${icon('flip', 16)}</button></div>

    </aside></div>`);

  const evb = createEvalBar($('#evb', root), plan.rounds[0].built.opening.side);
  const board = createBoard($('#board', root), { orient: plan.rounds[0].built.opening.side, onMove, onSet: fen => evb.set(fen), onOrient: o => evb.orient(o) });
  const coach = (kind, who, msg, extra = '') => { const el = $('#coach', root); el.className = 'coach' + (kind ? ' ' + kind : ''); mount(el, html`<div class="who">${who}</div><div class="msg">${msg}</div>${extra}`); return el; };
  const noteFor = h => h.note || describeMove(h.fenBefore, h.san, null);

  function dots() {
    if (!$('#dots', root)) return;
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
    S.playon = false;
    const spec = plan.rounds[S.i], my = ++S.token;
    const b = spec.built, o = b.opening;
    S.round = new Round({ built: b, lines: spec.lines, mode: spec.mode, startFen: spec.startFen, uncovered: spec.spar ? uncovered.get(o.id) : undefined });
    S.hints = 0;
    board.orient(o.side); board.arrows([]); board.mark([]); board.interactive(null);
    board.set(S.round.c.fen(), null);
    const single = spec.lines.length === 1 ? o.lines[spec.lines[0]] : null;
    if ($('#mode', root)) $('#mode', root).textContent = spec.spar ? 'Spar' : spec.mode === 'learn' ? 'Learn' : spec.fromGame ? 'Your game' : 'Drill';
    S.trap = single && single.trap ? single.trap : null;
    $('#where', root).textContent = plan.course ? `${o.name} · ${single.chapter}${S.trap ? ' · ' + trapLabel(S.round.built.lines[spec.lines[0]]) : ''}` : `${o.name} · ${plan.rounds.length > 1 ? `Round ${S.i + 1} of ${plan.rounds.length}` : 'One line'}`;
    $('#title', root).textContent = spec.fromGame ? 'Find the move you missed' : single ? single.name : 'Mixed lines';
    if (S.trap && !spec.fromGame) coach('warn', S.trap.type === 'avoid' ? 'Trap ahead' : 'Set the trap', S.trap.type === 'avoid' ? 'Your opponent is setting a trap. Play the safe moves and do not take the bait.' : 'Play the normal moves and wait. Your opponent will make one natural-looking mistake.');
    else coach('', spec.mode === 'learn' ? 'Follow the arrows' : spec.fromGame ? 'From your game' : 'Play from memory',
      spec.fromGame ? `This position is from your own games. You played ${spec.fromGame.played}. ${spec.fromGame.engine ? 'What is the better move?' : 'What does your course play?'}` : single ? single.idea : 'Your opponent picks from the lines you chose. Answer every move.');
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
      if (S.trap && S.round.history.length - 1 + S.round.startPly === S.trap.at) {
        board.flash('bad');
        coach('bad', S.trap.type === 'avoid' ? `${moveLabel(h.san, S.round.ply - 1)}: here comes the trap` : `${moveLabel(h.san, S.round.ply - 1)} is a blunder`, `${h.note ? escapeText(h.note) + ' ' : ''}${S.trap.type === 'avoid' ? 'Find the safe reply.' : 'Now punish it.'}`);
        continue;
      }
      const el = $('#coach', root), html2 = `<div class="reply"><b>${moveLabel(h.san, S.round.ply - 1)}</b> ${h.note ? escapeText(h.note) : ''}</div>`;
      const old = el.querySelector('.reply'); if (old) old.outerHTML = html2; else el.insertAdjacentHTML('beforeend', html2);
    }
    S.busy = false;
    const e = S.round.next().edge;
    board.interactive(S.round.side);
    const afterTrap = S.trap && S.round.ply > S.trap.at && S.trap.type === 'set';
    turn('you', afterTrap ? 'Punish the mistake' : S.round.mode === 'learn' ? 'Your move: follow the arrow' : `Your move as ${S.round.side === 'w' ? 'White' : 'Black'}`);
    board.arrows(S.round.mode === 'learn' ? [arrowFor(e.uci, 'b')] : []);
    board.mark([]);
  }

  async function onMove(from, to) {
    if (S.playon) return playOnMove(from, to);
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
    if (res.result === 'alt') {
      // A good alternative: say so, take it back calmly, and ask for the course move. No slip.
      S.busy = true;
      const t = new (S.round.c.constructor)(S.round.c.fen()); t.move(res.san); board.set(t.fen(), res.uci);
      await sleep(600);
      board.set(S.round.c.fen(), lastUci()); S.busy = false;
      coach('warn', `${moveLabel(res.san, plyNo)} is also a good move`, `This course plays ${moveLabel(res.edge.san, plyNo)} here, so the lines that follow are built on it. Play the course move to continue.`);
      board.arrows([arrowFor(res.edge.uci, 'g')]);
      return;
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
      coach('bad', `${moveLabel(res.san, plyNo)} is not the move`, 'Think about what the position needs and try again. Press Hint if you are stuck.');
    }
    if (reveal) board.arrows([arrowFor(res.edge.uci, 'g')]);
    // Show what the engine thinks of the wrong move next to the right one.
    const cEl = $('#coach', root), myTok = S.token;
    Promise.all([evaluate(t.fen()), evaluate(S.round.c.fen())]).then(([a, b]) => {
      if (!a || !b || myTok !== S.token || !cEl.isConnected) return;
      const side = S.round.side === 'w' ? 1 : -1, loss = (b.cp - a.cp) * side;
      cEl.insertAdjacentHTML('beforeend', `<div class="evtag"><span class="evn ${loss > 80 ? 'bad' : ''}">${fmt(a.cp)}</span> after ${escapeText(res.san)} · <span class="evn">${fmt(b.cp)}</span> with the better move</div>`);
    });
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
    // Offers come after the last round only, never in the middle of a session.
    if (!spec.fromGame && S.i === plan.rounds.length - 1 && !maybeOfferBuilder()) maybeAskToSignUp();
    S.reached[S.i] = { clean, lines, opening: o };
    if (clean) S.clean++;
    board.interactive(null); board.arrows([]);
    turn('done', clean ? 'Line complete' : 'Line complete, with slips');
    const name = lines.length === 1 ? o.lines[lines[0]].name : 'these lines';
    const lastIdx = S.i === plan.rounds.length - 1;
    const h = r.history.at(-1);
    if (spec.fromGame?.id && clean) store.update(s => { s.practised = { ...(s.practised || {}), [spec.fromGame.id]: Date.now() }; });
    if (plan.course || (spec.fromGame && plan.rounds.length === 1)) {
      const title = S.trap ? (S.trap.type === 'avoid' ? 'Trap avoided' : `Trap complete: ${trapLabel(r.built.lines[spec.lines[0]]).toLowerCase()}`) : clean ? 'Line complete' : 'Line complete, with slips';
      turn('done', title);
      const lineSrc = !spec.fromGame && spec.lines.length === 1 ? o.lines[spec.lines[0]] : null;
      const wn = whatNext(lineSrc?.plan, r.c.fen(), r.side);
      const learned = o.lines.map((l, i) => i).filter(i => canAccess(o.lines[i]) && lineStatus(o.id, o.lines[i]) !== 'new');
      S.wnArrows = wn.arrows;
      coach('good', title, spec.fromGame ? (clean ? 'You found the right move and played the line to the end.' : 'Done. Play it once more to lock it in.') : clean ? (spec.mode === 'learn' ? 'You have seen the whole line. Now play it from memory.' : 'No mistakes. The line moves up in your review schedule.') : `${plural(r.slips, 'slip')}. This line comes back for review soon.`,
        html`${wn.block}<div class="row end-acts">${spec.fromGame
          ? html`<button class="btn sm primary" data-act="again1">${icon('refresh', 14)} Try again</button><a class="btn sm" href="#games">Back to games</a>`
          : html`${spec.mode === 'learn' ? html`<button class="btn sm primary" data-act="mode-drill">${icon('target', 14)} Train it from memory</button>` : html`<button class="btn sm primary" data-act="nextline">Next line ${icon('right', 14)}</button>`}
            ${spec.mode === 'learn' ? html`<button class="btn sm" data-act="nextline">Learn next line ${icon('right', 14)}</button>` : html`<button class="btn sm" data-act="again1">${icon('refresh', 14)} Again</button>`}`}
          <button class="btn sm" data-act="playon">${icon('bolt', 14)} Play on vs computer</button></div>
        ${!spec.fromGame && learned.length >= 3 ? html`<button class="mixcta" data-act="mix">${icon('shuffle', 16)}<span><b>Train a mix</b><small>Your learned ${o.name} lines in random order</small></span>${icon('right', 16)}</button>` : ''}`);
      board.arrows(wn.arrows);
      return;
    }
    coach('good', clean ? 'Line complete' : 'Line complete, with slips', `${spec.spar ? `That was ${name}.` : ''} ${clean ? 'No mistakes.' : spec.fromGame ? 'Play it again later to lock it in.' : `${plural(r.slips, 'slip')}: this line comes back for review soon.`}`,
      html`${h?.note && spec.mode === 'learn' ? html`<div class="reply">${h.note}</div>` : ''}${(() => { const one = lines.length === 1 ? o.lines[lines[0]] : null; const wn = whatNext(one?.plan, r.c.fen(), r.side); S.wnArrows = wn.arrows; board.arrows(wn.arrows); return wn.block; })()}<div class="row"><button class="btn sm primary" data-act="next">${lastIdx ? 'See results' : 'Next round'} ${icon('right', 14)}</button></div>`);
    dots();
  }

  function summary() {
    S.token++;
    const acc = S.studentMoves ? Math.round(S.firstTry / S.studentMoves * 100) : 100;
    const linesDone = [...new Map(S.reached.flatMap(x => x.lines.map(l => [x.opening.id + l, x.opening.lines[l].name]))).values()];
    const spec = plan.rounds[0], b0 = spec.built;
    mount(root, html`<div class="page narrow"><div class="summary card">
      <span class="eyebrow">Session complete</span>
      <h1 class="h1">${acc}% first-try accuracy</h1>
      <div class="kpis"><div class="kpi"><b>${plan.rounds.length}</b><span>rounds</span></div><div class="kpi"><b>${S.clean}</b><span>clean rounds</span></div><div class="kpi"><b>${S.studentMoves}</b><span>moves played</span></div><div class="kpi"><b>${S.missed.length}</b><span>positions missed</span></div></div>
      ${S.missed.length ? html`<h2 class="h3">Positions to remember</h2><ul class="missed">${S.missed.map(m => html`<li><div><span class="mv bad">${m.played}</span> → <span class="mv good">${m.expected}</span> <span class="muted small">${m.opening}</span></div>${m.why ? html`<p class="muted small">${m.why}</p>` : ''}</li>`)}</ul>` : html`<p class="lede">${S.clean < plan.rounds.length ? 'Good work. The ones you needed help with are worth another go.' : spec.fromGame ? 'All clean. Play these moves the next time the position comes up.' : 'Perfect session. These lines move up in your review schedule.'}</p>`}
      ${spec.fromGame ? "" : html`<p class="muted small">Lines covered: ${linesDone.join(', ')}</p>`}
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

  on(root, 'click', '[data-wn]', (e, el) => {
    const on1 = !el.classList.contains('on');
    root.querySelectorAll('[data-wn]').forEach(x => x.classList.remove('on'));
    if (on1) el.classList.add('on');
    board.arrows(on1 ? [arrowFor(el.dataset.wn, el.classList.contains('r') ? 'r' : 'g')] : (S.wnArrows || []));
  });
  on(root, 'click', '[data-act]', (e, el) => {
    const a = el.dataset.act;
    if (a === 'hint') hint();
    if (a === 'restart') startRound();
    if (a === 'flip') board.orient(board.orient() === 'w' ? 'b' : 'w');
    if (a === 'punish') showPunish();
    if (a === 'back') { S.busy = false; board.set(S.round.c.fen(), lastUci()); step(S.token); coach('', 'Your move', 'Now find the repertoire move.'); }
    if (a === 'next') { if (S.i < plan.rounds.length - 1) { S.i++; startRound(); } else summary(); }
    if (a === 'again1') { S.playon = false; startRound(); }
    if (a === 'playon') startPlayOn();
    if (a === 'stopplay') { S.playon = false; board.interactive(null); turn('done', 'Stopped'); coach('', 'Game stopped', 'Press Again to replay the line.', html`<div class="row end-acts"><button class="btn sm primary" data-act="again1">${icon('refresh', 14)} Again</button>${plan.course ? html`<button class="btn sm" data-act="nextline">Next line ${icon('right', 14)}</button>` : ''}</div>`); }
    if (a === 'nextline') courseGo(1);
    if (a === 'mix') { const cb = ctx.catalog.byId.get(plan.course?.id || S.round.built.opening.id), oo = cb.opening; const idx = oo.lines.map((l, i) => i).filter(i => canAccess(oo.lines[i]) && lineStatus(oo.id, oo.lines[i]) !== 'new'); startMix(cb, idx); }
    if (a === 'mode-drill') courseSwitch(plan.course.line, 'drill');
    if (a === 'playnow') { S.busy = false; startPlayOn(); }
    if (a === 'sparcourse') { const cb = ctx.catalog.byId.get(plan.course.id), oo = cb.opening, idx = oo.lines.map((l, i) => i).filter(i => canAccess(oo.lines[i]) && lineStatus(oo.id, oo.lines[i]) !== 'new'); startSession({ title: oo.name, back: plan.back, mode: 'spar', lines: idx, rounds: planSession({ built: cb, lineIdx: idx, mode: 'spar', rounds: Math.min(5, Math.max(3, idx.length)) }) }); }
  });
  const key = e => {
    if (e.target.closest('input,textarea,select') || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'h') hint();
    else if (k === 'r') startRound();
    else if (k === 'f') board.orient(board.orient() === 'w' ? 'b' : 'w');
    else if (k === 'enter' || k === 'arrowright') { const nx = root.querySelector('[data-act="next"], .end-acts .primary'); if (nx) { e.preventDefault(); nx.click(); } }
    else if (k === 'n' && plan.course) courseGo(1);
  };
  addEventListener('keydown', key);

  // Course trainer: pick any line of the opening, switch Learn/Train, step to the next line.
  function courseSwitch(idx, mode) {
    const cb = ctx.catalog.byId.get(plan.course.id), l = cb.opening.lines[idx];
    if (!canAccess(l)) return paywall({ built: cb, line: l, index: idx, reason: `This line is part of Pro. The main lines of the ${cb.opening.name} stay free.` });
    store.update(x => { x.lastLine = { ...(x.lastLine || {}), [cb.opening.id]: idx }; });
    startSession({ ...plan, mode, lines: [idx], course: { id: plan.course.id, line: idx, mode }, rounds: planSession({ built: cb, lineIdx: [idx], mode }) });
  }
  function courseGo(step) {
    const cb = ctx.catalog.byId.get(plan.course.id), n = cb.opening.lines.length;
    // The next line in order. If it is a Pro line, courseSwitch opens the Pro sheet for it.
    courseSwitch((plan.course.line + step + n) % n, plan.course.mode);
  }
  // "Play on": keep playing the final position against the computer at a chosen level.
  function playOnCoach(text) {
    const L = LEVELS.find(l => l.id === store.get().bot) || LEVELS[1];
    coach('', `Playing the computer · ${L.name} (${L.rating})`, text, html`<div class="row end-acts"><div id="lvl"></div><button class="btn sm" data-act="stopplay">Stop</button></div>`);
    mount($('#lvl', root), dropdown({ id: 'botlvl', label: 'Level', value: String(L.id), options: LEVELS.map(l => [String(l.id), `${l.name} ${l.rating}`]) }));
    bindDropdown(root, 'botlvl', v => { store.update(x => { x.bot = +v; }); playOnCoach(text); });
  }
  function playEnded() {
    const c = S.round.c;
    if (!c.moves().length) {
      const msg = c.inCheck() ? (c.turn === S.round.side ? 'Checkmate. The computer won this one.' : 'Checkmate. You won.') : 'Stalemate: a draw.';
      S.playon = false; board.interactive(null); turn('done', 'Game over');
      coach(c.inCheck() && c.turn !== S.round.side ? 'good' : '', 'Game over', msg, html`<div class="row end-acts"><button class="btn sm primary" data-act="again1">${icon('refresh', 14)} Again</button></div>`);
      return true;
    }
    return false;
  }
  async function botTurn() {
    turn('opp', 'Computer is thinking…'); board.interactive(null);
    await sleep(250);
    const mv = botMove(S.round.c.fen(), store.get().bot || 2);
    if (!S.playon || !mv?.san) return;
    const before = S.round.c.fen(); S.round.c.move(mv.san);
    S.round.history.push({ san: mv.san, uci: mv.uci, by: S.round.side === 'w' ? 'b' : 'w', fenBefore: before });
    board.set(S.round.c.fen(), mv.uci); renderMoves();
    if (playEnded()) return;
    turn('you', 'Your move'); board.interactive(S.round.side);
  }
  function startPlayOn() {
    S.playon = true; board.arrows([]);
    playOnCoach('The course is over: from here you are on your own. Play your plan.');
    if (playEnded()) return;
    if (S.round.c.turn === S.round.side) { turn('you', 'Your move'); board.interactive(S.round.side); } else botTurn();
  }
  function playOnMove(from, to) {
    const c = S.round.c, legal = c.moves(), m = legal.find(x => x.from === from && x.to === to && (!x.promo || x.promo.toLowerCase() === 'q'));
    if (!m) return;
    const san = c.san(m, legal), before = c.fen(); c.move(san);
    S.round.history.push({ san, uci: lastUciOf(m), by: S.round.side, fenBefore: before });
    store.logActivity(1);
    board.set(c.fen(), lastUciOf(m)); renderMoves();
    if (playEnded()) return;
    botTurn();
  }
  const lastUciOf = m => 'abcdefgh'[m.from & 7] + ((m.from >> 3) + 1) + 'abcdefgh'[m.to & 7] + ((m.to >> 3) + 1) + (m.promo ? m.promo.toLowerCase() : '');

  if (plan.course) {
    const cb = ctx.catalog.byId.get(plan.course.id);
    const opts = cb.opening.lines.map((l, i) => [String(i), `${l.trap ? '\u2691 ' : ''}${l.name}${canAccess(l) ? '' : ' \u00b7 Pro'}`]);
    mount($('#lsel', root), dropdown({ id: 'sline', label: 'Line', value: String(plan.course.line), options: opts }));
    bindDropdown(root, 'sline', v => courseSwitch(+v, plan.course.mode));
    on(root, 'click', '[data-line]', (e, el) => courseGo(+el.dataset.line));
    on(root, 'click', '[data-mode]', (e, el) => { if (el.dataset.mode !== plan.course.mode) courseSwitch(plan.course.line, el.dataset.mode); });
  }
  startRound();
  return () => { S.token++; removeEventListener('keydown', key); };
}

/** Learn / Train as two big tiles, Spar and Play vs computer as two small ones: the four ways to use a line. */
function modeTiles(plan) {
  const cb = ctx.catalog.byId.get(plan.course.id), o = cb.opening, m = plan.course.mode;
  const learned = o.lines.filter(l => canAccess(l) && lineStatus(o.id, l) !== 'new').length;
  return html`<div class="modes">
    <button class="mode-t learn ${m === 'learn' ? 'on' : ''}" data-mode="learn">${icon('book', 22)}<span><b>Learn</b><small>Follow the arrows</small></span></button>
    <button class="mode-t drill ${m !== 'learn' ? 'on' : ''}" data-mode="drill">${icon('target', 22)}<span><b>Train</b><small>Play it from memory</small></span>${learned ? '' : html`<em>${icon('lock', 12)}</em>`}</button>
    <button class="mode-s" data-act="sparcourse" ${learned > 1 ? '' : 'disabled'} title="${learned > 1 ? 'Your opponent picks the line' : 'Learn two lines to spar'}">${icon('bolt', 17)} Spar</button>
    <button class="mode-s" data-act="playnow" title="Play this position against the computer">${icon('flag', 17)} Play vs computer</button>
  </div>`;
}

function escapeText(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
