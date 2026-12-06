// Places away from Berlin (phase 0 of docs/global-plan.md): the sky is worked out for the place, in its own time zone.
// The test-only ?place=lat,lon,zone puts the observer there; the map data stays Berlin's.
const L = require('./lib');
const go = (place, iso) => [{ eval: `location.href = location.href.split('#')[0].replace(/&(now|place)=[^&]*/g, '') + '&place=${place}&now=${iso}'; 1` }, { sleep: 1000 }, ...L.ready];
const hm = (tz) => `(t) => new Date(t).toLocaleTimeString('en-GB', { timeZone: '${tz}', hour: '2-digit', minute: '2-digit' })`;
const SYD = '-33.8688,151.2093,Australia/Sydney';
// how high (°) a catalogue star is at a moment, and whether it shows through the city's light (margin > 0)
const star = (name, iso) => `(() => { const i = __ev.skycat.stars.findIndex((s) => s.n === '${name}'), h = __ev.skyNow(Date.parse('${iso}')).s[i]; return [Math.round(h.alt * 180 / Math.PI), h.margin > 0]; })()`;
const centres = (step) => `const out = new Set(); for (const b of ['moon', 'sun']) { __S.body = b; for (let d = 0; d < 365; d += ${step}) out.add(__ev.panoCentre(__ev.trackFor(new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10)))); } __S.body = 'moon'; [...out].sort()`;

