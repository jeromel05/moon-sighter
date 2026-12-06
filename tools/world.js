// Builds the app's world data from free sources (phase 1 of docs/global-plan.md):
//   node tools/world.js
// writes
//   src/engine/tz.js                    the time zone of any place, offline: tz-lookup (CC0) wrapped for the app
//   android-app/www/tiles/world.json    the world map (Natural Earth 1:50m land, lakes and borders, public domain) and the
//                                       towns of 15,000 people or more (GeoNames, CC BY 4.0) for names, search and sky glow
// The downloads are kept in tools/world/raw (not in git) and fetched only when missing.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), RAW = path.join(__dirname, 'world', 'raw');
const TZ_VER = '11.8.0', NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/', GN = 'https://download.geonames.org/export/dump/';
const FILES = {
  'ne_50m_land.geojson': NE + 'ne_50m_land.geojson', 'ne_50m_lakes.geojson': NE + 'ne_50m_lakes.geojson',
  'ne_50m_admin_0_boundary_lines_land.geojson': NE + 'ne_50m_admin_0_boundary_lines_land.geojson',
  'cities15000.zip': GN + 'cities15000.zip', 'admin1CodesASCII.txt': GN + 'admin1CodesASCII.txt', 'alternateNamesV2.zip': GN + 'alternateNamesV2.zip'
};
fs.mkdirSync(RAW, { recursive: true });
const raw = (f) => path.join(RAW, f);
for (const [f, url] of Object.entries(FILES)) if (!fs.existsSync(raw(f))) { console.log('downloading', url); execFileSync('curl', ['-sSfL', '-o', raw(f), url]); }
if (!fs.existsSync(raw('cities15000.txt'))) execFileSync('unzip', ['-oq', raw('cities15000.zip'), 'cities15000.txt', '-d', RAW]);
if (!fs.existsSync(raw('altnames-en-de.txt'))) { // only the English and German names (the whole file is over 600 MB)
  if (!fs.existsSync(raw('alternateNamesV2.txt'))) execFileSync('unzip', ['-oq', raw('alternateNamesV2.zip'), 'alternateNamesV2.txt', '-d', RAW]);
  execFileSync('sh', ['-c', 'awk -F "\\t" \'$3 == "en" || $3 == "de"\' "$0" > "$1"', raw('alternateNamesV2.txt'), raw('altnames-en-de.txt')]);
}
const tgz = 'photostructure-tz-lookup-' + TZ_VER + '.tgz';
if (!fs.existsSync(raw(tgz))) execFileSync('npm', ['pack', '@photostructure/tz-lookup@' + TZ_VER], { cwd: RAW });

