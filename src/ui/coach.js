/**
 * Dart, the coach: his picture, his speech bubble, the box that starts him off, and what he says about each area of a
 * report (core/coach.js). Shared by Home, the coach pages and lessons.
 *
 * What he says is worked out from the games and the engine. He never guesses, praises for nothing or predicts a rating.
 */
import * as store from '../core/store.js';
import { explainWrong } from '../core/why.js';
import { describeMove } from '../core/describe.js';
import { moveLabel } from '../core/repertoire.js';
import { cues } from '../core/cues.js';
import { html, raw, plural } from './dom.js';
import { icon } from './icons.js';
import { glyph } from './glyphs.js';
import { arrowFor, ringOn } from './board.js';
import { sanOf } from './fixes.js';

/** @param {'hi'|'look'|'glad'} mood  @param {number} size  Height. Below about 60px use glyph('coach', size), which is drawn for small sizes. */
export const dart = (mood = 'hi', size = 120) => raw(`<img class="dart" src="assets/coach/${mood}.webp" width="${Math.round(size * .72)}" height="${size}" alt="" decoding="sync" draggable="false">`);
/** Dart with a speech bubble. */
export const says = (text, { mood = 'hi', size = 120, cls = '', id = '' } = {}) => html`<div class="says ${cls}" ${id ? raw(`id="${id}"`) : ''}>${dart(mood, size)}<div class="bub"><div class="bub-t">${text}</div></div></div>`;

const games = n => plural(n, 'game');
const met = 'The players you met';
/** Name, picture and words for each area. `self` is how a player would say it, `fact` what the games show, `tip` one habit that helps. */
export const AREA = {
  opening: { name: 'Openings', pic: 'learn', self: 'Worse after ten moves.', short: 'the opening',
    fact: a => a.of ? `After 12 moves you stood worse in ${a.worse} of ${games(a.of)}. ${met}: ${a.worseThem}.` : 'Your games were over before the opening was.',
    tip: 'Learn the first moves of the openings you already play.' },
  blunder: { name: 'Blunders', pic: 'blunder', self: 'I leave pieces hanging.', short: 'big mistakes',
    fact: (a, r) => a.n ? `${plural(a.n, 'big mistake')} in ${games(r.games)}. ${met} made ${a.nThem}.` : `No big mistakes after the opening in ${games(r.games)}. ${met} made ${a.nThem}.`,
    tip: 'Before you move, look at what their last move attacks.' },
  gift: { name: 'Missed chances', pic: 'gift', self: 'They slip, I do not see it.', short: 'missed chances',
    fact: a => a.offered ? `They slipped ${a.offered === 1 ? 'once' : `${a.offered} times`} and you let ${a.missed === 0 ? 'none' : a.missed} go. ${met} let ${a.missedThem} of ${a.offeredThem} go.` : 'They gave you no big chances in these games.',
    tip: 'After each of their moves, ask what it stopped guarding.' },
  ahead: { name: 'Winning positions', pic: 'trophy', self: 'I was winning, then lost.', short: 'won positions that slipped',
    fact: a => a.had ? `You had ${plural(a.had, 'won position')} and won ${a.kept === a.had ? (a.had === 1 ? 'it' : 'all of them') : a.kept || 'none'}. ${met} won ${a.keptThem} of ${a.hadThem}.` : 'You had no clearly won positions in these games.',
    tip: 'Play your own won positions out against the computer.' },
  quiet: { name: 'Quiet positions', pic: 'sign', self: 'No idea what to do.', short: 'quiet positions',
    fact: (a, r) => `${plural(a.n, 'small slip')} in ${games(r.games)}, with nothing special going on. ${met} made ${a.nThem}.`,
    tip: 'Learn the plan of each opening, not only its moves.' },
  clock: { name: 'The clock', pic: 'clock', self: 'I run out of time.', short: 'the clock',
    fact: a => `${a.flags ? `You lost ${games(a.flags)} on time` : 'You lost no games on time'}${a.n ? `, and made ${plural(a.n, 'mistake')} with hardly any time left` : ''}. ${met}: ${a.flagsThem || 'none'} on time, ${plural(a.nThem, 'late mistake')}.`,
    tip: 'Know your first moves by heart and keep the time for later.' },
};
export const areaPic = (k, size = 40) => glyph(AREA[k].pic, size);
export const TIME = { bullet: ['bolt', 'Bullet'], blitz: ['flame', 'Blitz'], rapid: ['clock', 'Rapid'] };
export const SITE = { chesscom: 'Chess.com', lichess: 'Lichess', pgn: 'PGN file', sample: 'Sample games' };

