// Sky events and clouds: past eclipses against published times, the coming year's list, the Pleiades, jumping to an
// event, and the cloud forecast (from the test site) in the summary, the time line, the nights, a spot and Settings.
const L = require('./lib');
const ecl = (fn, iso, label, expect) => ({ eval: `__ev.${fn}(Date.parse('${iso}'))`, label, expect });
const desc = (re) => (v) => (v && re.test(v.desc)) || JSON.stringify(v);
module.exports = [
  ...L.ready,
  { wait: '__ev.list() && __S.clouds', label: 'events worked out, forecast loaded', ms: 60000 },
  // published: 7 Sep 2025 totality 18:30–19:53 UT (umbral magnitude 1.36); 28 Aug 2026 partial, 0.930 at 04:13 UT;
  // 31 Dec 2028 totality 16:16–17:28 UT; 3 Mar 2026 not visible from Berlin. Times here are Berlin time.
  ecl('lunarEclipse', '2025-09-07T18:09:00Z', 'total lunar eclipse 2025', desc(/Totality 19:30–20:53.* The moon rises during it/)),
  ecl('lunarEclipse', '2026-08-28T04:18:00Z', 'partial lunar eclipse 2026', desc(/covers 93% of the moon’s width at 06:1[23]/)),
  ecl('lunarEclipse', '2028-12-31T16:48:00Z', 'total lunar eclipse 2028', desc(/Totality 17:1[56]–18:2[89]/)),
  ecl('lunarEclipse', '2026-03-03T11:38:00Z', 'lunar eclipse not visible in Berlin', (v) => v === null || JSON.stringify(v)),
  ecl('solarEclipse', '2025-03-29T10:58:00Z', 'solar eclipse 2025', desc(/covers 1[4-6]% of the sun/)),
  ecl('solarEclipse', '2026-08-12T17:37:00Z', 'solar eclipse 2026', desc(/covers 8[3-6]% of the sun at 20:\d\d/)),
  { eval: "const l = __ev.list(), k = (re) => l.filter((e) => re.test(e.title)).length; ({ all: l.length, full: k(/Full moon|Supermoon/), meteors: k(/meteor/), seasons: k(/equinox|Longest|Shortest/), pairs: k(/near|meets/), dark: k(/New moon: dark nights/), sorted: l.every((e, i) => !i || l[i - 1].t <= e.t) })", label: 'the coming year', expect: (v) => (v.all >= 25 && v.full >= 12 && v.meteors >= 3 && v.seasons === 4 && v.pairs >= 5 && v.dark >= 12 && v.sorted) || JSON.stringify(v) },
  { eval: "__ev.list().filter((e) => /Pleiades/.test(e.title)).length", label: 'the moon by the Pleiades', expect: (v) => v >= 1 || 'none' },
  { eval: "[...document.querySelectorAll('#events .it')].length + ' rows; ' + document.getElementById('evMore').textContent", label: 'events card', expect: (v) => /^5 rows; Show all \d+ in the next year$/.test(v) || v },
  { eval: "document.getElementById('evMore').click(); document.querySelectorAll('#events .it').length", label: 'show all', expect: (v) => v > 5 },
  // the forecast from the test site
  { eval: "({ pts: __S.clouds.pts.length, hours: __S.clouds.pts[0].c.length, info: document.getElementById('cloudInfo').textContent, sum: document.getElementById('cloudSum').textContent, now: document.getElementById('tNow').textContent })", label: 'clouds', expect: (v) => (v.pts === 9 && v.hours === 384 && /^Updated \d\d:\d\d · covers the next 16 days$/.test(v.info) && /^☁ Forecast: /.test(v.sum) && /☁ \d+% /.test(v.now)) || JSON.stringify(v) },
  { eval: "const d = __ev.list().find((e) => /New moon/.test(e.title)); d.title + ': ' + d.desc", label: 'a new-moon event', expect: (v) => /^New moon: dark nights: From \d+ \w+ to \d+ \w+ the moon is out of the way/.test(v) || v },
  // the test forecast has fog every morning from 04:00 to 07:00 UTC
  L.setDate(new Date(Date.now() + 86400000).toISOString().slice(0, 10)), L.atTime('06:00', (v) => / · 🌫 fog \(300 m visibility\)$/.test(v) || v),
  { eval: "document.getElementById('cloudSum').textContent", label: 'cloud story mentions the fog', expect: (v) => /foggy/.test(v) || v },
  { eval: "const e = document.querySelector('#events .it'); const b = e.querySelector('b').textContent; e.click(); await new Promise((r) => setTimeout(r, 900)); [b, document.getElementById('dateLabel').textContent]", label: 'jump to the first event', expect: (v) => v[0].replace(/^\w+ /, '') === v[1].replace(/^\w+ /, '') || v[1] === 'Tonight' || v },
  ...L.search,
  { eval: "[...document.querySelectorAll('#nights .it')].slice(0, 3).map((d) => d.innerText.replace(/\\n/g, ' '))", label: 'clouds in the coming nights', expect: (v) => v.every((r) => /☁ \d+%/.test(r)) || v },
  { eval: "document.querySelector('#top .it').click(); await new Promise((r) => setTimeout(r, 600)); document.getElementById('spotInfo').innerText", label: 'clouds on the spot card', expect: (v) => /☁ Forecast for those hours: \d+% cloud on average/.test(v) || v },
  { eval: "document.querySelector('#bodySeg [data-b=sun]').click(); [...document.querySelectorAll('#events .it')].map((d) => d.querySelector('.evi').textContent).join('')", label: 'sun-mode events', expect: (v) => /^[☀◐]+$/.test(v) || v },
  { eval: "document.getElementById('cloudOn').click(); [document.getElementById('cloudInfo').textContent, document.getElementById('cloudSum').classList.contains('hide'), document.getElementById('tNow').textContent]", label: 'clouds off', expect: (v) => (v[0] === 'Off: no request is made.' && v[1] && !/☁/.test(v[2])) || v },
  L.noErrors
];
