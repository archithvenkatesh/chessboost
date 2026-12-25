/**
 * Clay pictograms for the four areas of the app (sidebar, tab bar, Home), Pro and the streak, and small signs for levels.
 * Each area has one picture and one colour everywhere, so people recognise it at a glance.
 * The pictures are assets/glyphs/<name>.webp, our own models, drawn by scripts/build-glyphs.mjs.
 * For small control icons use icons.js instead.
 */
import { raw } from './dom.js';

/** @param {'learn'|'train'|'games'|'explorer'|'pro'|'flame'} name */
export const glyph = (name, size = 24) => raw(`<img class="gl" src="assets/glyphs/${name}.webp" width="${size}" height="${size}" alt="" decoding="sync" draggable="false">`);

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
