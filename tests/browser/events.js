// Sky events and clouds: past eclipses against published times, the coming year's list, the Pleiades, a link on each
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
  L.tab('events'),
  { eval: "[...document.querySelectorAll('#events .it')].length + ' rows in ' + document.querySelectorAll('#events .evm').length + ' months; first: ' + document.querySelector('#events .evm').textContent", label: 'events tab', expect: (v) => /^\d\d+ rows in 1[23] months; first: November 2026$/.test(v) || v },
  // the date a row is listed under is the day it happens: a morning moment under its own date (it once read "Sun 29 Nov ·
  // Moon near Jupiter … at 07:15", which is Monday morning), the small hours under both days of their night
  { eval: "const day = (t) => +new Date(t).toLocaleDateString('en-GB', { timeZone: 'Europe/Berlin', day: 'numeric' }); [...document.querySelectorAll('#events .it')].map((d) => { const e = __ev.list()[+d.dataset.k], b = d.querySelector('.evt b').textContent; return new RegExp('\\\\b' + day(e.t) + '\\\\b').test(b) ? '' : b + ' / ' + new Date(e.t).toISOString() + ' ' + e.title; }).filter(Boolean)", label: 'every row under the day it happens', expect: (v) => v.length === 0 || v },
  { eval: "const h = (re) => { const d = [...document.querySelectorAll('#events .it')].find((x) => re.test(x.textContent)); return d && d.querySelector('.evt b').textContent; }; [h(/Moon near Jupiter.*07:15/), h(/Geminids/)]", label: 'a morning event and a small-hours one', expect: (v) => (v[0] === 'Mon 30 Nov' && v[1] === 'Sun 13 – Mon 14 Dec') || v },
  // rarer events: how often and when the last one was, from the past 20 years; the rare ones highlighted
  { eval: "const l = __ev.list(), f = (k) => l.find((e) => e.kind === k); [f('opp-Mars') && f('opp-Mars').ds, f('lunar-pen') && f('lunar-pen').ds, f('solar') && f('solar').ds]", label: 'rare events of the coming year', expect: (v) => JSON.stringify(v) === '["2027-02-19","2027-02-20","2027-08-02"]' || JSON.stringify(v) },
  { eval: "[...document.querySelectorAll('#events .it')].filter((d) => /Mars at opposition|Supermoon|Penumbral|solar eclipse/.test(d.textContent)).map((d) => (d.classList.contains('rare') ? 'rare: ' : '') + d.querySelector('.evt b').textContent + ' ' + (d.querySelector('.evf') || {}).textContent)", label: 'rare in the list',
    expect: (v) => v.length === 4 && v.some((r) => /^rare: Fri 19 – Sat 20 Feb About every 2 years · last one 2 years ago$/.test(r)) && v.some((r) => /^rare: Sat 20 – Sun 21 Feb About every 3 years from here · last one 3 years ago$/.test(r)) && v.some((r) => /^\w+ 23 – \w+ 24 Dec About 2 a year · last one 12 months ago$/.test(r)) && v.some((r) => /^\w+ 22 Jan About 2 a year · the one before on 23 Dec$/.test(r)) || JSON.stringify(v) },
  { eval: "const e = __ev.list().find((e) => e.rare && e.rare.hist && e.rare.prev != null), p = e.rare.prev, ds = e.rare.prevDs; const out = [1.2, 2, 13, 20, 200].map((d) => { e.rare.prev = Date.now() - d * 864e5; e.rare.prevDs = null; return __ev.rareLine(e).split('last one ')[1]; }); e.rare.prev = p; e.rare.prevDs = ds; out", label: 'the last one: days, weeks, months ago', expect: (v) => JSON.stringify(v) === '["1 day ago","2 days ago","13 days ago","3 weeks ago","7 months ago"]' || v },
  { eval: "document.querySelector('#bodySeg [data-b=sun]').click(); await new Promise((r) => setTimeout(r, 300)); const d = [...document.querySelectorAll('#events .it')].find((x) => /solar eclipse/.test(x.textContent)); const r = d ? (d.classList.contains('rare') ? 'rare: ' : '') + d.querySelector('.evf').textContent : 'none'; document.querySelector('#bodySeg [data-b=moon]').click(); r", label: 'the solar eclipse in sun mode', expect: (v) => /^rare: About every 3 years from here · last one \d+ (weeks|months) ago$/.test(v) || v },
  L.tab('map'),
  // the forecast from the test site
  { eval: "({ pts: __S.clouds.pts.length, hours: __S.clouds.pts[0].c.length, info: document.getElementById('cloudInfo').textContent, now: document.querySelector('#tNow .t2').textContent, icon: !!document.querySelector('#tNow .t2 .ico') })", label: 'clouds', expect: (v) => (v.pts === 9 && v.hours === 384 && /^Updated \d\d:\d\d · covers the next 16 days$/.test(v.info) && /^\d+% \w/.test(v.now) && v.icon) || JSON.stringify(v) },
  { eval: "const d = __ev.list().find((e) => /New moon/.test(e.title)); d.title + ': ' + d.desc", label: 'a new-moon event', expect: (v) => /^New moon: dark nights: From \d+ \w+ to \d+ \w+ the moon is out of the way/.test(v) || v },
  // the test forecast has fog every morning from 04:00 to 07:00 UTC (tomorrow by the tests' clock, as the forecast: the
  // real date runs out of the forecast's 16 days)
  L.setDate(new Date((process.env.FAKE_NOW ? Date.parse(process.env.FAKE_NOW) : Date.now()) + 86400000).toISOString().slice(0, 10)), L.atTime('06:00', (v) => /fog \(300 m visibility\)$/.test(v) || v),
  L.setDate('2026-11-24'), // back to tonight for the search below
  { eval: "const e = document.querySelector('#events .it a.evl'); [e.tagName, /^https:\\/\\/en\\.wikipedia\\.org\\/wiki\\//.test(e.href)]", label: 'the first event links to its page', expect: (v) => (v[0] === 'A' && v[1]) || v },
  ...L.search,
  { eval: "[...document.querySelectorAll('#nights .it')].slice(0, 3).map((d) => (d.querySelector('.nc .ico') ? 'icon ' : '') + d.innerText.replace(/\\n/g, ' '))", label: 'clouds in the coming nights', expect: (v) => v.every((r) => /^icon .* \d+% /.test(r)) || v },
  { eval: "document.querySelector('#top .it').click(); await new Promise((r) => setTimeout(r, 600)); document.getElementById('spotInfo').innerText", label: 'clouds on the spot card', expect: (v) => /\n\d+% cloud(\n| · )/.test(v) || v },
  { eval: "document.querySelector('#bodySeg [data-b=sun]').click(); [...document.querySelectorAll('#events .it')].map((d) => d.querySelector('.evi svg').dataset.e).join('')", label: 'sun-mode events', expect: (v) => /^[☀◐]+$/.test(v) || v },
  { eval: "document.getElementById('cloudOn').click(); [document.getElementById('cloudInfo').textContent, !document.getElementById('cloudSum'), !document.querySelector('#tNow .ico')]", label: 'clouds off', expect: (v) => (v[0] === 'Off: no request is made.' && v[1] && v[2]) || v },
  L.noErrors
];
