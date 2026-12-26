/** Achievements: worked out from the saved progress, so they never drift. */
import { isStrong } from './srs.js';

const lines = s => Object.keys(s.srs).length;
const strong = s => Object.values(s.srs).filter(isStrong).length;
const days = s => Object.values(s.activity).filter(n => n > 0).length;
const moves = s => Object.values(s.activity).reduce((a, n) => a + n, 0);

export const ACHIEVEMENTS = [
  { id: 'first-line', name: 'First line', desc: 'Learn your first line', icon: 'book', test: s => lines(s) >= 1 },
  { id: 'five-lines', name: 'Getting serious', desc: 'Learn 5 lines', icon: 'layers', test: s => lines(s) >= 5 },
  { id: 'twenty-lines', name: 'Repertoire', desc: 'Learn 20 lines', icon: 'grid', test: s => lines(s) >= 20 },
  { id: 'strong-5', name: 'Locked in', desc: 'Get 5 lines to Strong', icon: 'check', test: s => strong(s) >= 5 },
  { id: 'streak-3', name: 'On a roll', desc: 'Train 3 days in a row', icon: 'flame', test: (s, st) => st >= 3 },
  { id: 'streak-7', name: 'Week streak', desc: 'Train 7 days in a row', icon: 'flame', test: (s, st) => st >= 7 },
  { id: 'days-30', name: 'Regular', desc: 'Train on 30 different days', icon: 'calendar', test: s => days(s) >= 30 },
  { id: 'moves-500', name: '500 moves', desc: 'Play 500 training moves', icon: 'bolt', test: s => moves(s) >= 500 },
  { id: 'repertoire', name: 'Builder', desc: 'Build your repertoire', icon: 'star', test: s => (s.starred || []).length >= 2 },
  { id: 'games', name: 'Self-scout', desc: 'Connect Chess.com or Lichess', icon: 'chart', test: s => !!(s.profile.chesscom || s.profile.lichess) },
  { id: 'account', name: 'Saved', desc: 'Create an account', icon: 'user', test: s => !!s.account },
];

export const unlocked = (s, streak) => ACHIEVEMENTS.filter(a => a.test(s, streak)).map(a => a.id);
