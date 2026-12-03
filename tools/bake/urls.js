// writes raw/u_<block>.txt (Berlin's building register, street trees, park trees) for every block of the region
// (raw/region.json) that reaches into Berlin, and blocks.txt with every block of the region. Outside Berlin, building
// heights come from Brandenburg's 3D building model (lod2.js) and trees from OpenStreetMap (osm_split.py).
const fs = require('fs'), path = require('path'), { Core } = require('../load.js');
const G = JSON.parse(fs.readFileSync(path.join(__dirname, 'grid.json'))), RAW = path.join(__dirname, 'raw'), B = G.block;
const region = JSON.parse(fs.readFileSync(path.join(RAW, 'region.json'))), D = JSON.parse(fs.readFileSync(path.join(RAW, 'districts.json')));
const berlin = D.find((d) => d.name === 'Berlin' && d.level === 4).rings;
const inRing = (la, lo, r) => { let ins = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ai, bi] = r[i], [aj, bj] = r[j]; if ((ai > la) !== (aj > la) && lo < (bj - bi) * (la - ai) / (aj - ai) + bi) ins = !ins; } return ins; };
let nb = 0;
for (const k of region.blocks) {
  const [bi, bj] = k.split('_').map(Number), s = G.s0 + bi * B * G.dlat, w = G.w0 + bj * B * G.dlon, n = s + B * G.dlat, e = w + B * G.dlon;
  const touches = berlin.some((r) => r.some((p) => p[0] >= s && p[0] <= n && p[1] >= w && p[1] <= e)) || berlin.some((r) => inRing((s + n) / 2, (w + e) / 2, r));
  const f = path.join(RAW, 'u_' + k + '.txt');
  if (!touches) { fs.rmSync(f, { force: true }); continue; }
  const u = Core.berlinUrls(s, w, n, e); fs.writeFileSync(f, [u.alkis, u.street, u.park].join('\n') + '\n'); nb++;
}
fs.writeFileSync(path.join(__dirname, 'blocks.txt'), region.blocks.join(' ') + '\n');
console.log(region.blocks.length, 'blocks,', nb, 'reach into Berlin');
