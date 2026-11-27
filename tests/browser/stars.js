// The planets-and-stars list on fixed nights: a dark new-moon night, an evening, a full-moon night.
const L = require('./lib');
const list = "document.getElementById('tNow').textContent + ' || ' + document.getElementById('stars').innerText.replace(/\\n/g, ' / ')";
module.exports = [
  ...L.ready,
  L.setDate('2026-12-09'), L.atTime('02:00'), { eval: list, label: '9–10 Dec 02:00 (new moon)', expect: (v) => (/Jupiter/.test(v) && /Mars/.test(v) && /Orion/.test(v)) || v },
  L.atTime('20:00'), { eval: list, label: '9 Dec 20:00', expect: (v) => (/Saturn/.test(v) && /Big Dipper/.test(v)) || v },
  L.setDate('2026-11-23'), L.atTime('02:00'), { eval: list, label: '24 Nov 02:00 (full moon)', expect: (v) => (/moon 47° high in the WSW/.test(v) && /Jupiter/.test(v)) || v },
  { eval: "document.getElementById('v3stars').click(); document.getElementById('tb-sky').click(); document.getElementById('card3d').scrollIntoView(); 1" }, { sleep: 300 }, { shot: 'sky3d', clipFrom: 'card3d' },
  L.noErrors
];
