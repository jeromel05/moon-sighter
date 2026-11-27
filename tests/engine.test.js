// Engine tests in Node (no browser): node --test tests/
// Positions are compared with PyEphem (tests/fixtures/ephem.json, made by tests/fixtures/make-ephem.py).
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');
const { Astro, Core } = require('../tools/load.js');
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
  const hm = (y, m, d, h, mi) => { const p = Core.berlinParts(Core.berlinToUTC(y, m, d, h, mi)); return [p.y, p.m, p.d, p.h, p.mi]; };
  assert.deepEqual(hm(2026, 3, 28, 22, 0), [2026, 3, 28, 22, 0]); // the evening before summer time starts
  assert.deepEqual(hm(2026, 3, 29, 4, 0), [2026, 3, 29, 4, 0]); // after the switch
  assert.deepEqual(hm(2026, 10, 25, 4, 0), [2026, 10, 25, 4, 0]); // after winter time starts
  assert.equal(Core.berlinToUTC(2026, 7, 1, 12, 0), Date.UTC(2026, 6, 1, 10, 0)); // CEST is UTC+2
  assert.equal(Core.berlinToUTC(2026, 1, 1, 12, 0), Date.UTC(2026, 0, 1, 11, 0)); // CET is UTC+1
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

test('the moon track samples the night every 5 minutes', () => {
  const st = Core.berlinToUTC(2026, 11, 24, 16, 0), en = Core.berlinToUTC(2026, 11, 25, 8, 0);
  const tr = Core.makeTrack(Astro, st, en, 5, LAT, LON), sun = Core.makeTrack(Astro, st, en, 5, LAT, LON, 'sun');
  assert.equal(tr.n, 16 * 12 + 1);
  assert.ok(Math.max(...tr.alt) > 55, 'the full moon of 24 Nov 2026 stands high'); // it culminates near 63°
  assert.deepEqual([...sun.alt], [...sun.salt], 'in sun mode the track is the sun');
});

test('sun along a street: an east–west street lines up near the equinoxes, a north–south one never', () => {
  const day0 = Core.berlinToUTC(2027, 1, 1, 0, 0), flat = () => 1.5, month = (j) => new Date(day0 + j * 864e5).getUTCMonth() + 1;
  const ew = Core.sunAlignments(Astro, 52.5, 13.4, 90, flat, day0, 365);
  assert.deepEqual(ew.map((r) => (r.set ? 'set ' : 'rise ') + month(r.best.j)), ['rise 3', 'set 3', 'rise 9', 'set 9']);
  for (const r of ew) assert.ok(r.best.alt > 1.8 && r.best.alt < 7.5, 'low over the skyline: ' + r.best.alt.toFixed(1) + '°');
  assert.deepEqual(Core.sunAlignments(Astro, 52.5, 13.4, 0, flat, day0, 365), []);
  // a street pointing 120° catches the summer sunsets (towards 300°) for weeks around the solstice
  const se = Core.sunAlignments(Astro, 52.5, 13.4, 120, flat, day0, 365).filter((r) => r.set);
  assert.ok(se.length === 1 && month(se[0].first) === 5 && month(se[0].last) === 7, JSON.stringify(se));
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
