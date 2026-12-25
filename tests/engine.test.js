// Engine tests in Node (no browser): node --test tests/
// Positions are compared with PyEphem (tests/fixtures/ephem.json, made by tests/fixtures/make-ephem.py).
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');
const { Astro, Core, Magnetic, Tz, Terrain } = require('../tools/load.js');
const REF = require('./fixtures/ephem.json'), [LAT, LON] = REF.site;
const angDiff = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);

test('moon position and phase match PyEphem (0.02°, 0.5 % lit)', () => {
  for (const [ms, alt, az, frac] of REF.moon) {
    const p = Astro.moonPos(ms, LAT, LON), when = new Date(ms).toISOString();
    assert.ok(Math.abs(p.altTrue - alt) < 0.02, `altitude ${p.altTrue.toFixed(3)} vs ${alt} at ${when}`);
    assert.ok(angDiff(p.az, az) * Math.cos(alt * Math.PI / 180) < 0.02, `azimuth ${p.az.toFixed(3)} vs ${az} at ${when}`);
    assert.ok(Math.abs(Astro.phase(ms).frac - frac) < 0.005, `lit fraction at ${when}`);
  }
});

test('sun position matches PyEphem (0.015°)', () => {
  for (const [ms, alt, az] of REF.sun) {
    const p = Astro.sunPos(ms, LAT, LON), when = new Date(ms).toISOString();
    assert.ok(Math.abs(p.altTrue - alt) < 0.015, `altitude ${p.altTrue.toFixed(3)} vs ${alt} at ${when}`);
    assert.ok(angDiff(p.az, az) * Math.cos(alt * Math.PI / 180) < 0.015, `azimuth at ${when}`);
  }
});

test('planet positions match PyEphem (0.1°)', () => {
  for (const [ms, n, ra, dec] of REF.planets) {
    const p = Astro.planets(ms).find((q) => q.n === n), D = 180 / Math.PI, when = new Date(ms).toISOString();
    assert.ok(Math.abs(p.dec * D - dec) < 0.1, `${n} declination at ${when}`);
    assert.ok(angDiff(p.ra * D, ra) * Math.cos(dec * Math.PI / 180) < 0.1, `${n} right ascension at ${when}`);
  }
});

test('Berlin time handles daylight saving', () => {
  const hm = (y, m, d, h, mi) => { const p = Core.localParts(Core.localToUTC(y, m, d, h, mi)); return [p.y, p.m, p.d, p.h, p.mi]; };
  assert.deepEqual(hm(2026, 3, 28, 22, 0), [2026, 3, 28, 22, 0]); // the evening before summer time starts
  assert.deepEqual(hm(2026, 3, 29, 4, 0), [2026, 3, 29, 4, 0]); // after the switch
  assert.deepEqual(hm(2026, 10, 25, 4, 0), [2026, 10, 25, 4, 0]); // after winter time starts
  assert.equal(Core.localToUTC(2026, 7, 1, 12, 0), Date.UTC(2026, 6, 1, 10, 0)); // CEST is UTC+2
  assert.equal(Core.localToUTC(2026, 1, 1, 12, 0), Date.UTC(2026, 0, 1, 11, 0)); // CET is UTC+1
  assert.equal(Core.fmtHM(Date.UTC(2026, 6, 1, 10, 5)), '12:05');
});

test('trees are in leaf from 20 April to 10 November', () => {
  assert.equal(Core.inLeaf(2026, 4, 19), false); assert.equal(Core.inLeaf(2026, 4, 20), true);
  assert.equal(Core.inLeaf(2026, 11, 10), true); assert.equal(Core.inLeaf(2026, 11, 11), false);
});

test('skyline: the demo tower blocks its direction, open sky elsewhere', () => {
  const sc = Core.buildScene(Core.demoFeatures(52.5, 13.4), { defaultHeight: 18, lat0: 52.5, lon0: 13.4 });
  assert.ok(sc.stats.buildings > 50);
  // the 80 m demo tower stands at x 130–150 m, y 120–140 m; look at it from 60 m south of its centre, in the open
  const hor = new Float32Array(Core.NB); Core.horizonAt(sc, 140, 70, 1.6, 600, hor, 0);
  const north = Core.maxHorizon(hor, 0, 0);
  assert.ok(north > 45, 'the tower, 60 m north and 80 m tall, rises ' + north.toFixed(1) + '°');
  const cand = Core.candidates(sc, 0, 0, 500, 30, 6000);
  assert.ok(cand.n > 100, 'spots along the demo streets: ' + cand.n);
});

test('visibility: the whole moon must clear the skyline, the sun only its centre', () => {
  const track = { n: 3, t: new Float64Array([0, 1, 2]), alt: new Float32Array([0.2, 10, 30]), az: new Float32Array([180, 180, 180]), salt: new Float32Array([-20, -20, -20]), stepMin: 5 };
  const cand = { n: 1 }, hor = new Float32Array(Core.NB).fill(10); // a 10° skyline all round
  const moon = Core.visibility(track, cand, hor, true, 0.27), sun = Core.visibility(track, cand, hor, false, 0);
  assert.deepEqual([...moon.clr].map((v) => v > 0), [false, false, true]); // at 10° the moon's lower half is still hidden
  assert.equal(moon.mins[0], 5);
  assert.deepEqual([...sun.clr].map((v) => v > 0), [false, false, true]);
  const dusk = Object.assign({}, track, { salt: new Float32Array([-20, -20, -2]) });
  assert.equal(Core.visibility(dusk, cand, hor, true, 0.27).mins[0], 0, 'not counted before dark when only dark counts');
});

test('a raised building part (an overhang, min_height 3 m or more) does not hide its building', () => {
  const ky = 6371008.8 * Math.PI / 180, kx = ky * Math.cos(52.5 * Math.PI / 180), ll = (x, y) => [52.5 + y / ky, 13.4 + x / kx];
  const rect = (x0, y0, x1, y1) => [ll(x0, y0), ll(x1, y0), ll(x1, y1), ll(x0, y1), ll(x0, y0)];
  const outline = { c: 'building', t: { building: 'yes' }, rings: [{ pts: rect(0, 20, 40, 60), inner: false }] }; // 18 m by default
  const canopy = { c: 'part', t: { 'building:part': 'yes', min_height: '4', height: '6' }, rings: [{ pts: rect(15, 35, 25, 45), inner: false }] };
  const groundPart = { c: 'part', t: { 'building:part': 'yes', height: '30' }, rings: [{ pts: rect(0, 20, 40, 60), inner: false }] };
  const northOf = (features) => { const sc = Core.buildScene(features, { lat0: 52.5, lon0: 13.4 }), h = new Float32Array(Core.NB); Core.horizonAt(sc, 20, 0, 1.6, 600, h, 0); return Core.maxHorizon(h, 0, 0); };
  const alone = northOf([outline]);
  assert.ok(alone > 30, 'the building alone rises ' + alone.toFixed(1) + '°');
  assert.equal(northOf([outline, canopy]).toFixed(1), alone.toFixed(1), 'with a raised part it still stands');
  assert.ok(northOf([outline, groundPart]) > alone + 5, 'a part from the ground up replaces the outline (30 m)');
});

