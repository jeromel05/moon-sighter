// The fainter stars for a dark sky (phase 1 of docs/global-plan.md): every star of the Yale Bright Star Catalogue (BSC5,
// http://tdc-www.harvard.edu/catalogs/bsc5.html) down to magnitude 5.0 that is not already one of the app's named stars,
// moved by its proper motion to mid-2026 and precessed to the equinox of date (IAU 1976), as the named ones are.
//   node tools/faint-stars.js       (downloads bsc5.dat.gz into tools/world/raw once)
// writes the FAINT_STARS line in src/app/12-star-data.js. It first checks itself against the named stars (positions from PyEphem,
// tools/stars.py): every one within 0.02°. (They differ by 25–40″ throughout, which looks like aberration and nutation,
// in PyEphem's places and not here; a pixel of the 3D sky is about 0.2°.)
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const RAW = path.join(__dirname, 'world', 'raw'), F = path.join(RAW, 'bsc5.dat'), APP = path.join(__dirname, '..', 'src', 'app', '12-star-data.js');
fs.mkdirSync(RAW, { recursive: true });
if (!fs.existsSync(F)) { execFileSync('curl', ['-sSfL', '-o', F + '.gz', 'http://tdc-www.harvard.edu/catalogs/bsc5.dat.gz']); execFileSync('gunzip', ['-f', F + '.gz']); }
const MAG = 5.0, YEAR = 2026.5, R = Math.PI / 180, AS = R / 3600;
// J2000 position (degrees) and proper motion (arcsec a year) to the mean place of date
function place(ra0, de0, pmra, pmde) {
  const dy = YEAR - 2000, T = dy / 100; let ra = ra0 * R + pmra * dy * AS / Math.cos(de0 * R), de = de0 * R + pmde * dy * AS;
  const zeta = (2306.2181 * T + 0.30188 * T * T + 0.017998 * T ** 3) * AS, z = (2306.2181 * T + 1.09468 * T * T + 0.018203 * T ** 3) * AS, th = (2004.3109 * T - 0.42665 * T * T - 0.041833 * T ** 3) * AS;
  const A = Math.cos(de) * Math.sin(ra + zeta), B = Math.cos(th) * Math.cos(de) * Math.cos(ra + zeta) - Math.sin(th) * Math.sin(de), C = Math.sin(th) * Math.cos(de) * Math.cos(ra + zeta) + Math.cos(th) * Math.sin(de);
  return [((Math.atan2(A, B) + z) / R + 360) % 360, Math.asin(C) / R];
}
const stars = [];
for (const l of fs.readFileSync(F, 'latin1').split('\n')) {
  if (l.length < 160 || !l.slice(75, 77).trim()) continue; // a few entries (novae, galaxies) have no position
  const ra = (+l.slice(75, 77) + +l.slice(77, 79) / 60 + +l.slice(79, 83) / 3600) * 15, de = (l[83] === '-' ? -1 : 1) * (+l.slice(84, 86) + +l.slice(86, 88) / 60 + +l.slice(88, 90) / 3600);
  const m = parseFloat(l.slice(102, 107)); if (!(m <= MAG)) continue;
  stars.push({ m, p: place(ra, de, parseFloat(l.slice(148, 154)) || 0, parseFloat(l.slice(154, 160)) || 0) });
}
// the named stars already in the app
const src = fs.readFileSync(APP, 'utf8'), named = JSON.parse(src.match(/^const STAR_DATA = (\{"stars".*\});$/m)[1]).stars;
const sep = (a, b) => Math.acos(Math.min(1, Math.sin(a[1] * R) * Math.sin(b[1] * R) + Math.cos(a[1] * R) * Math.cos(b[1] * R) * Math.cos((a[0] - b[0]) * R))) / R;
let worst = 0;
for (const [n, ra, de] of named) {
  // by position: a double star (Acrux) is two entries in BSC5 and one, of their joint brightness, in the app
  const near = stars.filter((s) => sep(s.p, [ra, de]) < 0.05); if (!near.length) throw new Error(n + ' not found in BSC5');
  near.forEach((s) => { s.named = true; }); worst = Math.max(worst, Math.min(...near.map((s) => sep(s.p, [ra, de]))));
}
if (worst > 0.02) throw new Error('positions differ from PyEphem by up to ' + worst.toFixed(4) + '°');
const faint = stars.filter((s) => !s.named).sort((a, b) => a.m - b.m).map((s) => [+s.p[0].toFixed(2), +s.p[1].toFixed(2), +s.m.toFixed(1)]);
const line = 'const FAINT_STARS = ' + JSON.stringify(faint) + '; // [RA°, Dec°, magnitude] of the unnamed stars to magnitude ' + MAG.toFixed(1) + ' (tools/faint-stars.js)';
if (!/^const FAINT_STARS = .*$/m.test(src)) throw new Error('no "const FAINT_STARS" line in 12-star-data.js');
fs.writeFileSync(APP, src.replace(/^const FAINT_STARS = .*$/m, line));
console.log(faint.length + ' faint stars written; the ' + named.length + ' named ones match PyEphem within ' + (worst * 3600).toFixed(1) + '"');
