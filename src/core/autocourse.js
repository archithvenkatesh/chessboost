/**
 * Database courses: a course for any named opening, built from the opening explorer.
 *   Your moves: among the moves played in at least 4% of games, the one Stockfish rates best for you
 *               (the most popular of those within 0.3 pawns of the best). Other moves that close count as
 *               "other good moves", so the trainer accepts them.
 *   Their moves: the most common replies, up to four at the first branch, fewer deeper.
 * Every note is a fact from the data: how often a move is played, how it scores, Stockfish's score, the name.
 * The result has the same shape as a content/openings/*.json course, plus `generated`, and is marked
 * "From the database, not yet reviewed" in the app.
 */
import { Chess } from './engine.js';
import { lookup, prefetch, meta } from './explorer.js';
import { nameAt, slugify } from './names.js';

const pct = x => `${Math.round(x * 100)}%`;
const pawns = cp => Math.abs(cp) >= 90000 ? (cp > 0 ? 'a forced mate for White' : 'a forced mate for Black') : `${cp > 0 ? '+' : cp < 0 ? '\u2212' : ''}${(Math.abs(cp) / 100).toFixed(1)}`;
const mover = (ply, startTurn) => ((ply % 2 === 0) === (startTurn === 'w')) ? 'w' : 'b';
const label = (fullmove, turn, san) => `${fullmove}${turn === 'w' ? '.' : '...'}${san}`;

export function groupOf(side, first) {
  const g = first === 'e4' ? 'e4' : first === 'd4' ? 'd4' : 'other';
  return side === 'w' ? g : `vs-${g}`;
}
export const courseId = (entry, side) => `db-${entry.slug}-${side}`;

/**
 * @param {object} entry  From names.js (makeNames): { name, eco, moves, slug, family }
 * @param {'w'|'b'} side
 * @param {object} names  makeNames() result, for naming the lines
 * @param {{ plies?: number, maxLines?: number }} opts  plies: how far past the opening's own moves the lines go
 */