test('register heights: Berlin floor counts fill in where OSM has none; Brandenburg measured heights replace OSM', () => {
  const ky = 6371008.8 * Math.PI / 180, kx = ky * Math.cos(52.5 * Math.PI / 180), ll = (x, y) => [52.5 + y / ky, 13.4 + x / kx];
  const rect = (x0, y0, x1, y1) => [ll(x0, y0), ll(x1, y0), ll(x1, y1), ll(x0, y1), ll(x0, y0)];
  const house = (t) => ({ c: 'building', t: Object.assign({ building: 'yes' }, t), rings: [{ pts: rect(0, 20, 40, 60), inner: false }] });
  const reg = (o) => [Object.assign({ id: 'r', r: [rect(-1, 19, 41, 61)] }, o)];
  const hOf = (f, alkis) => Core.buildScene([f], { lat0: 52.5, lon0: 13.4, alkis }).occ[0].h;
  assert.equal(hOf(house({}), reg({ h: 7.5 })), 7.5, 'a measured height for an untagged house');
  assert.equal(hOf(house({ 'building:levels': '6' }), reg({ h: 7.5 })), 7.5, 'a measured height beats an OSM floor count');
  const tagged = hOf(house({ 'building:levels': '6' }), null);
  assert.equal(hOf(house({ 'building:levels': '6' }), reg({ a: 2 })), tagged, 'a register floor count does not override OSM');
  assert.ok(hOf(house({}), reg({ a: 2 })) < 10, 'but fills an untagged house');
  assert.equal(hOf(house({}), reg({ a: 2, h: 0 })), hOf(house({}), reg({ a: 2 })), 'no measured height: the floor count counts');
});

test('a building with no height at all: sheds and garages are low, a house two storeys, anything bigger the default', () => {
  const ky = 6371008.8 * Math.PI / 180, kx = ky * Math.cos(52.5 * Math.PI / 180), ll = (x, y) => [52.5 + y / ky, 13.4 + x / kx];
  const hOf = (t, w) => Core.buildScene([{ c: 'building', t: Object.assign({ building: 'yes' }, t), rings: [{ pts: [ll(0, 20), ll(w, 20), ll(w, 20 + w), ll(0, 20 + w), ll(0, 20)], inner: false }] }], { lat0: 52.5, lon0: 13.4, defaultHeight: 18 }).occ[0].h;
  assert.equal(hOf({}, 5), 3.5, 'a 25 m² building');
  assert.equal(hOf({ building: 'garage' }, 8), 3, 'a garage');
  assert.equal(hOf({ building: 'house' }, 10), 8.5, 'a house');
  assert.equal(hOf({}, 30), 18, 'a large building of unknown height');
  assert.equal(hOf({ 'building:levels': '1' }, 5), 4, 'a floor count still wins');
});

test('the moon track samples the night every 5 minutes', () => {
  const st = Core.localToUTC(2026, 11, 24, 16, 0), en = Core.localToUTC(2026, 11, 25, 8, 0);
  const tr = Core.makeTrack(Astro, st, en, 5, LAT, LON), sun = Core.makeTrack(Astro, st, en, 5, LAT, LON, 'sun');
  assert.equal(tr.n, 16 * 12 + 1);
  assert.ok(Math.max(...tr.alt) > 55, 'the full moon of 24 Nov 2026 stands high'); // it culminates near 63°
  assert.deepEqual([...sun.alt], [...sun.salt], 'in sun mode the track is the sun');
});

test('sun along a street: an east–west street lines up near the equinoxes, a north–south one never', () => {
  const day0 = Core.localToUTC(2027, 1, 1, 0, 0), flat = () => 1.5, month = (j) => new Date(day0 + j * 864e5).getUTCMonth() + 1;
  const ew = Core.sunAlignments(Astro, 52.5, 13.4, 90, flat, day0, 365);
  assert.deepEqual(ew.map((r) => (r.set ? 'set ' : 'rise ') + month(r.best.j)), ['rise 3', 'set 3', 'rise 9', 'set 9']);
  for (const r of ew) assert.ok(r.best.alt > 1.8 && r.best.alt < 7.5, 'low over the skyline: ' + r.best.alt.toFixed(1) + '°');
  assert.deepEqual(Core.sunAlignments(Astro, 52.5, 13.4, 0, flat, day0, 365), []);
  // a street pointing 120° catches the summer sunsets (towards 300°) for weeks around the solstice
  const se = Core.sunAlignments(Astro, 52.5, 13.4, 120, flat, day0, 365).filter((r) => r.set);
  assert.ok(se.length === 1 && month(se[0].first) === 5 && month(se[0].last) === 7, JSON.stringify(se));
});

test('sun along a street: south of the equator too, where the sun goes the other way round', () => {
  const day0 = Core.localToUTC(2027, 1, 1, 0, 0), flat = () => 1.5, month = (j) => new Date(day0 + j * 864e5).getUTCMonth() + 1;
  const days = (lat, lon, b, h) => Core.sunAlignments(Astro, lat, lon, b, flat, day0 - h * 3600000, 365).map((r) => (r.set ? 'set ' : 'rise ') + month(r.best.j));
  for (const [lat, lon, h] of [[-33.87, 151.21, 9], [-33.92, 18.42, 1], [-34.6, -58.38, -4]]) { // Sydney, Cape Town, Buenos Aires
    assert.deepEqual(days(lat, lon, 90, h).sort(), ['rise 3', 'rise 9', 'set 3', 'set 9'], 'an east–west street at ' + lat);
    assert.deepEqual(days(lat, lon, 0, h), [], 'a north–south one at ' + lat);
  }
});

// a street running east–west at y = 0 between two 20 m blocks whose walls stand 10 m from its middle
function streetScene() {
  const ky = 6371008.8 * Math.PI / 180, kx = ky * Math.cos(52.5 * Math.PI / 180), ll = (x, y) => [52.5 + y / ky, 13.4 + x / kx];
  const rect = (x0, y0, x1, y1) => [ll(x0, y0), ll(x1, y0), ll(x1, y1), ll(x0, y1), ll(x0, y0)];
  const f = [
    { c: 'building', t: { building: 'yes', height: '20' }, rings: [{ pts: rect(-150, 10, 150, 40), inner: false }] },
    { c: 'building', t: { building: 'yes', height: '20' }, rings: [{ pts: rect(-150, -40, 150, -10), inner: false }] },
    { c: 'road', t: { highway: 'residential', name: 'Teststraße' }, rings: [{ pts: [ll(-140, 0), ll(140, 0)], inner: false }] },
    { c: 'road', t: { highway: 'footway', name: 'Testweg' }, rings: [{ pts: [ll(-140, -60), ll(140, -60)], inner: false }] }
  ];
  return Core.buildScene(f, { defaultHeight: 18, lat0: 52.5, lon0: 13.4 });
}

