/**
 * Interactive chessboard: click-to-move and drag, animated pieces, arrows, highlights.
 * The board knows the rules (it keeps a Chess instance) but not the training logic:
 * it reports attempted moves through onMove(from, to) and the caller decides what happens.
 * A dragged piece sits centred under the pointer from the first press and stays exactly where it is
 * dropped. A finger that starts on a piece it can move drags that piece; anywhere else it scrolls the page.
 * If the caller does not call set() for the attempt, the piece glides back.
 */
import { Chess, parseSquare } from '../core/engine.js';
import { pieceSrc } from './pieces.js';
import { get } from '../core/store.js';
import { raw } from './dom.js';
import { play } from './sound.js';

let seq = 0;
const COLORS = { g: 'var(--arrow-good)', r: 'var(--arrow-bad)', b: 'var(--arrow-hint)' };

export function staticBoard(fen, orient = 'w', cls = 'thumb', arrows = [], opt = {}) {
  const c = new Chess(fen);
  let s = '';
  const cell = sq => { const f = sq & 7, r = sq >> 3; return orient === 'w' ? [f, 7 - r] : [7 - f, r]; };
  for (let i = 0; i < 64; i++) {
    const f = i & 7, r = i >> 3, col = orient === 'w' ? f : 7 - f, row = orient === 'w' ? 7 - r : r;
    s += `<rect x="${col}" y="${row}" width="1" height="1" class="${(f + r) % 2 ? 'l' : 'd'}"/>`;
    if (c.b[i]) s += `<image href="${pieceSrc(c.b[i], opt.pieces)}" x="${col}" y="${row}" width="1" height="1"/>`;
  }
  for (const a of arrows) {
    if (a.ring) { const [cx, cy] = cell(a.from); s += `<circle cx="${cx + .5}" cy="${cy + .5}" r=".43" fill="none" style="stroke:${COLORS[a.color || 'r']}" stroke-width=".09" opacity=".95"/>`; continue; }
    const [c1, r1] = cell(a.from), [c2, r2] = cell(a.to), x1 = c1 + .5, y1 = r1 + .5, x2 = c2 + .5, y2 = r2 + .5;
    const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len, hx = x2 - ux * .42, hy = y2 - uy * .42;
    const col = COLORS[a.color || 'g'];
    s += `<line x1="${x1}" y1="${y1}" x2="${hx}" y2="${hy}" style="stroke:${col}" stroke-width=".15" stroke-linecap="round" opacity=".9"/><polygon points="${x2 - ux * .12},${y2 - uy * .12} ${hx - uy * .22},${hy + ux * .22} ${hx + uy * .22},${hy - ux * .22}" style="fill:${col}" opacity=".9"/>`;
  }
  return raw(`<svg viewBox="0 0 8 8" class="${cls} sb" data-board="${opt.board || get().settings.board}" role="img" aria-label="Chess position">${s}</svg>`);
}

