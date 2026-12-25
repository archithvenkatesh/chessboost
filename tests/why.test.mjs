import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog } from './helpers.mjs';
import { Chess } from '../src/core/engine.js';
import { Round } from '../src/core/session.js';
import { buildBook } from '../src/core/repertoire.js';
import { explainWrong, otherCourse } from '../src/core/why.js';
import { week } from '../src/core/store.js';

const after = moves => { const c = new Chess(); for (const s of moves.split(' ')) c.move(s); return c.fen(); };
const italian = after('e4 e5 Nf3 Nc6 Bc4 Bc5');
const sq = s => 'abcdefgh'.indexOf(s[0]) + (s[1] - 1) * 8;

test('a hanging piece is named with the capture that wins it', () => {
  const w = explainWrong(italian, 'Ng5', 'c3');
  assert.equal(w.kind, 'loses');
  assert.equal(w.text, 'This leaves your knight on g5 hanging: Qxg5 wins it.');
  assert.deepEqual(w.punish, [{ san: 'Qxg5', uci: 'd8g5' }]);
});

test('allowing mate in one comes first', () => {
  const w = explainWrong(after('e4 e5 Bc4 Nc6 Qh5'), 'Nf6', 'g6');
  assert.equal(w.kind, 'mate'); assert.equal(w.punish[0].san, 'Qxf7#');
});

test('a quiet move is not accused of losing anything, and a trade is not a loss', () => {
  assert.equal(explainWrong(italian, 'h3', 'c3').kind, 'calm');
  assert.notEqual(explainWrong(after('e4 e5 Nf3 Nc6 Bb5 a6'), 'Bxc6', 'Ba4')?.kind, 'loses');
});

test('missing a win of material says so without naming the move', () => {
  const w = explainWrong(after('e4 e5 Nf3 Nc6 Bc4 Qg5'), 'O-O', 'Nxg5');
  assert.equal(w.kind, 'misses');
  assert.doesNotMatch(w.text, /Nxg5/);
});

test('illegal moves give nothing', () => assert.equal(explainWrong(italian, 'Ke3', 'c3'), null));

test('a move from another course is no slip, but a written mistake still is', () => {
  const cat = catalog(), b = cat.byId.get('italian'), book = buildBook(cat.built, 'w');
  const elsewhere = (k, san) => otherCourse(book.get(k), san, 'italian');
  const r = new Round({ built: b, lines: [0], mode: 'drill', elsewhere });
  for (let i = 0; i < 4; i++) r.play(r.next().edge);
  const res = r.attempt(sq('f1'), sq('b5'));
  assert.equal(res.result, 'alt'); assert.equal(res.course.id, 'ruy'); assert.equal(r.slips, 0);
  r.play(r.next().edge); r.play(r.next().edge);
  assert.equal(r.attempt(sq('c4'), sq('f7')).result, 'mistake');
  assert.equal(otherCourse([{ opening: { id: 'db-x', side: 'w' }, edge: { san: 'Bb5', by: 'w' } }], 'Bb5', 'italian'), null);
});

test('the week runs Monday to Sunday and marks trained days', () => {
  const w = week({ activity: { '2026-12-21': 4, '2026-12-25': 1 } }, new Date(2026, 11, 25, 12));
  assert.equal(w.map(d => d.day).join(''), 'MTWTFSS');
  assert.deepEqual(w.map(d => d.done), [true, false, false, false, true, false, false]);
  assert.ok(w[4].today && w[5].future && !w[3].future);
  assert.ok(week({ activity: {} }, new Date(2026, 11, 27, 12))[6].today);
});