test('street spots stand on both pavements, 3 m in front of the walls; paths keep their middle', () => {
  const sc = streetScene(), c = Core.candidates(sc, 0, 0, 100, 30, 6000);
  const street = [], path = [];
  for (let i = 0; i < c.n; i++) (c.name[i] === 'Teststraße' ? street : path).push(i);
  const north = street.filter((i) => c.y[i] > 0), south = street.filter((i) => c.y[i] < 0);
  assert.ok(north.length >= 5 && north.length === south.length, `${north.length} north, ${south.length} south`);
  for (const i of north) assert.ok(Math.abs(c.y[i] - 7) < 0.01 && c.side[i] === 0, `north pavement at y ${c.y[i]}, side ${c.side[i]}`);
  for (const i of south) assert.ok(Math.abs(c.y[i] + 7) < 0.01 && c.side[i] === 180, `south pavement at y ${c.y[i]}, side ${c.side[i]}`);
  assert.ok(path.length >= 5 && path.every((i) => Math.abs(c.y[i] + 60) < 0.01 && Number.isNaN(c.side[i])), 'the footway keeps its middle');
  assert.ok(Math.abs(Core.wallDist(sc, 0, 0, 0, 1, 40) - 10) < 1e-6); assert.equal(Core.wallDist(sc, 0, 0, 1, 0, 40), null);
});

test('a narrow street split into two ways keeps its pavement spots at the join', () => {
  const ky = 6371008.8 * Math.PI / 180, kx = ky * Math.cos(52.5 * Math.PI / 180), ll = (x, y) => [52.5 + y / ky, 13.4 + x / kx];
  const rect = (x0, y0, x1, y1) => [ll(x0, y0), ll(x1, y0), ll(x1, y1), ll(x0, y1), ll(x0, y0)];
  const scene = (split) => Core.buildScene([
    { c: 'building', t: { building: 'yes', height: '20' }, rings: [{ pts: rect(-150, 5, 150, 35), inner: false }] },
    { c: 'building', t: { building: 'yes', height: '20' }, rings: [{ pts: rect(-150, -35, 150, -5), inner: false }] },
    ...(split ? [[-140, 1], [1, 140]] : [[-140, 140]]).map(([a, b]) => ({ c: 'road', t: { highway: 'residential', name: 'Engstraße' }, rings: [{ pts: [ll(a, 0), ll(b, 0)], inner: false }] }))
  ], { defaultHeight: 18, lat0: 52.5, lon0: 13.4 });
  const count = (sc) => { const c = Core.candidates(sc, 0, 0, 100, 10, 6000); let n = 0; for (let i = 0; i < c.n; i++) if (c.side[i] >= 0 && Math.abs(c.x[i]) < 8) n++; return n; };
  const whole = count(scene(false)), split = count(scene(true));
  assert.ok(whole >= 2 && split >= whole, `spots by the join: ${split} with two ways, ${whole} with one`);
});

test('the two pavements see different skies: the south wall shades its own pavement', () => {
  const sc = streetScene(), hn = new Float32Array(Core.NB), hs = new Float32Array(Core.NB);
  Core.horizonAt(sc, 0, 7, 1.6, 600, hn, 0); Core.horizonAt(sc, 0, -7, 1.6, 600, hs, 0);
  const toSouth = (h) => Core.maxHorizon(h, 0, 180), deg = (a) => Math.atan(18.4 / a) * 180 / Math.PI;
  assert.ok(Math.abs(toSouth(hn) - deg(17)) < 0.5, 'north pavement, looking south over the street: ' + toSouth(hn).toFixed(1) + '°'); // 47°
  assert.ok(Math.abs(toSouth(hs) - deg(3)) < 0.5, 'south pavement, against its own wall: ' + toSouth(hs).toFixed(1) + '°'); // 81°
  // so the midsummer midday sun (61° in the south) reaches the north pavement only
  assert.ok(toSouth(hn) < 61 && toSouth(hs) > 61);
});

test('heights from floor counts follow measured Berlin buildings', () => {
  const h = (t) => Core.heightOf(t, 18).h;
  assert.equal(h({ 'building:levels': '5' }), 21); // old five-storey blocks
  assert.equal(h({ 'building:levels': '6' }), 20.5); // mostly post-war
  assert.equal(h({ 'building:levels': '5.5' }), 20.75);
  assert.equal(h({ 'building:levels': '14' }), 14 * 3.2 + 1.5);
  assert.equal(h({ 'building:levels': '4', 'roof:height': '3' }), 4 * 3.2 + 3); // an explicit roof keeps the floor-by-floor sum
  assert.equal(h({ height: '17', 'building:levels': '5' }), 17); // a measured height wins
});

test('at a junction, a pavement belongs to its own street', () => {
  const ky = 6371008.8 * Math.PI / 180, kx = ky * Math.cos(52.5 * Math.PI / 180), ll = (x, y) => [52.5 + y / ky, 13.4 + x / kx];
  const sc = Core.buildScene([
    { c: 'road', t: { highway: 'residential', name: 'Ost-West' }, rings: [{ pts: [ll(-100, 0), ll(100, 0)], inner: false }] },
    { c: 'road', t: { highway: 'residential', name: 'Nord-Süd' }, rings: [{ pts: [ll(3, -100), ll(3, 100)], inner: false }] }
  ], { lat0: 52.5, lon0: 13.4 });
  assert.equal(Core.streetAt(sc, 1, 5).name, 'Nord-Süd'); // nearest
  const own = Core.streetAt(sc, 1, 5, 'Ost-West'); assert.equal(own.name, 'Ost-West'); assert.ok(Math.abs(own.bearing - 90) < 0.01);
  assert.equal(Core.streetAt(sc, 1, 5, 'Elsewhere').name, 'Nord-Süd'); // no such street near: the nearest
});

test('Berlin clock time (cached per hour) matches Intl, across the switches to and from summer time', () => {
  const dtf = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  const ref = (ms) => { const p = {}; for (const x of dtf.formatToParts(new Date(ms))) p[x.type] = +x.value; return [p.year, p.month, p.day, p.hour % 24, p.minute, p.second]; };
  const times = [];
  for (const y of [1990, 2026, 2027, 2049]) for (const [m, d] of [[3, 0], [10, 0]]) { // around the last Sunday of March and October
    const start = Date.UTC(y, m - 1, 24); for (let k = 0; k < 8 * 24 * 4; k++) times.push(start + k * 900000 + 37000);
  }
  let s = 7; for (let k = 0; k < 5000; k++) { s = (s * 16807) % 2147483647; times.push(Date.UTC(2020, 0, 1) + (s % (30 * 365 * 86400)) * 1000); }
  for (const ms of times) { const p = Core.localParts(ms); assert.deepEqual([p.y, p.m, p.d, p.h, p.mi, p.s], ref(ms), new Date(ms).toISOString()); }
});

test('visibility gives the same clearances as checking each spot with maxHorizon', () => {
  const NB = Core.NB, N = 40, t0 = Core.localToUTC(2026, 11, 24, 16, 0);
  const tr = Core.makeTrack(Astro, t0, t0 + 16 * 3600000, 5, LAT, LON, 'moon'), hor = new Float32Array(N * NB);
  let s = 3; for (let i = 0; i < hor.length; i++) { s = (s * 16807) % 2147483647; hor[i] = (s % 6000) / 100; }
  for (let k = 0; k < 6; k++) tr.az[k] = [0.1, 359.9, 359.8, 0.27, 180, 359.73][k]; // across north, where the bins wrap
  const v = Core.visibility(tr, { n: N }, hor, true, 0.27);
  let up = 0;
  for (let i = 0; i < N; i++) for (let k = 0; k < tr.n; k++) {
    const want = Math.fround((tr.alt[k] - 0.27) - Core.maxHorizon(hor, i * NB, tr.az[k])), got = v.clr[i * tr.n + k];
    if (tr.alt[k] > 0.27) { assert.equal(got, want, 'spot ' + i + ', step ' + k); up++; } // up: exactly the same clearance
    else assert.ok(got <= 0 && want <= 0, 'below the horizon: never clear'); // down: the skyline is not looked at
  }
  assert.ok(up > 40 * N, 'most steps have the moon up');
});

