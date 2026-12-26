/**
 * Accounts and sync with Supabase, over plain fetch (no SDK, no build step). Set the project in src/config.js.
 *   Auth:  email and password through Supabase Auth (GoTrue). The password goes straight to Supabase over
 *          HTTPS; the app never stores it. The session (access and refresh token) is kept in localStorage.
 *   Sync:  one row per user in public.progress { user_id, data, updated_at } holding the app state
 *          (core/store.js), protected by row-level security. Pull and merge on sign-in and on start,
 *          push a few seconds after each change.
 * Without a configured project, enabled() is false and the app keeps working locally.
 */
import { SUPABASE, SITE_URL, BILLING } from '../config.js';
import * as store from './store.js';

const KEY = 'chessboost:auth', OWNER = 'chessboost:owner'; // OWNER: whose progress this browser holds
export const enabled = () => !!(SUPABASE.url && SUPABASE.anonKey);
let session = read(), pushTimer = null, unsub = null;
const listeners = new Set();
export const onChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
export const user = () => session?.user || null;
export const status = { last: 0, error: '' };
/** Set by a link from an email: 'recovery' (choose a new password) or an error text to show once. */
export const link = { recovery: false, error: '' };

function read() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } }
function save(s) {
  session = s;
  try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch { /* private mode */ }
  listeners.forEach(f => f(user()));
}
const fromAuth = j => ({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), user: { id: j.user?.id, email: j.user?.email, name: j.user?.user_metadata?.name || '' } });

