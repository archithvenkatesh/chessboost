/** What the coach points at: squares and moves in his text (core/cues.js). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cues } from '../src/core/cues.js';
import { Chess } from '../src/core/engine.js';
import { loadOpenings } from './helpers.mjs';
import { buildOpening } from '../src/core/repertoire.js';

const FEN = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3'; // 1.e4 e5 2.Nf3 Nc6
const marks = (t, n) => cues(t, FEN, n).marks.map(m => m.uci || m.square);

test('squares are squares, moves are moves', () => {
  assert.deepEqual(marks('The bishop eyes f7, the weakest point.'), ['f7']);
  assert.deepEqual(marks('Attacks the e5-pawn.'), ['e5']);
  assert.deepEqual(marks('Next d4 opens the centre.'), ['d2d4']);
  assert.deepEqual(marks('The knight takes on d4 later.'), ['d4']);
  assert.deepEqual(marks('Now 3.Bc4 or Bb5.'), ['f1c4', 'f1b5']);
  assert.deepEqual(marks('It stops ...Nf6 for a moment.'), ['g8f6']);
});
test('moves that cannot be played now get no mark, and the text stays whole', () => {
  assert.deepEqual(marks('Then O-O and Re1.'), []);
  const t = 'Prepares d4 with c3, and keeps an eye on ...Nf6 and h7.';
  assert.equal(cues(t, FEN).parts.map(p => p.text).join(''), t);
  assert.equal(marks(t).length, 3); assert.equal(marks(t, 1).length, 1);
});
test('every note of every course can be pointed at, and only at things on the board', () => {
  let notes = 0, pointed = 0;
  for (const json of loadOpenings()) for (const line of buildOpening(json).lines) for (const p of line.plies) {
    const note = p.edge.note; if (!note) continue;
    const { parts, marks: m } = cues(note, p.fen); notes++; if (m.length) pointed++;
    assert.equal(parts.map(x => x.text).join(''), note);
    for (const x of m) if (x.uci) { const c = new Chess(p.fen), from = 'abcdefgh'.indexOf(x.uci[0]) + (x.uci[1] - 1) * 8; assert.ok(c.b[from], `${note}: nothing on ${x.uci.slice(0, 2)}`); }
  }
  assert.ok(notes > 1000 && pointed > notes / 5, `${pointed} of ${notes}`);
});
