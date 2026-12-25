// ---------- the place: anywhere on earth ----------
// The sky is worked out for PLACE (03-state.js). Within 60 km of central Berlin that is Berlin, as it always was. Elsewhere
// it follows the pin, moving on when the pin goes 25 km from it or into another time zone, or when a town is picked in
// the search: then it brings its own time zone (every clock time and date), tonight, the events, the forecast cell, the
// compass's declination, the hemisphere and a name (the town nearby). The old spots are cleared: they belong to the old
// place. Where the app has no building data there is no spot search; it shows the sky for the place.
const NEAR_HOME_KM = 60, MOVE_KM = 25, TOWN_KM = 25;
// the world map and towns (tiles/world.json, made by tools/world.js), loaded after the start; until then a place has no name
const WORLD = { towns: null, grid: null, land: null, lakes: null, borders: null };
async function loadWorld() {
  try {
    const w = await fetchJSON('tiles/world.json', { cache: 'no-cache' }, 60000); if (!w || w.format !== 'moonspots-world/1') return;
    const T = w.towns, n = T.name.length, lat = new Float64Array(n), lon = new Float64Array(n), grid = new Map();
    for (let i = 0; i < n; i++) { lat[i] = T.la[i] / 1000; lon[i] = T.lo[i] / 1000; const k = Math.floor(lat[i]) * 360 + Math.floor(lon[i] + 180); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
    WORLD.towns = Object.assign(T, { n, lat, lon }); WORLD.grid = grid;
    // the map: rings of [lat, lon, dlat, dlon, …] in 1/q degree, decoded once into degrees with their bounding boxes
    const dec = (r) => { const p = new Float32Array(r.length); let a = 0, o = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < r.length; i += 2) { a += r[i]; o += r[i + 1]; p[i] = a / w.q; p[i + 1] = o / w.q; if (p[i + 1] < x0) x0 = p[i + 1]; if (p[i + 1] > x1) x1 = p[i + 1]; if (p[i] < y0) y0 = p[i]; if (p[i] > y1) y1 = p[i]; } return { p, bb: [x0, y0, x1, y1] }; };
    const poly = (rs) => { const rings = rs.map(dec); return { rings, bb: [Math.min(...rings.map((r) => r.bb[0])), Math.min(...rings.map((r) => r.bb[1])), Math.max(...rings.map((r) => r.bb[2])), Math.max(...rings.map((r) => r.bb[3]))] }; };
    WORLD.land = w.land.map(poly); WORLD.lakes = w.lakes.map(poly); WORLD.borders = w.borders.map(dec); WORLD.ver = (WORLD.ver || 0) + 1;
    if (!PLACE.home && !PLACE.name && !PLACE.given) { PLACE.name = townNear(PLACE.lat, PLACE.lon, PLACE.tz); zoneLabel(); legend3(); V3.capKey = ''; draw3D(); }
    if (typeof worldLoaded === 'function') worldLoaded();
  } catch (e) { /* the app works without it: no town names */ }
}
// the world arrived: draw it, and search its towns (a search typed meanwhile is redone)
function worldLoaded() { skyUpdate(); drawMap(); if (FIND.refresh) FIND.refresh(); }
// towns within km of a point (from the 1° grid), as [index, km]
function townsNear(lat, lon, km) {
  const T = WORLD.towns; if (!T) return [];
  const out = [], dl = Math.ceil(km / 111), dlo = Math.ceil(km / (111 * Math.max(0.01, Math.cos(lat * Math.PI / 180)))), los = new Set(); // (each 1° column once, also near a pole)
  for (let b = -Math.min(dlo, 180); b <= Math.min(dlo, 180); b++) los.add(((Math.floor(lon + 180) + b) % 360 + 360) % 360);
  for (let a = Math.floor(lat) - dl; a <= Math.floor(lat) + dl; a++) for (const lo of los) {
    const ids = WORLD.grid.get(a * 360 + lo); if (!ids) continue;
    for (const i of ids) { const d = kmTo(lat, lon, T.lat[i], T.lon[i]); if (d <= km) out.push([i, d]); }
  }
  return out;
}
// a town's name in the app's language (Munich, München), and where it is ("Bavaria, Germany")
const townName = (i) => { const T = WORLD.towns; return (GER ? T.de[i] : T.en[i]) || T.name[i]; };
const REGION = (() => { try { const d = new Intl.DisplayNames([LOCALE], { type: 'region' }); return (cc) => { try { return d.of(cc) || cc; } catch (e) { return cc; } }; } catch (e) { return (cc) => cc; } })();
const townWhere = (i) => { const T = WORLD.towns, a = T.admins[T.adm[i]], c = REGION(T.countries[T.cc[i]]); return [a && a !== T.name[i] ? a : '', c].filter(Boolean).join(', '); };
// two zones with the same clock (Europe/Kyiv and Europe/Kiev; Lisbon and London most of the year are not): the same
// offsets in January and July of this year
const CLOCKS = new Map();
function sameClock(a, b) {
  if (a === b) return true; const y = new Date().getUTCFullYear(), sig = (z) => { if (!CLOCKS.has(z)) { let v = ''; try { const f = new Intl.DateTimeFormat('en-GB', { timeZone: z, timeZoneName: 'longOffset' }); v = [0, 6].map((m) => f.formatToParts(Date.UTC(y, m, 15)).find((p) => p.type === 'timeZoneName').value).join(); } catch (e) { v = 'unknown ' + z; } CLOCKS.set(z, v); } return CLOCKS.get(z); };
  return sig(a) === sig(b);
}
// the name for a place: the town that dominates it (the biggest for its distance: Sydney rather than a suburb of it), on
// the same clock ("Badajoz time" would be wrong across the border in Portugal)
function townNear(lat, lon, tz) {
  const T = WORLD.towns; let best = -1, bs = 0;
  for (const [i, d] of townsNear(lat, lon, TOWN_KM)) { const s = T.pop[i] / Math.max(2, d) ** 2; if (s > bs && (!tz || sameClock(T.zones[T.tz[i]], tz))) { bs = s; best = i; } }
  return best < 0 ? '' : townName(best);
}
function placeAt(lat, lon, hint) {
  if (kmTo(lat, lon, HOME.lat, HOME.lon) < NEAR_HOME_KM) return Object.assign({ home: true }, HOME);
  const tz = (hint && hint.tz) || Tz.zoneAt(lat, lon);
  return { home: false, lat, lon, tz, name: (hint && hint.name) || townNear(lat, lon, tz), given: !!(hint && hint.name) };
}
// The map's projection follows the pin too: Berlin's within 150 km of Berlin, else centred near the pin (moved when the
// pin gets 100 km from its centre, so distances stay true to a few per cent). The pin stays where it is on the screen.
const MAP_HOME_KM = 150, MAP_MOVE_KM = 100;
function mapFollow(lat, lon) {
  const home = kmTo(lat, lon, 52.5, 13.4) < MAP_HOME_KM;
  if (home ? MP.home : !MP.home && kmTo(lat, lon, MP.lat0, MP.lon0) < MAP_MOVE_KM) return false;
  const V = S.view, [ox, oy] = MP.toXY(lat, lon);
  if (home) MP.set(52.5, 13.4, true); else MP.set(lat, lon, false);
  const [nx, ny] = MP.toXY(lat, lon); if (V.scale) { V.cx += nx - ox; V.cy += ny - oy; }
  flyId++; // a glide under way was planned in the old projection
  return true;
}
// the pin moved to lat, lon (hint: a town picked in the search, with its name and zone)
function placeFollow(lat, lon, hint) {
  if (kmTo(lat, lon, HOME.lat, HOME.lon) < NEAR_HOME_KM) { if (PLACE.home) return false; setPlace(placeAt(lat, lon)); return true; } // near Berlin it is Berlin, whatever was picked
  const same = !PLACE.home && kmTo(lat, lon, PLACE.lat, PLACE.lon) < MOVE_KM && (hint ? hint.name === PLACE.name && Tz.usable(hint.tz, lon) === PLACE.tz : Tz.zoneAt(lat, lon) === PLACE.zl);
  if (same) return false; setPlace(placeAt(lat, lon, hint)); return true;
}
function setPlace(p) {
  const wasCur = !!S.date && S.date === curDay(), hemi = south(); // in the old zone: was the page on tonight?
  Object.assign(PLACE, { home: !!p.home, lat: p.lat, lon: p.lon, tz: Tz.usable(p.tz, p.lon), name: p.name || '', given: !!p.given, zl: p.home ? HOME.tz : Tz.zoneAt(p.lat, p.lon) });
  if (!Core.setZone(PLACE.tz)) { PLACE.tz = Tz.usable('', p.lon); Core.setZone(PLACE.tz); }
  clearResults();
  const c = cloudGrid(PLACE.lat, PLACE.lon); if (c.cell !== CLOUD.cell) { CLOUD.grid = c.grid; CLOUD.cell = c.cell; S.clouds = null; loadClouds(); }
  if (south() !== hemi) V3.ang.sky = V3D.sky.slice(); // look toward the equator
  if (wasCur) { S.date = curDay(); $('date').value = S.date; }
  if (S.date) dateLabel(); zoneLabel(); legend3(); V3.capKey = ''; skyUpdate(true);
  EV.list = null; EV.gen++; renderEvents(); computeEvents();
}
// the spots, lists and the chosen spot of the last search go (a search under way is given up)
function clearResults() {
  if (S.busy) { S.runId++; S.busy = false; setStatus(''); }
  if (ASK.res) ASK.res(false); farAskCancel();
  cafeDrop(); S.cand = null; S.hor = S.horBare = S.horLeaf = S.vis = null; S.sel = -1; S.nights = null; S.nightsGen = (S.nightsGen || 0) + 1; S.pending = true;
  ['modes', 'legend'].forEach((k) => $(k).classList.add('hide')); renderSpot(); renderTop(); renderNights(); updateGo();
}
// whether spots can be searched at the pin: map data under the search circle, or the street map outside Berlin
function dataHere() { return !S.baked || tilesAround().keys.length > 0 || (!!S.scene && !S.bakedKey) || FM.ok !== false; } // (outside Berlin, with the street map: 06-streets.js)
// Under the date, while the place's clock differs from the phone's: whose time the page shows ("Sydney time", UTC+11)
function zoneLabel() {
  const el = $('zoneLbl'); if (!el) return;
  const now = Date.now(), p = Core.localParts(now), off = Math.round((Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi) - Math.floor(now / 60000) * 60000) / 60000), dev = -new Date(now).getTimezoneOffset();
  const show = off !== dev; el.classList.toggle('hide', !show); $('dateLabel').parentElement.classList.toggle('zoned', show); if (!show) { el.textContent = ''; $('dateLabel').parentElement.removeAttribute('title'); return; }
  const utc = 'UTC' + (off < 0 ? '−' : '+') + Math.floor(Math.abs(off) / 60) + (Math.abs(off) % 60 ? ':' + two(Math.abs(off) % 60) : '');
  el.textContent = PLACE.name ? TX(PLACE.name + ' time', 'Ortszeit ' + PLACE.name) : TX('local time there', 'Ortszeit dort');
  $('dateLabel').parentElement.title = TX('Times are shown in ', 'Uhrzeiten in ') + (PLACE.name ? TX(PLACE.name + ' time', 'der Zeit von ' + PLACE.name) : TX('the local time there', 'der Ortszeit dort')) + ' (' + utc + ')';
}
// ---------- how dark the sky is ----------
// Light pollution decides how many stars and meteors can be seen. It is estimated from the towns around the place (the
// world file's towns of 15,000 or more, up to 300 km away), with Walker's law: a town of P people brightens the sky at
// d km by 0.01·P·d^-2.5 of the natural sky, but never by more than a town centre of its size measures (0.075·P^0.48:
// about 100× in Berlin's centre, 20× in a town of 100,000). Summed, that gives the sky's brightness (21.9 mag/arcsec² with
// no towns), then the faintest star seen, and one of four classes; Settings can set the class by hand. It is a model:
// central Berlin, Sydney and Munich come out as city skies (stars to about magnitude 3), Princeton and Tromsø as towns
// (4.4), the Black Forest as countryside, the Australian outback and the Scottish Highlands as dark skies (6.5).
const SKY_CLASSES = { city: { stars: 3.0, meteors: 4.2 }, town: { stars: 4.2, meteors: 5.0 }, rural: { stars: 5.3, meteors: 5.8 }, dark: { stars: 6.2, meteors: 6.5 } };
const GLOW = { mode: (() => { try { return localStorage.getItem('moonspots-sky') || 'auto'; } catch (e) { return 'auto'; } })(), est: 'city', nelm: null };
function skyEstimate(lat, lon) {
  const T = WORLD.towns; if (!T) return null; let R = 0;
  for (const [i, d] of townsNear(lat, lon, 300)) R += Math.min(0.075 * Math.pow(T.pop[i], 0.48), 0.01 * T.pop[i] * Math.pow(Math.max(d, 1), -2.5));
  const sqm = 21.9 - 2.5 * Math.log10(1 + R), nelm = 7.93 - 5 * Math.log10(Math.pow(10, 4.316 - sqm / 5) + 1);
  return { nelm, cls: nelm < 3.8 ? 'city' : nelm < 4.9 ? 'town' : nelm < 6 ? 'rural' : 'dark' };
}
const skyClass = () => (GLOW.mode !== 'auto' && SKY_CLASSES[GLOW.mode] ? GLOW.mode : GLOW.est);
const skyLim = () => SKY_CLASSES[skyClass()];
const skyWord = (k) => ({ city: TX('city', 'Stadt'), town: TX('town or suburb', 'Kleinstadt oder Vorort'), rural: TX('countryside', 'auf dem Land'), dark: TX('dark sky', 'dunkler Himmel') }[k]);
// the estimate for the place (once the towns are loaded; until then a city's sky, as the app always assumed); when the
// sky's class changes, the meteor rates of the events and the timeline are worked out again
function skyUpdate(quiet) {
  const before = skyClass(), e = skyEstimate(PLACE.lat, PLACE.lon); if (e) { GLOW.est = e.cls; GLOW.nelm = e.nelm; }
  const el = $('skyInfo'); if (el) el.textContent = e ? TX('Estimated from the towns around: ', 'Geschätzt aus den Orten ringsum: ') + skyWord(GLOW.est) + (GLOW.mode === 'auto' ? '' : TX(' (set by hand above)', ' (oben von Hand gewählt)')) + '.' : '';
  if (quiet || skyClass() === before) return;
  if (S.track) S.track._met = null; renderTime(); V3.capKey = ''; draw3D();
  if (EV.list) { EV.list = null; renderEvents(); computeEvents(); }
}
$('skydark').value = SKY_CLASSES[GLOW.mode] ? GLOW.mode : 'auto';
$('skydark').onchange = () => {
  const before = skyClass(); GLOW.mode = $('skydark').value; try { localStorage.setItem('moonspots-sky', GLOW.mode); } catch (e) { /* this session only */ }
  skyUpdate(true); if (skyClass() === before) return;
  if (S.track) S.track._met = null; renderTime(); V3.capKey = ''; draw3D(); if (EV.list) { EV.list = null; renderEvents(); computeEvents(); }
};
