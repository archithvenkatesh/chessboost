import test from 'node:test';
import assert from 'node:assert/strict';

// cleanName lives with the start box (ui/coach.js); import it with a tiny stub for the store module's localStorage.
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { cleanName } = await import('../src/ui/coach.js');

test('usernames and links from both sites give the username', () => {
  assert.equal(cleanName('  MagnusCarlsen '), 'MagnusCarlsen');
  assert.equal(cleanName('@hikaru'), 'hikaru');
  assert.equal(cleanName('https://www.chess.com/member/expvalu'), 'expvalu');
  assert.equal(cleanName('chess.com/member/some_player/games'), 'some_player');
  assert.equal(cleanName('https://www.chess.com/stats/live/blitz/danya'), 'danya');
  assert.equal(cleanName('https://lichess.org/@/DrNykterstein'), 'DrNykterstein');
  assert.equal(cleanName('lichess.org/@/thibault/blitz'), 'thibault');
});