export async function generateCourse(entry, side, names, opts = {}) {
  const M = await meta();
  if (!M) throw new Error('no-data');
  const PLIES = opts.plies ?? 12, MAX = opts.maxLines ?? 16, MIN_GAMES = 25;
  const you = side === 'w' ? 'White' : 'Black', them = side === 'w' ? 'Black' : 'White';
  const forYou = cp => side === 'w' ? cp : -cp;

  // The opening's own moves, with what the data says about each.
  const c = new Chess(), intro = [];
  let lastName = '';
  for (const san of entry.moves) {
    const fen = c.fen(), turn = c.turn, ex = await lookup(fen), m = c.move(san);
    if (!m) throw new Error(`illegal move ${san} in ${entry.name}`);
    const mv = ex?.moves.find(x => x.san === m.san), nm = nameAt(names, c.fen());
    const bits = [];
    if (mv) bits.push(ex.moves[0].san === m.san ? `The most played move here (${pct(mv.share)} of games).` : `Played in ${pct(mv.share)} of games here.`);
    if (nm && nm.name !== lastName) { bits.push(`This is the ${nm.name}.`); lastName = nm.name; }
    intro.push({ san: m.san, note: bits.join(' ') || (turn === side ? 'Part of the opening you chose.' : 'The opening\u2019s defining move.') });
  }
  const rootEx = await lookup(c.fen());
  if (!rootEx || rootEx.games < MIN_GAMES) throw new Error('too-rare');

  // Grow the tree one ply at a time; each level's shards are fetched in parallel.
  let frontier = [{ fen: c.fen(), path: intro.slice(), weight: 1, opp: 0, name: lastName }];
  const leaves = [];
  for (let depth = 0; depth < PLIES && frontier.length; depth++) {
    prefetch(frontier.map(f => f.fen));
    const rows = await Promise.all(frontier.map(f => lookup(f.fen)));
    // Children of your candidate moves, for their Stockfish scores.
    const kids = [];
    frontier.forEach((f, i) => { const ex = rows[i], cc = new Chess(f.fen); if (ex && cc.turn === side) for (const m of ex.moves) { const d = new Chess(f.fen); if (d.move(m.san)) kids.push(d.fen()); } });
    prefetch(kids);
    const next = [];
    for (let i = 0; i < frontier.length; i++) {
      const f = frontier[i], ex = rows[i], pos = new Chess(f.fen);
      if (!ex || ex.games < MIN_GAMES || !pos.moves().length) { leaves.push(f); continue; }
      const full = +f.fen.split(' ')[5] || 1;
      if (pos.turn === side) {
        const pick = await chooseMove(f.fen, ex, forYou);
        if (!pick) { leaves.push(f); continue; }
        const d = new Chess(f.fen), m = d.move(pick.san), nm = nameAt(names, d.fen());
        const bits = [];
        if (pick.mv) bits.push(ex.moves[0].san === m.san ? `The most played move here (${pct(pick.mv.share)} of games).` : `Played in ${pct(pick.mv.share)} of games here.`);
        if (ex.best && ex.best === m.san) bits.push('It is also Stockfish\u2019s first choice.');
        else if (pick.cp != null) bits.push(`Stockfish rates the position ${pawns(pick.cp)} after it.`);
        if (pick.mv && pick.mv.n >= 20) bits.push(`${you} scores ${side === 'w' ? pick.mv.white : 100 - pick.mv.white}% after it.`);
        let name = f.name;
        if (nm && nm.name !== f.name) { bits.push(`This is the ${nm.name}.`); name = nm.name; }
        const step = { san: m.san, note: bits.join(' ') };
        if (pick.alts.length) step.alts = pick.alts;
        next.push({ ...f, fen: d.fen(), path: [...f.path, step], name });
      } else {
        const k = f.opp, maxR = k === 0 ? 4 : k === 1 ? 3 : 2, minShare = k === 0 ? 0.08 : k === 1 ? 0.12 : 0.25;
        let replies = ex.moves.filter(m => m.share >= minShare).slice(0, maxR);
        if (!replies.length && ex.moves[0]?.share >= 0.05) replies = [ex.moves[0]];
        if (!replies.length) { leaves.push(f); continue; }
        for (const r of replies) {
          const d = new Chess(f.fen), m = d.move(r.san);
          if (!m) continue;
          const nm = nameAt(names, d.fen()), bits = [];
          bits.push(ex.moves[0].san === m.san ? `${them}\u2019s most common reply (${pct(r.share)} of games).` : `${them} plays this in ${pct(r.share)} of games.`);
          if (r.n >= 20) bits.push(`${you} scores ${side === 'w' ? r.white : 100 - r.white}% after it.`);
          let name = f.name;
          if (nm && nm.name !== f.name) { bits.push(`This is the ${nm.name}.`); name = nm.name; }
          next.push({ fen: d.fen(), path: [...f.path, { san: m.san, note: bits.join(' ') }], weight: f.weight * r.share, opp: k + 1, name, branch: f.branch ?? (replies.length > 1 ? label(full, pos.turn, m.san) : undefined) });
        }
      }
    }
    // Keep the search to the likeliest lines.
    frontier = next.sort((a, b) => b.weight - a.weight).slice(0, MAX * 2);
  }
  leaves.push(...frontier);

  // A line must end with your move, so every line finishes on something you played.
  const lines = [], ids = new Set(), names2 = new Set();
  for (const lf of leaves.sort((a, b) => b.weight - a.weight).slice(0, MAX)) {
    const path = lf.path.slice();
    while (path.length > entry.moves.length && mover(path.length - 1, 'w') !== side) path.pop();
    if (path.length <= entry.moves.length) continue;
    const key = path.map(p => p.san).join(' ');
    if ([...lines].some(l => l.moves.map(p => p.san).join(' ') === key)) continue;
    let nm = lf.name && lf.name !== entry.name ? lf.name.replace(entry.name, '').replace(/^[,:\s]+/, '') || lf.name : '';
    if (!nm) nm = lf.branch ? `Main line, ${lf.branch}` : 'Main line';
    let n = nm, k = 2;
    while (names2.has(n)) n = `${nm} (${k++})`;
    names2.add(n);
    let id = slugify(n) || 'line', j = 2;
    while (ids.has(id)) id = `${slugify(n)}-${j++}`;
    ids.add(id);
    const i = lines.length;
    lines.push({ id, name: n, chapter: i === 0 ? 'Main line' : lf.weight >= 0.08 ? 'Main replies' : 'Sidelines', free: i < 3,
      idea: `Followed for ${Math.ceil(path.length / 2)} moves through the most common replies.`, moves: path });
  }
  if (!lines.length) throw new Error('too-rare');
  const first = entry.moves[0];
  return {
    id: courseId(entry, side), name: entry.name, side, eco: entry.eco, group: groupOf(side, first), family: entry.family,
    level: 'database', styles: [], popularity: 999, intro: entry.moves.length,
    summary: `${entry.name} as ${you}, built from ${rootEx.games.toLocaleString('en-US')} rated Lichess games.`,
    plan: `Built from rated Lichess games (${M.month || 'recent'}, average rating ${M.min} to ${M.max}). Your moves are the strongest of the popular moves according to Stockfish; your opponent's moves are the most common replies. Not yet reviewed by a coach.`,
    ideas: ['Your moves are popular and approved by Stockfish, so they are sound, but no coach has written the explanations yet.', 'Each note says how often a move is played and how it scores in the database.', 'Where two moves are about equally good, both count as correct.'],
    generated: { games: rootEx.games, month: M.month || '', built: new Date().toISOString().slice(0, 10), from: entry.slug },
    lines,
  };
}

/** Your move in a position: see the header. */
async function chooseMove(fen, ex, forYou) {
  const cands = ex.moves.filter(m => m.share >= 0.04 || m.n >= 200);
  const scored = [];
  for (const m of cands) {
    const d = new Chess(fen);
    if (!d.move(m.san)) continue;
    const r = await lookup(d.fen());
    scored.push({ mv: m, san: m.san, cp: r?.cp ?? null, u: r?.cp == null ? null : forYou(r.cp) });
  }
  const withScore = scored.filter(s => s.u != null);
  if (!withScore.length) {
    if (ex.best) { const m = ex.moves.find(x => x.san === ex.best); return { san: ex.best, mv: m, cp: null, alts: [] }; }
    return scored[0] ? { ...scored[0], alts: [] } : null;
  }
  const bestU = Math.max(...withScore.map(s => s.u));
  const good = withScore.filter(s => s.u >= bestU - 30).sort((a, b) => b.mv.n - a.mv.n);
  let pick = good[0];
  // Never follow the crowd into a clear mistake: if the best popular move is far below Stockfish's own move, play that.
  if (ex.cp != null && ex.best && forYou(ex.cp) - bestU > 120 && !good.some(g => g.san === ex.best)) {
    const m = ex.moves.find(x => x.san === ex.best);
    return { san: ex.best, mv: m, cp: ex.cp, alts: [] };
  }
  return { ...pick, alts: good.slice(1).filter(g => g.mv.share >= 0.05).map(g => g.san).slice(0, 3) };
}
