// The area growing in the background after a search: ring by ring beyond the circle, with the same skylines a search there
// would find; the answer, the lists and the light inside stay as they were; never while somebody touches the map, never
// over a newer search or place, never asking for or fetching anything; the wider area's spots where the circle has none.
const L = require('./lib');
const go = { eval: "document.getElementById('go').click(); 1" }, found = { wait: "__S.cand && __S.vis && !__S.busy && __S.nights && !__S.pending", label: 'search results', ms: 60000 };
const grown = { wait: "__ev.grow.state === 'done'", label: 'grown', ms: 60000 };
const shown = "['ansGo', 'top', 'nights'].map((i) => document.getElementById(i).textContent).join(' ## ')";
const map = "(() => { const c = document.getElementById('map'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; })()";
const dist = "(i) => Math.hypot(__S.cand.x[i] - __S.cxy[0], __S.cand.y[i] - __S.cxy[1])";
const reqs = "performance.getEntriesByType('resource').length";
const press = (ms) => `const mv = document.getElementById('map'), t0 = performance.now(); while (performance.now() - t0 < ${ms}) { mv.dispatchEvent(new PointerEvent('pointermove', { clientX: 100, clientY: 300, bubbles: true, pointerId: 9 })); await new Promise((r) => setTimeout(r, 60)); }`;
module.exports = [
  ...L.ready, go, found,
  { eval: "window.__a = { n: __S.cand.n, hor: __S.horBare.slice(), leaf: __S.horLeaf.slice(), text: " + shown + ", scene: __S.scene.occ.length }; [__a.n, __S.cand.reach === undefined]", label: 'first the circle', expect: (v) => (v[0] > 500 && v[1]) || v },
  grown,
  { eval: `const d = ${dist}, n = __S.cand.n; let inn = 0, lo = 1e9, hi = 0; for (let i = 0; i < __a.n; i++) inn = Math.max(inn, d(i)); for (let i = __a.n; i < n; i++) { lo = Math.min(lo, d(i)); hi = Math.max(hi, d(i)); }
      [__S.cand.core === __a.n, n > __a.n * 1.2, __S.cand.reach, Math.round(inn), Math.round(lo), Math.round(hi), __S.edge.length === n, __S.vis.mins.length === n, __S.vis.clr.length === n * __S.track.n, __S.cand.name.length === n, __S.horBare.length === n * 720]`,
    label: 'then the rings around it', expect: (v) => (v[0] && v[1] && v[2] === 1500 && v[3] <= 1000 && v[4] >= 1000 && v[5] <= 1500 && v[5] > 1300 && v.slice(6).every(Boolean)) || v },
  { eval: "let d = 0; for (let i = 0; i < __a.hor.length; i++) if (__a.hor[i] !== __S.horBare[i] || __a.leaf[i] !== __S.horLeaf[i]) d++; [d, " + shown + " === __a.text, document.getElementById('status').textContent, document.getElementById('barWrap').classList.contains('hide')]", label: 'the circle’s skylines, the answer and the lists as they were', expect: (v) => (v[0] === 0 && v[1] && v[2] === '' && v[3]) || v },
  // the map's light, put together ring by ring, is the one a whole new drawing gives
  { eval: `await new Promise((r) => setTimeout(r, 700)); const V = __S.view, s = V.scale; V.scale = 0.2; __ev.drawMap(); V.scale = s; __ev.drawMap(); const a = ${map}; V.scale = s * 0.6; __ev.drawMap(); const wide = ${map}; V.scale = s; __ev.drawMap(); const b = ${map}; let d = 0, w = 0; for (let i = 0; i < a.length; i++) { if (Math.abs(a[i] - b[i]) > 1) d++; if (Math.abs(a[i] - wide[i]) > 40) w++; } [d, w > 1000]`, label: 'drawn again: the same', expect: (v) => (v[0] === 0 && v[1]) || v },
  { shot: 'grown', clipFrom: 'mapCard' },
  // a spot out there is a spot like any other
  { eval: "const i = __S.cand.n - 5; __ev.select(i); await new Promise((r) => setTimeout(r, 100)); [__S.sel === i, /in view|Moon|moon/i.test(document.getElementById('spotInfo').innerText), document.getElementById('pano').getContext('2d').getImageData(10, 10, 1, 1).data[3]]", label: 'a spot of the outer ring', expect: (v) => (v[0] && v[1] && v[2] === 255) || v },
  // the ring's skylines and light against a search of the whole 1.5 km (with room for all its spots)
  { eval: "window.__r = new Map(); for (let i = __a.n; i < __S.cand.n; i++) __r.set(__S.cand.x[i].toFixed(2) + ',' + __S.cand.y[i].toFixed(2), [__S.horBare.slice(i * 720, i * 720 + 720), __S.horLeaf.slice(i * 720, i * 720 + 720), __S.vis.mins[i]]); const r = document.getElementById('radius'); r.value = '1500'; r.onchange(); __ev.grow.off = true; 1" }, go, found,
  { eval: "let hit = 0, bad = 0; for (let i = 0; i < __S.cand.n; i++) { const q = __r.get(__S.cand.x[i].toFixed(2) + ',' + __S.cand.y[i].toFixed(2)); if (!q) continue; hit++; if (q[2] !== __S.vis.mins[i]) bad++; for (let b = 0; b < 720; b++) if (Math.abs(q[0][b] - __S.horBare[i * 720 + b]) > 1e-4 || Math.abs(q[1][b] - __S.horLeaf[i * 720 + b]) > 1e-4) { bad++; break; } } [hit, bad]", label: 'the same skylines as a search that far', expect: (v) => (v[0] > 500 && v[1] === 0) || v },
  // another date and mode with the wider area there; its light on the time line's steps
  { eval: "const r = document.getElementById('radius'); r.value = '500'; r.onchange(); __ev.grow.off = false; 1" }, go, found, grown,
  { eval: "document.getElementById('next').click(); await new Promise((r) => setTimeout(r, 300)); document.getElementById('chipTotal').click(); await new Promise((r) => setTimeout(r, 300)); [__S.cand.reach, __S.vis.mins.length === __S.cand.n, Math.max(...__S.vis.mins.slice(0, __S.cand.core)) === __S.maxVal]", label: 'the next night, the whole of it', expect: (v) => (v[0] === 1000 && v[1] && v[2]) || v },
  // under a finger it waits
  { eval: "const r = document.getElementById('radius'); r.value = '1000'; r.onchange(); 1" }, go, found,
  { eval: press(2500) + " const a = [__ev.grow.state, __S.cand.n === (__S.cand.core || __S.cand.n), __S.cand.reach === undefined]; a", label: 'a finger on the map: nothing happens', expect: (v) => (v[0] !== 'done' && v[1] && v[2]) || v },
  { wait: "__S.cand.reach >= 1100", label: 'let go: it goes on', ms: 30000 },
  // the pin moved in between: it ends there, and the old results stay whole
  { eval: "const f = document.getElementById('latlon'); f.value = '52.4950, 13.4250'; f.onchange(); await new Promise((r) => setTimeout(r, 200)); window.__n = __S.cand && __S.cand.n; await new Promise((r) => setTimeout(r, 1500)); [__ev.grow.state, !__S.cand || __S.cand.n === __n, !__S.cand || __S.vis.mins.length === __S.cand.n]", label: 'the pin moved: it stops', expect: (v) => (v[0] === 'done' && v[1] && v[2]) || v },
  go, found, { wait: "__S.cand.reach >= 1100", label: 'growing again', ms: 30000 }, go, found, grown,
  { eval: "[__S.cand.reach, __S.vis.mins.length === __S.cand.n, __S.hor.length === __S.cand.n * 720]", label: 'a new search in the middle of it', expect: (v) => (v[0] === 1500 && v[1] && v[2]) || v },
  // the circle without a clear view: the answer and the list go further out
  { eval: "__S.horBare.fill(90, 0, __S.cand.core * 720); __S.horLeaf.fill(90, 0, __S.cand.core * 720); document.getElementById('prev').click(); await new Promise((r) => setTimeout(r, 200)); document.getElementById('chipTotal').click(); await new Promise((r) => setTimeout(r, 200)); const a = __ev.answerSpot().spot, it = [...document.querySelectorAll('#top .it')].map((e) => +e.dataset.i); [!!a && a.i >= __S.cand.core, it.length, it.every((i) => i >= __S.cand.core)]", label: 'no clear view in the circle: the wider area’s spots', expect: (v) => (v[0] && v[1] > 0 && v[2]) || v },
  // near a district that is not on the device: only as far as the data goes, no question, nothing fetched
  { eval: "const c = [[52.4990, 13.4500], [52.4990, 13.4450], [52.4990, 13.4400], [52.4950, 13.4420], [52.5030, 13.4420], [52.4990, 13.4350]]; let got = null; for (const [la, lo] of c) { __S.lat = la; __S.lon = lo; __S.radius = 500; const g = __S.baked.tile; const need = (m) => { const dl = m / 111195, dn = m / (111195 * Math.cos(la * Math.PI / 180)), out = []; for (let i = Math.floor((la - dl - g.s0) / g.dlat); i <= Math.floor((la + dl - g.s0) / g.dlat); i++) for (let j = Math.floor((lo - dn - g.w0) / g.dlon); j <= Math.floor((lo + dn - g.w0) / g.dlon); j++) if (__S.haveSet.has(i + '_' + j) && !__S.local.has(i + '_' + j)) out.push(i + '_' + j); return out; }; if (!need(1100).length && need(1600).length) { got = [la, lo]; break; } } const r = document.getElementById('radius'); r.value = '500'; r.onchange(); if (got) { const f = document.getElementById('latlon'); f.value = got.join(', '); f.onchange(); } got", label: 'a pin with a district to download nearby', expect: (v) => !!v || 'none found' },
  go, found, { eval: "window.__q = " + reqs + "; 1" }, grown,
  { eval: "const names = performance.getEntriesByType('resource').slice(__q).map((e) => e.name.split('/').pop()); [__S.cand.reach || 500, names.filter((n) => !/^t_/.test(n)), document.getElementById('packAsk').classList.contains('hide'), __S.bakedKey.split(',').every((k) => __S.local.has(k))]", label: 'only over data on the device', expect: (v) => (v[0] < 1000 && v[1].length === 0 && v[2] && v[3]) || v },
  // the cafés take over, and it goes on once they are closed
  L.pin(52.4990, 13.4177), { eval: "document.querySelector('#bodySeg [data-b=sun]').click(); 1" }, L.setDate('2026-06-21'), L.atTime('17:00'), go, found, { wait: "__S.cand.reach >= 600", label: 'growing', ms: 30000 },
  { eval: "document.getElementById('chipCafe').click(); 1" }, { wait: "__S.cafe && !__S.busy && __S.nights", label: 'cafés', ms: 30000 }, { sleep: 1200 },
  { eval: "[__S.cand.type[0], __S.vis.mins.length === __S.cand.n]", label: 'only cafés in the view', expect: (v) => (v[0] === 4 && v[1]) || v },
  { eval: "document.getElementById('chipTotal').click(); 1" }, { wait: "__ev.grow.state === 'done' && __S.cand.reach === 1000", label: 'closed: it goes on to the end', ms: 30000 },
  { eval: `const d = ${dist}, seen = new Set(); let twice = 0; for (let i = 0; i < __S.cand.n; i++) { const k = __S.cand.x[i].toFixed(2) + ',' + __S.cand.y[i].toFixed(2); if (seen.has(k)) twice++; seen.add(k); } [twice, __S.vis.mins.length === __S.cand.n, __S.cand.core < __S.cand.n]`, label: 'each spot once', expect: (v) => (v[0] === 0 && v[1] && v[2]) || v },
  // outside Berlin: no request beyond those of the search
  { eval: "document.querySelector('#bodySeg [data-b=moon]').click(); document.getElementById('mapFar').checked || document.getElementById('mapFar').click(); 1" }, L.pin(47.4464, 12.3922), { sleep: 1500 }, go, found,
  { eval: "window.__q = " + reqs + "; 1" }, grown, { eval: "[performance.getEntriesByType('resource').slice(__q).filter((e) => /ofm/.test(e.name)).length, __S.vis.mins.length === __S.cand.n, __S.cand.reach || 0, __S.far]", label: 'outside Berlin: nothing more is fetched', expect: (v) => (v[0] === 0 && v[1] && v[3]) || v },
  L.noErrors
];
