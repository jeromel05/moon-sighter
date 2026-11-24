// The 3D caption and the list around new moon (the moon too close to the sun) and on a summer evening.
const L = require('./lib');
const cap = "document.getElementById('tNow').textContent + ' || ' + document.getElementById('stars').innerText.replace(/\\n/g, ' / ') + ' || ' + document.getElementById('v3cap').textContent";
module.exports = [
  ...L.ready,
  L.setDate('2026-12-05'), L.atTime('06:00'), { eval: cap, label: '6 Dec 06:00', expect: (v) => /Thin crescent: look low in the SE before dawn/.test(v) || v },
  L.setDate('2026-12-08'), L.atTime('06:00'), { eval: cap, label: '9 Dec 06:00', expect: (v) => (/New moon: it is only up in daytime/.test(v) && /Venus/.test(v)) || v },
  L.setDate('2026-12-11'), L.atTime('18:00'), { eval: cap, label: '11 Dec 18:00', expect: (v) => (/moon below the horizon/.test(v) && /Saturn/.test(v) && !/New moon/.test(v)) || v },
  L.setDate('2026-07-10'), L.atTime('16:10'), { eval: cap, label: '10 Jul 16:10 (day)', expect: (v) => /not dark yet \|\| Too bright for stars/.test(v) || v }, L.atTime('21:30'), { eval: cap, label: '10 Jul 21:30 (twilight)', expect: (v) => /Too bright for stars at 21:30/.test(v) || v },
  L.noErrors
];
