/**
 * Top bar: quick search, daily streak, today's goal ring and the profile menu.
 * Rendered by main.js on every store change, so it always shows the live streak.
 */
import * as store from '../core/store.js';
import { html, mount, on, $ } from './dom.js';
import { icon } from './icons.js';
import { brand, logo, chesscomMark } from './logo.js';
import { openingBadge } from './badge.js';
import { ctx, allBuilt } from '../app.js';
import { pieceSrc } from './pieces.js';
import { DAILY_XP, xpOn, levelOf, totalXp } from '../core/xp.js';

export const DAILY_GOAL = DAILY_XP; // points per day (core/xp.js)

export function ring(n, goal) {
  const p = Math.min(1, n / goal), r = 15, c = 2 * Math.PI * r;
  return html`<svg class="goal-ring" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="${r}" class="track"/><circle cx="18" cy="18" r="${r}" class="fill" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}"/></svg>`;
}

/** Level, rank piece and the way to the next level. Used on Home and Train. */
export function levelLine(s) {
  const lv = levelOf(totalXp(s));
  return html`<div class="lvline" title="${lv.left} XP to level ${lv.level + 1}"><img src="${pieceSrc(lv.piece)}" alt=""><span><b>Level ${lv.level} · ${lv.rank}</b><span class="bar"><i style="width:${lv.pct}%"></i></span></span></div>`;
}

export function renderTopbar(el) {
  const s = store.get(), streak = store.streak(), today = xpOn(s, store.today()), user = s.profile.chesscom;
  const done = today >= DAILY_GOAL;
  mount(el, html`
    <a class="brand tb-brand" href="#home" aria-label="ChessDart home">${brand()}</a>
    <form class="tb-search" role="search" id="tbsearch"><span>${icon('search', 17)}</span><input id="tbq" type="search" placeholder="Search openings" aria-label="Search openings" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="tbhits"><div class="tb-hits" id="tbhits" hidden></div></form>
    <div class="tb-right">
      <a class="tb-stat streak ${streak ? 'on' : ''}" href="#train" title="${streak ? `${streak}-day streak` : 'Train today to start a streak'}">${icon('flame', 18)}<b>${streak}</b></a>
      ${today > 0 ? html`<a class="tb-stat goal ${done ? 'done' : ''}" href="#train" title="Today: ${today} of ${DAILY_GOAL} XP">${ring(today, DAILY_GOAL)}<b>${Math.min(today, DAILY_GOAL)}</b></a>` : ''}
      <div class="tb-profile">
        <button class="avatar-btn" aria-haspopup="menu" aria-expanded="false" id="pbtn" aria-label="${user ? `Chess.com: ${user}` : 'Connect Chess.com'}">
          ${s.profile.avatar ? html`<img src="${s.profile.avatar}" alt="" referrerpolicy="no-referrer">` : user ? html`<span class="avatar">${user.slice(0, 1).toUpperCase()}</span>` : chesscomMark(18)}
          <span class="pname">${user || 'Connect Chess.com'}</span>${icon('down', 15)}
        </button>
        <div class="pmenu" role="menu" hidden id="pmenu">
          ${user ? html`<div class="pm-head"><div class="pm-link">${logo()}${icon('link', 18)}${chesscomMark(24)}</div><b>${user}</b><span>Connected to Chess.com</span></div>` : html`<div class="pm-head"><div class="pm-link">${logo()}${icon('link', 18)}${chesscomMark(24)}</div><b>Connect Chess.com</b><span>Enter your Chess.com username. We read your public games to find where you leave your openings. No password needed.</span></div>`}
          <form class="pm-form" id="pform"><input id="puser" type="text" placeholder="Chess.com username" value="${user}" autocomplete="off" spellcheck="false" aria-label="Chess.com username"><button class="btn sm primary">${user ? 'Save' : 'Connect'}</button></form>
          <a role="menuitem" href="#games">${icon('chart', 17)} My games</a>
          <a role="menuitem" href="#train">${icon('target', 17)} Train</a>
          <a role="menuitem" href="#leaderboard">${icon('trophy', 17)} Leaderboard</a>
          <a role="menuitem" href="#pro">${icon('crown', 17)} ${s.pro ? 'Pro is active' : 'Go Pro'}</a>
          <a role="menuitem" href="#preferences">${icon('sliders', 17)} Preferences</a>
        </div>
      </div>
    </div>`);

  const btn = $('#pbtn', el), menu = $('#pmenu', el);
  const close = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', out, true); };
  const out = e => { if (!e.target.closest('.tb-profile')) close(); };
  btn.onclick = () => { if (menu.hidden) { menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); document.addEventListener('pointerdown', out, true); } else close(); };
  menu.addEventListener('click', e => { if (e.target.closest('a')) close(); });
  menu.addEventListener('keydown', e => { if (e.key === 'Escape') { close(); btn.focus(); } });
  $('#pform', el).onsubmit = e => {
    e.preventDefault();
    const u = $('#puser', el).value.trim();
    close();
    store.update(x => { x.profile.chesscom = u; x.profile.avatar = ''; });
    if (u) fetchAvatar(u);
  };
  bindSearch(el);
}

