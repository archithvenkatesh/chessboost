import test from 'node:test';
import assert from 'node:assert/strict';
import { pages, readOpenings, slug, sitemap } from '../scripts/build-pages.mjs';

const all = readOpenings(), list = pages(all);

test('every course has its own page with its own title and address', () => {
  assert.equal(list.length, all.length + 1);
  assert.equal(new Set(list.map(p => p.url)).size, list.length);
  assert.equal(new Set(list.map(p => p.html.match(/<title>(.*?)<\/title>/)[1])).size, list.length);
  for (const p of list) { assert.match(p.url, /^openings\/([a-z0-9-]+\/)?$/); assert.doesNotMatch(p.html, /undefined|\[object|NaN/); assert.equal((p.html.match(/<h1/g) || []).length, 1); }
  assert.equal((sitemap(list).match(/<loc>/g) || []).length, list.length + 1);
});
test('pages hold the free lines in full and Pro lines by name only', () => {
  for (const o of all) {
    const { html } = list.find(p => p.url === `openings/${slug(o)}/`);
    for (const l of o.lines) assert.equal(html.includes(`id="${l.id}"`), !!l.free, `${o.id}/${l.id}`);
  }
});
test('links between the pages lead somewhere', () => {
  const urls = new Set(list.map(p => p.url));
  for (const p of list) for (const [, to] of p.html.matchAll(/href="\.\.\/([a-z0-9-]+)\/"/g)) if (p.url !== 'openings/') assert.ok(urls.has(`openings/${to}/`), to);
});
