// Builds the terrain the app reads hills and mountains from (phase 2 of docs/global-plan.md):
//   node tools/terrain.js                    every 5° square with land, 60°S to 85°N (1,067 of them, 171 MB; downloads about 1.2 GB once, 25 minutes)
//   node tools/terrain.js N50E010 N45E005    just these squares (named by their south-west corner)
// Source: the Terrain Tiles on AWS's open data bucket (elevation-tiles-prod, Terrarium PNGs, zoom 8: about 600 m a pixel
// at the equator; no account needed), built by Mapzen from SRTM, GMTED2010, ETOPO1 and national models. Their pixels are
// read once into tools/terrain/raw/ (not in git).
// Output in tools/terrain/out/ (not in git; published by tools/publish-terrain.sh):
//   <key>.bin.gz      600 × 600 heights (m) of one 5° square at 30″, cell centres, north row first; each row as the
//                     differences from the cell before (the first from 0), zigzag varints, gzipped
//   index.json        the squares that exist (any other square is sea, at sea level), and the sources to credit
// The sea (outside Natural Earth's 1:50m land) is never below sea level, the land keeps its height (the Dead Sea, -415 m).
// The squares around Berlin are also copied into android-app/www/tiles/terrain/, so the app has them built in, with the index.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { readPNG } = require('./png.js');
const ROOT = path.join(__dirname, '..'), RAW = path.join(__dirname, 'terrain', 'raw'), OUT = path.join(__dirname, 'terrain', 'out'), BUILTIN = path.join(ROOT, 'android-app', 'www', 'tiles', 'terrain');
const Z = 8, NZ = 1 << Z, SQ = 5, RES = 30, N = SQ * 3600 / RES, LAT0 = -60, LAT1 = 85, HOME = ['N50E010', 'N50E015']; // Berlin's 150 km reach into Poland
const SOURCES = 'Terrain Tiles (Mapzen, AWS open data), resampled to 30″: SRTM, GMTED2010 and 3DEP courtesy of the U.S. Geological Survey; ETOPO1, U.S. National Oceanic and Atmospheric Administration; produced using Copernicus data and information funded by the European Union - EU-DEM layers; © Commonwealth of Australia (Geoscience Australia) 2017; © offene Daten Österreichs – Digitales Geländemodell (DGM) Österreich; contains information licensed under the Open Government Licence – Canada; © Environment Agency copyright and/or database right 2015, all rights reserved; © Kartverket; Copyright 2011 Crown copyright (c) Land Information New Zealand and the New Zealand Government, all rights reserved; INEGI, Continental relief, 2016; ArcticDEM terrain data DEM(s) were created from DigitalGlobe, Inc., imagery and funded under National Science Foundation awards 1043681, 1559691, and 1542736.';
fs.mkdirSync(RAW, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
const keyOf = (la, lo) => (la < 0 ? 'S' : 'N') + String(Math.abs(la)).padStart(2, '0') + (lo < 0 ? 'W' : 'E') + String(Math.abs(lo)).padStart(3, '0');
const parseKey = (k) => { const m = k.match(/^([NS])(\d\d)([EW])(\d{3})$/); if (!m) throw new Error('bad square ' + k); return [(m[1] === 'S' ? -1 : 1) * +m[2], (m[3] === 'W' ? -1 : 1) * +m[4]]; };

// ---------- land (Natural Earth 1:50m, from tools/world/raw: run tools/world.js first) ----------
const LAND = (() => {
  const g = JSON.parse(fs.readFileSync(path.join(__dirname, 'world', 'raw', 'ne_50m_land.geojson'))), edges = [];
  for (const f of g.features) { const gm = f.geometry, ps = gm.type === 'Polygon' ? [gm.coordinates] : gm.coordinates; for (const p of ps) for (const r of p) for (let i = 0; i + 1 < r.length; i++) edges.push([r[i][0], r[i][1], r[i + 1][0], r[i + 1][1]]); }
  const bands = new Map(); // edges by 5° band of latitude, so a row only looks at the edges that can cross it
  for (const e of edges) { const a = Math.floor(Math.min(e[1], e[3]) / SQ), b = Math.floor(Math.max(e[1], e[3]) / SQ); for (let k = a; k <= b; k++) { if (!bands.has(k)) bands.set(k, []); bands.get(k).push(e); } }
  return bands;
})();
// land mask of a square: even-odd rule along each row of cell centres
function landMask(la0, lo0) {
  const m = new Uint8Array(N * N), es = LAND.get(la0 / SQ) || [];
  for (let i = 0; i < N; i++) {
    const y = la0 + SQ - (i + 0.5) * RES / 3600, xs = [];
    for (const [x1, y1, x2, y2] of es) if ((y1 > y) !== (y2 > y)) xs.push(x1 + (y - y1) * (x2 - x1) / (y2 - y1));
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) { const j0 = Math.max(0, Math.ceil((xs[k] - lo0) * 3600 / RES - 0.5)), j1 = Math.min(N - 1, Math.floor((xs[k + 1] - lo0) * 3600 / RES - 0.5)); for (let j = j0; j <= j1; j++) m[i * N + j] = 1; }
  }
  return m;
}

