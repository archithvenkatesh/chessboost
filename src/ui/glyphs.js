/**
 * Pictograms for the areas of the app (sidebar, tab bar, Home), Pro and the streak, and small signs for levels.
 * They are folded from paper like the knight in the logo: flat facets in the brand's blue, light blue and yellow.
 * Each area has one picture everywhere, so people recognise it at a glance. For small control icons use icons.js.
 */
import { raw } from './dom.js';

const B = '#3b6ff8', D = '#2450d0', L = '#a9c1ff', M = '#82a3fb', Y = '#ffc933', O = '#f0a51c';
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
  // a crown
  pro: f(Y, 'M4 13l10 9L24 7v28H8z') + f(O, 'M44 13l-10 9L24 7v28h16z') + f(Y, 'M8 38h16v4H8z') + f(O, 'M24 38h16v4H24z'),
  // a flame
  flame: f('#ff8a3d', 'M25 3c1 8-13 12.5-13 26a12.5 12.5 0 0 0 12.5 15z') + f('#f2662b', 'M25 3c1 7 12.5 13 12.5 26A12.8 12.8 0 0 1 24.5 44z') + f(Y, 'M24.5 24c.5 4-6 6.5-6 12.200A6.2 6.2 0 0 0 24.5 42c3.4 0 6.2-2.5 6.2-5.8 0-5.2-5.7-8.2-6.2-12.200z'),
};

/** @param {keyof GLYPHS} name */
export const glyph = (name, size = 24) => raw(`<svg class="gl" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">${GLYPHS[name]}</svg>`);

/** League badges: the target from the logo family in the colours of the league (core/board.js), with a paper dart in the middle. The last league has a golden dart. */
const LEAGUE = { 2: ['#f0b27a', '#c9803f', '#8f5324'], 3: ['#eef2f8', '#b4bfcd', '#7d8a9b'], 4: ['#ffe08a', '#ffc21f', '#d18a06'], 5: ['#8fb4ff', '#2f63f5', '#1b3fae'], 6: ['#ff9a9f', '#e5383f', '#a11a26'], 7: ['#7fe3b4', '#17a866', '#0a6e42'], 8: ['#d9f6ff', '#6fd3f5', '#5a7df0'] };
/** A folded paper dart with its tip at 0,0, flying in from the upper right: light, middle and dark side of the paper. */
const dart = ([a, b, c]) => f(a, 'M0 0 8.500-23.500 16-15.500z') + f(c, 'M0 0 16-15.500l3-2.500z') + f(b, 'M0 0 16-15.500l7.500 7z');
const PAPER = ['#fff', '#dfe6f3', '#a8b4c8'], GOLD = ['#ffd75e', '#ffc933', '#d9900f'];
export const leagueBadge = (l, size = 48) => { const [a, b, c] = LEAGUE[l], o = (r, fill) => `<circle cx="21" cy="27" r="${r}" fill="${fill}"/>`; return raw(`<svg class="lgb" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">${o(20, c)}${o(17.5, b)}${o(12.5, a)}${o(7, c)}<g transform="translate(21 27)">${dart(l < 8 ? PAPER : GOLD)}</g></svg>`); };

/**
 * The race of the week as a dartboard: one dart per player, first place in the bullseye, and the fewer points the
 * further out. `rows` are the rows of the league in order, `tint(name)` is the colour a player has in the list.
 */
export function dartboard(rows, tint) {
  const at = (r, deg) => { const t = (deg - 90) * Math.PI / 180; return `${(100 + r * Math.cos(t)).toFixed(1)} ${(100 + r * Math.sin(t)).toFixed(1)}`; };
  const ring = (r1, r2, cols) => Array.from({ length: 20 }, (_, i) => { const s = i * 18 - 9, e = s + 18; return f(cols[i % 2], `M${at(r1, s)}A${r1} ${r1} 0 0 1 ${at(r1, e)}L${at(r2, e)}A${r2} ${r2} 0 0 0 ${at(r2, s)}z`); }).join('');
  const face = `<circle cx="100" cy="100" r="98" fill="#10141b"/>` + ring(88, 80, [B, Y]) + ring(80, 52, ['#28303d', '#dfe6f3']) + ring(52, 45, [B, Y]) + ring(45, 0, ['#28303d', '#dfe6f3']) + `<circle cx="100" cy="100" r="13" fill="${B}"/><circle cx="100" cy="100" r="6.5" fill="${Y}"/>`;
  const top = rows[0]?.points || 1, n = rows.length;
  const darts = rows.map((r, i) => {
    const away = i ? 20 + 60 * (.5 * (1 - r.points / top) + .5 * i / Math.max(1, n - 1)) : 0, t = i * 137.5 * Math.PI / 180;
    const x = 100 + away * Math.cos(t), y = 100 + away * Math.sin(t);
    return { me: r.me, svg: `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${r.me ? 1.5 : 1})"><g class="dt ${r.me ? 'me' : ''}" data-dart="${i}" style="--i:${i}">${dart(r.me ? GOLD : [`color-mix(in srgb, ${tint(r.name)} 62%, #fff)`, tint(r.name), `color-mix(in srgb, ${tint(r.name)} 62%, #000)`])}</g></g>` };
  }).reverse().sort((a, b) => !!a.me - !!b.me);
  return raw(`<svg class="dboard" viewBox="0 0 200 200" aria-hidden="true">${face}${darts.map(d => d.svg).join('')}</svg>`);
}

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
