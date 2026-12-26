/**
 * #leaderboard: the weekly ranking, told as a chessboard (core/board.js), and #leaderboard-achievements: your medals to
 * share, with what other players have posted. Posts are only known achievements, never free text.
 */
import * as store from '../core/store.js';
import * as cloud from '../core/cloud.js';
import * as board from '../core/board.js';
import { XP, totalXp, levelOf, rankOf } from '../core/xp.js';
import { ACHIEVEMENTS, unlocked } from '../core/achievements.js';
import { html, mount, on, $ } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { glyph } from '../ui/glyphs.js';
import { pieceSrc } from '../ui/pieces.js';
import { openShare } from '../ui/share.js';
import { toast } from '../ui/toast.js';
import { openAuth } from './auth.js';

const { ordinal, FIRST_RANK, LAST_RANK } = board;
const face = level => { const { piece, rank } = rankOf(level); return html`<span class="lb-face" title="Level ${level}, ${rank}"><img src="${pieceSrc(piece)}" alt=""></span>`; };
const medal = id => ACHIEVEMENTS.find(a => a.id === id);
const ago = t => { const m = Math.max(0, Date.now() - Date.parse(t)) / 6e4; return m < 60 ? 'Just now' : m < 1440 ? `${Math.floor(m / 60)} h ago` : m < 2880 ? 'Yesterday' : `${Math.floor(m / 1440)} days ago`; };
const HOW = [[XP.learn, 'Learn a new line'], [XP.clean, 'Play a line from memory without a slip'], [XP.slips, 'Finish it with a few slips'], [XP.relearn, 'Go through a line again']];