/** What was wrong with a move from a game and what is better: what falls when the board shows it, and how the player stands after. */
export function aboutMove(m) {
  const w = explainWrong(m.fen, m.played, m.bestSan), reply = sanOf(m.after, m.reply), left = m.was - m.cost;
  const stand = left <= .18 ? 'you are losing' : left <= .42 ? 'you are worse' : m.was >= .75 ? 'the win is gone' : left <= .58 ? 'your edge is gone' : 'less of your edge is left';
  const falls = w && (w.kind === 'mate' || w.kind === 'loses') ? `${w.text} ` : '';
  const bad = `${m.gift ? 'Your opponent had just slipped, and this lets them off. ' : ''}${falls}${falls ? `Now ${stand}.` : reply ? `After ${reply} ${stand}.` : `Now ${stand}.`}`;
  const keep = m.was >= .8 ? 'It keeps you winning.' : m.was >= .6 ? 'It keeps you better.' : m.was >= .42 ? 'It keeps the game level.' : 'It holds on.';
  return { bad, good: `${describeMove(m.fen, m.bestSan)} ${/#$/.test(m.bestSan) ? '' : keep}`.trim() };
}
/** "Lost against knightowl88" for a position from a game. */
export const fromGame = m => `${{ W: 'Won', L: 'Lost', D: 'Drew' }[m.res] || 'Played'} against ${m.vs || 'an opponent'}`;

/**
 * Text whose squares and moves are marked, and the same squares and moves as marks for the board, so that a reader sees
 * what each sentence is about. `fen` is the position on the board.
 * @returns {{ text: object, marks: object[] }}
 */
export function pointed(text, fen, max = 3) {
  const { parts, marks } = cues(text, fen, max);
  return { text: html`${parts.map(p => p.cue ? html`<mark class="cue">${p.text}</mark>` : p.text)}`, marks: marks.map(m => m.uci ? arrowFor(m.uci, 'b') : ringOn(m.square, 'b')) };
}

/* ---------- The start box: which site, which player ---------- */

