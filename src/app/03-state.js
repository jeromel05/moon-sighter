// ---------- state: error display, places, the page state S, map projection and small helpers ----------
window.addEventListener('error', (e) => { $('err').textContent += (e.message || e) + ' @' + (e.lineno || '') + '\n'; });
window.addEventListener('unhandledrejection', (e) => { $('err').textContent += 'promise: ' + (e.reason && e.reason.message || e.reason) + '\n'; });

const NB = Core.NB, BIN = Core.BIN;
const PRESETS = [
  ['Kreuzberg (Kottbusser Tor)', 52.4990, 13.4177], ['Mitte (Alexanderplatz)', 52.5219, 13.4132],
  ['Friedrichshain', 52.5108, 13.4537], ['Prenzlauer Berg', 52.5413, 13.4185], ['Neukölln (Hermannplatz)', 52.4865, 13.4247],
  ['Schöneberg', 52.4965, 13.3508], ['Charlottenburg', 52.5057, 13.3226], ['Tiergarten (Siegessäule)', 52.5145, 13.3501],
  ['Wedding (Leopoldplatz)', 52.5426, 13.3592], ['Tempelhofer Feld', 52.4730, 13.4040], ['Treptower Park', 52.4887, 13.4693]
];
const S = {
  features: null, alkis: null, trees: null, horBare: null, horLeaf: null, leafMode: 'auto', scene: null, sceneH: 0, source: '', lat: 52.4990, lon: 13.4177, radius: 1000, spacing: 30, defH: 18, eye: 1.6,
  body: 'moon', dark: true, date: '', mode: 'now', cand: null, hor: null, track: null, vis: null, tIdx: 0, sel: -1, edge: null,
  view: { cx: 0, cy: 0, scale: 0 }, resumeAfter: 30 * 60000, nightsAll: false, pending: true, runId: 0, nights: null, busy: false
};
// The place the sky is worked out for: where the observer is (events, clouds, the compass), its time zone (every clock
// time and date on screen) and its hemisphere. Within 60 km of central Berlin it is Berlin; elsewhere it follows the pin
// (placeFollow in 16-place.js). On a test server, ?place=lat,lon,zone starts the pin and the place there, in that zone.
const HOME = { lat: 52.52, lon: 13.405, tz: 'Europe/Berlin', name: 'Berlin' };
const kmTo = (la1, lo1, la2, lo2) => { const r = Math.PI / 180, a = Math.sin((la2 - la1) * r / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin((lo2 - lo1) * r / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(a))); };
const PLACE = (() => {
  const q = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('place'), m = q && q.match(/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),([\w/+-]+)$/);
  return m && Core.setZone(m[3]) ? { test: true, home: false, lat: +m[1], lon: +m[2], tz: m[3], name: '', zl: Tz.zoneAt(+m[1], +m[2]) } : Object.assign({ test: false, home: true, zl: HOME.tz }, HOME);
})();
if (PLACE.test) { S.lat = PLACE.lat; S.lon = PLACE.lon; }
const south = () => PLACE.lat < 0; // seasons, the moon's lit side and the leaves follow the hemisphere
const placeName = () => PLACE.name || TX('here', 'hier'); // the observer's label in the 3D views
// The map's projection: flat, in metres east and north of a centre (the same formula as the scene). Near Berlin (within
// 150 km of it) the centre is Berlin's, fixed, which the map data, the base map and the spots are all worked out in; far
// from it the centre is the place, and moves when the pin goes 100 km from it (mapFollow, 16-place.js). Longitudes are
// taken the short way round, so the map works across the 180° meridian. homeXY / homeLL are always Berlin's.
const MP = (() => {
  const ky = 6371008.8 * Math.PI / 180, R = Math.PI / 180, w = (a) => ((a % 360) + 540) % 360 - 180, m = { lat0: 52.5, lon0: 13.4, kx: ky * Math.cos(52.5 * R), ky, home: true, ver: 0 };
  const kxH = m.kx; m.homeXY = (la, lo) => [(lo - 13.4) * kxH, (la - 52.5) * ky]; m.homeLL = (x, y) => [52.5 + y / ky, 13.4 + x / kxH];
  m.set = (lat0, lon0, home) => { Object.assign(m, { lat0, lon0, kx: ky * Math.max(0.05, Math.cos(lat0 * R)), home }); m.ver++; }; // (not 0 at a pole)
  m.toXY = (la, lo) => [w(lo - m.lon0) * m.kx, (la - m.lat0) * ky]; m.toLL = (x, y) => [m.lat0 + y / ky, w(m.lon0 + x / m.kx)];
  return m;
})();
let OV = null; // overview base map of the built-in region (main streets, parks, water)
const two = (n) => (n < 10 ? '0' : '') + n;
const fmtMin = (m) => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? h + ' h' + (r ? ' ' + r + ' min' : '') : r + ' min'; };
const capture = (el, id) => { try { el.setPointerCapture(id); } catch (e) { /* pointer already gone */ } };
const compass = (az) => (GER ? ['N','NNO','NO','ONO','O','OSO','SO','SSO','S','SSW','SW','WSW','W','WNW','NW','NNW'] : ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'])[(Math.round(az / 22.5) % 16 + 16) % 16];
function addDays(str, n) { const [y, m, d] = str.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); }
// The night: from 16:00, or from dusk (the sun 6° down) on the hour before it if that is earlier, to 08:00, or to the
// hour after dawn if that is later, never past noon on either side. Berlin's nights are always 16:00–08:00 (dusk comes
// after 16:30, dawn before 07:45); in the far north in winter the night starts after lunch, and in the polar night it is
// noon to noon. Where the sun stays up (or never sinks 6°), the night is still 16:00–08:00: the moon may show in a light sky.
function nightWindow(str, lat = S.lat, lon = S.lon) {
  const [y, m, d] = str.split('-').map(Number), n = addDays(str, 1).split('-').map(Number), H = 3600000, STEP = 600000;
  const noon0 = Core.localToUTC(y, m, d, 12, 0), noon1 = Core.localToUTC(n[0], n[1], n[2], 12, 0), dark = (t) => Astro.sunPos(t, lat, lon).alt < -6;
  let a = Core.localToUTC(y, m, d, 16, 0), b = Core.localToUTC(n[0], n[1], n[2], 8, 0);
  // dusk falls between the last light sample and the first dark one: the hour before the light one; dawn likewise
  for (let t = noon0; t < a; t += STEP) if (dark(t)) { a = noon0 + Math.floor(Math.max(0, t - STEP - noon0) / H) * H; break; }
  for (let t = noon1; t > b; t -= STEP) if (dark(t)) { b = noon1 - Math.floor(Math.max(0, noon1 - t - STEP) / H) * H; break; }
  return [a, b];
}
// the night under way or coming: last night's until 09:00 (an hour after Berlin's nights end), or until last night's window
// ends if that is later (the far north in winter, where it can run to noon); then tonight's. At the place, in its zone.
function tonightStr() {
  const now = Date.now(), p = Core.localParts(now), s = p.y + '-' + two(p.m) + '-' + two(p.d), y = addDays(s, -1);
  return p.h < 9 || (p.h < 12 && now < nightWindow(y, PLACE.lat, PLACE.lon)[1]) ? y : s;
}
// what the page looks for: the moon at night, or direct sun by day. The skylines are the same; only the track differs.
// col: the body itself (its icon, its disc in 3D). seen / rgb: wherever it means "seen" or traces its path (its light on the
// map, its curve on the timeline and in the spot chart and 3D, the compass when facing it, "visible"): light teal for the moon
// The sun's colour follows its height, as it looks: amber when high, orange as it gets low, red at the horizon (sunset,
// and sunrise too). Paths are coloured point by point; everything that means "now" takes the sun's height at the
// chosen time (BODY.sun.rgb and the CSS colours, see tintSun).
const SUN_STOPS = [[-1, [232, 66, 58]], [1.5, [244, 92, 52]], [5, [255, 138, 56]], [10, [255, 181, 71]]], SUN_HI = SUN_STOPS[3][1];
function sunRGB(alt) {
  if (!(alt > SUN_STOPS[0][0])) return SUN_STOPS[0][1].slice(); if (alt >= SUN_STOPS[3][0]) return SUN_HI.slice();
  let k = 0; while (alt > SUN_STOPS[k + 1][0]) k++; const [a0, c0] = SUN_STOPS[k], [a1, c1] = SUN_STOPS[k + 1], f = (alt - a0) / (a1 - a0);
  return c0.map((v, q) => Math.round(v + (c1[q] - v) * f));
}
const sunAltNow = () => (S.track && S.tIdx >= 0 && S.tIdx < S.track.n ? S.track.alt[S.tIdx] : 90);
const BODY = { moon: { name: 'moon', col: '#f0d58c', fill: 'rgba(240,213,140,.18)', disc: 0.27, seen: 'rgb(' + TEAL + ')', rgb: TEAL },
  sun: { name: 'sun', disc: 0, get rgb() { return sunRGB(sunAltNow()); }, get col() { return 'rgb(' + this.rgb + ')'; }, get seen() { return this.col; }, get fill() { return 'rgba(' + this.rgb + ',.2)'; } } };
