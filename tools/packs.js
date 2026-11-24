// Splits the baked tiles into one download pack per Berlin district and writes what the app and the host need:
//   node packs.js <outDir>        (after bake.js and overview.js; HOST=<url> sets where the app downloads packs from)
//   <outDir>/app/tiles/   index.json, overview.json and the built-in tiles: copy into android-app/www/tiles
//   <outDir>/host/        packs/<district>-<date>.ndjson.gz and a README: publish as the static data site
// A pack is gzip-compressed lines of "<tile key>\t<tile JSON>". Tiles on a district border go into both packs.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const OUT = process.argv[2], TILES = path.join(OUT, 'tiles');
const G = JSON.parse(fs.readFileSync(path.join(__dirname, 'bake/grid.json')));
const HOST = process.env.HOST || 'https://jeromel05.github.io/moon-spots-data/';
const BEZIRKE = ['Charlottenburg-Wilmersdorf', 'Friedrichshain-Kreuzberg', 'Lichtenberg', 'Marzahn-Hellersdorf', 'Mitte', 'Neukölln', 'Pankow', 'Reinickendorf', 'Spandau', 'Steglitz-Zehlendorf', 'Tempelhof-Schöneberg', 'Treptow-Köpenick'];
const slug = (s) => s.toLowerCase().replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ä/g, 'ae').replace(/[^a-z]+/g, '-');
const districts = JSON.parse(fs.readFileSync(path.join(__dirname, 'bake/raw/districts.json'))).filter((d) => BEZIRKE.includes(d.name));
if (districts.length !== 12) { console.error('expected 12 districts, got', districts.map((d) => d.name)); process.exit(1); }
const inRing = (la, lo, r) => { let ins = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ai, bi] = r[i], [aj, bj] = r[j]; if ((ai > la) !== (aj > la) && lo < (bj - bi) * (la - ai) / (aj - ai) + bi) ins = !ins; } return ins; };
const inDist = (d, la, lo) => d.rings.some((r) => inRing(la, lo, r));
const have = fs.readdirSync(TILES).filter((f) => /^t_\d+_\d+\.json$/.test(f)).map((f) => f.slice(2, -5)).sort();
const box = (k) => { const [i, j] = k.split('_').map(Number); return [G.s0 + i * G.dlat, G.w0 + j * G.dlon, G.s0 + (i + 1) * G.dlat, G.w0 + (j + 1) * G.dlon]; };
// a tile joins every district that one of its 7x7 sample points, or one of the district's outline points, falls in
const members = new Map(districts.map((d) => [d.name, new Set()]));
for (const k of have) {
  const [s, w, n, e] = box(k); let any = false;
  for (const d of districts) {
    let hit = false;
    for (let a = 0; a <= 6 && !hit; a++) for (let b = 0; b <= 6 && !hit; b++) hit = inDist(d, s + (n - s) * a / 6, w + (e - w) * b / 6);
    for (const r of d.rings) for (let q = 0; q < r.length && !hit; q += 3) hit = r[q][0] >= s && r[q][0] < n && r[q][1] >= w && r[q][1] < e;
    if (hit) { members.get(d.name).add(k); any = true; }
  }
  if (!any) { // just outside the city line: give it to the nearest district
    let best = null, bd = 1e9; const cl = (s + n) / 2, co = (w + e) / 2;
    for (const d of districts) for (const r of d.rings) for (const p of r) { const dd = (p[0] - cl) ** 2 + ((p[1] - co) * 0.61) ** 2; if (dd < bd) { bd = dd; best = d.name; } }
    members.get(best).add(k);
  }
}
const built = new Date(), stamp = built.toISOString().slice(0, 10).replace(/-/g, '');
const bi = G.builtin, builtin = have.filter((k) => { const [i, j] = k.split('_').map(Number); return i >= bi.i0 && i <= bi.i1 && j >= bi.j0 && j <= bi.j1; });
fs.rmSync(path.join(OUT, 'host'), { recursive: true, force: true }); fs.rmSync(path.join(OUT, 'app'), { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'host', 'packs'), { recursive: true }); fs.mkdirSync(path.join(OUT, 'app', 'tiles'), { recursive: true });
const packs = [];
for (const name of BEZIRKE) {
  const keys = [...members.get(name)].sort(), id = slug(name), file = 'packs/' + id + '-' + stamp + '.ndjson.gz';
  const text = keys.map((k) => k + '\t' + fs.readFileSync(path.join(TILES, 't_' + k + '.json'), 'utf8')).join('\n') + '\n';
  const gz = zlib.gzipSync(text, { level: 9 }); fs.writeFileSync(path.join(OUT, 'host', file), gz);
  packs.push({ id, name, file, bytes: gz.length, raw: Buffer.byteLength(text), sha256: crypto.createHash('sha256').update(gz).digest('hex'), tiles: keys });
  console.log(name.padEnd(28), String(keys.length).padStart(4), 'tiles', (Buffer.byteLength(text) / 1e6).toFixed(1).padStart(6), 'MB ->', (gz.length / 1e6).toFixed(1).padStart(5), 'MB');
}
const last = (k) => k.split('_').map(Number), ii = have.map((k) => last(k)[0]), jj = have.map((k) => last(k)[1]);
const region = { s: G.s0 + Math.min(...ii) * G.dlat, w: G.w0 + Math.min(...jj) * G.dlon, n: G.s0 + (Math.max(...ii) + 1) * G.dlat, e: G.w0 + (Math.max(...jj) + 1) * G.dlon };
const index = {
  format: 'moonspots-tiles/2', label: 'Berlin', built: built.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), region,
  tile: { s0: G.s0, w0: G.w0, dlat: G.dlat, dlon: G.dlon, ni: G.ni, nj: G.nj }, have, builtin: { label: bi.label, have: builtin }, host: HOST, packs
};
fs.writeFileSync(path.join(OUT, 'app', 'tiles', 'index.json'), JSON.stringify(index));
for (const k of builtin) fs.copyFileSync(path.join(TILES, 't_' + k + '.json'), path.join(OUT, 'app', 'tiles', 't_' + k + '.json'));
fs.copyFileSync(path.join(OUT, 'overview.json'), path.join(OUT, 'app', 'tiles', 'overview.json'));
fs.writeFileSync(path.join(OUT, 'host', 'packs.json'), JSON.stringify({ format: 'moonspots-packs/1', built: index.built, packs: packs.map(({ tiles, ...p }) => p) }, null, 1));
fs.writeFileSync(path.join(OUT, 'host', 'README.md'), `# Moon spots map data

District packs for the Moon spots Berlin app, built ${index.built}. The app downloads a pack the first time you search in that district.

Each pack is gzip-compressed text, one map tile per line: \`<tile key>\\t<tile JSON>\`. A tile covers 0.009° × 0.0145° (about 1 km × 1 km) and holds
OpenStreetMap streets, parks, water and building outlines, building floor counts from Berlin's ALKIS register, and street and park trees.

| District | Tiles | Download |
| --- | ---: | ---: |
${packs.map((p) => `| [${p.name}](${p.file}) | ${p.tiles.length} | ${(p.bytes / 1e6).toFixed(1)} MB |`).join('\n')}

## Licences

- Streets, parks, water and building outlines: © OpenStreetMap contributors. This data is a derived database of OpenStreetMap
  and is made available under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- Building floor counts (ALKIS) and the tree register: Geoportal Berlin, [Datenlizenz Deutschland – Zero – Version 2.0](https://www.govdata.de/dl-de/zero-2-0).
`);
console.log('built-in tiles', builtin.length, 'of', have.length, '· all packs', (packs.reduce((a, p) => a + p.bytes, 0) / 1e6).toFixed(1), 'MB · host', HOST);
