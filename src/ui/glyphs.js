/**
 * Pictograms for the areas of the app (sidebar, tab bar, Home), Pro and the streak, and small signs for levels.
 * They are folded from paper like the knight in the logo: flat facets in the brand's blue, light blue and yellow.
 * Each area has one picture everywhere, so people recognise it at a glance. For small control icons use icons.js.
 */
import { raw } from './dom.js';
import { dartFace } from './dart.js';

const B = '#3b6ff8', D = '#2450d0', L = '#a9c1ff', M = '#82a3fb', Y = '#ffc933', O = '#f0a51c', R = '#ff7350', S = '#dc4a28';
const f = (fill, d) => `<path fill="${fill}" d="${d}"/>`;
export const GLYPHS = {
  // an open book with a bookmark
  learn: f(B, 'M24 14 4 8v28l20 6z') + f(D, 'M24 14 4 8l20 13z') + f(L, 'M24 14l20-6v28l-20 6z') + f(M, 'M24 21 44 8v6L24 27z') + f(Y, 'M31 11.9l7-2.1v18.4l-3.5-3-3.5 5z'),
  // a pawn under the magnifying glass
  games: `<path d="M32 32l10 10" stroke="${O}" stroke-width="7.5" stroke-linecap="round"/><circle cx="20.5" cy="20.5" r="17" fill="${B}"/>` + f(D, 'M8.5 32.500a17 17 0 0 0 24-24z') + `<circle cx="20.5" cy="20.5" r="12.5" fill="${L}"/>` + f(D, 'M20.5 10.800a4 4 0 0 1 2.6 7l1.9 1.300v1.700h-2c.2 2.7 1.1 4.6 3.8 6.600v2.600H14.200v-2.600c2.7-2 3.6-3.9 3.8-6.600h-2v-1.700l1.9-1.300a4 4 0 0 1 2.6-7z'),
  // a paper dart in the bull's eye
  train: `<circle cx="20.5" cy="27.5" r="17" fill="${B}"/><circle cx="20.5" cy="27.5" r="11.4" fill="${L}"/><circle cx="20.5" cy="27.5" r="5.8" fill="${D}"/>` + f(Y, 'M20.5 27.5 29 4l7.5 8z') + f(O, 'M20.5 27.5 36.5 12l3-2.500z') + f(Y, 'M20.5 27.5 36.5 12l7.5 7z'),
  // a podium with a star
  leaderboard: f(L, 'M3 29h14v14H3z') + f(M, 'M31 33h14v10H31z') + f(B, 'M16 21h16v22H16z') + f(D, 'M24 21h8v22h-8z') + f(Y, 'M24 2.500l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.700z') + f(O, 'M24 2.500v13.300l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z'),
  // a folded map with a pin
  explorer: f(B, 'M4 14l13-5v29L4 43z') + f(L, 'M17 9l14 5v29l-14-5z') + f(B, 'M31 14l13-5v29l-13 5z') + f(D, 'M31 14l13-5v5L31 43z') + f(Y, 'M24 31c-5.6-7-8.5-10.7-8.5-15.200a8.5 8.5 0 0 1 8.5-8.500z') + f(O, 'M24 31c5.6-7 8.5-10.7 8.5-15.200A8.5 8.5 0 0 0 24 7.300z') + `<circle cx="24" cy="15.7" r="3.3" fill="${D}"/>`,
  // the areas of the coach's report (ui/coach.js AREA). A present that was left standing
  gift: f(L, 'M24 11l20 6-20 6.500L4 17z') + f(B, 'M6 22.200l18 5.800v17L6 39z') + f(D, 'M42 22.200L24 28v17l18-6z') + f(M, 'M4 17l20 6.500v5L4 22.500z') + f(B, 'M44 17l-20 6.500v5l20-6z') + f(Y, 'M11 19.200l5.500 1.800v21.600L11 40.700z') + f(O, 'M37 19.200L31.500 21v21.600l5.500-1.900z') + f(Y, 'M24 14.500 13.500 3 9.500 11.500z') + f(O, 'M24 14.500 34.500 3l4 8.500z'),
  // two question marks, the chess sign for a blunder
  blunder: f(R, 'M15 3.500h9v41h-9l-11.500-11.500V15z') + f(S, 'M24 3.500h9L44.500 15v18L33 44.500h-9z') + ['', ' transform="translate(13.500)"'].map(t => `<g${t}><path d="M12.600 18.700c.2-3 2-4.700 4.700-4.700 2.800 0 4.700 1.700 4.700 4.300 0 3.400-4.200 3.600-4.200 7.200" fill="none" stroke="#fff" stroke-width="3.700" stroke-linecap="round" stroke-linejoin="round"/><circle cx="17.600" cy="32" r="2.500" fill="#fff"/></g>`).join(''),
  // a cup
  trophy: f(Y, 'M13 9H4.500v6l9 7.500V18l-4.700-4v-.700H13z') + f(O, 'M35 9h8.500v6l-9 7.500V18l4.700-4v-.700H35z') + f(Y, 'M12 4h12v26c-7.500-2.500-12-7.500-12-14z') + f(O, 'M36 4H24v26c7.500-2.500 12-7.500 12-14z') + f(Y, 'M20.500 28H24v9h-3.500z') + f(O, 'M27.500 28H24v9h3.500z') + f(B, 'M13 36h11v8H11z') + f(D, 'M35 36H24v8h13z'),
  // a signpost: which way now?
  sign: f(Y, 'M21 3h3v42h-3z') + f(O, 'M24 3h3v42h-3z') + f(B, 'M8 7h27l8 6.500H8z') + f(D, 'M8 13.500h35L35 20H8z') + f(L, 'M40 23.500H13L5 30h35z') + f(M, 'M40 30H5l8 6.500h27z'),
  // a stopwatch
  clock: f(Y, 'M19.500 2H24v8h-4.500z') + f(O, 'M24 2h4.500v8H24zM37.500 8.500l4 4-4 4-4-4z') + `<circle cx="24" cy="27" r="18" fill="${B}"/>` + f(D, 'M36.700 14.300a18 18 0 0 1-25.400 25.400z') + `<circle cx="24" cy="27" r="12.700" fill="${L}"/><path d="M24 19.500V27l5 4" fill="none" stroke="${D}" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"/>`,
  // a crown
  pro: f(Y, 'M4 13l10 9L24 7v28H8z') + f(O, 'M44 13l-10 9L24 7v28h16z') + f(Y, 'M8 38h16v4H8z') + f(O, 'M24 38h16v4H24z'),
  // a flame
  flame: f('#ff8a3d', 'M25 3c1 8-13 12.5-13 26a12.5 12.5 0 0 0 12.5 15z') + f('#f2662b', 'M25 3c1 7 12.5 13 12.5 26A12.8 12.8 0 0 1 24.5 44z') + f(Y, 'M24.5 24c.5 4-6 6.5-6 12.200A6.2 6.2 0 0 0 24.5 42c3.4 0 6.2-2.5 6.2-5.8 0-5.2-5.7-8.2-6.2-12.200z'),
};

