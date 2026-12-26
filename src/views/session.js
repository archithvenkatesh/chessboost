/**
 * Training session: plays a list of rounds (learn, drill or spar) on the board.
 * A course line always runs in two steps: Learn (Dart says what to play and why, then you play it), then From memory.
 * Each finished line shows a reward card with one clear next step; longer sessions end with a results page.
 * A round with `finish` starts from a won position of the player's own game and is played out against the computer.
 * The rules of each round live in core/session.js, points in core/xp.js; this file only renders and reacts.
 * While a line is played, the left and right arrows look back through its moves (see `browse`).
 */
import { track } from '../core/track.js';
import * as store from '../core/store.js';
import { review, newCard } from '../core/srs.js';
import { Round, planSession } from '../core/session.js';
import { describeMove } from '../core/describe.js';
import { explainWrong, otherCourse } from '../core/why.js';
import { moveLabel, numbered } from '../core/repertoire.js';
import { levelOf, lineXp, stars, totalXp, xpOn, DAILY_XP, XP } from '../core/xp.js';
import { material } from '../core/verify.js';
import { ctx, cardKey, startSession, paywall, lastCourse } from '../app.js';
import { html, mount, on, $, sleep, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { createBoard, arrowFor, ringOn } from '../ui/board.js';
import { glyph, starRow, statusIcon } from '../ui/glyphs.js';
import { pointed } from '../ui/coach.js';
import { dart, feel } from '../ui/dart.js';
import { pieceSrc } from '../ui/pieces.js';
import { confetti } from '../ui/confetti.js';
import { play } from '../ui/sound.js';
import { dropdown, bindDropdown } from '../ui/controls.js';
import { canAccess, trapLabel, lineStatus } from '../app.js';
import { whatNext } from '../ui/whatnext.js';
import { parseSquare } from '../core/engine.js';
import { botMove, LEVELS } from '../core/search.js';
import { createEvalBar, evaluate, fmt } from '../ui/evalbar.js';

const SPEED = { fast: 200, normal: 420, slow: 850 };

export function sessionView(root) {
  const plan = ctx.session || lastCourse(); // a reloaded page carries on with the same course line
  if (!plan || !plan.rounds?.length) {
    mount(root, html`<div class="page"><div class="empty big"><h1 class="h2">No session in progress</h1><p class="muted">Pick an opening and start learning, drilling or sparring.</p><div class="row center"><a class="btn primary" href="#openings">Browse openings</a><a class="btn" href="#train">Train</a></div></div></div>`);
    return;
  }
  const delay = SPEED[store.get().settings.speed] || 520;
  const uncovered = new Map(); // opening id -> Set of lines not yet reached (spar)
  for (const r of plan.rounds) if (!uncovered.has(r.built.opening.id)) uncovered.set(r.built.opening.id, new Set(r.lines));
  const S = { i: 0, round: null, token: 0, busy: false, hints: 0, firstTry: 0, studentMoves: 0, missed: [], clean: 0, reached: [], combo: 0, best: 0, xp: 0, finished: false };

  const cId = plan.course?.id, first = plan.rounds[0].built.opening;
  mount(root, html`<div class="sess">
    <div class="sess-board"><div class="boardrow"><div id="evb"></div><div class="boardwrap"><div id="board"></div></div></div></div>
    <aside class="sess-panel">
      <div class="sp-top"><a class="iconbtn sp-x" href="${plan.back || '#home'}" aria-label="${plan.course ? `Back to ${first.name}` : 'End session'}" title="${plan.course ? `Back to ${first.name}` : 'End session'}">${icon('x', 20)}</a>
        <div class="sp-bar" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="100" id="prog"><i></i></div>
        <span class="combo" id="combo" title="Correct moves in a row" hidden></span></div>
      ${plan.course ? html`<div class="lp"><button class="lp-btn" id="lpbtn" aria-haspopup="true" aria-expanded="false"><span><small id="where"></small><b id="title"></b></span>${icon('down', 18)}</button><div class="lp-menu" id="lpmenu" hidden></div></div>${stepper(plan)}`
        : html`<div class="lp-plain"><small id="where"></small><b id="title"></b></div>`}
      <div class="talk" id="talk">
        <div class="talk-h">${glyph('coach', 44)}<div class="turn" id="turn" aria-live="polite"></div></div>
        <div class="coach" id="coach" aria-live="polite"></div>
        <div class="look" id="look" hidden></div>
      </div>
      <div class="moves mono" id="moves" aria-label="Moves"></div>
      <div class="tools">
        <button class="btn nav-b" data-act="prev" aria-label="Previous move" title="Previous move (left arrow)">${icon('left', 22)}</button>
        <button class="btn nav-b" data-act="fwd" aria-label="Next move" title="Next move (right arrow)">${icon('right', 22)}</button>
        <button class="btn hint-b" data-act="hint" title="Hint (H)">${icon('bulb', 18)} Hint</button>
        <button class="btn nav-b" data-act="restart" aria-label="Start this line again" title="Start this line again (R)">${icon('refresh', 18)}</button>
        <button class="btn nav-b" data-act="flip" aria-label="Flip board" title="Flip board (F)">${icon('flip', 18)}</button>
      </div>
    </aside></div>`);

  const evb = createEvalBar($('#evb', root), first.side);
  const bd = createBoard($('#board', root), { orient: first.side, onMove, onSet: fen => evb.set(fen), onOrient: o => evb.orient(o) });
  /**
   * The live position goes through this wrapper. While the player looks back at earlier moves (`look` is the
   * number of moves shown), changes are remembered and drawn once they return; a new live move returns at once.
   */
  const live = { look: null, fen: null, uci: null, side: null, arrows: [], marks: [] };
  const board = {
    set(fen, uci) { live.fen = fen; live.uci = uci; endLook(); bd.set(fen, uci); },
    interactive(c) { live.side = c; if (live.look === null) bd.interactive(c); },
    arrows(a) { live.arrows = a || []; if (live.look === null) bd.arrows(live.arrows); },
    mark(l) { live.marks = l || []; if (live.look === null) bd.mark(live.marks); },
    flash: (...a) => bd.flash(...a), orient: o => bd.orient(o),
  };
  function endLook() {
    if (live.look === null) return;
    live.look = null; $('#look', root).hidden = true; $('#talk', root).classList.remove('looking');
    bd.interactive(live.side); bd.arrows(live.arrows); bd.mark(live.marks);
  }
  /** Shows the position after `k` moves of this line. The last one is the live position. */
  function browse(k) {
    const hs = S.round?.history || []; if (!hs.length) return;
    k = Math.max(0, Math.min(k, hs.length));
    if (k === (live.look ?? hs.length)) return;
    if (k === hs.length) { endLook(); bd.set(live.fen, live.uci); bd.arrows(live.arrows); bd.mark(live.marks); return renderMoves(); }
    live.look = k;
    bd.interactive(null); bd.arrows([]); bd.mark([]);
    bd.set(hs[k].fenBefore, k ? hs[k - 1].uci : null);
    const h = k ? hs[k - 1] : null;
    $('#talk', root).classList.add('looking'); $('#look', root).hidden = false;
    mount($('#look', root), html`<div class="who">${icon('clock', 14)} Looking back${h ? ` · ${moveLabel(h.san, S.round.startPly + k - 1)}` : ''}</div>
      <div class="msg">${h ? noteFor(h) : 'The start of the line.'}</div><button class="btn sm" data-act="tolive">Back to the current move ${icon('right', 14)}</button>`);
    renderMoves();
  }
  const step1 = d => browse((live.look ?? S.round?.history.length ?? 0) + d);
  const coach = (kind, who, msg, extra = '', first = '') => { const el = $('#coach', root); el.className = 'coach' + (kind ? ' ' + kind : ''); $('.sess', root)?.classList.remove('ended'); feel($('.talk-h', root), { good: 'glad', bad: 'look', warn: 'look' }[kind] || 'hi'); mount(el, html`${first}<div class="who">${who}</div><div class="msg">${msg}</div>${extra}`); el.scrollTop = 0; return el; };
  const noteFor = h => h.note || describeMove(h.fenBefore, h.san, null);
  /**
   * Learn: what the opponent just did, then what to play now and why, before the move is made. The squares and moves he
   * names get a ring on the board; only the move to play gets an arrow, so there is no doubt which one it is.
   */
  function teach(e) {
    const r = S.round, last = r.history.at(-1), ply = r.ply, fen = r.c.fen(), slip = S.trap && last && r.ply - 1 === S.trap.at;
    const p = pointed(e.note || describeMove(fen, e.san, last?.uci), fen, 3), to = parseSquare(e.uci.slice(2, 4));
    const news = !last ? S.intro : slip ? (S.trap.type === 'avoid' ? `Here comes the trap. ${last.note || ''}` : `That is a blunder. ${last.note || ''}`) : last.note;
    coach('', html`Now ${moveLabel(e.san, ply)}`, p.text, '', last || news ? html`<div class="news">${last ? html`<b>${moveLabel(last.san, ply - 1)}</b> ` : ''}${news || ''}</div>` : '');
    const spots = [...new Set(p.marks.map(m => m.ring ? m.from : m.to))].filter(s => s !== to);
    board.arrows([...spots.map(s => ringOn(s, 'b')), arrowFor(e.uci, 'b')]);
  }

  /** The bar on top fills with every move; in longer sessions each round is one part of it. */
  function progressBar(done = false) {
    const r = S.round, spec = plan.rounds[S.i], n = spec.finish ? 60 : Math.max(...spec.lines.map(l => r.built.lines[l].plies.length)) - r.startPly;
    const part = done ? 1 : Math.min(.98, r.history.length / Math.max(1, n)), pct = Math.round((S.i + part) / plan.rounds.length * 100);
    const el = $('#prog', root); el.firstElementChild.style.width = pct + '%'; el.setAttribute('aria-valuenow', pct);
  }
  function combo(n) {
    S.combo = n; S.best = Math.max(S.best, n);
    const el = $('#combo', root); el.hidden = n < 3; if (n < 3) return;
    mount(el, html`${icon('bolt', 15)}<b>${n}</b>`); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  }
  function renderMoves() {
    const r = S.round, hs = r.history, at = live.look ?? hs.length;
    let h = '';
    hs.forEach((m, k) => { const ply = r.startPly + k; if (ply % 2 === 0 || k === 0) h += `<span class="n">${Math.floor(ply / 2) + 1}${ply % 2 ? '...' : '.'}</span>`; h += `<button class="mv-b ${k === at - 1 ? 'cur' : ''} ${m.by === r.side ? 'me' : ''}" data-ply="${k + 1}">${m.san}</button>`; });
    const el = $('#moves', root); el.innerHTML = h; const now = el.querySelector('.cur');
    if (now) { el.scrollTop = now.offsetTop - el.clientHeight / 2; el.scrollLeft = now.offsetLeft - el.clientWidth + 90; }
    $('[data-act=prev]', root).disabled = !at; $('[data-act=fwd]', root).disabled = at >= hs.length;
  }
  const turn = (who, text) => { const el = $('#turn', root); el.className = 'turn ' + who; el.innerHTML = String(html`<span class="piece-dot ${who === 'you' ? S.round.side : who === 'opp' ? (S.round.side === 'w' ? 'b' : 'w') : S.round.side}"></span>${text}`); };
  function lastUci() { const h = S.round.history; return h.length ? h[h.length - 1].uci : null; }

  async function startRound() {
    S.playon = false;
    const spec = plan.rounds[S.i], my = ++S.token;
    const b = spec.built, o = b.opening;
    S.round = new Round({ built: b, lines: spec.lines, mode: spec.mode, startFen: spec.startFen, uncovered: spec.spar ? uncovered.get(o.id) : undefined,
      elsewhere: spec.fromGame ? undefined : (k, san) => otherCourse(ctx.catalog.books[o.side].get(k), san, o.id) });
    S.hints = 0; S.hintedHere = false;
    board.orient(o.side); board.arrows([]); board.mark([]); board.interactive(null);
    board.set(S.round.c.fen(), null);
    const single = spec.lines.length === 1 ? o.lines[spec.lines[0]] : null;
    if (spec.finish) {
      S.trap = null; $('#where', root).textContent = o.name; $('#title', root).textContent = single.name;
      progressBar(); renderMoves();
      return startPlayOn(`You were winning here${spec.finish.vs ? ` against ${spec.finish.vs}` : ''}, and ${spec.finish.res === 'L' ? 'lost' : 'it ended in a draw'}. Finish it this time.`);
    }
    S.trap = single && single.trap ? single.trap : null;
    $('#where', root).textContent = `${o.name}${plan.course && S.trap ? ' · ' + trapLabel(S.round.built.lines[spec.lines[0]]) : spec.spar ? ' · Spar' : ''}`;
    $('#title', root).textContent = spec.fromGame ? 'Find the move you missed' : single ? single.name : 'Your opponent picks the line';
    S.intro = S.trap ? (S.trap.type === 'avoid' ? 'Your opponent will set a trap here. Play the safe moves and do not take the bait.' : 'We set a trap. Play the normal moves and wait for one natural-looking mistake.') : single?.idea || '';
    if (S.trap && !spec.fromGame) coach('warn', S.trap.type === 'avoid' ? 'Trap ahead' : 'Set the trap', S.trap.type === 'avoid' ? 'Your opponent is setting a trap. Play the safe moves and do not take the bait.' : 'Play the normal moves and wait. Your opponent will make one natural-looking mistake.');
    else coach('', spec.fromGame ? 'From your game' : '',
      spec.fromGame ? `${spec.fromGame.vs ? `You had this position against ${spec.fromGame.vs}` : 'This position is from your own games'}, and played ${moveLabel(spec.fromGame.played, S.round.ply)}. ${spec.fromGame.engine ? 'What is the better move?' : 'What does your course play?'}` : single ? single.idea : 'Your opponent picks from the lines you chose. Answer every move.');
    progressBar(); renderMoves();
    await step(my);
  }

  async function step(my) {
    S.busy = true;
    for (;;) {
      const s = S.round.next();
      if (s.type === 'done') { S.busy = false; return finishRound(); }
      if (s.type === 'you') break;
      turn('opp', 'Opponent');
      await sleep(S.round.history.length ? delay : delay + 200);
      if (my !== S.token) return;
      S.round.play(s.edge);
      board.set(S.round.c.fen(), lastUci()); renderMoves(); progressBar();
      const h = S.round.history.at(-1);
      if (S.round.mode === 'learn') { if (S.trap && S.round.ply - 1 === S.trap.at) board.flash('bad'); continue; } // teach() tells it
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
    turn('you', afterTrap ? 'Punish the mistake' : S.round.mode === 'learn' ? 'Your move: follow the arrow' : plan.rounds[S.i].fromGame ? 'Your move' : 'Your move, from memory');
    board.mark([]);
    if (S.round.mode === 'learn') teach(e); else board.arrows([]);
  }

  async function onMove(from, to) {
    if (S.playon) return playOnMove(from, to);
    if (S.busy || !S.round) return;
    const plyNo = S.round.ply;
    const res = S.round.attempt(from, to);
    if (res.result === 'illegal') return;
    if (res.result === 'correct') {
      const clean = S.round.fails === 0 && !S.hintedHere;
      if (clean) S.firstTry++;
      S.studentMoves++; S.hintedHere = false; S.hints = 0;
      if (S.round.mode !== 'learn') combo(clean ? S.combo + 1 : 0);
      S.round.play(res.edge); store.logActivity(1);
      board.set(S.round.c.fen(), lastUci()); board.arrows([]); board.mark([]); board.flash('good', to, S.combo); board.interactive(null); progressBar();
      const h = S.round.history.at(-1), told = S.round.mode === 'learn' && clean && $('#coach .who', root);
      if (told) { $('#coach', root).className = 'coach good'; told.textContent = moveLabel(h.san, plyNo); } // the reason is on screen already
      else coach('good', moveLabel(h.san, plyNo), noteFor(h));
      renderMoves();
      return step(S.token);
    }
    if (res.result === 'alt') {
      // A good alternative: say so, take it back calmly, and ask for the course move. No slip.
      S.busy = true;
      const t = new (S.round.c.constructor)(S.round.c.fen()); t.move(res.san); board.set(t.fen(), res.uci);
      const tok = S.token;
      await sleep(600);
      if (tok !== S.token) return;
      board.set(S.round.c.fen(), lastUci()); S.busy = false;
      const text = `This course plays ${moveLabel(res.edge.san, plyNo)} here, so the lines that follow are built on it. Play the course move to continue.`;
      if (res.course) coach('warn', `${moveLabel(res.san, plyNo)} is from another course`, `${res.course.name} plays it here. ${text}`, html`<div class="row"><a class="btn sm" href="#opening-${res.course.id}">Open ${res.course.name}</a></div>`);
      else coach('warn', `${moveLabel(res.san, plyNo)} is also a good move`, text);
      board.arrows([arrowFor(res.edge.uci, 'g')]);
      return;
    }
    // Wrong: show the move, then take it back.
    S.busy = true; if (S.round.mode !== 'learn') combo(0);
    const t = new (S.round.c.constructor)(S.round.c.fen()); t.move(res.san); board.set(t.fen(), res.uci); board.interactive(null); board.flash('bad', to);
    const tok = S.token;
    await sleep(330); // let the move land on the board before the search below
    if (tok !== S.token) return;
    const why = res.mistake ? null : explainWrong(S.round.c.fen(), res.san, res.edge.san);
    S.punish = res.mistake?.punish.length ? res.mistake : why?.punish.length ? { san: res.san, uci: res.uci, why: why.text, punish: why.punish } : null;
    if (!S.missed.some(m => m.key === S.round.key)) S.missed.push({ key: S.round.key, opening: S.round.built.opening.name, played: moveLabel(res.san, plyNo), expected: moveLabel(res.edge.san, plyNo), why: res.mistake?.why || (why && why.kind !== 'calm' ? why.text : '') || res.edge.note || '' });
    await sleep(320);
    if (tok !== S.token) return;
    board.set(S.round.c.fen(), lastUci()); board.interactive(S.round.side); S.busy = false;
    const reveal = S.round.mode === 'learn' || S.round.fails >= 2;
    if (res.result === 'mistake') {
      const m = res.mistake;
      coach(m.kind === 'dubious' ? 'warn' : 'bad', `${m.kind === 'dubious' ? 'Dubious' : 'Mistake'} · ${moveLabel(m.san, plyNo)}`, m.why,
        S.punish ? showWhy() : '');
    } else if (reveal) {
      coach('bad', `The move is ${moveLabel(res.edge.san, plyNo)}`, res.edge.note || describeMove(S.round.c.fen(), res.edge.san), html`${why ? html`<div class="reply why-t"><b>${moveLabel(res.san, plyNo)}</b> <span>${why.text}</span></div>` : ''}${S.punish ? showWhy() : ''}`);
    } else {
      coach('bad', `${moveLabel(res.san, plyNo)} is not the move`, html`<span class="why-t"><span>${why ? why.text : 'Think about what the position needs.'}</span></span> Try again, or press Hint.`, S.punish ? showWhy() : '');
    }
    if (reveal) board.arrows([arrowFor(res.edge.uci, 'g')]);
    // Show what the engine thinks of the wrong move next to the right one.
    const cEl = $('#coach', root), card = cEl.firstElementChild, myTok = S.token;
    Promise.all([evaluate(t.fen()), evaluate(S.round.c.fen())]).then(([a, b]) => {
      if (!a || !b || myTok !== S.token || !card.isConnected) return; // the card has changed since
      const side = S.round.side === 'w' ? 1 : -1, loss = (b.cp - a.cp) * side;
      // The engine sees further than the short search: never call a move harmless when it is not.
      const calm = why?.kind === 'calm' && loss > 120 && $('.why-t span', cEl); if (calm) calm.textContent = 'Nothing falls at once, but it gives your opponent a strong reply.';
      cEl.insertAdjacentHTML('beforeend', `<div class="evtag"><span class="evn ${loss > 80 ? 'bad' : ''}">${fmt(a.cp)}</span> after ${escapeText(res.san)} · <span class="evn">${fmt(b.cp)}</span> with the better move</div>`);
    });
  }

  const showWhy = () => html`<div class="row"><button class="btn sm" data-act="punish">${icon('play', 14)} Show why on the board</button></div>`;
  async function showPunish() {
    const m = S.punish;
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

  /** Saves the result of the round and returns what was earned, for the reward card. */
  function saveRound(clean, lines) {
    const spec = plan.rounds[S.i], o = S.round.built.opening, key = li => cardKey(o.id, o.lines[li].id);
    const was = store.get(), before = levelOf(totalXp(was)), had = xpOn(was, store.today()), fresh = !was.srs[key(lines[0])], due = lines.some(li => lineStatus(o.id, o.lines[li]) === 'due');
    const xp = lineXp({ mode: spec.mode, clean, fresh });
    if (!spec.fromGame) store.update(s => {
      for (const li of lines) {
        const k = key(li);
        if (spec.mode === 'learn') { if (!s.srs[k]) s.srs[k] = newCard(); }
        else s.srs[k] = review(s.srs[k], clean);
      }
    });
    if (spec.fromGame?.id && clean) store.update(s => { s.practised = { ...(s.practised || {}), [spec.fromGame.id]: Date.now() }; });
    // For the coach's plan of the day (ui/today.js).
    if (spec.fromGame ? clean : spec.mode === 'learn' ? fresh : due) store.logDone(spec.fromGame ? 'fix' : spec.mode === 'learn' ? 'learn' : 'review');
    store.addXp(xp); S.xp += xp;
    const now = store.get(), level = levelOf(totalXp(now)), today = xpOn(now, store.today());
    return { xp, level, levelUp: level.level > before.level, today, goalNow: had < DAILY_XP && today >= DAILY_XP, stars: spec.fromGame || lines.length !== 1 ? 0 : stars(now.srs[key(lines[0])]) };
  }
  /** What to do after a course line: the next new line, then one that is due, then the first Pro line. */
  function nextLine() {
    const o = ctx.catalog.byId.get(cId).opening, n = o.lines.length, order = Array.from({ length: n - 1 }, (_, k) => (plan.course.line + 1 + k) % n);
    const open = order.filter(i => canAccess(o.lines[i])), st = i => lineStatus(o.id, o.lines[i]);
    const i = open.find(k => st(k) === 'new') ?? open.find(k => st(k) === 'due') ?? order.find(k => !canAccess(o.lines[k])) ?? open[0];
    return i === undefined ? null : { i, line: o.lines[i], mode: st(i) === 'new' ? 'learn' : 'drill' };
  }

  function finishRound() {
    const r = S.round, spec = plan.rounds[S.i], o = r.built.opening, lines = r.reached(), learn = spec.mode === 'learn';
    const clean = r.slips === 0, got = saveRound(clean, lines);
    if (spec.spar) lines.forEach(l => uncovered.get(o.id)?.delete(l));
    S.finished = true; track('line_finished');
    S.reached[S.i] = { clean, lines, opening: o };
    if (clean) S.clean++;
    board.interactive(null); progressBar(true); turn('done', '');
    const one = !spec.fromGame && lines.length === 1 ? o.lines[lines[0]] : null, wn = whatNext(one?.plan, r.c.fen(), r.side);
    S.wnArrows = wn.arrows; board.arrows(wn.arrows);
    const nx = plan.course && !learn ? nextLine() : null, lastIdx = S.i === plan.rounds.length - 1;
    const title = S.trap && !learn ? (S.trap.type === 'avoid' ? 'Trap avoided' : 'Trap complete') : learn ? 'Line learned' : clean ? 'Perfect' : spec.fromGame ? 'Found it' : 'Line complete';
    const sub = learn ? 'Now play it without the arrows.' : clean ? (spec.fromGame ? 'You found the better move.' : 'No mistakes.') : `${plural(r.slips, 'slip')}. ${spec.fromGame ? 'Play it once more to lock it in.' : 'This line comes back soon.'}`;
    const B = (act, ic, text, main) => html`<button class="btn ${main ? 'primary xl' : ''}" data-act="${act}">${ic && main ? icon(ic, 18) : ''}<span>${text}</span></button>`;
    const acts = plan.course
      ? learn ? [B('mode-drill', 'target', 'Play it from memory', true), B('nextline', '', 'Skip to the next line')]
        : clean ? [nx ? B('nextline', 'play', nx.mode === 'learn' ? 'Learn the next line' : 'Next line', true) : B('again1', 'refresh', 'Play again', true), nx ? B('again1', '', 'Play again') : '', B('playon', '', 'Play on vs computer')]
        : [B('again1', 'refresh', 'Try again', true), nx ? B('nextline', '', 'Next line') : '', B('playon', '', 'Play on vs computer')]
      : spec.fromGame && plan.rounds.length === 1 ? [B('again1', 'refresh', 'Play again', true), html`<a class="btn" href="${plan.back || '#games'}">Done</a>`, B('playon', '', 'Play on vs computer')]
      : [B('next', lastIdx ? 'trophy' : 'right', lastIdx ? 'See results' : 'Next', true)];
    // A position from the player's own game: say once more why the move is good, or a puzzle of one move ends without a reason.
    const why = spec.fromGame ? r.history.flatMap((h, k) => h.by === r.side && h.note ? [[moveLabel(h.san, r.startPly + k), h.note]] : []).slice(0, 2) : [];
    const el = coach(`win ${clean ? '' : 'slips'}`, '', '', '');
    $('.sess', root).classList.add('ended');
    mount(el, html`<div class="win-h with">${dart(clean || learn ? 'glad' : 'hi', 118)}<div>${got.stars ? html`<div class="win-stars">${starRow(got.stars, 34)}</div>` : ''}
        <h2>${title}</h2><p>${sub}</p></div></div>
      ${why.length ? html`<div class="win-why">${why.map(([mv, note]) => html`<p><span class="mv good">${mv}</span> ${note}</p>`)}</div>` : ''}
      <div class="win-row"><span class="wxp">+${got.xp} XP</span>${!learn && S.best >= 5 ? html`<span class="cb">${icon('bolt', 15)} ${S.best} in a row</span>` : ''}<span class="fl">${icon('flame', 15)} ${plural(store.streak(), 'day')}</span></div>
      ${got.levelUp ? html`<div class="lvup"><img src="${pieceSrc(got.level.piece)}" alt=""><span><b>Level ${got.level.level}</b><small>${got.level.rank}</small></span></div>` : ''}
      ${goalBar(got)}
      <div class="win-acts">${acts}</div>
      ${wn.block}`);
    if (clean || learn) { play('win'); confetti($('#board', root), { count: learn ? 45 : 80 }); }
    if (got.levelUp) play('level');
    if (innerWidth <= 900) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  const goalBar = got => html`<div class="goalb ${got.today >= DAILY_XP ? 'full' : ''}"><div class="bar"><i style="--from:${Math.min(100, (got.today - got.xp) / DAILY_XP * 100)}%;width:${Math.min(100, got.today / DAILY_XP * 100)}%"></i></div><small>${got.today >= DAILY_XP ? html`${icon('check2', 13)} Daily goal done` : `Daily goal ${got.today}/${DAILY_XP} XP`}</small></div>`;

  function summary() {
    S.token++;
    const acc = S.studentMoves ? Math.round(S.firstTry / S.studentMoves * 100) : 100;
    const linesDone = [...new Map(S.reached.flatMap(x => x.lines.map(l => [x.opening.id + l, x.opening.lines[l].name]))).values()];
    const spec = plan.rounds[0], b0 = spec.built;
    const lv = levelOf(totalXp(store.get()));
    mount(root, html`<div class="page narrow"><div class="summary card">
      <div class="sum-h"><img src="${pieceSrc(lv.piece)}" alt=""><h1 class="h1">${acc >= 95 ? 'Perfect session' : acc >= 70 ? 'Good session' : 'Session done'}</h1></div>
      <div class="kpis sum-k"><div class="kpi wxp"><b>+${S.xp}</b><span>XP</span></div><div class="kpi"><b>${acc}%</b><span>right first time</span></div><div class="kpi"><b>${S.best}</b><span>best run</span></div><div class="kpi fl"><b>${store.streak()}</b><span>day streak</span></div></div>
      <div class="lvline"><b>Level ${lv.level}</b><div class="bar"><i style="width:${lv.pct}%"></i></div><small>${lv.left} XP to level ${lv.level + 1}</small></div>
      ${S.missed.length ? html`<h2 class="h3">Moves to remember</h2><ul class="missed">${S.missed.map(m => html`<li><div><span class="mv bad">${m.played}</span> → <span class="mv good">${m.expected}</span> <span class="muted small">${m.opening}</span></div>${m.why ? html`<p class="muted small">${m.why}</p>` : ''}</li>`)}</ul>` : ''}
      ${spec.fromGame ? '' : html`<ul class="sum-l">${linesDone.map(x => html`<li>${icon('check2', 14)} ${x}</li>`)}</ul>`}
      <div class="row"><a class="btn primary lg" href="${plan.back || '#home'}">Done</a><button class="btn lg" data-act="again">${icon('refresh', 16)} Again</button>${plan.lines && plan.lines.length > 1 && plan.mode !== 'spar' ? html`<button class="btn lg" data-act="spar">${icon('bolt', 16)} Spar these lines</button>` : ''}</div>
    </div></div>`);
    play('win'); if (acc >= 60) confetti($('.summary', root), { count: 110, ms: 1900 });
    on(root, 'click', '[data-act="again"]', () => startSession({ ...plan, rounds: plan.lines ? planSession({ built: b0, lineIdx: plan.lines, mode: plan.mode, rounds: plan.rounds.length }) : plan.rounds }));
    on(root, 'click', '[data-act="spar"]', () => startSession({ ...plan, mode: 'spar', rounds: planSession({ built: b0, lineIdx: plan.lines, mode: 'spar', rounds: Math.max(3, plan.lines.length) }) }));
  }

  function hint() {
    if (S.busy || !S.round) return;
    if (S.playon) { // against the computer: the engine's move
      const fen = S.round.c.fen(); if (S.round.c.turn !== S.round.side) return;
      return void evaluate(fen).then(r => { if (r?.bestUci && S.playon && S.round.c.fen() === fen) board.arrows([arrowFor(r.bestUci, 'g')]); });
    }
    const s = S.round.next(); if (s.type !== 'you') return;
    if (live.look !== null) browse(S.round.history.length);
    if (!S.hintedHere) S.round.hint(); // several hints on one move count as one slip
    S.hints++; S.hintedHere = true;
    if (S.hints === 1 && S.round.mode !== 'learn') { board.mark([parseSquare(s.edge.uci.slice(0, 2))]); coach('', 'Hint', 'Move the highlighted piece.'); }
    else { board.arrows([arrowFor(s.edge.uci, 'g')]); coach('', `Hint · ${moveLabel(s.edge.san, S.round.ply)}`, s.edge.note || describeMove(S.round.c.fen(), s.edge.san)); }
  }

  on(root, 'click', '[data-wn]', (e, el) => {
    const on1 = !el.classList.contains('on');
    root.querySelectorAll('[data-wn]').forEach(x => x.classList.remove('on'));
    if (on1) el.classList.add('on');
    if (live.look !== null) browse(S.round.history.length);
    bd.arrows(on1 ? [arrowFor(el.dataset.wn, el.classList.contains('r') ? 'r' : 'g')] : (S.wnArrows || []));
  });
  on(root, 'click', '[data-act]', (e, el) => {
    const a = el.dataset.act;
    if (a === 'hint') hint();
    if (a === 'prev') step1(-1);
    if (a === 'fwd') step1(1);
    if (a === 'tolive') browse(S.round.history.length);
    if (a === 'restart') startRound();
    if (a === 'flip') board.orient(board.orient() === 'w' ? 'b' : 'w');
    if (a === 'punish') showPunish();
    if (a === 'back') { S.busy = false; board.set(S.round.c.fen(), lastUci()); step(S.token); if (S.round.mode !== 'learn') coach('', 'Your move', 'Now find the repertoire move.'); }
    if (a === 'next') { if (S.i < plan.rounds.length - 1) { S.i++; startRound(); } else summary(); }
    if (a === 'again1') { S.playon = false; startRound(); }
    if (a === 'playon') startPlayOn();
    if (a === 'stopplay') { S.playon = false; board.interactive(null); turn('done', 'Stopped'); coach('', '', 'The game is stopped.', html`<div class="row end-acts"><button class="btn sm primary" data-act="again1">${icon('refresh', 14)} Play the line again</button></div>`); }
    if (a === 'nextline') { const n = nextLine(); if (n) courseSwitch(n.i, n.mode); }
    if (a === 'mode-drill') courseSwitch(plan.course.line, 'drill');
  });
  on(root, 'click', '#moves [data-ply]', (e, el) => browse(+el.dataset.ply));
  const key = e => {
    if (e.target.closest('input,textarea,select') || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'h') hint();
    else if (k === 'r') startRound();
    else if (k === 'f') board.orient(board.orient() === 'w' ? 'b' : 'w');
    else if (k === 'arrowleft') { e.preventDefault(); step1(-1); }
    else if (k === 'arrowright') { e.preventDefault(); step1(1); }
    else if (k === 'escape') closeLines();
    else if (k === 'enter' && !e.target.closest('button,a')) { const nx = root.querySelector('.win-acts .primary, .end-acts .primary, .summary .primary'); if (nx) { e.preventDefault(); nx.click(); } }
  };
  addEventListener('keydown', key);
  // Touch and mouse: holding the pointer elsewhere closes the line list.
  const outside = e => { if (!e.target.closest('.lp')) closeLines(); };
  document.addEventListener('pointerdown', outside);
  function closeLines() { const m = $('#lpmenu', root); if (m && !m.hidden) { m.hidden = true; $('#lpbtn', root).setAttribute('aria-expanded', 'false'); } }

  // Course trainer: pick any line of the opening, switch Learn/Train, step to the next line.
  function courseSwitch(idx, mode) {
    const cb = ctx.catalog.byId.get(plan.course.id), l = cb.opening.lines[idx];
    if (!canAccess(l)) return paywall({ built: cb, line: l, index: idx, reason: `This line is part of Pro. The main lines of the ${cb.opening.name} stay free.` });
    store.update(x => { x.lastLine = { ...(x.lastLine || {}), [cb.opening.id]: idx }; });
    startSession({ ...plan, mode, lines: [idx], course: { id: plan.course.id, line: idx, mode }, rounds: planSession({ built: cb, lineIdx: [idx], mode }) });
  }
  // "Play on": keep playing the final position against the computer at a chosen level.
  function playOnCoach(text) {
    const L = LEVELS.find(l => l.id === store.get().bot) || LEVELS[1];
    coach('', `Playing the computer · ${L.name} (${L.rating})`, text, html`<div class="row"><div id="lvl"></div><button class="btn sm" data-act="stopplay">Stop</button></div>`);
    mount($('#lvl', root), dropdown({ id: 'botlvl', label: 'Level', value: String(L.id), options: LEVELS.map(l => [String(l.id), `${l.name} ${l.rating}`]) }));
    bindDropdown(root, 'botlvl', v => { store.update(x => { x.bot = +v; }); playOnCoach(text); });
  }
  /** The end of a won position played out: that is a task of the coach's plan. */
  function finished(won, msg) {
    S.playon = false; board.interactive(null); turn('done', 'Game over');
    const back = html`<a class="btn ${won ? 'primary xl' : ''}" href="${plan.back || '#home'}">Done</a>`, again = html`<button class="btn ${won ? '' : 'primary xl'}" data-act="again1">${won ? '' : icon('refresh', 18)}<span>${won ? 'Play it again' : 'Try again'}</span></button>`;
    if (won) { S.finished = true; store.logDone('win'); store.addXp(XP.clean); progressBar(true); play('win'); confetti($('#board', root), { count: 80 }); }
    const el = coach(`win ${won ? '' : 'slips'}`, '', '', ''); $('.sess', root).classList.add('ended');
    mount(el, html`<div class="win-h with">${dart(won ? 'glad' : 'hi', 118)}<div><h2>${won ? 'Now it is won' : 'Not this time'}</h2><p>${msg}</p></div></div>${won ? html`<div class="win-row"><span class="wxp">+${XP.clean} XP</span></div>` : ''}<div class="win-acts">${won ? [back, again] : [again, back]}</div>`);
    return true;
  }
  function playEnded() {
    const c = S.round.c, goal = plan.rounds[S.i].finish;
    if (goal && !c.moves().length) return finished(c.inCheck() && c.turn !== S.round.side, !c.inCheck() ? 'Stalemate, so only a draw. Leave the king a square to go to.' : c.turn === S.round.side ? 'The computer turned it around.' : 'Checkmate.');
    if (goal && material(c, S.round.side) >= 12) return finished(true, 'The computer gives up. You are too far ahead.');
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
  function startPlayOn(text = 'The line is over. Play your plan from here.') {
    S.playon = true; board.arrows([]);
    playOnCoach(text);
    if (playEnded()) return;
    if (S.round.c.turn === S.round.side) { turn('you', 'Your move'); board.interactive(S.round.side); } else botTurn();
  }
  function playOnMove(from, to) {
    const c = S.round.c, legal = c.moves(), m = legal.find(x => x.from === from && x.to === to && (!x.promo || x.promo.toLowerCase() === 'q'));
    if (!m) return;
    const san = c.san(m, legal), before = c.fen(); c.move(san);
    S.round.history.push({ san, uci: lastUciOf(m), by: S.round.side, fenBefore: before });
    store.logActivity(1);
    board.set(c.fen(), lastUciOf(m)); board.arrows([]); renderMoves();
    if (playEnded()) return;
    botTurn();
  }
  const lastUciOf = m => 'abcdefgh'[m.from & 7] + ((m.from >> 3) + 1) + 'abcdefgh'[m.to & 7] + ((m.to >> 3) + 1) + (m.promo ? m.promo.toLowerCase() : '');

  if (plan.course) {
    const cb = ctx.catalog.byId.get(plan.course.id);
    on(root, 'click', '#lpbtn', (e, el) => {
      const m = $('#lpmenu', root); if (!m.hidden) return closeLines();
      const o = cb.opening;
      mount(m, html`${[...new Set(o.lines.map(l => l.chapter))].map(ch => html`<p class="chap">${ch}</p>${o.lines.map((l, i) => l.chapter !== ch ? '' : html`<button class="lp-i ${i === plan.course.line ? 'on' : ''}" data-goto="${i}">${l.trap ? icon('flag', 14) : ''}<b>${l.name}</b>${!canAccess(l) ? statusIcon('locked') : starRow(stars(store.get().srs[cardKey(o.id, l.id)]), 13)}</button>`)}`)}`);
      m.hidden = false; el.setAttribute('aria-expanded', 'true');
      $('.lp-i.on', m)?.scrollIntoView({ block: 'center' });
    });
    on(root, 'click', '[data-goto]', (e, el) => { const i = +el.dataset.goto, l = cb.opening.lines[i]; closeLines(); courseSwitch(i, lineStatus(cb.opening.id, l) === 'new' ? 'learn' : 'drill'); });
    on(root, 'click', '[data-mode]', (e, el) => { courseSwitch(plan.course.line, el.dataset.mode); });
  }
  startRound();
  return () => {
    S.token++; removeEventListener('keydown', key); document.removeEventListener('pointerdown', outside);
    // Offers (views/home.js) wait until the player is back on Home, so nothing covers the reward.
    if (S.finished) ctx.offer = true;
  };
}

/** The two steps of a line. The first is ticked once the line is learned. */
function stepper(plan) {
  const o = ctx.catalog.byId.get(plan.course.id).opening, m = plan.course.mode, done = lineStatus(o.id, o.lines[plan.course.line]) !== 'new';
  const s = (k, n, label, ticked) => html`<button data-mode="${k}" aria-current="${m === k ? 'step' : 'false'}" class="${m === k ? 'on' : ticked ? 'ok' : ''}"><i>${ticked && m !== k ? icon('check2', 14) : n}</i>${label}</button>`;
  return html`<div class="twostep">${s('learn', 1, 'Learn', done)}<hr>${s('drill', 2, 'From memory', false)}</div>`;
}

function escapeText(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
