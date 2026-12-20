import test from 'node:test';
import assert from 'node:assert/strict';

// cleanUsername lives in a browser view; import it with a tiny stub for the store module's localStorage.
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { cleanUsername } = await import('../src/views/games.js');

test('usernames and Chess.com links give the username', () => {
  assert.equal(cleanUsername('  MagnusCarlsen '), 'MagnusCarlsen');
  assert.equal(cleanUsername('@hikaru'), 'hikaru');
  assert.equal(cleanUsername('https://www.chess.com/member/expvalu'), 'expvalu');
  assert.equal(cleanUsername('chess.com/member/some_player/games'), 'some_player');
  assert.equal(cleanUsername('https://www.chess.com/stats/live/blitz/danya'), 'danya');
});