async function api(path, { method = 'GET', body, auth = true, headers = {} } = {}) {
  const h = { apikey: SUPABASE.anonKey, 'content-type': 'application/json', ...headers };
  if (auth && session) { await fresh(); h.authorization = `Bearer ${session.access_token}`; }
  const r = await fetch(SUPABASE.url.replace(/\/$/, '') + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text(); let j = null;
  try { j = text ? JSON.parse(text) : null; } catch { /* an error page, not JSON */ }
  if (!r.ok) throw Object.assign(new Error(j?.msg || j?.error_description || j?.message || j?.error || `Request failed (${r.status})`), { status: r.status });
  return j;
}
async function fresh() {
  if (!session || session.expires_at - 60 > Date.now() / 1000) return;
  try { save(fromAuth(await api('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.refresh_token }, auth: false }))); }
  catch (e) {
    // Only a refusal ends the session. Offline or a server hiccup must not log anyone out.
    if (!(e.status >= 400 && e.status < 500 && e.status !== 429)) throw e;
    endSession(); throw new Error('Your session ended. Log in again.');
  }
}

function endSession() {
  clearTimeout(pushTimer); unsub?.(); unsub = null; save(null);
  store.update(s => { s.account = null; if (BILLING.on) s.pro = false; }, { keepTime: true });
}

/** Deletes the login and everything saved with it on the server, then clears this browser. */
export async function deleteAccount() {
  clearTimeout(pushTimer);
  await api('/rest/v1/rpc/delete_my_account', { method: 'POST', body: {} });
  endSession(); store.reset();
  try { localStorage.removeItem(OWNER); } catch { /* private mode */ }
}

/** The paid plan of this account ({ pro, plan, renews_at, cancels }) or null. The server decides, never the browser. */
export let plan = null;
export async function checkPlan() {
  if (!BILLING.on) return;
  if (!session) { plan = null; if (store.get().pro) store.update(s => { s.pro = false; }, { keepTime: true }); return; }
  const rows = await api(`/rest/v1/entitlements?select=pro,plan,renews_at,cancels&user_id=eq.${session.user.id}`);
  plan = rows?.[0] || null;
  const pro = !!plan?.pro && (!plan.renews_at || Date.parse(plan.renews_at) > Date.now() - 3 * 864e5);
  if (store.get().pro !== pro) store.update(s => { s.pro = pro; }, { keepTime: true });
  if (pro && !proLines) { proLines = await api('/rest/v1/pro_content?select=id,data'); onProLines(proLines); }
}
let proLines = null, onProLines = () => {};
/** Called with the Pro lessons once the server has handed them out. */
export const setProLines = fn => { onProLines = fn; };
/** Leaves for Stripe: action 'checkout' (with plan 'year' or 'month') or 'portal'. */
export async function billing(action, period) {
  const { url } = await api('/functions/v1/billing', { method: 'POST', body: { action, plan: period } });
  location.href = url;
}

/** @returns {Promise<'signed-in'|'confirm-email'|'exists'>} */
export async function signUp(email, password, name) {
  const j = await api(`/auth/v1/signup?redirect_to=${encodeURIComponent(SITE_URL)}`, { method: 'POST', body: { email, password, data: { name } }, auth: false });
  // For an address that already has an account, Supabase answers with a user without identities.
  if (!j.access_token) return (j.user || j).identities?.length === 0 ? 'exists' : 'confirm-email';
  save(fromAuth(j)); await afterSignIn(); return 'signed-in';
}
export async function signIn(email, password) {
  save(fromAuth(await api('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password }, auth: false })));
  await afterSignIn();
}
export async function resetPassword(email) {
  await api(`/auth/v1/recover?redirect_to=${encodeURIComponent(SITE_URL)}`, { method: 'POST', body: { email }, auth: false });
}
export async function signOut() {
  try { if (session) { await push(); await api('/auth/v1/logout?scope=local', { method: 'POST' }); } } catch { /* offline or already gone */ }
  endSession();
}
/** After a recovery link: the person is signed in and picks a new password. */
export async function setPassword(password) {
  await api('/auth/v1/user', { method: 'PUT', body: { password } });
  link.recovery = false;
}

/** Calls a database function (supabase/setup.sql). With an account it runs as that person. */
export const rpc = (name, body = {}) => api(`/rest/v1/rpc/${name}`, { method: 'POST', body });

let google_ = null;
/** Whether Google sign-in is switched on in the Supabase project. Asked once per visit; false when offline. */
export function googleOn() {
  if (!enabled()) return Promise.resolve(false);
  return google_ ||= api('/auth/v1/settings', { auth: false }).then(j => { const on = !!j?.external?.google; try { localStorage.setItem('chessboost:google', on ? '1' : '0'); } catch { /* private mode */ } return on; }, () => { google_ = null; return googleLast(); });
}
/** The last known answer, so the button is there from the start instead of pushing the form down later. */
export function googleLast() { try { return enabled() && localStorage.getItem('chessboost:google') !== '0'; } catch { return enabled(); } }
/** Leaves for Google and comes back through captureRedirect(). */
export function google() { location.href = `${SUPABASE.url.replace(/\/$/, '')}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(SITE_URL)}`; }

/** Supabase's email links return with #access_token=...; store the session and clean the address. */
export function captureRedirect() {
  const h = location.hash;
  if (!enabled() || !/(access_token|error_description)=/.test(h)) return false;
  const p = new URLSearchParams(h.slice(1));
  if (!p.get('access_token')) {
    link.error = p.get('error_code') === 'otp_expired' ? 'That link has expired or was already used.' : p.get('error') === 'access_denied' ? 'Signing in was cancelled.' : p.get('error_description');
    history.replaceState(null, '', location.pathname + '#home'); return true;
  }
  link.recovery = p.get('type') === 'recovery';
  save({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_at: Math.floor(Date.now() / 1000) + +(p.get('expires_in') || 3600), user: null });
  history.replaceState(null, '', location.pathname + '#home');
  return true;
}

async function afterSignIn() {
  if (!session.user?.id) { const u = await api('/auth/v1/user'); session.user = { id: u.id, email: u.email, name: u.user_metadata?.name || u.user_metadata?.full_name || '' }; save(session); }
  // Progress of another account on this browser must not end up in this one. A guest's progress comes along.
  let owner = null;
  try { owner = localStorage.getItem(OWNER); } catch { /* private mode */ }
  if (owner && owner !== session.user.id) store.reset();
  try { localStorage.setItem(OWNER, session.user.id); } catch { /* private mode */ }
  store.update(s => { s.account = { name: session.user.name || s.account?.name || session.user.email.split('@')[0], email: session.user.email, since: s.account?.since || Date.now(), cloud: true }; }, { keepTime: true });
  await pull();
  watch();
  await checkPlan();
}

/** Downloads the saved state and merges it with this browser's. */
export async function pull() {
  const rows = await api(`/rest/v1/progress?select=data,updated_at&user_id=eq.${session.user.id}`);
  const remote = rows?.[0]?.data;
  if (remote) store.replace(merge(store.get(), remote));
  await push();
}
export async function push() {
  if (!session?.user?.id) return;
  const data = { ...store.get() };
  delete data.pro; // Pro comes from payments on the server, never from the browser
  await api('/rest/v1/progress', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: { user_id: session.user.id, data, updated_at: new Date().toISOString() } });
  status.last = Date.now(); status.error = '';
}
function watch() {
  unsub?.();
  unsub = store.subscribe(() => { clearTimeout(pushTimer); pushTimer = setTimeout(() => push().catch(e => { status.error = e.message; }), 3000); });
}

/**
 * Combines two copies of the state without losing work: every review card keeps the most recently reviewed copy,
 * activity keeps the larger count per day, lists are joined, and settings come from the newer copy.
 */
export function merge(local, remote) {
  const newer = (remote.updatedAt || 0) > (local.updatedAt || 0) ? remote : local;
  const out = { ...local, ...remote, settings: { ...newer.settings }, profile: { ...local.profile, ...remote.profile, ...newer.profile } };
  out.srs = { ...local.srs };
  for (const [k, c] of Object.entries(remote.srs || {})) { const l = out.srs[k]; if (!l || (c.last || 0) > (l.last || 0)) out.srs[k] = c; }
  out.activity = { ...local.activity };
  for (const [d, n] of Object.entries(remote.activity || {})) out.activity[d] = Math.max(out.activity[d] || 0, n);
  out.xp = { ...(local.xp || {}) };
  for (const [d, n] of Object.entries(remote.xp || {})) out.xp[d] = Math.max(out.xp[d] || 0, n);
  const join = k => [...new Set([...(newer[k] || []), ...(local[k] || []), ...(remote[k] || [])])];
  out.starred = join('starred'); out.badges = join('badges'); out.recent = [...new Set([...(newer.recent || []), ...(local.recent || []), ...(remote.recent || [])])].slice(0, 8);
  out.dbCourses = { ...(remote.dbCourses || {}), ...(local.dbCourses || {}) };
  out.practised = { ...(remote.practised || {}) };
  for (const [k, at] of Object.entries(local.practised || {})) out.practised[k] = Math.max(out.practised[k] || 0, at);
  out.lastLine = { ...(remote.lastLine || {}), ...(local.lastLine || {}) };
  // The newer report wins. Of today's work, the larger count per task.
  out.coach = (local.coach?.at || 0) >= (remote.coach?.at || 0) ? local.coach || null : remote.coach;
  const [a, b] = [local.done, remote.done];
  out.done = !a || !b || a.day !== b.day ? ((a?.day || '') >= (b?.day || '') ? a || null : b) : { ...a, ...b, ...Object.fromEntries(['fix', 'learn', 'review', 'win'].filter(k => a[k] || b[k]).map(k => [k, Math.max(a[k] || 0, b[k] || 0)])) };
  out.board = newer.board || null;
  out.pro = local.pro; out.account = local.account || remote.account;
  out.updatedAt = Math.max(local.updatedAt || 0, remote.updatedAt || 0);
  return out;
}

/** On start: refresh the session and sync. */
export async function start() {
  if (!enabled()) return;
  if (!session) { await checkPlan(); if (store.get().account) store.update(s => { s.account = null; }, { keepTime: true }); return; } // a preview account from before sign-in was live
  try { if (!session.user?.id) await afterSignIn(); else { await fresh(); await pull(); watch(); await checkPlan(); } }
  catch (e) { status.error = e.message; }
}
