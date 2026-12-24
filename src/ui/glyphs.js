/**
 * Colour pictograms for the four areas of the app (sidebar, tab bar, Home) and for levels.
 * Each area has one glyph and one colour everywhere, so people recognise it at a glance.
 * Solid shapes on a 32px grid. For small control icons use icons.js instead.
 */
import { raw } from './dom.js';

const G = {
  learn: '<path fill="#1fa67e" d="M2.5 7.2C6.8 5 11.4 5.3 15.2 7.9V27.3C11.4 24.9 6.8 24.7 2.5 26.3z"/><path fill="#5fd0ae" d="M29.5 7.2C25.2 5 20.6 5.3 16.8 7.9V27.3C20.6 24.9 25.2 24.7 29.5 26.3z"/><path fill="#fff" opacity=".92" d="M23.15 10.3a2.3 2.3 0 0 0-1.35 4.15c-.8.4-1.3 1.05-1.3 1.95h1.45c-.1 1.7-.85 2.8-1.75 3.6h5.9c-.9-.8-1.65-1.9-1.75-3.6h1.45c0-.9-.5-1.55-1.3-1.95a2.3 2.3 0 0 0-1.35-4.15z"/>',
  train: '<circle cx="14.5" cy="17.5" r="12" fill="#e5533d"/><circle cx="14.5" cy="17.5" r="8.2" fill="#fbeee9"/><circle cx="14.5" cy="17.5" r="4.4" fill="#e5533d"/><path d="M14.5 17.5 24.5 7.5" stroke="#5a3a1c" stroke-width="2" stroke-linecap="round"/><path fill="#f7c04a" d="M23.2 8.8 23.6 4.8 27.2 1.7 27.7 4.3 30.3 4.8 27.2 8.4z"/>',
  games: '<rect x="3" y="17" width="6" height="11" rx="1.6" fill="#4b8fe0"/><rect x="11" y="11" width="6" height="17" rx="1.6" fill="#6aa8f0"/><rect x="19" y="20" width="6" height="8" rx="1.6" fill="#4b8fe0"/><circle cx="21.5" cy="10" r="6" fill="#dcebfd" stroke="#f3f7fd" stroke-width="2.4"/><circle cx="21.5" cy="10" r="6.1" fill="none" stroke="#2f69b3" stroke-width="2.2"/><path d="m26 14.5 4 4" stroke="#2f69b3" stroke-width="3" stroke-linecap="round"/>',
  explorer: '<circle cx="16" cy="16" r="13" fill="#2fa79b"/><circle cx="16" cy="16" r="9.8" fill="#e3f6f3"/><path fill="#e5533d" d="m22.2 9.8-3.9 8.5-4.6-4.6z"/><path fill="#2b5f59" d="m9.8 22.2 3.9-8.5 4.6 4.6z"/><circle cx="16" cy="16" r="1.5" fill="#fff"/>',
};
export const glyph = (name, size = 24) => raw(`<svg class="gl" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true">${G[name]}</svg>`);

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
