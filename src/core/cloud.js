/**
 * Accounts and sync with Supabase, over plain fetch (no SDK, no build step). Set the project in src/config.js.
 *   Auth:  email and password through Supabase Auth (GoTrue). The password goes straight to Supabase over
 *          HTTPS; the app never stores it. The session (access and refresh token) is kept in localStorage.
 *   Sync:  one row per user in public.progress { user_id, data, updated_at } holding the app state
 *          (core/store.js), protected by row-level security. Pull and merge on sign-in and on start,
 *          push a few seconds after each change.
 * Without a configured project, enabled() is false and the app keeps working locally.
 */
import { SUPABASE, SITE_URL } from '../config.js';
import * as store from './store.js';

const KEY = 'chessboost:auth';
export const enabled = () => !!(SUPABASE.url && SUPABASE.anonKey);
let session = read(), pushTimer = null, unsub = null;
const listeners = new Set();
export const onChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
export const user = () => session?.user || null;
export const status = { last: 0, error: '' };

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
  const text = await r.text(), j = text ? JSON.parse(text) : null;
  if (!r.ok) throw new Error(j?.msg || j?.error_description || j?.message || j?.error || `Request failed (${r.status})`);
  return j;
}
async function fresh() {
  if (!session || session.expires_at - 60 > Date.now() / 1000) return;
  try { save(fromAuth(await api('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.refresh_token }, auth: false }))); }
  catch { save(null); throw new Error('Your session ended. Log in again.'); }
}

/** @returns {Promise<'signed-in'|'confirm-email'>} */
export async function signUp(email, password, name) {
  const j = await api(`/auth/v1/signup?redirect_to=${encodeURIComponent(SITE_URL)}`, { method: 'POST', body: { email, password, data: { name } }, auth: false });
  if (!j.access_token) return 'confirm-email';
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
  try { if (session) await api('/auth/v1/logout', { method: 'POST' }); } catch { /* already gone */ }
  save(null);
  store.update(s => { s.account = null; });
}

/** Google sign-in (only when the Google provider is switched on in Supabase, see config.js). */
export function google() { location.href = `${SUPABASE.url.replace(/\/$/, '')}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(SITE_URL)}`; }

/** Supabase's email links return with #access_token=...; store the session and clean the address. */
export function captureRedirect() {
  const h = location.hash;
  if (!enabled() || !/access_token=/.test(h)) return false;
  const p = new URLSearchParams(h.slice(1));
  save({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_at: Math.floor(Date.now() / 1000) + +(p.get('expires_in') || 3600), user: null });
  history.replaceState(null, '', location.pathname + '#home');
  return true;
}

async function afterSignIn() {
  if (!session.user?.id) { const u = await api('/auth/v1/user'); session.user = { id: u.id, email: u.email, name: u.user_metadata?.name || '' }; save(session); }
  store.update(s => { s.account = { name: session.user.name || s.account?.name || session.user.email.split('@')[0], email: session.user.email, since: s.account?.since || Date.now(), cloud: true }; });
  await pull();
  watch();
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
  out.pro = local.pro; out.account = local.account || remote.account;
  out.updatedAt = Math.max(local.updatedAt || 0, remote.updatedAt || 0);
  return out;
}

/** On start: refresh the session and sync. */
export async function start() {
  if (!enabled() || !session) return;
  try { if (!session.user?.id) await afterSignIn(); else { await fresh(); await pull(); watch(); } }
  catch (e) { status.error = e.message; }
}
