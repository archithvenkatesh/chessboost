/**
 * Entry point: loads the catalog, renders the shell and routes between views.
 * Routes use plain hashes: #home, #openings, #opening-<id>, #session, #train, #games, #coach, #pro, #preferences.
 */
import { loadCatalog, unlock, warmUp } from './core/catalog.js';
import { track, trackVisit } from './core/track.js';
import * as store from './core/store.js';
import { ctx, setPaywall, dueLines, go } from './app.js';
import { html, mount, $, $$ } from './ui/dom.js';
import { icon } from './ui/icons.js';
import { brand } from './ui/logo.js';
import { renderTopbar } from './ui/topbar.js';
import { glyph } from './ui/glyphs.js';
import { homeView } from './views/home.js';
import { openingView } from './views/opening.js';
import { sessionView } from './views/session.js';
import { trainView } from './views/train.js';
import { gamesView } from './views/games.js';
import { coachView } from './views/coach.js';
import { proView, paywallSheet, bindPeriod, getPro } from './views/pro.js';
import { preferencesView } from './views/preferences.js';
import { openAuth, openNewPassword } from './views/auth.js';
import { ACHIEVEMENTS, unlocked } from './core/achievements.js';
import { toast } from './ui/toast.js';
import { linked, fetchAvatar } from './core/sites.js';
import { libraryView, libEntryView } from './views/library.js';
import { legalView } from './views/legal.js';
import { leaderboardView } from './views/leaderboard.js';
import * as board from './core/board.js';
import { loadNames } from './core/names.js';
import { addGenerated } from './app.js';
import * as cloud from './core/cloud.js';
import { installErrorLog } from './core/errors.js';
import { BILLING } from './config.js';

