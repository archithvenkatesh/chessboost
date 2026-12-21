/** Web worker: evaluates positions with the built-in search so the board never stalls. */
import { Searcher } from './search.js';
import { Chess } from './engine.js';

self.onmessage = e => {
  const { id, fen, depth = 4 } = e.data;
  try {
    const turn = new Chess(fen).turn;
    const r = new Searcher({ maxNodes: 120000 }).search(fen, { depth });
    const white = turn === 'w' ? r.score : -r.score; // centipawns from White's side
    self.postMessage({ id, fen, cp: white, best: r.san, bestUci: r.uci, engine: 'builtin' });
  } catch (err) { self.postMessage({ id, fen, error: String(err) }); }
};
