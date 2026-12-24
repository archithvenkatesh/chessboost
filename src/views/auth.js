/**
 * Sign up and log in. A sheet that opens after the first lines (see maybeAskToSignUp) and from the
 * sidebar, Preferences and #account. With a Supabase project in src/config.js it creates real accounts and
 * syncs progress (core/cloud.js). Without one it is a preview: the name and email stay in this browser,
 * the password is never stored, and the sheet says so.
 */
import * as store from '../core/store.js';
import * as cloud from '../core/cloud.js';
import { SUPABASE } from '../config.js';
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
      <ul><li>${icon('check', 15)} Keep your streak and review schedule</li><li>${icon('check', 15)} Pick up on any device</li><li>${icon('check', 15)} Your Chess.com games, saved</li></ul></div>
    <form class="auth-f" id="authf" novalidate>
      <div class="seg" role="tablist"><button type="button" data-auth="signup" aria-pressed="${up}">Create account</button><button type="button" data-auth="login" aria-pressed="${!up}">Log in</button></div>
      <h2 class="h2" id="autht">${up ? 'Save your progress' : 'Welcome back'}</h2>
      <p class="muted small">${reason || (up ? 'Free, and it takes ten seconds. Your lines and streak come with you.' : 'Log in to carry on where you left off.')}</p>
      ${!cloud.enabled() || SUPABASE.google ? html`<button type="button" class="btn full gbtn" data-act="google">${googleMark()} Continue with Google</button>
      <div class="or"><span>or</span></div>` : ''}
      ${up ? html`<label class="fld"><span>Name</span><input name="name" autocomplete="name" placeholder="Your name"></label>` : ''}
      <label class="fld"><span>Email</span><input name="email" type="email" autocomplete="email" placeholder="you@example.com" required></label>
      <label class="fld"><span>Password</span><input name="password" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" placeholder="${up ? 'At least 8 characters' : 'Your password'}" required minlength="8"></label>
      <p class="auth-err small" id="autherr" aria-live="polite"></p>
      <button class="btn primary lg full" type="submit">${up ? 'Create free account' : 'Log in'}</button>
      ${!up && cloud.enabled() ? html`<button type="button" class="linkbtn" data-act="forgot">Forgot your password?</button>` : ''}
      <button type="button" class="linkbtn auth-later" data-act="close">${up ? 'Maybe later' : 'Cancel'}</button>
      <p class="muted small auth-note">${icon('lock', 12)} <span>${cloud.enabled() ? html`Your password goes straight to our sign-in service and is never stored by the app. By continuing you agree to the <a href="#terms" data-act="close">terms</a> and <a href="#privacy" data-act="close">privacy policy</a>.` : 'Preview: accounts are not live yet. Your name and email stay in this browser, and the password is not stored or sent anywhere.'}</span></p>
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
    if (a?.dataset.act === 'google') { if (cloud.enabled()) return cloud.google(); $('#autherr', pw).textContent = 'Google sign-in arrives with accounts. For now, use email.'; }
    if (a?.dataset.act === 'forgot') {
      const email = String($('[name=email]', pw).value || '').trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { $('#autherr', pw).textContent = 'Enter your email above first.'; return; }
      cloud.resetPassword(email).then(() => { $('#autherr', pw).textContent = 'Check your email for a link to set a new password.'; }, x => { $('#autherr', pw).textContent = plain(x); });
    }
  };
  $('#authf', pw).addEventListener('submit', async e => {
    e.preventDefault();
    const f = new FormData(e.target), email = String(f.get('email') || '').trim(), pass = String(f.get('password') || '');
    const err = t => { $('#autherr', pw).textContent = t; };
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return err('Enter a valid email address.');
    if (pass.length < 8) return err('The password needs at least 8 characters.');
    const name = String(f.get('name') || '').trim() || store.get().account?.name || email.split('@')[0];
    if (cloud.enabled()) {
      const btn = $('[type=submit]', pw); btn.disabled = true;
      try {
        const r = mode === 'signup' ? await cloud.signUp(email, pass, name) : await cloud.signIn(email, pass);
        if (r === 'confirm-email') return confirmSent(pw, email);
        if (r === 'exists') { btn.disabled = false; return err('There is already an account with this email. Log in instead.'); }
      } catch (x) { btn.disabled = false; return err(plain(x)); }
    } else store.update(s => { s.account = { name, email, since: s.account?.since || Date.now() }; });
    pw.hidden = true; pw.onclick = null;
  });
  setTimeout(() => $(mode === 'signup' ? '[name=name]' : '[name=email]', pw)?.focus(), 50);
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
    const v = $('[name=password]', pw).value, err = t => { $('#autherr', pw).textContent = t; };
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
