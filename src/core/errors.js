/**
 * Error log: keeps the last 30 uncaught errors and failed promises of this browser in localStorage, so a user
 * can send them from Preferences > Report a problem. Nothing is sent anywhere automatically.
 * To add a hosted error tracker later, forward entries from record() (docs/ARCHITECTURE.md).
 */
const KEY = 'chessboost:errors';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };

export function record(kind, message, stack = '') {
  const list = read();
  list.push({ t: new Date().toISOString(), kind, message: String(message).slice(0, 500), stack: String(stack).split('\n').slice(0, 6).join('\n'), at: location.hash });
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(-30))); } catch { /* storage full */ }
}

export function installErrorLog() {
  addEventListener('error', e => record('error', e.message, e.error?.stack));
  addEventListener('unhandledrejection', e => record('promise', e.reason?.message || e.reason, e.reason?.stack));
}

/** Plain text for a bug report: browser, app state summary and the recent errors. */
export function errorReport() {
  const list = read();
  return [`ChessBoost report ${new Date().toISOString()}`, `Page: ${location.href}`, `Browser: ${navigator.userAgent}`, `Screen: ${innerWidth}x${innerHeight}`,
    `Errors (${list.length}):`, ...list.map(x => `- ${x.t} [${x.kind}] ${x.at} ${x.message}${x.stack ? '\n  ' + x.stack.replace(/\n/g, '\n  ') : ''}`)].join('\n');
}
