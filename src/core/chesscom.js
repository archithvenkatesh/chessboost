/**
 * Chess.com public API client (https://www.chess.com/news/view/published-data-api).
 * No key needed. Archives are monthly; we read newest first until we have enough games.
 */
const API = 'https://api.chess.com/pub/player';

export class ChessComError extends Error {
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
  catch (e) { throw new ChessComError('network', 'Could not reach Chess.com.'); }
  if (res.status === 404) throw new ChessComError('notfound', `Chess.com has no player called ${username}.`);
  if (!res.ok) throw new ChessComError('http', `Chess.com answered with status ${res.status}.`);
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