// ---------- the Terrain Tiles ----------
const tileFile = (x, y) => path.join(RAW, Z + '_' + x + '_' + y + '.png');
async function fetchTile(x, y) {
  const f = tileFile(x, y);
  for (let a = 0; !fs.existsSync(f); a++) {
    try { const r = await fetch(`https://elevation-tiles-prod.s3.amazonaws.com/terrarium/${Z}/${x}/${y}.png`); if (!r.ok) throw new Error('HTTP ' + r.status); const b = Buffer.from(await r.arrayBuffer()); fs.writeFileSync(f + '.part', b); fs.renameSync(f + '.part', f); }
    catch (e) { if (a > 6) throw e; await new Promise((ok) => setTimeout(ok, 800 * (a + 1))); }
  }
}
const CACHE = new Map();
function tileHeights(x, y) { // decoded, kept for the last 64 tiles
  const k = x + '_' + y; let t = CACHE.get(k);
  if (!t) { const p = readPNG(fs.readFileSync(tileFile(x, y))), h = new Float32Array(256 * 256); for (let i = 0; i < 65536; i++) h[i] = p.px[i * p.ch] * 256 + p.px[i * p.ch + 1] + p.px[i * p.ch + 2] / 256 - 32768; t = h; CACHE.set(k, t); if (CACHE.size > 64) CACHE.delete(CACHE.keys().next().value); }
  return t;
}
const mercX = (lon) => (lon + 180) / 360 * NZ * 256, mercY = (lat) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * NZ * 256; };
function pixel(px, py) { // height at a whole pixel of the zoom-8 world (x wraps round the world)
  const X = ((px % (NZ * 256)) + NZ * 256) % (NZ * 256), Y = Math.max(0, Math.min(NZ * 256 - 1, py));
  return tileHeights(Math.floor(X / 256), Math.floor(Y / 256))[(Y % 256) * 256 + (X % 256)];
}
function heightAt(lat, lon) { // bilinear between the pixel centres
  const fx = mercX(lon) - 0.5, fy = mercY(lat) - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), a = fx - x0, b = fy - y0;
  return (pixel(x0, y0) * (1 - a) + pixel(x0 + 1, y0) * a) * (1 - b) + (pixel(x0, y0 + 1) * (1 - a) + pixel(x0 + 1, y0 + 1) * a) * b;
}
function tilesFor(la0, lo0) { // the zoom-8 tiles a square needs (one pixel of margin)
  const x0 = Math.floor((mercX(lo0) - 2) / 256), x1 = Math.floor((mercX(lo0 + SQ) + 2) / 256), y0 = Math.floor((mercY(la0 + SQ) - 2) / 256), y1 = Math.floor((mercY(la0) + 2) / 256), out = [];
  for (let x = x0; x <= x1; x++) for (let y = Math.max(0, y0); y <= Math.min(NZ - 1, y1); y++) out.push([((x % NZ) + NZ) % NZ, y]);
  return out;
}

