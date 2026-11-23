// Builds site tiles from the downloaded chunks: node bake.js <outDir>
const fs = require('fs'), path = require('path');
// uses ../index.html (override with APP=...)
const { Core } = require('./load.js');
const RAW = path.join(__dirname, 'bake', 'raw'), OUT = process.argv[2];
const region = JSON.parse(fs.readFileSync(path.join(__dirname, 'bake/region.json')));
const chunks = fs.readFileSync(path.join(__dirname, 'bake/chunks.txt'), 'utf8').trim().split(/\s+/);
const g = { s0: region.s, w0: region.w, dlat: 0.009, dlon: 0.0145 };
g.ni = Math.ceil((region.n - region.s) / g.dlat - 1e-9); g.nj = Math.ceil((region.e - region.w) / g.dlon - 1e-9);
const rd = (v) => Math.round(v * 1e6) / 1e6;
// OSM: merge chunks, de-duplicate elements
const els = new Map(); let remarks = [];
for (const k of chunks) { const j = JSON.parse(fs.readFileSync(path.join(RAW, 'osm_' + k + '.json'))); if (j.remark) remarks.push(k + ': ' + j.remark); for (const e of j.elements) els.set(e.type + e.id, e); }
if (remarks.length) { console.error('Overpass remarks (possible truncation):', remarks); process.exit(1); }
const features = Core.featuresFromOverpass({ elements: [...els.values()] });
for (const f of features) for (const r of f.rings) r.pts = r.pts.map((p) => [rd(p[0]), rd(p[1])]);
// ALKIS and trees: de-duplicate WFS features across chunks
const alk = new Map(), trf = new Map();
for (const k of chunks) {
  for (const a of Core.alkisFromGeoJSON(JSON.parse(fs.readFileSync(path.join(RAW, 'alkis_' + k + '.json'))))) alk.set(a.id, a);
  for (const n of ['street', 'park']) for (const f of JSON.parse(fs.readFileSync(path.join(RAW, n + '_' + k + '.json'))).features) trf.set(f.id, f);
}
const trees = Core.treesFromGeoJSON({ features: [...trf.values()] });
console.log('features', features.length, 'alkis', alk.size, 'trees', trees.length / 5);
// tiling
const tiles = new Map(), T = (i, j) => { const k = i + '_' + j; let t = tiles.get(k); if (!t) { t = { f: [], a: [], t: [] }; tiles.set(k, t); } return t; };
const range = (s, w, n, e) => { const i0 = Math.max(0, Math.floor((s - g.s0) / g.dlat)), i1 = Math.min(g.ni - 1, Math.floor((n - g.s0) / g.dlat)), j0 = Math.max(0, Math.floor((w - g.w0) / g.dlon)), j1 = Math.min(g.nj - 1, Math.floor((e - g.w0) / g.dlon)); return [i0, i1, j0, j1]; };
const bboxOf = (ringsPts) => { let s = 90, n = -90, w = 180, e = -180; for (const r of ringsPts) for (const p of r) { if (p[0] < s) s = p[0]; if (p[0] > n) n = p[0]; if (p[1] < w) w = p[1]; if (p[1] > e) e = p[1]; } return [s, w, n, e]; };
const inside = (b) => b[2] >= region.s && b[0] <= region.n && b[3] >= region.w && b[1] <= region.e;
let dup = 0;
for (const f of features) { const b = bboxOf(f.rings.map((r) => r.pts)); if (!inside(b)) continue; const [i0, i1, j0, j1] = range(...b); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { T(i, j).f.push(f); dup++; } }
for (const a of alk.values()) { const b = bboxOf(a.r); if (!inside(b)) continue; const [i0, i1, j0, j1] = range(...b); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) T(i, j).a.push(a); }
for (let q = 0; q < trees.length; q += 5) { const la = trees[q], lo = trees[q + 1]; if (la < region.s || la > region.n || lo < region.w || lo > region.e) continue; const [i0, , j0] = range(la, lo, la, lo); T(i0, j0).t.push(...trees.slice(q, q + 5)); }
fs.mkdirSync(path.join(OUT, 'tiles'), { recursive: true });
let total = 0, max = 0;
for (const [k, t] of tiles) { const s = JSON.stringify(t); total += s.length; max = Math.max(max, s.length); fs.writeFileSync(path.join(OUT, 'tiles', 't_' + k + '.json'), s); }
const index = { format: 'moonspots-tiles/1', label: 'Kreuzberg, Neukölln and Friedrichshain', built: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), region, tile: g, have: [...tiles.keys()].sort() };
fs.writeFileSync(path.join(OUT, 'tiles', 'index.json'), JSON.stringify(index));
console.log('tiles', tiles.size, 'grid', g.ni + 'x' + g.nj, 'total', (total / 1e6).toFixed(1), 'MB, largest', (max / 1e6).toFixed(2), 'MB, feature copies', dup, 'for', features.length, 'features');