// Achievements: a toast for each newly unlocked one.
function checkBadges() {
  const s = store.get(), now = unlocked(s, store.streak()), had = new Set(s.badges || []);
  const fresh = now.filter(id => !had.has(id));
  if (!fresh.length) return;
  store.update(x => { x.badges = [...had, ...fresh]; });
  if (!s.badges) return; // first run: record without a burst of toasts
  for (const id of fresh) { const a = ACHIEVEMENTS.find(x => x.id === id); toast({ ic: a.icon, title: `Achievement: ${a.name}`, text: a.desc, tone: 'gold', action: 'Share', href: '#leaderboard-achievements' }); }
}
// New-game alerts: games on Chess.com or Lichess since the last visit.
async function checkNewGames() {
  const s = store.get(), p = linked(s);
  if (!p) return;
  const since = s.gamesSeen || Date.now() - 864e5;
  try {
    const games = await p.api.fetchNewGames(p.user, since);
    store.update(x => { x.gamesSeen = Date.now(); });
    if (games.length) toast(s.coach?.site === p.site ? { ic: 'chart', title: `New games on ${p.name}`, text: 'Shall Dart read them?', action: 'Read them', href: '#coach-again', ms: 12000 }
      : { ic: 'chart', title: `New games on ${p.name}`, text: 'See how your openings went.', action: 'Open My games', href: '#games', ms: 12000 });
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
  [/^coach(?:-([a-z]+))?$/, () => coachView],
  [/^leaderboard(?:-(achievements))?$/, () => leaderboardView],
  [/^pro(?:-thanks)?$/, () => proView],
  [/^preferences$/, () => preferencesView],
  [/^(account|login|signup)$/, () => homeView],
  [/^library$/, () => libraryView],
  [/^lib-([a-z0-9-]+)$/, () => libEntryView],
  [/^(privacy|terms|credits)$/, () => legalView],
];
const NAV_OF = { home: 'home', openings: 'home', opening: 'home', session: 'train', train: 'train', games: 'games', coach: 'coach', leaderboard: 'leaderboard', pro: 'pro', preferences: 'preferences', library: 'library', lib: 'library' };

function route() {
  if (cleanup) { try { cleanup(); } catch { /* view already gone */ } cleanup = null; }
  const h = (location.hash || '#home').slice(1);
  let view = homeView, args = [], name = 'home';
  for (const [re, v] of ROUTES) { const m = re.exec(h); if (m) { view = v(); args = m.slice(1); name = h.split('-')[0]; break; } }
  $$('[data-nav]').forEach(a => a.toggleAttribute('aria-current', a.dataset.nav === (name === 'session' && ctx.session?.course && ctx.session.back !== '#train' ? 'home' : NAV_OF[name])));
  // A fresh <main> per route drops every delegated listener the previous view attached.
  const fresh = main.cloneNode(false); main.replaceWith(fresh); main = fresh;
  main.scrollTop = 0; window.scrollTo(0, 0);
  main.dataset.view = name;
  cleanup = view(main, ...args) || null;
  // Only a fade, and only on a new page. Content never slides, and redrawing a page does not replay it.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) main.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' });
  chrome();
  if (/^(account|login|signup)$/.test(h)) openAuth(h === 'login' ? 'login' : 'signup');
}

let topSig = '';
function chrome() {
  const st = store.get();
  const sig = [store.streak(), st.xp?.[store.today()] || 0, st.profile.chesscom, st.profile.lichess, st.profile.avatar, st.pro, st.account?.name].join('|');
  const tb = $('#topbar');
  // Re-render the top bar only when what it shows changed, and never while the user is typing in it or has its menu open.
  if (sig !== topSig && !tb.contains(document.activeElement) && ($('#pmenu', tb)?.hidden ?? true)) { topSig = sig; renderTopbar(tb); }
  const n = ctx.catalog ? dueLines().length : 0;
  $$('[data-due]').forEach(el => { el.textContent = n; el.hidden = !n; });
  const s = store.get(), here = NAV_OF[(location.hash || '#home').slice(1).split('-')[0]];
  put('#proCard', html`<a class="tile" href="#pro" data-nav="pro" data-tip="${s.pro ? 'Pro' : 'Go Pro'}" ${here === 'pro' ? 'aria-current' : ''}>${glyph('pro', 34)}<span class="lb">${s.pro ? 'Pro' : 'Go Pro'}</span>${s.pro || BILLING.on ? '' : html`<em class="tile-tag">Free now</em>`}</a>`);
  // The week as seven boxes: a missed day is visible, and so is the way back.
  const run = store.streak();
  put('#weekRow', html`<a class="week ${run ? 'on' : ''}" href="#train" data-tip="Day streak" aria-label="${run}-day streak">
    <span class="wk-n">${glyph('flame', 30)}<b>${run}</b></span><span class="lb">day streak</span>
    <span class="wk-d" aria-hidden="true">${store.week(s).map(d => html`<i class="${d.done ? 'done' : ''} ${d.today ? 'is-today' : ''}">${d.done ? icon('check2', 11) : ''}<small>${d.day}</small></i>`)}</span></a>`);
  // Who is using the app, with the way to settings. Like the account corner on Chess.com or Lichess.
  const acct = s.account, u = acct?.name || linked(s)?.user, av = s.profile.avatar;
  put('#meRow', html`<a class="merow" href="#preferences" title="Preferences" data-nav="preferences" ${here === 'preferences' ? 'aria-current' : ''}>
    ${av ? html`<img class="me-av" src="${av}" alt="" referrerpolicy="no-referrer">` : html`<span class="me-av">${u ? u.slice(0, 1).toUpperCase() : icon('pawn', 16)}</span>`}
    <span class="me-t"><b>${u || 'Guest'}</b><small>${s.pro ? 'Pro' : 'Free plan'}</small></span>
    <span class="me-gear">${icon('sliders', 17)}</span></a>`);
  put('#signRow', acct ? '' : html`<button class="tile join" data-signup data-tip="Sign up">${icon('user', 18)}<span class="lb">Sign up</span><em class="tile-corner">Free</em></button>`);
}
/** Fills a part of the sidebar, but only when it changed: a move in a lesson must not redraw pictures or drop the focus. */
const drawn = {};
function put(sel, content) { const t = String(content); if (drawn[sel] !== t) { drawn[sel] = t; $(sel).innerHTML = t; } }

/** The two square buttons of the sidebar: fold it to a rail (more room for the board), and dark or light. */
function bindSidebar() {
  const el = document.documentElement, rail = $('#railBtn'), theme = $('#themeBtn');
  const draw = () => {
    const slim = 'rail' in el.dataset, light = el.dataset.theme === 'light';
    rail.setAttribute('aria-expanded', String(!slim)); rail.title = slim ? 'Open the menu' : 'Fold the menu'; rail.setAttribute('aria-label', rail.title);
    theme.innerHTML = String(icon(light ? 'moon' : 'sun', 18)); theme.title = light ? 'Dark theme' : 'Light theme'; theme.setAttribute('aria-label', theme.title);
  };
  rail.onclick = () => { const slim = !('rail' in el.dataset); el.toggleAttribute('data-rail', slim); store.update(x => { x.settings.rail = slim; }); draw(); };
  theme.onclick = () => { const t = el.dataset.theme === 'light' ? store.get().settings.night || 'dark' : 'light'; el.dataset.theme = t; store.setTheme(t); if (main.dataset.view === 'preferences') route(); };
  $('#signRow').onclick = e => { if (e.target.closest('[data-signup]')) openAuth('signup'); };
  store.subscribe(draw); draw();
}

function shell() {
  const nav = [['home', 'Learn', 'learn'], ['coach', 'Coach', 'coach'], ['games', 'My games', 'games'], ['train', 'Train', 'train'], ['leaderboard', 'Leaderboard', 'leaderboard'], ['library', 'Explorer', 'explorer']];
  mount($('#side'), html`
    <div class="side-top"><a class="brand" href="#home" aria-label="ChessDart home">${brand()}</a><button class="tile mini" id="railBtn">${icon('fold', 21)}</button></div>
    <nav class="nav" aria-label="Main">${nav.map(([k, label, ic]) => html`<a class="tile" href="#${k}" data-nav="${k}" data-tip="${label}">${glyph(ic, 34)}<span class="lb">${label}</span>${k === 'train' ? html`<em class="count" data-due hidden></em>` : ''}</a>`)}</nav>
    <div class="side-foot"><div id="proCard"></div><div id="weekRow"></div><div id="signRow"></div><div class="me-line"><div id="meRow"></div><button class="tile mini" id="themeBtn"></button></div></div>`);
  bindSidebar();
  // Five fit on a phone. The Explorer is in the profile menu there, at the end of Home and in the search box.
  mount($('#tabbar'), html`${nav.filter(([k]) => k !== 'library').map(([k, label, ic]) => html`<a href="#${k}" data-nav="${k}">${glyph(ic, 27)}<span>${label}</span>${k === 'train' ? html`<em class="count" data-due hidden></em>` : ''}</a>`)}`);
  const pw = $('#paywall');
  setPaywall(reason => {
    mount(pw, paywallSheet(reason)); pw.hidden = false; track('paywall');
    $('[data-act="trial"]', pw).focus();
  });
  if (!store.get().profile.avatar) fetchAvatar();
  bindPeriod(pw);
  pw.addEventListener('click', e => {
    if (e.target === pw || e.target.closest('[data-act="close"]')) pw.hidden = true;
    if (e.target.closest('[data-act="trial"]')) getPro(e.target.closest('[data-act]'), () => { pw.hidden = true; route(); });
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') pw.hidden = true; });
}

// "Install as an app": the browser offers it once the site qualifies; Preferences shows the button.
addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.cbInstall = e; });

async function boot() {
  installErrorLog();
  cloud.captureRedirect();
  shell(); chrome(); // the menu works while the openings load
  try {
    ctx.catalog = await loadCatalog('content');
    // Database courses the user built earlier.
    for (const json of Object.values(store.get().dbCourses || {})) { try { addGenerated(json); } catch (err) { console.warn('database course skipped', json.id, err); } }
  } catch (e) {
    window.bootFailed();
    console.error(e);
    return;
  }
  // The full list of opening names is only needed by the search box, My games and the Explorer: fetch it after the page shows.
  setTimeout(() => loadNames().then(n => { ctx.names = n; }).catch(() => null), 300);
  store.subscribe(chrome);
  store.subscribe(checkBadges); checkBadges();
  board.watch();
  setTimeout(checkNewGames, 2500);
  trackVisit();
  setTimeout(() => warmUp(ctx.catalog), 1500);
  cloud.setProLines(rows => {
    const old = ctx.catalog.generated;
    ctx.catalog = unlock(ctx.catalog, rows);
    for (const b of old || []) addGenerated(b.opening);
    if (!/^#session/.test(location.hash)) route(); // never in the middle of a lesson
  });
  cloud.start().then(() => {
    if (cloud.link.recovery) openNewPassword();
    if (cloud.link.error) toast({ ic: 'x', title: 'The link did not work', text: cloud.link.error });
  });
  addEventListener('hashchange', route);
  route();
  document.body.classList.add('ready');
  // Offline support and "install as an app" (sw.js). Skipped on file:// and in embedded previews.
  if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window) navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();
