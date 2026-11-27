// Sun mode: texts, the share of spots in the sun at midday in June and December, a spot's sunny hours,
// Tempelhofer Feld in sun all day, the 3D sun path, and back to the moon.
const L = require('./lib');
const share = "(() => { const v = __S.vis, n = __S.track.n, k = __S.tIdx; let c = 0; for (let i = 0; i < __S.cand.n; i++) if (v.clr[i * n + k] > 0) c++; return Math.round(100 * c / __S.cand.n); })()";
module.exports = [
  ...L.ready,
  { eval: "document.querySelector('#bodySeg [data-b=sun]').click(); [document.getElementById('dateLabel').textContent, document.getElementById('go').textContent, document.getElementById('chipTotal').textContent, document.getElementById('stars').classList.contains('hide'), document.getElementById('moonSum').textContent]", label: 'sun texts', expect: (v) => (v[0] === 'Today' && v[1] === 'Find sunny spots here' && v[2] === 'Whole day' && v[3] && /^☀ Sunrise \d\d:\d\d · sunset \d\d:\d\d/.test(v[4])) || v },
  ...L.search,
  L.setDate('2026-06-21'),
  { eval: "document.getElementById('moonSum').textContent", label: 'midsummer', expect: (v) => /Sunrise 04:4\d · sunset 21:3\d · highest 61°/.test(v) || v },
  L.atTime('13:00'), { eval: share + " + '% in the sun'", label: '21 Jun 13:00', expect: (v) => (parseInt(v) >= 40 && parseInt(v) <= 85) || v },
  { eval: 'window.__june = ' + share + '; 1' },
  L.setDate('2026-12-21'), L.atTime('12:00'), { eval: share + " + '% in the sun'", label: '21 Dec 12:00 (sun 14° high)', expect: (v) => (parseInt(v) >= 15 && parseInt(v) < 60) || v },
  { eval: share + ' < window.__june', label: 'less sun in December', expect: (v) => v === true },
  // the best-spots list follows the time: nothing in the sun before sunrise, a ranked list once it is up
  L.setDate('2026-06-21'), L.atTime('04:00'), { eval: "[document.querySelectorAll('#top .it').length, document.getElementById('top').innerText]", label: 'best spots at 04:00', expect: (v) => (v[0] === 0 && /No spot here is in the sun at this time/.test(v[1])) || JSON.stringify(v) },
  L.atTime('13:00'), { eval: "document.querySelectorAll('#top .it').length", label: 'best spots at 13:00', expect: (v) => v >= 3 || v },
  // the sun's colour follows its height: amber at 13:00, red-orange just before sunset (the page accent too)
  { eval: "[getComputedStyle(document.body).getPropertyValue('--moon').trim(), __S.track.alt[__S.tIdx].toFixed(0)]", label: 'colour at 13:00', expect: (v) => (v[0] === 'rgb(255, 181, 71)' || v[0] === 'rgb(255,181,71)') || JSON.stringify(v) },
  L.atTime('21:20'), { eval: "const c = getComputedStyle(document.body).getPropertyValue('--moon').replace(/\\s/g, ''), m = /rgb\\((\\d+),(\\d+),(\\d+)\\)/.exec(c); [c, __S.track.alt[__S.tIdx].toFixed(1), m && +m[2] < 140]", label: 'colour just before sunset', expect: (v) => v[2] === true || JSON.stringify(v) },
  // the sunset view: spots that keep the low evening sun, the timeline 20 minutes before sunset
  { eval: "document.getElementById('chipSunset').click(); await new Promise((r) => setTimeout(r, 300)); const a = __S.track.alt[__S.tIdx]; [document.getElementById('topH').textContent, document.querySelectorAll('#top .it').length, a > 0 && a <= 6, document.getElementById('legend').textContent]", label: 'sunset view',
    expect: (v) => (v[0] === 'Sunset spots' && v[1] >= 1 && v[2] === true && /^longest at sunset/.test(v[3])) || JSON.stringify(v) },
  { eval: "const names = [...document.querySelectorAll('#top .it b')].map((b) => b.textContent); document.querySelector('#top .it').click(); await new Promise((r) => setTimeout(r, 500)); [new Set(names).size === names.length, document.getElementById('spotLine').textContent]", label: 'a sunset spot opens at its last sun',
    expect: (v) => (v[0] && /^At \d\d:\d\d: in the sun/.test(v[1])) || JSON.stringify(v) },
  { eval: "document.querySelector('.chip[data-mode=now]').click(); 1" }, L.atTime('13:00'),
  { eval: "document.querySelector('#top .it').click(); await new Promise((r) => setTimeout(r, 600)); document.getElementById('spotInfo').innerText.replace(/\\n/g, ' | ')", label: 'sunniest spot', expect: (v) => /In the sun \d\d:\d\d–\d\d:\d\d.* \| At 13:00: in the sun/.test(v) || v },
  { wait: "document.querySelectorAll('#nights .it').length === 14", label: 'coming days listed', ms: 30000 }, // filled in the background
  { eval: "[...document.querySelectorAll('#nights .it')].length + ' days: ' + document.querySelector('#nights .it').innerText.replace(/\\n/g, ' ')", label: 'coming days', expect: (v) => /^14 days: Sun 21 Jun .*\d+ h/.test(v) || v },
  { eval: "document.getElementById('tb-sky').click(); document.getElementById('card3d').scrollIntoView(); [document.getElementById('v3cap').textContent, document.getElementById('chipOrbit').classList.contains('hide')]", label: '3D sun path', expect: (v) => (/^Sunrise 04:4\d in the NE, highest 61° at 13:1\d, sunset 21:3\d in the NW/.test(v[0]) && v[1]) || v },
  { shot: 'sun3d', clipFrom: 'card3d' }, L.tab('map'),
  // tomorrow, within the forecast: real sunshine in the summary and on a spot's card
  { eval: "const d = document.getElementById('date'); d.value = new Date(Date.now() + 86400000).toISOString().slice(0, 10); d.onchange(); document.getElementById('dateLabel').textContent", label: 'tomorrow', expect: (v) => v === 'Tomorrow' || v },
  L.atTime('12:00'),
  { eval: "document.querySelector('#top .it').click(); await new Promise((r) => setTimeout(r, 500)); document.getElementById('spotInfo').innerText", label: 'sunshine on the spot card', expect: (v) => /\d+% cloud · (.* · )?about .* of sun\n/.test(v) || v },
  // sharing hands name, times and a map link to the share sheet (stubbed here)
  { eval: "navigator.share = (d) => { window.__shared = d; return Promise.resolve(); }; document.getElementById('shareSpot').click(); await new Promise((r) => setTimeout(r, 200)); window.__shared", label: 'share a spot', expect: (v) => (v && /^Sunny spot: .+, in the sun \d\d:\d\d–\d\d:\d\d/.test(v.text) && /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=52\.\d+,13\.\d+$/.test(v.url)) || JSON.stringify(v) },
  // a spot on an east–west street: the card lists the days the sun lines up with it
  { eval: "const C = __S.cand; let pick = -1; for (let i = 0; i < C.n && pick < 0; i++) { if (C.type[i] !== 0 || !C.name[i] || !(C.side[i] >= 0)) continue; const r = C.side[i] * Math.PI / 180, st = Core.streetAt(__S.scene, C.x[i] - Math.sin(r) * C.off[i], C.y[i] - Math.cos(r) * C.off[i]); if (st && Math.abs(st.bearing - 90) < 12) pick = i; } __ev.select(pick); await new Promise((r) => setTimeout(r, 500)); document.getElementById('spotInfo').innerText", label: 'sun along an east–west street', expect: (v) => /, (north|south) side\n[\s\S]*\nSun straight down the street (these days|around \d+ \w+) \(\d\d:\d\d\)\n/.test(v) || v }, // which dates depends on how open the street's ends are (the engine tests check them on an open street)
  // Tempelhofer Feld, an open field: the centre gets sun all the time the sun is up
  L.pin(52.4745, 13.4010, true), { wait: "__S.cand && __S.vis && !__S.busy && document.querySelector('#nights .it') && Math.abs(__S.lat - 52.4745) < 1e-6", label: 'Tempelhofer Feld', ms: 120000 },
  { eval: "(() => { const C = __S.cand, v = __S.vis, [x0, y0] = __S.cxy; let best = -1, bd = 1e9; for (let i = 0; i < C.n; i++) { const d = (C.x[i] - x0) ** 2 + (C.y[i] - y0) ** 2; if (d < bd) { bd = d; best = i; } } const tr = __S.track; let up = 0; for (let k = 0; k < tr.n; k++) if (tr.alt[k] > 0) up++; return [v.mins[best], up * 5]; })()", label: 'sun all day in the middle of the field', expect: (v) => v[0] === v[1] || 'minutes in sun / sun up: ' + v },
  { eval: "document.querySelector('#bodySeg [data-b=moon]').click(); [document.getElementById('go').textContent, document.getElementById('chipTotal').textContent, document.getElementById('stars').classList.contains('hide'), document.getElementById('v3H').textContent]", label: 'back to the moon', expect: (v) => (v[1] === 'Whole night' && !v[2] && v[3] === 'The moon’s path in 3D') || v },
  L.noErrors
];
