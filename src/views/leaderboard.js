/**
 * #leaderboard: the weekly league (core/board.js), and #leaderboard-achievements: your medals to share, with what other
 * players have posted. Posts are only known achievements, never free text. Practice bots fill the free places; #leagues says so.
 */
import * as store from '../core/store.js';
import * as cloud from '../core/cloud.js';
import * as board from '../core/board.js';
import { XP, totalXp, levelOf } from '../core/xp.js';
import { ACHIEVEMENTS, unlocked } from '../core/achievements.js';
import { html, mount, on, $, $$ } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { dartboard, glyph, leagueBadge } from '../ui/glyphs.js';
import { colourOf, face, player } from '../ui/league.js';
import { openShare } from '../ui/share.js';
import { toast } from '../ui/toast.js';
import { linked } from '../core/sites.js';
import { confetti } from '../ui/confetti.js';
import { openAuth } from './auth.js';

const { ordinal, FIRST, LAST, leagueName } = board;
const ALL = Array.from({ length: LAST - FIRST + 1 }, (_, i) => i + FIRST);
const medal = id => ACHIEVEMENTS.find(a => a.id === id);
const ago = t => { const m = Math.max(0, Date.now() - Date.parse(t)) / 6e4; return m < 60 ? 'Just now' : m < 1440 ? `${Math.floor(m / 60)} h ago` : m < 2880 ? 'Yesterday' : `${Math.floor(m / 1440)} days ago`; };
const HOW = [[XP.learn, 'Learn a new line'], [XP.clean, 'Play a line from memory without a slip'], [XP.slips, 'Finish it with a few slips'], [XP.relearn, 'Go through a line again']];

