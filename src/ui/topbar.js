/**
 * Top bar: quick search, daily streak, today's goal ring and the profile menu.
 * Rendered by main.js on every store change, so it always shows the live streak.
 */
import * as store from '../core/store.js';
import { html, mount, on, $ } from './dom.js';
import { icon } from './icons.js';
import { brand } from './logo.js';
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
    <a class="brand tb-brand" href="#home" aria-label="ChessBoost home">${brand()}</a>
    <form class="tb-search" role="search" id="tbsearch"><span>${icon('search', 17)}</span><input id="tbq" type="search" placeholder="Search openings" aria-label="Search openings" autocomplete="off"></form>
    <div class="tb-right">
      <a class="tb-stat streak ${streak ? 'on' : ''}" href="#train" title="${streak ? `${streak}-day streak` : 'Train today to start a streak'}">${icon('flame', 18)}<b>${streak}</b></a>
      <a class="tb-stat goal ${done ? 'done' : ''}" href="#train" title="Today: ${today} of ${DAILY_GOAL} XP">${ring(today, DAILY_GOAL)}<b>${Math.min(today, DAILY_GOAL)}</b></a>
      <div class="tb-profile">
        <button class="avatar-btn" aria-haspopup="menu" aria-expanded="false" id="pbtn">
          ${s.profile.avatar ? html`<img src="${s.profile.avatar}" alt="" referrerpolicy="no-referrer">` : user ? html`<span class="avatar">${user.slice(0, 1).toUpperCase()}</span>` : html`<span class="avatar cc">${icon('pawn', 16)}</span>`}
          <span class="pname">${user || 'Connect Chess.com'}</span>${icon('down', 15)}
        </button>
        <div class="pmenu" role="menu" hidden id="pmenu">
          ${user ? html`<div class="pm-head"><b>${user}</b><span>Connected to Chess.com</span></div>` : html`<div class="pm-head"><b>Connect with Chess.com</b><span>Enter your Chess.com username. We read your public games to find where you leave your openings. No password needed.</span></div>`}
          <form class="pm-form" id="pform"><input id="puser" type="text" placeholder="Chess.com username" value="${user}" autocomplete="off" spellcheck="false" aria-label="Chess.com username"><button class="btn sm primary">${user ? 'Save' : 'Connect'}</button></form>
          <a role="menuitem" href="#games">${icon('chart', 17)} My games</a>
          <a role="menuitem" href="#train">${icon('target', 17)} Train</a>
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
  $('#tbsearch', el).onsubmit = e => {
    e.preventDefault();
    const q = $('#tbq', el).value.trim();
    clearTimeout(wait);
    window.dispatchEvent(new CustomEvent('cb:search', { detail: q }));
  };
  // Results appear while typing.
  let wait = 0;
  $('#tbq', el).oninput = () => { clearTimeout(wait); wait = setTimeout(() => $('#tbsearch', el).requestSubmit(), 180); };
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
