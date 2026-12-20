/**
 * One opening, organised like a Chess.com lesson page:
 *  - left: a board you can step through, showing the selected line move by move
 *  - right: the course header, the two main actions (Train against the computer, Learn with arrows),
 *    a line picker, and tabs for Lines, Traps and About.
 */
import * as store from '../core/store.js';
import { ctx, progress, lineStatus, canAccess, introMoves, paywall, startSession, trapLabel } from '../app.js';
import { planSession } from '../core/session.js';
import { html, mount, on, $, $$, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { createBoard, staticBoard, arrowFor } from '../ui/board.js';
import { dropdown, bindDropdown } from '../ui/controls.js';
import { openingBadge } from '../ui/badge.js';

const STATUS = { new: 'New', learning: 'Learning', strong: 'Strong', due: 'Due' };
let lastTab = 'lines';

/** The line to show first: the one you trained last, else the first new free/accessible line. */
function defaultLine(b) {
  const o = b.opening, s = store.get();
  const last = s.lastLine?.[o.id];
  if (last !== undefined && o.lines[last]) return last;
  const i = o.lines.findIndex(l => canAccess(l) && lineStatus(o.id, l) === 'new');
  return i >= 0 ? i : 0;
}

export function openingView(root, id) {
  const b = ctx.catalog.byId.get(id);
  if (!b) { location.hash = '#openings'; return; }
  const o = b.opening, p = progress(b);
  store.touchRecent(id);
  const traps = o.lines.map((l, i) => [l, i]).filter(([l]) => l.trap);
  const S = { li: defaultLine(b), ply: 0, tab: lastTab === 'traps' && !traps.length ? 'lines' : lastTab };

  mount(root, html`<div class="page cv-page">
    <a class="back" href="#openings">${icon('left', 16)} Openings</a>
    <div class="cv">
      <section class="cv-board">
        <div class="boardwrap cvw"><div id="xb"></div></div>
        <div class="xnav">
          <button class="iconbtn" data-x="first" aria-label="First move">${icon('first', 18)}</button>
          <button class="iconbtn" data-x="prev" aria-label="Previous move">${icon('left', 18)}</button>
          <div class="xmoves mono" id="xmoves"></div>
          <button class="iconbtn" data-x="next" aria-label="Next move">${icon('right', 18)}</button>
          <button class="iconbtn" data-x="last" aria-label="Last move">${icon('last', 18)}</button>
        </div>
        <p class="xnote" id="xnote"></p>
      </section>

      <section class="cv-panel">
        <header class="cv-head">
          ${openingBadge(b, 'lg')}
          <div><h1 class="h1">${o.name}</h1>
            <p class="cv-sub"><span class="side-badge ${o.side}">${o.side === 'w' ? 'White' : 'Black'}</span><span class="mono">${introMoves(b)}</span></p></div>
        </header>
        <div class="cv-prog"><div class="segs">${o.lines.map(l => html`<i class="${lineStatus(o.id, l)}"></i>`)}</div><span>${p.learned}/${p.total} learned${p.due ? html` · <b class="due-t">${p.due} due</b>` : ''}</span></div>

        <div class="picker">
          <button class="iconbtn" data-line="-1" aria-label="Previous line">${icon('left', 18)}</button>
          <div id="lsel" class="lsel"></div>
          <button class="iconbtn" data-line="1" aria-label="Next line">${icon('right', 18)}</button>
        </div>
        <div class="cta" id="cta"></div>

        <div class="tabs cv-tabs" role="tablist">
          <button role="tab" data-tab="lines">Lines <em>${o.lines.length}</em></button>
          <button role="tab" data-tab="traps">Traps <em>${traps.length}</em></button>
          <button role="tab" data-tab="about">About</button>
        </div>
        <div id="tabbody" class="tabbody"></div>
      </section>
    </div>
  </div>`);

  const board = createBoard($('#xb', root), { orient: o.side });
  const line = () => b.lines[S.li];

  function drawBoard() {
    const l = line(), ok = canAccess(o.lines[S.li]);
    const plies = l.plies, n = ok ? plies.length : Math.min(plies.length, o.intro || 4);
    S.ply = Math.max(0, Math.min(S.ply, n));
    const fen = S.ply < plies.length ? plies[S.ply].fen : l.finalFen;
    board.set(fen, S.ply ? plies[S.ply - 1].uci : null);
    const t = o.lines[S.li].trap;
    board.arrows(t && S.ply === t.at + 1 ? [arrowFor(plies[t.at].uci, 'r')] : S.ply < n ? [arrowFor(plies[S.ply].uci, plies[S.ply].by === o.side ? 'g' : 'b')] : []);
    let h = '';
    plies.slice(0, n).forEach((m, k) => { if (k % 2 === 0) h += `<span class="n">${k / 2 + 1}.</span>`; h += `<button class="mv-b ${k === S.ply - 1 ? 'cur' : ''} ${t && k === t.at ? 'blunder' : ''}" data-ply="${k + 1}">${m.san}</button>`; });
    if (!ok) h += `<span class="locked-t">${icon('lock', 13)} Pro line</span>`;
    $('#xmoves', root).innerHTML = h;
    $('#xmoves .cur', root)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const cur = S.ply ? plies[S.ply - 1] : null;
    $('#xnote', root).innerHTML = cur ? String(html`<b class="mono">${cur.san}</b> ${cur.edge.note || ''}`) : String(html`<span class="muted">${o.lines[S.li].idea}</span>`);
  }

  function drawPicker() {
    const opts = o.lines.map((l, i) => [String(i), `${l.trap ? '\u2691 ' : ''}${l.name}${canAccess(l) ? '' : ' \u00b7 Pro'}`]);
    mount($('#lsel', root), dropdown({ id: 'line', label: 'Line', value: String(S.li), options: opts }));
    bindDropdown(root, 'line', v => select(+v));
    const l = o.lines[S.li], ok = canAccess(l), st = lineStatus(o.id, l);
    mount($('#cta', root), ok ? html`
      <button class="btn primary lg" data-act="train">${icon('target', 18)} Train ${st === 'new' ? '' : 'again'}</button>
      <button class="btn lg" data-act="learn">${icon('play', 17)} Learn</button>
      <p class="cta-hint">${st === 'new' ? 'New line: Learn shows every move with arrows. Train makes you play it from memory.' : `Train plays the opponent's moves. A wrong move is taken back until you find the right one.`}</p>`
      : html`<button class="btn lg pro full" data-act="unlock">${icon('crown', 17)} Unlock this line with Pro</button>`);
  }

  function drawTab() {
    lastTab = S.tab;
    $$('[data-tab]', root).forEach(x => x.setAttribute('aria-selected', x.dataset.tab === S.tab));
    const body = $('#tabbody', root);
    if (S.tab === 'lines') {
      const chapters = [...new Set(o.lines.map(l => l.chapter))];
      mount(body, html`${chapters.map(ch => html`<div class="chapter"><h2 class="h3">${ch}</h2>${o.lines.map((l, i) => l.chapter !== ch ? '' : lineRow(b, l, i, i === S.li))}</div>`)}
        ${p.learned >= 2 ? html`<button class="btn full" data-act="spar">${icon('bolt', 16)} Spar: mix ${Math.min(5, p.learned)} learned lines</button>` : ''}`);
    }
    if (S.tab === 'traps') {
      mount(body, traps.length ? html`<div class="trapgrid">${traps.map(([l, i]) => {
        const bl = b.lines[i], t = l.trap, at = bl.plies[t.at];
        return html`<button class="trapcard ${canAccess(l) ? '' : 'locked'}" data-trap="${i}">
          ${staticBoard(t.at + 1 < bl.plies.length ? bl.plies[t.at + 1].fen : bl.finalFen, o.side, 'thumb', [arrowFor(at.uci, 'r')])}
          <div><span class="trap-tag ${t.type}">${t.type === 'avoid' ? 'Avoid it' : 'Set it'}</span><b>${l.name}</b><span class="trap-res">${trapLabel(bl)}</span></div>
          <span class="trap-go">${canAccess(l) ? html`${icon('play', 14)} Play` : html`${icon('lock', 14)} Pro`}</span></button>`;
      })}</div>` : html`<p class="muted">No traps in this course yet.</p>`);
    }
    if (S.tab === 'about') mount(body, html`<div class="about-t"><p class="lede">${o.summary}</p><p>${o.plan}</p><ul class="ideas">${o.ideas.map(x => html`<li>${x}</li>`)}</ul>
      <p class="muted small">${o.eco} · ${o.level} · ${o.styles.join(', ')}</p></div>`);
  }

  function select(i, toEnd = true) {
    S.li = (i + o.lines.length) % o.lines.length;
    S.ply = toEnd ? b.lines[S.li].plies.length : 0;
    drawPicker(); drawBoard();
    $$('.lrow', root).forEach(r => r.classList.toggle('sel', +r.dataset.li === S.li));
  }
  function run(mode, idx = S.li) {
    const l = o.lines[idx];
    if (!canAccess(l)) return paywall({ built: b, line: l, index: idx, reason: `This line is part of Pro. The main lines of the ${o.name} stay free.` });
    store.update(s => { s.lastLine = { ...(s.lastLine || {}), [o.id]: idx }; });
    startSession({ title: o.name, back: `#opening-${o.id}`, mode, lines: [idx], course: { id: o.id, line: idx, mode }, rounds: planSession({ built: b, lineIdx: [idx], mode }) });
  }

  on(root, 'click', '[data-x]', (e, el) => { const a = el.dataset.x, n = line().plies.length; S.ply = a === 'first' ? 0 : a === 'last' ? n : S.ply + (a === 'next' ? 1 : -1); drawBoard(); });
  on(root, 'click', '[data-ply]', (e, el) => { S.ply = +el.dataset.ply; drawBoard(); });
  on(root, 'click', '[data-line]', (e, el) => select(S.li + +el.dataset.line));
  on(root, 'click', '[data-tab]', (e, el) => { S.tab = el.dataset.tab; drawTab(); });
  on(root, 'click', '.lrow', (e, el) => { if (e.target.closest('button')) return; select(+el.dataset.li); });
  on(root, 'click', '[data-quick]', (e, el) => run(el.dataset.quick, +el.dataset.li));
  on(root, 'click', '[data-trap]', (e, el) => { const i = +el.dataset.trap; select(i, false); S.ply = o.lines[i].trap.at + 1; drawBoard(); run(lineStatus(o.id, o.lines[i]) === 'new' ? 'learn' : 'drill', i); });
  on(root, 'click', '[data-act]', (e, el) => {
    const a = el.dataset.act;
    if (a === 'train') run('drill');
    if (a === 'learn') run('learn');
    if (a === 'unlock') paywall({ built: b, line: o.lines[S.li], index: S.li, reason: `This line is part of Pro. The main lines of the ${o.name} stay free.` });
    if (a === 'spar') {
      const idx = o.lines.map((l, i) => i).filter(i => canAccess(o.lines[i]) && lineStatus(o.id, o.lines[i]) !== 'new');
      startSession({ title: o.name, back: `#opening-${o.id}`, mode: 'spar', lines: idx, rounds: planSession({ built: b, lineIdx: idx, mode: 'spar', rounds: Math.min(5, Math.max(3, idx.length)) }) });
    }
  });
  const keys = e => {
    if (e.target.closest('input,textarea') || document.querySelector('.dd-menu:not([hidden])')) return;
    if (e.key === 'ArrowRight') { S.ply++; drawBoard(); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { S.ply = Math.max(0, S.ply - 1); drawBoard(); e.preventDefault(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { select(S.li + (e.key === 'ArrowDown' ? 1 : -1)); e.preventDefault(); }
  };
  addEventListener('keydown', keys);

  drawPicker(); drawTab();
  // Open on the selected line, stepping in from the start so the moves visibly play out.
  S.ply = 0; drawBoard();
  const target = Math.min(line().plies.length, o.intro || 4);
  let k = 0; const t = setInterval(() => { if (k++ >= target || S.ply >= target) return clearInterval(t); S.ply++; drawBoard(); }, 260);
  return () => { clearInterval(t); removeEventListener('keydown', keys); };
}

function lineRow(b, l, i, sel) {
  const o = b.opening, ok = canAccess(l), st = lineStatus(o.id, l), n = Math.ceil(b.lines[i].plies.length / 2);
  return html`<div class="lrow ${ok ? '' : 'locked'} ${sel ? 'sel' : ''}" data-li="${i}" tabindex="0">
    <span class="dot ${st}" title="${STATUS[st]}"></span>
    <div class="lr-main"><h3>${l.name}${l.free ? html`<span class="free">Free</span>` : ''}${l.trap ? html`<span class="trapflag">Trap</span>` : ''}</h3><p>${l.idea}</p></div>
    <span class="lr-len">${n} moves</span>
    <div class="lr-acts">${ok ? html`<button class="btn sm" data-quick="drill" data-li="${i}">Train</button>` : html`<span class="lockico">${icon('lock', 15)}</span>`}</div>
  </div>`;
}
