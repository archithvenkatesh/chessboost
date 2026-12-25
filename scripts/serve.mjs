#!/usr/bin/env node
/** Zero-dependency static server for local development: `npm start`, then open http://localhost:5173 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pageAt } from './build-pages.mjs';
import { allOpenings, popularity, withPreloads } from './build-site.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT) || 5173;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.pgn': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };

http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = path.normalize(path.join(root, url === '/' ? 'index.html' : url));
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  if (/^\/openings(\/|$)/.test(url)) { // the reading pages are not files here: render them (scripts/build-pages.mjs)
    if (!url.endsWith('/')) { res.writeHead(302, { location: url + '/' }).end(); return; }
    const p = pageAt(url.slice(1));
    res.writeHead(p ? 200 : 404, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' }).end(p ? p.html : 'Not found'); return;
  }
  if (url === '/content/all.json') { res.writeHead(200, { 'content-type': TYPES['.json'], 'cache-control': 'no-store' }).end(allOpenings(root)); return; } // made by the deploy (scripts/build-site.mjs)
  if (url === '/data/explorer/named.json' && !fs.existsSync(file)) { const games = popularity(root); if (games) { res.writeHead(200, { 'content-type': TYPES['.json'], 'cache-control': 'no-store' }).end(JSON.stringify(games)); return; } }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(url === '/' || url === '/index.html' ? withPreloads(String(data), root) : data);
  });
}).listen(port, () => console.log(`ChessDart running at http://localhost:${port}`));
