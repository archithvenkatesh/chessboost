/** Pieces of the leaderboard that Home shows too: a player's picture, a row, and "This week". */
import * as store from '../core/store.js';
import * as cloud from '../core/cloud.js';
import * as board from '../core/board.js';
import { rankOf } from '../core/xp.js';
import { html, mount } from './dom.js';
import { icon } from './icons.js';
import { leagueBadge } from './glyphs.js';
import { pieceSrc } from './pieces.js';
import { staticBoard } from './board.js';
import { allBuilt, introFen } from '../app.js';

const TINTS = 8;
const tint = name => [...String(name)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7) % TINTS;
/** The piece of the player's level on a colour that belongs to the name, so people are easy to tell apart. */
export const face = ({ name, level }) => { const { piece, rank } = rankOf(level); return html`<span class="lb-face t${tint(name)}" title="Level ${level}, ${rank}"><img src="${pieceSrc(piece)}" alt=""></span>`; };
/** Shown wherever bots are listed. Their rows look like any other, so this line must stay with the list. */
export const botNote = rows => (rows.some(r => r.bot) ? html`<p class="lb-note">Practice bots fill the free places until more people join.</p>` : '');
export const player = r => html`<li class="lb-row ${r.me ? 'me' : ''}"><span class="lb-n n${r.place}">${r.place}</span>${face(r)}<span class="lb-name"><b>${r.name}</b></span>${r.streak > 1 ? html`<span class="lb-st" title="${r.streak}-day streak">${icon('flame', 15)}${r.streak}</span>` : ''}<span class="lb-p">${r.points}<small>XP</small></span></li>`;

let seen = null; // the last answer, so coming back to Home shows it at once
/** "This week" on Home: the league and the opening of the week. The cards keep their size, so nothing moves when the league arrives. */
export function thisWeek(root) {
  const o = board.openingOfTheWeek(allBuilt());
  const draw = b => {
    const l = b?.league || store.get().board?.league || board.FIRST, up = l < board.LAST;
    mount(root, html`<h2 class="h2">This week</h2><div class="tw">
      <a class="tw-l" href="#leaderboard"><span class="tw-t">${leagueBadge(l, 64)}<span><b>${board.leagueName(l)} League</b><small>${b ? board.timeLeft(b.ends) : up ? 'A new race every week' : 'The highest league'}</small></span></span>
        <ol class="tw-top">${b ? b.rows.slice(0, 3).map(player) : ''}</ol>${b ? botNote(b.rows) : ''}
        <span class="btn full">${b?.player ? 'See the league' : 'Join the race'} ${icon('right', 16)}</span></a>
      <a class="tw-o" href="#opening-${o.opening.id}">${staticBoard(introFen(o), o.opening.side)}<span class="tw-ot"><small>Opening of the week</small><b>${o.opening.name}</b><span class="btn primary">${icon('play', 16)} Learn it</span></span></a></div>`);
  };
  draw(seen);
  if (cloud.enabled()) board.load().then(b => { seen = b; if (root.isConnected) draw(b); }).catch(() => { /* offline: the cards stay as they are */ });
}
