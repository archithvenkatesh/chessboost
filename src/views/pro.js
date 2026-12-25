/** Pricing page and the paywall sheet. While BILLING.on is false, Pro is free for everyone (docs/ACCOUNTS.md). */
import * as store from '../core/store.js';
import * as cloud from '../core/cloud.js';
import { BILLING } from '../config.js';
import { track } from '../core/track.js';
import { openAuth } from './auth.js';
import { toast } from '../ui/toast.js';
import { ctx, introFen } from '../app.js';
import { html, mount, on } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { staticBoard } from '../ui/board.js';

const PRICE = { year: { amount: '$29', per: '/ year', note: 'About $2.42 a month, billed yearly' }, month: { amount: '$4.99', per: '/ month', note: 'Billed monthly, cancel any time' } };
let period = 'year';

function numbers() {
  const all = ctx.catalog.built;
  const lines = all.reduce((a, b) => a + b.opening.lines.length, 0);
  const free = all.reduce((a, b) => a + b.opening.lines.filter(l => l.free).length, 0);
  return { courses: all.length, lines, free, side: lines - free };
}

/** What Pro adds, in the order a player feels it. */
function benefits(n) {
  return [
    ['layers', 'Every sideline', 'Every anti-Sicilian, gambit and offbeat reply, so you are never on your own after move 5.'],
    ['bolt', 'Spar your whole repertoire', 'Mixed rounds across every line and opening you know, the way a real opponent plays.'],
    ['chart', 'More of your games analysed', 'A much bigger sample of your Chess.com games, so repeated mistakes stand out clearly.'],
    ['target', 'Play every mistake again', 'Free shows your top ones. Pro turns every mistake into a position you can play from, sidelines included.'],
  ];
}

const ROWS = [
  ['Main lines of every opening', true, true],
  ['Mixed training of the lines you learn', true, true],
  ['Explanations and common-mistake notes', true, true],
  ['Sidelines and surprise weapons', false, true],
  ['Spar across all your openings', false, true],
  ['Play on against the computer after each line', true, true],
  ['Game filters, stats and My repertoire', true, true],
  ['Games analysed', 'Recent', 'Far more'],
  ['Mistakes shown from your games', 'The top ones', 'All'],
];
const cell = v => (v === true ? html`<span class="yes">${icon('check', 16)}</span>` : v === false ? html`<span class="no">\u2013</span>` : html`<b>${v}</b>`);

function compare() {
  return html`<table class="compare"><thead><tr><th><span class="sr">Feature</span></th><th>Free</th><th class="pro-col">Pro</th></tr></thead>
    <tbody>${ROWS.map(([l, f, p]) => html`<tr><td>${l}</td><td>${cell(f)}</td><td class="pro-col">${cell(p)}</td></tr>`)}</tbody></table>`;
}

const BUTTON = BILLING.on ? 'Start 7-day free trial' : 'Unlock Pro for free';
const SMALL = BILLING.on ? 'Free for 7 days, then the price above. Cancel any time before then and you pay nothing.' : 'Everything in Pro is free while ChessDart is new. No card needed.';

/** The one place where Pro starts. Without billing it opens Pro here; with billing it leaves for Stripe. */
export async function getPro(btn, done) {
  track('pro_click');
  if (!BILLING.on) { store.update(s => { s.pro = true; }); return done(); }
  if (!cloud.user()) return openAuth('signup', 'Create an account first, so Pro works on every device you use.');
  btn.disabled = true;
  try { await cloud.billing('checkout', period); } catch (e) { btn.disabled = false; toast({ ic: 'x', title: 'That did not work', text: e.message }); }
}

function priceBlock() {
  if (!BILLING.on) return html`<div class="price-block"><div class="price"><b>$0</b><span>for now</span></div></div>`;
  const p = PRICE[period];
  return html`<div class="price-block">
    <div class="seg" role="group" aria-label="Billing period"><button data-period="year" aria-pressed="${period === 'year'}">Yearly <em class="save">Save 52%</em></button><button data-period="month" aria-pressed="${period === 'month'}">Monthly</button></div>
    <div class="price"><b>${p.amount}</b><span>${p.per}</span></div>
    <p class="muted small">${p.note}</p>
  </div>`;
}

/**
 * The sheet that opens when someone hits a Pro feature.
 * ctxInfo is a sentence, or { reason, built, line } when a specific locked line was clicked.
 */
