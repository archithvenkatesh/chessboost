/** Stroke icons, 24px grid. Usage: icon('home'). Keep new icons in the same style: 1.75 stroke, round caps. */
import { raw } from './dom.js';

const P = {
  home: 'M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z',
  book: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 11.2a.8.8 0 1 0 0 1.6.8.8 0 0 0 0-1.6z',
  chart: 'M4 20V11M10 20V5M16 20v-6M2.5 20.5h19',
  sliders: 'M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1M15 5v4M9 10v4M17 15v4',
  lock: 'M6 11h12v9.5H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  right: 'M9 6l6 6-6 6',
  down: 'M6 9l6 6 6-6',
  pawn: 'M12 2.5a3.2 3.2 0 0 0-2 5.7c-1.3.7-2.2 1.8-2.2 3.3h8.4c0-1.5-.9-2.6-2.2-3.3a3.2 3.2 0 0 0-2-5.7zM9.2 12.5c-.2 2.8-1.6 4.4-2.9 5.5h11.4c-1.3-1.1-2.7-2.7-2.9-5.5zM5 19h14v2.5H5z',
  first: 'M17 6l-6 6 6 6M7 6v12',
  last: 'M7 6l6 6-6 6M17 6v12',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7',
  sort: 'M7 4v16M4 7l3-3 3 3M17 20V4M14 17l3 3 3-3',
  shuffle: 'M3.5 7h3.2c2 0 3.2 1 4.3 2.7l2 3.3c1.1 1.8 2.3 2.8 4.3 2.8h3.2M17.5 13.5l3 2.3-3 2.4M3.5 17h3.2c1.4 0 2.4-.5 3.2-1.4M13.3 8.4c.9-.9 1.9-1.4 3.2-1.4h4M17.5 4.6l3 2.4-3 2.3',
  check2: 'M4 12.5l4.5 4.5L20 6',
  calendar: 'M4.5 6.5h15v13h-15zM4.5 10.5h15M8.5 4v4M15.5 4v4',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  file: 'M6 3.5h8l4 4v13H6zM14 3.5v4h4M9 13h6M9 16.5h6',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z',
  left: 'M15 6l-6 6 6 6',
  bolt: 'M13 2.5 4.5 13.5H11l-1 8 8.5-11H12z',
  refresh: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4v4.5H15',
  bulb: 'M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.1V16h5v-.1c0-.8.4-1.6 1.1-2.1A6 6 0 0 0 12 3z',
  flip: 'M7 4v16M4 17l3 3 3-3M17 20V4M14 7l3-3 3 3',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM20 20l-4.8-4.8',
  x: 'M6 6l12 12M18 6 6 18',
  flame: 'M12 3c.8 3.6 5 5.2 5 10a5 5 0 0 1-10 0c0-2.4 1.3-3.6 2-5 .6 1.4 1.4 2 2 2-.2-2.6 0-4.6 1-7z',
  upload: 'M12 15.5V4M7.5 8.5 12 4l4.5 4.5M4 20h16',
  crown: 'M3.5 8.5 8 12l4-6.5 4 6.5 4.5-3.5L19 18.5H5z',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  play: 'M8 5.5v13l10.5-6.5z',
  layers: 'M12 3 2.5 8l9.5 5 9.5-5zM2.5 13l9.5 5 9.5-5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0',
  clock: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2',
  alert: 'M12 3.5 2.5 20h19zM12 10v4.5M12 17.5h.01',
};

const FILLED = new Set(['pawn']); // solid glyphs; everything else is a stroke icon
export const icon = (name, size = 20) =>
  raw(`<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${FILLED.has(name) ? 'currentColor' : 'none'}" stroke="${FILLED.has(name) ? 'none' : 'currentColor'}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[name] || ''}"/></svg>`);
