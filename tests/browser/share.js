// Sharing a spot and opening a shared link: the message and the link, a time at which the moon is really in view, sending the
// link and the picture (with stand-ins for the phone's share sheet), copying where there is none, the Android app's own way;
// and what the link does for the friend: place, date and time, without touching what their app remembers, and without the
// place ever being in a request. Broken links do nothing.
const L = require('./lib');
const ans = "document.getElementById('ansGo').innerText.replace(/\\n+/g, ' | ')";
const stub = "window.__sent = []; Object.defineProperty(navigator, 'share', { configurable: true, value: async (d) => { __sent.push(d); } }); Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });";
const tick = 'await new Promise((r) => setTimeout(r, 400));';
const until = (what) => `for (let i = 0; i < 100 && !(${what}); i++) await new Promise((r) => setTimeout(r, 100));`; // (a slow machine takes a while over the picture)
const open = (hash, extra = '') => ({ eval: `location.href = location.pathname + location.search + '${extra}' + '${hash}'; 1` });
module.exports = [
  ...L.ready, ...L.search,
  { eval: "document.getElementById('ansGo').click(); document.getElementById('shareBtn').click(); " + tick + " const d = __ev.share.data; [document.getElementById('shareMsg').textContent, d.url, __S.sel]", label: 'the message and the link',
    expect: (v) => (/^Moon from .+, Tue 24 Nov, 21:00\. Look ESE, 46° high\.$/.test(v[0]) && /\/#meet=52\.\d{5}_13\.\d{5}_moon_202611242000$/.test(v[1])) || v },
  { shot: 'box', clipFrom: 'spotCard' },
  { eval: "const c = document.getElementById('shareCv').getContext('2d'), px = (x, y) => [...c.getImageData(x, y, 1, 1).data].slice(0, 3); [px(540, 516), px(1070, 300), px(20, 1070)]", label: 'the picture: the moon in the middle, sky, ground', expect: (v) => (v[0][0] > 200 && v[1][2] > v[1][0] && v[1][0] < 60 && v[2][0] < 40) || JSON.stringify(v) },
  // hidden at the chosen time: the next time it is in view goes out instead
  { eval: "const n = __S.track.n; let i = 0, s = -1, k0 = __S.tIdx; for (; i < __S.cand.n; i++) { const r = __S.vis.clr.subarray(i * n, (i + 1) * n); if (r[k0] <= 0) { s = r.findIndex((v, k) => k > k0 && v > 0 && __S.vis.active[k]); if (s > 0) break; } } __ev.select(i); [__ev.share.k === s, __S.tIdx === k0, __ev.share.data.url.slice(-12)]", label: 'hidden now: the next time in view is shared', expect: (v) => (v[0] && v[1] && v[2] !== '202611242000') || v },
  // the share sheet
  { eval: stub + "document.getElementById('shareLink').click(); " + until('__sent.length === 1') + " document.getElementById('sharePic').click(); " + until('__sent.length === 2') + tick + " const [a, b] = __sent; [__sent.length, a.url === __ev.share.data.url, a.text === __ev.share.data.text, b.files[0].type, b.files[0].size > 5000, b.text.includes(a.url)]", label: 'link and picture sent', expect: (v) => (v[0] === 2 && v[1] && v[2] && v[3] === 'image/png' && v[4] && v[5]) || v },
  { eval: "navigator.share = 1; Object.defineProperty(navigator, 'share', { configurable: true, value: async () => { throw new DOMException('x', 'AbortError'); } }); document.getElementById('shareLink').click(); " + tick + " document.getElementById('shareNote').textContent", label: 'closed without sending: nothing more', expect: (v) => v === '' || v },
  { eval: "Object.defineProperty(navigator, 'share', { configurable: true, value: undefined }); let got = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { got = t; } } }); document.getElementById('shareLink').click(); " + tick + " [document.getElementById('shareNote').textContent, got.endsWith(__ev.share.data.url)]", label: 'no share sheet: copied', expect: (v) => (/^Copied/.test(v[0]) && v[1]) || v },
  { eval: "Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined }); document.getElementById('shareCopy').click(); " + tick + " document.getElementById('shareNote').textContent === __ev.share.data.url", label: 'no clipboard either: the link to copy by hand', expect: (v) => v === true },
  { eval: "document.getElementById('shareX').click(); document.getElementById('shareBox').classList.contains('hide')", label: 'closed', expect: (v) => v === true },
  // links that are not one of ours, or make no sense
  { eval: "['#meet=52.5_13.4_moon_202611242000', '#meet=95_13.4_moon_202611242000', '#meet=52.5_190_moon_202611242000', '#meet=52.5_13.4_mars_202611242000', '#meet=52.5_13.4_sun_202602312000', '#meet=52.5_13.4_sun_202611242570', '#sky', '', '#meet=52.5_13.4_moon_2026112420001', '#meet=52.5_13.4_moon_202611242000.', '#meet=52.5_13.4_moon_202611242000&x=1'].map((h) => !!__ev.meetFrom(h)).join()", label: 'only sound links', expect: (v) => v === 'true' + ',false'.repeat(8) + ',true,true' || v },
  // the friend: a remembered place in the app already, opens a link for 02:00 on the 26th (the night of the 25th)
  { eval: "localStorage.clear(); localStorage.setItem('moonspots-place', '{\"lat\":52.4865,\"lon\":13.4247,\"name\":\"\",\"tz\":\"\"}'); 1" }, open('#meet=52.49123_13.41321_moon_202611260100', '&auto=1'), { sleep: 1000 }, ...L.ready,
  { wait: "__S.vis && !__S.busy", label: 'searched around it', ms: 120000 },
  { eval: "[" + ans + ", __S.date, document.querySelector('#tNow b').textContent, __S.lat, __S.lon, __S.sel >= 0, location.hash, document.getElementById('ansRoute').href]", label: 'the meeting point, the night before, 02:00',
    expect: (v) => (/^Meet at 02:00, Thu 26 Nov \| Moon \d+° high in the [NESW]+/.test(v[0]) && v[1] === '2026-11-25' && v[2] === '02:00' && v[3] === 52.49123 && v[4] === 13.41321 && v[5] && v[6] === '' && /query=52\.491230,13\.413210$/.test(v[7])) || v },
  // the meeting point is no spot of this search: it was measured itself, not one across the street
  { eval: "const [x, y] = __S.scene.proj.toXY(__S.meet.lat, __S.meet.lon), C = __S.cand; [Math.hypot(C.x[__S.sel] - x, C.y[__S.sel] - y) < 1.6, C.x.length === C.n && C.name.length === C.n && C.side.length === C.n, __S.horBare.length === C.n * Core.NB]", label: 'the very point, measured', expect: (v) => v.every(Boolean) || v },
  { shot: 'friend', viewport: true },
  { eval: "JSON.stringify(Object.assign({}, localStorage))", label: 'their own place stays remembered, the meeting point is not', expect: (v) => (/52\.4865/.test(v) && !/49123|41321/.test(v) && !/moonspots-body/.test(v)) || v },
  { requests: true, label: 'the place is in no request', expect: (urls) => !urls.some((u) => /49123|41321/.test(u)) || urls.filter((u) => /49123/.test(u)).join(' ') },
  { eval: "document.getElementById('ansX').click(); [" + ans + ", document.getElementById('ansRoute').classList.contains('hide')]", label: 'closed: the usual answer', expect: (v) => (/^Tomorrow night: /.test(v[0]) && v[1]) || v },
  // a second link while the app is open, for the sun
  { eval: "location.hash = '#meet=52.49910_13.41750_sun_202611251100'; 1" }, { sleep: 600 }, { wait: "__S.vis && !__S.busy", label: 'searched', ms: 120000 },
  { eval: "[" + ans + ", __S.body, location.hash, localStorage.getItem('moonspots-body'), document.getElementById('tab-map').classList.contains('on')]", label: 'a link opened while the app is open', expect: (v) => (/^Meet at 12:00, Wed 25 Nov \| Sun 17° high/.test(v[0]) && v[1] === 'sun' && v[2] === '' && v[3] === null && v[4]) || v },
  // another date chosen, then a new search: its time line is left alone
  L.setDate('2026-11-28'), L.atTime('12:00'), { eval: "document.getElementById('radius').dispatchEvent(new Event('change')); document.getElementById('go').click(); 1" }, { sleep: 300 }, { wait: "__S.vis && !__S.busy", label: 'searched again', ms: 120000 },
  { eval: "[__S.date, __S.tIdx > 0 && __S.tIdx < __S.track.n - 1]", label: 'another day stays as it is', expect: (v) => (v[0] === '2026-11-28' && v[1]) || v },
  // a link opened while a search is running: that one is given up, the meeting point's is made
  { eval: "document.getElementById('radius').dispatchEvent(new Event('change')); document.getElementById('go').click(); await new Promise((r) => setTimeout(r, 200)); const busy = __S.busy; location.hash = '#meet=52.49123_13.41321_sun_202611251100'; busy", label: 'a search under way', expect: (v) => v === true }, { sleep: 500 }, { wait: "__S.vis && !__S.busy", label: 'searched', ms: 120000 },
  { eval: "[__S.pending, __S.sel >= 0, __S.lat]", label: 'searched around the meeting point', expect: (v) => (!v[0] && v[1] && v[2] === 52.49123) || v },
  // back in the app long after the meeting: tonight again
  { eval: "__S.resumeAfter = 0; const hide = (h) => { Object.defineProperty(document, 'visibilityState', { configurable: true, value: h ? 'hidden' : 'visible' }); document.dispatchEvent(new Event('visibilitychange')); }; hide(true); hide(false); const soon = !!__S.meet; __S.meet.t = Date.now() - 3 * 3600000; hide(true); await new Promise((r) => setTimeout(r, 20)); hide(false); __S.resumeAfter = 1800000; [soon, !!__S.meet, __S.date, " + ans + "]", label: 'over: back to today', expect: (v) => (v[0] && !v[1] && v[2] === '2026-11-24' && /^Today/.test(v[3])) || v },
  { eval: "document.querySelector('#bodySeg [data-b=moon]').click(); !__S.meet", label: 'gone once something else is looked for', expect: (v) => v === true },
  // far away: the time is the place's own
  { eval: "location.hash = '#meet=-33.85680_151.21530_moon_202611251000'; 1" }, { sleep: 800 },
  { eval: "[" + ans + ", __S.date]", label: 'in Sydney', expect: (v) => (/^Meet at 21:00, Wed 25 Nov/.test(v[0]) && v[1] === '2026-11-25') || v },
  // inside the Android app: through its own share plugin, with a link to the web app
  { cdp: 'Page.addScriptToEvaluateOnNewDocument', params: { source: "window.__sent = []; window.Capacitor = { isNativePlatform: () => true, nativePromise: async (...a) => { __sent.push(a); } };" } },
  { eval: "localStorage.clear(); location.reload(); 1" }, { sleep: 800 }, ...L.ready, { wait: "__S.vis && !__S.busy && __S.nights", label: 'the app searched', ms: 120000 },
  { eval: "document.getElementById('ansGo').click(); document.getElementById('shareBtn').click(); document.getElementById('shareLink').click(); document.getElementById('sharePic').click(); " + until("__sent.filter((s) => s[0] === 'ShareSheet').length === 2") + " const [a, b] = __sent.filter((s) => s[0] === 'ShareSheet'); [a[1], a[2].text.split('\\n')[1], b[2].png.slice(0, 8), 'png' in a[2]]", label: 'Android: its own share sheet', expect: (v) => (v[0] === 'share' && /^https:\/\/jeromel05\.github\.io\/moon-sighter\/#meet=/.test(v[1]) && v[2] === 'iVBORw0K' && !v[3]) || v },
  L.noErrors
];