export function createBoard(el, opts = {}) {
  const id = ++seq;
  let orient = opts.orient || 'w', chess = new Chess(opts.fen), interactive = null, selected = -1, last = null, pieces = [], arrows = [], marks = [];
  el.classList.add('board');
  el.dataset.board = get().settings.board;
  el.classList.toggle('nocoords', !get().settings.coords);
  const showDests = get().settings.dests !== false, showLast = get().settings.lastmove !== false;
  el.innerHTML = `<div class="sqs"></div><div class="pcs"></div><svg class="arrows" viewBox="0 0 8 8"><defs>${Object.entries(COLORS).map(([k, c]) => `<marker id="ah${k}${id}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="2.6" markerHeight="2.6" orient="auto"><path d="M0 0L10 5L0 10z" style="fill:${c}"/></marker>`).join('')}</defs><g></g></svg><div class="flash"></div><div class="bdg" hidden></div>`;
  const sqs = el.querySelector('.sqs'), pcs = el.querySelector('.pcs'), arrowG = el.querySelector('.arrows g'), flash = el.querySelector('.flash'), badge = el.querySelector('.bdg');
  const cell = s => { const f = s & 7, r = s >> 3; return orient === 'w' ? [f, 7 - r] : [7 - f, r]; };
  const sqAt = (col, row) => orient === 'w' ? (7 - row) * 8 + col : row * 8 + (7 - col);

  function drawSquares() {
    let h = '';
    for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
      const s = sqAt(col, row), f = s & 7, r = s >> 3;
      h += `<div class="sq ${(f + r) % 2 ? 'l' : 'd'}" data-s="${s}">${row === 7 ? `<span class="co f">${'abcdefgh'[f]}</span>` : ''}${col === 0 ? `<span class="co r">${r + 1}</span>` : ''}</div>`;
    }
    sqs.innerHTML = h;
  }
  function decorate() {
    const dests = selected >= 0 && showDests ? chess.moves().filter(m => m.from === selected) : [];
    const ks = chess.inCheck() ? chess.kingSq(chess.turn) : -1;
    for (const d of sqs.children) {
      const s = +d.dataset.s, dm = dests.find(m => m.to === s);
      d.classList.toggle('last', showLast && !!last && (s === last[0] || s === last[1]));
      d.classList.toggle('sel', s === selected);
      d.classList.toggle('mk', marks.includes(s));
      d.classList.toggle('over', s === over);
      d.classList.toggle('check', s === ks);
      d.classList.toggle('hint-dot', !!dm && !dm.captured);
      d.classList.toggle('hint-cap', !!dm && !!dm.captured);
    }
  }
  function place(o) { const [c, r] = cell(o.s); o.el.style.transform = `translate(${c * 100}%,${r * 100}%)`; }
  function drawPieces(instant) {
    const want = [];
    for (let s = 0; s < 64; s++) if (chess.b[s]) want.push({ s, p: chess.b[s] });
    const old = pieces.slice(), next = [], pending = [], moved = [];
    for (const w of want) { const i = old.findIndex(o => o.p === w.p && o.s === w.s); if (i >= 0) next.push(old.splice(i, 1)[0]); else pending.push(w); }
    for (const w of pending) {
      let best = -1, bd = 99;
      old.forEach((o, i) => { if (o.p === w.p) { const d = Math.abs((o.s & 7) - (w.s & 7)) + Math.abs((o.s >> 3) - (w.s >> 3)); if (d < bd) { bd = d; best = i; } } });
      if (best >= 0) { const o = old.splice(best, 1)[0]; o.s = w.s; next.push(o); moved.push(o); continue; }
      const node = document.createElement('div');
      node.className = 'pc'; node.style.backgroundImage = `url("${pieceSrc(w.p)}")`; node.style.transition = 'none';
      pcs.appendChild(node);
      const o = { el: node, p: w.p, s: w.s }; place(o); void node.offsetWidth; node.style.transition = '';
      next.push(o);
    }
    // A captured piece stays until the capturing piece arrives. Moving pieces pass above the others.
    old.forEach(o => { if (!instant && moved.some(m => m.s === o.s)) { o.el.classList.add('gone'); setTimeout(() => o.el.remove(), 150); } else o.el.remove(); });
    pieces = next;
    if (!instant) moved.forEach(o => { o.el.classList.add('mv'); clearTimeout(o.t); o.t = setTimeout(() => o.el.classList.remove('mv'), 230); });
    for (const o of pieces) { o.el.classList.remove('drag', 'touch'); if (instant) o.el.style.transition = 'none'; place(o); if (instant) { void o.el.offsetWidth; o.el.style.transition = ''; } }
  }
  function drawArrows() {
    arrowG.innerHTML = arrows.map(a => {
      if (a.ring) { const [cx, cy] = cell(a.from); return `<circle class="ring" cx="${cx + .5}" cy="${cy + .5}" r=".43" fill="none" style="stroke:${COLORS[a.color || 'r']}" stroke-width=".085"/>`; }
      const [c1, r1] = cell(a.from), [c2, r2] = cell(a.to);
      const x1 = c1 + .5, y1 = r1 + .5, x2 = c2 + .5, y2 = r2 + .5, len = Math.hypot(x2 - x1, y2 - y1), sh = .34 / len;
      const k = a.color || 'g';
      return `<line x1="${x1}" y1="${y1}" x2="${x2 - (x2 - x1) * sh}" y2="${y2 - (y2 - y1) * sh}" style="stroke:${COLORS[k]}" stroke-width=".16" stroke-linecap="round" opacity=".9" marker-end="url(#ah${k}${id})"/>`;
    }).join('');
  }
  const sqFromEvent = e => {
    const r = el.getBoundingClientRect();
    const col = Math.floor((e.clientX - r.left) / r.width * 8), row = Math.floor((e.clientY - r.top) / r.height * 8);
    return col < 0 || col > 7 || row < 0 || row > 7 ? -1 : sqAt(col, row);
  };
  const own = s => { const p = chess.b[s]; return p && (p === p.toUpperCase() ? 'w' : 'b') === interactive; };
  const canGo = (f, t) => chess.moves().some(m => m.from === f && m.to === t);
  let drag = null, over = -1, sets = 0, taken = false; // taken: this press moves a piece, so the page must stay still
  /** Puts the dragged piece's centre under the pointer. On touch it is larger, so the finger does not hide it. */
  function follow(e) {
    const { r } = drag, w = r.width / 8;
    drag.pc.el.style.transform = `translate(${e.clientX - r.left - w / 2}px,${e.clientY - r.top - w / 2}px)${drag.touch ? ' scale(1.5)' : ''}`;
  }
  /** Reports a move. When the caller answers with set(), that draws the position; when not, the pieces go back. */
  function report(from, to) {
    const n = sets;
    opts.onMove && opts.onMove(from, to);
    if (n === sets) { drawPieces(); decorate(); }
  }
  el.addEventListener('pointerdown', e => {
    if (!drag) taken = false;
    if (!interactive || chess.turn !== interactive || e.button > 0 || drag) return;
    const s = sqFromEvent(e); if (s < 0) return;
    if (e.pointerType === 'touch' && selected < 0 && opts.touchFrom && s !== opts.touchFrom()) return; // this board sits in a page people scroll
    if (selected >= 0 && s !== selected && canGo(selected, s)) { taken = true; const f = selected; selected = -1; decorate(); report(f, s); return; }
    if (own(s)) {
      // Pressing the selected piece again (without dragging it) clears the selection on release.
      const again = s === selected;
      selected = s; decorate();
      const pc = pieces.find(o => o.s === s);
      if (pc) {
        drag = { pc, s, moved: false, again, x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType === 'touch', r: el.getBoundingClientRect() };
        pc.el.classList.add('drag'); pc.el.classList.toggle('touch', drag.touch); el.classList.add('dragging');
        taken = true; follow(e);
        el.setPointerCapture(e.pointerId);
      }
      e.preventDefault();
    } else { selected = -1; decorate(); }
  });
  el.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    follow(e);
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
    drag.moved = true;
    const s = sqFromEvent(e), o = s >= 0 && s !== drag.s && canGo(drag.s, s) ? s : -1;
    if (o !== over) { over = o; decorate(); }
  });
  // Runs right after pointerdown. Without it the browser would take the drag over to scroll the page.
  el.addEventListener('touchstart', e => { if (taken && e.cancelable) e.preventDefault(); }, { passive: false });
  const letGo = () => { const d = drag; drag = null; over = -1; el.classList.remove('dragging'); return d; };
  el.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const s = sqFromEvent(e), d = letGo();
    if (d.moved && s >= 0 && s !== d.s && canGo(d.s, s)) {
      // Drop: the piece snaps to the square under the pointer. No second flight from where it came.
      const hit = pieces.find(o => o.s === s && o !== d.pc);
      if (hit) { hit.el.remove(); pieces = pieces.filter(o => o !== hit); }
      d.pc.s = s; d.pc.el.classList.remove('drag', 'touch'); d.pc.el.style.transition = 'none'; place(d.pc); void d.pc.el.offsetWidth; d.pc.el.style.transition = '';
      selected = -1; decorate();
      return report(d.s, s);
    }
    if (!d.moved && d.again) selected = -1;
    decorate(); drawPieces(!d.moved);
  });
  const cancel = () => { if (drag) { letGo(); decorate(); drawPieces(); } };
  el.addEventListener('pointercancel', cancel);
  el.addEventListener('contextmenu', e => { if (interactive) { e.preventDefault(); cancel(); } });
  drawSquares(); drawPieces(true); decorate();

  return {
    set(fen, lastUci) {
      const before = chess.b.filter(Boolean).length;
      sets++; if (drag) letGo();
      chess = new Chess(fen); selected = -1;
      if (lastUci && opts.sound !== false) play(chess.b.filter(Boolean).length < before ? 'capture' : 'move');
      last = lastUci ? [parseSquare(lastUci.slice(0, 2)), parseSquare(lastUci.slice(2, 4))] : null;
      drawPieces(); decorate();
      opts.onSet && opts.onSet(fen);
    },
    orient(o) { if (o && o !== orient) { orient = o; opts.onOrient && opts.onOrient(o); drawSquares(); pieces.forEach(p => p.el.remove()); pieces = []; drawPieces(true); decorate(); drawArrows(); } return orient; },
    interactive(c) { interactive = c; el.classList.toggle('live', !!c); },
    arrows(a) { arrows = a || []; drawArrows(); },
    mark(list) { marks = list || []; decorate(); },
    /** Sound plus a mark: a small check or cross on the square, and a red frame for a wrong move. `run` = correct moves in a row. */
    flash(kind, square = -1, run = 0) {
      play(kind, run);
      flash.className = 'flash ' + kind; clearTimeout(flash._t); flash._t = setTimeout(() => { flash.className = 'flash'; }, 500);
      badge.hidden = true; if (square < 0) return;
      const [c, r] = cell(square);
      badge.className = 'bdg ' + kind; badge.style.left = `${(c + 1) * 12.5}%`; badge.style.top = `${r * 12.5}%`;
      badge.innerHTML = `<svg viewBox="0 0 24 24"><path d="${kind === 'good' ? 'M6 12.5l4 4L18 8' : 'M7.5 7.5l9 9M16.5 7.5l-9 9'}"/></svg>`;
      void badge.offsetWidth; badge.hidden = false; clearTimeout(badge._t); badge._t = setTimeout(() => { badge.hidden = true; }, 1000);
    },
    get fen() { return chess.fen(); },
  };
}

/** A circle on one square, e.g. the square a wrong move landed on. */
export const ringOn = (square, color = 'r') => ({ from: typeof square === 'string' ? parseSquare(square) : square, to: -1, color, ring: true });
export const arrowFor = (uciStr, color = 'g') => ({ from: parseSquare(uciStr.slice(0, 2)), to: parseSquare(uciStr.slice(2, 4)), color });
