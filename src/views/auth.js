/**
 * Sign up and log in. A sheet that opens after the first lines (see maybeAskToSignUp) and from the
 * sidebar, Preferences and #account. With a Supabase project in src/config.js it creates real accounts and
 * syncs progress (core/cloud.js). Without one it is a preview: the name and email stay in this browser,
 * the password is never stored, and the sheet says so.
 */
import * as store from '../core/store.js';
import * as cloud from '../core/cloud.js';
import { track } from '../core/track.js';
import { html, mount, $ } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/toast.js';
import { staticBoard, arrowFor } from '../ui/board.js';

const ART = 'r1bqkb1r/pppp1ppp/2n2n2/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 5 4';

export function authSheet(mode = 'signup', reason = '') {
  const up = mode === 'signup';
  return html`<div class="sheet auth" role="dialog" aria-modal="true" aria-labelledby="autht">
    <button class="iconbtn close" data-act="close" aria-label="Close">${icon('x', 18)}</button>
    <div class="auth-art">${staticBoard(ART, 'w', 'thumb', [arrowFor('g5f7', 'g'), arrowFor('d7d5', 'b')])}
      <ul><li>${icon('check', 15)} Keep your streak and review schedule</li><li>${icon('check', 15)} Pick up on any device</li><li>${icon('check', 15)} A place in the weekly league</li></ul></div>
    <form class="auth-f" id="authf" novalidate>
      <div class="seg" role="group" aria-label="Create an account or log in"><button type="button" data-auth="signup" aria-pressed="${up}">Create account</button><button type="button" data-auth="login" aria-pressed="${!up}">Log in</button></div>
      <h2 class="h2" id="autht">${up ? 'Save your progress' : 'Welcome back'}</h2>
      <p class="muted small">${reason || (up ? 'Free, and it takes ten seconds. Your lines and streak come with you.' : 'Log in to carry on where you left off.')}</p>
      <div class="gbox" id="gbox" ${cloud.googleLast() ? '' : 'hidden'}><button type="button" class="btn full gbtn" data-act="google">${googleMark()} Continue with Google</button>
      <div class="or"><span>or</span></div></div>
      <label class="fld"><span>Email</span><input name="email" type="email" autocomplete="email" placeholder="you@example.com" required></label>
      <label class="fld"><span>Password</span><input name="password" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" placeholder="${up ? 'At least 8 characters' : 'Your password'}" required minlength="8"></label>
      ${up ? html`<label class="fld"><span>Name</span><input name="name" autocomplete="name" placeholder="Your name"></label>` : ''}
      <p class="auth-err small" id="autherr" aria-live="polite"></p>
      <button class="btn primary lg full" type="submit">${up ? 'Create free account' : 'Log in'}</button>
      ${!up && cloud.enabled() ? html`<button type="button" class="linkbtn" data-act="forgot">Forgot your password?</button>` : ''}
      <button type="button" class="linkbtn auth-later" data-act="close">${up ? 'Maybe later' : 'Cancel'}</button>
      <p class="muted small auth-note">${icon('lock', 12)} <span>${cloud.enabled() ? html`Your password goes straight to our sign-in service and is never stored by the app. By continuing you agree to the <a href="#terms" data-act="close">terms</a> and <a href="#privacy" data-act="close">privacy policy</a>.` : 'Preview: accounts are not live yet. Your name and email stay in this browser, and the password is not stored or sent anywhere.'}</span></p>
    </form>
  </div>`;
}
// Google's own "G", as its sign-in button guidelines ask.
const googleMark = () => html`<svg class="gmark" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`;

/** The line above the button: red for a problem, green for good news. */
function say(pw, text, ok = false) { const p = $('#autherr', pw); if (p) { p.textContent = text; p.classList.toggle('ok', ok); } }

