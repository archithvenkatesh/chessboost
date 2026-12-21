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
import { renderTopbar, fetchAvatar, ring, DAILY_GOAL } from './ui/topbar.js';
import { staticBoard } from './ui/board.js';
import { startedOpenings, introFen, lineStatus, canAccess } from './app.js';
import { homeView } from './views/home.js';
import { openingView } from './views/opening.js';
import { sessionView } from './views/session.js';
import { trainView } from './views/train.js';
import { gamesView } from './views/games.js';
import { proView, paywallSheet, bindPeriod } from './views/pro.js';
import { preferencesView } from './views/preferences.js';
import { openAuth } from './views/auth.js';
import { ACHIEVEMENTS, unlocked } from './core/achievements.js';
import { toast } from './ui/toast.js';
import { fetchNewGames } from './core/chesscom.js';
import { libraryView, libEntryView } from './views/library.js';
import { legalView } from './views/legal.js';
import { loadNames } from './core/names.js';
import { addGenerated } from './app.js';
import * as cloud from './core/cloud.js';
import { installErrorLog } from './core/errors.js';

// Achievements: a toast for each newly unlocked one.
function checkBadges() {
  const s = store.get(), now = unlocked(s, store.streak()), had = new Set(s.badges || []);
  const fresh = now.filter(id => !had.has(id));
  if (!fresh.length) return;
  store.update(x => { x.badges = [...had, ...fresh]; });
  if (!s.badges) return; // first run: record without a burst of toasts
  for (const id of fresh) { const a = ACHIEVEMENTS.find(x => x.id === id); toast({ ic: a.icon, title: `Achievement: ${a.name}`, text: a.desc, tone: 'gold', action: 'See all', href: '#train' }); }
}
// New-game alerts: games finished on Chess.com since the last visit.
async function checkNewGames() {
  const s = store.get(), u = s.profile.chesscom;
  if (!u) return;
  const since = s.gamesSeen || Date.now() - 864e5;
  try {
    const games = await fetchNewGames(u, since);
    store.update(x => { x.gamesSeen = Date.now(); });
    if (games.length) toast({ ic: 'chart', title: `${games.length} new game${games.length > 1 ? 's' : ''} on Chess.com`, text: 'See where you left your preparation.', action: 'Open My games', href: '#games', ms: 12000 });
  } catch { /* offline or blocked: try again next visit */ }
}

let main = $('#main');
let cleanup = null;

const ROUTES = [
  [/^home$/, () => homeView],
  [/^openings$/, () => homeView],
  [/^opening-([a-z0-9-]+)$/, () => openingView],
  [/^session$/, () => sessionView],
  [/^train$/, () => trainView],
  [/^games$/, () => gamesView],
  [/^pro$/, () => proView],
  [/^preferences$/, () => preferencesView],
  [/^(account|login|signup)$/, () => homeView],
  [/^library$/, () => libraryView],
  [/^lib-([a-z0-9-]+)$/, () => libEntryView],
  [/^(privacy|terms|credits)$/, () => legalView],
];
const NAV_OF = { home: 'home', openings: 'home', opening: 'home', session: 'train', train: 'train', games: 'games', pro: 'pro', preferences: 'preferences', library: 'library', lib: 'library' };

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
  if (/^(account|login|signup)$/.test(h)) openAuth(h === 'login' ? 'login' : 'signup');
}

