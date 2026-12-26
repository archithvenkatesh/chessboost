import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { readUser, connect, linked, disconnect } = await import('../src/core/sites.js');
const lichess = await import('../src/core/lichess.js');
const store = await import('../src/core/store.js');
const { analyseGames } = await import('../src/core/insights.js');
const { parsePGN } = await import('../src/core/engine.js');

test('usernames and profile links give the player and the site', () => {
  const of = (v, site) => { const r = readUser(v, site); return `${r.site}:${r.user}`; };
  assert.equal(of('  MagnusCarlsen '), 'chesscom:MagnusCarlsen');
  assert.equal(of('@hikaru', 'lichess'), 'lichess:hikaru');
  assert.equal(of('https://www.chess.com/member/expvalu', 'lichess'), 'chesscom:expvalu');
  assert.equal(of('chess.com/member/some_player/games'), 'chesscom:some_player');
  assert.equal(of('https://www.chess.com/stats/live/blitz/danya'), 'chesscom:danya');
  assert.equal(of('https://lichess.org/@/DrNykterstein'), 'lichess:DrNykterstein');
  assert.equal(of('lichess.org/@/some-one/all'), 'lichess:some-one');
});

test('one site is connected at a time', () => {
  globalThis.fetch = async () => ({ ok: false });
  assert.equal(linked(), null);
  assert.equal(connect('chesscom', 'ann'), true); assert.equal(linked().site, 'chesscom');
  assert.equal(connect('lichess', 'ann'), true); assert.deepEqual([linked().name, linked().user, store.get().profile.chesscom], ['Lichess', 'ann', '']);
  assert.equal(connect('lichess', 'ann'), false);
  disconnect(); assert.equal(linked(), null);
});

const PGN = `[Event "Rated blitz game"]
[Site "https://lichess.org/AbCdEf12"]
[White "Ann"]
[Black "bob"]
[Result "1-0"]
[TimeControl "300+3"]
[ECO "C50"]
[Opening "Italian Game: Giuoco Piano"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 1-0`;
test('Lichess games arrive as a stream and go through the same analysis', async () => {
  let asked = '';
  const both = `${PGN}\n\n\n${PGN}\n\n\n`;
  globalThis.fetch = async (u, o) => { asked = u + o.headers.Accept; return new Response(both, { status: 200 }); };
  const seen = [], text = await lichess.fetchRecentGames('Ann', { max: 50, onProgress: n => seen.push(n) });
  assert.match(asked, /lichess\.org\/api\/games\/user\/Ann\?.*max=50.*x-chess-pgn/); assert.equal(seen.at(-1), 2);
  const A = analyseGames(parsePGN(text), 'ann', { w: new Map(), b: new Map() });
  assert.deepEqual([A.games.length, A.games[0].res, A.games[0].tc, A.games[0].opening], [2, 'W', 'blitz', 'Italian Game']);
  assert.equal((await lichess.fetchNewGames('Ann', 5)).length, 2);
});
test('Lichess problems are explained', async () => {
  for (const [status, re] of [[404, /no player called Ann/], [429, /Wait a minute/], [500, /status 500/]]) {
    globalThis.fetch = async () => new Response('', { status });
    await assert.rejects(lichess.fetchRecentGames('Ann'), re);
  }
});
