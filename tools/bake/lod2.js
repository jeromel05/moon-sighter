// Downloads Brandenburg's 3D building model (LoD2, © GeoBasis-DE/LGB, dl-de/by-2-0) for the area in raw/region.json and
// keeps what the skyline needs: each building (or building part) as its ground outline and measured height.
//   node lod2.js        (after region.js; re-run after a failure: squares already done are skipped)
// Writes raw/lod2_<E>_<N>.json for every 1 km square (UTM 33, south-west corner in km): [{ id, h, r: [[[lat, lon], ...], ...] }]
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process'), { toUTM, fromUTM } = require('./utm.js');
const RAW = path.join(__dirname, 'raw'), G = JSON.parse(fs.readFileSync(path.join(__dirname, 'grid.json'))), B = G.block;
const BASE = 'https://data.geobasis-bb.de/geobasis/daten/3d_gebaeude/lod2_gml/';
const region = JSON.parse(fs.readFileSync(path.join(RAW, 'region.json')));
// the 1 km squares under every block
const want = new Set();
for (const k of region.blocks) {
  const [bi, bj] = k.split('_').map(Number), s = G.s0 + bi * B * G.dlat, w = G.w0 + bj * B * G.dlon, n = s + B * G.dlat, e = w + B * G.dlon;
  const c = [[s, w], [s, e], [n, w], [n, e]].map(([a, b]) => toUTM(a, b)), E = c.map((p) => p[0] / 1000), N = c.map((p) => p[1] / 1000);
  for (let x = Math.floor(Math.min(...E)); x <= Math.floor(Math.max(...E)); x++) for (let y = Math.floor(Math.min(...N)); y <= Math.floor(Math.max(...N)); y++) want.add(x + '_' + y);
}
const r6 = (v) => Math.round(v * 1e6) / 1e6;
function parse(gml) {
  const out = [], ll = (pl) => { const v = pl.trim().split(/\s+/).map(Number), ring = []; for (let i = 0; i + 2 < v.length; i += 3) { const [la, lo] = fromUTM(v[i], v[i + 1]); ring.push([r6(la), r6(lo)]); } return ring; };
  const one = (id, txt) => {
    const mh = /<bldg:measuredHeight[^>]*>([\d.]+)</.exec(txt); if (!mh) return; const h = Math.round(+mh[1] * 10) / 10; if (!(h > 0)) return;
    let k = 0;
    for (const gs of txt.match(/<bldg:GroundSurface[\s\S]*?<\/bldg:GroundSurface>/g) || []) for (const poly of gs.match(/<gml:Polygon[\s\S]*?<\/gml:Polygon>/g) || []) {
      const ext = /<gml:exterior>[\s\S]*?<gml:posList[^>]*>([^<]+)</.exec(poly); if (!ext) continue;
      const ints = [...poly.matchAll(/<gml:interior>[\s\S]*?<gml:posList[^>]*>([^<]+)</g)].map((m) => ll(m[1]));
      out.push({ id: id + (k++ ? '#' + k : ''), h, r: [ll(ext[1])].concat(ints) });
    }
  };
  for (const b of gml.match(/<bldg:Building gml:id="[^"]+"[\s\S]*?<\/bldg:Building>/g) || []) {
    const id = /gml:id="([^"]+)"/.exec(b)[1];
    const parts = b.match(/<bldg:BuildingPart[\s\S]*?<\/bldg:BuildingPart>/g) || [];
    parts.forEach((p, q) => one(id + '.' + q, p));
    one(id, b.replace(/<bldg:consistsOfBuildingPart>[\s\S]*?<\/bldg:consistsOfBuildingPart>/g, ''));
  }
  return out;
}
(async () => {
  const list = await (await fetch(BASE, { headers: { 'User-Agent': 'moon-spots-bake/1.0' } })).text(), have = new Set([...list.matchAll(/href="lod2_(\d+)-(\d+)\.zip"/g)].map((m) => (+m[1] - 33000) + '_' + m[2]));
  const todo = [...want].filter((k) => have.has(k) && !fs.existsSync(path.join(RAW, 'lod2_' + k + '.json')));
  console.log(want.size, 'squares under the region,', [...want].filter((k) => have.has(k)).length, 'with buildings,', todo.length, 'to fetch');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lod2-')); let done = 0, nB = 0, failed = [];
  const work = async (k) => {
    const [E, N] = k.split('_'), name = 'lod2_33' + E + '-' + N, zip = path.join(tmp, name + '.zip'), dir = path.join(tmp, name);
    for (let t = 0; t < 4; t++) {
      try {
        const r = await fetch(BASE + name + '.zip', { headers: { 'User-Agent': 'moon-spots-bake/1.0' } }); if (!r.ok) throw new Error('HTTP ' + r.status);
        fs.writeFileSync(zip, Buffer.from(await r.arrayBuffer())); execFileSync('unzip', ['-o', '-q', zip, '-d', dir]);
        const g = fs.readdirSync(dir).find((f) => /_geb\.gml$/.test(f)), recs = parse(fs.readFileSync(path.join(dir, g), 'utf8'));
        fs.writeFileSync(path.join(RAW, 'lod2_' + k + '.json'), JSON.stringify(recs)); nB += recs.length; fs.rmSync(dir, { recursive: true, force: true }); fs.rmSync(zip, { force: true });
        if (++done % 50 === 0) process.stdout.write('\r' + done + ' / ' + todo.length + '  outlines ' + nB + '   ');
        return;
      } catch (e) { if (t === 3) { failed.push(k + ' ' + e.message); return; } await new Promise((ok) => setTimeout(ok, 3000 * (t + 1))); }
    }
  };
  const q = todo.slice(); await Promise.all([0, 1, 2, 3].map(async () => { while (q.length) await work(q.shift()); }));
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('\ndone', done, 'outlines', nB, failed.length ? 'FAILED ' + failed.length + ': ' + failed.slice(0, 5).join(', ') + ' (run again)' : '');
  if (failed.length) process.exit(1);
})();
