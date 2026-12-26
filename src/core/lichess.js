/**
 * Lichess public API client (https://lichess.org/api#tag/Games). No key needed for public games.
 * The answer arrives as a stream of PGN, newest game first. The same calls as chesscom.js, so core/sites.js can use either.
 */
import { SiteError } from './chesscom.js';

const API = 'https://lichess.org/api';
const TYPES = 'ultraBullet,bullet,blitz,rapid,classical,correspondence'; // standard chess only, no variants
/** The coach reads one time control at a time. Lichess calls long games classical; they go with rapid. */
const PERF = { bullet: 'bullet', blitz: 'blitz', rapid: 'rapid,classical' };

async function get(url, accept, username, signal) {
  let r;
  try { r = await fetch(url, { headers: { Accept: accept }, signal }); }
  catch { throw new SiteError('network', 'Could not reach Lichess.'); }
  if (r.status === 404) throw new SiteError('notfound', `Lichess has no player called ${username}.`);
  if (r.status === 429) throw new SiteError('busy', 'Lichess is busy. Wait a minute and try again.');
  if (!r.ok) throw new SiteError('http', `Lichess answered with status ${r.status}.`);
  return r;
}
const ask = (username, params, signal) => get(`${API}/games/user/${encodeURIComponent(username.trim())}?${new URLSearchParams({ perfType: TYPES, clocks: 'true', evals: 'false', opening: 'true', ...params })}`, 'application/x-chess-pgn', username, signal);
const count = pgn => (pgn.match(/^\[Event /gm) || []).length;

/** Turns the answer of /api/user/<name> into { site, name, avatar, ratings: { blitz: { rating, n } } }. */
export function readPlayer(j) {
  const ratings = {};
  for (const tc of Object.keys(PERF)) { const p = j.perfs?.[tc]; if (p?.games) ratings[tc] = { rating: p.rating, n: p.games }; }
  return { site: 'lichess', name: j.username || j.id, avatar: '', ratings };
}
/** @param {string} username */
export async function fetchPlayer(username, signal) {
  const j = await (await get(`${API}/user/${encodeURIComponent(username.trim())}`, 'application/json', username, signal)).json();
  if (j.disabled || j.closed) throw new SiteError('notfound', 'That Lichess account is closed.');
  return readPlayer(j);
}

/**
 * @param {{ max?: number, tc?: string, onProgress?: (n: number) => void, signal?: AbortSignal }} [opts] tc: only 'bullet', 'blitz' or 'rapid' games
 * @returns {Promise<string>} PGN text of the most recent standard games
 */
export async function fetchRecentGames(username, { max = 50, tc = '', onProgress, signal } = {}) {
  const r = await ask(username, tc ? { max, perfType: PERF[tc] } : { max }, signal);
  if (!r.body?.getReader) return (await r.text()).trim();
  const reader = r.body.getReader(), dec = new TextDecoder(), parts = [];
  for (let n = 0; ;) {
    const { done, value } = await reader.read();
    if (done) break;
    const t = dec.decode(value, { stream: true });
    parts.push(t); n += count(t); onProgress?.(Math.min(n, max));
  }
  return parts.join('').trim();
}
/** Games started since `since` (ms). Used for new-game alerts. */
export async function fetchNewGames(username, since) {
  const text = await (await ask(username, { max: 20, since: Math.round(since) })).text();
  return text.trim() ? text.trim().split(/\n(?=\[Event )/) : [];
}
