// bakes <outDir>/overview.json: a light base map of all of Berlin (main streets, parks, water, district outlines) for picking a place
//   node overview.js <outDir>      (reads <outDir>/tiles from bake.js and bake/raw/districts.json)
const fs = require('fs'), path = require('path'), OUT = process.argv[2], dir = path.join(OUT, 'tiles');
const G = JSON.parse(fs.readFileSync(path.join(__dirname, 'bake/grid.json')));
const R = { s: G.s0, w: G.w0, n: G.s0 + G.ni * G.dlat, e: G.w0 + G.nj * G.dlon };
const Q = 1e5, kx = Math.cos((R.s + R.n) / 2 * Math.PI / 180); // quantise to 1e-5 deg (~1 m); x scaled for distance tests
const MAJOR = { primary: 1, secondary: 1, trunk: 1, primary_link: 1, secondary_link: 1 }, MINOR = { tertiary: 2, tertiary_link: 2, residential: 3, living_street: 3, unclassified: 3, pedestrian: 3 };
function simplify(pts, tol) { // Douglas-Peucker on [lat,lon] in metres-ish units
  if (pts.length < 3) return pts; const P = pts.map(([a, b]) => [b * kx * 111195, a * 111195]), keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) { const [i, j] = st.pop(); let md = 0, mk = -1; const [x1, y1] = P[i], [x2, y2] = P[j], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
    for (let k = i + 1; k < j; k++) { const d = Math.abs(dy * (P[k][0] - x1) - dx * (P[k][1] - y1)) / L; if (d > md) { md = d; mk = k; } }
    if (md > tol) { keep[mk] = 1; st.push([i, mk], [mk, j]); } }
  return pts.filter((_, k) => keep[k]);
}
const ringS = (r, tol) => { const m = r.length >> 1; return simplify(r.slice(0, m + 1), tol).concat(simplify(r.slice(m), tol).slice(1)); };
const area = (s) => { let A = 0; for (let i = 0; i < s.length; i++) { const [a1, b1] = s[i], [a2, b2] = s[(i + 1) % s.length]; A += (b1 * a2 - b2 * a1); } return A * 111195 * 111195 * kx / 2; };
const enc = (pts) => { const out = []; let pa = 0, pb = 0; for (const [a, b] of pts) { const qa = Math.round((a - R.s) * Q), qb = Math.round((b - R.w) * Q); out.push(qa - pa, qb - pb); pa = qa; pb = qb; } return out; }; // delta-encoded
const seen = new Set(), roads = [], green = [], water = [];
for (const f0 of fs.readdirSync(dir).filter((f) => /^t_\d+_\d+\.json$/.test(f)).sort()) {
  const t = JSON.parse(fs.readFileSync(path.join(dir, f0)));
  for (const f of t.f) {
    if (seen.has(f.id)) continue; seen.add(f.id);
    if (f.c === 'road') { const h = f.t && f.t.highway, cls = MAJOR[h] || MINOR[h]; if (!cls) continue; for (const r of f.rings) roads.push([cls, enc(simplify(r.pts, cls === 3 ? 6 : 5))]); }
    else if (f.c === 'green' || f.c === 'water') for (const r of f.rings) { if (r.inner) continue; const s = ringS(r.pts, 8); if (s.length < 4 || Math.abs(area(s)) < 2500) continue; (f.c === 'green' ? green : water).push(enc(s)); }
  }
}
// district outlines and a label point (centre of the largest ring's bounding box, pulled inside if needed)
const BEZ = new Set(['Charlottenburg-Wilmersdorf', 'Friedrichshain-Kreuzberg', 'Lichtenberg', 'Marzahn-Hellersdorf', 'Mitte', 'Neukölln', 'Pankow', 'Reinickendorf', 'Spandau', 'Steglitz-Zehlendorf', 'Tempelhof-Schöneberg', 'Treptow-Köpenick']);
const inRing = (la, lo, r) => { let ins = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ai, bi] = r[i], [aj, bj] = r[j]; if ((ai > la) !== (aj > la) && lo < (bj - bi) * (la - ai) / (aj - ai) + bi) ins = !ins; } return ins; };
const districts = JSON.parse(fs.readFileSync(path.join(__dirname, 'bake/raw/districts.json'))).filter((d) => BEZ.has(d.name)).map((d) => {
  const big = d.rings.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a));
  let la = 0, lo = 0; for (const p of big) { la += p[0]; lo += p[1]; } la /= big.length; lo /= big.length;
  if (!inRing(la, lo, big)) { let bd = 1e9, bp = big[0]; for (let a = 0; a < big.length; a += 5) for (let b = a + 7; b < big.length; b += 11) { const m = [(big[a][0] + big[b][0]) / 2, (big[a][1] + big[b][1]) / 2], dd = (m[0] - la) ** 2 + (m[1] - lo) ** 2; if (dd < bd && inRing(m[0], m[1], big)) { bd = dd; bp = m; } } [la, lo] = bp; }
  return { name: d.name, at: [Math.round(la * 1e5) / 1e5, Math.round(lo * 1e5) / 1e5], rings: d.rings.map((r) => enc(ringS(r, 15))) };
});
const out = { format: 'moonspots-overview/2', region: R, q: Q, roads, green, water, districts };
fs.writeFileSync(path.join(OUT, 'overview.json'), JSON.stringify(out));
console.log('roads', roads.length, 'green', green.length, 'water', water.length, 'districts', districts.length, 'bytes', fs.statSync(path.join(OUT, 'overview.json')).size);
