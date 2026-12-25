// Builds a self-contained test site from the repo, so browser tests never need the data site or Open-Meteo:
//   node tests/make-site.js <outDir>
//   <outDir>/index.html       the app, as built from src/ (run node tools/build.js first), with the web app's files from web/
//   <outDir>/tiles/           the built-in tiles (linked, not copied) and base map, with a test index.json
//   <outDir>/host/packs/      two small test districts, packed from the built-in tiles of the east edge
//   <outDir>/clouds.json      a cloud forecast for the 3 × 3 grid, starting today (load the app with ?cloudapi=…/clouds.json)
//   <outDir>/geo.json         a stand-in for the online address search (?geoapi=…/geo.json)
//   <outDir>/host/terrain/, host/ofm/   the terrain and OpenFreeMap's map tiles, for one place each (?terrainapi=, ?tilesapi=)
// The east edge of the built-in area (tile columns 26–27: Friedrichshain east, Plänterwald) is taken out of the
// built-in set and offered as two downloads instead, "Test north" and "Test south". Kreuzberg, Neukölln, Tempelhofer
// Feld and the rest stay built in, so searches there need no download.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), TILES = path.join(ROOT, 'android-app', 'www', 'tiles'), OUT = path.resolve(process.argv[2]);
const idx = JSON.parse(fs.readFileSync(path.join(TILES, 'index.json')));
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'tiles'), { recursive: true }); fs.mkdirSync(path.join(OUT, 'host', 'packs'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(OUT, 'index.html'));
fs.cpSync(path.join(ROOT, 'web'), OUT, { recursive: true }); // manifest.webmanifest, sw.js, icons/
for (const f of fs.readdirSync(TILES)) if (f !== 'index.json') fs.symlinkSync(path.join(TILES, f), path.join(OUT, 'tiles', f));
const ij = (k) => k.split('_').map(Number);
const east = idx.builtin.have.filter((k) => ij(k)[1] >= 26), north = east.filter((k) => ij(k)[0] >= 18), south = east.filter((k) => ij(k)[0] < 18);
const pack = (id, name, keys) => {
  const text = keys.map((k) => k + '\t' + fs.readFileSync(path.join(TILES, 't_' + k + '.json'), 'utf8')).join('\n') + '\n';
  const gz = zlib.gzipSync(text), file = 'packs/' + id + '.ndjson.gz';
  fs.writeFileSync(path.join(OUT, 'host', file), gz);
  return { id, name, file, bytes: gz.length, raw: Buffer.byteLength(text), sha256: crypto.createHash('sha256').update(gz).digest('hex'), tiles: keys };
};
const test = Object.assign({}, idx, {
  label: 'Berlin (test site)', host: 'host/', have: idx.builtin.have,
  builtin: { label: idx.builtin.label, have: idx.builtin.have.filter((k) => !east.includes(k)) },
  packs: [pack('test-north', 'Test north', north), pack('test-south', 'Test south', south)]
});
// made-up cafés for sun mode (the app's own file, tiles/cafes.json, comes from tools/cafes.py): in the middle of every ninth
// building of the four tiles around the start's pin
{
  const o = { format: 'moonspots-cafes/1', built: 'test', q: 1e5, s: 52.3, w: 13.0, kinds: ['cafe', 'restaurant', 'bar', 'pub', 'biergarten', 'ice_cream'], p: [] }; let n = 0;
  for (const k of ['18_22', '18_23', '19_22', '19_23']) JSON.parse(fs.readFileSync(path.join(TILES, 't_' + k + '.json'))).f.filter((f) => f.c === 'building').forEach((f, i) => { if (i % 9) return; const r = f.rings[0].pts, m = (j) => r.reduce((a, q) => a + q[j], 0) / r.length; o.p.push(Math.round((m(0) - o.s) * o.q), Math.round((m(1) - o.w) * o.q), n % 6, 'Test café ' + ++n); });
  fs.rmSync(path.join(OUT, 'tiles', 'cafes.json'), { force: true }); fs.writeFileSync(path.join(OUT, 'tiles', 'cafes.json'), JSON.stringify(o)); test.cafes = { n, built: 'test' };
}
fs.writeFileSync(path.join(OUT, 'tiles', 'index.json'), JSON.stringify(test));
// the terrain site (?terrainapi=…/host/terrain/): one square, the eastern Alps (tests/fixtures/terrain); any other square it
// lacks, as an unreachable site would
fs.mkdirSync(path.join(OUT, 'host', 'terrain'), { recursive: true });
for (const f of fs.readdirSync(path.join(__dirname, 'fixtures', 'terrain'))) fs.copyFileSync(path.join(__dirname, 'fixtures', 'terrain', f), path.join(OUT, 'host', 'terrain', f));
// OpenFreeMap's tiles (?tilesapi=…/host/ofm/): Kitzbühel at zoom 13 and 14 (tests/fixtures/ofm); any other tile it lacks
fs.cpSync(path.join(__dirname, 'fixtures', 'ofm'), path.join(OUT, 'host', 'ofm'), { recursive: true });
// the same tiles again on both sides of the 180° meridian (as if Kitzbühel lay there), for a search across it
for (const [z, x0, to] of [[13, 4377, [8190, 8191, 0, 1]], [14, 8754, [16380, 16381, 16382, 16383, 0, 1, 2, 3]]]) to.forEach((x, i) => {
  const from = path.join(__dirname, 'fixtures', 'ofm', String(z), String(x0 + (i % (z === 13 ? 2 : 4)))); if (fs.existsSync(from)) fs.cpSync(from, path.join(OUT, 'host', 'ofm', String(z), String(x)), { recursive: true });
});
// a changing but repeatable forecast: clear, partly cloudy and overcast spells, thin high cloud now and then,
// fog every morning from 04:00 to 07:00 UTC, sunshine in the day when it is not cloudy, and rain on the second
// evening (the hours to 18:00–22:00 UTC, so 18:00–23:00 Berlin time), with a 40% chance in the two hours before
const now = process.env.NOW ? Date.parse(process.env.NOW) : Date.now(); // the tests' fixed clock (run.sh)
const t0 = Math.floor(now / 86400000) * 86400, hours = 16 * 24, grid = [];
for (const la of [52.40, 52.52, 52.64]) for (const lo of [13.15, 13.40, 13.65]) grid.push([la, lo]);
const clouds = grid.map(([la, lo], g) => {
  const time = [], c = [], low = [], mid = [], high = [], vis = [], sun = [], pr = [], pp = [];
  for (let h = 0; h < hours; h++) {
    const v = Math.round(Math.max(0, Math.min(100, 50 + 48 * Math.sin((h + g) / 9) + 20 * Math.sin(h / 2.7))));
    time.push(t0 + h * 3600); c.push(v); high.push(v); low.push(h % 72 < 24 ? 5 : Math.round(v * 0.7)); mid.push(Math.round(v * 0.4));
    const hr = h % 24; vis.push(hr >= 4 && hr <= 7 ? 300 : 24000); sun.push(hr >= 8 && hr <= 15 ? Math.round(3600 * (100 - v) / 100) : 0);
    pp.push(h >= 42 && h <= 46 ? 80 : h >= 40 && h <= 41 ? 40 : 5); pr.push(h >= 42 && h <= 46 ? 1.2 : 0);
  }
  return { latitude: la, longitude: lo, hourly: { time, cloud_cover: c, cloud_cover_low: low, cloud_cover_mid: mid, cloud_cover_high: high, visibility: vis, sunshine_duration: sun, precipitation: pr, precipitation_probability: pp } };
});
fs.writeFileSync(path.join(OUT, 'clouds.json'), JSON.stringify(clouds));
// a stand-in for OpenStreetMap's Nominatim (load the app with ?geoapi=…/geo.json): whatever is asked, a park, an address,
// and a place far from Berlin (the search covers the world)
fs.writeFileSync(path.join(OUT, 'geo.json'), JSON.stringify([
  { lat: '52.4966', lon: '13.4374', category: 'leisure', type: 'park', name: 'Görlitzer Park', display_name: 'Görlitzer Park, Kreuzberg, Berlin', address: { park: 'Görlitzer Park', suburb: 'Kreuzberg', city: 'Berlin' } },
  { lat: '52.5011', lon: '13.4196', category: 'place', type: 'house', name: '', display_name: '25, Oranienstraße, Kreuzberg, Berlin', address: { house_number: '25', road: 'Oranienstraße', suburb: 'Kreuzberg', city: 'Berlin' } },
  { lat: '48.1372', lon: '11.5755', category: 'leisure', type: 'park', name: 'Görlitzer Park', display_name: 'Somewhere far away', address: { city: 'München' } }
]));
console.log('test site in', OUT, '·', test.builtin.have.length, 'built-in tiles · packs', test.packs.map((p) => p.name + ' (' + p.tiles.length + ' tiles, ' + (p.bytes / 1e6).toFixed(1) + ' MB)').join(', '));
