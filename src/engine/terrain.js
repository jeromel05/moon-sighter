// Hills and mountains on the horizon (phase 2 of docs/global-plan.md). The terrain comes in 5° squares of 600 × 600
// heights at 30″ (about 0.9 km; tools/terrain.js), cell centres, north row first. A square that is not there is sea, at
// sea level.
// The horizon is worked out along 720 rays from the observer (every 0.5°, like the skylines), from 2 km out to 150 km
// (nearer, the 0.9 km grid says little), with the earth's curvature and normal refraction: a point d away and h higher
// shows at atan((h − d²·(1 − k) / 2R) / d), k = 0.13. Angles are apparent, like the moon's and the sun's altitudes.
const Terrain = (function () {
  'use strict';
  const SQ = 5, RES = 30, N = SQ * 3600 / RES, R = 6371008.8, K = 0.13, NB = 720, RAD = Math.PI / 180;
  const key = (la0, lo0) => (la0 < 0 ? 'S' : 'N') + String(Math.abs(la0)).padStart(2, '0') + (lo0 < 0 ? 'W' : 'E') + String(Math.abs(lo0)).padStart(3, '0');
  const squareOf = (lat, lon) => { const lo = ((lon + 180) % 360 + 360) % 360 - 180; return key(Math.floor(lat / SQ) * SQ, Math.floor(lo / SQ) * SQ); };
  // a square's bytes (already unzipped) into heights
  function decode(b) {
    const h = new Int16Array(N * N); let o = 0;
    for (let i = 0; i < N; i++) { let prev = 0; for (let j = 0; j < N; j++) { let d = 0, s = 0, c; do { c = b[o++]; d |= (c & 127) << s; s += 7; } while (c & 128); prev += d & 1 ? -(d + 1) / 2 : d / 2; h[i * N + j] = prev; } }
    if (o !== b.length) throw new Error('terrain square has ' + (b.length - o) + ' bytes too many');
    return h;
  }
  // the squares a horizon from (lat, lon) needs: those within 150 km (and a cell of margin)
  function squaresAround(lat, lon, km = 152) {
    const dla = km / 111.2, dlo = Math.min(180, km / (111.2 * Math.max(0.05, Math.cos(lat * RAD)))), out = new Set();
    for (let a = Math.floor((lat - dla) / SQ) * SQ; a <= lat + dla; a += SQ) for (let b = Math.floor((lon - dlo) / SQ) * SQ; b <= lon + dlo; b += SQ) if (a >= -90 && a < 90) out.add(squareOf(a + 0.1, b + 0.1));
    return [...out];
  }
  // height (m) at a point, bilinear between cell centres; get(key) gives a square's heights, or null for sea
  function sampler(get) {
    const memo = new Map(), W = 360 * 3600 / RES;
    const sqAt = (si, sj) => { const k = si * 100 + sj; let h = memo.get(k); if (h === undefined) { h = get(key(90 - (si + 1) * SQ, -180 + sj * SQ)) || null; memo.set(k, h); } return h; };
    const cell = (i, j) => { // i: rows from 90°N, j: columns from 180°W, in cells of 30″ (whole world)
      if (i < 0 || i >= 180 * 3600 / RES) return 0; j = ((j % W) + W) % W; const si = Math.floor(i / N), sj = Math.floor(j / N), h = sqAt(si, sj);
      return h ? h[(i - si * N) * N + (j - sj * N)] : 0;
    };
    return (lat, lon) => {
      const fi = (90 - lat) * 3600 / RES - 0.5, fj = (lon + 180) * 3600 / RES - 0.5, i = Math.floor(fi), j = Math.floor(fj), a = fj - j, b = fi - i;
      return (cell(i, j) * (1 - a) + cell(i, j + 1) * a) * (1 - b) + (cell(i + 1, j) * (1 - a) + cell(i + 1, j + 1) * a) * b;
    };
  }
  // the horizon's altitude (degrees) in each of the 720 directions (bin b: azimuth b·0.5° to (b+1)·0.5°, cast through its
  // middle), for an eye eye metres above the ground; also the ground's height there
  function horizon(height, lat, lon, eye = 1.6, out = new Float32Array(NB)) {
    const p = lat * RAD, sp = Math.sin(p), cp = Math.cos(p), h0 = height(lat, lon) + eye, c = (1 - K) / (2 * R);
    const ds = []; for (let d = 2000; d <= 150000; d += Math.max(300, d * 0.012)) ds.push(d);
    const sd = ds.map((d) => Math.sin(d / R)), cd = ds.map((d) => Math.cos(d / R));
    for (let b = 0; b < NB; b++) {
      const az = (b + 0.5) * 0.5 * RAD, sa = Math.sin(az), ca = Math.cos(az); let best = -90;
      for (let k = 0; k < ds.length; k++) {
        const s2 = sp * cd[k] + cp * sd[k] * ca, la2 = Math.asin(s2), lo2 = lon + Math.atan2(sa * sd[k] * cp, cd[k] - sp * s2) / RAD;
        const d = ds[k], a = Math.atan((height(la2 / RAD, lo2) - h0 - d * d * c) / d) / RAD; if (a > best) best = a;
      }
      out[b] = best;
    }
    out.ground = h0 - eye; return out;
  }
  return { SQ, RES, N, key, squareOf, squaresAround, decode, sampler, horizon };
})();
