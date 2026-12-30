// A bad connection: the app's own index arriving late, street tiles that do not load, a hotel's log-in page in place of the
// terrain, and a district download that goes quiet halfway. Each says so where it matters, and recovers by itself.
const L = require('./lib');
const KB = [47.4464, 12.3922], info = "document.getElementById('terrInfo').textContent";
const asked = "!document.getElementById('packAsk').classList.contains('hide')", status = "document.getElementById('status').textContent";
const stored = (v) => "await new Promise((r) => { const q = indexedDB.open('moonspots'); q.onsuccess = () => { const s = q.result.transaction('kv', 'readwrite').objectStore('kv'), g = " + v + "; g.onsuccess = () => r(g.result && (g.result.byteLength || 1)); }; })";
// the page's fetch, with some answers replaced: window.__bad(url, options) gives a promise, or nothing to go on as usual
const hook = "window.__f0 = window.__f0 || window.fetch; window.fetch = (u, o) => { const b = window.__bad && window.__bad(String(u && u.url || u), o); return b || window.__f0(u, o); };";
module.exports = [
  // the index takes 6 s: the page has started long before (without it Berlin's map data was given up for the whole visit)
  { cdp: 'Page.addScriptToEvaluateOnNewDocument', params: { source: hook + " if (/late=1/.test(location.search)) window.__bad = (u) => (/tiles\\/index\\.json/.test(u) ? new Promise((r) => setTimeout(r, 6000)).then(() => window.__f0(u, { cache: 'no-store' })) : null);" } },
  { eval: "localStorage.setItem('moonspots-streets', '1'); location.href = location.href + '&late=1'; 1" }, { sleep: 800 }, ...L.ready,
  { eval: "document.getElementById('go').click(); const [x, y] = __ev.mp.toXY(__S.lat, __S.lon); Object.assign(__S.view, { cx: x, cy: y, scale: 0.4 }); __ev.drawMap(); await new Promise((r) => setTimeout(r, 300)); [!!__S.baked, " + status + "]", label: 'started without the index: a search waits for it', expect: (v) => (!v[0] && /Loading the map data/.test(v[1])) || v },
  { wait: "__S.cand && __S.vis && !__S.busy", label: 'the index came, and the search went on', ms: 60000 }, { wait: "document.querySelectorAll('#packList .it').length >= 2", label: 'the districts listed', ms: 10000, optional: true },
  { eval: "[!!__S.baked, !!__S.far, __S.cand.n > 300, __S.packsHave.size, document.querySelectorAll('#packList .it').length, __ev.fm.fetched]", label: 'Berlin’s own map data, and nothing asked of OpenFreeMap', expect: (v) => (v[0] && !v[1] && v[2] && v[4] >= 2 && v[5] === 0) || v },
  { eval: "location.href = location.href.replace('&late=1', ''); 1" }, { sleep: 800 }, ...L.ready,
  // street tiles that fail: the map says so; half a minute later (or once back online) they are asked for again
  { eval: "window.__urls = []; window.__bad = (u) => (/\\/host\\/ofm\\/\\d/.test(u) ? (window.__urls.push(u), Promise.resolve(new Response('', { status: 503 }))) : null); 1" },
  L.pin(...KB), { sleep: 700 }, // (the map glides there for half a second; only then does a view set here stay)
  { eval: "const [x, y] = __ev.mp.toXY(47.4464, 12.3922); Object.assign(__S.view, { cx: x, cy: y, scale: 0.12 }); __ev.drawMap(); 1" },
  { wait: "__ev.farFailed() && __ev.fm.loading.size === 0", label: 'street tiles failed', ms: 20000 }, { sleep: 300 },
  // the message under the search box (drawn on the canvas: its light letters), with nothing lying over it
  { eval: "const cv = document.getElementById('map'), c = cv.getContext('2d'), d = cv.width / cv.clientWidth, px = () => [...c.getImageData(cv.width / 2 - 60 * d, 72 * d, 120 * d, 22 * d).data].filter((x, i) => i % 4 < 3 && x > 150).length; const a = px(); __ev.drawMap(); await new Promise((r) => setTimeout(r, 200)); const r = cv.getBoundingClientRect(), clear = [-90, 0, 90].every((dx) => document.elementFromPoint(r.left + r.width / 2 + dx, r.top + 83) === cv); [a > 100, window.__urls.length - new Set(window.__urls).size, !!__ev.fm.retry, clear]", label: 'said so on the map; no tile asked for twice yet, but later', expect: (v) => (v[0] && v[1] === 0 && v[2] && v[3]) || v },
  { shot: 'streets-failed', clipFrom: 'mapCard' },
  { eval: "window.__bad = null; for (const k of __ev.fm.failed.keys()) __ev.fm.failed.set(k, Date.now() - 31000); __ev.farRetry(); 1" }, // (the timer's work, half a minute on)
  { wait: "!__ev.farFailed() && __ev.fm.view && [...__ev.fm.view].every((k) => __ev.fm.tiles.has(k))", label: 'loaded after all, untouched', ms: 20000 },
  // terrain: an answer that is no terrain is not kept; the real one is fetched once there is a real connection
  { wait: "!!__ev.terr.hor && !/Loading/.test(" + info + ")", label: 'Kitzbühel’s terrain', ms: 20000 },
  { eval: "window.__bad = (u) => (/\\/host\\/terrain\\//.test(u) ? Promise.resolve(new Response('<html>Please log in</html>', { status: 200 })) : null); __ev.terr.squares.clear(); __ev.terr.at = null; " + stored("s.delete('terrain:N45E010')") + "; await __ev.terrainUpdate(); 1" },
  { wait: "!__ev.terr.hor && /Not available here/.test(" + info + ")", label: 'a log-in page instead: a flat horizon', ms: 20000 },
  { eval: "[" + info + ", __ev.terr.net, " + stored("s.get('terrain:N45E010')") + "]", label: 'said so, to be tried again, and not kept', expect: (v) => (/not terrain data/.test(v[0]) && v[1] === true && !v[2]) || v },
  { eval: "window.__bad = null; window.dispatchEvent(new Event('online')); 1" }, { wait: "!!__ev.terr.hor && !/Loading/.test(" + info + ")", label: 'back online: fetched', ms: 20000 },
  // a damaged square an older version kept: replaced
  { eval: stored("s.put(new Uint8Array([60, 104, 116, 109, 108]).buffer, 'terrain:N45E010')") + "; __ev.terr.squares.clear(); __ev.terr.at = null; await __ev.terrainUpdate(); await new Promise((r) => setTimeout(r, 300)); [!!__ev.terr.hor, " + stored("s.get('terrain:N45E010')") + "]", label: 'a damaged square on the device: fetched again', expect: (v) => (v[0] && v[1] > 1000) || v },
  // the kept connection to the storage lost without a word: opened again; and a slow answer after the app was in the background is waited for
  { eval: "await __ev.idb('put', 'try', { v: 7 }); (await __ev.kv.p).close(); const a = await __ev.idb('get', 'try'), b = await __ev.idb('get', 'try'); [a && a.v, b && b.v]", label: 'a lost connection is opened again', expect: (v) => (v[0] === 7 && v[1] === 7) || v },
  { eval: "const K = __ev.kv, ms = K.ms, get = IDBObjectStore.prototype.get, hide = (h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }; K.ms = 250; IDBObjectStore.prototype.get = function (k) { const o = { result: { v: 7 } }; setTimeout(() => o.onsuccess(), 600); return o; }; hide(true); const p = __ev.idb('get', 'try'); await new Promise((r) => setTimeout(r, 480)); hide(false); const v = await p; IDBObjectStore.prototype.get = get; delete document.hidden; K.ms = ms; await __ev.idb('del', 'try'); v && v.v", label: 'back from the background: storage gets its time', expect: (v) => v === 7 || v },
  // storage that never answers (the browser's own database stuck): given up, and the terrain comes from the network
  { eval: "const T = __ev.terr, K = __ev.kv, ms = K.ms, n0 = performance.getEntriesByType('resource').length; indexedDB.open = () => ({}); K.p = null; K.ms = 300; T.squares.clear(); T.at = null; T.hor = null; const r = await Promise.race([__ev.terrainUpdate().then(() => 'done'), new Promise((q) => setTimeout(() => q('stuck'), 6000))]); await new Promise((q) => setTimeout(q, 300)); const got = !!T.hor; delete indexedDB.open; K.ms = ms; await new Promise((q) => setTimeout(q, 400)); [r, got, " + stored("s.get('terrain:N45E010')") + " > 1000]", label: 'storage that never answers holds nothing up', expect: (v) => (v[0] === 'done' && v[1] && v[2]) || v },
  // a district download that stops halfway without an error: given up, said so, and the next try works
  { eval: "__ev.dlw.ms = 700; window.__bad = (u, o) => (/test-north/.test(u) ? window.__f0(u, o).then(async (r) => { const b = new Uint8Array(await r.arrayBuffer()); return new Response(new ReadableStream({ start(c) { c.enqueue(b.slice(0, b.length >> 1)); o.signal.addEventListener('abort', () => c.error(o.signal.reason)); } })); }) : null); 1" },
  L.pin(...L.NORTH, true), { wait: asked, label: 'asks for Test north', ms: 20000 }, { eval: "document.getElementById('packYes').click(); 1" },
  { wait: "/Download failed/.test(" + status + ") && !__S.busy", label: 'a download that went quiet ends', ms: 20000 },
  { eval: "[" + status + ", __S.packsHave.size]", label: 'said so, nothing half kept', expect: (v) => (v[0] === 'Download failed: it stopped halfway, check the connection.' && v[1] === 0) || v },
  { eval: "window.__bad = null; __ev.dlw.ms = 30000; document.getElementById('go').click(); 1" }, { wait: asked, label: 'asks again', ms: 20000 }, { eval: "document.getElementById('packYes').click(); 1" },
  { wait: "__S.cand && __S.vis && !__S.busy && __S.packsHave.has('test-north')", label: 'the second try works', ms: 60000 },
  L.noErrors
];