test('a scene packed for a worker gives exactly the same skylines', () => {
  const NB = Core.NB, f = Core.demoFeatures(52.5, 13.4), trees = [];
  for (let k = 0; k < 300; k++) trees.push(52.497 + (k % 20) * 0.0003, 13.396 + Math.floor(k / 20) * 0.0005, 8 + (k % 7), 5 + (k % 4), k % 5 === 0 ? 1 : 0);
  const sc = Core.buildScene(f, { defaultHeight: 18, lat0: 52.5, lon0: 13.4, trees });
  const cand = Core.candidates(sc, 0, 0, 400, 30, 2000), w = Core.unpackScene(structuredClone(Core.packScene(sc)));
  assert.ok(cand.n > 100 && sc.trees.n === 300);
  const run = (scene) => { const b = new Float32Array(cand.n * NB), l = new Float32Array(cand.n * NB); for (let i = 0; i < cand.n; i++) { Core.horizonAt(scene, cand.x[i], cand.y[i], 1.6, 600, b, i * NB); l.set(b.subarray(i * NB, (i + 1) * NB), i * NB); Core.treesAt(scene, cand.x[i], cand.y[i], 1.6, 600, b, l, i * NB); } return [b, l]; };
  const [b1, l1] = run(sc), [b2, l2] = run(w);
  assert.deepEqual(b2, b1); assert.deepEqual(l2, l1);
  assert.ok(l1.some((v, i) => v > b1[i]), 'the trees show in the in-leaf skyline');
});

// ---------- time zones other than Berlin (the place's own time zone) ----------
// zones with half-hour and 45-minute offsets, half-hour daylight saving (Lord Howe), switches at midnight (Santiago,
// Havana), a two-hour switch (Troll), the southern hemisphere and zones without daylight saving
const ZONES = ['Australia/Sydney', 'Australia/Adelaide', 'Asia/Kathmandu', 'Australia/Lord_Howe', 'Pacific/Chatham', 'America/Santiago',
  'America/Havana', 'Antarctica/Troll', 'America/St_Johns', 'Pacific/Fiji', 'Asia/Singapore', 'Europe/Oslo', 'America/New_York', 'Europe/Berlin'];
const inZone = (tz, fn) => { assert.ok(Core.setZone(tz), tz); try { fn(); } finally { Core.setZone('Europe/Berlin'); } };
const intlParts = (tz) => { const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  return (ms) => { const p = {}; for (const x of f.formatToParts(new Date(ms))) p[x.type] = +x.value; return [p.year, p.month, p.day, p.hour % 24, p.minute, p.second]; }; };
// the moments a zone changes its offset in 2026 and 2027 (found day by day, then to the quarter hour)
function switches(tz) {
  const ref = intlParts(tz), off = (ms) => { const p = ref(ms); return Date.UTC(p[0], p[1] - 1, p[2], p[3], p[4], p[5]) - ms; }, out = [];
  for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2028, 0, 1); t += 86400000) if (off(t) !== off(t + 86400000)) {
    let a = t; while (off(a + 900000) === off(t)) a += 900000; out.push({ at: a + 900000, before: off(t), after: off(t + 86400000) });
  }
  return out;
}

test('clock time in other zones matches Intl, around every switch and at random moments', () => {
  for (const tz of ZONES) inZone(tz, () => {
    const ref = intlParts(tz), times = [], sw = switches(tz);
    for (const s of sw) for (let k = -2 * 96; k < 2 * 96; k++) times.push(s.at + k * 900000 + 37000);
    let r = 11; for (let k = 0; k < 600; k++) { r = (r * 16807) % 2147483647; times.push(Date.UTC(2024, 0, 1) + (r % (8 * 365 * 86400)) * 1000); }
    for (const ms of times) { const p = Core.localParts(ms); assert.deepEqual([p.y, p.m, p.d, p.h, p.mi, p.s], ref(ms), tz + ' ' + new Date(ms).toISOString()); }
  });
});

test('a clock time in another zone gives the right instant: shown twice, the earlier; skipped, as far past the switch', () => {
  let checked = 0;
  for (const tz of ZONES) inZone(tz, () => {
    for (const s of switches(tz)) {
      // every instant on the quarter hour within a day of the switch, by the clock time it shows
      const shown = new Map(), naive = (ms) => { const p = Core.localParts(ms); return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi); };
      for (let t = s.at - 86400000; t <= s.at + 86400000; t += 900000) { const n = naive(t); if (!shown.has(n)) shown.set(n, []); shown.get(n).push(t); }
      const n0 = naive(s.at - 43200000), n1 = naive(s.at + 43200000);
      for (let n = n0; n <= n1; n += 900000) {
        const d = new Date(n), u = Core.localToUTC(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes()), at = shown.get(n);
        if (at) assert.equal(u, Math.min(...at), tz + ' ' + d.toISOString().slice(0, 16) + ' shown ' + at.length + ' time(s)');
        else assert.equal(naive(u) - n, s.after - s.before, tz + ' ' + d.toISOString().slice(0, 16) + ' is skipped');
        checked++;
      }
    }
  });
  assert.ok(checked > 1500, 'checked ' + checked);
});

test('the zone can be changed, an unknown one is refused, and Berlin is the default', () => {
  assert.equal(Core.zone(), 'Europe/Berlin');
  inZone('Australia/Sydney', () => {
    assert.equal(Core.fmtHM(Date.UTC(2026, 11, 24, 10, 5)), '21:05'); // AEDT is UTC+11
    assert.equal(Core.localToUTC(2026, 7, 1, 12, 0), Date.UTC(2026, 6, 1, 2, 0)); // AEST is UTC+10
    assert.equal(Core.setZone('Mars/Olympus_Mons'), false); assert.equal(Core.zone(), 'Australia/Sydney');
  });
  inZone('Asia/Kathmandu', () => assert.equal(Core.fmtHM(Date.UTC(2026, 0, 1, 0, 0)), '05:45'));
  assert.equal(Core.zone(), 'Europe/Berlin'); assert.equal(Core.fmtHM(Date.UTC(2026, 6, 1, 10, 5)), '12:05');
});

test('the leaves follow the hemisphere: six months later in the south, all year in the tropics', () => {
  assert.equal(Core.inLeaf(2026, 7, 1, 52.5), true); assert.equal(Core.inLeaf(2026, 1, 1, 52.5), false);
  assert.equal(Core.inLeaf(2026, 7, 1, -33.9), false); assert.equal(Core.inLeaf(2026, 1, 1, -33.9), true);
  assert.equal(Core.inLeaf(2026, 10, 19, -33.9), false); assert.equal(Core.inLeaf(2026, 10, 20, -33.9), true);
  assert.equal(Core.inLeaf(2026, 5, 10, -33.9), true); assert.equal(Core.inLeaf(2026, 5, 11, -33.9), false);
  for (const m of [1, 4, 7, 10]) { assert.equal(Core.inLeaf(2026, m, 15, 1.35), true); assert.equal(Core.inLeaf(2026, m, 15, -12), true); }
});