export function leaderboardView(root, tab = 'week') {
  let B = null, error = null, look = null, alive = true, hopped = false;
  const awards = tab === 'achievements';
  mount(root, html`<div class="page lb">
    <header class="lb-head">${glyph('leaderboard', 56)}<div><h1 class="h1">Leaderboard</h1><p class="muted">Every week the best players climb one rank. Reach the 8th and your pawn becomes a queen.</p></div></header>
    <nav class="ftabs" aria-label="Leaderboard"><a href="#leaderboard" ${awards ? '' : 'aria-current="page"'}>This week</a><a href="#leaderboard-achievements" ${awards ? 'aria-current="page"' : ''}>Achievements</a></nav>
    <div id="lbx"></div></div>`);
  const out = $('#lbx', root);

  const me = () => { const s = store.get(); return { name: B?.player?.name || s.board?.name || '', points: board.weekPoints(s), level: levelOf(totalXp(s)).level, streak: store.streak(s) }; };
  const joinBox = () => {
    if (B?.player || error) return '';
    const s = store.get();
    if (!cloud.user()) return html`<section class="lb-join"><h2 class="h3">Take your place</h2><p>Create a free account to join. The points you have this week come with you.</p><button class="btn lg full" data-act="signup">Create free account</button><button class="linkbtn" data-act="login">I have an account</button></section>`;
    const first = (s.profile.chesscom || (s.account?.name || '').split(' ')[0]).replace(/[^A-Za-z0-9 _.-]/g, '').slice(0, 20);
    return html`<section class="lb-join"><h2 class="h3">Take your place</h2><form id="lbj"><label class="fld"><span>Your name on the board</span><input name="n" maxlength="20" value="${first}" autocomplete="nickname" spellcheck="false" required></label><p class="lb-err" id="lberr" aria-live="polite"></p>
      <button class="btn lg full">Join the leaderboard</button></form><p class="small">Everyone can see your name, points, level, streak and the achievements you post. You can leave at any time.</p></section>`;
  };

  const track = l => html`<div class="lb-track ${hopped ? '' : 'hop'}" role="group" aria-label="Ranks">${Array.from({ length: LAST_RANK - FIRST_RANK + 1 }, (_, i) => i + FIRST_RANK).map(n => {
    const mine = (B?.player?.league || FIRST_RANK) === n;
    return html`<button class="${n % 2 ? 'd' : 'l'} ${mine ? 'mine' : ''}" data-league="${n}" aria-pressed="${n === l}" aria-label="${ordinal(n)} rank${mine ? ', your rank' : ''}"><i>${n}</i>${mine ? html`<img src="${pieceSrc(n === LAST_RANK ? 'Q' : 'P')}" alt="">` : n === LAST_RANK ? html`<img class="goal" src="${pieceSrc('Q')}" alt="">` : ''}</button>`;
  })}</div>`;
  const row = r => html`<li class="lb-row ${r.me ? 'me' : ''}"><span class="lb-n">${r.place}</span>${face(r.level)}<b>${r.name}</b>${r.streak > 1 ? html`<span class="lb-st" title="${r.streak}-day streak">${icon('flame', 15)}${r.streak}</span>` : ''}<span class="lb-p">${r.points}<small>XP</small></span></li>`;
  const podium = top => html`<div class="lb-pod">${[top[1], top[0], top[2]].map((r, i) => html`<div class="p${[2, 1, 3][i]} ${r.me ? 'me' : ''}">${face(r.level)}<b>${r.name}</b><small>${r.points} XP</small><span class="lb-step">${r.place}</span></div>`)}</div>`;

  function week() {
    if (error) return html`<div class="lb-grid"><section class="lb-main"><div class="lb-empty">${glyph('leaderboard', 72)}<h2 class="h2">${error === 'soon' ? 'The first week starts soon' : 'The leaderboard did not load'}</h2><p class="muted">${error === 'soon' ? 'Points you earn now already count.' : 'Check your connection and try again.'}</p>${error === 'soon' ? html`<a class="btn primary lg" href="#home">Learn a line</a>` : html`<button class="btn primary lg" data-act="retry">Try again</button>`}</div></section>${side()}</div>`;
    const top = B.rows.length >= 3 ? B.rows.slice(0, 3) : [], rest = B.rows.slice(top.length), l = B.league, up = l < LAST_RANK ? B.up : 0, down = l > FIRST_RANK && B.down ? B.down : 0;
    const body = []; let upDone = !up || top.length >= up, downDone = !down;
    if (top.length && up && up <= top.length) body.push(html`<li class="lb-cut up">${icon('up', 15)} These players move up</li>`);
    for (const r of rest) {
      if (!upDone && r.place > up) { upDone = true; body.push(html`<li class="lb-cut up">${icon('up', 15)} Players above this line move up</li>`); }
      if (!downDone && r.place >= down) { downDone = true; body.push(html`<li class="lb-cut down">${icon('down', 15)} Players below this line move down</li>`); }
      body.push(row(r));
    }
    const far = B.place && B.place.place > 50 ? row({ ...me(), place: B.place.place, points: B.place.points, me: true }) : '';
    return html`${track(l)}<div class="lb-grid"><section class="lb-main"><div class="shead"><h2 class="h2">${ordinal(l)} rank</h2><span class="lb-left">${icon('clock', 16)} ${board.timeLeft(B.ends)}</span></div>
      ${B.rows.length ? html`${top.length ? podium(top) : ''}<ol class="lb-list">${body}${far}</ol>` : html`<div class="lb-empty"><img src="${pieceSrc(l === LAST_RANK ? 'Q' : 'P')}" alt="" width="84" height="84"><h2 class="h3">Nobody here yet this week</h2><p class="muted">${l === (B.player?.league || FIRST_RANK) ? 'Finish one line and first place is yours.' : 'Climb up and take this rank.'}</p><a class="btn primary" href="#home">Learn a line</a></div>`}
    </section>${side()}</div>`;
  }
  function side() {
    const m = me(), place = B?.place?.place;
    return html`<aside class="lb-side">${joinBox()}
      <section class="lb-me"><div class="lb-me-t">${face(m.level)}<div><b>${m.name || 'You'}</b><small>Level ${m.level}</small></div></div>
        <div class="lb-me-n"><div><b>${m.points}</b><small>XP this week</small></div><div><b>${place ? ordinal(place) : '–'}</b><small>place</small></div><div><b>${m.streak}</b><small>day streak</small></div></div>
        ${place && m.points ? html`<button class="btn full" data-act="shareplace">${icon('upload', 16)} Share my place</button>` : html`<a class="btn full" href="#train">${icon('bolt', 16)} Earn points</a>`}</section>
      <section class="lb-how"><h2 class="h3">How to earn points</h2><ul>${HOW.map(([n, t]) => html`<li><b>+${n}</b>${t}</li>`)}</ul><p class="muted small">Reach 50 XP in the week to be able to move up. A week you do not play never costs you a rank.</p></section>
      ${B?.player ? html`<button class="linkbtn lb-leave" data-act="leave">Leave the leaderboard</button>` : ''}</aside>`;
  }
  function achievements() {
    const s = store.get(), have = new Set(unlocked(s, store.streak())), posted = new Set(B?.player?.posted || []), feed = (B?.feed || []).filter(p => medal(p.badge));
    return html`<div class="lb-grid"><section class="lb-main"><div class="shead"><h2 class="h2">Your medals</h2></div>
      <div class="lb-medals">${ACHIEVEMENTS.map(a => html`<article class="badge ${have.has(a.id) ? 'on' : ''}"><span class="md">${icon(a.icon, 26)}</span><b>${a.name}</b><small>${a.desc}</small>
        ${have.has(a.id) ? html`<div class="lb-acts"><button class="btn sm primary" data-share="${a.id}">${icon('upload', 14)} Share</button>${B?.player ? html`<button class="btn sm" data-post="${a.id}" ${posted.has(a.id) ? 'disabled' : ''}>${posted.has(a.id) ? 'Posted' : 'Post'}</button>` : ''}</div>` : ''}</article>`)}</div></section>
      <aside class="lb-side">${joinBox()}<section class="lb-feed"><h2 class="h3">Latest from players</h2>${feed.length ? html`<ul>${feed.map(p => html`<li>${face(p.level)}<span><b>${p.name}</b><small>${medal(p.badge).name} · ${ago(p.at)}</small></span>
        <button class="lb-cheer ${p.cheered ? 'on' : ''}" data-cheer="${p.id}" aria-pressed="${p.cheered}" aria-label="Cheer for ${p.name}" ${p.me || !B.player ? 'disabled' : ''}>${icon('heart', 17)}${p.cheers || ''}</button></li>`)}</ul>` : html`<p class="muted">Post a medal and it shows up here for everyone.</p>`}</section></aside></div>`;
  }
  const draw = () => { mount(out, awards ? achievements() : week()); if (B) hopped = true; };
  async function load() {
    try { B = cloud.enabled() ? await board.load(look) : null; error = B ? null : 'soon'; }
    catch (e) { error = e.status === 404 ? 'soon' : 'offline'; if (error === 'offline') console.warn(e); }
    if (alive && !out.contains(document.activeElement?.closest?.('form'))) draw();
  }
  mount(out, html`<div class="lb-grid" role="status"><span class="sr">Loading</span><section class="lb-main">${Array.from({ length: 6 }, () => html`<i class="sk"></i>`)}</section><aside class="lb-side"><i class="sk"></i></aside></div>`);
  load();
  const offUser = cloud.onChange(() => setTimeout(load, 600));
  const tick = setInterval(() => { if (!document.hidden) load(); }, 60000);

  const did = async (el, fn) => { el.disabled = true; try { await fn(); await load(); } catch (e) { el.disabled = false; toast({ ic: 'x', title: 'That did not work', text: e.message }); } };
  root.addEventListener('submit', async e => {
    if (e.target.id !== 'lbj') return;
    e.preventDefault();
    const btn = $('button', e.target), say = $('#lberr', root); btn.disabled = true; say.textContent = '';
    try { await board.join(e.target.n.value); document.activeElement?.blur(); await load(); draw(); toast({ ic: 'trophy', title: 'You are on the board', text: 'Every line you finish now counts.', tone: 'gold' }); }
    catch (x) { btn.disabled = false; say.textContent = x instanceof TypeError ? 'No connection. Try again.' : x.message; }
  });
  on(root, 'click', '[data-league]', (e, el) => { look = +el.dataset.league; load(); });
  on(root, 'click', '[data-cheer]', (e, el) => did(el, () => board.cheer(+el.dataset.cheer)));
  on(root, 'click', '[data-post]', (e, el) => did(el, () => board.post(el.dataset.post)));
  on(root, 'click', '[data-share]', (e, el) => { const a = medal(el.dataset.share); openShare({ kicker: 'Achievement unlocked', title: a.name, line: a.desc, ic: a.icon, who: me().name, text: `I unlocked "${a.name}" on ChessDart, where I learn chess openings by playing them.` }); });
  let sure = false;
  on(root, 'click', '[data-act]', (e, el) => {
    const a = el.dataset.act;
    if (a === 'signup' || a === 'login') openAuth(a, a === 'signup' ? 'A free account puts you on the leaderboard and keeps your progress.' : '');
    if (a === 'retry') load();
    if (a === 'shareplace') { const m = me(), p = ordinal(B.place.place), r = ordinal(B.player.league); openShare({ kicker: 'Leaderboard', title: `${r} rank`, line: `${m.points} XP this week`, big: p, who: m.name, text: `I am ${p} on the ${r} rank of the ChessDart leaderboard this week.` }); }
    if (a === 'leave') { if (!sure) { sure = true; el.textContent = 'Leave and delete my points and posts'; return; } sure = false; did(el, board.leave); }
  });
  return () => { alive = false; offUser(); clearInterval(tick); };
}
