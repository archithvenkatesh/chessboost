/**
 * Game insights: compares a player's games with the repertoire, move by move.
 * Finds the first move where the player (or the opponent) left the book, groups repeated
 * deviations and summarises results per opening. Pure: give it parsed PGN games and books.
 */
import { Chess } from './engine.js';
import { uci } from './repertoire.js';
import { nameMoves, british } from './names.js';

export const resultFor = (res, color) => res === '1/2-1/2' ? 'D' : res === '*' || !res ? '-' : (res === '1-0') === (color === 'w') ? 'W' : 'L';

/** Readable opening family from Chess.com's ECOUrl or Lichess's Opening header. */
export function openingName(h) {
  if (h.Opening) return british(h.Opening.split(':')[0].trim());
  if (h.ECOUrl) {
    const w = decodeURIComponent(h.ECOUrl.split('/').pop()).replace(/\.\.\..*$/, '').split('-'), out = [];
    for (let i = 0; i < w.length; i++) {
      out.push(w[i]);
      if (/^(Defense|Defence|Game|Opening|Gambit|Attack|System)$/i.test(w[i])) { if (/^(Declined|Accepted)$/i.test(w[i + 1] || '')) out.push(w[i + 1]); break; }
    }
    return british(out.slice(0, 4).join(' ')).replace(/^Caro Kann/, 'Caro-Kann').replace(/^Queens/, 'Queen\u2019s').replace(/^Kings/, 'King\u2019s');
  }
  return h.ECO || 'Unknown opening';
}

/**
 * Time class from a PGN TimeControl header, using Chess.com's thresholds on the estimated game length
 * (base + 40 x increment): bullet under 3 minutes, blitz under 10, rapid above, daily for "1/86400".
 */
export function timeClass(h) {
  const tc = h.TimeControl || '';
  if (!tc || tc === '-') return 'unknown';
  if (tc.includes('/')) return 'daily';
  const [base, inc = 0] = tc.split('+').map(Number);
  const est = base + 40 * inc;
  return est < 180 ? 'bullet' : est < 600 ? 'blitz' : 'rapid';
}

/** The most frequent player name across the games, used when no username is given. */
export function inferUser(games) {
  const cnt = {};
  for (const g of games) for (const n of [g.headers.White, g.headers.Black]) if (n) cnt[n.toLowerCase()] = (cnt[n.toLowerCase()] || 0) + 1;
  return Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
}

/**
 * @param {{headers: object, moves: string[]}[]} games
 * @param {string} user
 * @param {{w: Map, b: Map}} books  From buildBook().
 * @param {object} [names]  makeNames() result: when given, every game gets its full opening name (game.named).
 */
export function analyseGames(games, user, books, names) {
  user = (user || inferUser(games)).toLowerCase();
  const out = { user, games: [], deviations: [], surprises: [], openings: [], bookPlies: 0, leftFirst: 0 };
  const devs = new Map(), surprises = new Map(), openings = new Map();
  for (const g of games) {
    const h = g.headers;
    const color = (h.White || '').toLowerCase() === user ? 'w' : (h.Black || '').toLowerCase() === user ? 'b' : null;
    if (!color) continue;
    const book = books[color], c = new Chess(), sans = [];
    let status = 'none', at = -1, inBook = 0, openingId = null, own = 0, cands = null;
    for (let i = 0; i < g.moves.length && i < 80; i++) {
      const k = c.key(), entries = book.get(k) || [];
      const mv = c.move(g.moves[i]);
      if (!mv) { status = 'error'; break; }
      const hits = entries.filter(e => e.edge.san === mv.san);
      if (hits.length) {
        // Follow the course(s) the game is in: keep only the courses that contain every move so far.
        const ids = new Set(hits.map(e => e.opening.id)), keep = cands ? [...cands].filter(x => ids.has(x)) : [...ids];
        cands = new Set(keep.length ? keep : ids);
        inBook++; openingId = [...cands][0]; sans.push(mv.san);
        if ((i % 2 === 0 ? 'w' : 'b') === color) own++;
        continue;
      }
      at = i;
      if (!entries.length) { status = inBook ? 'end' : 'none'; break; }
      const byUser = (i % 2 === 0 ? 'w' : 'b') === color;
      if (byUser && entries.some(e => e.node.alts?.has(mv.san))) { status = 'alt'; break; }
      // Until you have played two moves of a course, a different move (yours or theirs) just means a different opening.
      if (own < 2) { status = 'other'; break; }
      if (byUser) {
        status = 'you';
        const inCourse = entries.filter(e => e.edge.by === color && (!cands || cands.has(e.opening.id)));
        const expected = [...new Map((inCourse.length ? inCourse : entries.filter(e => e.edge.by === color)).map(e => [e.edge.san, e])).values()];
        const dk = k + '|' + mv.san;
        if (!devs.has(dk)) devs.set(dk, { key: k, color, played: mv.san, uci: uci(mv), ply: i, sans: sans.slice(), expected, games: [], results: { W: 0, D: 0, L: 0 } });
        const d = devs.get(dk); d.games.push(h); const r = resultFor(h.Result, color); if (r in d.results) d.results[r]++;
      } else {
        status = 'them';
        const sk = k + '|' + mv.san;
        if (!surprises.has(sk)) {
          const names = [...new Set(entries.map(e => e.opening.name))];
          surprises.set(sk, { key: k, played: mv.san, ply: i, sans: sans.slice(), color, count: 0, openings: names });
        }
        surprises.get(sk).count++;
      }
      break;
    }
    if (status === 'none' && inBook && inBook === g.moves.length) status = 'end';
    out.bookPlies += inBook; if (status === 'you') out.leftFirst++;
    const nm = names ? nameMoves(names, g.moves) : null;
    const named = nm ? { name: nm.entry.name, family: nm.entry.family, eco: nm.entry.eco, slug: nm.entry.slug, ply: nm.ply } : null;
    const res = resultFor(h.Result, color), on = named ? named.family : openingName(h);
    if (!openings.has(on)) openings.set(on, { name: on, W: 0, D: 0, L: 0, n: 0 });
    const o = openings.get(on); o.n++; if (res in o) o[res]++;
    out.games.push({ headers: h, moves: g.moves, clocks: g.clocks || null, tc: timeClass(h), color, res, status, at, inBook, openingId, opening: on, named, opponent: color === 'w' ? h.Black : h.White });
  }
  out.deviations = [...devs.values()].sort((a, b) => b.games.length - a.games.length || a.ply - b.ply);
  out.surprises = [...surprises.values()].sort((a, b) => b.count - a.count);
  out.openings = [...openings.values()].sort((a, b) => b.n - a.n);
  return out;
}
