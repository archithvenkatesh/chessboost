/**
 * One opening:
 *  - left: the board for the selected line with back and forward buttons, the moves and the note of the
 *    current move. The arrow keys step through the moves too.
 *  - right: one panel with two tabs. Learn is the path of lines, each with its stars and one button.
 *    Practise is for lines the player already knows: tick some and play them from memory in random order.
 */
import * as store from '../core/store.js';
import { ctx, progress, lineStatus, canAccess, introMoves, paywall, startSession, trapLabel, cardKey, dueLines, startMix } from '../app.js';
import { whatNext } from '../ui/whatnext.js';
import { planSession } from '../core/session.js';
import { html, mount, on, $, $$, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { createBoard, arrowFor } from '../ui/board.js';
import { createEvalBar } from '../ui/evalbar.js';
import { openingBadge } from '../ui/badge.js';
import { glyph, levelBars, starRow, statusIcon } from '../ui/glyphs.js';
import { stars } from '../core/xp.js';
import { makeDbCourse } from './library.js';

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
  let t = 0;
  const S = { li: defaultLine(b), ply: 0, pick: new Set(), tab: 'learn' };
  const starsOf = i => stars(store.get().srs[cardKey(o.id, o.lines[i].id)]);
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
          <div class="cline-nav">${[['first', 'first', 'Start of the line'], ['prev', 'left', 'Previous move'], ['next', 'right', 'Next move'], ['last', 'last', 'End of the line']].map(([k, ic, t]) => html`<button class="iconbtn" data-step="${k}" aria-label="${t}" title="${t}">${icon(ic, 20)}</button>`)}</div>
        </div>
        <div class="cmoves mono" id="xmoves"></div>
        <div class="cnote" id="xnote"></div><div class="cnote" id="xnext"></div>
      </section>

      <aside class="cpanel">
        <a class="back" href="${o.generated ? `#lib-${o.generated.from}` : '#home'}">${icon('left', 16)} ${o.generated ? 'Back to the explorer' : 'Openings'}</a>
        <div class="cp-title">${openingBadge(b, 'lg')}<div><h1 class="h1">${o.name}</h1><p class="cp-sub"><span class="side-badge ${o.side}">${o.side === 'w' ? 'White' : 'Black'}</span>${levelBars(o.level)}<span class="mono muted small">${introMoves(b)}</span></p></div>
          <button class="iconbtn star ${starred() ? 'on' : ''}" data-act="star" aria-pressed="${starred()}" title="${starred() ? 'Remove from my repertoire' : 'Add to my repertoire'}">${icon('star', 20)}</button></div>
                ${o.generated ? html`<div class="gen-note">${icon('database', 16)}<span><b>From the database, not yet reviewed</b><small>Built from ${o.generated.games.toLocaleString('en-US')} rated Lichess games${o.generated.month ? ` (${o.generated.month})` : ''}. Moves are checked by Stockfish; the notes are statistics, not a coach's explanations.</small></span><button class="btn sm ghost" data-act="rebuild" title="Build it again from the latest data">${icon('refresh', 14)}</button></div>` : ''}
        ${p.learned ? html`<div class="cp-prog"><div class="bar"><i style="width:${p.learned / p.total * 100}%"></i></div>${p.due ? html`<b class="due-t">${p.due} due</b>` : ''}</div>` : ''}
        <div class="cp-next">
          ${dueHere.length ? html`<div><small>Time to review</small><b>${dueHere.length === 1 ? o.lines[dueHere[0].index].name : 'Lines you are starting to forget'}</b></div><button class="btn primary xl" data-act="review">${icon('clock', 18)} Review</button>`
            : nextNew >= 0 ? html`<div><small>${p.learned ? 'Up next' : 'Start here'}</small><b>${o.lines[nextNew].name}</b></div><button class="btn primary xl" data-act="learnnext">${icon('play', 18)} ${p.learned ? 'Continue' : 'Start'}</button>`
            : html`<div><small>Every free line learned</small><b>Open the sidelines and traps</b></div><button class="btn primary xl pro" data-act="unlocknext">${icon('crown', 18)} Go Pro</button>`}
        </div>
        <details class="ideas-d"><summary><span>${icon('bulb', 17)} The plan</span>${icon('down', 16)}</summary>${o.generated ? '' : html`<p class="cp-plan">${o.plan}</p>`}<ul class="ideas">${o.ideas.map(x => html`<li>${x}</li>`)}</ul></details>
        <div class="ptabs" role="group" aria-label="What to do"><button data-tab="learn">${glyph('learn', 22)} Learn</button><button data-tab="practise">${glyph('train', 22)} Practise</button></div>
        <div class="clist path" id="learnList">${chapters.map(ch => html`<p class="chap">${ch}</p>${o.lines.map((l, i) => l.chapter !== ch ? '' : row(b, l, i, i === nextNew, starsOf(i)))}`)}</div>
        <div class="prac" id="pracList" hidden></div>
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
    plies.slice(0, n).forEach((m, k) => { h += `${k % 2 === 0 ? `<span class="mvn"><span class="n">${k / 2 + 1}.</span>` : ''}<button class="mv-b ${k === S.ply - 1 ? 'cur' : ''} ${t && k === t.at ? 'blunder' : ''} ${m.by === o.side ? 'me' : ''}" data-ply="${k + 1}">${m.san}</button>${k % 2 === 0 ? '</span>' : ''}`; });
    if (n < plies.length) h += `<span class="locked-t">${icon('lock', 13)} ${plies.length - n} more moves with Pro</span>`;
    $('#xmoves', root).innerHTML = h;
    const atEnd = S.ply === plies.length && n === plies.length;
    const wn = atEnd ? whatNext(src.plan, l.finalFen, o.side) : null;
    if (wn && wn.arrows.length && !(t && S.ply === t.at + 1)) board.arrows(wn.arrows);
    // Every note of the line sits in the same grid cell and only one is visible: the cell is always as tall
    // as the longest note, so nothing below moves while stepping through the line.
    const nb = $('#xnote', root);
    if (nb.dataset.li !== String(S.li)) { nb.dataset.li = S.li; mount(nb, html`<p>${src.idea}</p>${plies.slice(0, n).map(m => html`<p><b class="mono">${m.san}</b> ${m.edge.note || ''}</p>`)}`); }
    [...nb.children].forEach((x, k) => x.classList.toggle('on', k === S.ply));
    mount($('#xnext', root), wn ? wn.block : '');
    $$('.lrow2', root).forEach(r => r.classList.toggle('sel', +r.dataset.li === S.li));
    $$('[data-step]', root).forEach(x => { x.disabled = /first|prev/.test(x.dataset.step) ? !S.ply : S.ply >= n; });
  }
  function select(i, byKey = false) {
    const at = k => $(`#learnList .lrow2[data-li="${k}"]`, root), to = (i + o.lines.length) % o.lines.length, y = at(to)?.getBoundingClientRect().top;
    S.li = to;
    S.ply = Math.min(shown(), o.intro || 4);
    drawBoard();
    // The row that was pressed stays under the pointer while the one above it folds in.
    if (byKey) at(to)?.scrollIntoView({ block: 'nearest' }); else if (scrollY > 0 && y !== undefined) scrollBy(0, at(to).getBoundingClientRect().top - y);
  }
  function run(mode, idx = S.li) {
    const l = o.lines[idx];
    if (!canAccess(l)) return paywall({ built: b, line: l, index: idx, reason: `This line is part of Pro. The main lines of the ${o.name} are free; Pro opens every sideline and trap.` });
    store.update(s => { s.lastLine = { ...(s.lastLine || {}), [o.id]: idx }; });
    startSession({ title: o.name, back: `#opening-${o.id}`, mode, lines: [idx], course: { id: o.id, line: idx, mode }, rounds: planSession({ built: b, lineIdx: [idx], mode }) });
  }

  const PICKS = { all: ['All', () => true], due: ['Due', i => lineStatus(o.id, o.lines[i]) === 'due'], weak: ['Not strong yet', i => starsOf(i) < 3] };
  function drawPractise() {
    const known = learnedIdx(), el = $('#pracList', root);
    if (!known.length) return mount(el, html`<div class="prac-0">${glyph('train', 54)}<b>Learn a line first</b><p>Then you can play it here from memory.</p>${nextNew >= 0 ? html`<button class="btn primary lg" data-act="learnnext">${icon('play', 17)} Start</button>` : ''}</div>`);
    const k = S.pick.size, same = f => { const l = known.filter(f); return l.length === k && l.every(i => S.pick.has(i)); };
    const on1 = Object.keys(PICKS).find(q => same(PICKS[q][1]));
    mount(el, html`<div class="fchips">${Object.entries(PICKS).map(([q, [label, f]]) => known.some(f) ? html`<button data-pickset="${q}" aria-pressed="${on1 === q}">${label}</button>` : '')}</div>
      ${known.map(i => html`<button class="prow ${S.pick.has(i) ? 'on' : ''}" role="checkbox" aria-checked="${S.pick.has(i)}" data-pick="${i}"><span class="tick">${icon('check2', 14)}</span><b>${o.lines[i].name}</b>${lineStatus(o.id, o.lines[i]) === 'due' ? statusIcon('due') : ''}${starRow(starsOf(i))}</button>`)}
      <div class="pickgo"><button class="btn primary lg" data-act="pickstart" ${k ? '' : 'disabled'}>${icon('target', 17)} ${k ? 'Practise' : 'Tick a line'}</button><button class="btn lg" data-act="spar" ${k > 1 ? '' : 'disabled'} title="Like a real game: your opponent chooses the line">${icon('bolt', 16)} Spar</button></div>`);
  }
  function tab(k) {
    S.tab = k;
    // The page keeps its length, so a shorter list does not pull the page up.
    const g = $('.cgrid', root); if (scrollY > 0) g.style.minHeight = `${g.offsetHeight}px`;
    $$('[data-tab]', root).forEach(x => x.setAttribute('aria-pressed', x.dataset.tab === k));
    $('#learnList', root).hidden = k !== 'learn'; $('#pracList', root).hidden = k !== 'practise';
    if (k === 'practise') { if (!S.pick.size) S.pick = new Set(learnedIdx()); drawPractise(); }
  }
  on(root, 'click', '[data-wn]', (e, el) => {
    const on1 = !el.classList.contains('on');
    $$('[data-wn]', root).forEach(x => x.classList.remove('on'));
    if (on1) { el.classList.add('on'); board.arrows([arrowFor(el.dataset.wn, el.classList.contains('r') ? 'r' : 'g')]); } else drawBoard();
  });
  on(root, 'click', '[data-ply]', (e, el) => { clearInterval(t); S.ply = +el.dataset.ply; drawBoard(); });
  on(root, 'click', '[data-step]', (e, el) => { clearInterval(t); S.ply = { first: 0, prev: S.ply - 1, next: S.ply + 1, last: 999 }[el.dataset.step]; drawBoard(); });
  on(root, 'click', '[data-tab]', (e, el) => tab(el.dataset.tab));
  on(root, 'click', '[data-pick]', (e, el) => { const i = +el.dataset.pick; S.pick.has(i) ? S.pick.delete(i) : S.pick.add(i); drawPractise(); });
  on(root, 'click', '[data-pickset]', (e, el) => { S.pick = new Set(learnedIdx().filter(PICKS[el.dataset.pickset][1])); drawPractise(); });
  on(root, 'click', '.lrow2', (e, el) => {
    if (e.target.closest('button')) return;
    clearInterval(t); select(+el.dataset.li);
  });
  on(root, 'click', '[data-run]', (e, el) => run(el.dataset.run, +el.dataset.li));
  on(root, 'click', '[data-act]', (e, el) => {
    const a = el.dataset.act;
    if (a === 'learnnext') run('learn', nextNew);
    if (a === 'unlocknext') paywall({ built: b, reason: `You have learned every free line of the ${o.name}. Pro opens the rest, sidelines and traps included.` });
    if (a === 'pickstart' && S.pick.size) startMix(b, [...S.pick]);
    if (a === 'review') startSession({ title: o.name, back: `#opening-${o.id}`, rounds: dueHere.map(d => ({ built: b, lines: [d.index], mode: 'drill' })) });
    if (a === 'rebuild') {
      store.update(x => { delete x.dbCourses[o.id]; });
      return makeDbCourse(o.generated.from, o.side, el);
    }
    if (a === 'star') { store.toggleStar(o.id); const on2 = starred(); el.classList.toggle('on', on2); el.setAttribute('aria-pressed', on2); el.title = on2 ? 'Remove from my repertoire' : 'Add to my repertoire'; }
    if (a === 'spar') {
      const idx = [...S.pick];
      startSession({ title: o.name, back: `#opening-${o.id}`, mode: 'spar', lines: idx, rounds: planSession({ built: b, lineIdx: idx, mode: 'spar', rounds: Math.min(5, Math.max(3, idx.length)) }) });
    }
  });
  const keys = e => {
    if (e.target.closest('input,textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
    clearInterval(t);
    if (e.key === 'ArrowRight') { S.ply++; drawBoard(); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { S.ply = Math.max(0, S.ply - 1); drawBoard(); e.preventDefault(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { select(S.li + (e.key === 'ArrowDown' ? 1 : -1), true); e.preventDefault(); }
  };
  addEventListener('keydown', keys);
  // Enter or space on a focused row selects it, like a click.
  on(root, 'keydown', '.lrow2', (e, el) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === el) { e.preventDefault(); select(+el.dataset.li); } });
  tab('learn');

  // Open on the selected line and play its opening moves in. Any step by the player stops this.
  S.ply = 0; drawBoard();
  const target = Math.min(shown(), o.intro || 4);
  t = setInterval(() => { if (S.ply >= target) return clearInterval(t); S.ply++; drawBoard(); }, 260);
  return () => { clearInterval(t); removeEventListener('keydown', keys); };
}

function row(b, l, i, next, n) {
  const o = b.opening, ok = canAccess(l), st = lineStatus(o.id, l), learned = st !== 'new';
  return html`<div class="lrow2 ${ok ? '' : 'locked'} ${learned ? 'done' : ''} ${next ? 'next' : ''}" data-li="${i}" tabindex="0">
    <span class="ln">${!ok ? icon('lock', 14) : learned ? icon('check2', 15) : next ? icon('play', 14) : i + 1}</span>
    <div class="lr2-main"><b>${l.name}</b>${l.trap ? html`<span class="lr2-meta"><span class="trapflag">${trapLabel(b.lines[i])}</span></span>` : ''}
      <div class="lr2-open"><p>${l.idea}</p>${!ok ? html`<button class="btn pro" data-run="learn" data-li="${i}">${icon('crown', 15)} Unlock with Pro</button>`
        : learned ? html`<div class="row"><button class="btn primary" data-run="drill" data-li="${i}">${icon('target', 15)} Play from memory</button><button class="btn" data-run="learn" data-li="${i}">Learn again</button></div>`
        : html`<button class="btn primary" data-run="learn" data-li="${i}">${icon('play', 15)} Learn this line</button>`}</div></div>
    ${learned ? html`<span class="lr2-s">${st === 'due' ? statusIcon('due') : ''}${starRow(n)}</span>` : ''}
  </div>`;
}
