/**
 * Opening explorer: what rated Lichess players (average rating 1600 to 2400) play in a position, with results
 * and a Stockfish score. Data comes from scripts/explorer/* (GitHub Actions, data-explorer branch), served as
 * data/explorer/<shard>.json. Missing data (local dev before `npm run fetch-data`) gives null, never an error.
 */
import { Chess } from './engine.js';
import { posHash, shardOf } from './poskey.js';

let BASE = new URL('../../data/explorer/', import.meta.url).href;
const shards = new Map();
let metaP = null;

/** Point the explorer at another folder (Node tests pass a file loader instead, see setLoader). */
export const setBase = b => { BASE = b; shards.clear(); metaP = null; namedP = null; };
let loader = path => fetch(BASE + path).then(r => r.ok ? r.json() : null).catch(() => null);
export const setLoader = fn => { loader = fn; shards.clear(); metaP = null; namedP = null; };

/** { games, month, min, max, positions, nodes, built } or null when no data is deployed. */
export const meta = () => metaP ||= loader('meta.json');

let namedP = null;
/** { "<position id>": games } for named openings, or null. */
export const namedGames = () => namedP ||= loader('named.json');

/** Data scores mate in n as +-(10000 - n); the app uses +-(100000 - (2n - 1)) like core/search.js. */
export const toCp = s => s == null ? null : Math.abs(s) >= 9000 ? Math.sign(s) * (100000 - (2 * (10000 - Math.abs(s)) - 1)) : s;

/**
 * @param {string} fen
 * @returns {Promise<null | { games:number, cp:number|null, best:string|null, moves: {san,w,d,b,n,share,white}[] }>}
 *   white = White's score after the move in percent (wins + half the draws).
 */
export async function lookup(fen) {
  const h = posHash(new Chess(fen).key()), s = shardOf(h);
  if (!shards.has(s)) shards.set(s, loader(s + '.json'));
  const data = await shards.get(s);
  const row = data?.[h];
  if (!row) return null;
  const [games, score, best, mv] = row;
  return {
    games, cp: toCp(score), best,
    moves: mv.map(([san, w, d, b]) => { const n = w + d + b; return { san, w, d, b, n, share: n / games, white: n ? Math.round((w + d / 2) / n * 100) : 50 }; }),
  };
}

/** Prefetches the shards of several positions in parallel. */
export function prefetch(fens) {
  for (const fen of fens) { const s = shardOf(posHash(new Chess(fen).key())); if (!shards.has(s)) shards.set(s, loader(s + '.json')); }
}
