#!/usr/bin/env node
/**
 * Readable pages for search engines and for people who arrive from one: /openings/ and one page per course.
 *   node scripts/build-pages.mjs <site folder>     writes <site>/openings/** and <site>/sitemap.xml (run by the deploy)
 * `npm start` renders the same pages on the fly. They are built from content/openings and are never committed.
 * Only free lines are written out. Sidelines are listed by name, so nothing from Pro ends up here.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Chess } from '../src/core/engine.js';
import { buildOpening } from '../src/core/repertoire.js';
import { GROUPS } from '../src/core/catalog.js';
import { SITE_URL } from '../src/config.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const slug = o => o.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^1\.\.\./, 'play-1-').toLowerCase().replace(/['\u2019]/g, '').replace(/1\.\.\.e5/g, '1-e5').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const fig = s => s.replace(/-/g, '\u2011'); // keeps O-O in one piece at the end of a line
const num = (i, first) => (i % 2 === 0 ? `${i / 2 + 1}.` : first ? `${(i + 1) / 2}...` : '');

/** Position as a picture: an SVG with the board and the piece files. */
function board(sans, side, up, label) {
  const c = new Chess(); for (const s of sans) c.move(s);
  let s = '';
  for (let i = 0; i < 64; i++) {
    const f = i & 7, r = i >> 3, x = side === 'w' ? f : 7 - f, y = side === 'w' ? 7 - r : r, p = c.b[i];
    s += `<rect x="${x}" y="${y}" width="1" height="1" class="${(f + r) % 2 ? 'l' : 'd'}"/>`;
    if (p) s += `<image href="${up}assets/pieces/cburnett/${p === p.toUpperCase() ? 'w' : 'b'}${p.toUpperCase()}.svg" x="${x}" y="${y}" width="1" height="1"/>`;
  }
  return `<svg class="bd" data-board="blue" viewBox="0 0 8 8" role="img" aria-label="${esc(label)}">${s}</svg>`;
}
const moveText = sans => sans.map((s, i) => `${num(i)}${i % 2 ? '' : '\u00a0'}${fig(s)}`).join(' ').replace(/\u00a0/g, '&nbsp;');

function shell({ title, description, url, up, body, data }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE_URL}${url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="ChessDart">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE_URL}${url}">
<meta property="og:image" content="${SITE_URL}assets/share.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#121419">
<link rel="icon" href="${up}assets/icon.svg">
<link rel="apple-touch-icon" href="${up}assets/apple-touch-icon.png">
<script>try{var t=JSON.parse(localStorage.getItem("chessboost:v1")||"{}").settings;if(t&&(t.theme==="light"||t.theme==="green")&&!document.documentElement.dataset.theme)document.documentElement.dataset.theme=t.theme}catch(e){}</script>
<link rel="preload" href="${up}assets/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}src/styles/tokens.css">
<link rel="stylesheet" href="${up}src/styles/article.css">
<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
</head>
<body>
<header class="top"><a class="brand" href="${up}"><img src="${up}assets/icon.svg" alt="" width="34" height="34">ChessDart</a><nav><a href="${up}openings/">Openings</a><a class="btn sm" href="${up}">Start learning</a></nav></header>
<main>${body}</main>
<footer><a href="${up}openings/">All openings</a><a href="${up}#privacy">Privacy</a><a href="${up}#terms">Terms</a><a href="${up}#credits">Credits</a></footer>
</body>
</html>
`;
}
const crumbs = list => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE_URL + url })) });

export function openingPage(o, all) {
  const built = buildOpening(o), up = '../../', url = `openings/${slug(o)}/`, me = o.side === 'w' ? 'White' : 'Black';
  const free = o.lines.map((l, i) => ({ l, plies: built.lines[i].plies })).filter(x => x.l.free), side = o.lines.filter(l => !l.free);
  const intro = o.lines[0].moves.slice(0, o.intro).map(m => m.san), seen = new Set(), slips = [];
  const lines = free.map(({ l, plies }, li) => {
    const rows = [], sans = l.moves.map(m => m.san);
    l.moves.forEach((m, i) => {
      const key = sans.slice(0, i + 1).join(' ');
      const note = plies[i].edge.note;
      for (const x of m.mistakes || []) slips.push({ line: l, at: i, x, good: m.san });
      if (!seen.has(key)) { seen.add(key); if (note) rows.push(`<li value="${i + 1}"><b>${num(i, true)} ${esc(fig(m.san))}</b><span>${esc(note)}</span></li>`); }
    });
    return `<section class="line" id="${esc(l.id)}"><h2>${esc(l.name)}</h2><p>${esc(l.idea)}</p>
<div class="two"><figure>${board(sans, o.side, up, `Position after ${sans.length % 2 ? '' : '...'}${sans.at(-1)} in the ${l.name}`)}<figcaption>The position at the end of the line</figcaption></figure>
<div><p class="moves">${moveText(sans)}</p>${l.plan ? `<h3>The plan from here</h3><p>${esc(l.plan)}</p>` : ''}<a class="btn" href="${up}#opening-${esc(o.id)}">Practise this line</a></div></div>
<h3>${li ? 'What is new in this line' : 'Every move explained'}</h3><ol class="notes">${rows.join('')}</ol></section>`;
  });
  const near = all.filter(x => x.id !== o.id && (x.group === o.group)).sort((a, b) => a.popularity - b.popularity).slice(0, 6);
  const names = [...new Set(side.map(l => l.name))];
  const title = `${o.name}: main lines, ideas and plans explained`;
  const description = `Learn the ${o.name} for ${me}. ${o.summary} Every move of the main lines is explained, with the plan for the middlegame.`.slice(0, 300);
  const body = `<p class="crumbs"><a href="${up}openings/">Openings</a> / ${esc(o.name)}</p>
