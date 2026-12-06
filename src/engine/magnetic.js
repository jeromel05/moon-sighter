// Magnetic declination from the World Magnetic Model 2025 (NOAA and the British Geological Survey, public domain), valid
// from 2025 to 2030. A phone's compass points to magnetic north; adding the declination turns its heading into one from
// true north. In Berlin that is about +5° (east), in Sydney +13°, in New York −13°, and much more near the poles.
// The coefficients are WMM2025.COF as published; the synthesis follows the WMM technical report: Schmidt semi-normalised
// associated Legendre functions, the field in geocentric coordinates, then turned to the geodetic (map) latitude.
const Magnetic = (function () {
  'use strict';
  const RAD = Math.PI / 180, EPOCH = 2025.0, N = 12, A = 6371.2; // reference radius (km)
  // n, m, g, h (nT), and their yearly change
  const C = [
    1,0,-29351.8,0.0,12.0,0.0, 1,1,-1410.8,4545.4,9.7,-21.5, 2,0,-2556.6,0.0,-11.6,0.0, 2,1,2951.1,-3133.6,-5.2,-27.7,
    2,2,1649.3,-815.1,-8.0,-12.1, 3,0,1361.0,0.0,-1.3,0.0, 3,1,-2404.1,-56.6,-4.2,4.0, 3,2,1243.8,237.5,0.4,-0.3,
    3,3,453.6,-549.5,-15.6,-4.1, 4,0,895.0,0.0,-1.6,0.0, 4,1,799.5,278.6,-2.4,-1.1, 4,2,55.7,-133.9,-6.0,4.1,
    4,3,-281.1,212.0,5.6,1.6, 4,4,12.1,-375.6,-7.0,-4.4, 5,0,-233.2,0.0,0.6,0.0, 5,1,368.9,45.4,1.4,-0.5,
    5,2,187.2,220.2,0.0,2.2, 5,3,-138.7,-122.9,0.6,0.4, 5,4,-142.0,43.0,2.2,1.7, 5,5,20.9,106.1,0.9,1.9,
    6,0,64.4,0.0,-0.2,0.0, 6,1,63.8,-18.4,-0.4,0.3, 6,2,76.9,16.8,0.9,-1.6, 6,3,-115.7,48.8,1.2,-0.4,
    6,4,-40.9,-59.8,-0.9,0.9, 6,5,14.9,10.9,0.3,0.7, 6,6,-60.7,72.7,0.9,0.9, 7,0,79.5,0.0,-0.0,0.0,
    7,1,-77.0,-48.9,-0.1,0.6, 7,2,-8.8,-14.4,-0.1,0.5, 7,3,59.3,-1.0,0.5,-0.8, 7,4,15.8,23.4,-0.1,0.0,
    7,5,2.5,-7.4,-0.8,-1.0, 7,6,-11.1,-25.1,-0.8,0.6, 7,7,14.2,-2.3,0.8,-0.2, 8,0,23.2,0.0,-0.1,0.0,
    8,1,10.8,7.1,0.2,-0.2, 8,2,-17.5,-12.6,0.0,0.5, 8,3,2.0,11.4,0.5,-0.4, 8,4,-21.7,-9.7,-0.1,0.4,
    8,5,16.9,12.7,0.3,-0.5, 8,6,15.0,0.7,0.2,-0.6, 8,7,-16.8,-5.2,-0.0,0.3, 8,8,0.9,3.9,0.2,0.2,
    9,0,4.6,0.0,-0.0,0.0, 9,1,7.8,-24.8,-0.1,-0.3, 9,2,3.0,12.2,0.1,0.3, 9,3,-0.2,8.3,0.3,-0.3,
    9,4,-2.5,-3.3,-0.3,0.3, 9,5,-13.1,-5.2,0.0,0.2, 9,6,2.4,7.2,0.3,-0.1, 9,7,8.6,-0.6,-0.1,-0.2,
    9,8,-8.7,0.8,0.1,0.4, 9,9,-12.9,10.0,-0.1,0.1, 10,0,-1.3,0.0,0.1,0.0, 10,1,-6.4,3.3,0.0,0.0,
    10,2,0.2,0.0,0.1,-0.0, 10,3,2.0,2.4,0.1,-0.2, 10,4,-1.0,5.3,-0.0,0.1, 10,5,-0.6,-9.1,-0.3,-0.1,
    10,6,-0.9,0.4,0.0,0.1, 10,7,1.5,-4.2,-0.1,0.0, 10,8,0.9,-3.8,-0.1,-0.1, 10,9,-2.7,0.9,-0.0,0.2,
    10,10,-3.9,-9.1,-0.0,-0.0, 11,0,2.9,0.0,0.0,0.0, 11,1,-1.5,0.0,-0.0,-0.0, 11,2,-2.5,2.9,0.0,0.1,
    11,3,2.4,-0.6,0.0,-0.0, 11,4,-0.6,0.2,0.0,0.1, 11,5,-0.1,0.5,-0.1,-0.0, 11,6,-0.6,-0.3,0.0,-0.0,
    11,7,-0.1,-1.2,-0.0,0.1, 11,8,1.1,-1.7,-0.1,-0.0, 11,9,-1.0,-2.9,-0.1,0.0, 11,10,-0.2,-1.8,-0.1,0.0,
    11,11,2.6,-2.3,-0.1,0.0, 12,0,-2.0,0.0,0.0,0.0, 12,1,-0.2,-1.3,0.0,-0.0, 12,2,0.3,0.7,-0.0,0.0,
    12,3,1.2,1.0,-0.0,-0.1, 12,4,-1.3,-1.4,-0.0,0.1, 12,5,0.6,-0.0,-0.0,-0.0, 12,6,0.6,0.6,0.1,-0.0,
    12,7,0.5,-0.1,-0.0,-0.0, 12,8,-0.1,0.8,0.0,0.0, 12,9,-0.4,0.1,0.0,-0.0, 12,10,-0.2,-1.0,-0.1,-0.0,
    12,11,-1.3,0.1,-0.0,0.0, 12,12,-0.7,0.2,-0.1,-0.1
  ];
  const G = [], H = [], DG = [], DH = [], S = [], K = [];
  for (let n = 0; n <= N; n++) { G.push(new Float64Array(N + 1)); H.push(new Float64Array(N + 1)); DG.push(new Float64Array(N + 1)); DH.push(new Float64Array(N + 1)); S.push(new Float64Array(N + 1)); K.push(new Float64Array(N + 1)); }
  for (let i = 0; i < C.length; i += 6) { const n = C[i], m = C[i + 1]; G[n][m] = C[i + 2]; H[n][m] = C[i + 3]; DG[n][m] = C[i + 4]; DH[n][m] = C[i + 5]; }
  // Schmidt factors (turning Gauss-normalised functions into Schmidt semi-normalised ones) and the recursion's constants
  S[0][0] = 1;
  for (let n = 1; n <= N; n++) {
    S[n][0] = S[n - 1][0] * (2 * n - 1) / n;
    for (let m = 1; m <= n; m++) S[n][m] = S[n][m - 1] * Math.sqrt((n - m + 1) * (m === 1 ? 2 : 1) / (n + m));
    for (let m = 0; m <= n; m++) K[n][m] = n > 1 ? ((n - 1) * (n - 1) - m * m) / ((2 * n - 1) * (2 * n - 3)) : 0;
  }
  const P = K.map((r) => new Float64Array(r.length)), DP = K.map((r) => new Float64Array(r.length));
  // the field (nT: X north, Y east, Z down) at geodetic latitude and longitude (degrees), height (km) and decimal year
  function field(lat, lon, hKm, year) {
    const a = 6378.137, f = 1 / 298.257223563, e2 = f * (2 - f), sl = Math.sin(lat * RAD), cl = Math.cos(lat * RAD);
    const Rc = a / Math.sqrt(1 - e2 * sl * sl), p = (Rc + hKm) * cl, z = (Rc * (1 - e2) + hKm) * sl, r = Math.hypot(p, z), latc = Math.asin(z / r);
    const ct = Math.sin(latc), st = Math.cos(latc), dt = year - EPOCH; // cos and sin of the colatitude
    P[0][0] = 1; DP[0][0] = 0;
    for (let n = 1; n <= N; n++) for (let m = 0; m <= n; m++) {
      if (n === m) { P[n][m] = st * P[n - 1][m - 1]; DP[n][m] = st * DP[n - 1][m - 1] + ct * P[n - 1][m - 1]; }
      else if (n === 1) { P[n][m] = ct * P[n - 1][m]; DP[n][m] = ct * DP[n - 1][m] - st * P[n - 1][m]; }
      else { P[n][m] = ct * P[n - 1][m] - K[n][m] * P[n - 2][m]; DP[n][m] = ct * DP[n - 1][m] - st * P[n - 1][m] - K[n][m] * DP[n - 2][m]; }
    }
    let X = 0, Y = 0, Z = 0; const ar = A / r;
    for (let n = 1; n <= N; n++) {
      const k = Math.pow(ar, n + 2);
      for (let m = 0; m <= n; m++) {
        const g = G[n][m] + dt * DG[n][m], h = H[n][m] + dt * DH[n][m], cm = Math.cos(m * lon * RAD), sm = Math.sin(m * lon * RAD), s = S[n][m];
        const gc = g * cm + h * sm;
        X += k * gc * DP[n][m] * s; // north: minus the derivative along latitude, which is the derivative along colatitude
        Y += k * m * (g * sm - h * cm) * P[n][m] * s;
        Z -= (n + 1) * k * gc * P[n][m] * s;
      }
    }
    Y = st > 1e-10 ? Y / st : Y; // (at a geographic pole the east component is undefined)
    const ps = latc - lat * RAD; // from geocentric to geodetic
    return { X: X * Math.cos(ps) - Z * Math.sin(ps), Y, Z: X * Math.sin(ps) + Z * Math.cos(ps) };
  }
  const yearOf = (ms) => 1970 + ms / (365.2425 * 864e5);
  // declination (degrees, east positive) at a place and moment (ms)
  function declination(lat, lon, ms, hKm = 0) { const b = field(lat, lon, hKm, yearOf(ms)); return Math.atan2(b.Y, b.X) / RAD; }
  return { field, declination, yearOf };
})();
