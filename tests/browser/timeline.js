// Scrubbing the timeline on a fixed night (23–24 Nov 2026) moves the time, the planets-and-stars list and the 3D sky.
const L = require('./lib');
const hourIs = (h) => (v) => v.startsWith(h) || 'time line: ' + v;
module.exports = [
  ...L.ready, L.setDate('2026-11-23'),
  L.tapTimeline(1 / 16, '17:00', hourIs('17:00')), L.tapTimeline(3 / 16, '19:00', hourIs('19:00')), L.tapTimeline(7 / 16, '23:00', hourIs('23:00')),
  L.tapTimeline(12 / 16, '04:00', hourIs('04:00')), L.tapTimeline(14.5 / 16, '06:30', hourIs('06:30')),
  { eval: "document.getElementById('stars').innerText", label: 'list at 06:30', expect: (v) => /Jupiter/.test(v) && /Big Dipper|Orion|Gemini|Leo|Auriga/.test(v) },
  L.tapTimeline(1 / 16, '17:00 again', hourIs('17:00')),
  { eval: "document.getElementById('stars').innerText", label: 'list at 17:00 (twilight)', expect: (v) => /Nothing bright enough high up at 17:00/.test(v) || v }, // twilight plus the full moon hide everything,
  { eval: "document.getElementById('v3stars').click(); document.getElementById('v3t').textContent", label: '3D clock follows', expect: (v) => /17:00/.test(v) },
  { eval: "document.getElementById('tb-sky').click(); document.getElementById('card3d').scrollIntoView(); 1" }, { sleep: 300 }, { shot: 'sky1700', clipFrom: 'card3d' },
  L.noErrors
];