// the World Magnetic Model's own test values (NOAA, WMM2025_TestValues.txt): year, height (km), latitude, longitude,
// declination (°), inclination, H, X, Y, Z (nT) ...
test('magnetic field and declination match the WMM2025 test values', () => {
  const rows = require('fs').readFileSync(path.join(__dirname, 'fixtures', 'wmm2025-test-values.txt'), 'utf8').split('\n').filter((l) => l.trim() && l[0] !== '#').map((l) => l.trim().split(/\s+/).map(Number));
  assert.equal(rows.length, 100); // ten places, every half year from 2025 to 2029.5
  for (const [yr, h, lat, lon, D, , , X, Y, Z] of rows) {
    const b = Magnetic.field(lat, lon, h, yr), d = Math.atan2(b.Y, b.X) * 180 / Math.PI, at = `${yr} ${lat},${lon}`;
    assert.ok(Math.abs(d - D) < 0.006, `declination ${d.toFixed(3)} vs ${D} at ${at}`);
    for (const [k, v, w] of [['X', b.X, X], ['Y', b.Y, Y], ['Z', b.Z, Z]]) assert.ok(Math.abs(v - w) < 0.5, `${k} ${v.toFixed(2)} vs ${w} nT at ${at}`);
  }
  // in Berlin about 5° east in 2026, as the app used before; Sydney about 13° east, New York about 13° west
  const t = Date.UTC(2026, 6, 1), dec = (la, lo) => Magnetic.declination(la, lo, t);
  assert.ok(Math.abs(dec(52.52, 13.405) - 5) < 1, 'Berlin ' + dec(52.52, 13.405));
  assert.ok(dec(-33.87, 151.21) > 12 && dec(-33.87, 151.21) < 14, 'Sydney ' + dec(-33.87, 151.21));
  assert.ok(dec(40.71, -74.01) < -12 && dec(40.71, -74.01) > -14, 'New York ' + dec(40.71, -74.01));
});

// ---------- the time zone of any place (src/engine/tz.js) ----------
test('time zone of a place: the hard ones', () => {
  const cases = [[52.52, 13.405, 'Europe/Berlin'], [-33.87, 151.21, 'Australia/Sydney'], [-34.93, 138.6, 'Australia/Adelaide'], [27.7, 85.32, 'Asia/Kathmandu'],
    [-31.55, 159.08, 'Australia/Lord_Howe'], [-43.95, -176.55, 'Pacific/Chatham'], [-18.14, 178.44, 'Pacific/Fiji'], [-16.8, -179.97, 'Pacific/Fiji'], [-16.8, 180.03, 'Pacific/Fiji'],
    [69.65, 18.96, 'Europe/Oslo'], [40.76, -73.98, 'America/New_York'], [1.29, 103.85, 'Asia/Singapore'], [19.43, -99.13, 'America/Mexico_City'], [21.31, -157.86, 'Pacific/Honolulu'],
    [64.15, -21.94, 'Atlantic/Reykjavik'], [-34.6, -58.38, 'America/Argentina/Buenos_Aires'], [35.68, 139.76, 'Asia/Tokyo'], [28.61, 77.21, 'Asia/Kolkata']];
  for (const [la, lo, z] of cases) assert.equal(Tz.zoneAt(la, lo), z, la + ', ' + lo);
});
test('time zone of a place: the same clock as GeoNames at 98.5% of 500 towns', () => {
  const T = [Date.UTC(2026, 0, 15), Date.UTC(2026, 3, 1), Date.UTC(2026, 6, 15), Date.UTC(2026, 9, 28), Date.UTC(2026, 10, 3)];
  const sig = (z) => T.map((t) => new Intl.DateTimeFormat('en-GB', { timeZone: z, timeZoneName: 'longOffset' }).formatToParts(t).find((p) => p.type === 'timeZoneName').value).join(' ');
  const towns = require('./fixtures/towns-tz.json'), bad = towns.filter(([la, lo, z]) => sig(Tz.zoneAt(la, lo)) !== sig(z));
  assert.ok(bad.length <= towns.length * 0.015, bad.length + ' of ' + towns.length + ' differ: ' + JSON.stringify(bad.slice(0, 5)));
});
test('time zone: older names and the longitude when the browser does not know a zone', () => {
  assert.equal(Tz.usable('Europe/Kyiv', 30.5), 'Europe/Kyiv'); // Node knows it
  assert.equal(Tz.usable('Not/AZone', 151.2), 'Etc/GMT-10'); // UTC+10
  assert.equal(Tz.usable('Not/AZone', -73.9), 'Etc/GMT+5');
  assert.equal(Tz.usable('Not/AZone', 7), 'Etc/GMT');
  assert.equal(Tz.usable('', 179.9), 'Etc/GMT-12');
  for (const z of ['Etc/GMT-12', 'Etc/GMT+12', 'Europe/Kiev', 'America/Godthab', 'Pacific/Enderbury', 'Asia/Rangoon']) assert.ok(Tz.known(z), z);
  assert.equal(Tz.zoneAt(95, 10), 'Etc/GMT'); assert.ok(Tz.known(Tz.zoneAt(-90, 0)));
});

