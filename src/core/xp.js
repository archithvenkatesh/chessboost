/**
 * Points (XP), levels and stars. Pure: works on the saved state, stores nothing itself.
 * Points are kept per day (`state.xp`), like activity, so two synced devices never count a day twice.
 */
import { isStrong } from './srs.js';

export const DAILY_XP = 50;
export const XP = { learn: 10, relearn: 5, clean: 20, slips: 10 };

/** Points for one finished line. */
export const lineXp = ({ mode, clean, fresh = true }) => mode === 'learn' ? (fresh ? XP.learn : XP.relearn) : clean ? XP.clean : XP.slips;

export const totalXp = s => Object.values(s.xp || {}).reduce((a, n) => a + n, 0);
export const xpOn = (s, day) => (s.xp || {})[day] || 0;

/** Points needed to reach a level: 0, 50, 150, 300, 500, ... Each level takes 50 more than the one before. */
export const levelStart = n => 25 * n * (n - 1);
const RANKS = [[20, 'King', 'K'], [15, 'Queen', 'Q'], [10, 'Rook', 'R'], [6, 'Bishop', 'B'], [3, 'Knight', 'N'], [1, 'Pawn', 'P']];

/** The rank of a level: { rank: 'Knight', piece: 'N' } */
export const rankOf = level => { const [, rank, piece] = RANKS.find(([from]) => level >= from); return { rank, piece }; };

/** @returns {{ level: number, rank: string, piece: string, pct: number, left: number }} */
export function levelOf(xp) {
  let level = 1;
  while (xp >= levelStart(level + 1)) level++;
  const { rank, piece } = rankOf(level);
  const a = levelStart(level), b = levelStart(level + 1);
  return { level, rank, piece, pct: Math.round((xp - a) / (b - a) * 100), left: b - xp };
}

/** Stars of a line: 0 not learned, 1 learned, 2 played from memory without a slip, 3 strong. */
export function stars(card) {
  if (!card) return 0;
  if (isStrong(card)) return 3;
  return card.box >= 1 && card.reps > card.lapses ? 2 : 1;
}
