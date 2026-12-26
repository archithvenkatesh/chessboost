import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ACHIEVEMENTS } from '../src/core/achievements.js';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { weekPoints, monday, timeLeft, ordinal } = await import('../src/core/board.js');
const sql = fs.readFileSync(new URL('../supabase/setup.sql', import.meta.url), 'utf8');

test('the points of a week run from Monday to today', () => {
  const sun = new Date(2026, 11, 27, 23), s = { xp: { '2026-12-20': 500, '2026-12-21': 10, '2026-12-27': 20, '2026-12-28': 900 } };
  assert.equal(monday(sun), '2026-12-21'); assert.equal(weekPoints(s, sun), 30);
  assert.equal(monday(new Date(2026, 11, 28, 1)), '2026-12-28');
});
test('time left and places read well', () => {
  const at = h => new Date(h * 36e5).toISOString();
  assert.deepEqual([timeLeft(at(50), 0), timeLeft(at(24), 0), timeLeft(at(1.5), 0), timeLeft(at(.2), 0)], ['2 days left', '1 day left', '1 hour left', 'Ends within the hour']);
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 102].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '102nd']);
});
test('the database accepts exactly the achievements the app has', () => {
  const list = /p_badge not in \(([^)]*)\)/.exec(sql)[1].match(/[a-z0-9-]+/g);
  assert.deepEqual(list.sort(), ACHIEVEMENTS.map(a => a.id).sort());
});
test('the leaderboard tables are closed: only the lb_ functions reach them', () => {
  for (const t of ['players', 'week_points', 'posts', 'cheers']) assert.ok(sql.includes(`alter table public.${t} enable row level security`), t);
  assert.match(sql, /revoke all on public\.players, public\.week_points, public\.posts, public\.cheers from anon, authenticated/);
});
