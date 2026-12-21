import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { root, catalog } from './helpers.mjs';
import { parsePGN } from '../src/core/engine.js';
import { analyseGames, openingName } from '../src/core/insights.js';

const pgn = fs.readFileSync(path.join(root, 'content/samples/sample-games.pgn'), 'utf8');
const A = analyseGames(parsePGN(pgn), 'sample_player', catalog().books);

test('finds every sample game for the player', () => assert.equal(A.games.length, 13));
test('groups the repeated Caro-Kann ...e6 mistake', () => {
  const d = A.deviations[0];
  assert.equal(d.played, 'e6');
  assert.equal(d.games.length, 3);
  assert.ok(d.expected.some(e => e.edge.san === 'Bf5'));
});
test('opening names from Chess.com URLs', () => {
  assert.equal(openingName({ ECOUrl: 'https://www.chess.com/openings/Caro-Kann-Defense-Advance-Variation' }), 'Caro-Kann Defense');
  assert.equal(openingName({ ECOUrl: 'https://www.chess.com/openings/Queens-Gambit-Declined-Orthodox' }), 'Queen\u2019s Gambit Declined');
});

test('leaving the book before two course moves is a different opening, not a mistake', () => {
  const { books } = catalog();
  const pgn = '[Event "a"]\n[White "me"]\n[Black "x"]\n[Result "1-0"]\n\n1. e4 c5 2. Nf3 d6 1-0\n\n[Event "b"]\n[White "me"]\n[Black "y"]\n[Result "0-1"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. Ng5 O-O 0-1';
  const A = analyseGames(parsePGN(pgn), 'me', books);
  assert.equal(A.games[0].status, 'other');
  assert.equal(A.games[1].status, 'you');
  assert.equal(A.deviations[0].played, 'Ng5');
  assert.equal(A.deviations[0].expected[0].opening.id, 'italian');
});