module.exports = [
  ...L.ready, { eval: "localStorage.setItem('moonspots-clouds-far', '1'); 1" }, // the forecast outside Berlin: allowed (asked once; see the test world)
  { eval: "[__ev.place.test, __ev.place.tz]", label: 'without ?place: Berlin, in its time zone', expect: (v) => (v[0] === false && v[1] === 'Europe/Berlin') || v },
  // Berlin: every night of 2026 is still 16:00 to 08:00, at the default pin and at Potsdam's edge
  { eval: `const f = ${hm('Europe/Berlin')}, bad = []; for (let d = 0; d < 365; d++) { const ds = new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10); for (const [la, lo] of [[52.499, 13.4177], [52.39, 13.06]]) { const [a, b] = __ev.nightWindow(ds, la, lo); if (f(a) !== '16:00' || f(b) !== '08:00') bad.push(ds + ' ' + f(a) + '–' + f(b)); } } bad.length ? bad.slice(0, 5) : 'all 16:00–08:00'`,
    label: 'Berlin nights unchanged: 16:00 to 08:00 all year', expect: (v) => v === 'all 16:00–08:00' || v },
  // a light sky in Berlin: before dusk, and after dawn
  L.atTime('16:30', (v) => /not dark yet/.test(v) || v), L.atTime('07:55', (v) => /light again/.test(v) || v),
  // the moon's phase glyph as seen from the north: a waxing crescent lit on the right; the spot chart and the 3D sky face south
  L.setDate('2026-12-13'), { eval: "document.getElementById('moonSum').textContent", label: 'Berlin, 13 Dec: 🌒', expect: (v) => /^🌒 Waxing crescent/.test(v) || v },
  { eval: centres(2), label: 'Berlin: the spot chart faces south on every night and day of 2026', expect: (v) => (v.length === 1 && v[0] === 180) || v },
  { eval: "__ev.v3.ang.sky[0] === Math.PI", label: 'Berlin: the 3D sky looks south', expect: (v) => v === true },
  // the compass turns magnetic north into true north with the place's declination (World Magnetic Model): Berlin about 5° east
  { eval: "Math.round(__ev.decl() * 10) / 10", label: 'Berlin: declination about +5°', expect: (v) => (v > 4.5 && v < 5.8) || v },
  // the Southern Cross never rises over Berlin; the whole year's nights at 22:00
  { eval: `const i = __ev.skycat.stars.findIndex((s) => s.n === 'Acrux'); let hi = -90; for (let d = 0; d < 365; d += 5) for (const h of [0, 6, 12, 18]) hi = Math.max(hi, __ev.skyNow(Date.UTC(2026, 0, 1 + d, h)).s[i].alt * 180 / Math.PI); Math.round(hi)`, label: 'Berlin: Acrux stays below the horizon', expect: (v) => v < -20 || v },
  // Christmas Eve in Sydney, 21:05 summer time (10:05 UTC): tonight is the 24th, and every time is Sydney's
  ...go(SYD, '2026-12-24T10:05:00Z'),
  { eval: `const f = ${hm('Australia/Sydney')}, tr = __S.track; [__ev.place.tz, __S.lat, __S.date, document.getElementById('dateLabel').textContent, document.querySelector('#tNow b').textContent, f(tr.t[0]), f(tr.t[tr.n - 1])]`,
    label: 'Sydney: tonight, the time now and the night from 16:00 to 08:00, in Sydney time',
    expect: (v) => (v[0] === 'Australia/Sydney' && v[1] === -33.8688 && v[2] === '2026-12-24' && v[3] === 'Tonight' && v[4] === '21:05' && v[5] === '16:00' && v[6] === '08:00') || v },
  // events for Sydney: the seasons the southern way round, sunrise and sunset in Sydney time (timeanddate: 05:42 and 20:05
  // on 22 December 2027)
  { wait: '__ev.list() && __ev.list().length > 10', label: 'events worked out', ms: 90000 },
  { eval: "__ev.list().filter((e) => e.body === 'sun' && e.icon === '☀').map((e) => e.ds.slice(0, 7) + ' ' + e.title + (/Longest/.test(e.title) ? ' | ' + e.desc : ''))", label: 'Sydney: autumn in March, the shortest day in June, the longest in December',
    expect: (v) => (v.length === 4 && /^2027-03 Autumn equinox$/.test(v[0]) && /^2027-06 Shortest day$/.test(v[1]) && /^2027-09 Spring equinox$/.test(v[2]) && /^2027-12 Longest day \| Sunrise 05:4\d, sunset 20:0\d/.test(v[3])) || v },
  // seen from the south the crescent is lit on the left; the spot chart and the 3D sky face north
  L.setDate('2026-12-13'), { eval: "document.getElementById('moonSum').textContent", label: 'Sydney, 13 Dec: 🌘 (mirrored)', expect: (v) => /^🌘 Waxing crescent/.test(v) || v },
  { eval: centres(2), label: 'Sydney: the spot chart faces north on every night and day', expect: (v) => (v.length === 1 && v[0] === 0) || v },
  { eval: "__ev.v3.ang.sky[0]", label: 'Sydney: the 3D sky looks north', expect: (v) => v === 0 || v },
  // the southern sky: at 02:00 on Christmas night the Southern Cross is up in the south-east, Canopus high, both bright enough
  { eval: `[${star('Acrux', '2026-12-24T15:00:00Z')}, ${star('Canopus', '2026-12-24T15:00:00Z')}]`, label: 'Sydney: Acrux and Canopus up and visible', expect: (v) => (v[0][0] > 15 && v[0][1] && v[1][0] > 50 && v[1][1]) || v },
  L.setDate('2026-12-24'), { eval: "__S.tIdx = Math.round((Date.parse('2026-12-24T15:00:00Z') - __S.track.t[0]) / 300000); document.getElementById('date').onchange(); document.getElementById('tb-sky').click(); await new Promise((r) => setTimeout(r, 400)); new Date(__ev.v3.t).toISOString()", label: 'Sky tab at 02:00 Sydney time', expect: (v) => v === '2026-12-24T15:00:00.000Z' || v },
  { eval: "const b = document.getElementById('v3stars'); if (!b.checked) b.click(); await new Promise((r) => setTimeout(r, 300)); b.checked", label: 'stars on', expect: (v) => v === true },
  { shot: 'sydney-sky', clipFrom: 'card3d' },
  { eval: "__ev.v3.ang.sky[0] = Math.PI; window.dispatchEvent(new Event('resize')); await new Promise((r) => setTimeout(r, 300)); 1" }, { shot: 'sydney-sky-south', clipFrom: 'card3d' }, L.tab('map'),
  { eval: "Math.round(__ev.decl() * 10) / 10", label: 'Sydney: declination about +13°', expect: (v) => (v > 12.3 && v < 13.3) || v },
  // clouds: the 3 × 3 grid of the half-degree cell around Sydney, the same for everyone in it; the place's digits never go out
  { wait: '__S.clouds && __S.clouds.cell', label: 'forecast loaded', ms: 20000 },
  { requests: true, label: "Sydney's forecast asks for its cell's grid only", expect: (urls) => {
    const c = urls.filter((u) => new URL(u).pathname === '/clouds.json' && /latitude=-/.test(u)), q = c.map((u) => decodeURIComponent(u.split('?')[1]));
    return (c.length >= 1 && q.every((x) => x.startsWith('latitude=-34.1667,-34.1667,-34.1667,-34,-34,-34,-33.8333,-33.8333,-33.8333&longitude=150.8333,151,151.1667,150.8333,151,151.1667,150.8333,151,151.1667&') && !/8688|2093/.test(x))) || 'forecast requests: ' + q.join(' ');
  } },
  { eval: "[__S.clouds.cell, __S.clouds.pts.length, __S.clouds.pts[4].lat, __S.clouds.pts[4].lon]", label: "the forecast is kept for Sydney's cell (the test forecast ends before Christmas)", expect: (v) => (v.join() === '-34,151,9,-34,151') || v },
  // the same moment just before 09:00 there: still last night
  ...go(SYD, '2026-12-24T21:50:00Z'),
  { eval: "__S.date", label: 'Sydney 08:50: still the night of the 24th', expect: (v) => v === '2026-12-24' || v },
  // Tromsø (69.6°N): the night starts after lunch in late November, runs noon to noon-ish in the polar night, and stays
  // 16:00–08:00 under the midnight sun; the sun mode's day is the whole day at midsummer and absent in December
  ...go('69.6492,18.9553,Europe/Oslo', '2026-12-20T15:00:00Z'),
  { eval: `const f = ${hm('Europe/Oslo')}, w = (ds) => __ev.nightWindow(ds).map(f).join('–'); [w('2026-12-20'), w('2026-11-24'), w('2026-02-10'), w('2026-06-21'), f(__S.track.t[0]), f(__S.track.t[__S.track.n - 1])]`,
    label: 'Tromsø nights: polar night, late autumn, winter, midsummer; tonight\'s timeline', expect: (v) => (v.slice(0, 4).join() === '13:00–10:00,14:00–09:00,16:00–08:00,16:00–08:00' && v[4] === '13:00' && v[5] === '10:00') || v },
  { wait: '__ev.list() && __ev.list().length > 10', label: 'events worked out', ms: 90000 },
  { eval: "__ev.list().filter((e) => e.icon === '☀' && /day/.test(e.title)).map((e) => e.ds.slice(0, 7) + ' ' + e.title + ': ' + e.desc)", label: 'Tromsø: no sunrise on the shortest day, no sunset on the longest',
    expect: (v) => (v.length === 2 && /^2026-12 Shortest day: The sun stays below the horizon all day/.test(v[0]) && /^2027-06 Longest day: The sun does not set: .* between \d+° and 44° high/.test(v[1])) || v },
  { eval: `const f = ${hm('Europe/Oslo')}, w = (ds) => __ev.dayWindow(ds).map(f).join('–'); [w('2026-06-21'), w('2026-12-20')]`, label: 'Tromsø days: the midnight sun, and no sunrise',
    expect: (v) => (v[0] === '00:00–00:00' && v[1] === '08:00–16:00') || v },
  { eval: "document.querySelector('#bodySeg [data-b=sun]').click(); await new Promise((r) => setTimeout(r, 300)); document.getElementById('moonSum').textContent", label: 'sun mode in the polar night', expect: (v) => /does not rise/.test(v) || v },
  { eval: "document.querySelector('#bodySeg [data-b=moon]').click(); 1" },
  // Singapore (1.3°N): the moon culminates north on some nights and south on others
  ...go('1.3521,103.8198,Asia/Singapore', '2026-12-24T14:00:00Z'),
  { eval: centres(1), label: 'Singapore: the spot chart faces either way through the year', expect: (v) => (v.length === 2) || v },
  // Adelaide: half an hour off the hour (summer time +10:30); the night still runs 16:00–08:00 on whole local hours
  ...go('-34.9285,138.6007,Australia/Adelaide', '2026-12-24T10:35:00Z'),
  { eval: `const f = ${hm('Australia/Adelaide')}, tr = __S.track; [__S.date, document.querySelector('#tNow b').textContent, f(tr.t[0]), f(tr.t[tr.n - 1]), [...document.querySelectorAll('#tl')].length]`, label: 'Adelaide: tonight at 21:05, the night 16:00–08:00',
    expect: (v) => (v[0] === '2026-12-24' && v[1] === '21:05' && v[2] === '16:00' && v[3] === '08:00') || v },
  { wait: '__ev.list() && __ev.list().length > 10', label: 'events worked out', ms: 90000 }, L.noErrors,
  // Fiji, by the 180° meridian: Suva (178.4°E), and Taveuni's east coast (179.9°W), whose forecast cell straddles the meridian
  ...go('-18.1416,178.4419,Pacific/Fiji', '2026-12-24T09:05:00Z'),
  { eval: "[__S.date, document.querySelector('#tNow b').textContent, __ev.place.lon]", label: 'Suva: tonight at 21:05', expect: (v) => (v[0] === '2026-12-24' && v[1] === '21:05') || v },
  { wait: '__S.clouds && __S.clouds.cell', label: 'forecast loaded', ms: 20000 },
  { eval: "__S.clouds.cell", label: "Suva's cell", expect: (v) => v === '-18,178.5' || v },
  ...go('-16.83,-179.93,Pacific/Fiji', '2026-12-24T09:05:00Z'),
  { wait: '__S.clouds && __S.clouds.cell', label: 'forecast loaded', ms: 20000 },
  { eval: "[__S.clouds.cell, __S.clouds.pts.map((p) => p.lon).join(), Math.round(__S.track.alt[__S.tIdx])]", label: "Taveuni (179.9°W): its cell straddles the meridian, and the moon is up",
    expect: (v) => (v[0] === '-17,-180' && v[1] === '179.8333,-180,-179.8333,179.8333,-180,-179.8333,179.8333,-180,-179.8333' && v[2] > 0) || v },
  { wait: '__ev.list() && __ev.list().length > 10', label: 'events worked out', ms: 90000 }, L.noErrors,
  // a Tromsø morning in December: at 09:30 last night is still on (it runs to 10:00); at 10:30 tonight's comes up
  ...go('69.6492,18.9553,Europe/Oslo', '2026-12-21T08:30:00Z'),
  { eval: "[__S.date, document.getElementById('dateLabel').textContent, document.querySelector('#tNow b').textContent]", label: 'Tromsø 09:30: still the night of the 20th, at the current time',
    expect: (v) => (v[0] === '2026-12-20' && v[1] === 'Tonight' && v[2] === '09:30') || v },
  ...go('69.6492,18.9553,Europe/Oslo', '2026-12-21T09:30:00Z'),
  { eval: "__S.date", label: 'Tromsø 10:30: the night of the 21st', expect: (v) => v === '2026-12-21' || v },
  // midsummer in Tromsø: the sun never sets, so "only after dusk" finds nothing; the summary says why
  ...go('69.6492,18.9553,Europe/Oslo', '2026-06-21T20:00:00Z'),
  { eval: "document.querySelector('#tNow').textContent", label: 'Tromsø midsummer: the sky stays light all night', expect: (v) => /no dark sky tonight/.test(v) || v },
  L.noErrors,
];
