// a fixed random star field (right ascension, declination, brightness)
const STARS = (() => { let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const a = []; for (let i = 0; i < 420; i++) { const b = r(); a.push([r() * 2 * Math.PI, Math.asin(2 * r() - 1), 0.25 + 0.75 * b * b * b]); } return a; })();
// Bright stars that show through a city's light pollution (magnitude ~3.5 and brighter) and the well-known figures they
// form, over the whole sky: the northern figures and the southern ones (the Southern Cross, the Pointers, Scorpius' tail).
// The data itself, from PyEphem's catalogue and the Yale Bright Star Catalogue, is in 12-star-data.js.
const SKYCAT = (() => {
  const stars = STAR_DATA.stars.map(([n, ra, de, m]) => ({ n, ra: ra * RADc, de: de * RADc, m }));
  return { stars, faint: FAINT_STARS.map(([ra, de, m]) => ({ ra: ra * RADc, de: de * RADc, m })), con: STAR_DATA.const.map(([name, nick, lines, extra]) => ({ name, nick, lines, mem: [...new Set(lines.flat().concat(extra))] })) };
})();
// alt/az (degrees) of every catalogue star at time t, plus how far above the sky's visibility limit each one is; the
// faint stars (f) only when the sky is dark enough for some of them
function skyNow(t) {
  const gast = Astro.moonGeo(t).gast, phi = S.lat * RADc, sphi = Math.sin(phi), cphi = Math.cos(phi);
  const sun = Astro.sunPos(t, S.lat, S.lon), moon = Astro.moonPos(t, S.lat, S.lon), mf = moon.alt > 0 ? Astro.phase(t).frac : 0;
  // the faintest star seen: L once it is dark (about magnitude 3 in a city centre, 6 under a dark sky: skyLim), brighter in
  // twilight (to magnitude 3.5 at the end of nautical twilight, the rest by the end of astronomical twilight) and under a
  // bright moon, which washes out a dark sky more than a city's
  const L = skyLim().stars, L12 = Math.min(L, 3.5);
  const lim = Math.min(sun.alt > -1 ? -9 : sun.alt > -6 ? -3 : sun.alt > -12 ? L12 * (-6 - sun.alt) / 6 : sun.alt > -18 ? L12 + (L - L12) * (-12 - sun.alt) / 6 : L, 6.6 - 1.6 * mf) - 0.6 * mf; // daylight: nothing; civil twilight: Venus, Jupiter
  const ma = moon.alt * RADc, mz = moon.az * RADc;
  const see = (ra, de, mag) => {
    const Hh = (gast + S.lon) * RADc - ra, sd = Math.sin(de), cd = Math.cos(de), sa = sphi * sd + cphi * cd * Math.cos(Hh);
    const alt = Math.asin(Math.max(-1, Math.min(1, sa))), az = Math.atan2(-cd * Math.sin(Hh), sd * cphi - cd * sphi * Math.cos(Hh));
    let margin = -9;
    if (alt > 10 * RADc) { // above the rooftops; haze dims stars low down; the moon's glare hides stars near it
      let l = lim; if (mf) { const dm = Math.acos(Math.max(-1, Math.min(1, Math.sin(alt) * Math.sin(ma) + Math.cos(alt) * Math.cos(ma) * Math.cos(az - mz)))) / RADc; if (dm < 25) l -= 1.5 * mf * (1 - dm / 25); }
      margin = l - (mag + 0.25 * (1 / Math.sin(alt) - 1));
    }
    return { alt, az, margin };
  };
  return { sun, lim, s: SKYCAT.stars.map((st) => see(st.ra, st.de, st.m)), f: lim > 3.3 ? SKYCAT.faint.map((st) => see(st.ra, st.de, st.m)) : [], p: Astro.planets(t).map((q) => Object.assign(see(q.ra, q.dec, q.m), { n: q.n, m: q.m })) };
}
