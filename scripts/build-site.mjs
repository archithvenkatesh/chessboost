#!/usr/bin/env node
/**
 * Makes the first load fast. The deploy runs it last, on the finished site folder:
 *   node scripts/build-site.mjs <site folder>
 * 1. content/all.json: every opening in one file, instead of one request each. It is made from the files in the
 *    site folder, so when payments are on it holds no Pro lessons (split-pro.mjs runs before this).
 * 2. One script and one stylesheet instead of sixty files (esbuild, only used here: the source stays plain modules that
 *    run without a build). The script goes to src/dist/, where its relative addresses mean the same as in src/core/.
 * 3. data/explorer/named.json: how often each named opening is played, when the statistics came without it, so the
 *    Explorer lists popular openings first.
 * `npm start` serves the plain modules, with a preload line for each (serve.mjs).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { shardOf } from '../src/core/poskey.js';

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

/** { "<position id>": games } for every named opening in the statistics, or null without statistics. */
export function popularity(dir) {
  const at = path.join(dir, 'data/explorer');
  if (!fs.existsSync(path.join(at, 'meta.json'))) return null;
  const { list } = JSON.parse(fs.readFileSync(path.join(dir, 'data/openings.json'))), shards = {}, out = {};
  for (const [, , , id] of list) {
    const s = shardOf(id), file = path.join(at, `${s}.json`);
    const row = (shards[s] ??= fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {})[id];
    if (row) out[id] = row[0];
  }
  return out;
}

const DATA = '<link rel="preload" href="content/all.json" as="fetch" type="application/json" crossorigin>';
export function withPreloads(page, dir) {
  const tags = [DATA, ...modules(dir).map(m => `<link rel="modulepreload" href="${m}">`)];
  return page.replace('<!-- preloads -->', tags.join('\n'));
}

const ESBUILD = 'esbuild@0.28.2', LINKS = /(?:<link rel="stylesheet" href="[^"]+">\n)+/;
/** Packs the script and the styles into one file each, named after their content, and points the page and sw.js at them. */
export function bundle(dir) {
  const esbuild = (args, input) => execFileSync('npx', ['--yes', ESBUILD, '--minify', '--log-level=warning', ...args], { cwd: dir, input, maxBuffer: 1e8 });
  const write = (folder, ext, data) => { const f = `${folder}/app.${createHash('sha256').update(data).digest('hex').slice(0, 10)}.${ext}`; fs.mkdirSync(path.join(dir, folder), { recursive: true }); fs.writeFileSync(path.join(dir, f), data); return f; };
  const at = path.join(dir, 'index.html'), page = fs.readFileSync(at, 'utf8'), styles = [...LINKS.exec(page)[0].matchAll(/href="([^"]+)"/g)].map(m => m[1]);
  const js = write('src/dist', 'js', esbuild(['src/main.js', '--bundle', '--format=esm', '--target=es2022']));
  const css = write('src/styles', 'css', esbuild(['--loader=css'], styles.map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')));
  if (!page.includes('src="src/main.js"') || !page.includes('<!-- preloads -->')) throw new Error('index.html changed: update bundle()');
  fs.writeFileSync(at, page.replace(LINKS, `<link rel="stylesheet" href="${css}">\n`).replace('<!-- preloads -->', `<link rel="modulepreload" href="${js}">\n${DATA}`).replace('src="src/main.js"', `src="${js}"`));
  const sw = path.join(dir, 'sw.js');
  fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace("'./src/main.js'", `'./${js}'`).replace(/(?:'\.\/src\/styles\/[a-z-]+\.css', )+/, `'./${css}', `));
  return [js, css];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const dir = process.argv[2];
  if (!dir || fs.existsSync(path.join(dir, 'package.json'))) { console.error('usage: node scripts/build-site.mjs <site folder>, a copy and never the repository'); process.exit(1); }
  fs.writeFileSync(path.join(dir, 'content/all.json'), allOpenings(dir));
  const named = path.join(dir, 'data/explorer/named.json'), games = fs.existsSync(named) ? null : popularity(dir);
  if (games) fs.writeFileSync(named, JSON.stringify(games));
  console.log(`content/all.json written, app packed into ${bundle(dir).join(' and ')}`);
}
