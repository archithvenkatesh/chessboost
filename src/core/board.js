/**
 * Leaderboard: weekly leagues. The rules live in the database (supabase/setup.sql, lb_ functions); this file reads the
 * board and saves this person's points.
 * Everyone starts in the Bronze League. The best of each week move up, and the last few of a full league move down.
 * Points are the XP of the week (core/xp.js). Practice bots fill a league until enough people play; `bot` marks them.
 */
import * as store from './store.js';
import * as cloud from './cloud.js';
import { totalXp, levelOf } from './xp.js';

/** Leagues are numbered 2 to 8 in the database. */
export const FIRST = 2, LAST = 8;
const NAMES = ['Bronze', 'Silver', 'Gold', 'Sapphire', 'Ruby', 'Emerald', 'Diamond'];
export const leagueName = l => NAMES[l - FIRST];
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

const remember = (name, league) => {
  const b = store.get().board;
  if ((b?.name || null) !== (name || null) || (name && league && !b.league)) store.update(s => { s.board = name ? { name, league: b?.league || league } : null; });
};
/** The player has been told about the league they are in now. Until then load() keeps reporting the move. */
export const settle = league => store.update(s => { if (s.board) s.board.league = league; });

/** The opening of the week: the same one for everybody, from the most popular courses. */
export function openingOfTheWeek(built, now = Date.now()) {
  const top = built.filter(b => !b.opening.generated).sort((a, b) => a.opening.popularity - b.opening.popularity || (a.opening.id < b.opening.id ? -1 : 1)).slice(0, 24);
  return top[(Math.floor((now / 864e5 - 4) / 7) * 7) % top.length]; // weeks start on Monday; steps of 7 mix the order
}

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
  const was = store.get().board?.league;
  if (cloud.user()) remember(b.player?.name, b.player?.league);
  b.moved = b.player && was ? b.player.league - was : 0; // up or down since they were last told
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
