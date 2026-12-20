/** ChessBoost mark: a knight with speed lines, on the accent squircle. Uses currentColor-free fills so it reads on any background. */
import { raw } from './dom.js';

const KNIGHT = 'M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.99-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.99 2.5-3c1 0 1 3 1 3';

export const logo = (cls = 'logo') => raw(`<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#34d27b"/><path d="${KNIGHT}" transform="translate(1 4) scale(.84)" fill="#06140b"/><g stroke="#06140b" stroke-width="3.2" stroke-linecap="round"><path d="M37 17h5"/><path d="M38.5 24h4.5"/><path d="M37 31h5"/></g></svg>`);

export const brand = () => raw(`${logo()}<span>chessboost</span>`);
