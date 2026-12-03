// The area the app covers: every tile of grid.json whose centre lies in, or within grid.near.km of, the places in
// grid.near.names (Berlin and Potsdam). Run after osm_split.py:  node region.js [rawDir]   (writes <rawDir>/region.json)
const fs = require('fs'), path = require('path');
const RAW = process.argv[2] || path.join(__dirname, 'raw'), G = JSON.parse(fs.readFileSync(path.join(__dirname, 'grid.json')));
const D = JSON.parse(fs.readFileSync(path.join(RAW, 'districts.json')));
const near = G.near.names.map((n) => { const d = D.filter((x) => x.name === n && x.level <= 6).sort((a, b) => a.level - b.level)[0]; if (!d) throw new Error('no outline for ' + n); return d; });
const ky = 111195, kx = ky * Math.cos(52.45 * Math.PI / 180), km = G.near.km * 1000;
const inRing = (la, lo, r) => { let ins = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ai, bi] = r[i], [aj, bj] = r[j]; if ((ai > la) !== (aj > la) && lo < (bj - bi) * (la - ai) / (aj - ai) + bi) ins = !ins; } return ins; };
const segDist = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0; return Math.hypot(px - ax - t * dx, py - ay - t * dy); };
function within(la, lo) {
  for (const d of near) {
    if (d.rings.some((r) => inRing(la, lo, r))) return true;
    for (const r of d.rings) for (let i = 1; i < r.length; i++) {
      const ax = r[i - 1][1] * kx, ay = r[i - 1][0] * ky; if (Math.abs(ay - la * ky) > km + 2000 && Math.abs(r[i][0] * ky - la * ky) > km + 2000) continue;
      if (segDist(lo * kx, la * ky, ax, ay, r[i][1] * kx, r[i][0] * ky) <= km) return true;
    }
  }
  return false;
}
const tiles = [];
for (let i = G.i0; i < G.i0 + G.ni; i++) for (let j = G.j0; j < G.j0 + G.nj; j++) if (within(G.s0 + (i + 0.5) * G.dlat, G.w0 + (j + 0.5) * G.dlon)) tiles.push(i + '_' + j);
const blocks = [...new Set(tiles.map((k) => k.split('_').map((v) => Math.floor(v / G.block)).join('_')))].sort();
const edge = (f) => tiles.map((k) => +k.split('_')[f]);
console.log(tiles.length, 'tiles in', blocks.length, 'blocks; rows', Math.min(...edge(0)), '..', Math.max(...edge(0)), 'columns', Math.min(...edge(1)), '..', Math.max(...edge(1)), '(grid', G.i0, '..', G.i0 + G.ni - 1, ',', G.j0, '..', G.j0 + G.nj - 1, ')');
fs.writeFileSync(path.join(RAW, 'region.json'), JSON.stringify({ tiles, blocks }));
