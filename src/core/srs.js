/**
 * Spaced repetition for opening lines (Leitner boxes).
 * A clean run moves the card up one box; any slip sends it back to box 1 and makes it due again soon.
 */
export const DAY = 864e5;
export const INTERVALS_DAYS = [0, 1, 3, 7, 16, 35, 80];
export const RETRY_AFTER_MS = 10 * 60e3;
export const STRONG_BOX = 3;

/** @typedef {{ box: number, due: number, reps: number, lapses: number, last: number }} Card */

/** @returns {Card} */
export const newCard = (now = Date.now()) => ({ box: 0, due: now, reps: 0, lapses: 0, last: now });

/** Records one review. @param {Card|undefined} card @param {boolean} clean */
export function review(card, clean, now = Date.now()) {
  const c = { ...(card || newCard(now)) };
  c.reps++; c.last = now;
  if (clean) { c.box = Math.min(c.box + 1, INTERVALS_DAYS.length - 1); c.due = now + INTERVALS_DAYS[c.box] * DAY; }
  else { c.lapses++; c.box = 1; c.due = now + RETRY_AFTER_MS; }
  return c;
}

export const isDue = (card, now = Date.now()) => !!card && card.due <= now;
export const isStrong = card => !!card && card.box >= STRONG_BOX;

/** Days from now until the card is due (0 when due). */
export const dueInDays = (card, now = Date.now()) => card.due <= now ? 0 : Math.floor((card.due - now) / DAY);