let topSig = '';
function chrome() {
  const st = store.get();
  const sig = [store.streak(), st.activity[store.today()] || 0, st.profile.chesscom, st.profile.avatar, st.pro, st.account?.name].join('|');
  const tb = $('#topbar');
  // Re-render the top bar only when what it shows changed, and never while the user is typing in it or has its menu open.
  if (sig !== topSig && !tb.contains(document.activeElement) && ($('#pmenu', tb)?.hidden ?? true)) { topSig = sig; renderTopbar(tb); }
  const n = dueLines().length;
  $$('[data-due]').forEach(el => { el.textContent = n; el.hidden = !n; });
  const s = store.get();
  $('#proCard').innerHTML = String(s.pro
    ? html`<a class="procard" href="#pro">${icon('crown', 18)}<div><b>Pro</b><span>All lines unlocked</span></div></a>`
    : html`<a class="procard" href="#pro">${icon('crown', 18)}<div><b>Go Pro</b><span>Every line and sideline</span></div></a>`);
  // Today and Continue: what to do next, always one click away.
  const mid = $('#sideMid');
  if (mid) {
    const todayN = s.activity[store.today()] || 0, st = store.streak(), b = startedOpenings()[0];
    const nl = b ? b.opening.lines.findIndex(l => canAccess(l) && lineStatus(b.opening.id, l) === 'new') : -1;
    mid.innerHTML = String(html`<a class="sw-today" href="#train">
        <span class="sw-ring">${ring(todayN, DAILY_GOAL)}</span>
        <span class="sw-t"><b>${todayN >= DAILY_GOAL ? 'Daily goal done' : `${todayN} of ${DAILY_GOAL} moves`}</b><small>${icon('flame', 12)} ${st} day streak${n ? ` · ${n} due` : ''}</small></span></a>
      ${b ? html`<a class="sw-cont" href="#opening-${b.opening.id}">${staticBoard(introFen(b), b.opening.side, 'thumb')}<span><small>Continue</small><b>${b.opening.name}</b><em>${nl >= 0 ? 'Next: ' + b.opening.lines[nl].name : 'Train your lines'}</em></span></a>`
        : html`<a class="sw-cont empty" href="#home"><span><small>Start here</small><b>Pick your first opening</b><em>Free lessons, every move explained</em></span>${icon('right', 16)}</a>`}`);
  }
  // Who is using the app, with the way to settings. Like the account corner on Chess.com or Lichess.
  const acct = s.account, u = acct?.name || s.profile.chesscom, av = s.profile.avatar;
  $('#meRow').innerHTML = String(html`<a class="merow" href="#preferences" data-nav="preferences" ${NAV_OF[(location.hash || '#home').slice(1).split('-')[0]] === 'preferences' ? 'aria-current' : ''}>
    ${av ? html`<img class="me-av" src="${av}" alt="" referrerpolicy="no-referrer">` : html`<span class="me-av">${u ? u.slice(0, 1).toUpperCase() : icon('pawn', 16)}</span>`}
    <span class="me-t"><b>${u || 'Guest'}</b><small>${s.pro ? 'Pro' : 'Free plan'}</small></span>
    <span class="me-gear" title="Preferences">${icon('sliders', 17)}</span></a>
    ${acct ? '' : html`<button class="btn sm full me-sign" data-signup>${icon('user', 14)} Sign up free</button>`}`);
  $('[data-signup]', $('#meRow'))?.addEventListener('click', () => openAuth('signup'));
}

function shell() {
  const nav = [['home', 'Courses', 'book'], ['library', 'Explorer', 'compass'], ['train', 'Train', 'target'], ['games', 'My games', 'chart']];
  mount($('#side'), html`
    <a class="brand" href="#home" aria-label="ChessBoost home">${brand()}</a>
    <nav class="nav" aria-label="Main">${nav.map(([k, label, ic]) => html`<a href="#${k}" data-nav="${k}">${icon(ic)}<span>${label}</span>${k === 'train' ? html`<em class="count" data-due hidden></em>` : ''}</a>`)}</nav>
    <div class="side-mid" id="sideMid"></div>
    <div class="side-foot"><div id="proCard"></div><div id="meRow"></div></div>`);
  mount($('#tabbar'), html`${nav.map(([k, label, ic]) => html`<a href="#${k}" data-nav="${k}">${icon(ic, 22)}<span>${label}</span>${k === 'train' ? html`<em class="count" data-due hidden></em>` : ''}</a>`)}`);
  const pw = $('#paywall');
  setPaywall(reason => {
    mount(pw, paywallSheet(reason)); pw.hidden = false;
    $('[data-act="trial"]', pw).focus();
  });
  addEventListener('cb:search', e => { ctx.openingsView.q = e.detail || ''; ctx.openingsView.filter = 'all'; go('#home'); });
  const u = store.get().profile;
  if (u.chesscom && !u.avatar) fetchAvatar(u.chesscom);
  bindPeriod(pw);
  pw.addEventListener('click', e => {
    if (e.target === pw || e.target.closest('[data-act="close"]')) pw.hidden = true;
    if (e.target.closest('[data-act="trial"]')) { store.update(s => { s.pro = true; }); pw.hidden = true; route(); }
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') pw.hidden = true; });
}

// "Install as an app": the browser offers it once the site qualifies; Preferences shows the button.
addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.cbInstall = e; });

async function boot() {
  installErrorLog();
  cloud.captureRedirect();
  try {
    const [catalog, names] = await Promise.all([loadCatalog('content'), loadNames().catch(() => null)]);
    ctx.catalog = catalog; ctx.names = names;
    // Database courses the user built earlier.
    for (const json of Object.values(store.get().dbCourses || {})) { try { addGenerated(json); } catch (err) { console.warn('database course skipped', json.id, err); } }
  } catch (e) {
    main.innerHTML = '<div class="page"><h1 class="h1">Could not load the openings</h1><p class="muted">Serve the folder over HTTP (npm start) instead of opening the file directly.</p></div>';
    console.error(e);
    return;
  }
  shell();
  store.subscribe(chrome);
  store.subscribe(checkBadges); checkBadges();
  setTimeout(checkNewGames, 2500);
  cloud.start();
  addEventListener('hashchange', route);
  route();
  document.body.classList.add('ready');
  // Offline support and "install as an app" (sw.js). Skipped on file:// and in embedded previews.
  if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window) navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();
