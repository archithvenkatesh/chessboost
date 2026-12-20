/** Openings catalog: its own page, with filters, card grid and a sortable table. */
import { ctx, progress, introMoves, introFen } from '../app.js';
import { staticBoard } from '../ui/board.js';
import { GROUPS } from '../core/catalog.js';
import { html, mount, on, $ } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { openingCard } from './home.js';

const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

export function openingsView(root) {
  const f = ctx.openingsView;
  const all = ctx.catalog.built;
  const styles = [...new Set(all.flatMap(b => b.opening.styles))].sort();
  const totalLines = all.reduce((a, b) => a + b.opening.lines.length, 0);

  mount(root, html`<div class="page">
    <header class="phead"><div><h1 class="h1">Openings</h1><p class="lede">${all.length} courses, ${totalLines} lines. Most played first. Main lines are free.</p></div></header>
    <div class="toolbar">
      <div class="seg" role="group" aria-label="Side">${[['all', 'All'], ['w', 'White'], ['b', 'Black']].map(([k, l]) => html`<button type="button" data-side="${k}" aria-pressed="${f.side === k}">${l}</button>`)}</div>
      <label class="search">${icon('search', 18)}<input id="oq" type="search" placeholder="Search openings or lines" value="${f.q}" aria-label="Search openings"></label>
      <select id="ostyle" class="select" aria-label="Style"><option value="all">Any style</option>${styles.map(s => html`<option ${f.style === s ? 'selected' : ''}>${s}</option>`)}</select>
      <select id="olevel" class="select" aria-label="Level"><option value="all">Any level</option>${LEVELS.map(s => html`<option ${f.level === s ? 'selected' : ''}>${s}</option>`)}</select>
      <div class="seg icons" role="group" aria-label="Layout"><button type="button" data-layout="grid" aria-pressed="${f.layout === 'grid'}" aria-label="Cards">${icon('grid', 18)}</button><button type="button" data-layout="table" aria-pressed="${f.layout === 'table'}" aria-label="Table">${icon('list', 18)}</button></div>
    </div>
    <div class="chips" id="groups"></div>
    <div id="olist"></div>
  </div>`);

  const draw = () => {
    root.querySelectorAll('[data-side]').forEach(b => b.setAttribute('aria-pressed', b.dataset.side === f.side));
    root.querySelectorAll('[data-layout]').forEach(b => b.setAttribute('aria-pressed', b.dataset.layout === f.layout));
    const groups = Object.entries(GROUPS).filter(([k, g]) => (f.side === 'all' || g.side === f.side) && all.some(b => b.opening.group === k));
    if (f.group !== 'all' && !groups.some(([k]) => k === f.group)) f.group = 'all';
    mount($('#groups', root), html`<button class="chip" data-group="all" aria-pressed="${f.group === 'all'}">All groups</button>${groups.map(([k, g]) => html`<button class="chip" data-group="${k}" aria-pressed="${f.group === k}">${g.label}</button>`)}`);
    const q = f.q.trim().toLowerCase();
    let list = all.filter(b => {
      const o = b.opening;
      if (f.side !== 'all' && o.side !== f.side) return false;
      if (f.group !== 'all' && o.group !== f.group) return false;
      if (f.style !== 'all' && !o.styles.includes(f.style)) return false;
      if (f.level !== 'all' && o.level !== f.level) return false;
      return !q || [o.name, o.family, o.eco, o.summary, ...o.lines.map(l => l.name)].join(' ').toLowerCase().includes(q);
    });
    const sorters = {
      popular: (a, b) => a.opening.popularity - b.opening.popularity || a.opening.name.localeCompare(b.opening.name),
      name: (a, b) => a.opening.name.localeCompare(b.opening.name),
      lines: (a, b) => b.opening.lines.length - a.opening.lines.length,
      progress: (a, b) => progress(b).learned / progress(b).total - progress(a).learned / progress(a).total,
      level: (a, b) => LEVELS.indexOf(a.opening.level) - LEVELS.indexOf(b.opening.level),
    };
    list = list.sort(sorters[f.sort] || sorters.popular);
    const out = $('#olist', root);
    if (!list.length) { mount(out, html`<div class="empty"><p>No openings match these filters.</p><button class="btn" data-act="clear">Clear filters</button></div>`); return; }
    if (f.layout === 'grid') { mount(out, html`<div class="ogrid">${list.map(openingCard)}</div>`); return; }
    const th = (k, l) => html`<th><button class="th" data-sort="${k}" aria-pressed="${f.sort === k}">${l}</button></th>`;
    mount(out, html`<div class="tablewrap"><table class="otable"><thead><tr>${th('name', 'Opening')}<th>Starts with</th><th>Side</th><th>Style</th>${th('level', 'Level')}${th('lines', 'Lines')}${th('progress', 'Progress')}</tr></thead><tbody>
      ${list.map(b => { const o = b.opening, p = progress(b); return html`<tr data-href="#opening-${o.id}" tabindex="0">
        <td><div class="tcell">${staticBoard(introFen(b), o.side)}<div><a href="#opening-${o.id}" class="tname">${o.name}</a><span class="muted small">${o.eco}</span></div></div></td>
        <td class="mono small">${introMoves(b)}</td>
        <td><span class="side-badge ${o.side}">${o.side === 'w' ? 'White' : 'Black'}</span></td>
        <td class="small">${o.styles.join(', ')}</td><td class="small">${o.level}</td>
        <td class="small"><b>${p.total}</b> <span class="muted">(${p.free} free)</span></td>
        <td><div class="meter tight"><div class="bar"><i style="width:${p.learned / p.total * 100}%"></i></div><span>${p.learned}/${p.total}</span></div></td></tr>`; })}
      </tbody></table></div>`);
  };

  on(root, 'click', '[data-side]', (e, el) => { f.side = el.dataset.side; draw(); });
  on(root, 'click', '[data-layout]', (e, el) => { f.layout = el.dataset.layout; draw(); });
  on(root, 'click', '[data-group]', (e, el) => { f.group = el.dataset.group; draw(); });
  on(root, 'click', '[data-sort]', (e, el) => { f.sort = el.dataset.sort; draw(); });
  on(root, 'click', '[data-act="clear"]', () => { Object.assign(f, { side: 'all', group: 'all', style: 'all', level: 'all', q: '' }); $('#oq', root).value = ''; $('#ostyle', root).value = 'all'; $('#olevel', root).value = 'all'; draw(); });
  on(root, 'click', 'tr[data-href]', (e, el) => { if (!e.target.closest('a')) location.hash = el.dataset.href; });
  on(root, 'keydown', 'tr[data-href]', (e, el) => { if (e.key === 'Enter') location.hash = el.dataset.href; });
  $('#oq', root).addEventListener('input', e => { f.q = e.target.value; draw(); });
  $('#ostyle', root).addEventListener('change', e => { f.style = e.target.value; draw(); });
  $('#olevel', root).addEventListener('change', e => { f.level = e.target.value; draw(); });
  draw();
}
