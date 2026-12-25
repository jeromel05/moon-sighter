// Vector map tiles (Mapbox Vector Tile 2.1, in the OpenMapTiles schema, as OpenFreeMap serves them) into the app's
// features ({ c, t, rings: [{ pts: [[lat, lon], ...], inner }] }, as Core.featuresFromGeoJSON makes them), for the map
// and the skylines outside Berlin. Every feature is clipped to its own tile, so a street or a park on the edge of two
// tiles is not counted twice. Classes as in Core.classify: building, part, road, green, water; and, for the map only,
// 'way' (motorways, service roads: drawn, but no spots on them) and 'wood'; and 'cafe', the point of a café, restaurant
// or bar with its kind and name (zoom 14 only), for sun mode's cafés.
// Buildings come at zoom 14 with render_height: from height, or from the floor count (3.66 m a floor), else 5 m. The
// 5 m of an untagged building is left out here (no height: the app gives it the place's average), so a building really
// tagged 5 m high counts as untagged.
const Mvt = (function () {
  'use strict';
  const UTF8 = typeof TextDecoder !== 'undefined' ? new TextDecoder() : null;
  // ---- the protocol buffer ----
  function reader(b, o, end) {
    if (end > b.length) throw new Error('bad tile (cut short)'); // (a truncated download, or a page that is not a tile)
    const r = {
      b, o, end,
      more: () => r.o < r.end,
      varint() { let v = 0, s = 1, c; do { if (r.o >= r.end) throw new Error('bad tile (cut short)'); c = b[r.o++]; v += (c & 127) * s; s *= 128; } while (c & 128); return v; },
      sub() { const n = r.varint(), q = reader(b, r.o, r.o + n); r.o += n; return q; },
      str() { const n = r.varint(); if (r.o + n > r.end) throw new Error('bad tile (cut short)'); const s = b.subarray(r.o, r.o + n); r.o += n; return UTF8 ? UTF8.decode(s) : Buffer.from(s).toString('utf8'); },
      skip(t) { if (t === 0) r.varint(); else if (t === 1) r.o += 8; else if (t === 2) r.o += r.varint(); else if (t === 5) r.o += 4; else throw new Error('bad tile (wire type ' + t + ')'); if (r.o > r.end) throw new Error('bad tile (cut short)'); },
      packed() { const q = r.sub(), a = []; while (q.more()) a.push(q.varint()); return a; },
      f32() { if (r.o + 4 > r.end) throw new Error('bad tile (cut short)'); const v = new DataView(b.buffer, b.byteOffset + r.o, 4).getFloat32(0, true); r.o += 4; return v; },
      f64() { if (r.o + 8 > r.end) throw new Error('bad tile (cut short)'); const v = new DataView(b.buffer, b.byteOffset + r.o, 8).getFloat64(0, true); r.o += 8; return v; }
    };
    return r;
  }
  const zz = (n) => (n % 2 ? -(n + 1) / 2 : n / 2);
  function value(r) {
    let v = null;
    while (r.more()) {
      const k = r.varint(), f = Math.floor(k / 8), t = k & 7;
      if (f === 1) v = r.str(); else if (f === 2) v = r.f32(); else if (f === 3) v = r.f64(); else if (f === 4 || f === 5) v = r.varint(); else if (f === 6) v = zz(r.varint()); else if (f === 7) v = !!r.varint(); else r.skip(t);
    }
    return v;
  }
  // the layers of a tile (bytes, unzipped): { name: { extent, feats: [{ type, tags, geom }] } }; only those in want (a
  // Set of names) if given: the others are skipped unread (a city tile is mostly shops and house numbers)
  const nameOf = (q) => { const r = reader(q.b, q.o, q.end); while (r.more()) { const k = r.varint(); if (k === 10) return r.str(); r.skip(k & 7); } return ''; };
  function decode(b, want) {
    const r = reader(b, 0, b.length), out = {};
    while (r.more()) {
      const k = r.varint(); if (Math.floor(k / 8) !== 3 || (k & 7) !== 2) { r.skip(k & 7); continue; }
      const q = r.sub(); if (want && !want.has(nameOf(q))) continue;
      const L = { name: '', extent: 4096, keys: [], vals: [], raw: [] };
      while (q.more()) {
        const kk = q.varint(), f = Math.floor(kk / 8);
        if (f === 1) L.name = q.str(); else if (f === 2) L.raw.push(q.sub()); else if (f === 3) L.keys.push(q.str()); else if (f === 4) L.vals.push(value(q.sub())); else if (f === 5) L.extent = q.varint(); else q.skip(kk & 7);
      }
      L.feats = L.raw.map((fr) => {
        const F = { type: 0, tags: {}, geom: [] };
        while (fr.more()) { const kk = fr.varint(), f = Math.floor(kk / 8); if (f === 2) { const a = fr.packed(); for (let i = 0; i + 1 < a.length; i += 2) F.tags[L.keys[a[i]]] = L.vals[a[i + 1]]; } else if (f === 3) F.type = fr.varint(); else if (f === 4) F.geom = fr.packed(); else fr.skip(kk & 7); }
        return F;
      });
      delete L.raw; out[L.name] = L;
    }
    return out;
  }
  // a feature's geometry: its parts (lines or rings), each [x0, y0, x1, y1, ...] in tile units
  function parts(g) {
    const out = []; let x = 0, y = 0, cur = null;
    for (let i = 0; i < g.length;) {
      const c = g[i++], id = c & 7, n = c >> 3;
      if (id === 1 || id === 2) for (let k = 0; k < n; k++) { if (i + 1 >= g.length) return out; x += zz(g[i++]); y += zz(g[i++]); if (id === 1) { cur = []; out.push(cur); } else if (!cur) return out; cur.push(x, y); } // (a broken path ends there)
    }
    return out;
  }
  const area = (p) => { let a = 0; for (let i = 0, n = p.length / 2; i < n; i++) { const j = (i + 1) % n; a += p[2 * i] * p[2 * j + 1] - p[2 * j] * p[2 * i + 1]; } return a / 2; };
  // ---- clipping to the tile (0..E): lines into the pieces inside, rings Sutherland–Hodgman ----
  function clipLine(p, E) {
    const out = []; let cur = null;
    for (let i = 0; i + 3 < p.length; i += 2) {
      let x0 = p[i], y0 = p[i + 1], x1 = p[i + 2], y1 = p[i + 3], t0 = 0, t1 = 1; const dx = x1 - x0, dy = y1 - y0;
      const edge = (q, d) => { if (d === 0) return q >= 0; const t = q / d; if (d < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } return true; };
      if (!(edge(x0 - 0, -dx) && edge(E - x0, dx) && edge(y0 - 0, -dy) && edge(E - y0, dy))) { cur = null; continue; }
      const ax = x0 + t0 * dx, ay = y0 + t0 * dy, bx = x0 + t1 * dx, by = y0 + t1 * dy;
      if (!cur || t0 > 0) { cur = [ax, ay]; out.push(cur); }
      cur.push(bx, by); if (t1 < 1) cur = null;
    }
    return out.filter((l) => l.length >= 4);
  }
  function clipRing(p, E) {
    let pts = p;
    for (const [axis, lim, keepLess] of [[0, 0, false], [0, E, true], [1, 0, false], [1, E, true]]) {
      const n = pts.length / 2, q = []; if (!n) break;
      const ins = (i) => (keepLess ? pts[2 * i + axis] <= lim : pts[2 * i + axis] >= lim);
      for (let i = 0; i < n; i++) {
        const j = (i + n - 1) % n, a = ins(i), b = ins(j);
        if (a !== b) { const t = (lim - pts[2 * j + axis]) / (pts[2 * i + axis] - pts[2 * j + axis]); q.push(pts[2 * j] + t * (pts[2 * i] - pts[2 * j]), pts[2 * j + 1] + t * (pts[2 * i + 1] - pts[2 * j + 1])); }
        if (a) q.push(pts[2 * i], pts[2 * i + 1]);
      }
      pts = q;
    }
    return pts.length >= 6 ? pts : null;
  }
  // ---- the schema into the app's classes ----
  const GRASS = new Set(['park', 'garden', 'grass', 'meadow', 'recreation_ground', 'village_green', 'common', 'dog_park']);
  const GREEN_LANDUSE = new Set(['cemetery', 'pitch', 'playground']);
  const PATHS = new Set(['footway', 'path', 'cycleway', 'pedestrian', 'bridleway']);
  const RANK = { motorway: 1, trunk: 1, primary: 2, secondary: 2, tertiary: 3, minor: 4, service: 5, track: 6, path: 6 };
  function road(tags) { // { c, highway } for a transportation feature, or null to leave it out
    const k = tags.class, sub = tags.subclass;
    if (tags.brunnel === 'tunnel' || tags.indoor) return null;
    if (k === 'motorway' || k === 'trunk') return { c: 'way', hw: k };
    if (k === 'primary' || k === 'secondary' || k === 'tertiary') return { c: 'road', hw: k + (tags.ramp ? '_link' : '') };
    if (k === 'minor') return { c: 'road', hw: 'residential' };
    if (k === 'service') return { c: 'way', hw: 'service' };
    if (k === 'track') return { c: 'road', hw: 'track' };
    if (k === 'path') return PATHS.has(sub) ? { c: 'road', hw: sub === 'bridleway' ? 'path' : sub } : sub === 'steps' ? { c: 'way', hw: 'steps' } : { c: 'road', hw: 'path' };
    return null;
  }
  // The features of a tile at z/x/y. Untagged buildings get no height (see above).
  const USED = new Set(['water', 'park', 'landuse', 'landcover', 'building', 'transportation', 'transportation_name', 'poi']);
  const CAFES = new Set(['cafe', 'restaurant', 'bar', 'pub', 'biergarten', 'ice_cream']);
  function features(bytes, z, x, y) {
    const layers = decode(bytes, USED), out = [], n2 = Math.pow(2, z);
    const ll = (E) => (px, py) => { const t = Math.PI * (1 - 2 * (y + py / E) / n2); return [Math.atan(Math.sinh(t)) * 180 / Math.PI, (x + px / E) / n2 * 360 - 180]; };
    const ring = (p, toLL) => { const a = []; for (let i = 0; i < p.length; i += 2) a.push(toLL(p[i], p[i + 1])); return a; };
    const polys = (L, F, c, t) => { // a polygon feature: each outer ring with the holes after it
      const E = L.extent, toLL = ll(E); let cur = null;
      for (const p of parts(F.geom)) {
        const a = area(p); if (!a) continue; const q = clipRing(p, E); if (!q) { if (a > 0) cur = null; continue; }
        if (a > 0) { cur = { c, t, rings: [{ pts: ring(q, toLL), inner: false }] }; out.push(cur); } else if (cur) cur.rings.push({ pts: ring(q, toLL), inner: true });
      }
    };
    const lines = (L, F, c, t) => { const E = L.extent, toLL = ll(E); for (const p of parts(F.geom)) for (const q of clipLine(p, E)) out.push({ c, t, rings: [{ pts: ring(q, toLL), inner: false }] }); };
    for (const [name, L] of Object.entries(layers)) {
      if (name === 'water') for (const F of L.feats) { if (F.type === 3 && F.tags.brunnel !== 'tunnel') polys(L, F, 'water', {}); }
      else if (name === 'park') for (const F of L.feats) { if (F.type === 3 && F.tags.class === 'park') polys(L, F, 'green', { leisure: 'park', name: F.tags.name || '' }); }
      else if (name === 'landuse') for (const F of L.feats) { if (F.type === 3 && GREEN_LANDUSE.has(F.tags.class)) polys(L, F, 'green', { landuse: F.tags.class }); }
      else if (name === 'landcover') for (const F of L.feats) {
        if (F.type !== 3) continue;
        if (F.tags.class === 'grass' && GRASS.has(F.tags.subclass)) polys(L, F, 'green', { landuse: F.tags.subclass });
        else if (F.tags.class === 'wood') polys(L, F, 'wood', {});
      }
      else if (name === 'building') for (const F of L.feats) {
        const h = F.tags.render_height, mh = F.tags.render_min_height || 0; if (F.type !== 3 || h == null || F.tags.hide_3d) continue;
        const t = h === 5 && !mh ? {} : { height: String(h) }; if (mh > 0) t.min_height = String(mh);
        polys(L, F, mh > 0 ? 'part' : 'building', t);
      }
      else if (name === 'poi') for (const F of L.feats) { // (a tile repeats its neighbours' points just over its edge: left out)
        if (F.type !== 1 || !CAFES.has(F.tags.subclass)) continue; const p = parts(F.geom)[0]; if (!p || p[0] < 0 || p[1] < 0 || p[0] >= L.extent || p[1] >= L.extent) continue;
        out.push({ c: 'cafe', t: { kind: F.tags.subclass, name: F.tags.name || '' }, rings: [{ pts: ring(p.slice(0, 2), ll(L.extent)), inner: false }] });
      }
      else if (name === 'transportation_name') for (const F of L.feats) { // the names to write along the streets (cable cars and ferries have no rank)
        if (F.type === 2 && F.tags.name && RANK[F.tags.class]) lines(L, F, 'name', { name: F.tags.name, rank: RANK[F.tags.class] });
      }
      else if (name === 'transportation') {
        const named = nameIndex(layers.transportation_name);
        for (const F of L.feats) {
          const r = road(F.tags); if (!r) continue;
          const t = { highway: r.hw, rank: RANK[F.tags.class] || 6 }; if (F.tags.brunnel === 'bridge') t.bridge = 'yes'; if (F.tags.access === 'no' || F.tags.access === 'private') { if (r.c === 'road') continue; }
          if (F.type === 3) { if (r.c === 'road' && (F.tags.class === 'path' || F.tags.subclass === 'pedestrian')) polys(L, F, 'green', { highway: 'pedestrian', area: 'yes' }); continue; }
          if (F.type !== 2) continue;
          for (const p of parts(F.geom)) { const nm = named(p, F.tags.class); for (const q of clipLine(p, L.extent)) out.push({ c: r.c, t: nm ? Object.assign({ name: nm }, t) : t, rings: [{ pts: ring(q, ll(L.extent)), inner: false }] }); }
        }
      }
    }
    return out;
  }
  // street names (transportation_name, the same lines merged by name): a road part gets the name of a named line of its
  // class that passes within 2 tile units of its middle
  function nameIndex(L) {
    if (!L) return () => '';
    const C = 64, grid = new Map(), segs = [];
    for (const F of L.feats) { const nm = F.tags.name; if (!nm || F.type !== 2) continue; for (const p of parts(F.geom)) for (let i = 0; i + 3 < p.length; i += 2) {
      const s = segs.length; segs.push([p[i], p[i + 1], p[i + 2], p[i + 3], nm, F.tags.class]);
      for (let gx = Math.floor(Math.min(p[i], p[i + 2]) / C); gx <= Math.floor(Math.max(p[i], p[i + 2]) / C); gx++) for (let gy = Math.floor(Math.min(p[i + 1], p[i + 3]) / C); gy <= Math.floor(Math.max(p[i + 1], p[i + 3]) / C); gy++) { const k = gx + ',' + gy; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); }
    } }
    return (p, cls) => {
      const n = p.length / 2, i = Math.max(0, Math.floor((n - 1) / 2)), j = Math.min(n - 1, i + 1), mx = (p[2 * i] + p[2 * j]) / 2, my = (p[2 * i + 1] + p[2 * j + 1]) / 2;
      const a = grid.get(Math.floor(mx / C) + ',' + Math.floor(my / C)); let best = '', bd = 4;
      if (a) for (const s of a) { const [x1, y1, x2, y2, nm, k] = segs[s]; if (k !== cls) continue; const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy, f = L2 ? Math.max(0, Math.min(1, ((mx - x1) * dx + (my - y1) * dy) / L2)) : 0, ex = x1 + f * dx - mx, ey = y1 + f * dy - my, d = ex * ex + ey * ey; if (d < bd) { bd = d; best = nm; } }
      return best;
    };
  }
  // A tile's features packed into flat typed arrays, so a worker can hand them to the page without copying them (it
  // reads the tiles: src/app/06-streets.js): cls[i] the class of feature i (CLASSES), its rings feat[i] .. feat[i + 1] - 1,
  // ring r's points ring[r] .. ring[r + 1] - 1 (inner[r] for a hole), point k at pts[2k] (lat) and pts[2k + 1] (lon); the
  // tags as they are. unpack(p, i) gives feature i back as features() made it.
  const CLASSES = ['building', 'part', 'road', 'green', 'water', 'way', 'wood', 'name', 'cafe'];
  function pack(fs) {
    let nr = 0, np = 0; for (const f of fs) { nr += f.rings.length; for (const r of f.rings) np += r.pts.length; }
    const cls = new Uint8Array(fs.length), feat = new Uint32Array(fs.length + 1), ring = new Uint32Array(nr + 1), inner = new Uint8Array(nr), pts = new Float64Array(np * 2), tags = new Array(fs.length);
    let ri = 0, pi = 0;
    fs.forEach((f, i) => {
      cls[i] = CLASSES.indexOf(f.c); tags[i] = f.t; feat[i] = ri;
      for (const r of f.rings) { ring[ri] = pi; inner[ri] = r.inner ? 1 : 0; ri++; for (const q of r.pts) { pts[2 * pi] = q[0]; pts[2 * pi + 1] = q[1]; pi++; } }
    });
    feat[fs.length] = ri; ring[nr] = pi;
    return { n: fs.length, cls, feat, ring, inner, pts, tags };
  }
  function unpack(p, i) {
    const rings = [];
    for (let r = p.feat[i]; r < p.feat[i + 1]; r++) { const pts = []; for (let k = p.ring[r]; k < p.ring[r + 1]; k++) pts.push([p.pts[2 * k], p.pts[2 * k + 1]]); rings.push({ pts, inner: !!p.inner[r] }); }
    return { c: CLASSES[p.cls[i]], t: p.tags[i], rings };
  }
  // the tile (x, y) at zoom z under a point; a tile's corners
  const tileAt = (lat, lon, z) => { const n = Math.pow(2, z), r = lat * Math.PI / 180; return [Math.floor((lon + 180) / 360 * n), Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n)]; };
  const tileBox = (z, x, y) => { const n = Math.pow(2, z), lat = (yy) => Math.atan(Math.sinh(Math.PI * (1 - 2 * yy / n))) * 180 / Math.PI; return [lat(y + 1), x / n * 360 - 180, lat(y), (x + 1) / n * 360 - 180]; }; // [s, w, n, e]
  return { decode, parts, features, pack, unpack, CLASSES, tileAt, tileBox, clipLine, clipRing };
})();
