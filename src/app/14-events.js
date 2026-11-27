// ---------- sky events ----------
// Worked out on the device for central Berlin over the coming year: full moons and supermoons, lunar eclipses and solar
// eclipses as seen from Berlin, the moon or planets close together, oppositions and elongations, meteor showers,
// solstices and equinoxes. Each event has a moment to jump to, and is shown in moon or sun mode.
const BER = { lat: 52.52, lon: 13.405 }, HR = 3600000;
const EV = { list: null, gen: 0 };
const wrap180 = (a) => ((a % 360) + 540) % 360 - 180;
const sepDeg = (a1, z1, a2, z2) => Math.acos(Math.max(-1, Math.min(1, Math.sin(a1 * RADc) * Math.sin(a2 * RADc) + Math.cos(a1 * RADc) * Math.cos(a2 * RADc) * Math.cos((z1 - z2) * RADc)))) / RADc;
function altAz(ra, dec, gast) { // true altitude and azimuth (deg) in Berlin
  const phi = BER.lat * RADc, H = (gast + BER.lon) * RADc - ra, sa = Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H);
  return { alt: Math.asin(Math.max(-1, Math.min(1, sa))) / RADc, az: (Math.atan2(-Math.cos(dec) * Math.sin(H), Math.sin(dec) * Math.cos(phi) - Math.cos(dec) * Math.sin(phi) * Math.cos(H)) / RADc + 360) % 360 };
}
// moments where fn(t) crosses zero going up (fn may wrap at ±180)
function crossings(fn, t0, t1, step) {
  const out = []; let a = t0, fa = fn(a);
  for (let b = t0 + step; b <= t1; b += step) {
    const fb = fn(b);
    if (fa < 0 && fb >= 0 && fb - fa < 180) { let lo = a, hi = b; for (let k = 0; k < 28; k++) { const m = (lo + hi) / 2; if (fn(m) < 0) lo = m; else hi = m; } out.push((lo + hi) / 2); }
    a = b; fa = fb;
  }
  return out;
}
function minimize(fn, a, b) { const g = 0.381966; let x1 = a + g * (b - a), x2 = b - g * (b - a), f1 = fn(x1), f2 = fn(x2);
  for (let k = 0; k < 40; k++) { if (f1 < f2) { b = x2; x2 = x1; f2 = f1; x1 = a + g * (b - a); f1 = fn(x1); } else { a = x1; x1 = x2; f1 = f2; x2 = b - g * (b - a); f2 = fn(x2); } }
  return (a + b) / 2; }
