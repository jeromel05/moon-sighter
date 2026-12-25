// Moon / sun position (Meeus, "Astronomical Algorithms" ch. 25 & 47, truncated series).
// Output: apparent altitude (with refraction + parallax for the moon) and azimuth (deg, clockwise from north).
const Astro = (function () {
  'use strict';
  const RAD = Math.PI / 180, DEG = 180 / Math.PI;
  const n360 = (x) => { x -= 360 * Math.floor(x / 360); return x < 0 ? x + 360 : x; }; // (exact, and quicker than %)

  // [D, M, M', F, sum_l (1e-6 deg), sum_r (1e-3 km)]
  const LR = [
    [0,0,1,0,6288774,-20905355],[2,0,-1,0,1274027,-3699111],[2,0,0,0,658314,-2955968],[0,0,2,0,213618,-569925],
    [0,1,0,0,-185116,48888],[0,0,0,2,-114332,-3149],[2,0,-2,0,58793,246158],[2,-1,-1,0,57066,-152138],
    [2,0,1,0,53322,-170733],[2,-1,0,0,45758,-204586],[0,1,-1,0,-40923,-129620],[1,0,0,0,-34720,108743],
    [0,1,1,0,-30383,104755],[2,0,0,-2,15327,10321],[0,0,1,2,-12528,0],[0,0,1,-2,10980,79661],
    [4,0,-1,0,10675,-34782],[0,0,3,0,10034,-23210],[4,0,-2,0,8548,-21636],[2,1,-1,0,-7888,24208],
    [2,1,0,0,-6766,30824],[1,0,-1,0,-5163,-8379],[1,1,0,0,4987,-16675],[2,-1,1,0,4036,-12831],
    [2,0,2,0,3994,-10445],[4,0,0,0,3861,-11650],[2,0,-3,0,3665,14403],[0,1,-2,0,-2689,-7003],
    [2,0,-1,2,-2602,0],[2,-1,-2,0,2390,10056],[1,0,1,0,-2348,6322],[2,-2,0,0,2236,-9884],
    [0,1,2,0,-2120,5751],[0,2,0,0,-2069,0],[2,-2,-1,0,2048,-4950],[2,0,1,-2,-1773,4130],
    [2,0,0,2,-1595,0],[4,-1,-1,0,1215,-3958],[0,0,2,2,-1110,0],[3,0,-1,0,-892,3258],
    [2,1,1,0,-810,2616],[4,-1,-2,0,759,-1897],[0,2,-1,0,-713,-2117],[2,2,-1,0,-700,2354],
    [2,1,-2,0,691,0],[2,-1,0,-2,596,0],[4,0,1,0,549,-1423],[0,0,4,0,537,-1117],
    [4,-1,0,0,520,-1571],[1,0,-2,0,-487,-1739]
  ];
  // [D, M, M', F, sum_b (1e-6 deg)]
  const B = [
    [0,0,0,1,5128122],[0,0,1,1,280602],[0,0,1,-1,277693],[2,0,0,-1,173237],[2,0,-1,1,55413],
    [2,0,-1,-1,46271],[2,0,0,1,32573],[0,0,2,1,17198],[2,0,1,-1,9266],[0,0,2,-1,8822],
    [2,-1,0,-1,8216],[2,0,-2,-1,4324],[2,0,1,1,4200],[2,1,0,-1,-3359],[2,-1,-1,1,2463],
    [2,-1,0,1,2211],[2,-1,-1,-1,2065],[0,1,-1,-1,-1870],[4,0,-1,-1,1828],[0,1,0,1,-1794],
    [0,0,0,3,-1749],[0,1,-1,1,-1565],[1,0,0,1,-1491],[0,1,1,1,-1475],[0,1,1,-1,-1410],
    [0,1,0,-1,-1344],[1,0,0,-1,-1335],[0,0,3,1,1107],[4,0,0,-1,1021],[4,0,-1,1,833]
  ];

  // Each term's angle is a sum: (a·D + b·M) + (c·M' + d·F). Few different halves occur, so their sines and cosines are
  // worked out once per moment from those of D, M, M' and F, and a term is one multiplication (sin(x + y) = sin x cos y +
  // cos x sin y): several times quicker than a sine and a cosine per term, and the same to 10 decimal places.
  const HALF1 = [], HALF2 = [], half = (list, a, b) => { let i = list.findIndex((p) => p[0] === a && p[1] === b); if (i < 0) i = list.push([a, b]) - 1; return i; };
  const pack = (terms, two) => ({ n: terms.length, i: Uint8Array.from(terms, (r) => half(HALF1, r[0], r[1])), j: Uint8Array.from(terms, (r) => half(HALF2, r[2], r[3])), e: Uint8Array.from(terms, (r) => Math.abs(r[1])),
    s: Float64Array.from(terms, (r) => r[4]), c: two ? Float64Array.from(terms, (r) => r[5]) : null });
  const LRP = pack(LR, true), BP = pack(B, false);
  const S1 = new Float64Array(HALF1.length), C1 = new Float64Array(HALF1.length), S2 = new Float64Array(HALF2.length), C2 = new Float64Array(HALF2.length), EC = new Float64Array(3);
  const H1 = Int8Array.from(HALF1.flat()), H2 = Int8Array.from(HALF2.flat());
  // the sines and cosines of a·x + b·y for every pair (a, b) in H, from those of x and y
  const SX = new Float64Array(9), CX = new Float64Array(9), SY = new Float64Array(9), CY = new Float64Array(9); // of -4x … 4x, -4y … 4y
  function multiples(x, s, c) { s[4] = 0; c[4] = 1; const s1 = Math.sin(x), c1 = Math.cos(x); for (let k = 5; k < 9; k++) { s[k] = s[k - 1] * c1 + c[k - 1] * s1; c[k] = c[k - 1] * c1 - s[k - 1] * s1; s[8 - k] = -s[k]; c[8 - k] = c[k]; } }
  function halves(x, y, H, s, c) { multiples(x, SX, CX); multiples(y, SY, CY); for (let k = 0; k < s.length; k++) { const a = H[2 * k] + 4, b = H[2 * k + 1] + 4; s[k] = SX[a] * CY[b] + CX[a] * SY[b]; c[k] = CX[a] * CY[b] - SX[a] * SY[b]; } }

  function timeArgs(ms) {
    const jdUT = ms / 86400000 + 2440587.5;
    const jde = jdUT + 69 / 86400; // TT-UT ~ 69 s in 2026
    return { jdUT, T: (jde - 2451545) / 36525, TUT: (jdUT - 2451545) / 36525 };
  }

  // Geocentric apparent moon: ecliptic lon, equatorial ra/dec (rad), distance km
  function moonGeo(ms) {
    const { T, jdUT, TUT } = timeArgs(ms), T2 = T * T, T3 = T2 * T, T4 = T3 * T;
    const Lp = n360(218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841 - T4 / 65194000);
    const D = n360(297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868 - T4 / 113065000) * RAD;
    const M = n360(357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000) * RAD;
    const Mp = n360(134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699 - T4 / 14712000) * RAD;
    const F = n360(93.2720950 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000 + T4 / 863310000) * RAD;
    const A1 = n360(119.75 + 131.849 * T) * RAD, A2 = n360(53.09 + 479264.290 * T) * RAD, A3 = n360(313.45 + 481266.484 * T) * RAD;
    const E = 1 - 0.002516 * T - 0.0000074 * T2, Lr = Lp * RAD;
    let sl = 0, sr = 0, sb = 0;
    halves(D, M, H1, S1, C1); halves(Mp, F, H2, S2, C2);
    EC[0] = 1; EC[1] = E; EC[2] = E * E; // the terms with the sun's anomaly M shrink with the eccentricity of the Earth's orbit
    { const { n, i, j, e, s, c } = LRP; for (let k = 0; k < n; k++) { const p = i[k], q = j[k], f = EC[e[k]]; sl += s[k] * f * (S1[p] * C2[q] + C1[p] * S2[q]); sr += c[k] * f * (C1[p] * C2[q] - S1[p] * S2[q]); } }
    { const { n, i, j, e, s } = BP; for (let k = 0; k < n; k++) { const p = i[k], q = j[k]; sb += s[k] * EC[e[k]] * (S1[p] * C2[q] + C1[p] * S2[q]); } }
    sl += 3958 * Math.sin(A1) + 1962 * Math.sin(Lr - F) + 318 * Math.sin(A2);
    sb += -2235 * Math.sin(Lr) + 382 * Math.sin(A3) + 175 * Math.sin(A1 - F) + 175 * Math.sin(A1 + F) + 127 * Math.sin(Lr - Mp) - 115 * Math.sin(Lr + Mp);
    const omega = (125.04452 - 1934.136261 * T) * RAD;
    const dpsi = -0.004778 * Math.sin(omega) - 0.000368 * Math.sin(2 * (280.4665 + 36000.7698 * T) * RAD); // deg, main terms
    const lam = (Lp + sl / 1e6 + dpsi) * RAD, bet = (sb / 1e6) * RAD;
    const dist = 385000.56 + sr / 1000;
    const eps = (23.439291 - 0.0130042 * T + 0.00256 * Math.cos(omega)) * RAD;
    const ra = Math.atan2(Math.sin(lam) * Math.cos(eps) - Math.tan(bet) * Math.sin(eps), Math.cos(lam));
    const dec = Math.asin(Math.sin(bet) * Math.cos(eps) + Math.cos(bet) * Math.sin(eps) * Math.sin(lam));
    // Greenwich apparent sidereal time (deg)
    const gmst = n360(280.46061837 + 360.98564736629 * (jdUT - 2451545) + 0.000387933 * TUT * TUT);
    const gast = gmst + dpsi * Math.cos(eps);
    return { lam: n360(lam * DEG), ra, dec, dist, gast, eps };
  }

  function sunGeo(ms) {
    const { T, jdUT } = timeArgs(ms);
    const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
    const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * RAD;
    const e = 0.016708634 - 0.000042037 * T;
    const C = (1.914602 - 0.004817 * T) * Math.sin(M) + (0.019993 - 0.000101 * T) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
    const nu = M + C * RAD;
    const R = 1.000001018 * (1 - e * e) / (1 + e * Math.cos(nu)); // AU
    const omega = (125.04 - 1934.136 * T) * RAD;
    const lam = (L0 + C - 0.00569 - 0.00478 * Math.sin(omega)) * RAD;
    const eps = (23.439291 - 0.0130042 * T + 0.00256 * Math.cos(omega)) * RAD;
    const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
    const dec = Math.asin(Math.sin(eps) * Math.sin(lam));
    const gast = n360(280.46061837 + 360.98564736629 * (jdUT - 2451545)) + (-0.00478 * Math.sin(omega)) * Math.cos(eps);
    return { lam: n360(lam * DEG), ra, dec, R, gast };
  }

  // refraction in degrees for true altitude h (deg), Saemundsson, standard atmosphere
  function refraction(h) {
    if (h < -1.5) return 0;
    return (1.02 / Math.tan((h + 10.3 / (h + 5.11)) * RAD)) / 60;
  }

  function horizontal(ra, dec, gast, latDeg, lonDeg) {
    const phi = latDeg * RAD, H = (gast + lonDeg) * RAD - ra;
    const sinh = Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H);
    const alt = Math.asin(sinh);
    const x = Math.sin(dec) * Math.cos(phi) - Math.cos(dec) * Math.sin(phi) * Math.cos(H);
    const y = -Math.cos(dec) * Math.sin(H);
    return { alt, az: n360(Math.atan2(y, x) * DEG) };
  }

  function moonPos(ms, lat, lon) {
    const g = moonGeo(ms);
    const h = horizontal(g.ra, g.dec, g.gast, lat, lon);
    const sinPi = 6378.14 / g.dist;
    const altTopo = Math.atan2(Math.sin(h.alt) - sinPi, Math.cos(h.alt)) * DEG; // parallax
    const alt = altTopo + refraction(altTopo);
    return { alt, az: h.az, altTrue: altTopo, dist: g.dist };
  }

  function sunPos(ms, lat, lon) {
    const g = sunGeo(ms);
    const h = horizontal(g.ra, g.dec, g.gast, lat, lon);
    const a = h.alt * DEG;
    return { alt: a + refraction(a), az: h.az, altTrue: a, R: g.R };
  }

  // illuminated fraction (0..1), waxing flag, moon age fraction of the cycle (0..1)
  function phase(ms) {
    const m = moonGeo(ms), s = sunGeo(ms);
    const cosPsi = Math.sin(m.dec) * Math.sin(s.dec) + Math.cos(m.dec) * Math.cos(s.dec) * Math.cos(m.ra - s.ra);
    const psi = Math.acos(Math.max(-1, Math.min(1, cosPsi)));
    const Rs = s.R * 149597870.7;
    const i = Math.atan2(Rs * Math.sin(psi), m.dist - Rs * Math.cos(psi));
    const frac = (1 + Math.cos(i)) / 2;
    const elong = n360(m.lam - s.lam); // 0 new, 180 full
    return { frac, waxing: elong < 180, cycle: elong / 360, elong };
  }

  function phaseName(p) {
    const c = p.cycle;
    const names = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
    const glyph = ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'];
    const i = Math.floor(((c * 8) + 0.5)) % 8;
    return { name: names[i], glyph: glyph[i] };
  }

  // Naked-eye planets from JPL's approximate Keplerian elements (valid 1800-2050, error well under a degree).
  // Per planet: a (AU), e, I, L, long. of perihelion, long. of node (deg), each [value at J2000, change per century].
  const PLAN = [
    ['Mercury', [0.38709927, 0.00000037], [0.20563593, 0.00001906], [7.00497902, -0.00594749], [252.25032350, 149472.67411175], [77.45779628, 0.16047689], [48.33076593, -0.12534081]],
    ['Venus', [0.72333566, 0.00000390], [0.00677672, -0.00004107], [3.39467605, -0.00078890], [181.97909950, 58517.81538729], [131.60246718, 0.00268329], [76.67984255, -0.27769418]],
    ['Earth', [1.00000261, 0.00000562], [0.01671123, -0.00004392], [-0.00001531, -0.01294668], [100.46457166, 35999.37244981], [102.93768193, 0.32327364], [0, 0]],
    ['Mars', [1.52371034, 0.00001847], [0.09339410, 0.00007882], [1.84969142, -0.00813131], [-4.55343205, 19140.30268499], [-23.94362959, 0.44441088], [49.55953891, -0.29257343]],
    ['Jupiter', [5.20288700, -0.00011607], [0.04838624, -0.00013253], [1.30439695, -0.00183714], [34.39644051, 3034.74612775], [14.72847983, 0.21252668], [100.47390909, 0.20469106]],
    ['Saturn', [9.53667594, -0.00125060], [0.05386179, -0.00050991], [2.48599187, 0.00193609], [49.95424423, 1222.49362201], [92.59887831, -0.41897216], [113.66242448, -0.28867794]]
  ];
  function helio(p, T) {
    const v = (k) => p[k][0] + p[k][1] * T, a = v(1), e = v(2), I = v(3) * RAD, w = v(5), O = v(6) * RAD, M = n360(v(4) - w) * RAD, wp = w * RAD - O;
    let E = M + e * Math.sin(M); for (let k = 0; k < 6; k++) { const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= d; if (d < 1e-9 && d > -1e-9) break; } // (each step squares the error: the next one would change nothing)
    const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const cw = Math.cos(wp), sw = Math.sin(wp), cO = Math.cos(O), sO = Math.sin(O), cI = Math.cos(I), sI = Math.sin(I);
    return [(cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp, (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp, sw * sI * xp + cw * sI * yp];
  }
  // geocentric ra/dec (rad, equinox of date) and visual magnitude of Mercury..Saturn (or of the one named)
  function planets(ms, only) {
    const { T } = timeArgs(ms), E = helio(PLAN[2], T), eps = (23.439291 - 0.0130042 * T) * RAD, R = Math.hypot(...E), out = [];
    for (const p of PLAN) {
      if (p[0] === 'Earth' || (only && p[0] !== only)) continue;
      const h = helio(p, T), g = [h[0] - E[0], h[1] - E[1], h[2] - E[2]], r = Math.hypot(...h), D = Math.hypot(...g);
      const lam = Math.atan2(g[1], g[0]) + 1.3969 * T * RAD, bet = Math.asin(g[2] / D); // + precession J2000 -> date
      const ra = Math.atan2(Math.sin(lam) * Math.cos(eps) - Math.tan(bet) * Math.sin(eps), Math.cos(lam));
      const dec = Math.asin(Math.sin(bet) * Math.cos(eps) + Math.cos(bet) * Math.sin(eps) * Math.sin(lam));
      const i = Math.acos(Math.max(-1, Math.min(1, (r * r + D * D - R * R) / (2 * r * D)))) * DEG, l5 = 5 * Math.log10(r * D);
      let m; // magnitudes after Meeus ch. 41
      if (p[0] === 'Mercury') m = -0.42 + l5 + 0.038 * i - 0.000273 * i * i + 0.000002 * i * i * i;
      else if (p[0] === 'Venus') m = -4.40 + l5 + 0.0009 * i + 0.000239 * i * i - 0.00000065 * i * i * i;
      else if (p[0] === 'Mars') m = -1.52 + l5 + 0.016 * i;
      else if (p[0] === 'Jupiter') m = -9.40 + l5 + 0.005 * i;
      else { // Saturn: its rings add light when tilted towards us
        const ri = (28.075216 - 0.012998 * T) * RAD, rO = (169.508470 + 1.394681 * T) * RAD;
        const sB = Math.abs(Math.sin(ri) * Math.cos(bet) * Math.sin(lam - rO) - Math.cos(ri) * Math.sin(bet));
        m = -8.88 + l5 - 2.60 * sB + 1.25 * sB * sB;
      }
      out.push({ n: p[0], ra, dec, m, lam: ((lam * DEG) % 360 + 360) % 360, D });
    }
    return out;
  }

  return { moonPos, sunPos, phase, phaseName, moonGeo, sunGeo, planets };
})();

