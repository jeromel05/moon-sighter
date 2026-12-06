// Splits the baked tiles into download packs, one per Berlin district and one per area around it (Potsdam and the parts
// of the counties in the region), and writes what the app and the host need:
//   node packs.js <outDir>        (after bake.js and overview.js; HOST=<url> sets where the app downloads packs from)
//   <outDir>/app/tiles/   index.json, overview.json and the built-in tiles: copy into android-app/www/tiles
//   <outDir>/host/        packs/<district>-<date>.ndjson.gz and a README: publish as the static data site
// A pack is gzip-compressed lines of "<tile key>\t<tile JSON>". Tiles on a border go into both packs.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const OUT = process.argv[2], TILES = path.join(OUT, 'tiles');
const G = JSON.parse(fs.readFileSync(path.join(__dirname, 'bake/grid.json')));
const HOST = process.env.HOST || 'https://jeromel05.github.io/moon-spots-data/';
const A = require('./bake/areas.js'), AR = A.load();
const areas = AR.bezirke.map((d) => ({ d, id: A.slug(d.name), name: d.name })).concat(AR.kreise.map((d) => ({ d, id: A.slug(d.name), name: d.name, group: 'Brandenburg' })));
const bbOf = (d) => { let s = 90, n = -90, w = 180, e = -180; for (const r of d.rings) for (const p of r) { if (p[0] < s) s = p[0]; if (p[0] > n) n = p[0]; if (p[1] < w) w = p[1]; if (p[1] > e) e = p[1]; } return [s, w, n, e]; };
for (const a of areas) a.bb = bbOf(a.d);
for (const t of AR.towns) t.bb = bbOf(t);
const inArea = (a, la, lo) => la >= a.bb[0] && la <= a.bb[2] && lo >= a.bb[1] && lo <= a.bb[3] && A.inArea(a.d, la, lo);
const have = fs.readdirSync(TILES).filter((f) => /^t_-?\d+_-?\d+\.json$/.test(f)).map((f) => f.slice(2, -5)).sort();
const box = (k) => { const [i, j] = k.split('_').map(Number); return [G.s0 + i * G.dlat, G.w0 + j * G.dlon, G.s0 + (i + 1) * G.dlat, G.w0 + (j + 1) * G.dlon]; };
// a tile joins every area that one of its 7x7 sample points, or one of the area's outline points, falls in
const members = new Map(areas.map((a) => [a.id, new Set()]));
for (const k of have) {
  const [s, w, n, e] = box(k); let any = false;
  for (const a of areas) {
    if (a.bb[0] > n || a.bb[2] < s || a.bb[1] > e || a.bb[3] < w) continue;
    let hit = false;
    for (let x = 0; x <= 6 && !hit; x++) for (let y = 0; y <= 6 && !hit; y++) hit = inArea(a, s + (n - s) * x / 6, w + (e - w) * y / 6);
    for (const r of a.d.rings) for (let q = 0; q < r.length && !hit; q += 3) hit = r[q][0] >= s && r[q][0] < n && r[q][1] >= w && r[q][1] < e;
    if (hit) { members.get(a.id).add(k); any = true; }
  }
  if (!any) { // just outside every outline: give it to the nearest area
    let best = null, bd = 1e9; const cl = (s + n) / 2, co = (w + e) / 2;
    for (const a of areas) for (const r of a.d.rings) for (const p of r) { const dd = (p[0] - cl) ** 2 + ((p[1] - co) * 0.61) ** 2; if (dd < bd) { bd = dd; best = a.id; } }
    members.get(best).add(k);
  }
}
// a county pack is named after its biggest towns in the region (by the amount of map data in them), e.g. "Falkensee, Dallgow-Döberitz (Havelland)"
for (const a of areas) {
  if (!a.group || a.name === 'Potsdam') continue;
  const wt = new Map();
  for (const k of members.get(a.id)) { const [s, w, n, e] = box(k), la = (s + n) / 2, lo = (w + e) / 2; if (!inArea(a, la, lo)) continue; const t = AR.towns.find((t) => la >= t.bb[0] && la <= t.bb[2] && lo >= t.bb[1] && lo <= t.bb[3] && A.inArea(t, la, lo)); if (t) wt.set(t.name, (wt.get(t.name) || 0) + fs.statSync(path.join(TILES, 't_' + k + '.json')).size); }
  const short = (t) => t.replace(/\s*\(.*\)$/, '').replace(/\/.*$/, '').replace(/ bei Berlin$/, ''); // "Werder (Havel)", "Ketzin/Havel", "Schöneiche bei Berlin"
  const top = [...wt].sort((x, y) => y[1] - x[1]).slice(0, 3).map((x) => short(x[0]));
  if (top.length) a.label = top.join(', ') + ' (' + a.name + ')';
}
const built = process.env.STAMP ? new Date(process.env.STAMP.replace(/(....)(..)(..)/, '$1-$2-$3T12:00:00Z')) : new Date(), stamp = built.toISOString().slice(0, 10).replace(/-/g, ''); // STAMP=yyyymmdd rebuilds an earlier release under its own names
const bi = G.builtin, builtin = have.filter((k) => { const [i, j] = k.split('_').map(Number); return i >= bi.i0 && i <= bi.i1 && j >= bi.j0 && j <= bi.j1; });
fs.rmSync(path.join(OUT, 'host'), { recursive: true, force: true }); fs.rmSync(path.join(OUT, 'app'), { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'host', 'packs'), { recursive: true }); fs.mkdirSync(path.join(OUT, 'app', 'tiles'), { recursive: true });
const packs = [];
for (const a of areas) {
  const keys = [...members.get(a.id)].sort(), id = a.id, name = a.label || a.name, file = 'packs/' + id + '-' + stamp + '.ndjson.gz';
  const text = keys.map((k) => k + '\t' + fs.readFileSync(path.join(TILES, 't_' + k + '.json'), 'utf8')).join('\n') + '\n';
  const gz = zlib.gzipSync(text, { level: 9 }); fs.writeFileSync(path.join(OUT, 'host', file), gz);
  packs.push({ id, name, group: a.group, file, bytes: gz.length, raw: Buffer.byteLength(text), sha256: crypto.createHash('sha256').update(gz).digest('hex'), tiles: keys });
  console.log(name.slice(0, 44).padEnd(46), String(keys.length).padStart(4), 'tiles', (Buffer.byteLength(text) / 1e6).toFixed(1).padStart(6), 'MB ->', (gz.length / 1e6).toFixed(1).padStart(5), 'MB');
}
const last = (k) => k.split('_').map(Number), ii = have.map((k) => last(k)[0]), jj = have.map((k) => last(k)[1]);
const region = { s: G.s0 + Math.min(...ii) * G.dlat, w: G.w0 + Math.min(...jj) * G.dlon, n: G.s0 + (Math.max(...ii) + 1) * G.dlat, e: G.w0 + (Math.max(...jj) + 1) * G.dlon };
const index = {
  format: 'moonspots-tiles/2', label: G.label, built: built.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), region,
  tile: { s0: G.s0, w0: G.w0, dlat: G.dlat, dlon: G.dlon, i0: G.i0 || 0, j0: G.j0 || 0, ni: G.ni, nj: G.nj }, have, builtin: { label: bi.label, have: builtin }, host: HOST, packs
};
fs.writeFileSync(path.join(OUT, 'app', 'tiles', 'index.json'), JSON.stringify(index));
for (const k of builtin) fs.copyFileSync(path.join(TILES, 't_' + k + '.json'), path.join(OUT, 'app', 'tiles', 't_' + k + '.json'));
fs.copyFileSync(path.join(OUT, 'overview.json'), path.join(OUT, 'app', 'tiles', 'overview.json'));
fs.writeFileSync(path.join(OUT, 'host', 'packs.json'), JSON.stringify({ format: 'moonspots-packs/1', built: index.built, packs: packs.map(({ tiles, ...p }) => p) }, null, 1));
fs.writeFileSync(path.join(OUT, 'host', 'README.md'), `# Moon spots map data

Map data packs for the Moon spots app (Berlin and Potsdam), built ${index.built}: one for each Berlin district, and one for Potsdam and
each county around Berlin (the part within about 10 km of the city). The app downloads a pack the first time you search there.

Each pack is gzip-compressed text, one map tile per line: \`<tile key>\\t<tile JSON>\`. A tile covers 0.009° × 0.0145° (about 1 km × 1 km) and holds
OpenStreetMap streets, parks, water and building outlines; building heights (in Berlin floor counts from the ALKIS register, in
Brandenburg measured heights from the 3D building model LoD2); and trees (in Berlin the street and park tree register, outside it
OpenStreetMap's single trees).

| Area | Tiles | Download |
| --- | ---: | ---: |
${packs.map((p) => `| [${p.name}](${p.file}) | ${p.tiles.length} | ${(p.bytes / 1e6).toFixed(1)} MB |`).join('\n')}

## Licences

- Streets, parks, water and building outlines: © OpenStreetMap contributors. This data is a derived database of OpenStreetMap
  and is made available under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- Building floor counts (ALKIS) and the tree register in Berlin: Geoportal Berlin, [Datenlizenz Deutschland – Zero – Version 2.0](https://www.govdata.de/dl-de/zero-2-0).
- Building outlines and heights in Brandenburg (3D-Gebäudemodelle LoD2): © GeoBasis-DE/LGB, [dl-de/by-2-0](https://www.govdata.de/dl-de/by-2-0) (data changed:
  reduced to each building's ground outline and measured height).

## Terrain

Heights for the hills and mountains on the horizon, in 5° squares: [terrain/](terrain/README.md), with their sources
(published by tools/publish-terrain.sh).
`);
console.log('built-in tiles', builtin.length, 'of', have.length, '· all packs', (packs.reduce((a, p) => a + p.bytes, 0) / 1e6).toFixed(1), 'MB · host', HOST);
