// Hills and mountains (phase 2 of docs/global-plan.md): the terrain's horizon at the pin, from the squares built into the
// app (around Berlin) or fetched from the terrain site (a stand-in with one square, the eastern Alps) and kept on the
// device. The moon counts as up once it clears the hills; the timeline, the 3D sky and the spots' skylines show them.
const L = require('./lib');
const info = "document.getElementById('terrInfo').textContent";
const terrNow = "[!!__ev.terr.hor, __ev.terr.hor ? Math.round(__ev.terr.hor.ground) : null, __ev.terr.hor ? Math.round(Math.max(...__ev.terr.hor) * 10) / 10 : null, " + info + "]";
const fetched = "performance.getEntriesByType('resource').map((e) => e.name).filter((n) => /\\/host\\/terrain\\//.test(n)).map((n) => n.split('/host/terrain/')[1])";
const waitTerr = (label) => ({ wait: "__ev.terr.tried && Math.abs(__ev.terr.tried[0] - __S.lat) < 1e-9 && !/Loading/.test(" + info + ")", label, ms: 20000 }); // worked out (or failed) for this pin
// the first moment the moon is up, by the plain horizon and over the hills
// the events worked out with the place's horizon (or with none, once it is known there is none)
const waitEvents = (where) => ({ wait: "__ev.list() && __ev.evHv() === __ev.terr.phVer && __ev.evHor()", label: where + ': events with the terrain', ms: 30000 });
const rise = "const tr = __S.track, first = (f) => { for (let k = 0; k < tr.n; k++) if (f(k)) return k; return -1; }; [first((k) => tr.alt[k] > -0.27), first((k) => tr.alt[k] > (tr.hz ? tr.hz[k] : 0) - 0.27)]";
module.exports = [
  ...L.ready,
  // Berlin: built in, nothing fetched; the land around is flat (a few tenths of a degree at most)
  waitTerr('Berlin terrain'),
  { eval: terrNow, label: 'Berlin: ground about 40 m, no hills to speak of', expect: (v) => (v[0] && v[1] > 25 && v[1] < 70 && v[2] < 0.5 && /no hills to speak of/.test(v[3])) || v },
  { eval: fetched, label: 'Berlin: no request to the terrain site', expect: (v) => v.length === 0 || v },
  // a search: every spot's skyline is at least the terrain's
  ...L.search,
  { eval: "const T = __ev.terr.hor, H = __S.horBare; let low = 0; for (let i = 0; i < __S.cand.n; i++) for (let b = 0; b < 720; b++) if (H[i * 720 + b] < T[b] - 1e-6) low++; low", label: 'the spots’ skylines include the terrain', expect: (v) => v === 0 || v + ' bins below it' },
  // a search straight after moving the pin uses that pin's terrain: once done, the results stay current
  L.pin(52.5075, 13.4300, true), { wait: "__S.cand && __S.vis && !__S.busy && document.querySelector('#nights .it')", label: 'search', ms: 120000 }, { sleep: 600 },
  { eval: "[__S.pending, document.getElementById('go').classList.contains('gone'), Math.abs(__ev.terr.at[0] - 52.5075) < 1e-9]", label: 'moved and searched at once: still current', expect: (v) => (v[0] === false && v[1] && v[2]) || v },
  // the horizons are worked out in a worker, not on the page
  { eval: "[__ev.tw.used, __ev.tw.page]", label: 'the horizon in a worker', expect: (v) => (v[0] > 0 && v[1] === 0) || v },
  // the events are the place's (central Berlin here, not the pin): its horizon too, flat, so no hills in their texts
  waitEvents('Berlin'),
  { eval: "[Math.max(...__ev.evHor()), __ev.list().some((e) => /hills/.test(e.desc)), __ev.terr.phAt[0]]", label: 'Berlin: the events see no hills', expect: (v) => (v[0] < 0.5 && !v[1] && v[2] === 52.52) || v },
  // no connection the first time: a flat horizon, said plainly; back online, the square is fetched after all
  { eval: "window.__f0 = window.fetch; window.fetch = (u, o) => (/\\/host\\/terrain\\//.test(String(u)) ? Promise.reject(new TypeError('Failed to fetch')) : window.__f0(u, o)); 1" },
  L.pin(47.4464, 12.3922), waitTerr('Kitzbühel, offline'),
  { eval: "[!!__ev.terr.hor, __ev.terr.net, " + info + "]", label: 'offline: flat, and said so', expect: (v) => (!v[0] && v[1] === true && /Not available here \(Failed to fetch\)/.test(v[2])) || v },
  { eval: "window.fetch = window.__f0; window.dispatchEvent(new Event('online')); 1" },
  { wait: "!!__ev.terr.hor && !/Loading/.test(" + info + ")", label: 'back online: fetched after all', ms: 20000 },
  // Kitzbühel, among the Alps: the square is fetched (named by its corner, nothing else), the ridges stand several degrees high
  { eval: terrNow, label: 'Kitzbühel: in a valley about 760 m up, ridges well above 5°', expect: (v) => (v[0] && v[1] > 650 && v[1] < 1100 && v[2] > 5 && /highest ridge/.test(v[3])) || v },
  { eval: fetched, label: 'one request, for the square N45E010 only', expect: (v) => (v.length === 1 && v[0] === 'N45E010.bin.gz') || v },
  // the events again with the place's mountains: the shortest day says when the sun is over them
  waitEvents('Kitzbühel'),
  { eval: "const e = __ev.list().find((x) => /Shortest day/.test(x.title)); [Math.max(...__ev.evHor()), e && e.desc]", label: 'Kitzbühel: the shortest day, over the hills from … to …', expect: (v) => (v[0] > 5 && /Over the hills from \d\d:\d\d to \d\d:\d\d\./.test(v[1])) || v },
  // an eclipse low in the east: the moon now clears the mountains during it (from Berlin it "rises during it")
  { eval: "[__ev.lunarEclipse(Date.parse('2025-09-07T18:09:00Z')), __ev.solarEclipse(Date.parse('2026-08-12T17:37:00Z'))].map((e) => e && e.desc)", label: 'Kitzbühel: eclipses behind the mountains',
    expect: (v) => (/The moon clears the hills during it\./.test(v[0]) && (v[1] === null || /behind the hills|sets/.test(v[1]))) || v },
  // without a worker the page works it out, to the same horizon
  { eval: "window.__h1 = Array.from(__ev.terr.hor); __ev.tw.off = true; __ev.terr.at = null; await __ev.terrainUpdate(); const r = [__ev.tw.page, Array.from(__ev.terr.hor).every((x, i) => x === __h1[i])]; __ev.tw.off = false; r",
    label: 'without the worker: on the page, the same horizon', expect: (v) => (v[0] > 0 && v[1]) || v },
  // the moon rises later over the mountains than over a flat horizon; the timeline and its line say so
  L.setDate('2026-12-03'),
  { eval: rise, label: 'the moon clears the mountains later than it rises', expect: (v) => (v[0] >= 0 && v[1] > v[0] + 3) || v },
  { eval: "const tr = __S.track; let k = -1; for (let i = 0; i < tr.n; i++) if (tr.alt[i] > 0.5 && tr.alt[i] < tr.hz[i] - 0.5) { k = i; break; } __S.tIdx = k; document.getElementById('date').onchange(); await new Promise((r) => setTimeout(r, 200)); document.getElementById('tNow').textContent",
    label: 'a moment it is up but hidden: "behind the hills"', expect: (v) => /behind the hills/.test(v) || v },
  { shot: 'alps-timeline', clipFrom: 'moonCard' },
  { eval: "document.getElementById('tb-sky').click(); await new Promise((r) => setTimeout(r, 400)); 1" }, { shot: 'alps-sky', clipFrom: 'card3d' },
  { eval: "document.getElementById('v3cap').textContent", label: 'the 3D caption: over the hills, from when to when', expect: (v) => /^Over the hills \d\d:\d\d \w+ · behind them \d\d:\d\d/.test(v) || v }, L.tab('map'),
  // kept on the device: back again, no second request
  L.pin(52.499, 13.4177), waitTerr('Berlin again'), L.pin(47.4464, 12.3922), waitTerr('Kitzbühel again'),
  { eval: fetched, label: 'Kitzbühel again: the square came from the device', expect: (v) => v.length === 1 || v },
  // Munich needs a square the stand-in lacks (west of 10°E): no horizon, said plainly, and a flat one used
  L.pin(48.137, 11.575), waitTerr('Munich terrain'),
  { eval: terrNow, label: 'Munich: a square missing, the horizon taken as flat', expect: (v) => (!v[0] && /Not available here \(HTTP 404\)/.test(v[3])) || v },
  { eval: "__S.track.hz === undefined", label: 'no terrain in the track', expect: (v) => v === true },
  // turned off: nothing fetched, a flat horizon
  L.pin(47.4464, 12.3922), waitTerr('Kitzbühel'),
  { eval: "const c = document.getElementById('terrOn'); c.click(); await new Promise((r) => setTimeout(r, 300)); [__ev.terr.hor, " + info + ", localStorage.getItem('moonspots-terrain'), __S.track.hz === undefined]", label: 'Settings: off', expect: (v) => (v[0] === null && /^Off/.test(v[1]) && v[2] === '0' && v[3]) || v },
  { eval: "document.getElementById('terrOn').click(); 1" }, waitTerr('on again'), { eval: "!!__ev.terr.hor", label: 'on again', expect: (v) => v === true },
  L.noErrors
];
