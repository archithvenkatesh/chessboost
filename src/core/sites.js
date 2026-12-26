/**
 * The chess site a player has connected: Chess.com or Lichess, one at a time. The username is kept in
 * state.profile.chesscom or state.profile.lichess; everything else asks linked().
 */
import * as store from './store.js';
import * as chesscom from './chesscom.js';
import * as lichess from './lichess.js';

export const SITES = {
  chesscom: { name: 'Chess.com', api: chesscom },
  lichess: { name: 'Lichess', api: lichess },
};
/** @returns {{ site: 'chesscom'|'lichess', user: string, name: string, api: object } | null} */
export function linked(s = store.get()) {
  const site = s.profile.lichess ? 'lichess' : s.profile.chesscom ? 'chesscom' : null;
  return site && { site, user: s.profile[site], ...SITES[site] };
}

/** "MagnusCarlsen", "@magnuscarlsen" or a profile link give the username, and a link also tells the site. */
export function readUser(v, site = 'chesscom') {
  const t = String(v || '').trim();
  const cc = /chess\.com\/(?:member|stats\/[a-z]+(?:\/[a-z]+)?|games\/archive)\/([A-Za-z0-9_-]+)/i.exec(t), li = /lichess\.org\/(?:@\/)?([A-Za-z0-9_-]+)/i.exec(t);
  return { site: cc ? 'chesscom' : li ? 'lichess' : site, user: cc?.[1] || li?.[1] || t.replace(/^@/, '').replace(/[/?#].*$/, '').trim() };
}

/** Connects a player, or disconnects with an empty name. Returns whether anything changed. `avatar`: when it is known already. */
export function connect(site, user, avatar = '') {
  const now = linked();
  if ((now?.user || '') === user && (!user || now.site === site)) return false;
  store.update(s => { s.profile.chesscom = site === 'chesscom' ? user : ''; s.profile.lichess = site === 'lichess' ? user : ''; s.profile.avatar = avatar; s.gamesSeen = 0; });
  if (user && !avatar) fetchAvatar();
  return true;
}
export const disconnect = () => connect('chesscom', '');

/** Loads the Chess.com avatar once. Lichess has no avatars. Fails quietly (sandboxed previews block the request). */
export async function fetchAvatar() {
  const p = linked();
  if (p?.site !== 'chesscom') return;
  try {
    const r = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(p.user.toLowerCase())}`);
    if (!r.ok) return;
    const j = await r.json();
    if (j.avatar && linked()?.user === p.user) store.update(x => { x.profile.avatar = j.avatar; });
  } catch { /* offline or blocked: keep the initial */ }
}