export function paywallSheet(ctxInfo) {
  const n = numbers(), info = typeof ctxInfo === 'string' ? { reason: ctxInfo } : (ctxInfo || {});
  const locked = info.line && info.built;
  return html`<div class="sheet pw" role="dialog" aria-modal="true" aria-labelledby="pwt">
    <button class="iconbtn close" data-act="close" aria-label="Close">${icon('x', 18)}</button>
    <div class="pw-head">
      <span class="pro-badge">${icon('crown', 15)} ChessDart Pro</span>
      <h2 class="h1" id="pwt">Know every line,<br>not just the main one.</h2>
      <p class="muted">${info.reason || 'The main lines stay free. Pro opens every sideline, gambit and trap in every opening.'}</p>
    </div>
    ${locked ? html`<div class="pw-locked">
      ${staticBoard(info.built.lines[info.index]?.finalFen || introFen(info.built), info.built.opening.side)}
      <div><span class="eyebrow">${icon('lock', 14)} You picked</span><b>${info.line.name}</b><p class="muted small">${info.line.idea}</p><span class="muted small">${info.built.opening.name}</span></div>
    </div>` : ''}
    <ul class="benefits">${benefits(n).map(([ic, t, d]) => html`<li><span class="b-ic">${icon(ic, 18)}</span><div><b>${t}</b><p>${d}</p></div></li>`)}</ul>
    <div class="pw-foot">
      ${priceBlock()}
      <div class="pw-cta"><button class="btn primary lg full" data-act="trial">${BUTTON}</button><button class="btn full" data-act="close">Maybe later</button></div>
    </div>
    <details class="pw-more"><summary>Compare Free and Pro ${icon('down', 16)}</summary>${compare()}</details>
    <p class="muted small center-t">${SMALL}</p>
  </div>`;
}

/** Re-renders the price when the billing toggle inside a sheet or page is used. */
export function bindPeriod(root) {
  on(root, 'click', '[data-period]', (e, el) => { period = el.dataset.period; const pb = root.querySelector('.price-block'); if (pb) pb.outerHTML = String(priceBlock()); });
}

export function proView(root) {
  const n = numbers(), pro = store.get().pro, plan = cloud.plan, thanks = location.hash === '#pro-thanks';
  const freeList = ['The main lines of every opening', 'Every move explained', 'Common mistakes refuted on the board', 'Spaced-repetition review', 'Opening report from your recent Chess.com games', 'Play on against the computer'];
  const proList = ['Every line, sideline and trap', 'Spar your whole repertoire', 'Opening report from far more of your games', 'Every game mistake, playable again', 'New lines as they are added'];
  mount(root, html`<div class="page pro-page">
    <header class="pro-hero2"><span class="pro-badge">${icon('crown', 15)} ChessDart Pro</span><h1 class="h1">Know every line, not just the main one.</h1>
      <p class="lede">Start free with the main lines. Go Pro when you want the whole repertoire.</p></header>
    <section class="plans2">
      <article class="plan2">
        <h2>Free</h2><div class="price2"><b>$0</b><span>forever</span></div>
        <ul>${freeList.map(t => html`<li>${icon('check', 16)} ${t}</li>`)}</ul>
        <a class="btn full lg" href="#home">Start learning</a>
      </article>
      <article class="plan2 pro">
        <h2>Pro</h2>
        ${priceBlock()}
        <p class="muted small">Everything in Free, plus:</p>
        <ul>${proList.map(t => html`<li>${icon('check', 16)} ${t}</li>`)}</ul>
        ${pro ? html`<span class="pill good">${icon('check', 14)} Pro is active</span>${BILLING.on ? html`${plan?.renews_at ? html`<p class="muted small">${plan.cancels ? 'Ends' : 'Renews'} on ${new Date(plan.renews_at).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' })}</p>` : ''}<button class="btn full" data-act="portal">Manage or cancel</button>` : html`<button class="btn full" data-act="off">Switch back to Free</button>`}` : html`<button class="btn primary lg full" data-act="on">${BUTTON}</button>`}
      </article>
    </section>
    <ul class="benefits two-col">${benefits(n).map(([ic, t, d]) => html`<li><span class="b-ic">${icon(ic, 18)}</span><div><b>${t}</b><p>${d}</p></div></li>`)}</ul>
    <section class="section"><h2 class="h2" style="margin-bottom:14px">Free and Pro, side by side</h2>${compare()}</section>
    <p class="muted small">${SMALL}</p>
    <section class="faq"><h2 class="h3">Questions</h2>
      <details><summary>What stays free?</summary><p>The main lines of every opening, every explanation and mistake note inside them, review, play-on against the computer, and the opening report from your recent games.</p></details>
      <details><summary>How are the lines checked?</summary><p>Every move is checked for legality, every course gives one answer per position, every trap is proven by a search, and the engine check flags moves that lose material. Lines follow mainstream opening theory.</p></details>
      <details><summary>Can I cancel any time?</summary><p>Yes. Your progress stays, and your free lines stay free.</p></details>
    </section>
  </div>`);
  bindPeriod(root);
  on(root, 'click', '[data-act="on"]', (e, el) => getPro(el, () => proView(root)));
  on(root, 'click', '[data-act="off"]', () => { store.update(s => { s.pro = false; }); proView(root); });
  on(root, 'click', '[data-act="portal"]', async (e, el) => { el.disabled = true; try { await cloud.billing('portal'); } catch (x) { el.disabled = false; toast({ ic: 'x', title: 'That did not work', text: x.message }); } });
  // Back from Stripe: the plan arrives a few seconds later, so ask again until it is there.
  if (thanks && !pro) {
    let n = 0; const t = setInterval(async () => {
      if (location.hash !== '#pro-thanks' || ++n > 15) return clearInterval(t);
      try { await cloud.checkPlan(); } catch { return; }
      if (store.get().pro) { clearInterval(t); history.replaceState(null, '', '#pro'); toast({ ic: 'crown', title: 'Welcome to Pro', text: 'Every line is open.' }); proView(root); }
    }, 2000);
    return () => clearInterval(t);
  }
}