/** @param {keyof GLYPHS | 'coach'} name  'coach' is Dart's face (dart.js) */
export const glyph = (name, size = 24) => name === 'coach' ? dartFace(size) : raw(`<svg class="gl" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">${GLYPHS[name]}</svg>`);

/** League badges: one folded shield in the colour of the league (core/board.js), with a pawn that wears the crown in the last one. */
const SHIELD = { 2: ['#f0b27a', '#c9803f', '#8f5324'], 3: ['#eef2f8', '#b4bfcd', '#7d8a9b'], 4: ['#ffe08a', '#ffc21f', '#d18a06'], 5: ['#8fb4ff', '#2f63f5', '#1b3fae'], 6: ['#ff9a9f', '#e5383f', '#a11a26'], 7: ['#7fe3b4', '#17a866', '#0a6e42'], 8: ['#d9f6ff', '#6fd3f5', '#5a7df0'] };
export const leagueBadge = (l, size = 48) => { const [a, b, c] = SHIELD[l]; return raw(`<svg class="lgb" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">${f(c, 'M24 1.5 43 8v15.500C43 35 35.500 42.500 24 47z') + f(b, 'M24 1.5 5 8v15.500C5 35 12.500 42.500 24 47z') + f(b, 'M24 6.500 38.500 11.400v12c0 8.300-5.400 14-14.500 18z') + f(a, 'M24 6.500 9.500 11.400v12c0 8.300 5.400 14 14.500 18z')}${l < 8 ? f('#fff', 'M24 11.500a5.300 5.300 0 0 0-3.300 9.450L18.500 21v2.600h2.600c-.2 4-1.700 6.600-4.600 8.900V36H24z') + f('#dfe6f3', 'M24 11.500a5.300 5.300 0 0 1 3.300 9.450l2.200.05v2.600h-2.600c.2 4 1.700 6.600 4.600 8.900V36H24z') : f('#fff', 'M13.500 17l5.700 5L24 14v16.500h-8.500zM15.500 32H24v3h-8.500z') + f('#dfe6f3', 'M34.500 17l-5.700 5L24 14v16.500h8.500zM24 32h8.500v3H24z')}</svg>`); };

const LV = { Beginner: 1, Intermediate: 2, Advanced: 3 };
/** Difficulty as three bars, like a signal meter. The word is in the tooltip and for screen readers. */
export const levelBars = level => LV[level] ? raw(`<span class="lvb" role="img" aria-label="${level}" title="${level}">${[1, 2, 3].map(i => `<i class="${i <= LV[level] ? 'on' : ''}"></i>`).join('')}</span>`) : '';

const STAR = 'M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.7L10 14.8l-5.1 2.7 1-5.7-4.1-4 5.7-.8z';
const STAR_T = ['Not learned yet', 'Learned', 'Played from memory', 'Strong'];
/** How well a line is known, as three stars (core/xp.js). The meaning is in the tooltip and for screen readers. */
export const starRow = (n, size = 15) => raw(`<span class="stars" role="img" aria-label="${STAR_T[n]}" title="${STAR_T[n]}">${[1, 2, 3].map(i => `<svg class="${i <= n ? 'on' : ''}" width="${size}" height="${size}" viewBox="0 0 20 20" aria-hidden="true"><path d="${STAR}"/></svg>`).join('')}</span>`);

/** A line's status as one small icon. The word is in the tooltip and for screen readers. */
const ST = {
  new: ['Not learned yet', '<circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="2"/>'],
  learning: ['Learning', '<circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 5.5a4.5 4.5 0 0 1 0 9z" fill="currentColor"/>'],
  strong: ['Strong', '<circle cx="10" cy="10" r="8" fill="currentColor"/><path d="m6.5 10.3 2.4 2.4 4.7-5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'],
  due: ['Due for review', '<circle cx="10" cy="10" r="8" fill="currentColor"/><path d="M10 5.8V10l2.8 1.8" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>'],
  locked: ['Part of Pro', '<path d="M5.5 9h9v7h-9z" fill="currentColor"/><path d="M7.3 9V6.9a2.7 2.7 0 0 1 5.4 0V9" fill="none" stroke="currentColor" stroke-width="1.8"/>'],
};
export const statusIcon = s => raw(`<span class="sti ${s}" role="img" aria-label="${ST[s][0]}" title="${ST[s][0]}"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">${ST[s][1]}</svg></span>`);
