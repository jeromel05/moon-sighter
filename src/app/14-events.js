// ---------- sky events ----------
// Worked out on the device for the place (PLACE: central Berlin for now) over the coming year: full moons and supermoons,
// lunar eclipses and solar eclipses as seen from there, the moon or planets close together, oppositions and elongations, meteor showers,
// solstices and equinoxes. Each event has a moment to jump to, and is shown in moon or sun mode.
const HR = 3600000;
const EV = { list: null, gen: 0, hor: null, hv: undefined, waiting: false };
// The hills and mountains seen from the place (16-terrain.js): an eclipse, a planet or a pair low behind them is not
// listed, the full moon's time is when it clears them, and the solstices say when the sun is over them.
const evHz = (az) => (EV.hor ? EV.hor[((Math.floor(az / BIN) % NB) + NB) % NB] : 0);
const hilly = (az) => evHz(az) >= 0.5; // hills worth naming (around Berlin, at most 0.4°: none)
// the place's terrain has changed (worked out, turned off, or fetched after all): the events again, unless they wait for it
function eventsTerrain() { if (EV.waiting || EV.hv === undefined || EV.hv === TERR.phVer) return; EV.list = null; renderEvents(); computeEvents(); }
// the place's horizon, once worked out (waiting at most 8 s; without it the events take the horizon as flat)
async function placeTerrain() {
  const end = Date.now() + 8000;
  while (TERR.on && !placeDone() && Date.now() < end) {
    try { await Promise.race([terrainSoon(), new Promise((r) => setTimeout(r, Math.max(0, end - Date.now())))]); } catch (e) { return; } // (a failed update: the events go on, flat)
    if (!placeDone()) await new Promise((r) => setTimeout(r, 50)); // (never a tight loop)
  }
}
const wrap180 = (a) => ((a % 360) + 540) % 360 - 180;
const sepDeg = (a1, z1, a2, z2) => Math.acos(Math.max(-1, Math.min(1, Math.sin(a1 * RADc) * Math.sin(a2 * RADc) + Math.cos(a1 * RADc) * Math.cos(a2 * RADc) * Math.cos((z1 - z2) * RADc)))) / RADc;
function altAz(ra, dec, gast) { // true altitude and azimuth (deg) at the place
  const phi = PLACE.lat * RADc, H = (gast + PLACE.lon) * RADc - ra, sa = Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H);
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
// The moon's distance ahead of the sun along the ecliptic (deg, not wrapped). Full and new moons are searched for on the same
// grid of moments, so each is worked out once and kept (a new function per stretch of time, so it does not pile up).
const elongation = () => { const seen = new Map(); return (t) => { let v = seen.get(t); if (v === undefined) seen.set(t, v = Astro.moonGeo(t).lam - Astro.sunGeo(t).lam); return v; }; };
function minimize(fn, a, b) { const g = 0.381966; let x1 = a + g * (b - a), x2 = b - g * (b - a), f1 = fn(x1), f2 = fn(x2);
  for (let k = 0; k < 40; k++) { if (f1 < f2) { b = x2; x2 = x1; f2 = f1; x1 = a + g * (b - a); f1 = fn(x1); } else { a = x1; x1 = x2; f1 = f2; x2 = b - g * (b - a); f2 = fn(x2); } }
  return (a + b) / 2; }
