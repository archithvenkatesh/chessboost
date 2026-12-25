/**
 * Visitor numbers: adds one to a daily total in the database (public.track in supabase/setup.sql). It sends the
 * name of the event and nothing else: no id, no account, no page. Off in local copies and when a browser asks
 * not to be tracked.
 */
import { SUPABASE, SITE_URL } from '../config.js';
const KEY = 'chessboost:visit';
let off = typeof location === 'undefined' || !SUPABASE.url || location.host !== new URL(SITE_URL).host || navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true;

export function track(event) {
  if (off) return;
  fetch(`${SUPABASE.url}/rest/v1/rpc/track`, { method: 'POST', keepalive: true, headers: { apikey: SUPABASE.anonKey, 'content-type': 'application/json' }, body: JSON.stringify({ event }) })
    .then(r => { if (!r.ok) off = true; }, () => {});
}
/** One visit per browser per day. */
export function trackVisit() {
  if (off) return;
  try {
    const day = new Date().toISOString().slice(0, 10), last = localStorage.getItem(KEY);
    if (last === day) return;
    localStorage.setItem(KEY, day); track('visit'); if (!last) track('new_visitor');
  } catch { /* private mode: not counted */ }
}
