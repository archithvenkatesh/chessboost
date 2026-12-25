/**
 * Preferences: board and pieces (with a live board to try them on), move hints, opponent speed and
 * computer level, theme, the Chess.com account, and progress export and reset.
 */
import * as store from '../core/store.js';
import * as cloud from '../core/cloud.js';
import { errorReport } from '../core/errors.js';
import { engineName } from '../ui/evalbar.js';
import { html, mount, on, $ } from '../ui/dom.js';
import { toast } from '../ui/toast.js';
import { icon } from '../ui/icons.js';
import { staticBoard, createBoard } from '../ui/board.js';
import { PIECE_SETS } from '../ui/pieces.js';
import { START, Chess } from '../core/engine.js';
import { LEVELS } from '../core/search.js';
import { fetchAvatar } from '../ui/topbar.js';
import { openAuth } from './auth.js';
import { openBuilder, LEVELS as PLAYER_LEVELS } from './onboard.js';

const BOARDS = [['blue', 'Blue'], ['green', 'Jade'], ['walnut', 'Walnut'], ['steel', 'Steel'], ['slate', 'Slate']];
const SPEEDS = [['fast', 'Fast'], ['normal', 'Normal'], ['slow', 'Slow']];
const SAMPLE = 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';

export function preferencesView(root) {
  const st = store.get(), s = st.settings, p = st.profile;
  const sw = (k, label, on1, sub) => html`<label class="toggle"><span><b>${label}</b>${sub ? html`<small>${sub}</small>` : ''}</span><input type="checkbox" class="switch" data-set="${k}" role="switch" ${on1 ? 'checked' : ''}></label>`;
  mount(root, html`<div class="page prefs2">
    <header class="phead"><div><h1 class="h1">Preferences</h1><p class="lede">How the board looks and plays. Saved in this browser.</p></div></header>
    <div class="pf-grid">
      <div class="pf-main">
        <section class="card prefs">
          <h2 class="h3">Board</h2>
          <div class="swatches">${BOARDS.map(([k, l]) => html`<button class="swatch" data-board-set="${k}" aria-pressed="${s.board === k}">${staticBoard(START, 'w', 'thumb sw', [], { board: k })}<span>${l}</span></button>`)}</div>
          <h2 class="h3">Pieces</h2>
          <div class="pcsets">${Object.entries(PIECE_SETS).map(([k, l]) => html`<button class="pcset" data-pieces="${k}" aria-pressed="${(s.pieces || 'cburnett') === k}">${staticBoard(SAMPLE, 'w', 'thumb', [], { pieces: k })}<span><b>${l}</b><small>${({ cburnett: 'The standard set on Wikipedia and Lichess', celtic: 'Soft shading, like most big chess sites', papercut: 'Flat, modern and very clear', fantasy: 'Detailed, classic carving' })[k]}</small></span></button>`)}</div>
          <div class="toggles">
            ${sw('dests', 'Show legal moves', s.dests !== false, 'Dots on the squares the selected piece can reach')}
            ${sw('lastmove', 'Highlight the last move', s.lastmove !== false, 'Both squares of the last move are tinted')}
            ${sw('coords', 'Show coordinates', s.coords, 'Files and ranks along the edge of the board')}
            ${sw('evalbar', 'Engine bar', s.evalbar !== false, 'The evaluation bar beside the board, with a score after wrong moves')}
            ${sw('sounds', 'Sounds', s.sounds !== false, 'A soft click for moves, a chime for correct moves')}
          </div>
        </section>
        <section class="card prefs">
          <h2 class="h3">Playing</h2>
          <div class="pf-row"><span><b>Opponent speed</b><small>How fast the course plays the other side's moves</small></span>
            <div class="seg" role="group" aria-label="Opponent speed">${SPEEDS.map(([k, l]) => html`<button data-speed="${k}" aria-pressed="${s.speed === k}">${l}</button>`)}</div></div>
          <div class="pf-row"><span><b>Computer level</b><small>Used by "Play on vs computer" at the end of a line</small></span>
            <div class="seg" role="group" aria-label="Computer level">${LEVELS.map(l => html`<button data-bot="${l.id}" aria-pressed="${(st.bot || 2) === l.id}" title="${l.rating}">${l.name}</button>`)}</div></div>
          <div class="pf-row"><span><b>Your level</b><small>Used to recommend openings</small></span>
            <div class="seg" role="group" aria-label="Your level">${PLAYER_LEVELS.map(l => html`<button data-plevel="${l.id}" aria-pressed="${p.level === l.id}">${l.name}</button>`)}</div></div>
          <div class="pf-row"><span><b>Repertoire builder</b><small>Pick your openings for White, against 1.e4 and against 1.d4</small></span><button class="btn sm" data-act="builder">${icon('layers', 14)} Open</button></div>
          <div class="pf-row"><span><b>Theme</b><small>Dark is easier on the eyes for long sessions</small></span>
            <div class="seg" role="group" aria-label="Theme">${[['dark', 'Dark'], ['light', 'Light'], ['green', 'Classic green']].map(([k, l]) => html`<button data-theme-set="${k}" aria-pressed="${(s.theme || 'dark') === k}">${l}</button>`)}</div></div>
        </section>
        <section class="card prefs">
          <h2 class="h3">Account</h2>
          <div class="acct wide">
            <span class="acct-av">${icon('user', 18)}</span>
            <div class="acct-t"><b>${st.account ? st.account.name : 'Guest'}</b><small>${st.account ? html`${st.account.email}${cloud.enabled() && cloud.user() ? html` · <span class="ok-t">${icon('check', 11)} Synced${cloud.status.last ? ` ${new Date(cloud.status.last).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}</span>` : cloud.enabled() ? '' : ' · saved in this browser'}` : cloud.enabled() ? 'Create a free account to keep your progress on every device' : 'Create a free account to keep your progress'}</small>${cloud.status.error ? html`<small class="err-t">${cloud.status.error}</small>` : ''}</div>
            ${st.account ? html`<button class="btn sm" data-act="logout">Log out</button>${cloud.user() ? html`<button class="btn sm ghost danger" data-act="delacct">Delete account</button>` : ''}` : html`<button class="btn sm primary" data-act="signup">Sign up</button><button class="btn sm" data-act="login">Log in</button>`}
          </div>
          <div class="acct">
            ${p.avatar ? html`<img class="acct-av" src="${p.avatar}" alt="" referrerpolicy="no-referrer">` : html`<span class="acct-av">${p.chesscom ? p.chesscom.slice(0, 1).toUpperCase() : icon('pawn', 20)}</span>`}
            <div class="acct-t"><b>${p.chesscom || 'Not connected'}</b><small>${p.chesscom ? 'Chess.com username, used for My games' : 'Add your Chess.com username to see your own games'}</small></div>
            ${p.chesscom ? html`<a class="btn sm" href="#games">My games</a><button class="btn sm" data-act="disconnect">Disconnect</button>` : html`<a class="btn sm primary" href="#games">Connect</a>`}
          </div>
          <div class="acct">
            <span class="acct-av pro">${icon('crown', 18)}</span>
            <div class="acct-t"><b>${st.pro ? 'Pro' : 'Free plan'}</b><small>${st.pro ? 'Every line, sideline and trap is open' : 'The main lines of every opening are free'}</small></div>
            <a class="btn sm ${st.pro ? '' : 'pro'}" href="#pro">${st.pro ? 'Manage' : 'See Pro'}</a>
          </div>
        </section>
        <section class="card prefs">
          <h2 class="h3">Progress</h2>
          <p class="muted small">Copy your progress to move it to another browser, or paste a copy to restore it.</p>
          <textarea id="pjson" spellcheck="false" aria-label="Progress data"></textarea>
          <div class="row"><button class="btn sm" data-act="copy">Copy progress</button><button class="btn sm" data-act="restore">Restore from text</button><button class="btn sm danger" data-act="reset">Reset all progress</button><button class="btn sm ghost" data-act="errors">${icon('alert', 14)} Report a problem</button></div>
          <p class="small" id="pmsg" aria-live="polite"></p>
        </section>
        <section class="card prefs">
          <h2 class="h3">About</h2>
          <div class="about-links"><a href="openings/">${icon('book', 15)} Read the openings</a><a href="#credits">${icon('heart', 15)} Credits and licences</a><a href="#privacy">${icon('shield', 15)} Privacy</a><a href="#terms">${icon('file', 15)} Terms</a><a href="https://github.com/archithvenkatesh/chessboost" target="_blank" rel="noopener">${icon('link', 15)} Source code</a></div>
          <p class="muted small">Engine: <span id="engname">checking…</span>. Opening names and statistics: Lichess (CC0).</p>
          ${window.cbInstall ? html`<button class="btn sm primary" data-act="install">${icon('download', 14)} Install ChessDart as an app</button>` : ''}
        </section>
      </div>
      <aside class="pf-preview">
        <div class="card">
          <div class="row between"><b>Try it</b><button class="btn sm" data-act="pvreset">${icon('refresh', 14)} Reset</button></div>
          <p class="muted small">Click or drag a white piece. Click it again to put it down.</p>
          <div class="boardwrap"><div id="pvb"></div></div>
        </div>
      </aside>
    </div>
  </div>`);

  // Live preview: a free board where any legal move can be played, both colours in turn.
  const bd = createBoard($('#pvb', root), { orient: 'w', fen: SAMPLE, onMove: (f, t) => {
    const c = new Chess(bd.fen), m = c.moves().find(x => x.from === f && x.to === t && (!x.promo || x.promo.toLowerCase() === 'q'));
    if (!m) return;
    const san = c.san(m); c.move(san);
    const sq = n => 'abcdefgh'[n & 7] + ((n >> 3) + 1);
    bd.set(c.fen(), sq(f) + sq(t)); bd.interactive(c.turn);
  } });
  bd.set(SAMPLE, 'f1c4'); bd.interactive('w');

  const msg = t => { $('#pmsg', root).textContent = t; };
  const redraw = () => preferencesView(root);
  let confirmReset = false;
  on(root, 'click', '[data-board-set]', (e, el) => { store.update(x => { x.settings.board = el.dataset.boardSet; }); redraw(); });
  on(root, 'click', '[data-pieces]', (e, el) => { store.update(x => { x.settings.pieces = el.dataset.pieces; }); redraw(); });
  on(root, 'click', '[data-theme-set]', (e, el) => { const t = el.dataset.themeSet; store.update(x => { x.settings.theme = t; if (t === 'green' ? x.settings.board === 'blue' : x.settings.board === 'green') x.settings.board = t === 'green' ? 'green' : 'blue'; }); document.documentElement.dataset.theme = el.dataset.themeSet; redraw(); });
  on(root, 'click', '[data-speed]', (e, el) => { store.update(x => { x.settings.speed = el.dataset.speed; }); redraw(); });
  on(root, 'click', '[data-plevel]', (e, el) => { store.update(x => { x.profile.level = el.dataset.plevel; }); redraw(); });
  on(root, 'click', '[data-bot]', (e, el) => { store.update(x => { x.bot = +el.dataset.bot; }); redraw(); });
  root.querySelectorAll('[data-set]').forEach(inp => inp.addEventListener('change', e => { store.update(x => { x.settings[inp.dataset.set] = e.target.checked; }); redraw(); }));
  on(root, 'click', '[data-act]', async (e, el) => {
    const a = el.dataset.act, box = $('#pjson', root);
    if (a === 'signup' || a === 'login') { openAuth(a); const u0 = store.subscribe(() => { u0(); redraw(); }); }
    if (a === 'logout') { if (cloud.enabled()) await cloud.signOut(); else store.update(x => { x.account = null; }); redraw(); }
    if (a === 'delacct') {
      if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Delete for good?'; return; }
      el.disabled = true;
      try { await cloud.deleteAccount(); redraw(); toast({ ic: 'check', title: 'Account deleted', text: 'Your login and saved progress are gone.' }); }
      catch (x) { el.disabled = false; toast({ ic: 'x', title: 'Your account was not deleted', text: x.status === 404 ? 'This does not work yet. Write to us and we will delete it.' : x.message }); }
    }
    if (a === 'errors') { box.value = errorReport(); msg('Diagnostics copied below. Send them to us with what you were doing.'); try { await navigator.clipboard.writeText(box.value); } catch { box.select(); } }
    if (a === 'builder') openBuilder(0);
    if (a === 'install' && window.cbInstall) { window.cbInstall.prompt(); window.cbInstall = null; el.remove(); }
    if (a === 'pvreset') { bd.set(SAMPLE, 'f1c4'); bd.interactive('w'); }
    if (a === 'disconnect') { store.update(x => { x.profile.chesscom = ''; x.profile.avatar = ''; }); redraw(); }
    if (a === 'copy') { box.value = JSON.stringify(store.get()); try { await navigator.clipboard.writeText(box.value); msg('Copied.'); } catch { box.select(); msg('Select the text above and copy it.'); } }
    if (a === 'restore') { try { const v = JSON.parse(box.value); if (!v || typeof v.srs !== 'object') throw 0; store.replace(v); msg('Progress restored.'); } catch { msg('That text is not valid progress data.'); } }
    if (a === 'reset') { if (!confirmReset) { confirmReset = true; el.textContent = 'Click again to erase everything'; return; } store.reset(); msg('All progress was reset.'); redraw(); }
  });
  if (p.chesscom && !p.avatar) fetchAvatar(p.chesscom);
  engineName().then(n => { const el = $('#engname', root); if (el) el.textContent = n; });
}
