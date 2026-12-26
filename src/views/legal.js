/**
 * #credits, #privacy, #terms and #leagues. Plain pages in the app's style.
 * The privacy and terms text is a starting point written for how the app works today; have it reviewed
 * before charging money (docs/ROADMAP.md).
 */
import { BILLING, CONTACT } from '../config.js';
import { html, mount } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import * as cloud from '../core/cloud.js';

const UPDATED = '26 December 2026';

const CREDITS = [
  ['Opening names', 'Lichess chess-openings list', 'CC0 1.0', 'https://github.com/lichess-org/chess-openings'],
  ['Explorer statistics', 'Rated games from the Lichess open database', 'CC0 1.0', 'https://database.lichess.org/'],
  ['Engine', 'Stockfish 17.1 by the Stockfish developers, WebAssembly build by Nathan Rugg. Runs as a separate program in your browser; its source code is linked here.', 'GPL-3.0', 'https://github.com/nmrugg/stockfish.js'],
  ['Pieces: Classic', 'cburnett, by Colin M.L. Burnett', 'BSD / GPL / GFDL', 'https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces'],
  ['Pieces: Shaded and Ornate', 'Celtic and Fantasy, by Maurizio Monge', 'MIT', 'https://github.com/maurimo/chess-art'],
  ['Pieces: Paper', 'Papercut, by Nikolay Anzarov', 'CC BY 4.0', 'https://github.com/lichess-org/lila/tree/master/public/piece/papercut'],
  ['Logos of other services', 'Simple Icons. The names and logos belong to their owners; ChessDart is not connected to or endorsed by them', 'CC0 1.0', 'https://github.com/simple-icons/simple-icons'],
  ['Lichess games', 'Lichess API (read only, your public games)', 'Lichess terms', 'https://lichess.org/api'],
  ['Chess.com games', 'Chess.com public API (read only, your public games)', 'Chess.com terms', 'https://www.chess.com/news/view/published-data-api'],
];

export function legalView(root, page) {
  const body = page === 'credits' ? credits() : page === 'privacy' ? privacy() : page === 'leagues' ? leagues() : terms();
  mount(root, html`<div class="page legal">
    <nav class="ftabs" aria-label="About ChessDart"><a href="#credits" ${page === 'credits' ? 'aria-current' : ''}>Credits</a><a href="#privacy" ${page === 'privacy' ? 'aria-current' : ''}>Privacy</a><a href="#terms" ${page === 'terms' ? 'aria-current' : ''}>Terms</a><a href="#leagues" ${page === 'leagues' ? 'aria-current' : ''}>Leagues</a></nav>
    ${body}
  </div>`);
}

const credits = () => html`<h1 class="h1">Credits and licences</h1>
  <p class="muted">ChessDart is built on open data and open source software. Thank you to everyone below.</p>
  <div class="credit-list">${CREDITS.map(([what, who, lic, url]) => html`<a class="credit" href="${url}" target="_blank" rel="noopener"><span><b>${what}</b><small>${who}</small></span><span class="tag">${lic}</span>${icon('link', 14)}</a>`)}</div>
  <p class="muted small">Course explanations are written for ChessDart and checked with Stockfish.</p>`;

