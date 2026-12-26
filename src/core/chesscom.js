/**
 * Chess.com public API client (https://www.chess.com/news/view/published-data-api).
 * No key needed. Archives are monthly; we read newest first until we have enough games.
 */
const API = 'https://api.chess.com/pub/player';

/** A problem with Chess.com or Lichess, with a message for the player. */
export class SiteError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

/**
 * @param {string} username
 * @param {{ max?: number, onProgress?: (n: number) => void, signal?: AbortSignal }} [opts]
 * @returns {Promise<string>} Concatenated PGN text of the most recent standard games.
 */
export async function fetchRecentGames(username, { max = 50, onProgress, signal } = {}) {
  const u = encodeURIComponent(username.trim().toLowerCase());
  let res;
  try { res = await fetch(`${API}/${u}/games/archives`, { signal }); }
  catch (e) { throw new SiteError('network', 'Could not reach Chess.com.'); }
  if (res.status === 404) throw new SiteError('notfound', `Chess.com has no player called ${username}.`);
  if (!res.ok) throw new SiteError('http', `Chess.com answered with status ${res.status}.`);
  const { archives = [] } = await res.json();
  const pgns = [];
  for (const url of archives.slice().reverse()) {
    const r = await fetch(url, { signal });
    if (!r.ok) break;
    const { games = [] } = await r.json();
    for (const g of games.slice().reverse()) if (g.rules === 'chess' && g.pgn) pgns.push(g.pgn);
    onProgress && onProgress(Math.min(pgns.length, max));
    if (pgns.length >= max) break;
  }
  return pgns.slice(0, max).join('\n\n');
}

/** Games finished since `since` (ms), from the latest monthly archive. Used for new-game alerts. */
export async function fetchNewGames(username, since) {
  const u = encodeURIComponent(username.trim().toLowerCase());
  const res = await fetch(`${API}/${u}/games/archives`);
  if (!res.ok) return [];
  const { archives = [] } = await res.json();
  const last = archives.at(-1); if (!last) return [];
  const r = await fetch(last); if (!r.ok) return [];
  const { games = [] } = await r.json();
  return games.filter(g => g.rules === 'chess' && g.end_time * 1000 > since);
}