// sun mode: the page's accent follows the sun's colour at the chosen time (buttons, "in the sun", legend lines)
function tintSun() { const b = document.body.style; if (isSun()) { const c = BODY.sun.col; b.setProperty('--moon', c); b.setProperty('--ok', c); } else { b.removeProperty('--moon'); b.removeProperty('--ok'); } }
const isSun = () => S.body === 'sun', Bd = () => BODY[S.body];
function todayStr() { const p = Core.localParts(Date.now()); return p.y + '-' + two(p.m) + '-' + two(p.d); }
function curDay() { return isSun() ? todayStr() : tonightStr(); }
// daytime: from an hour before sunrise to an hour after sunset, on whole hours
function dayWindow(str) {
  const [y, m, d] = str.split('-').map(Number), t0 = Core.localToUTC(y, m, d, 0, 0), H = 3600000; let a = -1, b = -1;
  const t1 = Core.localToUTC(...addDays(str, 1).split('-').map(Number), 0, 0); // the next midnight (23 or 25 hours away on a clock-change day)
  for (let t = t0; t <= t1; t += 600000) if (Astro.sunPos(t, S.lat, S.lon).alt > -0.27) { if (a < 0) a = t; b = t; }
  if (a < 0) return [t0 + 8 * H, t0 + 16 * H];
  return [Math.max(t0, t0 + Math.floor((a - t0) / H - 1) * H), Math.min(t1, t0 + Math.ceil((b - t0) / H + 1) * H)]; // the midnight sun: the whole day
}
const winFor = (ds) => (isSun() ? dayWindow(ds) : nightWindow(ds));
// the night's (or day's) track; hz: the terrain's horizon in its direction at each step (16-terrain.js), when there is one
function trackFor(ds) { const [st, en] = winFor(ds), tr = Core.makeTrack(Astro, st, en, 5, S.lat, S.lon, S.body); tr.ds = ds; if (TERR.hor) { tr.hz = new Float32Array(tr.n); for (let k = 0; k < tr.n; k++) tr.hz[k] = terrainAt(tr.az[k]); } return tr; }
// The step of a new track at the clock time that step k of the old one had: a night (or day) starts at a different hour
// through the year, so the same step number would be another time. A time outside the new night: its nearest end.
function sameTimeIdx(old, k, tr) {
  let t = old.t[k];
  if (tr.ds !== old.ds) { const p = Core.localParts(t), [y, m, d] = (calDay(t) === old.ds ? tr.ds : addDays(tr.ds, 1)).split('-').map(Number); t = Core.localToUTC(y, m, d, p.h, p.mi); }
  return Math.max(0, Math.min(tr.n - 1, Math.round((t - tr.t[0]) / (tr.stepMin * 60000))));
}
function visFor(tr, hor) { return Core.visibility(tr, S.cand, hor, !isSun() && S.dark, Bd().disc); }
// the open tab ('map', 'sky', 'events' or 'settings'; see 16-tabs.js). A canvas on a hidden tab is not drawn: it has no
// size there, and showTab draws it once its tab opens.
const TABS = { cur: 'map', y: {}, skipPop: false };
const onTab = (t) => TABS.cur === t;
// a canvas of w × h device pixels, cleared, with its drawing state reset. Setting the width reallocates the canvas, so
// that happens only when the size changes (on every frame of a pan or a scrub it would be wasted work).
function sizeCanvas(cv, w, h) { const c = cv.getContext('2d'); if (cv.width !== w || cv.height !== h || !c.reset) { cv.width = w; cv.height = h; } else c.reset(); return c; }
function fitCanvas(cv, cssH) { const dpr = Math.min(window.devicePixelRatio || 1, 3), w = cv.clientWidth || 320, c = sizeCanvas(cv, Math.round(w * dpr), Math.round(cssH * dpr)); if (cv.style.height !== cssH + 'px') cv.style.height = cssH + 'px'; c.setTransform(dpr, 0, 0, dpr, 0, 0); return { c, W: w, H: cssH }; }
// messages go under the map; progress shows on the bar, and on the search button while a search runs (a map-data
// update from the banner shows its progress too, but must not make the button say it is searching)
function setStatus(msg, pct) {
  const w = $('barWrap');
  if (pct == null) { $('status').textContent = msg || ''; w.classList.add('hide'); return; }
  $('status').textContent = msg || ''; w.classList.remove('hide'); $('bar').style.width = Math.round(pct * 100) + '%';
  if (S.busy) $('go').textContent = TX('Searching … ', 'Suche … ') + Math.round(pct * 100) + '%';
}
// the floating search button shows while the pin has no results yet
function updateGo() {
  const b = $('go'); b.classList.toggle('gone', !(S.busy || !S.cand || S.pending) || (!S.busy && !dataHere())); // no map data at the pin: no spot search
  renderAnswer(); // (15-answer.js: what it can say changes with the results)
  if (!S.busy) { b.disabled = false; b.textContent = isSun() ? TX('Find sunny spots here', 'Hier Sonnenplätze finden') : TX('Find moon spots here', 'Hier Mondplätze finden'); } else b.disabled = true;
}
// (pendVer: a search under way can tell that the pin or a setting changed after it started)
function markPending() { S.pending = true; S.pendVer = (S.pendVer || 0) + 1; if (typeof updateGo === 'function') updateGo(); }
const DATEF = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }); // (kept: making one is slow)
const fmtDate = (ds) => { const [y, m, d] = ds.split('-').map(Number); return DATEF.format(new Date(Date.UTC(y, m - 1, d))); };
function dateLabel() { const t = curDay(); $('dateLabel').textContent = S.date === t ? (isSun() ? TX('Today', 'Heute') : TX('Tonight', 'Heute Nacht')) : S.date === addDays(t, 1) ? TX('Tomorrow', 'Morgen') : fmtDate(S.date); }
function setDate(ds) { S.date = ds; $('date').value = ds; dateLabel(); if (S.hor) refreshNight(); else refreshMoon(); sync3D(); }
const tick = () => new Promise((r) => setTimeout(r, 0));
// a short pause in long work: scheduler.yield, where there is one, goes on at once when nothing else waits (a browser holds
// repeated timers back by 4 ms)
const breathe = () => (window.scheduler && scheduler.yield ? scheduler.yield() : tick());
// A long piece of work (a …Steps generator, as in the engine: core.js) in slices of ms, with the page free to scroll, draw
// and answer in between; its result, or null once ok() says it is no longer wanted. In one go while the app is hidden: there
// is nobody to hold up, and a browser slows the pauses down there.
async function inSlices(g, ok, ms = 12) {
  for (;;) {
    const end = performance.now() + ms; let r; do r = g.next(); while (!r.done && (document.hidden || performance.now() < end));
    if (r.done) return r.value; await breathe(); if (!ok()) return null;
  }
}

