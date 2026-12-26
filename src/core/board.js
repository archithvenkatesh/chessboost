/**
 * Leaderboard: weekly points against other players. The rules live in the database (supabase/setup.sql, lb_ functions);
 * this file reads the board and saves this person's points.
 * The idea: everyone is a pawn on the 2nd rank of a chessboard. The best of each week move up one rank, and on the 8th
 * rank a pawn becomes a queen. Points are the XP of the week (core/xp.js).
 */
import * as store from './store.js';
import * as cloud from './cloud.js';
import { totalXp, levelOf } from './xp.js';

export const FIRST_RANK = 2, LAST_RANK = 8;
export const ordinal = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

/** Monday of the week of `now`, as a local calendar date. */
export function monday(now = new Date()) { const d = new Date(now); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return store.today(d); }
/** Points earned since Monday. */
export function weekPoints(s = store.get(), now = new Date()) {
  const from = monday(now), to = store.today(now);
  return Object.entries(s.xp || {}).reduce((a, [d, n]) => a + (d >= from && d <= to ? n : 0), 0);
}
/** "3 days left", "5 hours left" */
export function timeLeft(ends, now = Date.now()) {
  const h = Math.max(0, Date.parse(ends) - now) / 36e5, d = Math.floor(h / 24), say = (n, w) => `${n} ${w}${n === 1 ? '' : 's'} left`;
  return d >= 1 ? say(d, 'day') : h >= 1 ? say(Math.floor(h), 'hour') : 'Ends within the hour';
}

const remember = name => { if ((store.get().board?.name || null) !== name) store.update(s => { s.board = name ? { name } : null; }); };

export async function save() {
  const s = store.get();
  if (!s.board || !cloud.user()) return;
  await cloud.rpc('lb_save', { p_week: monday(), p_points: weekPoints(s), p_level: levelOf(totalXp(s)).level, p_streak: store.streak(s) });
  saved = sig(s);
}
/** The board of one rank, or of your own. Sends your newest points first. */
export async function load(league = null) {
  await save().catch(() => {});
  const b = await cloud.rpc('lb_board', { p_league: league });
  if (cloud.user()) remember(b.player?.name || null);
  return b;
}
export async function join(name) { await cloud.rpc('lb_join', { p_name: name }); remember(name.trim()); await save(); }
export const post = badge => cloud.rpc('lb_post', { p_badge: badge });
export const cheer = id => cloud.rpc('lb_cheer', { p_post: id });
export async function leave() { await cloud.rpc('lb_leave'); remember(null); }

const sig = s => `${monday()}|${weekPoints(s)}|${store.streak(s)}`;
let saved = '', timer = null;
/** Keeps the points on the board up to date while someone trains. */
export function watch() {
  store.subscribe(s => {
    if (!s.board || !cloud.user() || sig(s) === saved) return;
    clearTimeout(timer); timer = setTimeout(() => save().catch(() => {}), 4000);
  });
}