// ---------- hills and mountains on the horizon (src/engine/terrain.js) ----------
const KM = (la1, lo1, la2, lo2) => { const r = Math.PI / 180, a = Math.sin((la2 - la1) * r / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin((lo2 - lo1) * r / 2) ** 2; return 12742.0176 * Math.asin(Math.sqrt(a)); };
const DEG = 180 / Math.PI, C = 0.87 / (2 * 6371008.8);
test('terrain horizon: a flat sea at sea level dips just below 0°', () => {
  const h = Terrain.horizon(() => 0, 54.6, 14.5, 1.6), want = -2 * Math.sqrt(1.6 * C) * DEG; // where the line of sight grazes the sea, about 4.8 km out
  for (const v of h) assert.ok(Math.abs(v - want) < 0.002, v + ' vs ' + want);
  assert.equal(h.ground, 0);
});
test('terrain horizon: a 1000 m wall 50 km to the north, with curvature and refraction', () => {
  const lat = 47, lon = 11, height = (la, lo) => (KM(lat, lon, la, lon) >= 50 && la > lat ? 1000 : 0), h = Terrain.horizon(height, lat, lon, 1.6);
  const want = Math.atan((1000 - 1.6 - 50300 * 50300 * C) / 50300) * DEG; // the first ray step past 50 km lands within 0.6 km of it
  assert.ok(Math.abs(h[0] - want) < 0.03 && Math.abs(h[719] - want) < 0.03, h[0] + ' and ' + h[719] + ' vs about ' + want.toFixed(3));
  assert.ok(Math.abs(h[360]) < 0.1, 'south: ' + h[360]); // nothing to the south
  assert.ok(h[180] < 0.1 && h[540] < 0.1, 'east and west'); // the wall is a band of latitude: due east and west it is never 50 km north
});
test('terrain horizon: from a 1000 m summit the sea horizon dips by about 0.95°', () => {
  const lat = -20, lon = 179.9, height = (la, lo) => (KM(lat, lon, la, lo) < 1.5 ? 1000 : 0), h = Terrain.horizon(height, lat, lon, 1.6); // across the 180° meridian too
  const want = -2 * Math.sqrt(1001.6 * C) * DEG; // where the line of sight grazes the sea, about 122 km out
  for (const v of h) assert.ok(Math.abs(v - want) < 0.01, v + ' vs ' + want);
  assert.equal(h.ground, 1000);
});
test('terrain: squares, their keys, and decoding', () => {
  assert.equal(Terrain.squareOf(52.52, 13.4), 'N50E010'); assert.equal(Terrain.squareOf(-33.87, 151.2), 'S35E150'); assert.equal(Terrain.squareOf(-16.8, -179.9), 'S20W180'); assert.equal(Terrain.squareOf(0.1, -0.1), 'N00W005');
  assert.deepEqual(Terrain.squaresAround(52.52, 13.4).sort(), ['N50E010', 'N50E015']); assert.deepEqual(Terrain.squaresAround(50.3, 7.5).sort(), ['N45E005', 'N50E005']); // 150 km: still north of 50°N from Berlin
  assert.ok(Terrain.squaresAround(-16.8, -179.9).includes('S20E175')); // across the meridian
  // a square of zigzag varints (as tools/terrain.js writes them), read back
  const N = Terrain.N, v = new Int16Array(N * N).map((_, i) => ((i * 37) % 9000) - 500), bytes = [];
  for (let i = 0; i < N; i++) { let prev = 0; for (let j = 0; j < N; j++) { let d = v[i * N + j] - prev; prev = v[i * N + j]; d = d >= 0 ? d * 2 : -d * 2 - 1; while (d >= 128) { bytes.push((d & 127) | 128); d >>>= 7; } bytes.push(d); } }
  assert.deepEqual(Terrain.decode(Uint8Array.from(bytes)), v);
  // the sampler: bilinear between cell centres, sea where a square is missing
  const sq = new Int16Array(N * N).fill(100); sq[0] = 1000; const s = Terrain.sampler((k) => (k === 'N50E010' ? sq : null));
  assert.equal(s(52.5, 12.5), 100); assert.equal(s(30, 0), 0);
  assert.ok(Math.abs(s(55 - 15 / 3600, 10 + 15 / 3600) - 1000) < 1e-6); // the first cell's centre
});

// Vector map tiles (src/engine/mvt.js), on real OpenFreeMap tiles of Kitzbühel (tests/fixtures/ofm, © OpenMapTiles,
// data © OpenStreetMap contributors, ODbL)
const { Mvt } = require('../tools/load.js'), fs = require('fs');
const ofm = (z, x, y) => Mvt.features(new Uint8Array(fs.readFileSync(path.join(__dirname, 'fixtures', 'ofm', String(z), String(x), y + '.pbf'))), z, x, y);
test('map tiles: clipping lines and rings to the tile', () => {
  assert.deepEqual(Mvt.clipLine([-10, 5, 10, 5], 8), [[0, 5, 8, 5]]); // across: one piece, cut at both edges
  assert.deepEqual(Mvt.clipLine([2, 2, 4, 2, 12, 2, 12, 6, 6, 6], 8), [[2, 2, 4, 2, 8, 2], [8, 6, 6, 6]]); // out and back in: two pieces
  assert.deepEqual(Mvt.clipLine([10, 10, 12, 12], 8), []);
  const sq = Mvt.clipRing([-4, -4, 4, -4, 4, 4, -4, 4], 8), a = (p) => { let s = 0; for (let i = 0, n = p.length / 2; i < n; i++) { const j = (i + 1) % n; s += p[2 * i] * p[2 * j + 1] - p[2 * j] * p[2 * i + 1]; } return s / 2; };
  assert.equal(a(sq), 16); // the quarter inside, same orientation
  assert.equal(Mvt.clipRing([10, 10, 12, 10, 12, 12], 8), null);
});
test('map tiles: Kitzbühel, streets with their names, buildings with and without heights, all inside the tile', () => {
  const f = ofm(14, 8755, 5732), by = (c) => f.filter((x) => x.c === c), bb = Mvt.tileBox(14, 8755, 5732);
  assert.deepEqual(Mvt.tileAt(47.45, 12.38, 14), [8755, 5732]);
  assert.ok(by('building').length > 1000 && by('road').length > 200 && by('green').length > 20 && by('water').length > 0, 'classes');
  const names = new Set(by('road').map((x) => x.t.name).filter(Boolean));
  for (const n of ['Kirchgasse', 'Lebenbergstraße']) assert.ok(names.has(n), n);
  const tagged = by('building').filter((x) => x.t.height), untagged = by('building').filter((x) => !x.t.height);
  assert.ok(tagged.length > 200 && untagged.length > 500, 'some with heights, most without');
  assert.ok(!tagged.some((x) => x.t.height === '5'), 'the 5 m of an untagged building is left out');
  for (const x of f) for (const r of x.rings) for (const p of r.pts) assert.ok(p[0] >= bb[0] - 1e-9 && p[0] <= bb[2] + 1e-9 && p[1] >= bb[1] - 1e-9 && p[1] <= bb[3] + 1e-9, 'inside the tile');
  const sc = Core.buildScene(f.filter((x) => ['building', 'part', 'road', 'green', 'water'].includes(x.c)), { defaultHeight: 15 });
  assert.ok(sc.stats.buildings > 1000 && sc.stats.tagged > 200 && sc.roads.length > 200);
});
test('map tiles: the names to write along the streets, with their rank, cable cars left out', () => {
  const f = ofm(14, 8755, 5732).filter((x) => x.c === 'name'), bb = Mvt.tileBox(14, 8755, 5732), rank = (n) => Math.min(...f.filter((x) => x.t.name === n).map((x) => x.t.rank)); // (a street may have a service way of its name)
  assert.ok(f.length > 100, 'names'); assert.equal(rank('Kirchgasse'), 4); assert.equal(rank('Kirchberger Straße'), 2);
  assert.ok(f.every((x) => x.t.name && x.t.rank >= 1 && x.t.rank <= 6 && x.rings.length === 1 && x.rings[0].pts.length >= 2), 'each a named line');
  assert.ok(!f.some((x) => /bahn( |$)/.test(x.t.name)), 'no cable cars');
  for (const x of f) for (const p of x.rings[0].pts) assert.ok(p[0] >= bb[0] - 1e-9 && p[0] <= bb[2] + 1e-9 && p[1] >= bb[1] - 1e-9 && p[1] <= bb[3] + 1e-9, 'inside the tile');
});
test('map tiles: a street across two tiles is counted once (no overlap at the edge)', () => {
  const a = ofm(14, 8755, 5732), b = ofm(14, 8756, 5732), edge = Mvt.tileBox(14, 8755, 5732)[3];
  const lenOn = (f, side) => { let s = 0; for (const x of f) if (x.c === 'road') { const p = x.rings[0].pts; for (let i = 1; i < p.length; i++) if ((p[i][1] - edge) * side > 1e-7 || (p[i - 1][1] - edge) * side > 1e-7) s++; } return s; };
  assert.equal(lenOn(a, 1), 0, 'nothing of the west tile beyond the edge'); assert.equal(lenOn(b, -1), 0, 'nothing of the east tile before it');
  const ends = (f) => f.filter((x) => x.c === 'road').flatMap((x) => x.rings[0].pts.filter((p) => Math.abs(p[1] - edge) < 1e-9).map((p) => p[0].toFixed(5) + ' ' + x.t.highway)).sort();
  assert.ok(ends(a).length > 5, 'streets cross'); assert.deepEqual(ends(a), ends(b), 'and meet at the edge from both sides');
});
test('map tiles: a damaged tile is refused quickly, never read past its end', () => {
  const good = new Uint8Array(fs.readFileSync(path.join(__dirname, 'fixtures', 'ofm', '14', '8755', '5732.pbf')));
  const bad = [good.subarray(0, 5000), good.subarray(0, good.length - 7), new TextEncoder().encode('<!doctype html><html><body>Log in to the Wi-Fi</body></html>'), Uint8Array.from({ length: 4000 }, (_, i) => (i * 7919 + 13) % 256), new Uint8Array([0x1a, 0xff, 0xff, 0xff, 0x7f])];
  for (const b of bad) {
    const t0 = Date.now(); let out = null, err = null; try { out = Mvt.features(b, 14, 8755, 5732); } catch (e) { err = e; }
    assert.ok(Date.now() - t0 < 500, 'quick'); assert.ok(err ? /bad tile/.test(err.message) : Array.isArray(out), String(err));
  }
  assert.deepEqual(Mvt.features(new Uint8Array(0), 14, 0, 0), []); // an empty tile (none there): nothing
});
test('map tiles: packed into flat arrays and back, unchanged', () => {
  const f = ofm(14, 8755, 5732), p = Mvt.pack(f);
  assert.equal(p.n, f.length); assert.ok(p.pts instanceof Float64Array && p.ring instanceof Uint32Array);
  assert.deepEqual(Array.from({ length: p.n }, (_, i) => Mvt.unpack(p, i)), f);
  assert.deepEqual(Mvt.pack([]).n, 0);
});

// ---------- the quick ways give what the plain sums give ----------
// The skyline worked out the long way: every wall and every tree, one after the other, as angles.
function plainSkyline(sc, px, py, eye, Rh) {
  const { NB, BIN } = Core, R = Math.PI / 180, wall = new Float64Array(NB), bare = new Float64Array(NB), leaf = new Float64Array(NB);
  for (let i = 0; i < sc.nEdges; i++) {
    const h = sc.eh[i] - eye, x1 = sc.ex1[i] - px, y1 = sc.ey1[i] - py, x2 = sc.ex2[i] - px, y2 = sc.ey2[i] - py, ex = x2 - x1, ey = y2 - y1, num = x1 * ey - y1 * ex;
    if (h <= 0 || num >= 0 || (Math.hypot(x1, y1) > Rh && Math.hypot(x2, y2) > Rh)) continue; // low, seen from inside, or too far
    const a1 = Math.atan2(x1, y1) / R, a2 = Math.atan2(x2, y2) / R; let d = a2 - a1; if (d > 180) d -= 360; else if (d < -180) d += 360;
    if (Math.abs(d) < 1e-7 || Math.abs(d) > 179.9) continue;
    let lo = d > 0 ? a1 : a2; if (lo < 0) lo += 360; const hi = lo + Math.abs(d);
    for (let b = Math.floor(lo / BIN); b <= Math.floor(hi / BIN); b++) {
      const u = Math.min(hi, Math.max(lo, (b + 0.5) * BIN)) * R, den = Math.sin(u) * ey - Math.cos(u) * ex; if (Math.abs(den) < 1e-12) continue;
      wall[b % NB] = Math.max(wall[b % NB], Math.atan(h / Math.max(0.3, num / den)) / R);
    }
  }
  bare.set(wall); leaf.set(wall); const T = sc.trees;
  for (let i = 0; i < T.n; i++) {
    const h = T.h[i] - eye, dx = T.x[i] - px, dy = T.y[i] - py, d = Math.hypot(dx, dy), r = T.r[i]; if (h <= 0 || d > Rh) continue;
    const under = d <= r, az = Math.atan2(dx, dy) / R, w = under ? 0 : Math.asin(r / d) / R, el = Math.atan(h / Math.max(0.5, Math.abs(d - r))) / R;
    const b0 = under ? 0 : Math.floor((az - w) / BIN), b1 = under ? NB - 1 : Math.floor((az + w) / BIN);
    for (let b = b0; b <= b1; b++) { const k = (b + NB) % NB; leaf[k] = Math.max(leaf[k], el); if (T.con[i]) bare[k] = Math.max(bare[k], el); }
  }
  return { wall, bare, leaf };
}
test('skylines: skipping hidden walls and trees changes nothing', () => {
  const NB = Core.NB; let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  // a dense town of turned houses, a few towers and very long walls (over several cells of the wall index), and a wood
  const f = [], trees = [], ky = 111195, kx = 111195 * Math.cos(52.5 * Math.PI / 180), ll = (x, y) => [52.5 + y / ky, 13.4 + x / kx];
  for (let i = 0; i < 900; i++) {
    const x = (rnd() - 0.5) * 1500, y = (rnd() - 0.5) * 1500, a = rnd() * 3.2, long = rnd() < 0.03, w = long ? 260 : 6 + rnd() * 30, d = 6 + rnd() * 12, c = Math.cos(a), q = Math.sin(a), at = (u, v) => ll(x + u * c - v * q, y + u * q + v * c);
    f.push({ id: 'b' + i, c: 'building', rings: [{ pts: [at(0, 0), at(w, 0), at(w, d), at(0, d), at(0, 0)] }], t: { building: 'yes', height: String(rnd() < 0.05 ? 40 + rnd() * 90 : rnd() < 0.1 ? 1.2 : 3 + rnd() * 25) } });
  }
  for (let i = 0; i < 1500; i++) { const [la, lo] = ll((rnd() - 0.5) * 1500, (rnd() - 0.5) * 1500); trees.push(la, lo, 1 + rnd() * 30, rnd() < 0.04 ? 90 : 1 + rnd() * 14, rnd() < 0.3 ? 1 : 0); }
  const sc = Core.buildScene(f, { defaultHeight: 18, lat0: 52.5, lon0: 13.4, trees }), wall = new Float32Array(NB), bare = new Float32Array(NB), leaf = new Float32Array(NB);
  let spots = 0, roofs = 0, under = 0;
  for (let n = 0; n < 160; n++) {
    let x = (rnd() - 0.5) * 1100, y = (rnd() - 0.5) * 1100; if (n % 4 === 0) { x = sc.trees.x[n] + 0.3; y = sc.trees.y[n]; } // some under a crown
    if (n % 4 === 1) { x = 100 * Math.round(x / 100); y = 100 * Math.round(y / 100); } // some on the corners of the index's cells
    if (n % 4 === 2) { const k = 4 * n; x = sc.ex1[k] + (sc.ey2[k] - sc.ey1[k]) * 0.02; y = sc.ey1[k] - (sc.ex2[k] - sc.ex1[k]) * 0.02; } // some right by a wall
    const Rh = n % 3 ? 600 : 250; Core.horizonAt(sc, x, y, 1.6, Rh, wall, 0); bare.set(wall); leaf.set(wall); Core.treesAt(sc, x, y, 1.6, Rh, bare, leaf, 0);
    const p = plainSkyline(sc, x, y, 1.6, Rh); spots++;
    for (const [got, want, what] of [[wall, p.wall, 'walls'], [bare, p.bare, 'bare trees'], [leaf, p.leaf, 'trees in leaf']]) for (let b = 0; b < NB; b++) if (Math.abs(got[b] - want[b]) > 1e-5) assert.fail(`${what} at spot ${n}, direction ${b / 2}°: ${got[b]}, not ${want[b]}`);
    if (p.wall.some((v) => v > 5)) roofs++; if (p.leaf.every((v) => v > 0)) under++;
  }
  assert.ok(spots === 160 && roofs > 120 && under > 20, `roofs in view at ${roofs} spots, closed skylines at ${under}`);
});
test('the wall across the street is found whichever index cell it lies in', () => {
  const ky = 111195, kx = ky * Math.cos(52.5 * Math.PI / 180), ll = (x, y) => [52.5 + y / ky, 13.4 + x / kx];
  for (const x0 of [-150, -100, -31, 0, 69, 99.5, 100, 180]) { // a street 12 m wide along x = x0, houses on both sides: the pavements 3 m from the walls
    const house = (a, b, id) => ({ id, c: 'building', rings: [{ pts: [ll(a, -80), ll(b, -80), ll(b, 80), ll(a, 80), ll(a, -80)] }], t: { building: 'yes', height: '15' } });
    const sc = Core.buildScene([house(x0 - 16, x0 - 6, 'w'), house(x0 + 6, x0 + 16, 'e'), { id: 'r', c: 'road', rings: [{ pts: [ll(x0, -70), ll(x0, 70)] }], t: { highway: 'residential', name: 'Mitte' } }], { defaultHeight: 18, lat0: 52.5, lon0: 13.4 });
    const c = Core.candidates(sc, x0, 0, 60, 20); assert.ok(c.n >= 8, 'spots at ' + x0);
    for (let i = 0; i < c.n; i++) assert.ok(Math.abs(Math.abs(c.x[i] - x0) - 3) < 0.05, `${(c.x[i] - x0).toFixed(2)} m from the middle at ${x0}`);
  }
});
test('minutes in view for the coming nights: the same as the full calculation', () => {
  const NB = Core.NB, N = 60, hor = new Float32Array(N * NB); let s = 5, h = 0;
  for (let i = 0; i < hor.length; i++) { s = (s * 16807) % 2147483647; if (s % 9 === 0) h = s % 4 ? (s % 3000) / 100 : 0; hor[i] = h; }
  for (const body of ['moon', 'sun']) for (const dark of [true, false]) for (const disc of [0.27, 0]) for (let d = 0; d < 4; d++) {
    const t0 = Date.UTC(2026, 9, 25 + 11 * d, 15), tr = Core.makeTrack(Astro, t0, t0 + 22 * 3600000, 5, LAT, LON, body);
    assert.deepEqual(Core.visibleMins(tr, { n: N }, hor, dark, disc), Core.visibility(tr, { n: N }, hor, dark, disc).mins, body + ', night ' + d);
  }
});
// [time, ecliptic longitude (deg), right ascension, declination (rad), distance (km)]: summed term by term, with a sine and a cosine each
const MOON = [
  ['1999-08-11T11:00:00Z', 138.2723370470147, 2.458553994634271, 0.2760593311646757, 373306.1601002168],
  ['2012-06-05T22:00:00Z', 275.83742711419933, -1.4620493392613352, -0.3595555403929601, 363513.2181979094],
  ['2024-04-08T18:20:00Z', 19.390733400186175, 0.31002528414003555, 0.13810243207890577, 359804.6702529785],
  ['2026-11-24T20:00:00Z', 65.53777518239826, 1.0936409008772225, 0.4547888277544619, 360336.61185945396],
  ['2041-02-03T04:05:06Z', 342.242879811733, -0.25424486124522555, -0.19651241844305825, 359959.4122928551]
];
test('moon series from shared sines and cosines: the same as term by term', () => {
  for (const [t, lam, ra, dec, dist] of MOON) {
    const g = Astro.moonGeo(Date.parse(t));
    assert.ok(Math.abs(g.lam - lam) < 1e-9 && Math.abs(g.ra - ra) < 1e-11 && Math.abs(g.dec - dec) < 1e-11 && Math.abs(g.dist - dist) < 1e-5, t);
  }
});
test('one planet asked for by name: the same as in the full list', () => {
  for (const y of [1970, 2026, 2060]) { const t = Date.UTC(y, 5, 3), all = Astro.planets(t); assert.equal(all.length, 5); for (const p of all) assert.deepEqual(Astro.planets(t, p.n), [p]); }
});
test('a café’s terrace: in front of its house, towards the street, not in the courtyard', () => {
  const ky = 6371008.8 * Math.PI / 180, kx = ky * Math.cos(52.5 * Math.PI / 180), ll = (x, y) => [52.5 + y / ky, 13.4 + x / kx], box = (a, b, c, d) => [ll(a, b), ll(c, b), ll(c, d), ll(a, d), ll(a, b)];
  // a house 30 m wide and 40 m deep around a courtyard; the street runs along its south side, a footpath along the north
  const house = { id: 'h', c: 'building', t: { building: 'yes', height: '20' }, rings: [{ pts: box(0, 0, 30, 40), inner: false }, { pts: box(8, 14, 22, 32), inner: true }] };
  const way = (id, y, highway) => ({ id, c: 'road', t: { highway, name: id }, rings: [{ pts: [ll(-80, y), ll(110, y)] }] });
  const sc = Core.buildScene([house, way('street', -10, 'residential'), way('path', 43, 'footway')], { defaultHeight: 18, lat0: 52.5, lon0: 13.4 });
  const t = Core.terrace(sc, 15, 9); // nearer to the courtyard (5 m) than to the street front (9 m)
  assert.ok(t && !t.open && Math.abs(t.y + 2.5) < 0.6 && Math.abs(t.x - 15) < 4, JSON.stringify(t)); assert.ok(!Core.inBuilding(sc, t.x, t.y));
  assert.deepEqual(Core.terrace(sc, 50, 5), { x: 50, y: 5, open: true }); // its point already outside: as it is
  const big = Core.buildScene([{ id: 'b', c: 'building', t: { building: 'yes', height: '20' }, rings: [{ pts: box(-60, -60, 60, 60), inner: false }] }, way('street', -70, 'residential')], { defaultHeight: 18, lat0: 52.5, lon0: 13.4 });
  assert.equal(Core.terrace(big, 0, 0), null); // deep inside a large building: no terrace claimed
});
test('cafés from the map tiles: their kind, name and place, each in one tile only', () => {
  const f = ofm(14, 8755, 5732).filter((x) => x.c === 'cafe'), [s, w, n, e] = Mvt.tileBox(14, 8755, 5732);
  assert.ok(f.length > 10 && f.some((x) => x.t.kind === 'cafe' && x.t.name) && f.every((x) => ['cafe', 'restaurant', 'bar', 'pub', 'biergarten', 'ice_cream'].includes(x.t.kind)));
  for (const x of f) { const [la, lo] = x.rings[0].pts[0]; assert.ok(la >= s && la <= n && lo >= w && lo <= e); }
  assert.deepEqual(ofm(13, 4377, 2866).filter((x) => x.c === 'cafe'), []); // not in the wider tiles
});
