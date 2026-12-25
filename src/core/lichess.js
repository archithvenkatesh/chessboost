/**
 * Lichess public API client (https://lichess.org/api). No key needed. Used by the coach and My games beside chesscom.js,
 * with the same two calls: fetchPlayer() and fetchGames().
 */
import { ChessComError as SiteError } from './chesscom.js';

const API = 'https://lichess.org/api';
/** Lichess calls long games classical; the coach reads them together with rapid. */
const PERF = { bullet: 'bullet', blitz: 'blitz', rapid: 'rapid,classical' };

async function get(url, accept, signal) {
  let r;
  try { r = await fetch(url, { signal, headers: { accept } }); } catch { throw new SiteError('network', 'Could not reach Lichess.'); }
  if (r.status === 404) throw new SiteError('notfound', 'Lichess has no player with that name.');
  if (r.status === 429) throw new SiteError('busy', 'Lichess is busy. Try again in a minute.');
  if (!r.ok) throw new SiteError('http', `Lichess answered with status ${r.status}.`);
  return r;
}

/** Turns the answer of /api/user/<name> into { site, name, avatar, ratings: { blitz: { rating, n } } }. */
export function readPlayer(j) {
  const ratings = {};
  for (const tc of Object.keys(PERF)) { const p = j.perfs?.[tc]; if (p?.games) ratings[tc] = { rating: p.rating, n: p.games }; }
  return { site: 'lichess', name: j.username || j.id, avatar: '', ratings };
}

/** @param {string} username */
export async function fetchPlayer(username, signal) {
  const r = await get(`${API}/user/${encodeURIComponent(username.trim())}`, 'application/json', signal), j = await r.json();
  if (j.disabled || j.closed) throw new SiteError('notfound', 'That Lichess account is closed.');
  return readPlayer(j);
}

/** The latest standard games as PGN text, with clocks. @param {{ max?: number, tc?: string, signal?: AbortSignal }} [o] */
export async function fetchGames(username, { max = 50, tc = '', signal } = {}) {
  const q = new URLSearchParams({ max, clocks: 'true', opening: 'true', finished: 'true', perfType: tc ? PERF[tc] : Object.values(PERF).join(',') });
  return (await get(`${API}/games/user/${encodeURIComponent(username.trim())}?${q}`, 'application/x-chess-pgn', signal)).text();
}
