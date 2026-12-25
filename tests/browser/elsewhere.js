// Texts that depend on the place: the orbit view's caption and legend by hemisphere, with the place's own name, and solar
// eclipses by how much of the sun the moon covers there.
const L = require('./lib');
const go = (place, iso) => [{ eval: `location.href = location.href.split('#')[0].replace(/&(now|place)=[^&]*/g, '') + '&place=${place}&now=${iso}'; 1` }, { sleep: 800 }, ...L.ready];
const orbit = { eval: "document.getElementById('tb-sky').click(); document.getElementById('chipOrbit').click(); await new Promise((r) => setTimeout(r, 400)); 1" };
const text = "[document.getElementById('v3cap').textContent, document.getElementById('v3leg').textContent]";
// (the moon is 26° north of the equator on 24 November 2026)
const seen = (place, name, label, cap, leg) => [...go(place, '2026-11-24T20:00:00Z'), { wait: `__ev.place.name === '${name}'`, label: name, ms: 20000 }, orbit,
  { eval: text, label: name + ': ' + label, expect: (v) => (cap.test(v[0]) && leg.test(v[1]) && (name === 'Berlin' || !/Berlin/.test(v.join()))) || v }];
const eclipse = (place, name, iso, want) => [...go(place, '2026-11-24T20:00:00Z'),
  { eval: `const e = __ev.solarEclipse(Date.parse('${iso}')); e && e.title + ' | ' + e.desc`, label: 'solar eclipse from ' + name, expect: (v) => want.test(v) || v }];
module.exports = [
  ...L.ready,
  ...seen('52.52,13.405,Europe/Berlin', 'Berlin', 'the moon in the north: high arcs', /Berlin sees high, long arcs\./, /^high arcs\s*low arcs.*Berlin sees it/),
  ...seen('-33.8688,151.2093,Australia/Sydney', 'Sydney', 'the moon in the north: low arcs', /Sydney sees low, short arcs\./, /^low arcs\s*high arcs.*Sydney sees it/),
  { shot: 'sydney-orbit', clipFrom: 'card3d' },
  ...seen('1.3521,103.8198,Asia/Singapore', 'Singapore', 'the arcs hardly change', /Singapore sees arcs of about the same length all month\./, /^north of the equator\s*south of it.*Singapore sees it/),
  // 2 August 2027 is total at Tarifa and in Luxor, partial in Madrid; 6 February 2027 is a ring over Bahía Blanca's coast
  ...eclipse('36.01,-5.61,Europe/Madrid', 'Tarifa', '2027-08-02T10:05:00Z', /^Total solar eclipse \| The moon covers 100% of the sun/),
  ...eclipse('25.69,32.64,Africa/Cairo', 'Luxor', '2027-08-02T10:05:00Z', /^Total solar eclipse \| The moon covers 100% of the sun/),
  ...eclipse('40.4168,-3.7038,Europe/Madrid', 'Madrid', '2027-08-02T10:05:00Z', /^Partial solar eclipse \| The moon covers 8\d% of the sun/),
  ...eclipse('-38.55,-58.74,America/Argentina/Buenos_Aires', 'Necochea', '2027-02-06T16:00:00Z', /^Annular solar eclipse \| The moon covers [89]\d% of the sun/),
  L.noErrors
];
