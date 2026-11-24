// Builds the Berlin-wide tiles from the downloaded blocks: node bake.js <outDir>   (writes <outDir>/tiles/t_<i>_<j>.json)
// Inputs in bake/raw: osm_<block>.json (osm_split.py), alkis_/street_/park_<block>.json (dl.sh). Uses ../index.html's engine (override with APP=...).
// A block holds every feature that touches it, so each block fills its own tiles completely and blocks can be baked one at a time.
const fs = require('fs'), path = require('path');
const { Core } = require('./load.js');
const RAW = path.join(__dirname, 'bake', 'raw'), OUT = path.join(process.argv[2], 'tiles');
const G = JSON.parse(fs.readFileSync(path.join(__dirname, 'bake/grid.json'))), B = G.block;
const blocks = fs.readFileSync(path.join(__dirname, 'bake/blocks.txt'), 'utf8').trim().split(/\s+/);
const rd = (v) => Math.round(v * 1e6) / 1e6, read = (f) => JSON.parse(fs.readFileSync(path.join(RAW, f)));
const bboxOf = (rings) => { let s = 90, n = -90, w = 180, e = -180; for (const r of rings) for (const p of r) { if (p[0] < s) s = p[0]; if (p[0] > n) n = p[0]; if (p[1] < w) w = p[1]; if (p[1] > e) e = p[1]; } return [s, w, n, e]; };
// every input must be there and parse before the old tiles are cleared
for (const k of blocks) for (const n of ['osm', 'alkis', 'street', 'park']) { const f = n + '_' + k + '.json'; try { JSON.parse(fs.readFileSync(path.join(RAW, f))); } catch (e) { console.error('bad or missing input ' + f + ': ' + e.message + ' (run bake/dl.sh again)'); process.exit(1); } }
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (/^t_\d+_\d+\.json$/.test(f)) fs.unlinkSync(path.join(OUT, f));
let nTiles = 0, total = 0, max = 0, nF = 0, nA = 0, nT = 0;
for (const k of blocks) {
  const [bi, bj] = k.split('_').map(Number), I0 = bi * B, I1 = Math.min(G.ni, I0 + B) - 1, J0 = bj * B, J1 = Math.min(G.nj, J0 + B) - 1;
  const range = (s, w, n, e) => [Math.max(I0, Math.floor((s - G.s0) / G.dlat)), Math.min(I1, Math.floor((n - G.s0) / G.dlat)), Math.max(J0, Math.floor((w - G.w0) / G.dlon)), Math.min(J1, Math.floor((e - G.w0) / G.dlon))];
  const tiles = new Map(), T = (i, j) => { const key = i + '_' + j; let t = tiles.get(key); if (!t) { t = { f: [], a: [], t: [] }; tiles.set(key, t); } return t; };
  const j = read('osm_' + k + '.json');
  if (j.remark) { console.error('remark in block', k, j.remark); process.exit(1); }
  const features = Core.featuresFromOverpass(j);
  for (const f of features) {
    for (const r of f.rings) r.pts = r.pts.map((p) => [rd(p[0]), rd(p[1])]);
    const [i0, i1, j0, j1] = range(...bboxOf(f.rings.map((r) => r.pts)));
    for (let i = i0; i <= i1; i++) for (let jj = j0; jj <= j1; jj++) T(i, jj).f.push(f);
  }
  const alk = new Map(); for (const a of Core.alkisFromGeoJSON(read('alkis_' + k + '.json'))) alk.set(a.id, a);
  for (const a of alk.values()) { const [i0, i1, j0, j1] = range(...bboxOf(a.r)); for (let i = i0; i <= i1; i++) for (let jj = j0; jj <= j1; jj++) T(i, jj).a.push(a); }
  const trf = new Map(); for (const n of ['street', 'park']) for (const f of read(n + '_' + k + '.json').features) trf.set(f.id, f);
  const trees = Core.treesFromGeoJSON({ features: [...trf.values()] });
  for (let q = 0; q < trees.length; q += 5) { const [i0, i1, j0, j1] = range(trees[q], trees[q + 1], trees[q], trees[q + 1]); if (i0 > i1 || j0 > j1) continue; T(i0, j0).t.push(...trees.slice(q, q + 5)); }
  for (const [key, t] of tiles) {
    if (!t.f.length && !t.a.length && !t.t.length) continue;
    const s = JSON.stringify(t); total += s.length; max = Math.max(max, s.length); nTiles++;
    fs.writeFileSync(path.join(OUT, 't_' + key + '.json'), s);
  }
  nF += features.length; nA += alk.size; nT += trees.length / 5;
  process.stdout.write('\rblock ' + k + '  tiles ' + nTiles + '   ');
}
console.log('\nfeatures', nF, 'alkis', nA, 'trees', nT, '(counted per block) tiles', nTiles, 'total', (total / 1e6).toFixed(1), 'MB, largest', (max / 1e6).toFixed(2), 'MB');
