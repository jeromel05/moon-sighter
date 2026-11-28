// a fixed random star field (right ascension, declination, brightness)
const STARS = (() => { let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const a = []; for (let i = 0; i < 420; i++) { const b = r(); a.push([r() * 2 * Math.PI, Math.asin(2 * r() - 1), 0.25 + 0.75 * b * b * b]); } return a; })();
// Bright stars that show through Berlin's light pollution (magnitude ~3.5 and brighter) and the well-known figures they
// form. Positions for 2026 (equinox of date) from PyEphem's catalogue; [name, RA°, Dec°, magnitude].
const SKYCAT = (() => {
  const d = {"stars":[["Adhara",104.912,-29.008,1.5],["Albireo",292.955,28.015,3.05],["Alcyone",57.264,24.186,2.85],["Aldebaran",69.358,16.562,0.87],["Algenib",3.653,15.331,2.83],["Algieba",155.357,19.708,2.01],["Algol",47.473,41.055,2.09],["Alhena",99.807,16.376,1.93],["Alioth",193.803,55.82,1.76],["Aljanah",311.824,34.066,2.48],["Alkaid",207.152,49.184,1.85],["Almach",31.382,42.454,2.1],["Alnilam",84.386,-1.185,1.69],["Alnitak",85.521,-1.928,1.74],["Alpheratz",2.442,29.235,2.07],["Alshain",299.161,6.473,3.71],["Altair",298.026,8.939,0.76],["Aludra",111.281,-29.355,2.45],["Antares",247.767,-26.492,1.06],["Arcturus",214.223,19.046,-0.05],["Bellatrix",81.635,6.374,1.64],["Betelgeuse",89.148,7.412,0.45],["Capella",79.658,46.023,0.08],["Caph",2.652,59.292,2.28],["Castor",114.068,31.83,1.58],["Chertan",168.908,15.286,3.33],["Delta Per",56.201,47.87,3.01],["Deneb",310.591,45.373,1.25],["Denebola",177.604,14.425,2.14],["Dubhe",166.337,61.612,1.81],["Elnath",81.989,28.629,1.65],["Enif",326.377,9.997,2.38],["Fawaris",296.458,45.194,2.87],["Gamma Per",46.679,53.607,2.91],["Gomeisa",112.144,8.236,2.89],["Hamal",32.167,23.587,2.01],["Hassaleh",74.677,33.207,2.69],["Izar",221.542,26.964,2.35],["Kochab",222.681,74.05,2.07],["Mahasim",90.378,37.214,2.62],["Markab",346.524,15.348,2.49],["Mebsuta",101.387,25.105,2.98],["Megrez",184.186,56.889,3.32],["Menkalinan",90.363,44.949,1.9],["Merak",165.857,56.244,2.34],["Mintaka",83.337,-0.279,2.25],["Mirach",17.806,35.759,2.07],["Mirfak",51.553,49.952,1.79],["Mirzam",95.963,-17.968,1.98],["Mizar",201.254,54.791,2.23],["Muphrid",208.992,18.269,2.68],["Navi",14.58,60.856,2.47],["Phecda",178.807,53.551,2.41],["Pherkad",230.193,71.741,3.0],["Polaris",46.291,89.371,1.97],["Pollux",116.73,27.963,1.16],["Procyon",115.169,5.157,0.4],["Ras Elased",146.837,23.653,2.98],["Regulus",152.444,11.838,1.36],["Rigel",78.95,-8.17,0.18],["Ruchbah",21.885,60.369,2.68],["Sadr",305.802,40.34,2.23],["Saiph",87.25,-9.659,2.07],["Scheat",346.269,28.225,2.44],["Schedar",10.506,56.679,2.24],["Segin",29.077,63.796,3.37],["Seginus",218.294,38.194,3.03],["Sheliak",282.773,33.393,3.52],["Sheratan",29.026,20.938,2.64],["Sirius",101.575,-16.752,-1.44],["Spica",201.651,-11.301,0.98],["Sulafat",284.992,32.726,3.25],["Tarazed",296.887,10.678,2.72],["Tianguan",84.804,21.158,3.03],["Vega",279.468,38.808,0.03],["Wasat",110.423,21.934,3.53],["Wezen",107.362,-26.435,1.83],["Zosma",168.878,20.381,2.56]],"const":[["Orion","the Hunter",[[21,20],[21,13],[20,45],[45,12],[12,13],[13,62],[45,59]],[]],["Big Dipper","Ursa Major",[[29,44],[44,52],[52,42],[42,29],[42,8],[8,49],[49,10]],[]],["Cassiopeia","the W",[[23,64],[64,51],[51,60],[60,65]],[]],["Cygnus","the Northern Cross",[[27,61],[61,1],[61,9],[61,32]],[]],["Lyra","with Vega",[[74,67],[67,71],[71,74]],[]],["Aquila","the Eagle",[[72,16],[16,15]],[]],["Leo","the Lion",[[58,5],[5,77],[77,28],[28,25],[25,58],[5,57]],[]],["Gemini","the Twins",[[24,55],[24,41],[55,75],[75,7]],[]],["Taurus","the Bull",[[3,30],[3,73]],[2]],["Auriga","with Capella",[[22,43],[43,39],[39,30],[30,36],[36,22]],[]],["Canis Major","with Sirius",[[69,48],[69,76],[76,0],[76,17]],[]],["Canis Minor","with Procyon",[[56,34]],[]],["Boötes","with Arcturus",[[19,37],[37,66],[19,50]],[]],["Perseus","",[[33,47],[47,26],[47,6]],[]],["Pegasus","the Great Square",[[40,63],[63,14],[14,4],[4,40],[40,31]],[]],["Andromeda","",[[14,46],[46,11]],[]],["Little Dipper","with Polaris",[[38,53]],[54]],["Virgo","with Spica",[],[70]],["Scorpius","with Antares",[],[18]],["Aries","",[[35,68]],[]]]};
  const stars = d.stars.map(([n, ra, de, m]) => ({ n, ra: ra * RADc, de: de * RADc, m }));
  return { stars, con: d.const.map(([name, nick, lines, extra]) => ({ name, nick, lines, mem: [...new Set(lines.flat().concat(extra))] })) };
})();
// alt/az (degrees) of every catalogue star at time t, plus how far above the city's visibility limit each one is
function skyNow(t) {
  const gast = Astro.moonGeo(t).gast, phi = S.lat * RADc, sphi = Math.sin(phi), cphi = Math.cos(phi);
  const sun = Astro.sunPos(t, S.lat, S.lon), moon = Astro.moonPos(t, S.lat, S.lon), mf = moon.alt > 0 ? Astro.phase(t).frac : 0;
  // faintest star a city-centre observer sees: about magnitude 3 when dark, brighter in twilight and under a bright moon
  const lim = (sun.alt > -1 ? -9 : sun.alt > -6 ? -3 : sun.alt > -12 ? 3 * (-6 - sun.alt) / 6 : 3) - 0.6 * mf; // daylight: nothing; civil twilight: Venus, Jupiter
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
  return { sun, lim, s: SKYCAT.stars.map((st) => see(st.ra, st.de, st.m)), p: Astro.planets(t).map((q) => Object.assign(see(q.ra, q.dec, q.m), { n: q.n, m: q.m })) };
}
// the figures you can actually see, ranked by the light of their visible stars
function bestConstellations(t) {
  const sky = skyNow(t), out = [];
  for (const c of SKYCAT.con) {
    const seen = c.mem.filter((i) => sky.s[i].margin > 0); if (seen.length < Math.min(2, c.mem.length)) continue;
    let score = 0, x = 0, y = 0, z = 0;
    for (const i of seen) { const h = sky.s[i]; score += Math.pow(10, -0.2 * SKYCAT.stars[i].m); /* √brightness: a whole figure counts, not just one bright star */ x += Math.cos(h.alt) * Math.sin(h.az); y += Math.cos(h.alt) * Math.cos(h.az); z += Math.sin(h.alt); }
    const r = Math.hypot(x, y, z);
    out.push({ c, score, seen: seen.sort((a, b) => SKYCAT.stars[a].m - SKYCAT.stars[b].m), alt: Math.asin(z / r) / RADc, az: (Math.atan2(x, y) / RADc + 360) % 360 });
  }
  return { sky, list: out.sort((a, b) => b.score - a.score).slice(0, 3) };
}
// the figure a planet sits in or next to, so it can be found ("near Leo")
function nearFigure(sky, h) {
  let best = null, bd = 12 * RADc;
  for (const c of SKYCAT.con) for (const i of c.mem) {
    const o = sky.s[i], d = Math.acos(Math.max(-1, Math.min(1, Math.sin(h.alt) * Math.sin(o.alt) + Math.cos(h.alt) * Math.cos(o.alt) * Math.cos(h.az - o.az))));
    if (d < bd) { bd = d; best = c.name; }
  }
  return best;
}
// the list at time t (the 3D view's clock), redrawn only when its 10 minutes, the place or the language change
const STARL = { key: '' };
function renderStars(t) {
  const el = $('stars'); if (!el || isSun() || !t) return;
  t = Math.round(t / 600000) * 600000; const key = t + '|' + S.lat + ',' + S.lon + '|' + GER; if (key === STARL.key) return; STARL.key = key;
  const { sky, list } = bestConstellations(t), at = TX(' at ', ' um ') + Core.fmtHM(t) + '.';
  const pl = sky.p.filter((p) => p.margin > 0).sort((a, b) => a.m - b.m);
  const row = (name, cls, note, az, alt) => '<div class="it" style="cursor:default"><span><b' + cls + '>' + name + '</b> <span class="muted">' + note + '</span></span><span>' + compass(az) + ' · ' + Math.round(alt) + '°</span></div>';
  const rows = pl.map((p) => { const f = nearFigure(sky, p); return row(plName(p.n), ' class="pl"', (p.m < -3 ? TX('brightest point in the sky', 'hellster Punkt am Himmel') : TX('planet', 'Planet')) + (f ? TX(', near ', ', bei ') + conName(f) : ''), p.az / RADc, p.alt / RADc); })
    .concat(list.map((r) => row(conName(r.c.name), '', r.seen.slice(0, 2).map((i) => SKYCAT.stars[i].n).join(', '), r.az, r.alt)));
  el.innerHTML = rows.length ? rows.join('') : '<span class="muted">' + (sky.sun.alt > -6 ? TX('Too bright for stars', 'Zu hell für Sterne') : TX('Nothing bright enough high up', 'Nichts Helles hoch genug am Himmel')) + at + '</span>';
}
