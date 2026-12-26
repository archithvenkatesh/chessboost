/**
 * Offline support. Network first for every same-origin request, so a deploy shows at once; the cached copy is
 * used only when the network fails. The deploy workflow replaces __BUILD__ with the commit, which clears old caches.
 */
const CACHE = 'chessdart-__BUILD__';
const SHELL = ['./', './index.html', './manifest.webmanifest', './src/main.js', './src/styles/app.css', './src/styles/pro-ui.css', './src/styles/play.css', './src/styles/coach.css', './src/styles/board.css', './src/styles/tokens.css', './assets/fonts/archivo.woff2', './assets/fonts/mono.woff2', './content/all.json', './data/openings.json'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => /^chess(boost|dart)-/.test(k) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok && r.type === 'basic') { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});
