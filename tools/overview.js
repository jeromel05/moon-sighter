// bakes <outDir>/overview.json: a light base map of the region (main streets with their names, parks, water, the outlines of
// Berlin's districts and of the towns around it, and place names) for picking a place and finding your way
//   node overview.js <outDir>      (reads <outDir>/tiles from bake.js and bake/raw/districts.json)
const fs = require('fs'), path = require('path'), OUT = process.argv[2], dir = path.join(OUT, 'tiles');
const G = JSON.parse(fs.readFileSync(path.join(__dirname, 'bake/grid.json')));
const I0 = G.i0 || 0, J0 = G.j0 || 0, R = { s: G.s0 + I0 * G.dlat, w: G.w0 + J0 * G.dlon, n: G.s0 + (I0 + G.ni) * G.dlat, e: G.w0 + (J0 + G.nj) * G.dlon };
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
const seen = new Set(), roads = [], lines = [], green = [], water = [], names = [], nameIx = new Map(); // street names, each once
const nameOf = (n) => { if (!n) return -1; if (!nameIx.has(n)) { nameIx.set(n, names.length); names.push(n); } return nameIx.get(n); };
for (const f0 of fs.readdirSync(dir).filter((f) => /^t_-?\d+_-?\d+\.json$/.test(f)).sort()) {
  const t = JSON.parse(fs.readFileSync(path.join(dir, f0)));
  for (const f of t.f) {
    if (seen.has(f.id)) continue; seen.add(f.id);
    if (f.c === 'road') { const h = f.t && f.t.highway, cls = MAJOR[h] || MINOR[h]; if (!cls) continue; for (const r of f.rings) lines.push({ cls, name: f.t.name || '', pts: r.pts }); }
    else if (f.c === 'green' || f.c === 'water') for (const r of f.rings) { if (r.inner) continue; const s = ringS(r.pts, 8); if (s.length < 4 || Math.abs(area(s)) < 2500) continue; (f.c === 'green' ? green : water).push(enc(s)); }
  }
}
// outlines and a label point (centre of the largest ring's bounding box, pulled inside if needed): Berlin's districts, and
// the towns (Gemeinden) around it whose label falls in the region; each names the download pack it is in (packs.js)
const A = require('./bake/areas.js'), AR = A.load(), G2 = G, region = new Set(JSON.parse(fs.readFileSync(path.join(__dirname, 'bake/raw/region.json'))).tiles);
const inRing = A.inRing, tileOf = (la, lo) => Math.floor((la - G2.s0) / G2.dlat) + '_' + Math.floor((lo - G2.w0) / G2.dlon);
const label = (d) => {
  const big = d.rings.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a));
  let la = 0, lo = 0; for (const p of big) { la += p[0]; lo += p[1]; } la /= big.length; lo /= big.length;
  if (!inRing(la, lo, big)) { let bd = 1e9, bp = big[0]; for (let a = 0; a < big.length; a += 5) for (let b = a + 7; b < big.length; b += 11) { const m = [(big[a][0] + big[b][0]) / 2, (big[a][1] + big[b][1]) / 2], dd = (m[0] - la) ** 2 + (m[1] - lo) ** 2; if (dd < bd && inRing(m[0], m[1], big)) { bd = dd; bp = m; } } [la, lo] = bp; }
  return [Math.round(la * 1e5) / 1e5, Math.round(lo * 1e5) / 1e5];
};
const outline = (d, pack, tol) => ({ name: d.name, pack, at: label(d), rings: d.rings.map((r) => enc(ringS(r, tol))) });
const districts = AR.bezirke.map((d) => outline(d, A.slug(d.name), 15))
  .concat([outline(AR.kreise[0], 'potsdam', 15)]) // Potsdam is a town of its own (kreisfrei)
  .concat(AR.towns.map((d) => ({ d, at: label(d) })).filter((o) => region.has(tileOf(...o.at))).map((o) => outline(o.d, AR.packOf(...o.at), 25)).filter((o) => o.pack));
// a street is many OSM ways, often a block long: join the pieces of each named street end to end, so its name fits along it
{
  const k = (p) => p[0].toFixed(6) + ',' + p[1].toFixed(6), groups = new Map();
  for (const l of lines) { if (!l.name) { roads.push([l.cls, enc(simplify(l.pts, l.cls === 3 ? 6 : 5)), -1]); continue; } const g = l.cls + '|' + l.name; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(l.pts); }
  for (const [g, parts] of groups) {
    const [cls, name] = [+g.split('|')[0], g.slice(g.indexOf('|') + 1)], ends = new Map(), used = new Set();
    parts.forEach((p, i) => { for (const e of [k(p[0]), k(p[p.length - 1])]) { if (!ends.has(e)) ends.set(e, []); ends.get(e).push(i); } });
    const next = (e) => (ends.get(e) || []).find((j) => !used.has(j));
    for (let i = 0; i < parts.length; i++) {
      if (used.has(i)) continue; used.add(i); let chain = parts[i].slice();
      for (let j; (j = next(k(chain[chain.length - 1]))) != null;) { used.add(j); const q = parts[j]; chain = chain.concat(k(q[0]) === k(chain[chain.length - 1]) ? q.slice(1) : q.slice().reverse().slice(1)); }
      for (let j; (j = next(k(chain[0]))) != null;) { used.add(j); const q = parts[j]; chain = (k(q[q.length - 1]) === k(chain[0]) ? q.slice(0, -1) : q.slice().reverse().slice(0, -1)).concat(chain); }
      roads.push([cls, enc(simplify(chain, cls === 3 ? 6 : 5)), nameOf(name)]);
    }
  }
}
// place names (towns, villages, Berlin's neighbourhoods) in the region: [name, lat, lon, rank 1 town or suburb, 2 village or quarter, 3 neighbourhood]
const places = JSON.parse(fs.readFileSync(path.join(__dirname, 'bake/raw/places.json'))).filter((p) => region.has(tileOf(p[1], p[2])));
const out = { format: 'moonspots-overview/3', region: R, q: Q, roads, names, green, water, districts, places };
fs.writeFileSync(path.join(OUT, 'overview.json'), JSON.stringify(out));
console.log('roads', roads.length, 'street names', names.length, 'places', places.length, 'green', green.length, 'water', water.length, 'districts', districts.length, 'bytes', fs.statSync(path.join(OUT, 'overview.json')).size);
