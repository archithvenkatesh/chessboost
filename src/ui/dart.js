/**
 * Dart, the coach: the knight of the logo with a cap and a whistle, folded from the same paper as the pictograms
 * (glyphs.js). His mane is the paper dart. Drawn here as SVG, so he is there at once and sharp at any size.
 * His coat comes from the theme (`--coat-1` to `--coat-4` in tokens.css): white on dark pages, light blue on white ones.
 */
import { raw } from './dom.js';

const B = '#3b6ff8', H = '#5a86fb', D = '#2450d0', Y = '#ffc933', O = '#f0a51c', R = '#ff7350', S = '#dc4a28', INK = '#141b33';
const [A1, A2, A3, A4] = [1, 2, 3, 4].map(n => `var(--coat-${n})`);
const f = (fill, d) => `<path fill="${fill}" stroke="${fill}" d="${d}"/>`; // the thin edge closes the gaps between the folds
const eye = (x, y, rx, ry) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${INK}"/>`;
const line = (d, w) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const glint = d => `<path fill="#fff" d="${d}"/>`;

const MANE = f(Y, 'M58 132 8 178l39 12z') + f(O, 'M47 190 8 178l28 58z');
const BASE = f(B, 'M44 306 17 323l10 22 70 9-4-48z') + f(H, 'M93 306l4 48h70l4-48z') + f(D, 'M171 306l-4 48 66-9 10-23-27-17z') + f(Y, 'M58 282l-17 13 11 14 84 7v-36z') + f(O, 'M136 280v36l76-8 10-15-16-14z');
const NECK = f(A3, 'M62 176l-4 109 58 8-4-103z') + f(A2, 'M112 190l4 103 56-2-4-81z') + f(A3, 'M168 210l4 81 34-9-10-72z') + `<path d="M59 236l27 32 60 20M178 280l25-18" fill="none" stroke="${B}" stroke-width="7"/>`;
const HEAD = f(A1, 'M66 32 52 104l28-10z') + f(A4, 'M66 32l14 62 18-6z') + f(A1, 'M190 20l-36 58 24 6z') + f(A4, 'M190 20l-12 64 19 10z') // ears
  + f(A2, 'M47 128l2 40 13 30 30 18 22 2-10-98z') + f(A1, 'M104 120l10 98 36 8 60-36-1-40-9-44z') // cheek and face
  + f(A2, 'M137 192l23-24 8 70-22-10z') + f('var(--coat-0)', 'M160 168l40-5 12 65-44 10z') + f(A3, 'M200 163l23 19 4 26-15 20z') // muzzle
  + f(Y, 'M18 131l29-14 15 16-33 15z') + f(D, 'M37 126l12-28 26-26 21 56-36 7z') + f(B, 'M75 72l36-16 35 2 6 62-56 8z') + f(H, 'M146 58l38 18 23 31-15 8-40 5z') + f(Y, 'M99 59l12-14 13 12z'); // cap, worn backwards
const WHISTLE = f(R, 'M146 284l14-10 14 3 4 7 33 5-3 14-28-2-8 11-15 2-11-10z') + f(S, 'M146 304l11 10 15-2 8-11 28 2 3-14-35 7z') + eye(162, 294, 6.5, 6.5);
/** What his face shows. `hi`: friendly. `look`: he is reading, through his magnifying glass. `glad`: something went well. */
const MOOD = {
  hi: f(O, 'M100 131l18-9 23 2-2 7-20-1-15 8z') + f(O, 'M181 121l17-5 5 5-19 6z') + eye(131, 157, 19.5, 22) + glint('M119 150l8-9 9 5-3 10-10 2zM137 167l6-3 1 6-5 2z') + eye(194, 149, 9.5, 17) + glint('M188 143l5-7 5 5-3 8-5 1z')
    + eye(172, 195, 6, 7) + eye(205, 189, 4.5, 6.5) + line('M172 213Q191 228 211 207', 6),
  look: f(O, 'M181 119l17-6 6 5-20 7z') + `<circle cx="129" cy="157" r="35" fill="#cfdcff"/>` + eye(130, 158, 22, 25) + glint('M116 150l9-10 10 6-3 11-11 2zM137 169l7-3 1 7-6 2z') + f(Y, 'M96 178l10 12-34 42-12-10z') + f(O, 'M106 190l6 7-32 41-8-6z')
    + `<circle cx="129" cy="157" r="36" fill="none" stroke="${B}" stroke-width="10"/><path d="M154 131a36 36 0 0 1-51 51" fill="none" stroke="${D}" stroke-width="10"/>` + eye(195, 149, 9.5, 17) + glint('M190 144l5-7 5 5-3 8-5 1z') + eye(174, 197, 5.5, 6.5) + eye(205, 189, 4.5, 6.5) + line('M181 219Q193 222 205 212', 6),
  glad: f(O, 'M100 127l18-10 24 2-2 7-21-1-15 9z') + f(O, 'M181 117l17-6 6 5-20 7z') + line('M113 163Q130 137 149 160', 7) + line('M185 155Q194 133 204 151', 6.5)
    + eye(172, 192, 6, 7) + eye(205, 186, 4.5, 6.5) + `<path d="M168 206l44-7-6 23-16 10-14-7z" fill="${INK}" stroke="${INK}" stroke-width="5"/>` + f(R, 'M179 222l12-6 13 2-4 6-10 5z'),
};

/** All of him, standing on his base. @param {'hi'|'look'|'glad'} mood @param {number} size height */
export const dart = (mood = 'hi', size = 120) => raw(`<svg class="dart" width="${Math.round(size * .72)}" height="${size}" viewBox="0 0 259 360" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">${MANE}${BASE}${NECK}${HEAD}<g class="dart-f">${MOOD[mood]}</g>${WHISTLE}</svg>`);
/** His face alone, for the menu, a lesson and other small places. */
export const dartFace = (size = 34, mood = 'hi') => raw(`<svg class="gl" width="${size}" height="${size}" viewBox="4 14 232 232" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">${MANE}${f(A3, 'M62 176v50l50 6v-42z')}${f(A2, 'M112 190v42l58-2-2-20z')}${f(A3, 'M168 210l2 20 30-6-4-20z')}${f(Y, 'M56 222l-6 20h84v-13z')}${f(O, 'M134 229v13h76l-8-20z')}${HEAD}<g class="dart-f">${MOOD[mood]}</g></svg>`);
/** Changes his face where he stands. */
export const feel = (el, mood) => { const g = el?.querySelector('.dart-f'); if (g) g.innerHTML = MOOD[mood]; };
