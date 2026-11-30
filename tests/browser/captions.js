// The 3D caption around new moon (the moon too close to the sun).
const L = require('./lib');
// read on the Sky tab, as a user would: the 3D view (and its caption) is drawn only while its tab is open
const cap = "document.getElementById('tb-sky').click(); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 50))); const v = document.getElementById('tNow').textContent + ' || ' + document.getElementById('v3cap').textContent; document.getElementById('tb-map').click(); v";
module.exports = [
  ...L.ready,
  L.setDate('2026-12-05'), L.atTime('06:00'), { eval: cap, label: '6 Dec 06:00', expect: (v) => /Thin crescent: low in the SE before dawn/.test(v) || v },
  L.setDate('2026-12-08'), L.atTime('06:00'), { eval: cap, label: '9 Dec 06:00', expect: (v) => /New moon: up by day only, not visible/.test(v) || v },
  L.setDate('2026-12-11'), L.atTime('18:00'), { eval: cap, label: '11 Dec 18:00', expect: (v) => (/moon below the horizon/.test(v) && !/New moon/.test(v)) || v },
  L.noErrors
];