/** Loads the Chess.com avatar once. Fails quietly (sandboxed previews block the request). */
export async function fetchAvatar(user) {
  try {
    const r = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(user.toLowerCase())}`);
    if (!r.ok) return;
    const j = await r.json();
    if (j.avatar && store.get().profile.chesscom === user) store.update(x => { x.profile.avatar = j.avatar; });
  } catch { /* offline or blocked: keep the initial */ }
}

/** Courses first (name before line names), then named openings from the Explorer. */
function find(text) {
  const q = text.trim().toLowerCase().replaceAll('’', "'").replaceAll('defense', 'defence'), words = q.split(/\s+/), norm = s => s.toLowerCase().replaceAll('’', "'").replaceAll('defense', 'defence'), has = s => words.every(w => norm(s).includes(w));
  if (!q || !ctx.catalog) return null;
  const all = allBuilt(), byName = all.filter(b => has([b.opening.name, b.opening.family, b.opening.eco].join(' ')));
  const byLine = all.filter(b => !byName.includes(b) && b.opening.lines.some(l => has(`${b.opening.name} ${l.name}`)));
  const names = q.length >= 3 && ctx.names ? ctx.names.list.filter(e => norm(e.name).includes(q)).sort((a, b) => norm(b.name).startsWith(q) - norm(a.name).startsWith(q) || a.moves.length - b.moves.length)
    .filter((e, i, l) => l.findIndex(x => x.name === e.name) === i).slice(0, 5) : [];
  return { courses: [...byName, ...byLine].slice(0, 5), names };
}
/** The result list opens over the page while typing, so the page itself never changes or moves. */
function bindSearch(el) {
  const box = $('#tbq', el), hits = $('#tbhits', el), items = () => [...hits.querySelectorAll('a')];
  const show = on1 => { hits.hidden = !on1; box.setAttribute('aria-expanded', on1); };
  const draw = () => {
    const r = find(box.value); if (!r) return show(false);
    mount(hits, r.courses.length + r.names.length ? html`${r.courses.map(b => html`<a href="#opening-${b.opening.id}">${openingBadge(b, 'sm')}<b>${b.opening.name}</b><small>Course</small></a>`)}${r.names.map(e => html`<a href="#lib-${e.slug}"><span class="tb-look">${icon('compass', 18)}</span><b>${e.name}</b><small>Explorer</small></a>`)}`
      : html`<p>No opening found</p>`);
    show(true);
  };
  box.oninput = draw; box.onfocus = draw;
  $('#tbsearch', el).onsubmit = e => { e.preventDefault(); items()[0]?.click(); };
  $('#tbsearch', el).onkeydown = e => {
    if (e.key === 'Escape') { show(false); return box.focus(); }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const l = items(), i = l.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1);
    if (!l.length) return;
    e.preventDefault(); (l[i] || box).focus();
  };
  $('#tbsearch', el).addEventListener('focusout', e => { if (!e.currentTarget.contains(e.relatedTarget)) show(false); });
  hits.onpointerdown = e => e.preventDefault(); // keep the focus, so the list stays open until the click
  hits.onclick = e => { if (e.target.closest('a')) { show(false); box.value = ''; box.blur(); } };
}