const hmB = (t) => Core.fmtHM(t), where = (alt, az) => (alt < 12 ? TX('low in the ', 'tief im ') : Math.round(alt) + TX('° high in the ', '° hoch im ')) + compass(az);
// Lunar eclipse around full moon tF (Meeus ch. 54 shadow radii, 2 % atmosphere enlargement). Times of the umbral phase, visibility from Berlin.
function lunarEclipse(tF) {
  const geo = (t) => { const m = Astro.moonGeo(t), s = Astro.sunGeo(t), ar = s.ra + Math.PI, ad = -s.dec;
    const d = Math.acos(Math.max(-1, Math.min(1, Math.sin(m.dec) * Math.sin(ad) + Math.cos(m.dec) * Math.cos(ad) * Math.cos(m.ra - ar)))) / RADc;
    const pm = Math.asin(6378.14 / m.dist) / RADc, ss = 0.26656 / s.R, ps = 0.002443 / s.R;
    return { d, ru: 1.02 * (0.99834 * pm - ss + ps), rp: 1.02 * (0.99834 * pm + ss + ps), sm: 0.2725 * pm }; };
  const tm = minimize((t) => geo(t).d, tF - 4 * HR, tF + 4 * HR), g = geo(tm);
  const umag = (g.ru + g.sm - g.d) / (2 * g.sm), pmag = (g.rp + g.sm - g.d) / (2 * g.sm);
  if (pmag <= 0) return null;
  const contact = (pen, k) => { const f = (t) => { const q = geo(t); return q.d - ((pen ? q.rp : q.ru) + k * q.sm); };
    if (f(tm) >= 0) return null;
    const root = (a, b) => { let fa = f(a); for (let i = 0; i < 30; i++) { const m = (a + b) / 2, fm = f(m); if ((fm < 0) === (fa < 0)) { a = m; fa = fm; } else b = m; } return (a + b) / 2; };
    return [root(tm - 5 * HR, tm), root(tm, tm + 5 * HR)]; };
  const part = umag > 0 ? contact(false, 1) : null, tot = umag >= 1 ? contact(false, -1) : null, span = part || contact(true, 1);
  if (!part && pmag < 0.9) return null; // shallow penumbral eclipses cannot be noticed
  let best = null; for (let t = span[0]; t <= span[1]; t += 300000) { const p = Astro.moonPos(t, BER.lat, BER.lon); if (p.alt > 1 && (!best || Math.abs(t - tm) < Math.abs(best.t - tm))) best = { t, alt: p.alt, az: p.az }; }
  if (!best) return null; // the moon is below Berlin's horizon throughout
  const a0 = Astro.moonPos(span[0], BER.lat, BER.lon).alt, a1 = Astro.moonPos(span[1], BER.lat, BER.lon).alt;
  const riseSet = a0 < 0 ? TX(' The moon rises during it.', ' Der Mond geht währenddessen auf.') : a1 < 0 ? TX(' The moon sets before it ends.', ' Der Mond geht vor dem Ende unter.') : '';
  const ds = nightOf(best.t);
  if (tot) return { t: best.t, kind: 'lunar-total', body: 'moon', icon: '🌑', title: TX('Total lunar eclipse', 'Totale Mondfinsternis'), desc: TX('The moon turns copper-red in Earth’s shadow. Totality ', 'Der Mond färbt sich im Erdschatten kupferrot. Totalität ') + hmB(tot[0]) + '–' + hmB(tot[1]) + TX(', partial from ', ', partiell von ') + hmB(part[0]) + TX(' to ', ' bis ') + hmB(part[1]) + '; ' + where(best.alt, best.az) + TX(' at ', ' um ') + hmB(best.t) + '.' + riseSet, ds };
  if (part) return { t: best.t, kind: 'lunar-partial', body: 'moon', icon: '🌑', title: TX('Partial lunar eclipse', 'Partielle Mondfinsternis'), desc: TX('Earth’s shadow covers ', 'Der Erdschatten bedeckt ') + Math.round(umag * 100) + TX('% of the moon’s width at ', '% des Monddurchmessers um ') + hmB(tm) + TX(' (from ', ' (von ') + hmB(part[0]) + TX(' to ', ' bis ') + hmB(part[1]) + '); ' + where(best.alt, best.az) + '.' + riseSet, ds };
  return { t: best.t, kind: 'lunar-pen', body: 'moon', icon: '🌑', title: TX('Penumbral lunar eclipse', 'Halbschatten-Mondfinsternis'), desc: TX('A faint shading on one side of the moon around ', 'Eine schwache Abschattung auf einer Seite des Mondes gegen ') + hmB(tm) + ', ' + where(best.alt, best.az) + '.' + riseSet, ds };
}
// fraction of the sun's disc (radius r1) covered by the moon's (r2) at centre distance d
function overlap(r1, r2, d) {
  if (d >= r1 + r2) return 0; if (d <= Math.abs(r1 - r2)) return Math.min(1, (r2 * r2) / (r1 * r1));
  const a = r1 * r1 * Math.acos((d * d + r1 * r1 - r2 * r2) / (2 * d * r1)) + r2 * r2 * Math.acos((d * d + r2 * r2 - r1 * r1) / (2 * d * r2)) - 0.5 * Math.sqrt((-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2));
  return a / (Math.PI * r1 * r1);
}
// Solar eclipse around new moon tN, as seen from Berlin (topocentric moon), while the sun is up
function solarEclipse(tN) {
  const at = (t) => { const s = Astro.sunPos(t, BER.lat, BER.lon), m = Astro.moonPos(t, BER.lat, BER.lon), ss = 0.26656 / s.R, sm = Math.asin(1737.4 / (m.dist - 6378 * Math.sin(m.altTrue * RADc))) / RADc;
    const d = sepDeg(s.altTrue, s.az, m.altTrue, m.az); return { t, s, d, ss, sm, mag: (ss + sm - d) / (2 * ss), up: s.alt > 0 }; };
  let best = null, first = null, last = null;
  for (let t = tN - 5 * HR; t <= tN + 5 * HR; t += 120000) { const q = at(t); if (!q.up || q.mag <= 0) continue; if (!first) first = q; last = q; if (!best || q.mag > best.mag) best = q; }
  if (!best) return null;
  if (best.t > first.t && best.t < last.t) { const tb = minimize((t) => at(t).d, best.t - 120000, best.t + 120000), q = at(tb); if (q.up && q.mag > best.mag) best = q; }
  const pct = Math.round(100 * overlap(best.ss, best.sm, best.d));
  if (pct < 1) return null;
  const edge = last === best ? TX(' The sun sets while still eclipsed.', ' Die Sonne geht noch verfinstert unter.') : first === best ? TX(' The sun rises already eclipsed.', ' Die Sonne geht schon verfinstert auf.') : '';
  return { t: best.t, kind: 'solar', body: 'sun', icon: '◐', title: TX('Partial solar eclipse', 'Partielle Sonnenfinsternis'), desc: TX('The moon covers ', 'Der Mond bedeckt ') + pct + TX('% of the sun at ', '% der Sonne um ') + hmB(best.t) + ', ' + where(best.s.alt, best.s.az) + TX(' (from ', ' (von ') + hmB(first.t) + TX(' to ', ' bis ') + hmB(last.t) + ').' + edge + TX(' Never look at the sun without eclipse glasses.', ' Schau nie ohne Finsternisbrille in die Sonne.'), ds: calDay(best.t) };
}
// close pairs of the moon, planets and bright stars on each night, while both are well up in a dark sky
const PAIRSTARS = ['Regulus', 'Spica', 'Antares', 'Aldebaran', 'Alcyone'];
function nightScan(ds) {
  const [st, en] = nightWindow(ds), out = [];
  for (let t = st; t <= en; t += 900000) {
    const sg = Astro.sunGeo(t), sun = altAz(sg.ra, sg.dec, sg.gast); if (sun.alt > -5) continue;
    const mp = Astro.moonPos(t, BER.lat, BER.lon), objs = [{ n: 'moon', alt: mp.altTrue, az: mp.az, m: -12 }];
    for (const p of Astro.planets(t)) objs.push(Object.assign(altAz(p.ra, p.dec, sg.gast), { n: p.n, m: p.m }));
    for (const nm of PAIRSTARS) { const s = SKYCAT.stars.find((x) => x.n === nm); objs.push(Object.assign(altAz(s.ra, s.de, sg.gast), { n: nm === 'Alcyone' ? 'the Pleiades' : nm, m: s.m, star: true })); }
    out.push({ t, sun: sun.alt, objs });
  }
  return out;
}
function pairLimit(a, b) { // how close counts as worth a look (deg)
  if (a.n === 'moon') return b.star ? 2 : (b.n === 'Venus' || b.n === 'Jupiter') ? 4 : 2.5;
  if (a.star || b.star) return 0; return 2.5;
}
async function computeEvents() {
  const gen = ++EV.gen, now = Date.now(), t0 = now - 12 * HR, t1 = now + 366 * 24 * HR, list = [];
  const sunLam = (t) => Astro.sunGeo(t).lam, mLam = (t) => Astro.moonGeo(t).lam;
  // full moons (supermoons) and lunar eclipses; new moons and solar eclipses
  for (const t of crossings((t) => wrap180(mLam(t) - sunLam(t) - 180), t0, t1, 6 * HR)) {
    const e = lunarEclipse(t); if (e) list.push(e);
    const dist = Astro.moonGeo(t).dist, ds = nightOf(t), tr = trackFor0(ds); let rise = -1, top = 0; for (let k = 1; k < tr.n; k++) { if (rise < 0 && tr.alt[k - 1] <= 0 && tr.alt[k] > 0) rise = k; if (tr.alt[k] > tr.alt[top]) top = k; }
    list.push({ t: rise >= 0 ? tr.t[rise] + 1800000 : tr.t[top], kind: dist < 360000 ? 'supermoon' : '', body: 'moon', icon: '🌕', title: dist < 360000 ? TX('Supermoon', 'Supermond') : TX('Full moon', 'Vollmond'), desc: (dist < 360000 ? TX('The full moon close to Earth (', 'Der Vollmond nahe an der Erde (') + Math.round(dist / 1000) + TX(' 000 km), a little bigger and brighter than usual. ', '.000 km), etwas größer und heller als sonst. ') : '') + (rise >= 0 ? TX('Rises ', 'Aufgang ') + hmB(tr.t[rise]) + TX(' in the ', ' im ') + compass(tr.az[rise]) + '.' : TX('Up all night, highest at ', 'Die ganze Nacht am Himmel, am höchsten um ') + hmB(tr.t[top]) + '.'), ds });
  }
  await tick(); if (gen !== EV.gen) return;
  for (const t of crossings((t) => wrap180(mLam(t) - sunLam(t)), t0, t1, 6 * HR)) {
    const e = solarEclipse(t); if (e) list.push(e);
    const ds = calDay(t), [y, m, d] = ds.split('-').map(Number); // no moonlight for a few nights around new moon
    list.push({ t: Core.berlinToUTC(y, m, d, 22, 0), body: 'moon', icon: '✧', title: TX('New moon: dark nights', 'Neumond: dunkle Nächte'), desc: TX('From ', 'Vom ') + fmtDay(addDays(ds, -2)) + TX(' to ', ' bis ') + fmtDay(addDays(ds, 2)) + TX(' the moon is out of the way: the darkest nights of the month, best for stars and faint meteors.', ' stört der Mond nicht: die dunkelsten Nächte des Monats, am besten für Sterne und schwache Sternschnuppen.'), ds });
  }
  // solstices and equinoxes
  const EQX = TX('Day and night are about equal. The sun rises due east and sets due west, so east–west streets line up with sunrise and sunset.', 'Tag und Nacht sind etwa gleich lang. Die Sonne geht genau im Osten auf und im Westen unter, daher liegen Ost-West-Straßen in einer Linie mit Sonnenauf- und -untergang.');
  const SEAS = [[0, TX('Spring equinox', 'Frühlingsanfang'), EQX], [90, TX('Longest day', 'Längster Tag'), ''], [180, TX('Autumn equinox', 'Herbstanfang'), EQX], [270, TX('Shortest day', 'Kürzester Tag'), '']];
  for (const [L, title, txt] of SEAS) for (const t of crossings((t) => wrap180(sunLam(t) - L), t0, t1, 24 * HR)) {
    const ds = calDay(t), [y, m, d] = ds.split('-').map(Number), d0 = Core.berlinToUTC(y, m, d, 0, 0); let a = -1, b = -1, hi = -90, th = 0;
    for (let k = 0; k <= 288; k++) { const tt = d0 + k * 300000, p = Astro.sunPos(tt, BER.lat, BER.lon); if (p.alt > -0.27) { if (a < 0) a = tt; b = tt; } if (p.alt > hi) { hi = p.alt; th = tt; } }
    list.push({ t: th, body: 'sun', icon: '☀', title, desc: txt || (TX('Sunrise ', 'Sonnenaufgang ') + hmB(a) + TX(', sunset ', ', Untergang ') + hmB(b) + ': ' + fmtMin((b - a) / 60000) + TX(' of daylight, and the sun at most ', ' Tageslicht, die Sonne höchstens ') + Math.round(hi) + TX('° high.', '° hoch.')), ds });
  }
  await tick(); if (gen !== EV.gen) return;
  // planets: oppositions of Mars, Jupiter, Saturn; greatest elongations of Mercury and Venus
  const pl = (t, n) => Astro.planets(t).find((p) => p.n === n);
  for (const n of ['Mars', 'Jupiter', 'Saturn']) for (const t of crossings((t) => -wrap180(pl(t, n).lam - sunLam(t) - 180), t0, t1, 48 * HR)) { // retrograde at opposition: the gap shrinks through 180°
    const ds = nightOf(t), sc = nightScan(ds); let hi = null; for (const s of sc) { const o = s.objs.find((x) => x.n === n); if (!hi || o.alt > hi.alt) hi = Object.assign({ t: s.t }, o); }
    if (hi) list.push({ t: hi.t, kind: 'opp-' + n, body: 'moon', icon: '🪐', title: n + TX(' at opposition', ' in Opposition'), desc: n + TX(' is opposite the sun: up all night and at its brightest (magnitude ', ' steht der Sonne gegenüber: die ganze Nacht sichtbar und so hell wie sonst nicht (Helligkeit ') + nf(pl(t, n).m, 1) + TX('), highest around ', '), am höchsten gegen ') + hmB(hi.t) + ', ' + where(hi.alt, hi.az) + '.', ds });
  }
  for (const n of ['Mercury', 'Venus']) {
    const el = (t) => { const p = pl(t, n), s = Astro.sunGeo(t); return Math.acos(Math.max(-1, Math.min(1, Math.sin(p.dec) * Math.sin(s.dec) + Math.cos(p.dec) * Math.cos(s.dec) * Math.cos(p.ra - s.ra)))) / RADc; };
    let e0 = el(t0 - 24 * HR), e1 = el(t0);
    for (let t = t0 + 24 * HR; t <= t1; t += 24 * HR) {
      const e2 = el(t);
      if (e1 > e0 && e1 >= e2) { const tm = t - 24 * HR, east = wrap180(pl(tm, n).lam - sunLam(tm)) > 0, ds = calDay(tm), [y, m, d] = ds.split('-').map(Number), d0 = Core.berlinToUTC(y, m, d, 0, 0);
        let when = null; // the planet when the sun is 6° below the horizon (dusk or dawn)
        for (let k = 0; k <= 288; k++) { const tt = d0 + k * 300000, sg = Astro.sunGeo(tt), s = altAz(sg.ra, sg.dec, sg.gast); if (s.alt < -6 && ((east && k > 144) || (!east && k < 144))) { const p = pl(tt, n); when = Object.assign({ t: tt }, altAz(p.ra, p.dec, sg.gast)); if (!east) continue; break; } }
        if (when && when.alt > (n === 'Mercury' ? 5 : 3)) list.push({ t: when.t, body: 'moon', icon: '🪐', title: plName(n) + (east ? TX(' in the evening sky', ' am Abendhimmel') : TX(' in the morning sky', ' am Morgenhimmel')), desc: plName(n) + TX(' is at its farthest from the sun (', ' steht am weitesten von der Sonne entfernt (') + Math.round(e1) + '°): ' + where(when.alt, when.az) + TX(' at ', ' um ') + hmB(when.t) + (east ? TX(', after sunset.', ', nach Sonnenuntergang.') : TX(', before sunrise.', ', vor Sonnenaufgang.')) + (n === 'Mercury' ? TX(' The best chance this season to catch it.', ' Die beste Gelegenheit dieser Saison, ihn zu sehen.') : ''), ds: east ? ds : addDays(ds, -1) });
      }
      e0 = e1; e1 = e2;
    }
  }
  await tick(); if (gen !== EV.gen) return;
  // pairs, night by night
  const nights = [], d0 = nightOf(t0);
  for (let j = 0; j < 366; j++) {
    const ds = addDays(d0, j), sc = nightScan(ds), best = new Map();
    for (const s of sc) for (let a = 0; a < s.objs.length; a++) for (let b = a + 1; b < s.objs.length; b++) {
      const A = s.objs[a], Bo = s.objs[b], lim = pairLimit(A, Bo); if (!lim || A.alt < 6 || Bo.alt < 6 || (Bo.m > 2.2 && !Bo.star) || A.m > 2.2) continue; // the named stars always count
      if (s.sun > -6 && !(A.m < -3 || Bo.m < -1.5)) continue; // twilight: only with the moon, Venus or Jupiter
      const d = sepDeg(A.alt, A.az, Bo.alt, Bo.az), key = A.n + '|' + Bo.n, o = best.get(key);
      if (!o || d < o.d) best.set(key, { d, t: s.t, A, B: Bo, lim });
    }
    nights.push({ ds, best });
    if (j % 30 === 29) { await tick(); if (gen !== EV.gen) return; }
  }
  const keys = new Set(); nights.forEach((n) => n.best.forEach((_, k) => keys.add(k)));
  for (const k of keys) for (let j = 0; j < nights.length; j++) {
    const o = nights[j].best.get(k); if (!o || o.d > o.lim) continue;
    const prev = j > 0 && nights[j - 1].best.get(k), next = j + 1 < nights.length && nights[j + 1].best.get(k);
    if ((prev && prev.d < o.d) || (next && next.d <= o.d)) continue; // keep the closest night only
    const moon = o.A.n === 'moon', near = o.d < 0.6;
    list.push({ t: o.t, kind: !moon && near ? 'pair-close' : '', body: 'moon', icon: '✦', title: moon ? TX('Moon near ', 'Mond bei ') + plName(o.B.n) : plName(o.A.n) + TX(' meets ', ' trifft ') + plName(o.B.n),
      desc: (GER ? 'Um ' + hmB(o.t) + (moon ? (near ? ' zieht der Mond dicht an ' + plName(o.B.n) + ' vorbei' : ' steht der Mond ' + nf(o.d, 1) + '° neben ' + plName(o.B.n)) : ' stehen ' + plName(o.A.n) + ' und ' + plName(o.B.n) + ' nur ' + nf(o.d, 1) + '° auseinander')
        : (moon ? (near ? 'The moon passes right by ' + o.B.n : 'The moon ' + o.d.toFixed(1) + '° from ' + o.B.n) : o.A.n + ' and ' + o.B.n + ' ' + o.d.toFixed(1) + '° apart') + ' at ' + hmB(o.t)) + ', ' + where((o.A.alt + o.B.alt) / 2, (o.A.az + (wrap180(o.B.az - o.A.az)) / 2 + 360) % 360) + '.', ds: nights[j].ds });
  }
  // meteor showers: [name, month, night of, ZHR, radiant RA, Dec (deg), population index]
  const SHOWERS = [['Quadrantids', 1, 3, 110, 230, 49, 2.1], ['Lyrids', 4, 21, 18, 271, 34, 2.1], ['Perseids', 8, 12, 100, 48, 58, 2.2], ['Orionids', 10, 20, 20, 95, 16, 2.5], ['Leonids', 11, 16, 15, 152, 22, 2.5], ['Geminids', 12, 13, 150, 112, 33, 2.6], ['Ursids', 12, 21, 10, 217, 76, 3.0]];
  const y0 = +calDay(t0).slice(0, 4);
  for (const y of [y0, y0 + 1]) for (const [name, mo, dd, zhr, ra, de, r] of SHOWERS) {
    const ds = y + '-' + two(mo) + '-' + two(dd), [st, en] = nightWindow(ds); if (en < t0 || st > t1) continue;
    let best = null;
    for (let t = st; t <= en; t += 1800000) { const sg = Astro.sunGeo(t), s = altAz(sg.ra, sg.dec, sg.gast); if (s.alt > -12) continue;
      const rad = altAz(ra * RADc, de * RADc, sg.gast); if (rad.alt < 10) continue;
      const mp = Astro.moonPos(t, BER.lat, BER.lon), mf = mp.alt > 0 ? Astro.phase(t).frac : 0, lm = 4.2 - 1.2 * mf; // a dark corner of a city park; moonlight hides the faint ones
      const rate = zhr * Math.sin(rad.alt * RADc) * Math.pow(r, lm - 6.5); if (!best || rate > best.rate) best = { t, rate, rad, mf }; }
    if (!best || best.rate < 2) continue;
    list.push({ t: best.t, body: 'moon', icon: '☄', title: GER ? name.replace(/ids$/, 'iden') + ' (Sternschnuppen)' : name + ' meteor shower', desc: TX('Peak night. From a dark corner of a park, perhaps ', 'Nacht des Maximums. Aus einer dunklen Ecke eines Parks vielleicht ') + Math.max(1, Math.round(best.rate)) + TX(' an hour around ', ' pro Stunde gegen ') + hmB(best.t) + TX(', the bright ones only; look ', ', nur die hellen; schau ') + (best.rad.alt > 60 ? TX('up, anywhere', 'nach oben, egal wohin') : TX('towards the ', 'Richtung ') + compass(best.rad.az) + TX(', about halfway up', ', etwa auf halbe Höhe')) + '.' + (best.mf > 0.5 ? TX(' The bright moon washes out many.', ' Der helle Mond überstrahlt viele.') : best.mf > 0 ? '' : TX(' No moon in the way.', ' Kein Mond stört.')), ds });
  }
  list.sort((a, b) => a.t - b.t);
  const hist = await eventHistory(t0, gen); if (gen !== EV.gen) return;
  for (const e of list) if (RARE.has(e.kind)) { // how often, and when it last happened (in the past 20 years, or earlier in this list)
    const h = hist[e.kind] || [], before = list.filter((x) => x.kind === e.kind && x.t < e.t).pop(), n = h.length;
    e.rare = { n, prev: h.length ? Math.max(...h) : null, prevDs: before ? before.ds : null, local: /^(lunar|solar)/.test(e.kind), hist: e.kind in hist,
      badge: !(e.kind in hist) || !n || HIST_Y / n >= 1.5 }; // highlighted only when it really is rare: about every 1½ years or less often
  }
  EV.list = list.filter((e) => e.t >= t0 && e.t <= t1); renderEvents(); renderNights();
}
// Rarer events: eclipses seen from Berlin, supermoons, Mars at opposition (every 26 months or so) and two planets
// passing very close. Each gets how often it happens and when the last one was, from the same kind of event over the
// past 20 years (eclipses as seen from Berlin); those that come about every 1½ years or less often are highlighted as
// rare (supermoons, about twice a year, are not). Close planet pairs have no history and always count as rare.
const RARE = new Set(['lunar-total', 'lunar-partial', 'lunar-pen', 'solar', 'supermoon', 'opp-Mars', 'pair-close']), HIST_Y = 20;
async function eventHistory(t0, gen) {
  const h = {}, add = (k, t) => h[k].push(t), from = t0 - HIST_Y * 365.25 * 24 * HR;
  for (const k of RARE) if (k !== 'pair-close') h[k] = [];
  const sunLam = (t) => Astro.sunGeo(t).lam, mLam = (t) => Astro.moonGeo(t).lam, mars = (t) => Astro.planets(t).find((p) => p.n === 'Mars');
  // in 730-day pieces (a whole number of both scan steps, so no crossing falls between two), letting the page breathe
  for (let a = from; a < t0; a += 730 * 24 * HR) {
    const b = Math.min(t0, a + 730 * 24 * HR);
    for (const t of crossings((t) => wrap180(mLam(t) - sunLam(t) - 180), a, b, 6 * HR)) { // full moons
      const e = lunarEclipse(t); if (e) add(e.kind, e.t); if (Astro.moonGeo(t).dist < 360000) add('supermoon', t); }
    for (const t of crossings((t) => wrap180(mLam(t) - sunLam(t)), a, b, 6 * HR)) { // new moons: only those close enough to the sun for an eclipse anywhere
      const m = Astro.moonGeo(t), s = Astro.sunGeo(t), d = Math.acos(Math.max(-1, Math.min(1, Math.sin(m.dec) * Math.sin(s.dec) + Math.cos(m.dec) * Math.cos(s.dec) * Math.cos(m.ra - s.ra)))) / RADc;
      if (d < 1.7) { const e = solarEclipse(t); if (e) add('solar', e.t); } }
    for (const t of crossings((t) => -wrap180(mars(t).lam - sunLam(t) - 180), a, b, 48 * HR)) add('opp-Mars', t);
    await tick(); if (gen !== EV.gen) return h;
  }
  return h;
}
// "About every 3 years from Berlin · last one 5 years ago"
function rareLine(e) {
  const r = e.rare; if (!r || !r.hist) return '';
  const per = r.n ? HIST_Y / r.n : Infinity, yrs = Math.round(per);
  const often = !r.n ? (r.local ? TX('None seen from Berlin in the past ' + HIST_Y + ' years', 'In den letzten ' + HIST_Y + ' Jahren von Berlin aus keine') : TX('None in the past ' + HIST_Y + ' years', 'In den letzten ' + HIST_Y + ' Jahren keine'))
    : (per < 0.75 ? TX('About ' + Math.round(1 / per) + ' a year', 'Etwa ' + Math.round(1 / per) + '-mal im Jahr') : per < 1.5 ? TX('About once a year', 'Etwa einmal im Jahr') : TX('About every ' + yrs + ' years', 'Etwa alle ' + yrs + ' Jahre')) + (r.local ? TX(' from Berlin', ' von Berlin aus') : '');
  let last = '';
  if (r.prevDs) last = TX('the one before on ', 'das vorige am ') + fmtDay(r.prevDs);
  else if (r.prev != null) {
    const days = (Date.now() - r.prev) / 864e5, mo = Math.round(days / 30.44), n = days < 60 ? Math.max(1, Math.round(days / 7)) : mo < 18 ? mo : Math.round(days / 365.25);
    const unit = days < 60 ? TX(n === 1 ? ' week' : ' weeks', n === 1 ? ' Woche' : ' Wochen') : mo < 18 ? TX(n === 1 ? ' month' : ' months', n === 1 ? ' Monat' : ' Monaten') : TX(' years', ' Jahren');
    last = GER ? 'zuletzt vor ' + n + unit : 'last one ' + n + unit + ' ago';
  }
  return often + (last ? ' · ' + last : '');
}
// the night's moon track for central Berlin (used before any search)
function trackFor0(ds) { const [st, en] = nightWindow(ds); return Core.makeTrack(Astro, st, en, 5, BER.lat, BER.lon, 'moon'); }
function renderEvents() {
  const el = $('events'); if (!el) return;
  if (!EV.list) { el.innerHTML = '<span class="muted">' + TX('Working out the coming year …', 'Berechne das kommende Jahr …') + '</span>'; return; }
  const all = EV.list.filter((e) => e.body === S.body);
  const now = Date.now(), soon = all.some((e) => e.t > now - 6 * HR && e.t < now + 48 * HR); // a dot on the Events tab: something tonight or in the next two days
  $('evDot').classList.toggle('hide', !soon); if (soon) $('tb-events').setAttribute('aria-label', TX('Events: one coming up soon', 'Ereignisse: bald eines')); else $('tb-events').removeAttribute('aria-label');
  const month = (e) => new Date(e.t).toLocaleDateString(LOCALE, { month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' }); let last = '';
  el.innerHTML = all.length ? all.map((e) => { const c = cloudAt(e.t), m = month(e), head = m !== last ? '<div class="evm">' + m + '</div>' : ''; last = m; // the whole year, by month
    return head + '<div class="it ev' + (e.rare && e.rare.badge ? ' rare' : '') + '" data-k="' + EV.list.indexOf(e) + '"><span class="evi">' + e.icon + '</span><span class="evt"><b>' + fmtDay(e.ds, true) + '</b> ' + esc(e.title) + (e.rare && e.rare.badge ? ' <span class="rb">' + TX('Rare', 'Selten') + '</span>' : '') + '<div class="muted">' + esc(e.desc) + '</div>' + ((f) => (f ? '<div class="evf">' + f + '</div>' : ''))(rareLine(e)) + '</span>' + (c ? '<span class="sz" title="' + TX('cloud forecast', 'Wolkenvorhersage') + '">' + ico('cloud') + Math.round(c.c) + '%</span>' : '') + '</div>'; }).join('')
    : '<span class="muted">' + TX('Nothing special in the next year.', 'Im nächsten Jahr nichts Besonderes.') + '</span>';
  el.querySelectorAll('.it').forEach((d) => d.onclick = () => jumpTo(EV.list[+d.dataset.k]));
}
// show the event's moment everywhere: mode, date, time on the timeline
function jumpTo(e) {
  if (S.body !== e.body) setBody(e.body);
  S.date = e.ds; $('date').value = e.ds; dateLabel();
  S.tIdx = -1; if (S.hor) refreshNight(); else refreshMoon();
  S.tIdx = Math.max(0, Math.min(S.track.n - 1, Math.round((e.t - S.track.t[0]) / (S.track.stepMin * 60000)))); renderTime(); renderTop();
  showTab('map'); $('mapCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function eventsOn(ds) { return EV.list ? EV.list.filter((e) => e.ds === ds && e.body === S.body) : []; }

