/**
 * Repertoire builder: four quick steps with big buttons, no typing.
 *   1. Your level (beginner, intermediate, advanced), so recommendations fit your rating.
 *   2-4. One opening as White, one against 1.e4, one against 1.d4, best match for the level first.
 * The choices are starred ("My repertoire"), which My games and the home page then use.
 * Opens after the first finished line, and from Home and Preferences.
 */
import * as store from '../core/store.js';
import { ctx, introFen, introMoves } from '../app.js';
import { html, mount, $ } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { staticBoard } from '../ui/board.js';
import { pieceSrc } from '../ui/pieces.js';

export const LEVELS = [
  { id: 'beginner', name: 'Beginner', sub: 'New to openings, or under about 1000', piece: 'P', fits: ['Beginner'] },
  { id: 'intermediate', name: 'Intermediate', sub: 'Club player, about 1000 to 1800', piece: 'N', fits: ['Beginner', 'Intermediate'] },
  { id: 'advanced', name: 'Advanced', sub: 'Strong player, 1800 and up', piece: 'Q', fits: ['Intermediate', 'Advanced'] },
];
const STEPS = [
  { key: 'w', title: 'What do you want to play as White?', test: o => o.side === 'w' },
  { key: 'e4', title: 'And against 1.e4, as Black?', test: o => o.group === 'vs-e4' },
  { key: 'd4', title: 'And against 1.d4?', test: o => o.group === 'vs-d4' },
];

/** Openings for a step, the best fit for the level first. */
export function recommend(level, test) {
  const L = LEVELS.find(l => l.id === level) || LEVELS[1];
  const own = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' }[L.id];
  const rank = o => (o.level === own ? 0 : L.fits.includes(o.level) ? 1 : 2) * 100 + o.popularity;
  return ctx.catalog.built.filter(b => test(b.opening) && b.opening.id !== 'stafford' && b.opening.id !== 'opengames').sort((a, b) => rank(a.opening) - rank(b.opening));
}

export function openBuilder(start = 0) {
  const pw = $('#paywall');
  const S = { step: start, level: store.get().profile.level || '', picks: {} };
  const close = () => { pw.hidden = true; pw.onclick = null; };
  function draw() {
    const dots = html`<div class="ob-dots">${[0, 1, 2, 3].map(i => html`<i class="${i < S.step ? 'done' : i === S.step ? 'cur' : ''}"></i>`)}</div>`;
    let body;
    if (S.step === 0) {
      body = html`<h2 class="h1">How strong are you?</h2><p class="lede">We use this to pick openings that fit your rating.</p>
        <div class="ob-levels">${LEVELS.map(l => html`<button class="ob-level ${S.level === l.id ? 'on' : ''}" data-level="${l.id}"><img src="${pieceSrc(l.piece)}" alt=""><b>${l.name}</b><small>${l.sub}</small></button>`)}</div>`;
    } else if (S.step <= 3) {
      const st = STEPS[S.step - 1], list = recommend(S.level, st.test).slice(0, 6);
      body = html`<h2 class="h2">${st.title}</h2><p class="muted">Best for ${LEVELS.find(l => l.id === S.level)?.name.toLowerCase() || 'you'} first. You can change this any time.</p>
        <div class="ob-ops">${list.map((b, i) => html`<button class="ob-op ${S.picks[st.key] === b.opening.id ? 'on' : ''}" data-pick="${b.opening.id}">
          ${staticBoard(introFen(b), b.opening.side, 'thumb')}${i === 0 ? html`<span class="ob-best">${icon('star', 12)} Best for you</span>` : ''}
          <b>${b.opening.name}</b><small class="mono">${introMoves(b)}</small><span class="ob-tag">${b.opening.level}</span></button>`)}</div>
        <button class="linkbtn ob-skip" data-act="skip">Skip this one</button>`;
    } else {
      const chosen = Object.values(S.picks).map(id => ctx.catalog.byId.get(id)).filter(Boolean);
      body = html`<div class="ob-done">${icon('check', 30)}<h2 class="h1">Your repertoire is ready</h2>
        <p class="lede">${chosen.length ? 'These are starred as My repertoire. Start with the first line of any of them.' : 'You can build it later from any course page with the star.'}</p>
        <div class="ob-chosen">${chosen.map(b => html`<a class="ob-ch" href="#opening-${b.opening.id}" data-act="close">${staticBoard(introFen(b), b.opening.side, 'thumb')}<b>${b.opening.name}</b></a>`)}</div></div>`;
    }
    mount(pw, html`<div class="sheet ob" role="dialog" aria-modal="true">
      <button class="iconbtn close" data-act="close" aria-label="Close">${icon('x', 18)}</button>
      ${S.step < 4 ? dots : ''}${body}
      <div class="ob-foot">${S.step > 0 && S.step < 4 ? html`<button class="btn" data-act="back">${icon('left', 16)} Back</button>` : html`<span></span>`}
        ${S.step < 4 ? html`<button class="btn primary lg" data-act="next" ${S.step === 0 && !S.level ? 'disabled' : ''}>${S.step === 3 ? 'Finish' : 'Next'} ${icon('right', 16)}</button>` : html`<button class="btn primary lg" data-act="close">Start learning</button>`}</div>
    </div>`);
    pw.hidden = false;
  }
  function finish() {
    store.update(s => {
      s.profile.level = S.level; s.built = true;
      s.starred = [...new Set([...(s.starred || []), ...Object.values(S.picks)])];
    });
    if (Object.keys(S.picks).length) ctx.openingsView.filter = 'mine';
  }
  pw.onclick = e => {
    const t = e.target.closest('[data-act],[data-level],[data-pick]');
    if (e.target === pw) return close();
    if (!t) return;
    if (t.dataset.level) { S.level = t.dataset.level; store.update(s => { s.profile.level = S.level; }); S.step = 1; return draw(); }
    if (t.dataset.pick) { S.picks[STEPS[S.step - 1].key] = t.dataset.pick; S.step++; if (S.step === 4) finish(); return draw(); }
    const a = t.dataset.act;
    if (a === 'close') { if (S.step < 4) store.update(s => { s.built = true; }); return close(); }
    if (a === 'back') { S.step--; return draw(); }
    if (a === 'next' || a === 'skip') { S.step++; if (S.step === 4) finish(); return draw(); }
  };
  draw();
}

/** After the first finished line, offer the builder once. */
export function maybeOfferBuilder() {
  const s = store.get();
  if (s.built || Object.keys(s.srs).length < 1) return false;
  setTimeout(() => openBuilder(0), 900);
  store.update(x => { x.built = true; });
  return true;
}
