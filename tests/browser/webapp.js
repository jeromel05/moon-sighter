// The web app, the iPhone version (no App Store): installable from the browser, with an icon, full screen, and offline.
// The service worker only runs with ?sw=1 on a test server, so the other tests always get fresh files.
const L = require('./lib');
const reload = (q) => ({ eval: `location.href = location.pathname + location.search.replace(/[?&]sw=1/, '') + '${q}'; 1` });
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
module.exports = [
  ...L.ready,
  // what the home screen needs: the manifest with name, icons, full screen; Apple's icon and full-screen tags
  { eval: "await (async () => { const m = await (await fetch(document.querySelector('link[rel=manifest]').href)).json(), ok = async (u) => (await fetch(u)).ok; return [m.name, m.short_name, m.display, m.start_url, (await Promise.all(m.icons.map((i) => ok(i.src)))).every(Boolean) && m.icons.some((i) => i.sizes === '512x512'), await ok(document.querySelector('link[rel=apple-touch-icon]').href), document.querySelector('meta[name=apple-mobile-web-app-capable]').content]; })()", label: 'manifest, icons and the iPhone tags', expect: (v) => (v[0] === 'Moon spots Berlin' && v[1] === 'Moon spots' && v[2] === 'standalone' && v[3] === './' && v[4] && v[5] && v[6] === 'yes') || v },
  { eval: "[!!navigator.serviceWorker.controller, document.getElementById('installAsk').classList.contains('hide')]", label: 'on the test server without ?sw=1: no service worker, no install note', expect: (v) => (v[0] === false && v[1]) || v },
  // with the service worker: it keeps the app, and the tiles a search used
  reload('&sw=1'), { sleep: 1000 }, ...L.ready,
  { wait: "navigator.serviceWorker.controller", label: 'service worker in control', ms: 20000 },
  ...L.search,
  { eval: "await (async () => { const ks = await caches.keys(), app = await caches.open(ks.find((k) => k.startsWith('moonspots-app-'))), t = await caches.open(ks.find((k) => k.startsWith('moonspots-tiles-'))); return [ks.length, !!(await app.match('./')), !!(await app.match('tiles/overview.json')), (await t.keys()).length]; })()", label: 'app and used tiles kept', expect: (v) => (v[0] === 2 && v[1] && v[2] && v[3] >= 4) || v },
  // offline: the app still opens, and the same search works from the kept tiles
  { cdp: 'Network.emulateNetworkConditions', params: { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 } },
  { eval: "location.reload(); 1" }, { sleep: 1500 }, ...L.ready,
  ...L.search,
  { eval: "[__S.cand.n > 100, document.getElementById('err').textContent]", label: 'offline: opens and finds spots', expect: (v) => (v[0] && v[1] === '') || v },
  { cdp: 'Network.emulateNetworkConditions', params: { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 } },
  // on an iPhone in Safari: a note on how to install, once
  { cdp: 'Emulation.setUserAgentOverride', params: { userAgent: IPHONE } }, reload('&sw=1'), { sleep: 1000 }, ...L.ready,
  { eval: "const a = document.getElementById('installAsk'); [a.classList.contains('hide'), a.innerText.replace(/\\s+/g, ' '), document.getElementById('installYes').classList.contains('hide')]", label: 'iPhone: how to add it to the home screen', expect: (v) => (!v[0] && /Share in Safari, then Add to Home Screen/.test(v[1]) && v[2]) || v },
  { shot: 'iphone', viewport: true },
  { eval: "document.getElementById('installNo').click(); location.reload(); 1" }, { sleep: 1000 }, ...L.ready,
  { eval: "document.getElementById('installAsk').classList.contains('hide')", label: 'once dismissed, it stays away', expect: (v) => v === true || v },
  // opened from the home screen (standalone), and on Android: no note
  { eval: "localStorage.removeItem('moonspots-install-seen'); Object.defineProperty(navigator, 'standalone', { value: true }); 1" },
  { cdp: 'Page.addScriptToEvaluateOnNewDocument', params: { source: "Object.defineProperty(navigator, 'standalone', { value: true });" } }, { eval: 'location.reload(); 1' }, { sleep: 1000 }, ...L.ready,
  { eval: "document.getElementById('installAsk').classList.contains('hide')", label: 'opened from the home screen: no note', expect: (v) => v === true || v },
  L.noErrors
];
