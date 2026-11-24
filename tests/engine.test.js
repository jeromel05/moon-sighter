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
