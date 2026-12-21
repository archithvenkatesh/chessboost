/**
 * One opening. Calm layout:
 *  - left: the board for the selected line, its name with previous/next line, the moves and the note
 *    of the current move. Step with the arrow keys or click a move.
 *  - right: one panel with the course, a "My repertoire" star, the next step, the plan and the lines.
 *    Selecting a line opens its Learn and Train buttons in place.
 */
import * as store from '../core/store.js';
import { ctx, progress, lineStatus, canAccess, introMoves, paywall, startSession, trapLabel, dueLines, startMix } from '../app.js';
import { whatNext } from '../ui/whatnext.js';
import { planSession } from '../core/session.js';
import { html, mount, on, $, $$, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { createBoard, arrowFor } from '../ui/board.js';
import { createEvalBar } from '../ui/evalbar.js';
import { openingBadge } from '../ui/badge.js';
import { makeDbCourse } from './library.js';

const STATUS = { new: 'New', learning: 'Learning', strong: 'Strong', due: 'Due' };

function defaultLine(b) {
  const o = b.opening, last = store.get().lastLine?.[o.id];
  if (last !== undefined && o.lines[last]) return last;
  const i = o.lines.findIndex(l => canAccess(l) && lineStatus(o.id, l) === 'new');
  return i >= 0 ? i : 0;
}

export function openingView(root, id) {
  const b = ctx.catalog.byId.get(id);
  if (!b) { location.hash = '#home'; return; }
  const o = b.opening, p = progress(b);
  store.touchRecent(id);
  const S = { li: defaultLine(b), ply: 0, pick: null };
  const learnedIdx = () => o.lines.map((l, i) => i).filter(i => canAccess(o.lines[i]) && lineStatus(o.id, o.lines[i]) !== 'new');
  const dueHere = dueLines().filter(d => d.built === b);
  const nextNew = o.lines.findIndex(l => canAccess(l) && lineStatus(o.id, l) === 'new');
  const starred = () => (store.get().starred || []).includes(o.id);
  const chapters = [...new Set(o.lines.map(l => l.chapter))];

  mount(root, html`<div class="page cpage">
    <div class="cgrid">
      <section class="cboard">
        <div class="boardrow"><div id="xevb"></div><div class="boardwrap cbw"><div id="xb"></div></div></div>
        <div class="cline">
          <h2 class="cline-name" id="lname"></h2>
          <div class="cline-nav"><button class="iconbtn" data-line="-1" aria-label="Previous line">${icon('left', 18)}</button><button class="iconbtn" data-line="1" aria-label="Next line">${icon('right', 18)}</button></div>
        </div>
        <div class="cmoves mono" id="xmoves"></div>
        <p class="cnote" id="xnote"></p>
      </section>

      <aside class="cpanel">
        <a class="back" href="${o.generated ? `#lib-${o.generated.from}` : '#home'}">${icon('left', 16)} ${o.generated ? 'Back to the explorer' : 'All openings'}</a>
        <div class="cp-title">${openingBadge(b, 'lg')}<div><h1 class="h1">${o.name}</h1><p class="mono muted small">${introMoves(b)}</p></div>
          <button class="iconbtn star ${starred() ? 'on' : ''}" data-act="star" aria-pressed="${starred()}" title="${starred() ? 'Remove from my repertoire' : 'Add to my repertoire'}">${icon('star', 20)}</button></div>
        <div class="tags"><span class="side-badge ${o.side}">You play ${o.side === 'w' ? 'White' : 'Black'}</span><span class="tag">${o.eco}</span><span class="tag">${o.level}</span></div>
        ${o.generated ? html`<div class="gen-note">${icon('database', 16)}<span><b>From the database, not yet reviewed</b><small>Built from ${o.generated.games.toLocaleString('en-US')} rated Lichess games${o.generated.month ? ` (${o.generated.month})` : ''}. Moves are checked by Stockfish; the notes are statistics, not a coach's explanations.</small></span><button class="btn sm ghost" data-act="rebuild" title="Build it again from the latest data">${icon('refresh', 14)}</button></div>` : html`<p class="cp-plan">${o.plan}</p>`}
        <div class="cp-prog"><div class="segs">${o.lines.map(l => html`<i class="${lineStatus(o.id, l)}"></i>`)}</div><span>${p.learned ? `${p.learned} learned` : 'Not started'}${p.due ? html` · <b class="due-t">${p.due} due</b>` : ''}</span></div>
        <div class="cp-cta">
          ${dueHere.length ? html`<button class="btn primary lg" data-act="review">${icon('clock', 17)} Review ${plural(dueHere.length, 'line')}</button>`
            : nextNew >= 0 ? html`<button class="btn primary lg" data-act="learnnext">${icon('play', 17)} ${p.learned ? 'Learn next line' : 'Start learning'}</button>`
            : html`<button class="btn primary lg pro" data-act="unlocknext">${icon('crown', 17)} Unlock every line</button>`}
          <button class="btn lg" data-act="trainpick" ${p.learned ? '' : 'disabled'} title="${p.learned ? 'Choose lines and play them from memory in random order' : 'Learn a line first, then train it here'}">${icon('target', 17)} Train</button>
        </div>
        ${p.learned ? '' : html`<p class="cp-how">${icon('bulb', 15)} <span><b>Learn</b> shows each move with an arrow and explains it. <b>Train</b> asks you to play the line from memory and takes back wrong moves.</span></p>`}
        <details class="ideas-d" ${p.learned ? '' : 'open'}><summary>Key ideas ${icon('down', 16)}</summary><ul class="ideas">${o.ideas.map(x => html`<li>${x}</li>`)}</ul></details>
        <div class="clist">
          <div class="cl-head"><h2 class="h3">Lines</h2><span class="muted small">Main lines first, then the sidelines</span></div>
          <div class="pickbar" id="pickbar" hidden>
            <div><b>Choose lines to train</b><span class="muted small">They come in random order. You play each one from memory.</span></div>
            <div class="row"><button class="btn sm" data-act="pickall">All learned</button><button class="btn sm" data-act="picknone">Clear</button><button class="btn sm ghost" data-act="pickcancel">Cancel</button></div>
          </div>
          ${chapters.map(ch => html`<p class="chap">${ch}</p>${o.lines.map((l, i) => l.chapter !== ch ? '' : row(b, l, i))}`)}
        </div>
        <div class="pickgo" id="pickgo" hidden><button class="btn primary lg" data-act="pickstart">${icon('shuffle', 17)} <span id="pickn">Train</span></button>${p.learned >= 2 ? html`<button class="btn lg" data-act="spar" title="Your opponent chooses the line, like a real game">${icon('bolt', 16)} Spar</button>` : ''}</div>
      </aside>
    </div>
  </div>`);

  const evb = createEvalBar($('#xevb', root), o.side);
  const board = createBoard($('#xb', root), { orient: o.side, onSet: fen => evb.set(fen), sound: false });
  const line = () => b.lines[S.li];
  const shown = () => canAccess(o.lines[S.li]) ? line().plies.length : Math.min(line().plies.length, o.intro || 4);

  function drawBoard() {
    const l = line(), src = o.lines[S.li], n = shown(), plies = l.plies, t = src.trap;
    S.ply = Math.max(0, Math.min(S.ply, n));
    board.set(S.ply < plies.length ? plies[S.ply].fen : l.finalFen, S.ply ? plies[S.ply - 1].uci : null);
    board.arrows(t && S.ply === t.at + 1 ? [arrowFor(plies[t.at].uci, 'r')] : S.ply < n ? [arrowFor(plies[S.ply].uci, plies[S.ply].by === o.side ? 'g' : 'b')] : []);
    $('#lname', root).textContent = src.name;
    let h = '';
    plies.slice(0, n).forEach((m, k) => { if (k % 2 === 0) h += `<span class="n">${k / 2 + 1}.</span>`; h += `<button class="mv-b ${k === S.ply - 1 ? 'cur' : ''} ${t && k === t.at ? 'blunder' : ''} ${m.by === o.side ? 'me' : ''}" data-ply="${k + 1}">${m.san}</button>`; });
    if (n < plies.length) h += `<span class="locked-t">${icon('lock', 13)} ${plies.length - n} more moves with Pro</span>`;
    $('#xmoves', root).innerHTML = h;
    const cur = S.ply ? plies[S.ply - 1] : null;
    const atEnd = S.ply === plies.length && n === plies.length;
    const wn = atEnd ? whatNext(src.plan, l.finalFen, o.side) : null;
    if (wn && wn.arrows.length && !(t && S.ply === t.at + 1)) board.arrows(wn.arrows);
    $('#xnote', root).innerHTML = cur ? String(html`<b class="mono">${cur.san}</b> ${cur.edge.note || ''}${wn ? wn.block : ''}`) : String(html`<span class="muted">${src.idea}</span>`);
    $$('.lrow2', root).forEach(r => r.classList.toggle('sel', +r.dataset.li === S.li));
  }
  function select(i, toEnd = true) {
    S.li = (i + o.lines.length) % o.lines.length;
    S.ply = toEnd ? shown() : 0;
    drawBoard();
    $(`.lrow2[data-li="${S.li}"]`, root)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function run(mode, idx = S.li) {
    const l = o.lines[idx];
    if (!canAccess(l)) return paywall({ built: b, line: l, index: idx, reason: `This line is part of Pro. The main lines of the ${o.name} are free; Pro opens every sideline and trap.` });
    store.update(s => { s.lastLine = { ...(s.lastLine || {}), [o.id]: idx }; });
    startSession({ title: o.name, back: `#opening-${o.id}`, mode, lines: [idx], course: { id: o.id, line: idx, mode }, rounds: planSession({ built: b, lineIdx: [idx], mode }) });
  }

  function pickUI() {
    const on1 = !!S.pick, list = $('.clist', root);
    list.classList.toggle('picking', on1);
    $('#pickbar', root).hidden = !on1; $('#pickgo', root).hidden = !on1;
    $$('.lrow2', root).forEach(r => r.classList.toggle('picked', on1 && S.pick.has(+r.dataset.li)));
    if (on1) { const k = S.pick.size; $('#pickn', root).textContent = k ? `Train ${plural(k, 'line')} in random order` : 'Choose at least one line'; $('[data-act="pickstart"]', root).disabled = !k; }
  }
  on(root, 'click', '[data-wn]', (e, el) => {
    const on1 = !el.classList.contains('on');
    $$('[data-wn]', root).forEach(x => x.classList.remove('on'));
    if (on1) { el.classList.add('on'); board.arrows([arrowFor(el.dataset.wn, el.classList.contains('r') ? 'r' : 'g')]); } else drawBoard();
  });
  on(root, 'click', '[data-ply]', (e, el) => { S.ply = +el.dataset.ply; drawBoard(); });
  on(root, 'click', '[data-line]', (e, el) => select(S.li + +el.dataset.line));
  on(root, 'click', '.lrow2', (e, el) => {
    if (e.target.closest('button')) return;
    const i = +el.dataset.li;
    if (S.pick) { if (!canAccess(o.lines[i])) return paywall({ built: b, line: o.lines[i], index: i, reason: 'This line is part of Pro. Unlock it to add it to your training.' }); S.pick.has(i) ? S.pick.delete(i) : S.pick.add(i); pickUI(); return; }
    select(i);
  });
  on(root, 'click', '[data-run]', (e, el) => run(el.dataset.run, +el.dataset.li));
  on(root, 'click', '[data-act]', (e, el) => {
    const a = el.dataset.act;
    if (a === 'learnnext') run('learn', nextNew);
    if (a === 'unlocknext') paywall({ built: b, reason: `You have learned every free line of the ${o.name}. Pro opens the rest, sidelines and traps included.` });
    if (a === 'trainpick') { S.pick = new Set(learnedIdx()); pickUI(); $('#pickbar', root).scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    if (a === 'pickall') { S.pick = new Set(learnedIdx()); pickUI(); }
    if (a === 'picknone') { S.pick = new Set(); pickUI(); }
    if (a === 'pickcancel') { S.pick = null; pickUI(); }
    if (a === 'pickstart' && S.pick?.size) startMix(b, [...S.pick]);
    if (a === 'review') startSession({ title: o.name, back: `#opening-${o.id}`, rounds: dueHere.map(d => ({ built: b, lines: [d.index], mode: 'drill' })) });
    if (a === 'rebuild') {
      store.update(x => { delete x.dbCourses[o.id]; });
      return makeDbCourse(o.generated.from, o.side, el);
    }
    if (a === 'star') { store.toggleStar(o.id); const on2 = starred(); el.classList.toggle('on', on2); el.setAttribute('aria-pressed', on2); el.title = on2 ? 'Remove from my repertoire' : 'Add to my repertoire'; }
    if (a === 'spar') {
      const idx = o.lines.map((l, i) => i).filter(i => canAccess(o.lines[i]) && lineStatus(o.id, o.lines[i]) !== 'new');
      startSession({ title: o.name, back: `#opening-${o.id}`, mode: 'spar', lines: idx, rounds: planSession({ built: b, lineIdx: idx, mode: 'spar', rounds: Math.min(5, Math.max(3, idx.length)) }) });
    }
  });
  const keys = e => {
    if (e.target.closest('input,textarea')) return;
    if (e.key === 'ArrowRight') { S.ply++; drawBoard(); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { S.ply = Math.max(0, S.ply - 1); drawBoard(); e.preventDefault(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { select(S.li + (e.key === 'ArrowDown' ? 1 : -1)); e.preventDefault(); }
  };
  addEventListener('keydown', keys);

  // Open on the selected line and play its opening moves in.
  S.ply = 0; drawBoard();
  const target = Math.min(shown(), o.intro || 4);
  const t = setInterval(() => { if (S.ply >= target) return clearInterval(t); S.ply++; drawBoard(); }, 260);
  return () => { clearInterval(t); removeEventListener('keydown', keys); };
}

function row(b, l, i) {
  const o = b.opening, ok = canAccess(l), st = lineStatus(o.id, l), n = Math.ceil(b.lines[i].plies.length / 2), learned = st !== 'new';
  return html`<div class="lrow2 ${ok ? '' : 'locked'}" data-li="${i}" tabindex="0">
    <span class="ln"><span class="ln-n">${i + 1}</span><span class="ln-c">${icon('check2', 14)}</span></span>
    <div class="lr2-main"><b>${l.name}</b><span class="lr2-meta">${n} moves${l.trap ? html` · <span class="trapflag">${trapLabel(b.lines[i])}</span>` : ''}${l.free ? ' · free' : ''}</span>
      <div class="lr2-open"><p>${l.idea}</p>${ok ? html`<div class="row">${learned
        ? html`<button class="btn sm primary" data-run="drill" data-li="${i}">${icon('target', 13)} Train from memory</button><button class="btn sm" data-run="learn" data-li="${i}">${icon('play', 13)} Learn again</button>`
        : html`<button class="btn sm primary" data-run="learn" data-li="${i}">${icon('play', 13)} Learn</button><button class="btn sm" data-run="drill" data-li="${i}">${icon('target', 13)} Train</button>`}</div>`
        : html`<button class="btn sm pro" data-run="learn" data-li="${i}">${icon('crown', 13)} Unlock with Pro</button>`}</div></div>
    ${ok ? html`<span class="st ${st}">${STATUS[st]}</span>` : html`<span class="st pro">${icon('lock', 12)} Pro</span>`}
  </div>`;
}
