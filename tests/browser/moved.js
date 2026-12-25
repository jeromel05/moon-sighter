// The pin and the results stay in step: moved while a search is worked out, moved a little and searched again (the same
// spots and views as a fresh start there), and places that do not exist.
const L = require('./lib');
const done = "__S.cand && __S.vis && !__S.busy && __S.hor", gone = "document.getElementById('go').classList.contains('gone')";
// every spot's skyline by its position
const lines = "const C = __S.cand, H = __S.horBare, o = {}; for (let i = 0; i < C.n; i++) { const [la, lo] = __S.scene.proj.toLL(C.x[i], C.y[i]); let h = 0; for (let b = 0; b < 720; b++) h += H[i * 720 + b]; o[la.toFixed(6) + ',' + lo.toFixed(6)] = h / 720; }";
const near = (lat, lon) => [{ eval: "document.getElementById('go').click(); 1" }, { wait: done + ` && Math.abs(__S.lat - ${lat}) < 1e-9 && Math.abs(__S.lon - ${lon}) < 1e-9 && !__S.pending`, label: 'searched at ' + lat + ', ' + lon, ms: 60000 }];
module.exports = [
  ...L.ready, { eval: "__S.radius = 500; 1" }, ...L.search, // (a small circle: quicker)
  // moved 1.2 km away once the spots are being worked out: the results are for the old pin, so the button stays
  { eval: "const c0 = __S.cand; document.getElementById('go').click(); for (let k = 0; k < 2000 && (__S.cand === c0 || !__S.cand); k++) await new Promise((r) => setTimeout(r, 5)); const mid = !__S.hor || __S.busy; const f = document.getElementById('latlon'); f.value = '52.4935, 13.4200'; f.onchange(); mid", label: 'moved while the spots are worked out', expect: (v) => v === true || 'the search was over already' },
  { wait: done, label: 'the search ends', ms: 60000 }, { sleep: 300 },
  { eval: "[__S.pending, " + gone + "]", label: 'results for the old pin: the search button is there', expect: (v) => (v[0] === true && v[1] === false) || v },
  ...near(52.4935, 13.4200), { eval: "[__S.pending, " + gone + "]", label: 'searched there: up to date', expect: (v) => (v[0] === false && v[1]) || v },
  // a move of 500 m, past the edge of what was loaded: the same skylines as with everything loaded anew. (The tiles reach 600 m
  // beyond the first circle only: the circle was still covered after the move, the buildings beyond it were not.)
  L.pin(52.5020, 13.4240), ...near(52.5020, 13.4240), L.pin(52.5065, 13.4240), ...near(52.5065, 13.4240),
  { eval: lines + " window.__a = o; [__S.bakedKey, C.n]", label: 'after a small move' },
  { eval: "__S.scene = null; __S.features = null; __S.bakedKey = ''; 1" }, L.pin(52.5065, 13.4240), ...near(52.5065, 13.4240),
  { eval: lines + " const a = window.__a, ks = Object.keys(o); let miss = 0, diff = 0; for (const k of ks) { if (!(k in a)) miss++; else if (Math.abs(a[k] - o[k]) > 0.01) diff++; } [ks.length > 200, Object.keys(a).length - ks.length, miss, diff]", label: 'the same spots and skylines as a fresh search', expect: (v) => (v[0] && v[1] === 0 && v[2] <= 2 && v[3] === 0) || JSON.stringify(v) },
  // a place that does not exist: refused, the pin stays; the field shows it again
  { eval: "const f = document.getElementById('latlon'), out = []; for (const t of ['95, 13.4', '-91.5, 0', '52.5, 190']) { f.value = t; f.onchange(); out.push(f.value, document.getElementById('status').textContent); } out.concat(__S.lat, __S.lon)", label: 'latitude 95 refused',
    expect: (v) => (v[0] === '52.5065, 13.4240' && v[2] === v[0] && v[4] === v[0] && /No such place/.test(v[1]) && v[6] === 52.5065 && v[7] === 13.424) || v },
  { eval: "__ev.setCenter(93, 0); const r = [__S.lat <= 90, Number.isFinite(__S.track.alt[0])]; __ev.setCenter(52.5065, 13.4240); r", label: 'a tap above the pole stays on earth', expect: (v) => (v[0] && v[1]) || v },
  L.noErrors
];
