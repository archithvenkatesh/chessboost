/** Pricing page and the paywall sheet. Prices are placeholders until billing is connected (see docs/ROADMAP.md). */
import * as store from '../core/store.js';
import { ctx } from '../app.js';
import { html, mount, on } from '../ui/dom.js';
import { icon } from '../ui/icons.js';

const FREE = ['The main lines of every course', 'Explanations for every move', 'Common-mistake feedback', 'Analysis of your last 50 games'];
const PRO = ['Every sideline in every course', 'Spar mode across your whole repertoire', 'Unlimited game analysis and every mistake', 'Review queue with no limits'];

const plans = () => html`<div class="plans">
  <div class="plan"><h3>Free</h3><div class="price">$0</div><ul>${FREE.map(x => html`<li>${icon('check', 16)}${x}</li>`)}</ul></div>
  <div class="plan pro"><h3>Pro</h3><div class="price">$29<span>/ year</span></div><p class="muted small">or $4.99 a month</p><ul>${PRO.map(x => html`<li>${icon('check', 16)}${x}</li>`)}</ul></div>
</div>`;

export function paywallSheet(reason) {
  return html`<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="pwt">
    <button class="iconbtn close" data-act="close" aria-label="Close">${icon('x', 18)}</button>
    <h2 class="h2" id="pwt">Unlock every line</h2>
    <p class="muted">${reason || 'Main lines are free forever. Pro opens every sideline, sparring and unlimited game analysis.'}</p>
    ${plans()}
    <p class="muted small">Prototype: no payment is taken. Starting the trial turns Pro on in this browser.</p>
    <div class="row"><button class="btn primary" data-act="trial">Start 7-day free trial</button><button class="btn" data-act="close">Not now</button></div>
  </div>`;
}

export function proView(root) {
  const total = ctx.catalog.built.reduce((a, b) => a + b.opening.lines.length, 0);
  const free = ctx.catalog.built.reduce((a, b) => a + b.opening.lines.filter(l => l.free).length, 0);
  const pro = store.get().pro;
  mount(root, html`<div class="page narrow">
    <header class="phead"><div><h1 class="h1">ChessBoost Pro</h1><p class="lede">${free} lines are free. Pro unlocks all ${total}, plus sparring and unlimited game analysis.</p></div></header>
    ${plans()}
    <div class="row">${pro ? html`<span class="pill good">${icon('check', 14)} Pro is active in this browser</span><button class="btn" data-act="off">Switch back to Free</button>` : html`<button class="btn primary" data-act="on">Start 7-day free trial</button>`}</div>
    <p class="muted small">Prototype: no payment is taken.</p>
    <section class="faq"><h2 class="h3">Questions</h2>
      <details><summary>What stays free?</summary><p>The main line of every course, every explanation and mistake note inside it, and analysis of your last 50 games.</p></details>
      <details><summary>How are the lines chosen?</summary><p>Each course follows mainstream opening theory. Every move is checked for legality automatically, and each course gives exactly one answer per position, so you never learn two conflicting moves.</p></details>
      <details><summary>Can I cancel any time?</summary><p>Yes. Your progress stays, and the main lines remain free.</p></details>
    </section>
  </div>`);
  on(root, 'click', '[data-act]', (e, el) => { store.update(s => { s.pro = el.dataset.act === 'on'; }); proView(root); });
}
