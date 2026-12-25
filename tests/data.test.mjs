/** Opening names, explorer lookups, database courses and sync merging. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess, parsePGN } from '../src/core/engine.js';
import { posHash, shardOf } from '../src/core/poskey.js';
import { makeNames, nameMoves, nameAt } from '../src/core/names.js';
import { setLoader, lookup, toCp } from '../src/core/explorer.js';
import { generateCourse, courseId } from '../src/core/autocourse.js';
import { buildOpening, buildBook } from '../src/core/repertoire.js';
import { analyseGames } from '../src/core/insights.js';
import { merge } from '../src/core/cloud.js';

const names = makeNames(JSON.parse(readFileSync(new URL('../data/openings.json', import.meta.url), 'utf8')));

test('position ids are stable and shards are in range', () => {
  assert.equal(posHash(new Chess().key()), posHash('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -'));
  assert.match(posHash(new Chess().key()), /^[0-9a-f]{12}$/);
  assert.match(shardOf('ffffabcdef01'), /^[01][0-9a-f]{2}$/);
});

test('every named opening has a unique position and slug', () => {
  assert.ok(names.list.length > 3800);
  assert.equal(names.byHash.size, names.list.length);
  assert.equal(names.bySlug.size, names.list.length);
  assert.ok(names.families.get('Sicilian Defence').length > 100);
});

test('names follow the position, so transpositions get the same name', () => {
  const a = nameMoves(names, 'd4 Nf6 c4 e6 Nc3 Bb4'.split(' '));
  const b = nameMoves(names, 'c4 e6 Nc3 Nf6 d4 Bb4'.split(' '));
  assert.equal(a.entry.name, 'Nimzo-Indian Defence');
  assert.equal(b.entry.name, a.entry.name);
  assert.equal(nameMoves(names, 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3'.split(' ')).entry.name, 'Sicilian Defence: Najdorf Variation, English Attack');
  assert.equal(nameAt(names, new Chess().fen()), null);
});

// A tiny explorer built from a handful of games, through the same lookup code the app uses.
function fakeExplorer(games) {
  const pos = new Map();
  for (const [moves, result] of games) {
    const c = new Chess();
    for (const san of moves.split(' ')) {
      const h = posHash(c.key()), m = c.move(san);
      if (!pos.has(h)) pos.set(h, { n: 0, moves: new Map(), fen: null });
      const p = pos.get(h); p.n++;
      const r = p.moves.get(m.san) || [0, 0, 0]; r[result === '1-0' ? 0 : result === '0-1' ? 2 : 1]++; p.moves.set(m.san, r);
    }
  }
  const shards = {};
  for (const [h, p] of pos) { const s = shardOf(h); (shards[s] ||= {})[h] = [p.n, 20, null, [...p.moves].sort((a, b) => b[1].reduce((x, y) => x + y) - a[1].reduce((x, y) => x + y)).map(([san, r]) => [san, ...r])]; }
  setLoader(async path => path === 'meta.json' ? { games: games.length, month: '2026-11', min: 1600, max: 2400 } : path === 'named.json' ? {} : shards[path.replace('.json', '')] || null);
}

test('explorer lookups and mate scores', async () => {
  fakeExplorer([['e4 e5 Nf3 Nc6', '1-0'], ['e4 c5 Nf3 d6', '0-1'], ['e4 e5 Nf3 Nf6', '1/2-1/2'], ['d4 d5', '1-0']]);
  const r = await lookup(new Chess().fen());
  assert.equal(r.games, 4);
  assert.deepEqual(r.moves.map(m => m.san), ['e4', 'd4']);
  assert.equal(r.moves[0].n, 3);
  assert.equal(toCp(9997), 100000 - 5); // mate in 3
  assert.equal(toCp(-35), -35);
});

test('database courses are valid courses that follow the common replies', async () => {
  const g = [];
  for (let i = 0; i < 60; i++) g.push(['e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O', i % 3 ? '1-0' : '0-1']);
  for (let i = 0; i < 40; i++) g.push(['e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6', '1/2-1/2']);
  fakeExplorer(g);
  const e = names.bySlug.get('italian-game');
  const o = await generateCourse(e, 'w', names);
  assert.equal(o.id, courseId(e, 'w'));
  const b = buildOpening(o);
  assert.deepEqual(b.errors, []);
  assert.equal(o.lines.length, 2);
  assert.ok(o.lines.every(l => l.moves.slice(0, 5).map(m => m.san).join(' ') === 'e4 e5 Nf3 Nc6 Bc4'));
  assert.ok(o.lines.every(l => l.moves.length % 2 === 1), 'every line ends with a White move');
  assert.match(o.lines[0].moves[5].note, /most common reply \(60% of games\)/);
  assert.ok(o.lines[0].free && o.generated.games === 100);
  // My games follows a database course like any other.
  const A = analyseGames(parsePGN('[Event "x"]\n[White "me"]\n[Black "you"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. b4 1-0'), 'me', { w: buildBook([b], 'w'), b: buildBook([b], 'b') }, names);
  assert.equal(A.games[0].status, 'you');
  assert.equal(A.games[0].named.name, "Italian Game: Bird's Attack"); // 5.b4 has its own name
});

test('an opening your courses do not cover is named, not counted as a mistake', () => {
  const A = analyseGames(parsePGN('[Event "x"]\n[White "you"]\n[Black "me"]\n[Result "0-1"]\n\n1. d4 Nf6 2. c4 e6 3. Nc3 Bb4 0-1'), 'me', { w: new Map(), b: new Map() }, names);
  assert.equal(A.games[0].named.name, 'Nimzo-Indian Defence');
  assert.equal(A.games[0].opening, 'Nimzo-Indian Defence');
});

test('sync merge keeps the most recent work from both copies', () => {
  const local = { updatedAt: 10, settings: { board: 'green' }, profile: {}, srs: { 'a/1': { last: 5, reps: 2 }, 'a/2': { last: 9, reps: 1 } }, activity: { '2026-12-19': 4 }, starred: ['italian'], badges: [], recent: [], dbCourses: {}, lastLine: {}, pro: false };
  const remote = { updatedAt: 20, settings: { board: 'brown' }, profile: {}, srs: { 'a/1': { last: 7, reps: 3 }, 'a/2': { last: 1, reps: 9 }, 'b/1': { last: 3 } }, activity: { '2026-12-19': 2, '2026-12-18': 6 }, starred: ['caro'], badges: ['first-line'], recent: [], dbCourses: { x: 1 }, lastLine: {}, pro: true };
  const m = merge(local, remote);
  assert.equal(m.srs['a/1'].last, 7);
  assert.equal(m.srs['a/2'].last, 9);
  assert.ok(m.srs['b/1']);
  assert.deepEqual(m.activity, { '2026-12-19': 4, '2026-12-18': 6 });
  assert.deepEqual(new Set(m.starred), new Set(['italian', 'caro']));
  assert.equal(m.settings.board, 'brown');
  assert.equal(m.pro, false, 'Pro never comes from synced data');
  assert.equal(m.dbCourses.x, 1);
});

test('progress saved before the rename keeps everything and moves to the new board', async () => {
  const store = await import('../src/core/store.js');
  const old = { version: 1, srs: { 'italian/x': { reps: 2 } }, settings: { board: 'green', theme: 'dark', coords: false }, xp: {} };
  store.replace(old);
  assert.equal(store.get().version, 2);
  assert.equal(store.get().settings.board, 'blue');
  assert.equal(store.get().settings.coords, false);
  assert.equal(store.get().srs['italian/x'].reps, 2);
  store.replace({ ...old, settings: { board: 'walnut' } });
  assert.equal(store.get().settings.board, 'walnut', 'a board someone chose stays');
  store.replace({ ...old, version: 2 });
  assert.equal(store.get().settings.board, 'green', 'Jade can be chosen after the rename');
});

test('the light and dark button comes back to the theme and the board it left', async () => {
  const store = await import('../src/core/store.js'), now = () => { const s = store.get().settings; return `${s.theme} ${s.board}`; };
  store.replace({ version: 2, srs: {}, settings: { theme: 'dark', board: 'green' } });
  store.setTheme('light'); assert.equal(now(), 'light green', 'a Jade board someone chose stays');
  store.setTheme(store.get().settings.night); assert.equal(now(), 'dark green');
  store.replace({ version: 2, srs: {}, settings: { theme: 'dark', board: 'blue' } });
  store.setTheme('green'); assert.equal(now(), 'green green');
  store.setTheme('light'); assert.equal(now(), 'light blue');
  store.setTheme(store.get().settings.night); assert.equal(now(), 'green green');
});