// ---------- the time zone lookup ----------
const lookup = execFileSync('tar', ['-xzOf', raw(tgz), 'package/tz.js'], { encoding: 'utf8' }).replace(/"undefined"!=typeof module&&\(module\.exports=tzlookup\);?\s*$/, '').trim();
if (!/^function tzlookup\(/.test(lookup) || /module\.exports/.test(lookup)) throw new Error('tz-lookup ' + TZ_VER + ' does not look as expected');
fs.writeFileSync(path.join(ROOT, 'src', 'engine', 'tz.js'), `// The time zone of any place on earth, offline. The lookup is tz-lookup ${TZ_VER} by PhotoStructure (CC0,
// https://github.com/photostructure/tz-lookup), a compact tree built from timezone-boundary-builder's zone borders; it is
// copied in unchanged by tools/world.js. It gives a different UTC offset than GeoNames does at about 0.7% of the world's
// towns, nearly all within a few km of a border.
// A zone newer than the browser's own list (an old phone) falls back to its older name with the same clock, or else to
// the whole hours from the longitude (Etc/GMT-1 is UTC+1: the sign is reversed in those names).
const Tz = (function () {
  'use strict';
  ${lookup}
  const ALIAS = { 'Europe/Kyiv': 'Europe/Kiev', 'America/Nuuk': 'America/Godthab', 'Pacific/Kanton': 'Pacific/Enderbury', 'Pacific/Chuuk': 'Pacific/Truk', 'Pacific/Pohnpei': 'Pacific/Ponape', 'Asia/Yangon': 'Asia/Rangoon', 'America/Ciudad_Juarez': 'America/Denver', 'Asia/Kolkata': 'Asia/Calcutta', 'Asia/Kathmandu': 'Asia/Katmandu', 'Asia/Ho_Chi_Minh': 'Asia/Saigon', 'Atlantic/Faroe': 'Atlantic/Faeroe' };
  const known = (z) => { if (!z) return false; try { new Intl.DateTimeFormat('en-GB', { timeZone: z }); return true; } catch (e) { return false; } };
  const wrap = (lon) => ((lon % 360) + 540) % 360 - 180;
  // a zone this browser knows: the one given, its older name, or the hours from the longitude
  function usable(z, lon) {
    if (known(z)) return z; if (known(ALIAS[z])) return ALIAS[z];
    const h = Math.max(-12, Math.min(12, Math.round(wrap(lon) / 15))); return h ? 'Etc/GMT' + (h > 0 ? '-' : '+') + Math.abs(h) : 'Etc/GMT';
  }
  function zoneAt(lat, lon) {
    let z = ''; try { z = tzlookup(Math.max(-90, Math.min(90, lat)), wrap(lon)); } catch (e) { /* not a place */ }
    return usable(z, lon);
  }
  return { zoneAt, usable, known };
})();
`);

// ---------- the world map ----------
const Q = 100; // coordinates in hundredths of a degree (about 1 km): the 1:50m data is not finer than that
const ring = (pts) => { // delta-encoded [lat, lon, dlat, dlon, …], repeated points left out
  const out = []; let pa = null, po = null;
  for (const [lo, la] of pts) { const a = Math.round(la * Q), o = Math.round(lo * Q); if (a === pa && o === po) continue; if (pa === null) out.push(a, o); else out.push(a - pa, o - po); pa = a; po = o; }
  return out;
};
const polys = (f) => { const g = JSON.parse(fs.readFileSync(raw(f))); const out = []; for (const x of g.features) { const gm = x.geometry; if (!gm) continue; const ps = gm.type === 'Polygon' ? [gm.coordinates] : gm.type === 'MultiPolygon' ? gm.coordinates : []; for (const p of ps) { const rs = p.map(ring).filter((r) => r.length >= 6); if (rs.length) out.push(rs); } } return out; };
const lines = (f) => { const g = JSON.parse(fs.readFileSync(raw(f))); const out = []; for (const x of g.features) { const gm = x.geometry; if (!gm) continue; for (const l of gm.type === 'LineString' ? [gm.coordinates] : gm.type === 'MultiLineString' ? gm.coordinates : []) { const r = ring(l); if (r.length >= 4) out.push(r); } } return out; };
const land = polys('ne_50m_land.geojson'), lakes = polys('ne_50m_lakes.geojson'), borders = lines('ne_50m_admin_0_boundary_lines_land.geojson');

// ---------- the towns ----------
const admin = new Map(); for (const l of fs.readFileSync(raw('admin1CodesASCII.txt'), 'utf8').split('\n')) { const c = l.split('\t'); if (c.length > 2) admin.set(c[0], c[1]); }
const towns = [];
for (const l of fs.readFileSync(raw('cities15000.txt'), 'utf8').split('\n')) {
  const c = l.split('\t'); if (c.length < 18) continue;
  if (/^PPL(X|H|Q|W|CH)$/.test(c[7])) continue; // parts of a town, and historic or abandoned places
  towns.push({ id: c[0], name: c[1], lat: +c[4], lon: +c[5], cc: c[8], adm: admin.get(c[8] + '.' + c[10]) || '', pop: +c[14], tz: c[17] });
}
towns.sort((a, b) => b.pop - a.pop || a.name.localeCompare(b.name));
// English and German names where they differ (Cologne and Köln, Munich and München): the preferred one, else the first
const byId = new Map(towns.map((t) => [t.id, t])), alt = { en: new Map(), de: new Map() };
{
  const txt = fs.readFileSync(raw('altnames-en-de.txt'), 'utf8'); let i = 0;
  while (i < txt.length) {
    let j = txt.indexOf('\n', i); if (j < 0) j = txt.length; const l = txt.slice(i, j); i = j + 1;
    const t1 = l.indexOf('\t'), t2 = l.indexOf('\t', t1 + 1), t3 = l.indexOf('\t', t2 + 1), lang = l.slice(t2 + 1, t3);
    if (lang !== 'en' && lang !== 'de') continue;
    const t = byId.get(l.slice(t1 + 1, t2)); if (!t) continue;
    const c = l.split('\t'); if (c[6] === '1' || c[7] === '1' || c[8] || c[9]) continue; // colloquial, historic, or only for a time
    const m = alt[lang], cur = m.get(t.id); if (!cur || (c[4] === '1' && !cur.pref)) m.set(t.id, { n: c[3], pref: c[4] === '1' });
  }
}
const idx = (arr) => { const m = new Map(); return (v) => { if (!m.has(v)) { m.set(v, arr.length); arr.push(v); } return m.get(v); }; };
const countries = [], admins = [], zones = [], ci = idx(countries), ai = idx(admins), zi = idx(zones);
const T = { name: [], la: [], lo: [], pop: [], cc: [], adm: [], tz: [], en: {}, de: {} };
const sig3 = (p) => { const k = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, p))) - 2)); return Math.round(p / k) * k; };
towns.forEach((t, k) => {
  T.name.push(t.name); T.la.push(Math.round(t.lat * 1000)); T.lo.push(Math.round(t.lon * 1000)); T.pop.push(sig3(t.pop));
  T.cc.push(ci(t.cc)); T.adm.push(ai(t.adm)); T.tz.push(zi(t.tz));
  for (const lang of ['en', 'de']) { const a = alt[lang].get(t.id); if (a && a.n !== t.name) T[lang][k] = a.n; }
});
const world = { format: 'moonspots-world/1', q: Q, sources: 'Natural Earth 1:50m (public domain); GeoNames towns of 15,000 or more (CC BY 4.0)', land, lakes, borders, towns: Object.assign(T, { countries, admins, zones }) };
const out = path.join(ROOT, 'android-app', 'www', 'tiles', 'world.json'), json = JSON.stringify(world);
fs.writeFileSync(out, json);
const pts = (a) => a.flat(2).length / 2;
console.log(`world.json: ${(json.length / 1e6).toFixed(2)} MB (${(require('zlib').gzipSync(json).length / 1e6).toFixed(2)} MB gzipped); land ${pts(land)} points, lakes ${pts(lakes)}, borders ${pts(borders)}; ${towns.length} towns, ${Object.keys(T.en).length} English and ${Object.keys(T.de).length} German names`);