export function leaderboardView(root, tab = 'week') {
  let B = null, error = null, look = null, alive = true;
  const awards = tab === 'achievements';
  mount(root, html`<div class="page lb"><h1 class="sr">Leaderboard</h1>
    <nav class="ftabs" aria-label="Leaderboard"><a href="#leaderboard" ${awards ? '' : 'aria-current="page"'}>This week</a><a href="#leaderboard-achievements" ${awards ? 'aria-current="page"' : ''}>Achievements</a></nav>
    <div id="lbx"></div></div>`);
  const out = $('#lbx', root);

  const me = () => { const s = store.get(); return { name: B?.player?.name || s.board?.name || '', points: board.weekPoints(s), level: levelOf(totalXp(s)).level, streak: store.streak(s) }; };
  const joinBox = () => {
    if (B?.player || error) return '';
    const s = store.get();
    if (!cloud.user()) return html`<section class="lb-join"><h2 class="h3">Join the league</h2><p>Create a free account to play along. The points you have this week come with you.</p><button class="btn lg full" data-act="signup">Create free account</button><button class="linkbtn" data-act="login">I have an account</button></section>`;
    const first = (linked(s)?.user || (s.account?.name || '').split(' ')[0]).replace(/[^A-Za-z0-9 _.-]/g, '').slice(0, 20);
    return html`<section class="lb-join"><h2 class="h3">Join the league</h2><form id="lbj"><label class="fld"><span>Your name in the league</span><input name="n" maxlength="20" value="${first}" autocomplete="nickname" spellcheck="false" required></label><p class="lb-err" id="lberr" aria-live="polite"></p>
      <button class="btn lg full">Join</button></form><p class="small">Everyone can see your name, league, points, level, streak and the achievements you post. You can leave at any time.</p></section>`;
  };

  /** The line beside the dartboard: who leads, and what it takes to pass the next player. */
  const aim = () => {
    const i = B.rows.findIndex(r => r.me), my = B.rows[i], next = my && B.rows.slice(0, i).reverse().find(r => r.points > my.points);
    if (next) return html`<b>${next.points - my.points + 5} XP</b> more and your golden dart passes <b>${next.name}</b>.`;
    if (my) return 'You hold the bullseye. Keep scoring to stay there.';
    return html`<b>${B.rows[0].name}</b> holds the bullseye. Every line you finish moves your dart closer.`;
  };

  // The seven leagues in a row. Yours stands out; the ones above it are still to be won.
  const shelf = l => { const mine = B?.player?.league || FIRST; return html`<div class="lg-row" role="group" aria-label="Leagues">${ALL.map(n => html`<button class="${n > mine ? 'far' : ''}" data-league="${n}" aria-pressed="${n === l}" title="${leagueName(n)} League" aria-label="${leagueName(n)} League${n === mine ? ', yours' : ''}">${leagueBadge(n, 64)}</button>`)}</div>`; };
  const cut = (way, l) => html`<li class="lb-cut ${way}">${icon(way, 16)} ${way === 'up' ? `Moves up to ${leagueName(l + 1)}` : `Moves down to ${leagueName(l - 1)}`} ${icon(way, 16)}</li>`;

  function week() {
    if (error) return html`${shelf(FIRST)}<div class="lb-grid"><section class="lb-main"><div class="lb-empty"><h2 class="h2">${error === 'soon' ? 'The first week starts soon' : 'The leaderboard did not load'}</h2><p class="muted">${error === 'soon' ? 'Points you earn now already count.' : 'Check your connection and try again.'}</p>${error === 'soon' ? html`<a class="btn primary lg" href="#home">Learn a line</a>` : html`<button class="btn primary lg" data-act="retry">Try again</button>`}</div></section>${side()}</div>`;
    const l = B.league, up = l < LAST ? B.up : 0, down = l > FIRST && B.down ? B.down : 0;
    const body = []; let upDone = !up, downDone = !down;
    for (const r of B.rows) {
      if (!upDone && r.place > up) { upDone = true; body.push(cut('up', l)); }
      if (!downDone && r.place >= down) { downDone = true; body.push(cut('down', l)); }
      body.push(player(r));
    }
    const far = B.place && B.place.place > 50 ? player({ ...me(), place: B.place.place, points: B.place.points, me: true }) : '';
    return html`${shelf(l)}<div class="lg-head">${B.rows.length ? dartboard(B.rows.slice(0, 20), colourOf) : ''}<div><h2 class="h1">${leagueName(l)} League</h2><p>${up ? `The top ${up} move up to ${leagueName(l + 1)}` : 'The highest league'} · <b>${board.timeLeft(B.ends)}</b></p>
      ${B.rows.length ? html`<p class="lg-aim">${icon('target', 18)}<span>${aim()}</span></p>` : ''}</div></div>
    <div class="lb-grid"><section class="lb-main">
      ${B.rows.length ? html`<ol class="lb-list">${body}${far}</ol>` : html`<div class="lb-empty">${leagueBadge(l, 84)}<h2 class="h3">A new week has begun</h2><p class="muted">Finish one line and first place is yours.</p><a class="btn primary" href="#home">Learn a line</a></div>`}
    </section>${side()}</div>`;
  }
  function side() {
    const m = me(), place = B?.place?.place;
    return html`<aside class="lb-side">${joinBox()}
      <section class="lb-me"><div class="lb-me-t">${face({ name: m.name || 'You', level: m.level })}<div><b>${m.name || 'You'}</b><small>Level ${m.level}</small></div></div>
        <div class="lb-me-n"><div><b>${m.points}</b><small>XP this week</small></div><div><b>${place ? ordinal(place) : '–'}</b><small>place</small></div><div><b>${m.streak}</b><small>day streak</small></div></div>
        ${B?.player ? html`<p class="lb-mine">${leagueBadge(B.player.league, 30)} ${leagueName(B.player.league)} League</p>` : ''}
        ${place && m.points ? html`<button class="btn full" data-act="shareplace">${icon('upload', 16)} Share my place</button>` : html`<a class="btn full" href="#train">${icon('bolt', 16)} Earn points</a>`}</section>
      <section class="lb-inv">${glyph('leaderboard', 44)}<div><h2 class="h3">Better with friends</h2><p class="muted">Invite someone and race them this week.</p></div><button class="btn full" data-act="invite">${icon('upload', 16)} Invite a friend</button></section>
      <section class="lb-how"><h2 class="h3">How to earn points</h2><ul>${HOW.map(([n, t]) => html`<li><b>+${n}</b>${t}</li>`)}</ul><p class="muted small">You need 50 XP in the week to move up. A week you do not play never moves you down.</p><a class="linkbtn" href="#leagues">How leagues work</a></section>
      ${B?.player ? html`<button class="linkbtn lb-leave" data-act="leave">Leave the leaderboard</button>` : ''}</aside>`;
  }
  function achievements() {
    const s = store.get(), have = new Set(unlocked(s, store.streak())), posted = new Set(B?.player?.posted || []), feed = (B?.feed || []).filter(p => medal(p.badge));
    return html`<div class="lb-grid"><section class="lb-main"><div class="shead"><h2 class="h2">Your medals</h2></div>
      <div class="lb-medals">${ACHIEVEMENTS.map(a => html`<article class="badge ${have.has(a.id) ? 'on' : ''}"><span class="md">${icon(a.icon, 26)}</span><b>${a.name}</b><small>${a.desc}</small>
        ${have.has(a.id) ? html`<div class="lb-acts"><button class="btn sm primary" data-share="${a.id}">${icon('upload', 14)} Share</button>${B?.player ? html`<button class="btn sm" data-post="${a.id}" ${posted.has(a.id) ? 'disabled' : ''}>${posted.has(a.id) ? 'Posted' : 'Post'}</button>` : ''}</div>` : ''}</article>`)}</div></section>
      <aside class="lb-side">${joinBox()}<section class="lb-feed"><h2 class="h3">Latest from players</h2>${feed.length ? html`<ul>${feed.map(p => html`<li>${face(p)}<span><b>${p.name}</b><small>${medal(p.badge).name} · ${ago(p.at)}</small></span>
        <button class="lb-cheer ${p.cheered ? 'on' : ''}" data-cheer="${p.id}" aria-pressed="${p.cheered}" aria-label="Cheer for ${p.name}" ${p.me || !B.player ? 'disabled' : ''}>${icon('heart', 17)}${p.cheers || ''}</button></li>`)}</ul>` : html`<p class="muted">Post a medal and it shows up here for everyone.</p>`}</section></aside></div>`;
  }
  let flown = null; // the league whose darts have flown in, so the refresh every minute stays still
  const draw = () => { mount(out, awards ? achievements() : week()); if (B && !awards && flown !== B.league) { flown = B.league; $('.lg-head', out)?.classList.add('fly'); } };
  async function load() {
    try { B = cloud.enabled() ? await board.load(look) : null; error = B ? null : 'soon'; }
    catch (e) { error = e.status === 404 ? 'soon' : 'offline'; if (error === 'offline') console.warn(e); }
    if (alive && B?.moved && !error) { // the result of last week
      const up = B.moved > 0, n = leagueName(B.player.league);
      toast({ ic: 'trophy', title: up ? `You moved up to the ${n} League` : `You are in the ${n} League now`, text: up ? 'A new week starts now.' : 'Win your place back this week.', tone: up ? 'gold' : '', ms: 9000 });
      board.settle(B.player.league); B.moved = 0;
      if (up) confetti($('[aria-pressed=true]', out) || out);
    }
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
    try { await board.join(e.target.n.value); document.activeElement?.blur(); await load(); draw(); toast({ ic: 'trophy', title: 'You are in', text: 'Every line you finish now counts.', tone: 'gold' }); }
    catch (x) { btn.disabled = false; say.textContent = x instanceof TypeError ? 'No connection. Try again.' : x.message; }
  });
  // Pointing at a player, or tapping one, shows whose dart is whose.
  const pick = el => {
    const i = el ? $$('.lb-main .lb-row', root).indexOf(el) : -1, dart = i >= 0 && $(`[data-dart="${i}"]`, out);
    $$('.lb-row.on, .dt.on', out).forEach(x => x.classList.remove('on'));
    $('.dboard', out)?.classList.toggle('pick', !!dart);
    if (dart) { dart.classList.add('on'); el.classList.add('on'); }
  };
  const hovers = matchMedia('(hover: hover)').matches; // phones send mouse events of their own after a tap
  root.addEventListener('pointerover', e => { if (hovers) pick(e.target.closest('.lb-main .lb-row')); });
  on(root, 'click', '.lb-main .lb-row', (e, el) => { if (hovers && e.pointerType !== 'touch') return; const was = el.classList.contains('on'); pick(was ? null : el); if (!was) $('.lg-head', out).scrollIntoView({ block: 'center', behavior: 'smooth' }); });
  on(root, 'click', '[data-league]', (e, el) => { look = +el.dataset.league; load(); });
  on(root, 'click', '[data-cheer]', (e, el) => did(el, () => board.cheer(+el.dataset.cheer)));
  on(root, 'click', '[data-post]', (e, el) => did(el, () => board.post(el.dataset.post)));
  on(root, 'click', '[data-share]', (e, el) => { const a = medal(el.dataset.share); openShare({ kicker: 'Achievement unlocked', title: a.name, line: a.desc, ic: a.icon, who: me().name, text: `I unlocked "${a.name}" on ChessDart, where I learn chess openings by playing them.` }); });
  let sure = false;
  on(root, 'click', '[data-act]', (e, el) => {
    const a = el.dataset.act;
    if (a === 'signup' || a === 'login') openAuth(a, a === 'signup' ? 'A free account puts you on the leaderboard and keeps your progress.' : '');
    if (a === 'retry') load();
    if (a === 'shareplace') { const m = me(), p = ordinal(B.place.place), n = leagueName(B.player.league); openShare({ kicker: `${p} place`, title: `${n} League`, line: `${m.points} XP this week`, art: String(leagueBadge(B.player.league)), who: m.name, text: `I am ${p} in the ${n} League on ChessDart this week.` }); }
    if (a === 'invite') openShare({ heading: 'Invite a friend', kicker: 'You are invited', title: 'Race me this week', line: 'Learn chess openings and climb the leagues', art: String(leagueBadge(B?.player?.league || 4)), who: me().name, text: 'Learn chess openings with me on ChessDart and race me in the weekly league.' });
    if (a === 'leave') { if (!sure) { sure = true; el.textContent = 'Leave and delete my points and posts'; return; } sure = false; did(el, board.leave); }
  });
  return () => { alive = false; offUser(); clearInterval(tick); };
}
