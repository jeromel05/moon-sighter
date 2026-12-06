// The whole world (phase 1 of docs/global-plan.md): the place follows the pin away from Berlin. A new place brings its
// time zone, tonight, events, forecast cell and name, and clears the old spots; where there is no map data there is no
// spot search. Back near Berlin, everything is Berlin's again.
const L = require('./lib');
const placeNow = "[__ev.place.home, __ev.place.tz, __ev.place.name, __ev.place.lat, __S.date, document.getElementById('dateLabel').textContent, document.getElementById('zoneLbl').classList.contains('hide') ? '' : document.getElementById('zoneLbl').textContent, -new Date().getTimezoneOffset()]"; // … and the browser's own UTC offset (minutes)
// the map's projection and what the names layer wrote: [home?, its centre, places named]
const mapNow = "drawMap(); [__ev.mp.home, Math.round(__ev.mp.lat0 * 100) / 100, Math.round(__ev.mp.lon0 * 100) / 100, __ev.names.n ? __ev.names.n.places : 0]".replace('drawMap()', '__ev.drawMap()');
// tap the map where a place is (as a finger would), from the map's own projection and view
const tapAt = (lat, lon) => ({ eval: `const cv = document.getElementById('map'), r = cv.getBoundingClientRect(), V = __S.view, [x, y] = __ev.mp.toXY(${lat}, ${lon}), W = cv.clientWidth, H = parseFloat(cv.style.height); const px = r.left + (x - V.cx) * V.scale + W / 2, py = r.top + H / 2 - (y - V.cy) * V.scale; for (const t of ['pointerdown', 'pointerup']) cv.dispatchEvent(new PointerEvent(t, { clientX: px, clientY: py, pointerType: 'touch', pointerId: 7, bubbles: true })); await new Promise((res) => setTimeout(res, 300)); [Math.round(px - r.left), Math.round(py - r.top)]` });
const searchState = "[!!__S.cand, document.getElementById('topCard').classList.contains('hide'), document.getElementById('nightsCard').classList.contains('hide'), document.getElementById('go').classList.contains('gone'), __ev.dataHere()]";
module.exports = [
  ...L.ready, { wait: '__ev.world.towns && __ev.world.land', label: 'world data loaded', ms: 30000 },
  { eval: "[__ev.world.towns.n, __ev.world.land.length, __ev.townNear(-33.87, 151.21), __ev.townNear(-33.80, 151.0), __ev.townNear(0, -150)]", label: 'towns: a place takes the name of the town that dominates it, none at sea',
    expect: (v) => (v[0] > 30000 && v[1] > 1000 && v[2] === 'Sydney' && v[3] === 'Sydney' && v[4] === '') || v },
  // Berlin: the place is Berlin, the times are Berlin's (no label while the browser's clock is Berlin's too)
  { eval: placeNow, label: 'in Berlin', expect: (v) => (v[0] === true && v[1] === 'Europe/Berlin' && v[2] === 'Berlin' && v[4] === '2026-11-24' && v[5] === 'Tonight' && (v[6] === '') === (v[7] === 60)) || v },
  ...L.search,
  { eval: searchState, label: 'results in Kreuzberg', expect: (v) => (v[0] && !v[1] && !v[2] && v[4]) || v },
  // a town picked near Berlin (Potsdam, from the world's towns) keeps the place Berlin, and the results
  { eval: "[__ev.placeFollow(52.39, 13.06, { name: 'Potsdam', tz: 'Europe/Berlin' }), __ev.place.home, !!__S.cand]", label: 'a town near Berlin: still Berlin, results kept', expect: (v) => (v[0] === false && v[1] && v[2]) || v },
  // Sydney: 07:00 on 25 November there, so tonight is still the night of the 24th; the old spots are gone, and there is
  // no map data for a spot search
  L.pin(-33.8688, 151.2093),
  { eval: placeNow, label: 'Sydney: its zone, its name, its night', expect: (v) => (v[0] === false && v[1] === 'Australia/Sydney' && v[2] === 'Sydney' && v[3] === -33.8688 && v[4] === '2026-11-24' && v[5] === 'Tonight' && (v[6] === 'Sydney time') === (v[7] !== 660)) || v },
  { eval: "document.getElementById('dateLabel').parentElement.title || 'no title (the browser is on Sydney time)'", label: 'the date says whose clock it shows', expect: (v) => /Sydney time \(UTC\+11\)|browser is on Sydney time/.test(v) || v },
  { shot: 'sydney-top', clipFrom: 'topbar' },
  { eval: "document.querySelector('#tNow b').textContent", label: 'the timeline is at 07:00 Sydney time', expect: (v) => v === '07:00' || v },
  { eval: searchState, label: 'Sydney: the old spots are gone; a search button (the street map, asked first)', expect: (v) => (!v[0] && v[1] && !v[3] && v[4]) || v },
  { sleep: 700 }, { eval: mapNow, label: 'the map is centred on Sydney, and names it', expect: (v) => (v[0] === false && v[1] === -33.87 && v[2] === 151.21 && v[3] >= 1) || v },
  { shot: 'sydney-map', clipFrom: 'mapCard' },
  // the whole earth: zoom out, and tap Tokyo on it; the place goes there and the map is re-centred, the pin where it was tapped
  { eval: "__S.view.scale = 1.2e-5; __S.view.cx = 0; __S.view.cy = 0; __ev.drawMap(); 1" }, { shot: 'world-map', clipFrom: 'mapCard' },
  { eval: mapNow, label: 'zoomed out: the biggest towns named', expect: (v) => (v[3] >= 5) || v },
  tapAt(35.68, 139.76),
  { eval: "const [x, y] = __ev.mp.toXY(__S.lat, __S.lon), V = __S.view, cv = document.getElementById('map'); [__ev.place.tz, __ev.place.name, __ev.mp.home, Math.round(__ev.mp.lat0), Math.round((x - V.cx) * V.scale + cv.clientWidth / 2), Math.round(parseFloat(cv.style.height) / 2 - (y - V.cy) * V.scale)]",
    label: 'tapped Tokyo on the world map: the place and the map go there, the pin under the finger', expect: (v) => (v[0] === 'Asia/Tokyo' && v[1] === 'Tokyo' && v[2] === false && v[3] === 36) || v },
  // Fiji, astride the 180° meridian: centred on Taveuni (179.9°W), the islands on both sides are drawn whole
  L.pin(-16.83, -179.93), { sleep: 700 }, { eval: "__S.view.scale = 0.0015; __ev.drawMap(); [__ev.place.tz, __ev.mp.lon0]", label: 'Fiji', expect: (v) => (v[0] === 'Pacific/Fiji' && v[1] === -179.93) || v },
  { shot: 'fiji-map', clipFrom: 'mapCard' },
  L.pin(-33.8688, 151.2093),
  // its events: the seasons the southern way round
  { wait: '__ev.list() && __ev.list().length > 10', label: 'events worked out for Sydney', ms: 90000 },
  { eval: "__ev.list().filter((e) => e.icon === '☀').map((e) => e.ds.slice(5, 7) + ' ' + e.title).sort()", label: 'Sydney: the shortest day in June', expect: (v) => v.includes('06 Shortest day') || v },
  // its forecast: the 3 × 3 grid of its half-degree cell, nothing finer
  // the forecast outside Berlin is asked for once: until then nothing goes out; "No thanks" sticks, Settings changes it
  { eval: "const cl = () => performance.getEntriesByType('resource').filter((e) => /clouds\\.json\\?latitude=-/.test(e.name)).length; window.__cl = cl; [!document.getElementById('farAsk').classList.contains('hide'), cl(), __S.clouds, document.getElementById('cloudInfo').textContent]",
    label: 'Sydney: the question, and no forecast request yet', expect: (v) => (v[0] && v[1] === 0 && v[2] === null && /only if you allow it outside Berlin/.test(v[3])) || v },
  { shot: 'far-ask', clipFrom: 'mapCard' },
  { eval: "document.getElementById('farNo').click(); await new Promise((r) => setTimeout(r, 400)); [document.getElementById('farAsk').classList.contains('hide'), __cl(), document.getElementById('cloudFar').checked, localStorage.getItem('moonspots-clouds-far')]",
    label: 'No thanks: no request, and it is remembered', expect: (v) => (v[0] && v[1] === 0 && !v[2] && v[3] === '0') || v },
  { eval: "document.getElementById('cloudFar').click(); 1" },
  { wait: "__S.clouds && __S.clouds.cell === '-34,151'", label: "Sydney's forecast", ms: 20000 },
  { eval: "performance.getEntriesByType('resource').map((e) => decodeURIComponent(e.name)).filter((n) => /\\/clouds\\.json\\?latitude=/.test(n))", label: 'the forecast requests name only cells',
    expect: (q) => (q.some((x) => /latitude=-34\.1667,/.test(x)) && q.every((x) => !/8688|2093|179\.93|139\.76|35\.68/.test(x))) || q }, // Sydney's cell; no pin's own digits anywhere (Fiji and Tokyo went before)
  { eval: "[localStorage.getItem('moonspots-clouds'), localStorage.getItem('moonspots-place')]", label: 'the forecast kept is for the cell; the pin put by hand is remembered for the next start',
    expect: (v) => (!/8688|2093/.test(v[0]) && /-34\.1667/.test(v[0]) && JSON.parse(v[1]).lat === -33.8688) || v },
  // 10 km on, it stays the same place; 45 km on, a new one (in the same zone)
  L.pin(-33.80, 151.28), { eval: "__ev.place.lat", label: '10 km on: the same place', expect: (v) => v === -33.8688 || v },
  L.pin(-33.71, 150.31), { eval: placeNow, label: '90 km on, in the Blue Mountains: a new place', expect: (v) => (v[3] === -33.71 && v[1] === 'Australia/Sydney') || v },
  // across the date line: Auckland is tomorrow already (09:00 on the 25th), so tonight is the 25th's
  L.pin(-36.8485, 174.7633), { eval: placeNow, label: 'Auckland: its zone, and tonight is the 25th', expect: (v) => (v[1] === 'Pacific/Auckland' && v[2] === 'Auckland' && v[4] === '2026-11-25' && v[5] === 'Tonight') || v },
  // a time zone border closer than 25 km: Badajoz (Spain) and Elvas (Portugal), 17 km and an hour apart
  L.pin(38.8794, -6.9707), { eval: placeNow, label: 'Badajoz, Spain: tonight is the 24th there', expect: (v) => (v[1] === 'Europe/Madrid' && v[2] === 'Badajoz' && v[4] === '2026-11-24' && v[5] === 'Tonight') || v },
  L.pin(38.8810, -7.1630), { eval: placeNow, label: 'Elvas, Portugal, 17 km on: another zone, so a new place (not named after Badajoz)', expect: (v) => (v[1] === 'Europe/Lisbon' && v[3] === 38.881 && v[2] !== 'Badajoz') || v },
  // back in Berlin: Berlin again, and the spot search is back
  L.pin(52.499, 13.4177),
  { eval: placeNow, label: 'back in Berlin', expect: (v) => (v[0] === true && v[1] === 'Europe/Berlin' && v[2] === 'Berlin' && v[4] === '2026-11-24') || v },
  { eval: searchState, label: 'the search button is back', expect: (v) => (!v[0] && !v[3] && v[4]) || v },
  { wait: '__ev.list() && __ev.list().length > 10', label: "Berlin's events again", ms: 90000 },
  { eval: "__ev.list().filter((e) => e.icon === '☀').map((e) => e.ds.slice(5, 7) + ' ' + e.title).sort()", label: 'Berlin: the shortest day in December', expect: (v) => v.includes('12 Shortest day') || v },
  // how dark the sky is, estimated from the towns around: Berlin a city sky (as the app always assumed)
  { eval: "const e = (la, lo) => __ev.skyEstimate(la, lo).cls; [__ev.skyClass(), e(52.52, 13.405), e(52.40, 13.06), e(40.35, -74.66), e(48.0, 8.2), e(-25.34, 131.04), e(57.2, -4.8), e(-33.87, 151.21)]",
    label: 'sky classes: Berlin, Potsdam, Princeton, the Black Forest, Uluru, the Highlands, Sydney', expect: (v) => v.join() === 'city,city,town,town,rural,dark,dark,city' || v },
  { eval: "const t = Date.parse('2026-11-25T01:00:00Z'); [__ev.skyNow(t).lim, __ev.skyNow(t).f.length]", label: 'Berlin: stars to about magnitude 3, the faint ones left out', expect: (v) => (v[0] > 2.3 && v[0] < 3 && v[1] === 0) || v },
  { eval: "[...document.querySelectorAll('#events .it')].map((e) => e.textContent).find((x) => /meteor shower/.test(x)) || 'none'", label: 'Berlin: meteors from a dark corner of a park', expect: (v) => /dark corner of a park/.test(v) || v },
  // Uluru, on a moonless night (new moon on 9 December): the sky is dark, the faint stars are out, more meteors
  L.pin(-25.3444, 131.0369), { eval: "[__ev.skyClass(), document.getElementById('skyInfo').textContent]", label: 'Uluru: a dark sky', expect: (v) => (v[0] === 'dark' && v[1] === 'Estimated from the towns around: dark sky.') || v },
  { eval: "const k = __ev.skyNow(Date.parse('2026-12-09T15:00:00Z')); [Math.round(k.lim * 10) / 10, k.f.filter((h) => h.alt > 0.3 && h.margin > 0).length]", label: 'Uluru, new moon, 00:30: stars to magnitude 6, hundreds of the faint ones up', expect: (v) => (v[0] >= 5.8 && v[1] > 300) || v },
  { eval: "const k = __ev.skyNow(Date.parse('2026-11-24T15:00:00Z')); [Math.round(k.lim * 10) / 10]", label: 'Uluru, full moon: the moon washes out the faint stars', expect: (v) => (v[0] < 5) || v },
  L.setDate('2026-12-09'), { eval: "document.getElementById('tb-sky').click(); await new Promise((r) => setTimeout(r, 300)); __S.tIdx = Math.round((Date.parse('2026-12-09T15:00:00Z') - __S.track.t[0]) / 300000); document.getElementById('date').onchange(); await new Promise((r) => setTimeout(r, 400)); 1" },
  { shot: 'uluru-sky', clipFrom: 'card3d' }, L.tab('map'),
  { wait: "__ev.list() && __ev.list().length > 10", label: "Uluru's events", ms: 90000 },
  { eval: "__ev.list().filter((e) => e.kind === 'shower').map((e) => e.desc).join(' | ')", label: 'meteors: away from lights', expect: (v) => /Away from lights/.test(v) || v },
  // set by hand: back to a city sky, and the faint stars go
  { eval: "const s = document.getElementById('skydark'); s.value = 'city'; s.onchange(); [__ev.skyClass(), __ev.skyNow(Date.parse('2026-12-09T15:00:00Z')).f.length, document.getElementById('skyInfo').textContent, localStorage.getItem('moonspots-sky')]",
    label: 'Settings: city by hand', expect: (v) => (v[0] === 'city' && v[1] === 0 && /dark sky \(set by hand above\)/.test(v[2]) && v[3] === 'city') || v },
  { eval: "const s = document.getElementById('skydark'); s.value = 'auto'; s.onchange(); __ev.skyClass()", label: 'automatic again', expect: (v) => v === 'dark' || v },
  // the place moves on while a forecast is coming: Perth's answer, slowed down here, comes after Darwin's and is dropped
  { eval: "const f0 = window.fetch; window.fetch = async (u, o) => { const s = decodeURIComponent(String(u)); if (!/clouds\\.json\\?/.test(s)) return f0(u, o); const j = await (await f0(u, o)).json(); if (/latitude=-32/.test(s)) { await new Promise((r) => setTimeout(r, 1500)); j.forEach((p) => { p.hourly.cloud_cover = p.hourly.cloud_cover.map(() => 1); }); } return new Response(JSON.stringify(j), { status: 200, headers: { 'Content-Type': 'application/json' } }); }; 1" },
  L.pin(-31.95, 115.86), L.pin(-12.46, 130.84), { sleep: 2500 },
  { eval: "[__ev.place.name, __S.clouds && __S.clouds.cell, __S.clouds && __S.clouds.pts[4].lat, __S.clouds && __S.clouds.pts[0].c.every((v) => v === 1), JSON.parse(localStorage.getItem('moonspots-clouds')).cell]",
    label: "Perth, then Darwin at once: Darwin's forecast, and Perth's late one dropped", expect: (v) => (v[0] === 'Darwin' && v[1] === '-12.5,131' && v[2] === -12.5 && v[3] === false && v[4] === '-12.5,131') || v },
  // the next start: at the last place put by hand (Darwin), in its zone
  { eval: 'location.reload(); 1' }, { sleep: 800 }, ...L.ready,
  { eval: "[document.getElementById('latlon').value, __ev.place.name, __ev.place.tz, document.getElementById('preset').value]", label: 'reloaded: Darwin again', expect: (v) => (v[0] === '-12.4600, 130.8400' && v[1] === 'Darwin' && v[2] === 'Australia/Darwin' && v[3] === '') || v },
  L.noErrors
];
