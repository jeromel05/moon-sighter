// Builds the tiles of the region (bake/raw/region.json: Berlin, Potsdam and the land around them) from the downloaded
// blocks:  node bake.js <outDir>   (writes <outDir>/tiles/t_<i>_<j>.json; i and j can be negative, west and south of the origin)
// Inputs in bake/raw: osm_/osmtrees_<block>.json (osm_split.py); in Berlin alkis_/street_/park_<block>.json (dl.sh); outside
// Berlin lod2_<E>_<N>.json (lod2.js). Uses ../index.html's engine (override with APP=...).
// A block holds every feature that touches it, so each block fills its own tiles completely and blocks can be baked one at a time.
// A tile holds f (OSM features), a (register buildings: Berlin's floor counts a, or Brandenburg's measured heights h) and
// t (trees: Berlin's tree register inside the city, OSM's single trees outside it).
const fs = require('fs'), path = require('path');
const { Core } = require('./load.js'), { toUTM } = require('./bake/utm.js');
const RAW = path.join(__dirname, 'bake', 'raw'), OUT = path.join(process.argv[2], 'tiles');
const G = JSON.parse(fs.readFileSync(path.join(__dirname, 'bake/grid.json'))), B = G.block;
const region = JSON.parse(fs.readFileSync(path.join(RAW, 'region.json'))), inRegion = new Set(region.tiles);
const blocks = fs.readFileSync(path.join(__dirname, 'bake/blocks.txt'), 'utf8').trim().split(/\s+/);
const berlin = JSON.parse(fs.readFileSync(path.join(RAW, 'districts.json'))).find((d) => d.name === 'Berlin' && d.level === 4).rings;
const inRing = (la, lo, r) => { let ins = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ai, bi] = r[i], [aj, bj] = r[j]; if ((ai > la) !== (aj > la) && lo < (bj - bi) * (la - ai) / (aj - ai) + bi) ins = !ins; } return ins; };
const inBerlin = (la, lo) => berlin.some((r) => inRing(la, lo, r));
const rd = (v) => Math.round(v * 1e6) / 1e6, has = (f) => fs.existsSync(path.join(RAW, f)), read = (f) => JSON.parse(fs.readFileSync(path.join(RAW, f)));
const bboxOf = (rings) => { let s = 90, n = -90, w = 180, e = -180; for (const r of rings) for (const p of r) { if (p[0] < s) s = p[0]; if (p[0] > n) n = p[0]; if (p[1] < w) w = p[1]; if (p[1] > e) e = p[1]; } return [s, w, n, e]; };
// every input must be there and parse before the old tiles are cleared
for (const k of blocks) {
  const need = ['osm_' + k + '.json'].concat(has('u_' + k + '.txt') ? ['alkis', 'street', 'park'].map((n) => n + '_' + k + '.json') : []);
  for (const f of need) { try { JSON.parse(fs.readFileSync(path.join(RAW, f))); } catch (e) { console.error('bad or missing input ' + f + ': ' + e.message + ' (run the step that makes it again)'); process.exit(1); } }
}
const lod2Of = (s, w, n, e) => { // the 1 km squares of the 3D building model under a box
  const c = [[s, w], [s, e], [n, w], [n, e]].map(([a, b]) => toUTM(a, b)), E = c.map((p) => p[0] / 1000), N = c.map((p) => p[1] / 1000), out = [];
  for (let x = Math.floor(Math.min(...E)); x <= Math.floor(Math.max(...E)); x++) for (let y = Math.floor(Math.min(...N)); y <= Math.floor(Math.max(...N)); y++) if (has('lod2_' + x + '_' + y + '.json')) out.push('lod2_' + x + '_' + y + '.json');
  return out;
};
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (/^t_-?\d+_-?\d+\.json$/.test(f)) fs.unlinkSync(path.join(OUT, f));
let nTiles = 0, total = 0, max = 0, nF = 0, nA = 0, nL = 0, nT = 0, nO = 0;
for (const k of blocks) {
  const [bi, bj] = k.split('_').map(Number), I0 = bi * B, I1 = I0 + B - 1, J0 = bj * B, J1 = J0 + B - 1;
  const s = G.s0 + I0 * G.dlat, w = G.w0 + J0 * G.dlon, n = s + B * G.dlat, e = w + B * G.dlon;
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
  const city = has('u_' + k + '.txt'), allCity = city && [[s, w], [s, e], [n, w], [n, e]].every(([a, b]) => inBerlin(a, b)) && !berlin.some((r) => r.some((p) => p[0] >= s && p[0] <= n && p[1] >= w && p[1] <= e)); // the city line does not cross it
  const alk = new Map();
  if (city) for (const a of Core.alkisFromGeoJSON(read('alkis_' + k + '.json'))) alk.set(a.id, a);
  const lod = new Map(); if (!allCity) for (const f of lod2Of(s, w, n, e)) for (const a of read(f)) lod.set(a.id, a);
  for (const a of [...alk.values(), ...lod.values()]) { const [i0, i1, j0, j1] = range(...bboxOf(a.r)); for (let i = i0; i <= i1; i++) for (let jj = j0; jj <= j1; jj++) T(i, jj).a.push(a); }
  const trf = new Map();
  if (city) for (const nm of ['street', 'park']) for (const f of read(nm + '_' + k + '.json').features) trf.set(f.id, f);
  let osmT = 0;
  if (!allCity && has('osmtrees_' + k + '.json')) for (const f of read('osmtrees_' + k + '.json').features) { const [lo, la] = f.geometry.coordinates; if (city && inBerlin(la, lo)) continue; trf.set(f.id, f); osmT++; } // Berlin's register already has them
  const trees = Core.treesFromGeoJSON({ features: [...trf.values()] });
  for (let q = 0; q < trees.length; q += 5) { const [i0, i1, j0, j1] = range(trees[q], trees[q + 1], trees[q], trees[q + 1]); if (i0 > i1 || j0 > j1) continue; T(i0, j0).t.push(...trees.slice(q, q + 5)); }
  for (const [key, t] of tiles) {
    if (!inRegion.has(key) || (!t.f.length && !t.a.length && !t.t.length)) continue;
    const str = JSON.stringify(t); total += str.length; max = Math.max(max, str.length); nTiles++;
    fs.writeFileSync(path.join(OUT, 't_' + key + '.json'), str);
  }
  nF += features.length; nA += alk.size; nL += lod.size; nT += trees.length / 5; nO += osmT;
  process.stdout.write('\rblock ' + k + '  tiles ' + nTiles + '   ');
}
console.log('\nfeatures', nF, 'Berlin register', nA, '3D model', nL, 'trees', nT, '(OSM ' + nO + ', counted per block) tiles', nTiles, 'total', (total / 1e6).toFixed(1), 'MB, largest', (max / 1e6).toFixed(2), 'MB');
