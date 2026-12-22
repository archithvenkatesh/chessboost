/**
 * Scores the opening phase of a set of games. Known positions come from the cache and the explorer data;
 * the rest go to the engine. Suspicious moves are checked a second time, deeper, before anything is shown.
 * The engine, the explorer lookup and the cache are passed in, so this file has no browser dependencies.
 */
import { gameLine, lossAt, COSTLY } from './report.js';

/**
 * @param {object[]} games   analyseGames().games, newest first.
 * @param {object} io
 * @param {Map} io.evals     Filled in place: position id -> { cp, best, deep? }.
 * @param {(fen: string, deep: boolean) => Promise<{cp:number, best:string}|null>} io.engine
 * @param {(fen: string) => Promise<{cp:number, best:string}|null>} [io.lookup]
 * @param {(done: number) => void} [io.onProgress]  Share of games finished, 0 to 1.
 * @param {() => boolean} [io.stopped]
 * @returns {Promise<boolean>} true when every game was scored.
 */
export async function scanGames(games, { evals, engine, lookup, onProgress, stopped = () => false }) {
  for (let k = 0; k < games.length; k++) {
    const g = games[k], L = gameLine(g);
    for (let i = 1; i < L.length; i++) {
      if (evals.has(L[i].id)) continue;
      const known = lookup ? await lookup(L[i].fen) : null;
      const e = known || await engine(L[i].fen, false);
      if (stopped()) return false;
      if (!e) return false; // no engine: report what we have
      evals.set(L[i].id, e);
    }
    for (let i = 1; i < L.length - 1; i++) {
      if (L[i].by !== g.color || (lossAt(g, i, evals) ?? 0) < COSTLY * 0.75) continue;
      for (const p of [L[i], L[i + 1]]) {
        if (evals.get(p.id).deep) continue;
        const e = await engine(p.fen, true);
        if (stopped()) return false;
        if (e) evals.set(p.id, { ...e, deep: true });
      }
    }
    onProgress?.((k + 1) / games.length);
  }
  return true;
}
