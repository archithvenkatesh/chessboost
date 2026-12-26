/**
 * Lichess public API client (https://lichess.org/api#tag/Games). No key needed for public games.
 * The answer arrives as a stream of PGN, newest game first.
 */
import { SiteError } from './chesscom.js';

const API = 'https://lichess.org/api/games/user';
const TYPES = 'ultraBullet,bullet,blitz,rapid,classical,correspondence'; // standard chess only, no variants

async function ask(username, params, signal) {
  const q = new URLSearchParams({ perfType: TYPES, clocks: 'false', evals: 'false', opening: 'true', ...params });
  let r;
  try { r = await fetch(`${API}/${encodeURIComponent(username.trim())}?${q}`, { headers: { Accept: 'application/x-chess-pgn' }, signal }); }
  catch { throw new SiteError('network', 'Could not reach Lichess.'); }
  if (r.status === 404) throw new SiteError('notfound', `Lichess has no player called ${username}.`);
  if (r.status === 429) throw new SiteError('busy', 'Lichess is busy. Wait a minute and try again.');
  if (!r.ok) throw new SiteError('http', `Lichess answered with status ${r.status}.`);
  return r;
}
const count = pgn => (pgn.match(/^\[Event /gm) || []).length;

/** @returns {Promise<string>} PGN text of the most recent standard games */
export async function fetchRecentGames(username, { max = 50, onProgress, signal } = {}) {
  const r = await ask(username, { max }, signal);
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