/** Three ways in: a Chess.com name, a Lichess name or a PGN file. `idle` hides the line of links under it. */
export function startBox(site = 'chesscom', value = '') {
  const tab = (k, label) => html`<button type="button" role="radio" data-from="${k}" aria-checked="${site === k}">${label}</button>`;
  return html`<form class="sbox" data-sbox>
    <div class="sb-from" role="radiogroup" aria-label="Where are your games?">${tab('chesscom', SITE.chesscom)}${tab('lichess', SITE.lichess)}${tab('pgn', SITE.pgn)}</div>
    <div class="sb-in">${site === 'pgn'
      ? html`<button type="button" class="sb-drop" data-sb="pick">${icon('upload', 20)} Choose a file, or drop it here</button>`
      : html`<input name="user" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" value="${value}" placeholder="${SITE[site]} username" aria-label="${SITE[site]} username or profile link"><button class="btn primary" type="submit">Read my games ${icon('right', 17)}</button>`}</div>
    <p class="sb-note" aria-live="polite"><span data-sb-msg>No password needed.</span> <button type="button" class="linkbtn" data-sb="sample">Try it with sample games</button></p>
    <input type="file" accept=".pgn,.txt" hidden></form>`;
}

/** "MagnusCarlsen", "@magnuscarlsen" or a profile link all give the username. */
export function cleanName(v) {
  const t = String(v || '').trim();
  const m = /chess\.com\/(?:member|stats\/[a-z]+(?:\/[a-z]+)?|games\/archive)\/([\w-]+)/i.exec(t) || /lichess\.org\/(?:@\/)?([\w-]+)/i.exec(t);
  return (m ? m[1] : t.replace(/^@/, '').replace(/[/?#\s].*$/, '')).trim();
}

/**
 * Wires a start box inside `root`. onStart({ site, name } | { site: 'pgn', text } | { site: 'sample' }) may return a
 * promise; if it fails, the message shows under the box and the button works again. `drops: false` leaves dropped files to the page.
 */
export function bindStartBox(root, onStart, { drops = true } = {}) {
  const q = sel => root.querySelector(sel);
  let site = store.get().profile.lichess && !store.get().profile.chesscom ? 'lichess' : 'chesscom', busy = false;
  const say = (text, bad = false) => { const el = q('[data-sb-msg]'); if (el) { el.textContent = text; el.classList.toggle('err', bad); } };
  const redraw = (value = '') => { q('[data-sbox]').outerHTML = String(startBox(site, value)); };
  const start = async o => {
    if (busy) return;
    busy = true; const b = q('.sbox [type=submit]'); if (b) b.disabled = true;
    say(o.site === 'chesscom' || o.site === 'lichess' ? `Looking you up on ${SITE[o.site]}` : 'Opening the games');
    try { await onStart(o); } catch (e) { say(e.message || 'That did not work. Try again.', true); }
    busy = false; if (b) b.disabled = false;
  };
  const file = f => f && f.text().then(text => start({ site: 'pgn', text }));
  const click = e => {
    const t = e.target.closest('[data-from],[data-sb]'); if (!t || !t.closest('.sbox')) return;
    if (t.dataset.from) { const v = q('.sbox [name=user]')?.value || ''; site = t.dataset.from; redraw(v); q(`[data-from=${site}]`).focus(); }
    if (t.dataset.sb === 'pick') q('.sbox [type=file]').click();
    if (t.dataset.sb === 'sample') start({ site: 'sample' });
  };
  const keys = e => {
    const t = e.target.closest('[data-from]'); if (!t || !/^Arrow(Left|Right)$/.test(e.key)) return;
    const all = [...root.querySelectorAll('.sbox [data-from]')], n = all[(all.indexOf(t) + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length];
    e.preventDefault(); n.click();
  };
  const submit = e => { if (!e.target.matches('.sbox')) return; e.preventDefault(); const name = cleanName(e.target.user?.value); if (!name) { say('Type your username first.', true); return e.target.user.focus(); } start({ site, name }); };
  const change = e => { if (e.target.matches('.sbox [type=file]')) file(e.target.files[0]); };
  const over = e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); };
  const drop = e => { const f = e.dataTransfer?.files?.[0]; if (f) { e.preventDefault(); file(f); } };
  root.addEventListener('click', click); root.addEventListener('keydown', keys); root.addEventListener('submit', submit); root.addEventListener('change', change);
  if (drops) { root.addEventListener('dragover', over); root.addEventListener('drop', drop); }
}
/** Which tab the box opens on, and the name to put in it. */
export const startWith = (s = store.get()) => s.profile.lichess && !s.profile.chesscom ? ['lichess', s.profile.lichess] : ['chesscom', s.profile.chesscom || ''];

/* ---------- Small pictures ---------- */

/** The rating over the games of the report, and the goal as a dashed line. */
export function trend(ratings, goal) {
  if (ratings.length < 3) return '';
  const lo = Math.min(...ratings, goal || Infinity), hi = Math.max(...ratings, goal || 0), pad = Math.max(8, (hi - lo) * .12), Y = v => 86 - (v - lo + pad) / (hi - lo + 2 * pad) * 82, X = i => i / (ratings.length - 1) * 296 + 4;
  const p = ratings.map((r, i) => `${X(i).toFixed(1)},${Y(r).toFixed(1)}`);
  return html`<svg class="trend" viewBox="0 0 304 90" role="img" aria-label="Your rating over these games${goal ? `, and your goal of ${goal}` : ''}">
    ${goal ? html`<line class="goal" x1="4" x2="300" y1="${Y(goal).toFixed(1)}" y2="${Y(goal).toFixed(1)}"/>` : ''}<polyline points="${p.join(' ')}"/><circle cx="${X(ratings.length - 1)}" cy="${Y(ratings.at(-1)).toFixed(1)}" r="5"/></svg>`;
}
/** Points given away: the player's bar, and the opponents' under it. `most` is the longest bar of the report. */
export const versus = (a, most) => html`<span class="vs" role="img" aria-label="You gave away ${a.you} points here, the players you met ${a.them}"><i class="me" style="width:${Math.max(1.5, a.you / most * 100)}%"></i><i class="op" style="width:${Math.max(1.5, a.them / most * 100)}%"></i></span>`;
export const label = m => moveLabel(m.played, m.ply);