// ---------- a square ----------
function encode(h) {
  const out = Buffer.alloc(N * N * 3); let o = 0;
  for (let i = 0; i < N; i++) { let prev = 0; for (let j = 0; j < N; j++) { const v = h[i * N + j]; let d = v - prev; prev = v; d = d >= 0 ? d * 2 : -d * 2 - 1; while (d >= 128) { out[o++] = (d & 127) | 128; d >>>= 7; } out[o++] = d; } }
  return zlib.gzipSync(out.subarray(0, o), { level: 9 });
}
function decode(gz) { // as the app does it (16-place.js)
  const b = zlib.gunzipSync(gz), h = new Int16Array(N * N); let o = 0;
  for (let i = 0; i < N; i++) { let prev = 0; for (let j = 0; j < N; j++) { let d = 0, s = 0, c; do { c = b[o++]; d |= (c & 127) << s; s += 7; } while (c & 128); prev += d & 1 ? -(d + 1) / 2 : d / 2; h[i * N + j] = prev; } }
  return h;
}
async function buildSquare(key) {
  const [la0, lo0] = parseKey(key), mask = landMask(la0, lo0); if (!mask.some((v) => v)) return null; // all sea
  const need = tilesFor(la0, lo0); for (let i = 0; i < need.length; i += 8) await Promise.all(need.slice(i, i + 8).map(([x, y]) => fetchTile(x, y)));
  const h = new Int16Array(N * N);
  for (let i = 0; i < N; i++) { const lat = la0 + SQ - (i + 0.5) * RES / 3600; for (let j = 0; j < N; j++) { const v = Math.round(heightAt(lat, lo0 + (j + 0.5) * RES / 3600)); h[i * N + j] = mask[i * N + j] ? Math.max(-500, v) : Math.max(0, v); } }
  const gz = encode(h); fs.writeFileSync(path.join(OUT, key + '.bin.gz'), gz);
  return gz.length;
}
(async () => {
  const args = process.argv.slice(2), keys = args.length ? args : [];
  if (!keys.length) for (let la = LAT0; la < LAT1; la += SQ) for (let lo = -180; lo < 180; lo += SQ) keys.push(keyOf(la, lo));
  let done = 0, bytes = 0; const t0 = Date.now();
  for (const k of keys) {
    const f = path.join(OUT, k + '.bin.gz'), sea = path.join(OUT, k + '.sea');
    if (!fs.existsSync(f) && !fs.existsSync(sea)) { const n = await buildSquare(k); if (n == null) fs.writeFileSync(sea, ''); }
    if (fs.existsSync(f)) bytes += fs.statSync(f).size;
    if (++done % 20 === 0 || done === keys.length) console.log(done + '/' + keys.length + ' squares, ' + (bytes / 1e6).toFixed(1) + ' MB, ' + Math.round((Date.now() - t0) / 1000) + ' s');
  }
  // the index of every square built so far, and Berlin's square built into the app
  const have = fs.readdirSync(OUT).filter((f) => f.endsWith('.bin.gz')).map((f) => f.slice(0, -7)).sort();
  const index = { format: 'moonspots-terrain/1', size: SQ, res: RES, n: N, from: [LAT0, LAT1], sources: SOURCES, have };
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index));
  if (HOME.every((k) => fs.existsSync(path.join(OUT, k + '.bin.gz')))) { fs.mkdirSync(BUILTIN, { recursive: true }); for (const k of HOME) fs.copyFileSync(path.join(OUT, k + '.bin.gz'), path.join(BUILTIN, k + '.bin.gz')); fs.writeFileSync(path.join(BUILTIN, 'index.json'), JSON.stringify(Object.assign({}, index, { builtin: HOME }))); }
  // check: known heights, read back as the app reads them (the grid smooths peaks: they come out lower)
  const at = (lat, lon) => { const la0 = Math.floor(lat / SQ) * SQ, lo0 = Math.floor(lon / SQ) * SQ, f = path.join(OUT, keyOf(la0, lo0) + '.bin.gz'); if (!fs.existsSync(f)) return null; const h = decode(fs.readFileSync(f)), i = Math.floor((la0 + SQ - lat) * 3600 / RES), j = Math.floor((lon - lo0) * 3600 / RES); return h[i * N + j]; };
  for (const [n, lat, lon, lo, hi] of [['Berlin, Alexanderplatz', 52.5219, 13.4132, 25, 60], ['Teufelsberg', 52.4975, 13.2412, 50, 120], ['Zugspitze (2962 m)', 47.4211, 10.9853, 2300, 2962], ['Mont Blanc (4806 m)', 45.8326, 6.8652, 4000, 4810], ['Dead Sea', 31.5, 35.5, -440, -380], ['Baltic Sea off Rügen', 54.6, 14.5, 0, 0]]) {
    const v = at(lat, lon); if (v == null) continue; console.log(n.padEnd(24), v, v >= lo && v <= hi ? 'ok' : 'OUT OF RANGE ' + lo + '…' + hi); if (!(v >= lo && v <= hi)) process.exitCode = 1;
  }
})();
