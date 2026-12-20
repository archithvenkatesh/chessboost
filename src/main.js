/**
 * Entry point: loads the catalog, renders the shell and routes between views.
 * Routes use plain hashes: #home, #openings, #opening-<id>, #session, #train, #games, #pro, #preferences.
 */
import { loadCatalog } from './core/catalog.js';
import * as store from './core/store.js';
import { ctx, setPaywall, dueLines, go } from './app.js';
import { html, mount, $, $$ } from './ui/dom.js';
import { icon } from './ui/icons.js';
import { brand } from './ui/logo.js';
import { renderTopbar, fetchAvatar } from './ui/topbar.js';
import { homeView } from './views/home.js';
import { openingsView } from './views/openings.js';
import { openingView } from './views/opening.js';
import { sessionView } from './views/session.js';
import { trainView } from './views/train.js';
import { gamesView } from './views/games.js';
import { proView, paywallSheet, bindPeriod } from './views/pro.js';
import { preferencesView } from './views/preferences.js';

let main = $('#main');
let cleanup = null;

const ROUTES = [
  [/^home$/, () => homeView],
  [/^openings$/, () => openingsView],
  [/^opening-([a-z0-9-]+)$/, () => openingView],
  [/^session$/, () => sessionView],
  [/^train$/, () => trainView],
  [/^games$/, () => gamesView],
  [/^pro$/, () => proView],
  [/^preferences$/, () => preferencesView],
];
const NAV_OF = { home: 'home', openings: 'openings', opening: 'openings', session: 'train', train: 'train', games: 'games', pro: 'pro', preferences: 'preferences' };

function route() {
  if (cleanup) { try { cleanup(); } catch { /* view already gone */ } cleanup = null; }
  const h = (location.hash || '#home').slice(1);
  let view = homeView, args = [], name = 'home';
  for (const [re, v] of ROUTES) { const m = re.exec(h); if (m) { view = v(); args = m.slice(1); name = h.split('-')[0]; break; } }
  $$('[data-nav]').forEach(a => a.toggleAttribute('aria-current', a.dataset.nav === NAV_OF[name]));
  // A fresh <main> per route drops every delegated listener the previous view attached.
  const fresh = main.cloneNode(false); main.replaceWith(fresh); main = fresh;
  main.scrollTop = 0; window.scrollTo(0, 0);
  main.dataset.view = name;
  cleanup = view(main, ...args) || null;
  chrome();
}

let topSig = '';
function chrome() {
  const st = store.get();
  const sig = [store.streak(), st.activity[store.today()] || 0, st.profile.chesscom, st.profile.avatar, st.pro].join('|');
  const tb = $('#topbar');
  // Re-render the top bar only when what it shows changed, and never while the user is typing in it or has its menu open.
  if (sig !== topSig && !tb.contains(document.activeElement) && ($('#pmenu', tb)?.hidden ?? true)) { topSig = sig; renderTopbar(tb); }
  const n = dueLines().length;
  $$('[data-due]').forEach(el => { el.textContent = n; el.hidden = !n; });
  const s = store.get();
  $('#proCard').innerHTML = String(s.pro
    ? html`<a class="procard" href="#pro">${icon('crown', 18)}<div><b>Pro</b><span>All lines unlocked</span></div></a>`
    : html`<a class="procard" href="#pro">${icon('crown', 18)}<div><b>Go Pro</b><span>All ${ctx.catalog.built.reduce((a, b) => a + b.opening.lines.length, 0)} lines</span></div></a>`);
}

function shell() {
  const nav = [['home', 'Home', 'home'], ['openings', 'Openings', 'book'], ['train', 'Train', 'target'], ['games', 'My games', 'chart']];
  mount($('#side'), html`
    <a class="brand" href="#home" aria-label="ChessBoost home">${brand()}</a>
    <nav class="nav" aria-label="Main">${nav.map(([k, label, ic]) => html`<a href="#${k}" data-nav="${k}">${icon(ic)}<span>${label}</span>${k === 'train' ? html`<em class="count" data-due hidden></em>` : ''}</a>`)}</nav>
    <div class="side-foot"><div id="proCard"></div><a class="navlink" href="#preferences" data-nav="preferences">${icon('sliders', 18)}<span>Preferences</span></a></div>`);
  mount($('#tabbar'), html`${nav.map(([k, label, ic]) => html`<a href="#${k}" data-nav="${k}">${icon(ic, 22)}<span>${label}</span>${k === 'train' ? html`<em class="count" data-due hidden></em>` : ''}</a>`)}`);
  const pw = $('#paywall');
  setPaywall(reason => {
    mount(pw, paywallSheet(reason)); pw.hidden = false;
    $('[data-act="trial"]', pw).focus();
  });
  addEventListener('cb:search', e => { ctx.openingsView.q = e.detail || ''; ctx.openingsView.group = 'all'; ctx.openingsView.side = 'all'; go('#openings'); });
  const u = store.get().profile;
  if (u.chesscom && !u.avatar) fetchAvatar(u.chesscom);
  bindPeriod(pw);
  pw.addEventListener('click', e => {
    if (e.target === pw || e.target.closest('[data-act="close"]')) pw.hidden = true;
    if (e.target.closest('[data-act="trial"]')) { store.update(s => { s.pro = true; }); pw.hidden = true; route(); }
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') pw.hidden = true; });
}

async function boot() {
  try {
    ctx.catalog = await loadCatalog('content');
  } catch (e) {
    main.innerHTML = '<div class="page"><h1 class="h1">Could not load the openings</h1><p class="muted">Serve the folder over HTTP (npm start) instead of opening the file directly.</p></div>';
    console.error(e);
    return;
  }
  shell();
  store.subscribe(chrome);
  addEventListener('hashchange', route);
  route();
  document.body.classList.add('ready');
}
boot();
