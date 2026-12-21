/**
 * Explorer: every named opening (Lichess list) with what rated players actually play.
 *   #library          families of openings, search across every name, ECO code and move order
 *   #lib-<slug>       one opening: board with Stockfish bar, the move table for the position on the board
 *                     (click a move or play it on the board), its variations, and "Make a course"
 * makeDbCourse() builds a database course (core/autocourse.js), saves it and opens it.
 */
import * as store from '../core/store.js';
import { Chess } from '../core/engine.js';
import { ctx, addGenerated, go } from '../app.js';
import { loadNames, nameAt } from '../core/names.js';
import { lookup, meta, namedGames } from '../core/explorer.js';
import { generateCourse, courseId } from '../core/autocourse.js';
import { uci, numbered } from '../core/repertoire.js';
import { html, mount, on, $, $$, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { staticBoard, createBoard, arrowFor } from '../ui/board.js';
import { createEvalBar, fmt } from '../ui/evalbar.js';
import { toast } from '../ui/toast.js';

const LV = { q: '', first: 'all', shown: 36 };
const FIRST = [['all', 'All'], ['e4', '1.e4'], ['d4', '1.d4'], ['c4', '1.c4'], ['Nf3', '1.Nf3'], ['other', 'Other']];
const fenOf = moves => { const c = new Chess(); for (const m of moves) c.move(m); return c.fen(); };
const k1000 = n => n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}k` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n);

/** The family's own entry ("Sicilian Defense"), or its shortest variation. */
const baseOf = list => list.find(e => !e.variation) || list.slice().sort((a, b) => a.moves.length - b.moves.length)[0];

export function libraryView(root) {
  mount(root, html`<div class="page lib"><div class="loading-state">${icon('compass', 22)} Loading every opening…</div></div>`);
  let alive = true;
  Promise.all([loadNames(), meta(), namedGames()]).then(([names, M, popular]) => {
    if (!alive) return;
    ctx.names = names;
    const fams = [...names.families.entries()].map(([name, list]) => {
      const base = baseOf(list), games = popular ? Math.max(...list.map(e => popular[e.hash] || 0)) : 0;
      return { name, list, base, games };
    }).sort((a, b) => (b.games - a.games) || (b.list.length - a.list.length));
    mount(root, html`<div class="page lib">
      <header class="lib-head">
        <div><span class="eyebrow">${icon('compass', 14)} Explorer</span><h1 class="h1">Every opening</h1>
          <p class="muted">Every named opening, with the moves rated players choose and how they score. ${M ? html`<span class="src-note">From rated Lichess games (${M.month || 'recent'}, average rating ${M.min} to ${M.max}), scored by Stockfish.</span>` : html`<span class="src-note">Move statistics appear once the explorer data is published.</span>`}</p></div>
        <label class="lib-search">${icon('search', 18)}<input id="lq" type="search" placeholder="Search a name, ECO code or moves: Najdorf, B90, e4 c5" value="${LV.q}" autocomplete="off"></label>
      </header>
      <div class="chips" role="group" aria-label="First move" id="lfirst">${FIRST.map(([k, l]) => html`<button class="chip" data-first="${k}" aria-pressed="${LV.first === k}">${l}</button>`)}</div>
      <div id="lres"></div>
    </div>`);
    const firstOk = e => LV.first === 'all' || (LV.first === 'other' ? !['e4', 'd4', 'c4', 'Nf3'].includes(e.moves[0]) : e.moves[0] === LV.first);
    const draw = () => {
      const q = LV.q.trim().toLowerCase();
      if (q) {
        const qm = q.replace(/\d+\.(\.\.)?/g, ' ').trim().split(/\s+/).join(' ');
        const hits = names.list.filter(e => firstOk(e) && (e.name.toLowerCase().includes(q) || e.eco.toLowerCase() === q || e.moves.join(' ').toLowerCase().startsWith(qm)))
          .sort((a, b) => ((popular?.[b.hash] || 0) - (popular?.[a.hash] || 0)) || a.moves.length - b.moves.length);
        mount($('#lres', root), hits.length ? html`<p class="muted small">${plural(hits.length, 'opening')}</p><div class="lib-rows">${hits.slice(0, 80).map(e => row(e, popular))}</div>`
          : html`<p class="muted empty">No opening matches “${LV.q}”.</p>`);
        return;
      }
      const list = fams.filter(f => firstOk(f.base));
      mount($('#lres', root), html`<div class="lib-grid">${list.slice(0, LV.shown).map(f => html`<a class="fam" href="#lib-${f.base.slug}">
          ${staticBoard(fenOf(f.base.moves), f.base.moves.length % 2 === 0 ? 'b' : 'w', 'thumb')}
          <span class="fam-t"><b>${f.name}</b><small class="mono">${numbered(f.base.moves)}</small>
          <small class="muted">${f.list.length > 1 ? `${f.list.length} variations` : f.base.eco}${f.games ? ` · ${k1000(f.games)} games` : ''}</small></span></a>`)}</div>
        ${list.length > LV.shown ? html`<div class="center"><button class="btn" data-act="more">Show more openings</button></div>` : ''}`);
    };
    draw();
    let t;
    $('#lq', root).addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { LV.q = e.target.value; draw(); }, 120); });
    on(root, 'click', '[data-first]', (e, el) => { LV.first = el.dataset.first; $$('[data-first]', root).forEach(b => b.setAttribute('aria-pressed', b === el)); draw(); });
    on(root, 'click', '[data-act="more"]', () => { LV.shown += 36; draw(); });
  }).catch(err => { console.error(err); if (alive) mount(root, html`<div class="page"><h1 class="h1">Could not load the openings</h1><p class="muted">Check your connection and try again.</p></div>`); });
  return () => { alive = false; };
}

const row = (e, popular) => html`<a class="lib-row" href="#lib-${e.slug}">${staticBoard(fenOf(e.moves), 'w', 'thumb')}
  <span><b>${e.name}</b><small class="mono muted">${numbered(e.moves)}</small></span><span class="tag">${e.eco}</span>${popular?.[e.hash] ? html`<small class="muted">${k1000(popular[e.hash])} games</small>` : ''}</a>`;

/** One opening, with the explorer for whatever position is on the board. */
export function libEntryView(root, slug) {
  mount(root, html`<div class="page lib"><div class="loading-state">${icon('compass', 22)} Loading…</div></div>`);
  let alive = true, cleanupBoard = null;
  Promise.all([loadNames(), meta()]).then(([names, M]) => {
    if (!alive) return;
    ctx.names = names;
    const e = names.bySlug.get(slug);
    if (!e) { location.hash = '#library'; return; }
    const S = { moves: e.moves.slice(), orient: 'w', ex: null };
    const fam = names.families.get(e.family) || [];
    const children = fam.filter(x => x !== e && x.moves.length > e.moves.length && e.moves.every((m, i) => x.moves[i] === m)).sort((a, b) => a.moves.length - b.moves.length);
    const parents = names.list.filter(x => x.moves.length < e.moves.length && x.moves.every((m, i) => e.moves[i] === m) && x.family === e.family).sort((a, b) => a.moves.length - b.moves.length);

    mount(root, html`<div class="page cpage libpage">
      <div class="cgrid">
        <section class="cboard">
          <div class="boardrow"><div id="lxevb"></div><div class="boardwrap cbw"><div id="lxb"></div></div></div>
          <div class="cline"><h2 class="cline-name" id="lnow"></h2>
            <div class="cline-nav"><button class="iconbtn" data-nav="back" aria-label="Take back">${icon('left', 18)}</button><button class="iconbtn" data-nav="reset" aria-label="Back to the opening">${icon('refresh', 17)}</button><button class="iconbtn" data-nav="flip" aria-label="Flip the board">${icon('flip', 17)}</button></div></div>
          <div class="cmoves mono" id="lmoves"></div>
        </section>
        <aside class="cpanel">
          <a class="back" href="#library">${icon('left', 16)} Every opening</a>
          ${parents.length ? html`<p class="crumbs small">${parents.map(p => html`<a href="#lib-${p.slug}">${p.variation || p.family}</a> › `)}</p>` : ''}
          <div class="cp-title"><div><h1 class="h1">${e.name}</h1><p class="mono muted small">${numbered(e.moves)}</p></div></div>
          <div class="tags"><span class="tag">${e.eco}</span><span id="lgames"></span></div>
          <div id="lcourse"></div>
          <div class="xp"><div class="cl-head"><h2 class="h3">Moves played here</h2><span class="muted small" id="lxsrc"></span></div><div id="lxt"></div></div>
          ${children.length ? html`<details class="ideas-d" open><summary>Variations ${icon('down', 16)}</summary><div class="lib-vars">${children.slice(0, 24).map(x => html`<a href="#lib-${x.slug}"><b>${(e.variation ? x.variation.replace(e.variation, '').replace(/^[,\s]+/, '') : x.variation) || x.variation || 'Main line'}</b><small class="mono muted">${numbered(x.moves.slice(e.moves.length), e.moves.length)}</small></a>`)}${children.length > 24 ? html`<p class="muted small">and ${children.length - 24} more: search for them in the Explorer.</p>` : ''}</div></details>` : ''}
        </aside>
      </div></div>`);

    const evb = createEvalBar($('#lxevb', root), 'w');
    const board = createBoard($('#lxb', root), { orient: 'w', onMove, onSet: fen => evb.set(fen), onOrient: o => evb.orient(o), sound: true });
    cleanupBoard = () => {};
    courses();
    show();

    function courses() {
      const s = store.get(), verified = [];
      const key = new Chess(fenOf(e.moves)).key();
      for (const side of ['w', 'b']) for (const ent of ctx.catalog.books[side].get(key) || []) if (!ent.opening.generated && !verified.some(v => v.id === ent.opening.id)) verified.push(ent.opening);
      const mine = ['w', 'b'].map(side => ({ side, id: courseId(e, side), has: !!s.dbCourses?.[courseId(e, side)] }));
      mount($('#lcourse', root), html`<div class="lc">
        ${verified.length ? html`<div class="lc-ver">${verified.slice(0, 2).map(o => html`<a class="lc-card ok" href="#opening-${o.id}">${icon('check', 16)}<span><b>${o.name}</b><small>Verified course · every move explained</small></span>${icon('right', 16)}</a>`)}</div>` : ''}
        <div class="lc-make">
          ${mine.map(m => m.has ? html`<a class="lc-btn" href="#opening-${m.id}">${icon('play', 16)}<span><b>Your ${m.side === 'w' ? 'White' : 'Black'} course</b><small>Open it</small></span></a>`
            : html`<button class="lc-btn ${M ? '' : 'off'}" data-mk="${m.side}" ${M ? '' : 'disabled title="Needs the explorer data"'}>${icon('plus', 16)}<span><b>Train as ${m.side === 'w' ? 'White' : 'Black'}</b><small>Build a course from the database</small></span></button>`)}
        </div></div>`);
    }

    async function show() {
      const c = new Chess();
      for (const m of S.moves) c.move(m);
      const fen = c.fen(), last = S.moves.length ? (() => { const d = new Chess(); let u = null; for (const m of S.moves) u = d.move(m); return u ? uci(u) : null; })() : null;
      board.set(fen, last); board.interactive(c.turn);
      const nm = nameAt(names, fen) || [...names.list].reverse().find(x => x.moves.length <= S.moves.length && x.moves.every((m, i) => S.moves[i] === m));
      $('#lnow', root).textContent = nm ? nm.name : 'Starting position';
      $('#lmoves', root).innerHTML = String(html`${numbered(S.moves)}`) || '&nbsp;';
      const ex = S.ex = await lookup(fen);
      if (!alive) return;
      if (S.moves.join() === e.moves.join() && ex) $('#lgames', root).innerHTML = String(html`<span class="tag">${k1000(ex.games)} games</span>`);
      $('#lxsrc', root).textContent = M ? `${M.month || ''} · ${M.min}–${M.max}` : '';
      if (!M) { mount($('#lxt', root), html`<p class="muted small">The move statistics are being built from the Lichess database and appear here when they are published.</p>`); board.arrows([]); return; }
      if (!ex) { mount($('#lxt', root), html`<p class="muted small">Too few games reach this position for statistics. Stockfish's bar still works.</p>`); board.arrows([]); return; }
      board.arrows(ex.moves.slice(0, 3).map((m, i) => { const d = new Chess(fen), mv = d.move(m.san); return arrowFor(uci(mv), i === 0 ? 'g' : 'b'); }));
      mount($('#lxt', root), html`<div class="xt">
        <div class="xt-h"><span>Move</span><span>Games</span><span>White · Draw · Black</span></div>
        ${ex.moves.map(m => html`<button class="xt-r" data-san="${m.san}"><b class="mono">${m.san}${ex.best === m.san ? html`<i class="sf" title="Stockfish's choice">${icon('check', 11)}</i>` : ''}</b>
          <span class="xt-n"><i style="width:${Math.max(3, Math.round(m.share * 100))}%"></i><em>${Math.round(m.share * 100)}%</em><small>${k1000(m.n)}</small></span>
          <span class="wdl3"><i class="W" style="flex:${m.w || 0.01}">${m.w / m.n >= 0.12 ? Math.round(m.w / m.n * 100) + '%' : ''}</i><i class="D" style="flex:${m.d || 0.01}">${m.d / m.n >= 0.12 ? Math.round(m.d / m.n * 100) + '%' : ''}</i><i class="B" style="flex:${m.b || 0.01}">${m.b / m.n >= 0.12 ? Math.round(m.b / m.n * 100) + '%' : ''}</i></span></button>`)}
        <div class="xt-f muted small">${k1000(ex.games)} games${ex.cp != null ? html` · Stockfish ${fmt(ex.cp)}${ex.best ? `, best ${ex.best}` : ''}` : ''}</div></div>`);
    }
    function onMove(from, to) {
      const c = new Chess(); for (const m of S.moves) c.move(m);
      const ms = c.moves().filter(m => m.from === from && m.to === to), m = ms.find(x => !x.promo || /q/i.test(x.promo)) || ms[0];
      if (!m) return;
      S.moves.push(c.san(m)); show();
    }
    on(root, 'click', '[data-san]', (ev, el) => { S.moves.push(el.dataset.san); show(); });
    on(root, 'click', '[data-nav]', (ev, el) => {
      const a = el.dataset.nav;
      if (a === 'back' && S.moves.length) S.moves.pop();
      if (a === 'reset') S.moves = e.moves.slice();
      if (a === 'flip') { S.orient = S.orient === 'w' ? 'b' : 'w'; board.orient(S.orient); return; }
      show();
    });
    on(root, 'click', '[data-mk]', (ev, el) => makeDbCourse(e.slug, el.dataset.mk, el));
    const key = ev => { if (ev.target.closest('input')) return; if (ev.key === 'ArrowLeft' && S.moves.length) { S.moves.pop(); show(); } };
    addEventListener('keydown', key);
    cleanupBoard = () => removeEventListener('keydown', key);
  }).catch(err => { console.error(err); if (alive) mount(root, html`<div class="page"><h1 class="h1">Could not load this opening</h1></div>`); });
  return () => { alive = false; cleanupBoard?.(); };
}

