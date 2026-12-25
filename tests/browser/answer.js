// The answer at the top of the map tab: before a search only what is known without buildings; after one the nearest spot that
// is nearly as good as the best (worked out again here, step by step); what the forecast and a moonless night do to it; that
// it does what it says when tapped; and the search that runs by itself on opening (?auto=1).
const L = require('./lib');
const lines = "[...document.querySelectorAll('#ansGo span')].map((e) => (e.classList.contains('hide') ? '' : e.textContent))";
const say = (label, expect) => ({ eval: lines, label, expect: (v) => expect(v) === true || JSON.stringify(v) });
// a forecast with the same cloud (%) all the time, at every point of the grid
const sky = (pc) => `__S.clouds = Object.assign({}, __S.clouds, { at: __S.clouds.at + 1, pts: __S.clouds.pts.map((p) => Object.assign({}, p, { c: p.c.map(() => ${pc}), lo: p.c.map(() => ${pc}), mi: p.c.map(() => 0), hi: p.c.map(() => 0), vis: p.c.map(() => 24000), pr: p.c.map(() => 0), pp: p.c.map(() => 0) })) });`;
const redo = "document.getElementById('date').onchange();";
module.exports = [
  ...L.ready, { wait: '__S.clouds', label: 'forecast', ms: 10000 },
  say('before a search: when the moon is up, no spot named', (v) => /^Tonight: moon up 21:00–0\d:\d\d$/.test(v[0]) && /tap to find a spot$/.test(v[1])),
  { eval: "document.getElementById('ansGo').click(); __S.busy", label: 'tapping it searches', expect: (v) => v === true },
  { wait: "__S.vis && !__S.busy && __S.nights", label: 'results', ms: 120000 },
  { eval: sky(10) + redo + lines, label: 'after it: now, until when, and where', expect: (v) => (/^Tonight: best now, until \d\d:\d\d$/.test(v[0]) && /^clear · (at the pin|\d+ min from the pin): \S/.test(v[1])) || v },
  // the same choice, made slowly: each spot's longest stretch from now on, the best (at most 150 minutes), 80% of it, the nearest
  { eval: `const r = __ev.answerSpot(), tr = __S.track, n = tr.n, C = __S.cand, run = []; let top = 0;
      for (let i = 0; i < C.n; i++) { let m = 0, q = 0; if (!__S.edge[i]) for (let k = 0; k < n; k++) { if (tr.t[k] + 299999 >= Date.now() && tr.salt[k] < -6 && __S.vis.clr[i * n + k] > 0) m = Math.max(m, ++q); else q = 0; } run.push(Math.min(30, m)); top = Math.max(top, run[i]); }
      const d = (i) => Math.hypot(C.x[i] - __S.cxy[0], C.y[i] - __S.cxy[1]); let near = Infinity; for (let i = 0; i < C.n; i++) if (run[i] >= 0.8 * top) near = Math.min(near, d(i)); [Math.round(near * 10), Math.round(d(r.spot.i) * 10), run[r.spot.i] >= 0.8 * top]`,
    label: 'the nearest of the good ones', expect: (v) => (v[0] === v[1] && v[2]) || v },
  { eval: "const r = __ev.answerSpot().spot; document.getElementById('ansGo').click(); [__S.sel === r.i, __S.tIdx === r.a, document.getElementById('spotLine').textContent]", label: 'tapped: that spot, at that time', expect: (v) => (v[0] && v[1] && /visible/.test(v[2])) || v },
  { shot: 'found', viewport: true },
  // the weather: thick cloud all night, every night
  { eval: sky(100) + redo + lines, label: 'overcast: no promise', expect: (v) => (/^Tonight: clouds, moon likely hidden$/.test(v[0])) || v },
  { eval: "__S.clouds.pts.forEach((p) => { for (let i = 48; i < p.c.length; i++) p.c[i] = p.lo[i] = 5; }); __S.clouds.at++; " + redo + "await new Promise((r) => setTimeout(r, 2500)); " + lines, label: 'and the next clear night', expect: (v) => (/hidden$/.test(v[0]) && /^Next: (Wed 25|Thu 26) Nov, from \d\d:\d\d · clear$/.test(v[1])) || v },
  { eval: "document.getElementById('ansGo').click(); [__S.date, " + lines + "]", label: 'tapping goes to that night', expect: (v) => (/^2026-11-2[56]$/.test(v[0]) && /best \d\d:\d\d–\d\d:\d\d$/.test(v[1][0])) || v },
  // new moon
  L.setDate('2026-12-08'), { sleep: 2500 }, say('new moon: says so, and the next night with a moon', (v) => /^Tue 8 Dec: no moon while it is dark$/.test(v[0]) && /^Next: /.test(v[1])),
  // the pin moved: the old results are not passed off as the new place's
  L.setDate('2026-11-24'), L.pin(52.4865, 13.4247), say('the pin moved: back to the open sky', (v) => /^Tonight: moon up /.test(v[0]) && /tap to find a spot$/.test(v[1])),
  { eval: "document.querySelector('#bodySeg [data-b=sun]').click(); " + lines, label: 'the sun, at 21:00', expect: (v) => /^Today: no more sun$/.test(v[0]) || v },
  L.setDate('2026-11-25'), say('the sun tomorrow', (v) => /^Tomorrow: sun up 0\d:\d\d–1\d:\d\d$/.test(v[0])),
  // on opening, by itself: with the hint for newcomers still there
  { eval: "localStorage.clear(); location.href = location.href.split('#')[0] + '&auto=1'; 1" }, { sleep: 800 }, ...L.ready,
  { wait: "__S.vis && !__S.busy", label: 'searched by itself', ms: 120000 },
  { eval: "[" + lines + "[0], document.getElementById('mapHint').classList.contains('gone')]", label: 'the answer without a tap', expect: (v) => (/^Tonight: best now, until/.test(v[0]) && !v[1]) || v },
  // but not where it would have to ask or load (here a district that is a download)
  { eval: `localStorage.setItem('moonspots-place', JSON.stringify({ lat: ${L.NORTH[0]}, lon: ${L.NORTH[1]}, name: '', tz: '' })); location.reload(); 1` }, { sleep: 800 }, ...L.ready, { sleep: 700 },
  { eval: "[__S.busy, !!__S.cand, document.getElementById('packAsk').classList.contains('hide')]", label: 'no search on opening where data is missing', expect: (v) => (!v[0] && !v[1] && v[2]) || v },
  // a small phone in German: the first line whole, and no wider than the screen
  { eval: "localStorage.setItem('moonspots-lang', 'de'); localStorage.removeItem('moonspots-place'); location.reload(); 1" }, { cdp: 'Emulation.setDeviceMetricsOverride', params: { width: 320, height: 568, deviceScaleFactor: 2, mobile: true } }, { sleep: 800 }, ...L.ready,
  { wait: "__S.vis && !__S.busy", label: 'searched', ms: 120000 },
  { eval: "window.scrollTo(0, 0); const a = document.querySelector('.a1'), r = (id) => document.getElementById(id).getBoundingClientRect(); [a.textContent, a.scrollWidth <= a.clientWidth, r('ans').height, r('tl').bottom <= r('tabs').top]", label: '320 × 568, German', expect: (v) => (/^Heute Nacht: ideal jetzt, bis/.test(v[0]) && v[1] && v[2] <= 44 && v[3]) || v },
  // Tromsø: the midnight sun and the polar night
  { cdp: 'Emulation.setDeviceMetricsOverride', params: { width: 360, height: 780, deviceScaleFactor: 2, mobile: true } },
  { eval: "localStorage.clear(); localStorage.setItem('moonspots-body', 'sun'); location.href = location.pathname + location.search.replace('&auto=1', '') + '&place=69.65,18.96,Europe/Oslo'; 1" }, { sleep: 800 }, ...L.ready,
  L.setDate('2026-12-21'), say('the polar night', (v) => /: the sun does not rise$/.test(v[0])), L.setDate('2026-06-21'), say('the midnight sun', (v) => /: the sun does not set$/.test(v[0])),
  L.noErrors
];
