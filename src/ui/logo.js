/** ChessDart mark: a knight whose mane is a paper dart. The same drawing is in assets/icon.svg and the app icons. */
import { raw } from './dom.js';

const MARK = '<rect width="48" height="48" rx="11.5" fill="#2458f5"/><g stroke-width=".7" stroke-linejoin="round"><path fill="#fff" stroke="#fff" d="M28.5 6 31.5 12.3C35.2 14.2 37.9 17.2 39.7 21L42.8 27c.5 1 .3 2-.5 2.8l-2.6 2.3c-.9.8-2.1 1-3.2.5L30.8 30.1c-1.1 2.2-.4 4.4 1.3 6.3 1.5 1.7 2.4 3.4 2.6 5.6H14.5L22.3 24.5z"/><path fill="#ffc933" stroke="#ffc933" d="M28.5 6 5.5 21.8 22.3 24.5z"/><path fill="#a9c1ff" stroke="#a9c1ff" d="M5.5 21.8 22.3 24.5 11.8 34z"/></g><path d="M31 18.7l3.8 2.1" stroke="#2458f5" stroke-width="2.6" stroke-linecap="round"/>';

export const logo = (cls = 'logo') => raw(`<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true">${MARK}</svg>`);

export const brand = () => raw(`${logo()}<span>ChessDart</span>`);
