/**
 * App state persisted in localStorage. One versioned object; every write goes through update().
 * Keys of srs cards are "<openingId>/<lineId>", so they survive content edits that reorder lines.
 */
const KEY = 'chessboost:v1'; // the old name stays: renaming the key would lose everyone's progress
const listeners = new Set();

const DEFAULTS = () => ({
  version: 2,
  pro: false,
  srs: {},                 // { "italian/giuoco-pianissimo-main-line": Card }
  settings: { board: 'blue', pieces: 'cburnett', coords: true, dests: true, lastmove: true, speed: 'normal', sounds: true, evalbar: true, theme: 'dark', rail: false },
  profile: { chesscom: '', lichess: '', avatar: '', level: '' },
  built: false,            // repertoire builder shown
  account: null,           // { name, email, since } once signed up (prototype: kept in this browser only)
  nudge: 0,                // times the sign-up sheet was shown
  activity: {},            // { "2026-12-19": movesPlayed }
  xp: {},                  // { "2026-12-19": points earned } see core/xp.js
  recent: [],              // opening ids, most recent first
  starred: [],             // opening ids in "My repertoire"
  lastLine: {},            // { openingId: lineIndex } last line opened per course
  bot: 2,                  // "Play on" level (see core/search.js LEVELS)
  gamesCheck: null,        // course ids My games checks against; null = every course
  board: null,             // { name, league } once on the leaderboard (core/board.js)
  practised: {},           // { positionId: time } game mistakes drilled to a clean finish (core/report.js)
  dbCourses: {},           // { "db-sicilian-defense-b": course JSON } database courses the user created
  coach: null,             // the coach's last report with the answers to his questions (ui/reading.js)
  done: null,              // { day, fix, learn, review, win } what was finished today, for the daily plan
  updatedAt: 0,            // last local change (ms), for sync
});

/** Version 2 (ChessDart) has a new default look: people who never picked another board get the new one too. */
function upgrade(s) {
  if ((s.version || 1) >= 2) return s;
  const settings = { ...(s.settings || {}) };
  if (settings.board === 'green') settings.board = 'blue';
  return { ...s, version: 2, settings };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS();
    const s = upgrade(JSON.parse(raw));
    const d = DEFAULTS();
    if (!s.xp) s.xp = { ...(s.activity || {}) }; // progress from before points existed: one point per move played
    return { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) }, profile: { ...d.profile, ...(s.profile || {}) } };
  } catch { return DEFAULTS(); }
}

let state = load();

export const get = () => state;
export function update(fn, opts = {}) {
  const next = structuredClone(state);
  fn(next);
  if (!opts.keepTime) next.updatedAt = Date.now();
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage unavailable: keep in memory */ }
  listeners.forEach(l => l(state));
}
export const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn); };
/** Replaces the whole state (sync download). Missing keys get their defaults. */
export function replace(s) {
  s = upgrade(s);
  if (!s.xp) s = { ...s, xp: { ...(s.activity || {}) } };
  const d = DEFAULTS();
  update(x => { for (const k of Object.keys(x)) delete x[k]; Object.assign(x, d, s, { settings: { ...d.settings, ...(s.settings || {}) }, profile: { ...d.profile, ...(s.profile || {}) } }); }, { keepTime: true });
}
/** Dark, light or Classic green. `night` is the dark one to come back to. The green theme brings the Jade board, and takes it along when it goes. */
export function setTheme(t) {
  update(x => {
    const s = x.settings, was = s.theme;
    if (t === 'light' && was !== 'light') s.night = was;
    if (t === 'green' && s.board === 'blue') s.board = 'green';
    if (was === 'green' && t !== 'green' && s.board === 'green') s.board = 'blue';
    s.theme = t;
  });
}
export function reset() { update(s => Object.assign(s, DEFAULTS(), { account: s.account || null })); }

/** Local calendar date, never UTC. */
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function logActivity(moves = 1) {
  update(s => { const t = today(); s.activity[t] = (s.activity[t] || 0) + moves; });
}

export function addXp(n) {
  update(s => { const t = today(); s.xp = { ...(s.xp || {}), [t]: (s.xp?.[t] || 0) + n }; });
}

/** What was finished today, for the coach's plan. Yesterday's count is gone. */
export const done = (s = state) => s.done?.day === today() ? s.done : {};
/** @param {'fix'|'learn'|'review'|'win'} kind */
export function logDone(kind, n = 1) { update(s => { const d = done(s); s.done = { ...d, day: today(), [kind]: (d[kind] || 0) + n }; }); }

/** Consecutive days with activity, ending today or yesterday. */
export function streak(s = state) {
  let n = 0; const d = new Date();
  if (!s.activity[today(d)]) d.setDate(d.getDate() - 1);
  while (s.activity[today(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/** Monday to Sunday of the current week: [{ day: 'M', done, today, future }] */
export function week(s = state, now = new Date()) {
  const at = (now.getDay() + 6) % 7;
  return [...'MTWTFSS'].map((day, i) => {
    const d = new Date(now); d.setDate(d.getDate() - at + i);
    return { day, done: !!s.activity[today(d)], today: i === at, future: i > at };
  });
}

export function touchRecent(id) {
  update(s => { s.recent = [id, ...s.recent.filter(x => x !== id)].slice(0, 8); });
}

/** Adds or removes an opening from "My repertoire". */
export function toggleStar(id) {
  update(s => { const set = new Set(s.starred || []); set.has(id) ? set.delete(id) : set.add(id); s.starred = [...set]; });
}

/**
 * Engine scores of positions from the player's games, so the opening report is instant next time. Kept apart
 * from the state: it can be rebuilt, so it is not synced and only the newest few thousand are saved.
 */
const EVALS = 'chessboost:evals', MAX_EVALS = 5000;
export function loadEvals() {
  try { return new Map(Object.entries(JSON.parse(localStorage.getItem(EVALS)) || {}).map(([k, [cp, best, deep]]) => [k, { cp, best, deep: !!deep }])); } catch { return new Map(); }
}
export function saveEvals(map) {
  try { localStorage.setItem(EVALS, JSON.stringify(Object.fromEntries([...map].slice(-MAX_EVALS).map(([k, e]) => [k, [e.cp, e.best, e.deep ? 1 : 0]])))); } catch { /* storage full: rebuilt next time */ }
}