<div class="hero"><div><h1>${esc(o.name)}</h1><p class="lede">${esc(o.summary)}</p><p class="moves">${moveText(intro)}</p>
<p class="facts"><span>You play ${me}</span><span>${esc(o.level)}</span></p><a class="btn primary" href="${up}#opening-${esc(o.id)}">Practise it on the board</a></div>
<figure>${board(intro, o.side, up, `Starting position of the ${o.name}`)}</figure></div>
<section><h2>The idea</h2><p>${esc(o.plan)}</p><ul>${(o.ideas || []).map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>
<nav class="toc"><h2>Main lines</h2><ul>${free.map(({ l }) => `<li><a href="#${esc(l.id)}">${esc(l.name)}</a></li>`).join('')}</ul></nav>
${lines.join('\n')}
${slips.length ? `<section><h2>Common mistakes</h2><ul class="slips">${slips.map(({ at, x, good, line }) => `<li><b>${num(at, true)} ${esc(fig(x.san))}</b> instead of ${esc(fig(good))} in the ${esc(line.name)}. ${esc(x.why)}</li>`).join('')}</ul></section>` : ''}
${names.length ? `<section><h2>Other replies you will meet</h2><p>These sidelines are part of the course, with the same explanations.</p><ul class="cols">${names.map(n => `<li>${esc(n)}</li>`).join('')}</ul></section>` : ''}
<section class="end"><h2>Learn it by playing it</h2><p>Reading helps, but playing the moves makes them stick. Practise the ${esc(o.name)} on the board, then from memory.</p><a class="btn primary" href="${up}#opening-${esc(o.id)}">Practise it on the board</a></section>
<section><h2>Related openings</h2><ul class="cols">${near.map(x => `<li><a href="../${slug(x)}/">${esc(x.name)}</a></li>`).join('')}</ul></section>`;
  return { url, html: shell({ title, description, url, up, body, data: [crumbs([['Openings', 'openings/'], [o.name, url]]), { '@context': 'https://schema.org', '@type': 'Article', headline: title, description, image: SITE_URL + 'assets/share.png', author: { '@type': 'Organization', name: 'ChessDart', url: SITE_URL }, mainEntityOfPage: SITE_URL + url }] }) };
}

export function indexPage(all) {
  const up = '../', url = 'openings/';
  const body = `<h1>Chess openings, explained move by move</h1><p class="lede">Pick an opening to read its main lines, the idea behind every move and the plan for the middlegame. Then practise it on the board.</p>
${Object.entries(GROUPS).map(([g, x]) => { const list = all.filter(o => o.group === g).sort((a, b) => a.popularity - b.popularity); return list.length ? `<section><h2>${esc(x.side === 'w' ? `White: ${x.label === 'Flank' ? 'flank openings' : x.label}` : `Black: ${x.label.toLowerCase()}`)}</h2><div class="cards">${list.map(o => `<a href="${slug(o)}/">${board(o.lines[0].moves.slice(0, o.intro).map(m => m.san), o.side, up, o.name)}<span><b>${esc(o.name)}</b><small>${esc(o.summary)}</small></span></a>`).join('')}</div></section>` : ''; }).join('')}`;
  return { url, html: shell({ title: 'Chess openings explained: main lines, ideas and plans', description: 'Learn chess openings with every move explained: Italian Game, Ruy Lopez, Sicilian, Caro-Kann, French, London System, Queen\u2019s Gambit and more. Read the main lines, then practise them.', url, up, body, data: crumbs([['Openings', url]]) }) };
}
export function readOpenings(dir = root) {
  const { openings } = JSON.parse(fs.readFileSync(path.join(dir, 'content/index.json')));
  return openings.map(id => JSON.parse(fs.readFileSync(path.join(dir, `content/openings/${id}.json`))));
}
/** Every page as { url, html }. */
export function pages(all = readOpenings()) { return [indexPage(all), ...all.map(o => openingPage(o, all))]; }
/** One page by address, for the local server. */
export function pageAt(url) { const all = readOpenings(), o = all.find(x => url === `openings/${slug(x)}/`); return url === 'openings/' ? indexPage(all) : o ? openingPage(o, all) : null; }
export const sitemap = list => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['', ...list.map(p => p.url)].map(u => `<url><loc>${SITE_URL}${u}</loc></url>`).join('\n')}\n</urlset>\n`;

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const dir = process.argv[2];
  if (!dir) { console.error('usage: node scripts/build-pages.mjs <site folder>'); process.exit(1); }
  const list = pages();
  for (const p of list) { fs.mkdirSync(path.join(dir, p.url), { recursive: true }); fs.writeFileSync(path.join(dir, p.url, 'index.html'), p.html); }
  fs.writeFileSync(path.join(dir, 'sitemap.xml'), sitemap(list));
  // These two are written with the first address. SITE_URL in src/config.js is the only place to change it.
  for (const f of ['index.html', 'robots.txt']) { const p = path.join(dir, f); if (fs.existsSync(p)) fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replaceAll('https://archithvenkatesh.github.io/chessboost/', SITE_URL)); }
  console.log(`${list.length} pages written`);
}
