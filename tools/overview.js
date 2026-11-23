// bakes tiles/overview.json: a light base map of the built-in region (main streets, parks, water) for picking a point
const fs = require('fs'), dir = process.argv[2], idx = JSON.parse(fs.readFileSync(dir + '/index.json')), R = idx.region;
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
const enc = (pts) => { const out = []; let pa = 0, pb = 0; for (const [a, b] of pts) { const qa = Math.round((a - R.s) * Q), qb = Math.round((b - R.w) * Q); out.push(qa - pa, qb - pb); pa = qa; pb = qb; } return out; }; // delta-encoded
const seen = new Set(), roads = [], green = [], water = [], names = new Map();
for (const k of idx.have) {
  const t = JSON.parse(fs.readFileSync(dir + '/t_' + k + '.json'));
  for (const f of t.f) {
    if (seen.has(f.id)) continue; seen.add(f.id);
    if (f.c === 'road') { const h = f.t && f.t.highway, cls = MAJOR[h] || MINOR[h]; if (!cls) continue; for (const r of f.rings) roads.push([cls, enc(simplify(r.pts, 4))]);
      if (cls <= 2 && f.t.name) { const n = names.get(f.t.name) || 0; names.set(f.t.name, n + 1); } }
    else if (f.c === 'green' || f.c === 'water') { for (const r of f.rings) { if (r.inner) continue; const m = r.pts.length >> 1, s = simplify(r.pts.slice(0, m + 1), 6).concat(simplify(r.pts.slice(m), 6).slice(1)); if (s.length < 4) continue;
      let A = 0; for (let i = 0; i < s.length; i++) { const [a1, b1] = s[i], [a2, b2] = s[(i + 1) % s.length]; A += (b1 * a2 - b2 * a1); } if (Math.abs(A) * 111195 * 111195 * kx / 2 < 1500) continue; // skip < 1500 m²
      (f.c === 'green' ? green : water).push(enc(s)); } }
  }
}
const out = { format: 'moonspots-overview/1', region: R, q: Q, roads, green, water };
fs.writeFileSync(dir + '/overview.json', JSON.stringify(out));
console.log('roads', roads.length, 'green', green.length, 'water', water.length, 'bytes', fs.statSync(dir + '/overview.json').size);