/**
 * Builds a database course for an opening and side, saves it in this browser (and the account, once synced),
 * adds it to My repertoire and opens it.
 */
export async function makeDbCourse(slug, side, btn) {
  const names = ctx.names || await loadNames();
  const e = names.bySlug.get(slug);
  if (!e) return;
  const id = courseId(e, side);
  if (store.get().dbCourses?.[id] && ctx.catalog.byId.has(id)) return go('#opening-' + id);
  const label = btn?.innerHTML;
  if (btn) { btn.disabled = true; btn.innerHTML = String(html`<span class="spin"></span> Building the course…`); }
  try {
    const json = await generateCourse(e, side, names);
    addGenerated(json);
    store.update(s => { s.dbCourses = { ...(s.dbCourses || {}), [id]: json }; s.starred = [...new Set([...(s.starred || []), id])]; });
    toast({ ic: 'check', title: 'Course ready', text: `${plural(json.lines.length, 'line')} from the database, added to My repertoire.`, ms: 5000 });
    go('#opening-' + id);
  } catch (err) {
    const msg = err.message === 'no-data' ? 'The explorer data is not published yet, so courses cannot be built.'
      : err.message === 'too-rare' ? 'Too few games reach this opening to build a course from them.' : 'Something went wrong while building the course.';
    if (err.message !== 'no-data' && err.message !== 'too-rare') console.error(err);
    toast({ ic: 'alert', title: 'No course built', text: msg, ms: 6000 });
    if (btn) { btn.disabled = false; btn.innerHTML = label; }
  }
}
