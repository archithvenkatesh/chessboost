#!/usr/bin/env node
/**
 * Makes the first load fast. The deploy runs it last, on the finished site folder:
 *   node scripts/build-site.mjs <site folder>
 * 1. content/all.json: every opening in one file, instead of one request each. It is made from the files in the
 *    site folder, so when payments are on it holds no Pro lessons (split-pro.mjs runs before this).
 * 2. index.html: a preload line for that file and for every module the app starts with, so the browser fetches
 *    them together instead of finding them one after another.
 * `npm start` does the same on the fly (serve.mjs).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function allOpenings(dir) {
  const { openings } = JSON.parse(fs.readFileSync(path.join(dir, 'content/index.json')));
  return JSON.stringify(openings.map(id => JSON.parse(fs.readFileSync(path.join(dir, `content/openings/${id}.json`)))));
}

/** Every module reached by static imports from src/main.js, as paths from the site folder. */
export function modules(dir, entry = 'src/main.js') {
  const seen = new Set(), walk = f => {
    if (seen.has(f)) return;
    seen.add(f);
    for (const [, to] of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/^(?:import|export)\s+(?:[\w$\s{},*]+?\s+from\s+)?['"](\.{1,2}\/[^'"]+)['"]/gm)) walk(path.posix.join(path.posix.dirname(f), to));
  };
  walk(entry);
  return [...seen];
}

export function withPreloads(page, dir) {
  const tags = ['<link rel="preload" href="content/all.json" as="fetch" type="application/json" crossorigin>', ...modules(dir).map(m => `<link rel="modulepreload" href="${m}">`)];
  return page.replace('<!-- preloads -->', tags.join('\n'));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const dir = process.argv[2];
  if (!dir || fs.existsSync(path.join(dir, 'package.json'))) { console.error('usage: node scripts/build-site.mjs <site folder>, a copy and never the repository'); process.exit(1); }
  fs.writeFileSync(path.join(dir, 'content/all.json'), allOpenings(dir));
  const page = path.join(dir, 'index.html');
  fs.writeFileSync(page, withPreloads(fs.readFileSync(page, 'utf8'), dir));
  console.log(`content/all.json written, ${modules(dir).length} modules preloaded`);
}