/** Opens the sheet in the shared modal container. */
export function openAuth(mode = 'signup', reason = '') {
  const pw = $('#paywall');
  mount(pw, authSheet(mode, reason)); pw.hidden = false;
  cloud.googleOn().then(ok => { const g = $('#gbox', pw); if (g) g.hidden = !ok; });
  pw.onclick = e => {
    const a = e.target.closest('[data-act],[data-auth]');
    if (e.target === pw || a?.dataset.act === 'close') { pw.hidden = true; pw.onclick = null; return; }
    if (a?.dataset.auth) return openAuth(a.dataset.auth, reason);
    if (a?.dataset.act === 'google') return cloud.google();
    if (a?.dataset.act === 'forgot') {
      const email = String($('[name=email]', pw).value || '').trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return say(pw, 'Enter your email above first.');
      a.disabled = true;
      cloud.resetPassword(email).then(() => say(pw, 'Email sent. Open the link in it to set a new password.', true), x => say(pw, plain(x))).finally(() => { a.disabled = false; });
    }
  };
  $('#authf', pw).addEventListener('submit', async e => {
    e.preventDefault();
    const f = new FormData(e.target), email = String(f.get('email') || '').trim(), pass = String(f.get('password') || '');
    const err = t => say(pw, t);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return err('Enter a valid email address.');
    if (pass.length < 8) return err('The password needs at least 8 characters.');
    const name = String(f.get('name') || '').trim() || store.get().account?.name || email.split('@')[0];
    if (cloud.enabled()) {
      const btn = $('[type=submit]', pw); btn.disabled = true;
      try {
        const r = mode === 'signup' ? await cloud.signUp(email, pass, name) : await cloud.signIn(email, pass);
        if (mode === 'signup' && r !== 'exists') track('sign_up');
        if (r === 'confirm-email') return confirmSent(pw, email);
        if (r === 'exists') { btn.disabled = false; return err('There is already an account with this email. Log in instead.'); }
      } catch (x) { btn.disabled = false; return err(plain(x)); }
    } else store.update(s => { s.account = { name, email, since: s.account?.since || Date.now() }; });
    pw.hidden = true; pw.onclick = null;
  });
  // On touch screens the keyboard would push everything up before anyone has read the sheet.
  if (matchMedia('(hover: hover)').matches) $('[name=email]', pw).focus({ preventScroll: true });
}

/** Supabase's messages in our own words. */
function plain(x) {
  const m = x.message || '';
  if (/invalid login/i.test(m)) return 'That email and password do not match.';
  if (/not confirmed/i.test(m)) return 'Open the link in the email we sent you first, then log in.';
  if (/already registered/i.test(m)) return 'There is already an account with this email. Log in instead.';
  if (/rate limit/i.test(m) || x.status === 429) return 'Too many emails were sent just now. Try again later.';
  if (/not authorized/i.test(m)) return 'We could not send an email to this address yet.';
  if (x instanceof TypeError) return 'No connection. Check your internet and try again.';
  return m;
}
function confirmSent(pw, email) {
  mount($('#authf', pw), html`<h2 class="h2">Check your email</h2><p class="muted">Open the link we sent to <b>${email}</b>. It brings you back here, signed in.</p><button type="button" class="btn primary lg full" data-act="close">Done</button>`);
}

/** Opened by the link in a "forgot password" email. */
export function openNewPassword() {
  const pw = $('#paywall');
  mount(pw, html`<div class="sheet auth" role="dialog" aria-modal="true" aria-labelledby="autht"><form class="auth-f" id="authf" novalidate>
    <h2 class="h2" id="autht">Choose a new password</h2>
    <label class="fld"><span>New password</span><input name="password" type="password" autocomplete="new-password" placeholder="At least 8 characters"></label>
    <p class="auth-err small" id="autherr" aria-live="polite"></p>
    <button class="btn primary lg full" type="submit">Save password</button></form></div>`);
  pw.hidden = false; pw.onclick = null;
  $('#authf', pw).addEventListener('submit', async e => {
    e.preventDefault();
    const v = $('[name=password]', pw).value, err = t => say(pw, t);
    if (v.length < 8) return err('The password needs at least 8 characters.');
    try { await cloud.setPassword(v); pw.hidden = true; toast({ ic: 'check', title: 'Password saved' }); } catch (x) { err(plain(x)); }
  });
}

/** After a couple of finished lines, once per few lines, ask a guest to save their progress. */
export function maybeAskToSignUp() {
  const s = store.get();
  if (s.account) return;
  const lines = Object.keys(s.srs).length;
  if (lines < 2 || s.nudge >= 3 || lines < 2 + s.nudge * 3) return;
  store.update(x => { x.nudge = (x.nudge || 0) + 1; });
  setTimeout(() => openAuth('signup', `You have learned your first lines. Create a free account so they are not lost.`), 900);
}
