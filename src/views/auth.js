/**
 * Sign up and log in. A sheet that opens after the first lines (see maybeAskToSignUp) and from the
 * sidebar, Preferences and #account. There is no server yet (docs/ROADMAP.md: Accounts and sync):
 * the name and email are kept in this browser, the password is never stored, and the sheet says so.
 */
import * as store from '../core/store.js';
import { html, mount, $ } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { staticBoard, arrowFor } from '../ui/board.js';

const ART = 'r1bqkb1r/pppp1ppp/2n2n2/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 5 4';

export function authSheet(mode = 'signup', reason = '') {
  const up = mode === 'signup';
  return html`<div class="sheet auth" role="dialog" aria-modal="true" aria-labelledby="autht">
    <button class="iconbtn close" data-act="close" aria-label="Close">${icon('x', 18)}</button>
    <div class="auth-art">${staticBoard(ART, 'w', 'thumb', [arrowFor('g5f7', 'g'), arrowFor('d7d5', 'b')])}
      <ul><li>${icon('check', 15)} Keep your streak and review schedule</li><li>${icon('check', 15)} Pick up on any device</li><li>${icon('check', 15)} Your Chess.com games, saved</li></ul></div>
    <form class="auth-f" id="authf" novalidate>
      <div class="seg" role="tablist"><button type="button" data-auth="signup" aria-pressed="${up}">Create account</button><button type="button" data-auth="login" aria-pressed="${!up}">Log in</button></div>
      <h2 class="h2" id="autht">${up ? 'Save your progress' : 'Welcome back'}</h2>
      <p class="muted small">${reason || (up ? 'Free, and it takes ten seconds. Your lines and streak come with you.' : 'Log in to carry on where you left off.')}</p>
      <button type="button" class="btn full gbtn" data-act="google">${googleMark()} Continue with Google</button>
      <div class="or"><span>or</span></div>
      ${up ? html`<label class="fld"><span>Name</span><input name="name" autocomplete="name" placeholder="Your name"></label>` : ''}
      <label class="fld"><span>Email</span><input name="email" type="email" autocomplete="email" placeholder="you@example.com" required></label>
      <label class="fld"><span>Password</span><input name="password" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" placeholder="${up ? 'At least 8 characters' : 'Your password'}" required minlength="8"></label>
      <p class="auth-err small" id="autherr" aria-live="polite"></p>
      <button class="btn primary lg full" type="submit">${up ? 'Create free account' : 'Log in'}</button>
      <button type="button" class="linkbtn auth-later" data-act="close">${up ? 'Maybe later' : 'Cancel'}</button>
      <p class="muted small auth-note">${icon('lock', 12)} Preview: accounts are not live yet. Your name and email stay in this browser, and the password is not stored or sent anywhere.</p>
    </form>
  </div>`;
}
const googleMark = () => html`<svg class="gmark" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 12h9" stroke="currentColor" stroke-width="2.4"/></svg>`;

/** Opens the sheet in the shared modal container. */
export function openAuth(mode = 'signup', reason = '') {
  const pw = $('#paywall');
  mount(pw, authSheet(mode, reason)); pw.hidden = false;
  pw.onclick = e => {
    const a = e.target.closest('[data-act],[data-auth]');
    if (e.target === pw || a?.dataset.act === 'close') { pw.hidden = true; pw.onclick = null; return; }
    if (a?.dataset.auth) return openAuth(a.dataset.auth, reason);
    if (a?.dataset.act === 'google') $('#autherr', pw).textContent = 'Google sign-in arrives with accounts. For now, use email.';
  };
  $('#authf', pw).addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target), email = String(f.get('email') || '').trim(), pass = String(f.get('password') || '');
    const err = t => { $('#autherr', pw).textContent = t; };
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return err('Enter a valid email address.');
    if (pass.length < 8) return err('The password needs at least 8 characters.');
    const name = String(f.get('name') || '').trim() || store.get().account?.name || email.split('@')[0];
    store.update(s => { s.account = { name, email, since: s.account?.since || Date.now() }; });
    pw.hidden = true; pw.onclick = null;
  });
  setTimeout(() => $(mode === 'signup' ? '[name=name]' : '[name=email]', pw)?.focus(), 50);
}

/** After a couple of finished lines, once per few lines, ask a guest to save their progress. */
export function maybeAskToSignUp() {
  const s = store.get();
  if (s.account) return;
  const lines = Object.keys(s.srs).length;
  if (lines < 2 || s.nudge >= 3 || lines < 2 + s.nudge * 3) return;
  store.update(x => { x.nudge = (x.nudge || 0) + 1; });
  setTimeout(() => openAuth('signup', `You have learned ${lines} lines. Create a free account so they are not lost.`), 900);
}
