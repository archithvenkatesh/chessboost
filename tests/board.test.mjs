import { dartboard } from '../src/ui/glyphs.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ACHIEVEMENTS } from '../src/core/achievements.js';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { weekPoints, monday, timeLeft, ordinal, openingOfTheWeek, leagueName, FIRST, LAST } = await import('../src/core/board.js');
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
test('there are seven leagues, as in the database', () => {
  assert.deepEqual([leagueName(FIRST), leagueName(LAST), LAST - FIRST], ['Bronze', 'Diamond', 6]);
  assert.match(sql, /league between 2 and 8/);
});
test('the leaderboard links to the page that tells people about the bots', () => {
  const src = f => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
  assert.match(sql, /'bot', bot\)/);
  assert.match(src('views/leaderboard.js'), /href="#leagues"/); assert.match(src('views/legal.js'), /practice bots run by ChessDart fill/);
});
test('the opening of the week is the same all week and changes every Monday', () => {
  const built = Array.from({ length: 40 }, (_, i) => ({ opening: { id: `o${i}`, popularity: i } }));
  const at = d => openingOfTheWeek(built, Date.parse(d)).opening.id;
  assert.equal(at('2026-12-21T00:00:00Z'), at('2026-12-27T23:59:00Z')); assert.notEqual(at('2026-12-27T23:59:00Z'), at('2026-12-28T00:00:00Z'));
  assert.equal(new Set(Array.from({ length: 24 }, (_, i) => openingOfTheWeek(built, Date.parse('2026-01-05') + i * 7 * 864e5).opening.id)).size, 24);
});
test('the dartboard has a dart for everyone, first place in the bullseye and fewer points further out', () => {
  const rows = [300, 200, 200, 100, 40].map((points, i) => ({ name: `p${i}`, points, me: i === 3 }));
  const s = String(dartboard(rows, () => '#123456')), at = [...s.matchAll(/translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)/g)].map(m => [Math.hypot(m[1] - 100, m[2] - 100), +m[3]]);
  assert.equal(at.length, 5); assert.equal(at.at(-1)[1], 1.5, 'your own dart lies on top');
  const far = at.map(a => a[0]).sort((a, b) => a - b); assert.equal(far[0], 0); assert.ok(far.at(-1) <= 81); assert.ok(at[0][0] === far.at(-1));
});
test('a board never blocks scrolling the page', () => {
  const css = fs.readFileSync(new URL('../src/styles/app.css', import.meta.url), 'utf8');
  assert.match(css, /\.board \{[^}]*touch-action: manipulation/);
});
