// ETRS89 / UTM zone 33N (EPSG:25833) <-> latitude, longitude (GRS80; ETRS89 and WGS84 agree to well under a metre here).
// Brandenburg's 3D building model (LoD2) comes in these coordinates, in 1 km squares named by their south-west corner.
const a = 6378137, f = 1 / 298.257222101, k0 = 0.9996, L0 = 15 * Math.PI / 180, FE = 500000;
const e2 = f * (2 - f), ep2 = e2 / (1 - e2), n = f / (2 - f), A = a / (1 + n) * (1 + n * n / 4 + n ** 4 / 64);
const al = [n / 2 - 2 * n * n / 3 + 5 * n ** 3 / 16, 13 * n * n / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240];
const be = [n / 2 - 2 * n * n / 3 + 37 * n ** 3 / 96, n * n / 48 + n ** 3 / 15, 17 * n ** 3 / 480];
const de = [2 * n - 2 * n * n / 3 - 2 * n ** 3, 7 * n * n / 3 - 8 * n ** 3 / 5, 56 * n ** 3 / 15];
function toUTM(lat, lon) { // Krüger series
  const p = lat * Math.PI / 180, l = lon * Math.PI / 180 - L0, t = Math.sinh(Math.atanh(Math.sin(p)) - 2 * Math.sqrt(n) / (1 + n) * Math.atanh(2 * Math.sqrt(n) / (1 + n) * Math.sin(p)));
  const xi = Math.atan(t / Math.cos(l)), eta = Math.atanh(Math.sin(l) / Math.sqrt(1 + t * t));
  let E = eta, N = xi; for (let j = 1; j <= 3; j++) { E += al[j - 1] * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta); N += al[j - 1] * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta); }
  return [FE + k0 * A * E, k0 * A * N];
}
function fromUTM(E, N) {
  const xi = N / (k0 * A), eta = (E - FE) / (k0 * A);
  let x = xi, y = eta; for (let j = 1; j <= 3; j++) { x -= be[j - 1] * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta); y -= be[j - 1] * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta); }
  const chi = Math.asin(Math.sin(x) / Math.cosh(y)); let p = chi; for (let j = 1; j <= 3; j++) p += de[j - 1] * Math.sin(2 * j * chi);
  return [p * 180 / Math.PI, (L0 + Math.atan(Math.sinh(y) / Math.cos(x))) * 180 / Math.PI];
}
module.exports = { toUTM, fromUTM };