// Where to read more about an event (the "Read more" link on its row, opened in the browser only when tapped):
// Wikipedia in the app's language, and timeanddate for an eclipse (its page has the times and an animation for Berlin).
// Eclipse pages are named after the UTC date of the greatest eclipse; German month names without umlauts ("maerz").
const wiki = (en, de) => (GER ? 'https://de.wikipedia.org/wiki/' + encodeURI(de) : 'https://en.wikipedia.org/wiki/' + encodeURI(en));
const MON_EN = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const MON_DE = ['januar', 'februar', 'maerz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
function eclSrc(kind, t) {
  const d = new Date(t), ymd = d.getUTCFullYear() + '-' + (GER ? MON_DE : MON_EN)[d.getUTCMonth()] + '-' + d.getUTCDate();
  return GER ? 'https://www.timeanddate.de/finsternis/' + (kind === 'lunar' ? 'mond' : 'sonne') + '/' + ymd : 'https://www.timeanddate.com/eclipse/' + kind + '/' + ymd;
}
const srcName = (u) => (/wikipedia/.test(u) ? 'Wikipedia' : 'timeanddate.com');
const hmB = (t) => Core.fmtHM(t), where = (alt, az) => (alt < 12 ? TX('low in the ', 'tief im ') : Math.round(alt) + TX('° high in the ', '° hoch im ')) + compass(az);
// Lunar eclipse around full moon tF (Meeus ch. 54 shadow radii, 2 % atmosphere enlargement). Times of the umbral phase, visibility from the place.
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
  let best = null; for (let t = span[0]; t <= span[1]; t += 300000) { const p = Astro.moonPos(t, PLACE.lat, PLACE.lon); if (p.alt > evHz(p.az) + 1 && (!best || Math.abs(t - tm) < Math.abs(best.t - tm))) best = { t, alt: p.alt, az: p.az }; }
  if (!best) return null; // the moon is below the horizon (or behind the hills) there throughout
  const p0 = Astro.moonPos(span[0], PLACE.lat, PLACE.lon), p1 = Astro.moonPos(span[1], PLACE.lat, PLACE.lon);
  const riseSet = p0.alt < evHz(p0.az) ? (hilly(p0.az) ? TX(' The moon clears the hills during it.', ' Der Mond steigt währenddessen über die Hügel.') : TX(' The moon rises during it.', ' Der Mond geht währenddessen auf.'))
    : p1.alt < evHz(p1.az) ? (hilly(p1.az) ? TX(' The moon goes behind the hills before it ends.', ' Der Mond verschwindet vor dem Ende hinter den Hügeln.') : TX(' The moon sets before it ends.', ' Der Mond geht vor dem Ende unter.')) : '';
  const ds = nightOf(best.t);
  if (tot) return { src: eclSrc('lunar', tm), t: best.t, kind: 'lunar-total', body: 'moon', icon: '🌑', title: TX('Total lunar eclipse', 'Totale Mondfinsternis'), desc: TX('The moon turns copper-red in Earth’s shadow. Totality ', 'Der Mond färbt sich im Erdschatten kupferrot. Totalität ') + hmB(tot[0]) + '–' + hmB(tot[1]) + TX(', partial from ', ', partiell von ') + hmB(part[0]) + TX(' to ', ' bis ') + hmB(part[1]) + '; ' + where(best.alt, best.az) + TX(' at ', ' um ') + hmB(best.t) + '.' + riseSet, ds };
  if (part) return { src: eclSrc('lunar', tm), t: best.t, kind: 'lunar-partial', body: 'moon', icon: '🌑', title: TX('Partial lunar eclipse', 'Partielle Mondfinsternis'), desc: TX('Earth’s shadow covers ', 'Der Erdschatten bedeckt ') + Math.round(umag * 100) + TX('% of the moon’s width at ', '% des Monddurchmessers um ') + hmB(tm) + TX(' (from ', ' (von ') + hmB(part[0]) + TX(' to ', ' bis ') + hmB(part[1]) + '); ' + where(best.alt, best.az) + '.' + riseSet, ds };
  return { src: eclSrc('lunar', tm), t: best.t, kind: 'lunar-pen', body: 'moon', icon: '🌑', title: TX('Penumbral lunar eclipse', 'Halbschatten-Mondfinsternis'), desc: TX('A faint shading on one side of the moon around ', 'Eine schwache Abschattung auf einer Seite des Mondes gegen ') + hmB(tm) + ', ' + where(best.alt, best.az) + '.' + riseSet, ds };
}
// fraction of the sun's disc (radius r1) covered by the moon's (r2) at centre distance d
function overlap(r1, r2, d) {
  if (d >= r1 + r2) return 0; if (d <= Math.abs(r1 - r2)) return Math.min(1, (r2 * r2) / (r1 * r1));
  const a = r1 * r1 * Math.acos((d * d + r1 * r1 - r2 * r2) / (2 * d * r1)) + r2 * r2 * Math.acos((d * d + r2 * r2 - r1 * r1) / (2 * d * r2)) - 0.5 * Math.sqrt((-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2));
  return a / (Math.PI * r1 * r1);
}
// Solar eclipse around new moon tN, as seen from the place (topocentric moon), while the sun is up
function solarEclipse(tN) {
  const at = (t, day) => { const s = Astro.sunPos(t, PLACE.lat, PLACE.lon); if (day && !(s.alt > evHz(s.az))) return null; const m = Astro.moonPos(t, PLACE.lat, PLACE.lon), ss = 0.26656 / s.R, sm = Math.asin(1737.4 / (m.dist - 6378 * Math.sin(m.altTrue * RADc))) / RADc;
    const d = sepDeg(s.altTrue, s.az, m.altTrue, m.az); return { t, s, d, ss, sm, mag: (ss + sm - d) / (2 * ss), up: s.alt > evHz(s.az) }; };
  let best = null, first = null, last = null;
  for (let t = tN - 5 * HR; t <= tN + 5 * HR; t += 120000) { const q = at(t, true); if (!q || q.mag <= 0) continue; if (!first) first = q; last = q; if (!best || q.mag > best.mag) best = q; }
  if (!best) return null;
  if (best.t > first.t && best.t < last.t) { const tb = minimize((t) => at(t).d, best.t - 120000, best.t + 120000), q = at(tb); if (q.up && q.mag > best.mag) best = q; }
  const full = best.d <= Math.abs(best.sm - best.ss), total = full && best.sm >= best.ss; // the moon wholly over the sun, or wholly inside it (a ring of sun left)
  const cov = 100 * overlap(best.ss, best.sm, best.d), pct = total ? 100 : Math.min(99, Math.round(cov)); // (99.7% is not total)
  if (pct < 1) return null;
  const edge = last === best ? (hilly(last.s.az) ? TX(' The sun goes behind the hills while still eclipsed.', ' Die Sonne verschwindet noch verfinstert hinter den Hügeln.') : TX(' The sun sets while still eclipsed.', ' Die Sonne geht noch verfinstert unter.'))
    : first === best ? (hilly(first.s.az) ? TX(' The sun clears the hills already eclipsed.', ' Die Sonne steigt schon verfinstert über die Hügel.') : TX(' The sun rises already eclipsed.', ' Die Sonne geht schon verfinstert auf.')) : '';
  return { src: eclSrc('solar', best.t), t: best.t, kind: 'solar', body: 'sun', icon: '◐', title: total ? TX('Total solar eclipse', 'Totale Sonnenfinsternis') : full ? TX('Annular solar eclipse', 'Ringförmige Sonnenfinsternis') : TX('Partial solar eclipse', 'Partielle Sonnenfinsternis'), desc: TX('The moon covers ', 'Der Mond bedeckt ') + pct + TX('% of the sun at ', '% der Sonne um ') + hmB(best.t) + ', ' + where(best.s.alt, best.s.az) + TX(' (from ', ' (von ') + hmB(first.t) + TX(' to ', ' bis ') + hmB(last.t) + ').' + edge + TX(' Never look at the sun without eclipse glasses.', ' Schau nie ohne Finsternisbrille in die Sonne.'), ds: calDay(best.t) };
}
// close pairs of the moon, planets and bright stars on each night, while both are well up in a dark sky
const PAIRSTARS = ['Regulus', 'Spica', 'Antares', 'Aldebaran', 'Alcyone']; let pairSky = null; // (with each one's place in the sky)
function nightScan(ds) {
  const [st, en] = nightWindow(ds, PLACE.lat, PLACE.lon), out = [];
  if (!pairSky) pairSky = PAIRSTARS.map((nm) => [nm, SKYCAT.stars.find((x) => x.n === nm)]);
  for (let t = st; t <= en; t += 900000) {
    const sg = Astro.sunGeo(t), sun = altAz(sg.ra, sg.dec, sg.gast); if (sun.alt > -5) continue;
    const mp = Astro.moonPos(t, PLACE.lat, PLACE.lon), objs = [{ n: 'moon', alt: mp.altTrue, az: mp.az, m: -12 }];
    for (const p of Astro.planets(t)) objs.push(Object.assign(altAz(p.ra, p.dec, sg.gast), { n: p.n, m: p.m }));
    for (const [nm, s] of pairSky) { objs.push(Object.assign(altAz(s.ra, s.de, sg.gast), { n: nm === 'Alcyone' ? 'the Pleiades' : nm, m: s.m, star: true })); }
    out.push({ t, sun: sun.alt, objs });
  }
  return out;
}
function pairLimit(a, b) { // how close counts as worth a look (deg)
  if (a.n === 'moon') return b.star ? 2 : (b.n === 'Venus' || b.n === 'Jupiter') ? 4 : 2.5;
  if (a.star && b.star) return 0;
  if (a.star || b.star) return (a.n === 'the Pleiades' || b.n === 'the Pleiades') ? 2 : 1.5; // a planet by a bright star, or among the Pleiades (a cluster about 1° wide)
  return 2.5;
}
async function computeEvents() {
  const gen = ++EV.gen; EV.waiting = true;
  try { await placeTerrain(); } finally { if (gen === EV.gen) EV.waiting = false; }
  if (gen !== EV.gen) return;
  EV.hor = placeHor(); EV.hv = TERR.phVer;
  const now = Date.now(), t0 = now - 12 * HR, t1 = now + 366 * 24 * HR, list = [];
  const sunLam = (t) => Astro.sunGeo(t).lam, ahead = elongation();
  // full moons (supermoons) and lunar eclipses; new moons and solar eclipses
  for (const t of crossings((t) => wrap180(ahead(t) - 180), t0, t1, 6 * HR)) {
    const e = lunarEclipse(t); if (e) list.push(e);
    const dist = Astro.moonGeo(t).dist, ds = nightOf(t), tr = trackFor0(ds); let rise = -1, top = 0; for (let k = 1; k < tr.n; k++) { if (rise < 0 && tr.alt[k - 1] <= evHz(tr.az[k - 1]) && tr.alt[k] > evHz(tr.az[k])) rise = k; if (tr.alt[k] > tr.alt[top]) top = k; }
    list.push({ src: dist < 360000 ? wiki('Supermoon', 'Supermond') : wiki('Full_moon', 'Vollmond'), t: rise >= 0 ? tr.t[rise] + 1800000 : tr.t[top], kind: dist < 360000 ? 'supermoon' : '', body: 'moon', icon: '🌕', title: dist < 360000 ? TX('Supermoon', 'Supermond') : TX('Full moon', 'Vollmond'), desc: (dist < 360000 ? TX('The full moon close to Earth (', 'Der Vollmond nahe an der Erde (') + Math.round(dist / 1000) + TX('\u00a0000\u00a0km), a little bigger and brighter than usual. ', '.000\u00a0km), etwas größer und heller als sonst. ') : '') + (rise >= 0 ? TX('Rises ', 'Aufgang ') + hmB(tr.t[rise]) + TX(' in the ', ' im ') + compass(tr.az[rise]) + '.' : TX('Up all night, highest at ', 'Die ganze Nacht am Himmel, am höchsten um ') + hmB(tr.t[top]) + '.'), ds });
  }
  await tick(); if (gen !== EV.gen) return;
  for (const t of crossings((t) => wrap180(ahead(t)), t0, t1, 6 * HR)) {
    const e = solarEclipse(t); if (e) list.push(e);
    const ds = calDay(t), [y, m, d] = ds.split('-').map(Number); // no moonlight for a few nights around new moon
    list.push({ src: wiki('New_moon', 'Neumond'), t: Core.localToUTC(y, m, d, 22, 0), body: 'moon', icon: '✧', title: TX('New moon: dark nights', 'Neumond: dunkle Nächte'), desc: TX('From ', 'Vom ') + fmtDay(addDays(ds, -2)) + TX(' to ', ' bis ') + fmtDay(addDays(ds, 2)) + TX(' the moon is out of the way: the darkest nights of the month, best for stars and faint meteors.', ' stört der Mond nicht: die dunkelsten Nächte des Monats, am besten für Sterne und schwache Sternschnuppen.'), ds });
  }
  // solstices and equinoxes
  const EQX = TX('Day and night are about equal. The sun rises due east and sets due west, so east–west streets line up with sunrise and sunset.', 'Tag und Nacht sind etwa gleich lang. Die Sonne geht genau im Osten auf und im Westen unter, daher liegen Ost-West-Straßen in einer Linie mit Sonnenauf- und -untergang.');
  const EQS = wiki('Equinox', 'Äquinoktium'), SPRING = [TX('Spring equinox', 'Frühlingsanfang'), EQX, EQS], AUTUMN = [TX('Autumn equinox', 'Herbstanfang'), EQX, EQS];
  const LONG = [TX('Longest day', 'Längster Tag'), '', wiki('Summer_solstice', 'Sommersonnenwende')], SHORT = [TX('Shortest day', 'Kürzester Tag'), '', wiki('Winter_solstice', 'Wintersonnenwende')];
  const SEAS = (south() ? [AUTUMN, SHORT, SPRING, LONG] : [SPRING, LONG, AUTUMN, SHORT]).map((x, i) => [i * 90, ...x]); // the seasons are the other way round in the south
  for (const [L, title, txt, src] of SEAS) for (const t of crossings((t) => wrap180(sunLam(t) - L), t0, t1, 24 * HR)) {
    const ds = calDay(t), [y, m, d] = ds.split('-').map(Number), d0 = Core.localToUTC(y, m, d, 0, 0); let a = -1, b = -1, ha = -1, hb = -1, hi = -90, lo = 90, th = 0;
    for (let k = 0; k <= 288; k++) { const tt = d0 + k * 300000, p = Astro.sunPos(tt, PLACE.lat, PLACE.lon); if (p.alt > -0.27) { if (a < 0) a = tt; b = tt; } if (p.alt > evHz(p.az) - 0.27) { if (ha < 0) ha = tt; hb = tt; } if (p.alt > hi) { hi = p.alt; th = tt; } if (p.alt < lo) lo = p.alt; }
    // over the hills, when that is 5 minutes or more after sunrise or before sunset
    const hills = !EV.hor || a < 0 || (a === d0 && b === d0 + 288 * 300000) ? '' : ha < 0 ? TX(' Behind the hills all day.', ' Den ganzen Tag hinter den Hügeln.')
      : ha - a >= 300000 || b - hb >= 300000 ? TX(' Over the hills from ', ' Über den Hügeln von ') + hmB(ha) + TX(' to ', ' bis ') + hmB(hb) + '.' : '';
    list.push({ src, t: th, body: 'sun', icon: '☀', title, desc: txt || (a < 0 ? TX('The sun stays below the horizon all day: the polar night.', 'Die Sonne bleibt den ganzen Tag unter dem Horizont: Polarnacht.')
      : a === d0 && b === d0 + 288 * 300000 ? TX('The sun does not set: daylight all day and all night, the sun between ', 'Die Sonne geht nicht unter: Tag und Nacht hell, die Sonne zwischen ') + Math.round(lo) + TX('° and ', '° und ') + Math.round(hi) + TX('° high.', '° hoch.')
      : TX('Sunrise ', 'Sonnenaufgang ') + hmB(a) + TX(', sunset ', ', Untergang ') + hmB(b) + ': ' + fmtMin((b - a) / 60000) + TX(' of daylight, and the sun at most ', ' Tageslicht, die Sonne höchstens ') + Math.round(hi) + TX('° high.', '° hoch.')) + hills, ds });
  }
  await tick(); if (gen !== EV.gen) return;
  // planets: oppositions of Mars, Jupiter, Saturn; greatest elongations of Mercury and Venus
  const pl = (t, n) => Astro.planets(t, n)[0];
  for (const n of ['Mars', 'Jupiter', 'Saturn']) for (const t of crossings((t) => -wrap180(pl(t, n).lam - sunLam(t) - 180), t0, t1, 48 * HR)) { // retrograde at opposition: the gap shrinks through 180°
    const ds = nightOf(t), sc = nightScan(ds); let hi = null; for (const s of sc) { const o = s.objs.find((x) => x.n === n); if (!hi || o.alt > hi.alt) hi = Object.assign({ t: s.t }, o); }
    if (hi) list.push({ src: wiki('Opposition_(astronomy)', 'Opposition_(Astronomie)'), t: hi.t, kind: 'opp-' + n, body: 'moon', icon: '🪐', title: n + TX(' at opposition', ' in Opposition'), desc: n + TX(' is opposite the sun: up all night and at its brightest (magnitude ', ' steht der Sonne gegenüber: die ganze Nacht sichtbar und so hell wie sonst nicht (Helligkeit ') + nf(pl(t, n).m, 1) + TX('), highest around ', '), am höchsten gegen ') + hmB(hi.t) + ', ' + where(hi.alt, hi.az) + '.', ds });
  }
  for (const n of ['Mercury', 'Venus']) {
    const el = (t) => { const p = pl(t, n), s = Astro.sunGeo(t); return Math.acos(Math.max(-1, Math.min(1, Math.sin(p.dec) * Math.sin(s.dec) + Math.cos(p.dec) * Math.cos(s.dec) * Math.cos(p.ra - s.ra)))) / RADc; };
    let e0 = el(t0 - 24 * HR), e1 = el(t0);
    for (let t = t0 + 24 * HR; t <= t1; t += 24 * HR) {
      const e2 = el(t);
      if (e1 > e0 && e1 >= e2) { const tm = t - 24 * HR, east = wrap180(pl(tm, n).lam - sunLam(tm)) > 0, ds = calDay(tm), [y, m, d] = ds.split('-').map(Number), d0 = Core.localToUTC(y, m, d, 0, 0);
        let when = null; // the planet when the sun is 6° below the horizon (dusk or dawn)
        for (let k = 0; k <= 288; k++) { const tt = d0 + k * 300000, sg = Astro.sunGeo(tt), s = altAz(sg.ra, sg.dec, sg.gast); if (s.alt < -6 && ((east && k > 144) || (!east && k < 144))) { const p = pl(tt, n); when = Object.assign({ t: tt }, altAz(p.ra, p.dec, sg.gast)); if (!east) continue; break; } }
        if (when && when.alt - evHz(when.az) > (n === 'Mercury' ? 5 : 3)) list.push({ src: wiki('Elongation_(astronomy)', 'Elongation_(Astronomie)'), t: when.t, body: 'moon', icon: '🪐', title: plName(n) + (east ? TX(' in the evening sky', ' am Abendhimmel') : TX(' in the morning sky', ' am Morgenhimmel')), desc: plName(n) + TX(' is at its farthest from the sun (', ' steht am weitesten von der Sonne entfernt (') + Math.round(e1) + '°): ' + where(when.alt, when.az) + TX(' at ', ' um ') + hmB(when.t) + (east ? TX(', after sunset.', ', nach Sonnenuntergang.') : TX(', before sunrise.', ', vor Sonnenaufgang.')) + (n === 'Mercury' ? TX(' The best chance this season to catch it.', ' Die beste Gelegenheit dieser Saison, ihn zu sehen.') : ''), ds: east ? ds : addDays(ds, -1) });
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
      const A = s.objs[a], Bo = s.objs[b], lim = pairLimit(A, Bo); if (!lim || A.alt - evHz(A.az) < 6 || Bo.alt - evHz(Bo.az) < 6 || (Bo.m > 2.2 && !Bo.star) || A.m > 2.2) continue; // the named stars always count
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
    const moon = o.A.n === 'moon', star = !moon && !!o.B.star, near = o.d < 0.6, A = plName(o.A.n), B = plName(o.B.n), d = GER ? nf(o.d, 1) : o.d.toFixed(1); // star: a planet by a bright star
    const src = /Pleiades/.test(o.B.n) ? wiki('Pleiades', 'Plejaden') : wiki('Conjunction_(astronomy)', 'Konjunktion_(Astronomie)');
    const title = moon ? TX('Moon near ', 'Mond bei ') + B : star ? A + TX(' near ', ' bei ') + B : A + TX(' meets ', ' trifft ') + B;
    const what = GER ? (moon ? (near ? ' zieht der Mond dicht an ' + B + ' vorbei' : ' steht der Mond ' + d + '° neben ' + B) : star ? ' steht ' + A + ' nur ' + d + '° neben ' + B : ' stehen ' + A + ' und ' + B + ' nur ' + d + '° auseinander')
      : (moon ? (near ? 'The moon passes right by ' + B : 'The moon ' + d + '° from ' + B) : star ? A + ' ' + d + '° from ' + B : A + ' and ' + B + ' ' + d + '° apart');
    list.push({ src, t: o.t, kind: !moon && !star && near ? 'pair-close' : '', body: 'moon', icon: '✦', title,
      desc: (GER ? 'Um ' + hmB(o.t) + what : what + ' at ' + hmB(o.t)) + ', ' + where((o.A.alt + o.B.alt) / 2, (o.A.az + (wrap180(o.B.az - o.A.az)) / 2 + 360) % 360) + '.', ds: nights[j].ds });
  }
  // meteor showers (SHOWERS, showerRate: below)
  const y0 = +calDay(t0).slice(0, 4);
  for (const y of [y0, y0 + 1]) for (const [name, mo, dd, zhr, ra, de, r] of SHOWERS) {
    const ds = y + '-' + two(mo) + '-' + two(dd), [st, en] = nightWindow(ds, PLACE.lat, PLACE.lon); if (en < t0 || st > t1) continue;
    let best = null;
    for (let t = st; t <= en; t += 1800000) { const q = showerRate([name, mo, dd, zhr, ra, de, r], t); if (q && (!best || q.rate > best.rate)) best = q; }
    if (!best || best.rate < 2) continue;
    list.push({ src: wiki(name, name.replace(/ids$/, 'iden')), kind: 'shower', shower: showerName(name), t: best.t, body: 'moon', icon: '☄', title: GER ? name.replace(/ids$/, 'iden') + ' (Sternschnuppen)' : name + ' meteor shower', desc: (skyClass() === 'city' ? TX('Peak night. From a dark corner of a park, perhaps ', 'Nacht des Maximums. Aus einer dunklen Ecke eines Parks vielleicht ') : TX('Peak night. Away from lights, perhaps ', 'Nacht des Maximums. Abseits von Lichtern vielleicht ')) + Math.max(1, Math.round(best.rate)) + TX(' an hour around ', ' pro Stunde gegen ') + hmB(best.t) + TX(', the bright ones only; look ', ', nur die hellen; schau ') + (best.rad.alt > 60 ? TX('up, anywhere', 'nach oben, egal wohin') : TX('towards the ', 'Richtung ') + compass(best.rad.az) + TX(', about halfway up', ', etwa auf halbe Höhe')) + '.' + (best.mf > 0.5 ? TX(' The bright moon washes out many.', ' Der helle Mond überstrahlt viele.') : best.mf > 0 ? '' : TX(' No moon in the way.', ' Kein Mond stört.')), ds });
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
// Meteor showers: [name, month, night of the peak, ZHR, radiant RA, Dec (deg), population index]
const SHOWERS = [['Quadrantids', 1, 3, 110, 230, 49, 2.1], ['Lyrids', 4, 21, 18, 271, 34, 2.1], ['Perseids', 8, 12, 100, 48, 58, 2.2], ['Orionids', 10, 20, 20, 95, 16, 2.5], ['Leonids', 11, 16, 15, 152, 22, 2.5], ['Geminids', 12, 13, 150, 112, 33, 2.6], ['Ursids', 12, 21, 10, 217, 76, 3.0]];
const showerName = (n) => (GER ? n.replace(/ids$/, 'iden') : n);
// How many meteors an hour someone sees at moment t: in a city from a dark corner of a park (limiting magnitude about 4.2),
// more under a darker sky (skyLim, 16-place.js), fewer with the moon up, on the peak night; null while the sky is not dark (sun above -12°) or the radiant is under 10°
function showerRate(sh, t) {
  const [, , , zhr, ra, de, r] = sh, sg = Astro.sunGeo(t), s = altAz(sg.ra, sg.dec, sg.gast); if (s.alt > -12) return null;
  const rad = altAz(ra * RADc, de * RADc, sg.gast); if (rad.alt < 10) return null;
  const mp = Astro.moonPos(t, PLACE.lat, PLACE.lon), mf = mp.alt > 0 ? Astro.phase(t).frac : 0, M = skyLim().meteors, lm = M - 1.2 * mf - Math.max(0, M - 5) * mf; // moonlight hides the faint ones (more of them under a dark sky)
  return { t, rate: zhr * Math.sin(rad.alt * RADc) * Math.pow(r, lm - 6.5), rad, mf };
}
// The showers active on the night of a track (its peak night, or up to two nights either side, at 40% less per night away),
// with the rate at each step and the best step: the timeline marks them. Worked out once per track; none in sun mode.
function meteorsFor(tr, ds) {
  if (isSun() || !tr) return []; if (tr._met && tr._met.ds === ds) return tr._met.list;
  const y = +ds.slice(0, 4), list = [];
  for (const sh of SHOWERS) for (const yy of [y - 1, y, y + 1]) {
    const dd = Math.round((Date.parse(ds) - Date.parse(yy + '-' + two(sh[1]) + '-' + two(sh[2]))) / 864e5); if (Math.abs(dd) > 2) continue;
    const f = Math.pow(0.6, Math.abs(dd)), rates = new Float32Array(tr.n); let kBest = -1;
    for (let k = 0; k < tr.n; k++) { const q = showerRate(sh, tr.t[k]); rates[k] = q ? q.rate * f : 0; if (rates[k] > (kBest < 0 ? 0 : rates[kBest])) kBest = k; }
    if (kBest >= 0 && rates[kBest] >= 2) list.push({ name: showerName(sh[0]), rates, kBest, max: rates[kBest], peak: dd === 0 });
  }
  tr._met = { ds, list }; return list;
}
// Rarer events: eclipses seen from the place, supermoons, Mars at opposition (every 26 months or so) and two planets
// passing very close. Each gets how often it happens and when the last one was, from the same kind of event over the
// past 20 years (eclipses as seen from the place); those that come about every 1½ years or less often are highlighted as
// rare (supermoons, about twice a year, are not). Close planet pairs have no history and always count as rare.
const RARE = new Set(['lunar-total', 'lunar-partial', 'lunar-pen', 'solar', 'supermoon', 'opp-Mars', 'pair-close']), HIST_Y = 20;
async function eventHistory(t0, gen) {
  const h = {}, add = (k, t) => h[k].push(t), from = t0 - HIST_Y * 365.25 * 24 * HR;
  for (const k of RARE) if (k !== 'pair-close') h[k] = [];
  const sunLam = (t) => Astro.sunGeo(t).lam, mars = (t) => Astro.planets(t, 'Mars')[0];
  // in 730-day pieces (a whole number of both scan steps, so no crossing falls between two), letting the page breathe
  for (let a = from; a < t0; a += 730 * 24 * HR) {
    const b = Math.min(t0, a + 730 * 24 * HR), ahead = elongation();
    for (const t of crossings((t) => wrap180(ahead(t) - 180), a, b, 6 * HR)) { // full moons
      const e = lunarEclipse(t); if (e) add(e.kind, e.t); if (Astro.moonGeo(t).dist < 360000) add('supermoon', t); }
    for (const t of crossings((t) => wrap180(ahead(t)), a, b, 6 * HR)) { // new moons: only those close enough to the sun for an eclipse anywhere
      const m = Astro.moonGeo(t), s = Astro.sunGeo(t), d = Math.acos(Math.max(-1, Math.min(1, Math.sin(m.dec) * Math.sin(s.dec) + Math.cos(m.dec) * Math.cos(s.dec) * Math.cos(m.ra - s.ra)))) / RADc;
      if (d < 1.7) { const e = solarEclipse(t); if (e) add('solar', e.t); } }
    for (const t of crossings((t) => -wrap180(mars(t).lam - sunLam(t) - 180), a, b, 48 * HR)) add('opp-Mars', t);
    await tick(); while (S.busy && gen === EV.gen) await new Promise((r) => setTimeout(r, 100)); // a search goes first
    if (gen !== EV.gen) return h;
  }
  return h;
}
// "About every 3 years from here · last one 5 years ago"
function rareLine(e) {
  const r = e.rare; if (!r || !r.hist) return '';
  const per = r.n ? HIST_Y / r.n : Infinity, yrs = Math.round(per);
  const often = !r.n ? (r.local ? TX('None seen from here in the past ' + HIST_Y + ' years', 'In den letzten ' + HIST_Y + ' Jahren von hier aus keine') : TX('None in the past ' + HIST_Y + ' years', 'In den letzten ' + HIST_Y + ' Jahren keine'))
    : (per < 0.75 ? TX('About ' + Math.round(1 / per) + ' a year', 'Etwa ' + Math.round(1 / per) + '-mal im Jahr') : per < 1.5 ? TX('About once a year', 'Etwa einmal im Jahr') : TX('About every ' + yrs + ' years', 'Etwa alle ' + yrs + ' Jahre')) + (r.local ? TX(' from here', ' von hier aus') : '');
  let last = '';
  if (r.prevDs) last = TX('the one before on ', 'das vorige am ') + fmtDay(r.prevDs);
  else if (r.prev != null) {
    const days = (Date.now() - r.prev) / 864e5, mo = Math.round(days / 30.44), near = days < 13.5, n = near ? Math.max(1, Math.round(days)) : days < 60 ? Math.round(days / 7) : mo < 18 ? mo : Math.round(days / 365.25);
    const unit = near ? TX(n === 1 ? ' day' : ' days', n === 1 ? ' Tag' : ' Tagen') : days < 60 ? TX(' weeks', ' Wochen') : mo < 18 ? TX(n === 1 ? ' month' : ' months', n === 1 ? ' Monat' : ' Monaten') : TX(' years', ' Jahren');
    last = GER ? 'zuletzt vor ' + n + unit : 'last one ' + n + unit + ' ago';
  }
  return often + (last ? ' · ' + last : '');
}
// the night's moon track at the place (used before any search)
function trackFor0(ds) { const [st, en] = nightWindow(ds, PLACE.lat, PLACE.lon); return Core.makeTrack(Astro, st, en, 5, PLACE.lat, PLACE.lon, 'moon'); }
function renderEvents() {
  const el = $('events'); if (!el) return;
  if (!EV.list) { el.innerHTML = '<span class="muted">' + TX('Working out the coming year …', 'Berechne das kommende Jahr …') + '</span>'; return; }
  const all = EV.list.filter((e) => e.body === S.body);
  const now = Date.now(), soon = all.some((e) => e.rare && e.rare.badge && e.t > now - 6 * HR && e.t < now + 7 * 24 * HR); // a dot on the Events tab: a rare event (highlighted in the list) within a week
  $('evDot').classList.toggle('hide', !soon); if (soon) $('tb-events').setAttribute('aria-label', TX('Events: a rare one coming up', 'Ereignisse: bald ein seltenes')); else $('tb-events').removeAttribute('aria-label');
  const mf = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric', timeZone: Core.zone() }), month = (e) => mf.format(new Date(e.t)); let last = '';
  el.innerHTML = all.length ? all.map((e) => { const c = cloudAt(e.t), m = month(e), head = m !== last ? '<div class="evm">' + m + '</div>' : ''; last = m; // the whole year, by month
    // the row: its icon on the left, then a link to a page about the event (Wikipedia, or timeanddate for an eclipse), opened
    // in the browser, with the cloud forecast and a small ↗ on the right. The icon is not part of the link: a meteor
    // shower's icon is a button that plays its shooting stars, the others just bounce when tapped
    const shower = e.kind === 'shower', icon = shower ? '<span class="evi play" role="button" tabindex="0" title="' + TX('Play the shooting stars', 'Sternschnuppen zeigen') + '" aria-label="' + TX('Play the shooting stars', 'Sternschnuppen zeigen') + '">' + evIcon(e.icon) + '</span>' : '<span class="evi" aria-hidden="true">' + evIcon(e.icon) + '</span>';
    const body = '<span class="evt"><b>' + evDay(e) + '</b> ' + esc(e.title) + (e.rare && e.rare.badge ? ' <span class="rb">' + TX('Rare', 'Selten') + '</span>' : '') + '<div class="muted">' + esc(e.desc) + '</div>' + ((f) => (f ? '<div class="evf">' + f + '</div>' : ''))(rareLine(e)) + '</span>' +
      '<span class="evr">' + (c ? '<span class="sz" title="' + TX('cloud forecast', 'Wolkenvorhersage') + '">' + ico('cloud') + Math.round(c.c) + '%</span>' : '') + (e.src ? '<span class="evgo" aria-hidden="true">↗</span>' : '') + '</span>';
    return head + '<div class="it ev' + (e.rare && e.rare.badge ? ' rare' : '') + '" data-k="' + EV.list.indexOf(e) + '">' + icon +
      (e.src ? '<a class="evl" href="' + esc(e.src) + '" target="_blank" rel="noopener" title="' + TX('Read more on ', 'Mehr dazu bei ') + srcName(e.src) + '">' + body + '</a>' : '<span class="evl">' + body + '</span>') + '</div>'; }).join('')
    : '<span class="muted">' + TX('Nothing special in the next year.', 'Im nächsten Jahr nichts Besonderes.') + '</span>';
  el.querySelectorAll('.evi').forEach((x) => x.addEventListener('click', () => {
    const e = EV.list[+x.closest('.it').dataset.k];
    if (e.kind === 'shower') meteors(e, true); else { x.classList.remove('pop'); void x.offsetWidth; x.classList.add('pop'); } // restart the bounce
  }));
}
// ---------- shooting stars ----------
// A meteor shower plays shooting stars over the whole app. Tapping a shower's row opens them as an overlay that stays: the
// screen dims, meteors in their real colours (white, blue, gold, green, pink) stream from the shower's radiant, a burst
// first and then a steady trickle, shedding sparks, now and then a fireball that bursts with a flash; a card says when and
// how many, with a link to read more and Close (or tap anywhere else, or Escape). Opening the Events tab in the days
// before a peak plays a short burst with a small note, which does not stop you doing anything. The animation runs on the
// frames shown, so it waits while the app is hidden.
const MCOL = [[255, 255, 255], [190, 222, 255], [255, 226, 150], [168, 255, 208], [255, 196, 232]];
function meteors(e, stay) {
  const was = document.activeElement, old = $('meteors'); if (old) { if (!stay) return false; old._close(true); } // a burst still playing makes way at once
  const box = document.createElement('div'), cv = document.createElement('canvas'), dpr = Math.min(window.devicePixelRatio || 1, 2);
  box.id = 'meteors'; box.className = 'mtr' + (stay ? ' stay' : ''); cv.setAttribute('aria-hidden', 'true'); box.appendChild(cv);
  let W = 0, H = 0; const fit = () => { W = window.innerWidth; H = window.innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }; fit();
  if (stay && e) {
    const card = document.createElement('div'); card.className = 'mtrcard'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-labelledby', 'mtrT');
    card.innerHTML = '<div class="mtrh"><span class="mtri" aria-hidden="true">' + evIcon('☄') + '</span><div><b id="mtrT">' + esc(e.title) + '</b><div class="muted">' + evDay(e) + '</div></div></div><div class="mtrd">' + esc(e.desc) + '</div>' +
      '<div class="mtrb">' + (e.src ? '<a class="mtrgo" href="' + esc(e.src) + '" target="_blank" rel="noopener">' + TX('Read more on ', 'Mehr dazu bei ') + srcName(e.src) + ' ↗</a>' : '') + '<button type="button" class="mtrx">' + TX('Close', 'Schließen') + '</button></div>';
    box.appendChild(card);
  } else if (e) { // the short burst: a note saying when
    const n = Math.max(0, Math.round((Date.parse(e.ds) - Date.parse(tonightStr())) / 864e5)), note = document.createElement('div'); note.className = 'mtrnote';
    note.innerHTML = evIcon('☄') + ' '; note.append((e.shower || e.title) + (n === 0 ? TX(' tonight', ' heute Nacht') : n === 1 ? TX(' tomorrow night', ' morgen Nacht') : TX(' in ' + n + ' nights', ' in ' + n + ' Nächten')));
    box.appendChild(note);
  }
  document.body.appendChild(box);
  const c = cv.getContext('2d'), rnd = (a, b) => a + (b - a) * Math.random();
  const fx = rnd(0.25, 0.75), RX = () => W * fx, RY = () => (stay ? H * 0.1 : -H * 0.12); // the radiant: every meteor flies away from it
  const sky = stay ? Array.from({ length: 70 }, () => [rnd(0, 1), rnd(0, 1), rnd(0.4, 1.3), rnd(0, 6.3)]) : []; // shares of the screen: a turned phone keeps them
  const ms = [], sparks = []; let t = 0, last = null, flash = 0, nextT = 0, nextFire = stay ? 1100 : 700, done = false, burst = stay ? 16 : 14;
  const launch = (fire) => {
    const a = Math.atan2(rnd(0.15, 1) * H, rnd(-1, 1) * W) + rnd(-0.25, 0.25), d0 = rnd(30, Math.min(W, H) * 0.45);
    const rx = RX(), ry = RY(); ms.push({ x: rx + Math.cos(a) * d0, y: ry + Math.sin(a) * d0, ux: Math.cos(a), uy: Math.sin(a), v: fire ? rnd(0.7, 0.9) : rnd(0.8, 1.5), len: fire ? rnd(240, 320) : rnd(70, 200), life: fire ? rnd(900, 1100) : rnd(380, 760), t0: t, w: fire ? 4.2 : rnd(1.3, 2.4), col: fire ? [255, 236, 190] : MCOL[Math.floor(Math.random() * MCOL.length)], fire });
  };
  const close = (now) => { if (done) return; done = true; document.removeEventListener('keydown', esc1); window.removeEventListener('resize', fit);
    if (now) { box.remove(); return; } box.classList.add('out'); setTimeout(() => box.remove(), 620);
    const f = document.activeElement; if (stay && was && was.focus && was.isConnected && (!f || f === document.body || box.contains(f))) was.focus({ preventScroll: true }); };
  const esc1 = (ev) => { if (ev.key === 'Escape') close(); };
  box._close = close; window.addEventListener('resize', fit);
  if (stay) {
    box.addEventListener('click', (ev) => { if (!ev.target.closest('.mtrcard') || ev.target.closest('.mtrx')) close(); });
    document.addEventListener('keydown', esc1); const x = box.querySelector('.mtrx'); if (x) x.focus({ preventScroll: true });
  }
  const frame = (now) => {
    if (done && !box.isConnected) return;
    if (last != null) t += Math.min(50, now - last); last = now;
    // new meteors: the opening burst, then (staying) a steady stream, and a fireball every few seconds
    if (burst > 0 && t >= nextT) { launch(false); burst--; nextT = t + rnd(60, 170); }
    else if (stay && burst <= 0 && t >= nextT) { launch(false); if (Math.random() < 0.3) launch(false); nextT = t + rnd(140, 420); } // now and then two at once
    if (t >= nextFire) { launch(true); nextFire = stay ? t + rnd(3000, 5000) : Infinity; }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    for (const [sx, sy, r, p] of sky) { const x = sx * W, y = sy * H; c.fillStyle = 'rgba(225,232,255,' + (0.35 + 0.3 * Math.sin(t / 420 + p)).toFixed(2) + ')'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    if (stay) { const rx = RX(), ry = RY(), g = c.createRadialGradient(rx, ry, 0, rx, ry, 26); g.addColorStop(0, 'rgba(230,220,255,' + (0.35 + 0.15 * Math.sin(t / 300)).toFixed(2) + ')'); g.addColorStop(1, 'rgba(230,220,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(rx, ry, 26, 0, 7); c.fill(); }
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (let i = ms.length - 1; i >= 0; i--) {
      const m = ms[i], f = (t - m.t0) / m.life;
      if (f >= 1) { if (m.fire) { flash = 1; for (let k = 0; k < 26; k++) { const a = rnd(0, 6.3), v = rnd(0.05, 0.28); sparks.push({ x: m.hx, y: m.hy, vx: Math.cos(a) * v + m.ux * 0.1, vy: Math.sin(a) * v + m.uy * 0.1, t0: t, life: rnd(500, 1000), col: MCOL[k % MCOL.length], r: rnd(1, 2.2) }); } } ms.splice(i, 1); continue; }
      const run = m.v * (t - m.t0), hx = m.x + m.ux * run, hy = m.y + m.uy * run, tail = m.len * Math.min(1, f * 3), a = Math.sin(Math.PI * Math.min(1, f * 1.15)), col = m.col.join(',');
      m.hx = hx; m.hy = hy;
      const g = c.createLinearGradient(hx - m.ux * tail, hy - m.uy * tail, hx, hy); g.addColorStop(0, 'rgba(' + col + ',0)'); g.addColorStop(1, 'rgba(' + col + ',' + a.toFixed(2) + ')');
      c.strokeStyle = g; c.lineWidth = m.w; c.beginPath(); c.moveTo(hx - m.ux * tail, hy - m.uy * tail); c.lineTo(hx, hy); c.stroke();
      const hr = m.w * (m.fire ? 6 : 4), hg = c.createRadialGradient(hx, hy, 0, hx, hy, hr); hg.addColorStop(0, 'rgba(255,255,255,' + a.toFixed(2) + ')'); hg.addColorStop(0.35, 'rgba(' + col + ',' + (0.6 * a).toFixed(2) + ')'); hg.addColorStop(1, 'rgba(' + col + ',0)');
      c.fillStyle = hg; c.beginPath(); c.arc(hx, hy, hr, 0, 7); c.fill();
      if (sparks.length < 320 && Math.random() < (m.fire ? 0.9 : 0.35)) sparks.push({ x: hx, y: hy, vx: -m.ux * 0.02 + rnd(-0.03, 0.03), vy: -m.uy * 0.02 + rnd(-0.03, 0.03) + 0.01, t0: t, life: rnd(250, 600), col: m.col, r: rnd(0.6, m.fire ? 2 : 1.3) });
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i], f = (t - p.t0) / p.life; if (f >= 1) { sparks.splice(i, 1); continue; }
      const dt = t - p.t0; c.fillStyle = 'rgba(' + p.col.join(',') + ',' + (1 - f).toFixed(2) + ')'; c.beginPath(); c.arc(p.x + p.vx * dt, p.y + p.vy * dt + 0.00004 * dt * dt, p.r, 0, 7); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    if (flash > 0.01) { c.fillStyle = 'rgba(255,244,220,' + (0.16 * flash).toFixed(3) + ')'; c.fillRect(0, 0, W, H); flash *= 0.86; }
    if (!stay && t > 2600 && !ms.length && !sparks.length) { close(); return; } // the short burst is over
    if (!done) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return true;
}
// the Events tab opens: a short burst if a shower peaks within the next three days (or is peaking now), once a day
function meteorsSoon() {
  if (!EV.list || isSun()) return false;
  const now = Date.now(), e = EV.list.find((x) => x.kind === 'shower' && x.t > now - 12 * HR && x.t < now + 3 * 24 * HR); if (!e) return false;
  const key = todayStr() + '|' + e.ds; let seen = ''; try { seen = localStorage.getItem('moonspots-meteors') || ''; } catch (err) { /* show it */ }
  if (seen === key) return false;
  try { localStorage.setItem('moonspots-meteors', key); } catch (err) { /* shown again next time */ }
  return meteors(e, false);
}
// The date an event is listed under. An event belongs to a night (e.ds: the evening it starts, which the map then shows),
// but a moment in the morning must not read as the day before ("Moon near Jupiter at 07:15" on Sunday happens on Monday):
// it is listed under its own date; the small hours (before 05:00) under both days of their night ("Sun 13 – Mon 14 Dec").
function evDay(e) {
  const day = calDay(e.t); if (day === e.ds || Core.localParts(e.t).h >= 5) return fmtDay(day, true);
  const short = new Date(e.ds + 'T12:00:00Z').toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', timeZone: 'UTC' });
  return (e.ds.slice(0, 7) === day.slice(0, 7) ? short : fmtDay(e.ds, true)) + ' – ' + fmtDay(day, true);
}
function eventsOn(ds) { return EV.list ? EV.list.filter((e) => e.ds === ds && e.body === S.body) : []; }

