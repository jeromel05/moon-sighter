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
// one fixed map projection for Berlin (same formula as the scene), so the map works before any data is loaded
const MP = (() => { const lat0 = 52.5, lon0 = 13.4, ky = 6371008.8 * Math.PI / 180, kx = ky * Math.cos(lat0 * Math.PI / 180); return { lat0, lon0, toXY: (la, lo) => [(lo - lon0) * kx, (la - lat0) * ky], toLL: (x, y) => [lat0 + y / ky, lon0 + x / kx] }; })();
let OV = null; // overview base map of the built-in region (main streets, parks, water)
const two = (n) => (n < 10 ? '0' : '') + n;
const fmtMin = (m) => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? h + ' h' + (r ? ' ' + r + ' min' : '') : r + ' min'; };
const capture = (el, id) => { try { el.setPointerCapture(id); } catch (e) { /* pointer already gone */ } };
const compass = (az) => (GER ? ['N','NNO','NO','ONO','O','OSO','SO','SSO','S','SSW','SW','WSW','W','WNW','NW','NNW'] : ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'])[(Math.round(az / 22.5) % 16 + 16) % 16];
function addDays(str, n) { const [y, m, d] = str.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); }
function nightWindow(str) { const [y, m, d] = str.split('-').map(Number), n = addDays(str, 1).split('-').map(Number); return [Core.berlinToUTC(y, m, d, 16, 0), Core.berlinToUTC(n[0], n[1], n[2], 8, 0)]; }
function tonightStr() { const p = Core.berlinParts(Date.now()); let s = p.y + '-' + two(p.m) + '-' + two(p.d); return p.h < 9 ? addDays(s, -1) : s; }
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
const BODY = { moon: { name: 'moon', col: '#f5d36b', fill: 'rgba(245,211,107,.18)', disc: 0.27, seen: 'rgb(' + TEAL + ')', rgb: TEAL },
  sun: { name: 'sun', disc: 0, get rgb() { return sunRGB(sunAltNow()); }, get col() { return 'rgb(' + this.rgb + ')'; }, get seen() { return this.col; }, get fill() { return 'rgba(' + this.rgb + ',.2)'; } } };
// sun mode: the page's accent follows the sun's colour at the chosen time (buttons, "in the sun", legend lines)
function tintSun() { const b = document.body.style; if (isSun()) { const c = BODY.sun.col; b.setProperty('--moon', c); b.setProperty('--ok', c); } else { b.removeProperty('--moon'); b.removeProperty('--ok'); } }
const isSun = () => S.body === 'sun', Bd = () => BODY[S.body];
function todayStr() { const p = Core.berlinParts(Date.now()); return p.y + '-' + two(p.m) + '-' + two(p.d); }
function curDay() { return isSun() ? todayStr() : tonightStr(); }
// daytime: from an hour before sunrise to an hour after sunset, on whole hours
function dayWindow(str) {
  const [y, m, d] = str.split('-').map(Number), t0 = Core.berlinToUTC(y, m, d, 0, 0), H = 3600000; let a = -1, b = -1;
  for (let i = 0; i <= 144; i++) { const t = t0 + i * 600000; if (Astro.sunPos(t, S.lat, S.lon).alt > -0.27) { if (a < 0) a = t; b = t; } }
  if (a < 0) return [t0 + 8 * H, t0 + 16 * H];
  return [t0 + Math.floor((a - t0) / H - 1) * H, t0 + Math.ceil((b - t0) / H + 1) * H];
}
const winFor = (ds) => (isSun() ? dayWindow(ds) : nightWindow(ds));
function trackFor(ds) { const [st, en] = winFor(ds); return Core.makeTrack(Astro, st, en, 5, S.lat, S.lon, S.body); }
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
  const b = $('go'); b.classList.toggle('gone', !(S.busy || !S.cand || S.pending));
  if (!S.busy) { b.disabled = false; b.textContent = isSun() ? TX('Find sunny spots here', 'Hier Sonnenplätze finden') : TX('Find moon spots here', 'Hier Mondplätze finden'); } else b.disabled = true;
}
function markPending() { S.pending = true; if (typeof updateGo === 'function') updateGo(); }
const fmtDate = (ds) => { const [y, m, d] = ds.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }); };
function dateLabel() { const t = curDay(); $('dateLabel').textContent = S.date === t ? (isSun() ? TX('Today', 'Heute') : TX('Tonight', 'Heute Nacht')) : S.date === addDays(t, 1) ? TX('Tomorrow', 'Morgen') : fmtDate(S.date); }
function setDate(ds) { S.date = ds; $('date').value = ds; dateLabel(); if (S.hor) refreshNight(); else refreshMoon(); sync3D(); }
const tick = () => new Promise((r) => setTimeout(r, 0));

