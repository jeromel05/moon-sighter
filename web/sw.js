// Moon spots as a web app (on an iPhone: Safari → Share → Add to Home Screen). This service worker keeps the app and the
// map tiles it has used, so it opens and works offline. tools/web-site.sh stamps the two versions below: a new app
// replaces the cached app, and new map data the cached tiles. Downloaded area packs are kept by the app itself
// (IndexedDB), and the cloud forecast always comes from the network, so neither passes through here.
const APP_V = 'dev', TILES_V = 'dev';
const APP = 'moonspots-app-' + APP_V, TILES = 'moonspots-tiles-' + TILES_V, BASE = new URL('./', self.location).pathname;
const SHELL = ['./', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'tiles/index.json', 'tiles/overview.json', 'tiles/world.json', 'tiles/terrain/index.json'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(APP).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'no-cache' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('moonspots-') && k !== APP && k !== TILES).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// the app itself: the network first, so an update shows at the next start; the copy kept here when offline or slow (3 s).
// (Or when the server answers with an error.) With no copy kept, it waits for the network however slow; an answer that comes late is still kept for next time.
async function fresh(req, key) {
  const c = await caches.open(APP), net = fetch(req).then((r) => { if (r.ok) c.put(key, r.clone()); return r; });
  net.catch(() => { /* offline: answered from the copy below */ });
  const r = await Promise.race([net, new Promise((ok) => setTimeout(ok, 3000))]).catch(() => null);
  if (r && r.ok) return r;
  const hit = await c.match(key); return hit || net;
}
// a map tile: the kept copy, else fetched once and kept. The browser's own copy may be from before this version of the map
// data, and would be kept here for good: it is used only if the server says it is still current (no-cache).
async function kept(req) {
  const c = await caches.open(TILES), hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(new Request(req, { cache: 'no-cache' })); if (r.ok) c.put(req, r.clone()); return r;
}
self.addEventListener('fetch', (e) => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== self.location.origin || !u.pathname.startsWith(BASE)) return; // packs and forecasts: straight to the network
  const rel = u.pathname.slice(BASE.length);
  if (/^tiles\/(t_[-\d]+_[-\d]+|cafes)\.json$/.test(rel) || /^tiles\/terrain\/\w+\.bin\.gz$/.test(rel)) e.respondWith(kept(req)); // map tiles, the cafés, and the built-in terrain squares
  else if (rel === '' || rel === 'index.html') e.respondWith(fresh(req, './')); // the app, with or without ?… (other pages are not the app)
  else if (SHELL.includes(rel)) e.respondWith(fresh(req, rel));
});