const privacy = () => html`<h1 class="h1">Privacy</h1><p class="muted small">Last updated ${UPDATED}</p>
  <h2 class="h3">What stays in your browser</h2>
  <p>Your progress (lines learned, review schedule, streak, settings, starred openings and the courses you build) is saved in this browser's local storage. ${cloud.enabled() ? '' : 'Nothing is sent to us.'}</p>
  ${cloud.enabled() ? html`<h2 class="h3">If you create an account</h2>
  <p>We store your email address, your name and a copy of your progress so it appears on every device you use. Sign-in is handled by Supabase; your password is sent to it over an encrypted connection and is never stored by the app itself. If you continue with Google, we receive your name and email address from Google and nothing else. You can delete your account and everything saved with it at any time in Preferences.</p>` : ''}
  ${cloud.enabled() ? html`<h2 class="h3">Leaderboard</h2>
  <p>The leaderboard is optional. If you join, everyone can see the name you choose, your points of the week, your league, level and streak, and the achievements you post. Your email address is never shown. Leaving the leaderboard or deleting your account removes all of it.</p>` : ''}
  <h2 class="h3">Chess.com and Lichess games</h2>
  <p>When you enter a Chess.com or Lichess username, your browser downloads that player's public games straight from that site and analyses them on your device. The username is saved in this browser so My games can load them again.</p>
  <h2 class="h3">Explorer and engine</h2>
  <p>Explorer statistics and the Stockfish engine are files served with the app; looking up a position does not send it to anyone.</p>
  ${BILLING.on ? html`<h2 class="h3">Payments</h2><p>Stripe handles payments and receives your email address and card details. We store which plan you have and when it renews.</p>` : ''}
  <h2 class="h3">Cookies and tracking</h2>
  <p>ChessDart uses no advertising and no tracking cookies. We count daily totals, such as visits and finished lines. These totals hold no names, accounts or addresses, and browsers that ask not to be tracked are left out. Errors are kept on your device until you choose to send them from Preferences.</p>
  <h2 class="h3">Contact</h2><p>Questions: ${CONTACT ? html`<a href="mailto:${CONTACT}">${CONTACT}</a>` : html`open an issue at <a href="https://github.com/archithvenkatesh/chessboost/issues" target="_blank" rel="noopener">github.com/archithvenkatesh/chessboost</a>. Issues are public, so leave out personal details`}.</p>`;

/** The one place that tells visitors about the bots, linked from the leaderboard. Keep it true and easy to find. */
const leagues = () => html`<h1 class="h1">How leagues work</h1>
  <h2 class="h3">A new race every week</h2>
  <p>Each week starts on Monday. You earn points by learning and training lines, and everyone in your league is ranked by the points of that week.</p>
  <h2 class="h3">Moving up and down</h2>
  <p>There are seven leagues, from Bronze to Diamond. The best players of the week move up if they have at least 50 points, and the last few move down. A week you do not play never moves you down.</p>
  <h2 class="h3">Who you play against</h2>
  <p>A league has at least 15 places. Real players come first, and practice bots run by ChessDart fill the places that are still free, with usernames and points of their own. They are not marked in the list. As more people join, the bots leave.</p>
  <p><a class="btn primary" href="#leaderboard">Back to the leaderboard</a></p>`;

const terms = () => html`<h1 class="h1">Terms of use</h1><p class="muted small">Last updated ${UPDATED}</p>
  <p>ChessDart is a chess training app. By using it you agree to these terms.</p>
  <h2 class="h3">Using the app</h2>
  <p>You may use the free courses for personal training. Do not copy course content in bulk, resell it or use the app to cheat in games that are in progress.</p>
  <h2 class="h3">Pro</h2>
  <p>Pro unlocks every line and sideline. Prices, billing periods and cancellation are shown before you pay. ${BILLING.on ? 'Payments are handled by Stripe; we never see your card number. The plan renews until you cancel it on the Pro page.' : 'Pro is free at the moment. If that changes, nobody is charged without choosing a plan first.'}</p>
  <h2 class="h3">Leaderboard</h2>
  <p>Choose a name that is fit for everyone and is not somebody else's. We may remove names, points or posts that are rude or were not earned by training. Practice bots fill places that are free; see <a href="#leagues">how leagues work</a>.</p>
  <h2 class="h3">Accuracy</h2>
  <p>Courses are written and checked carefully, and database courses come from real game statistics and Stockfish, but chess analysis can contain mistakes. The app is provided as it is, without warranty.</p>
  <h2 class="h3">Open source parts</h2>
  <p>Stockfish is free software under the GNU GPL version 3; see Credits for its source. Opening names and game statistics come from Lichess under CC0.</p>`;
