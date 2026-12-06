// The whole world (phase 1 of docs/global-plan.md): the place follows the pin away from Berlin. A new place brings its
// time zone, tonight, events, forecast cell and name, and clears the old spots; where there is no map data there is no
// spot search. Back near Berlin, everything is Berlin's again.
const L = require('./lib');
const DEV_OFF = '-new Date().getTimezoneOffset()'; // the browser's own UTC offset now (minutes)
const placeNow = "[__ev.place.home, __ev.place.tz, __ev.place.name, __ev.place.lat, __S.date, document.getElementById('dateLabel').textContent, document.getElementById('zoneLbl').classList.contains('hide') ? '' : document.getElementById('zoneLbl').textContent]";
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
  { eval: placeNow, label: 'in Berlin', expect: (v) => (v[0] === true && v[1] === 'Europe/Berlin' && v[2] === 'Berlin' && v[4] === '2026-11-24' && v[5] === 'Tonight' && (v[6] === '') === (60 === eval(DEV_OFF))) || v },
  ...L.search,
  { eval: searchState, label: 'results in Kreuzberg', expect: (v) => (v[0] && !v[1] && !v[2] && v[4]) || v },
  // Sydney: 07:00 on 25 November there, so tonight is still the night of the 24th; the old spots are gone, and there is
  // no map data for a spot search
  L.pin(-33.8688, 151.2093),
  { eval: placeNow, label: 'Sydney: its zone, its name, its night', expect: (v) => (v[0] === false && v[1] === 'Australia/Sydney' && v[2] === 'Sydney' && v[3] === -33.8688 && v[4] === '2026-11-24' && v[5] === 'Tonight' && (v[6] === 'Sydney time') === (660 !== eval(DEV_OFF))) || v },
  { eval: "document.getElementById('dateLabel').parentElement.title || 'no title (the browser is on Sydney time)'", label: 'the date says whose clock it shows', expect: (v) => /Sydney time \(UTC\+11\)|browser is on Sydney time/.test(v) || v },
  { eval: "document.querySelector('#tNow b').textContent", label: 'the timeline is at 07:00 Sydney time', expect: (v) => v === '07:00' || v },
  { eval: searchState, label: 'Sydney: the old spots are gone, no search button', expect: (v) => (!v[0] && v[1] && v[2] && v[3] && !v[4]) || v },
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
  { wait: "__S.clouds && __S.clouds.cell === '-34,151'", label: "Sydney's forecast", ms: 20000 },
  { eval: "performance.getEntriesByType('resource').map((e) => decodeURIComponent(e.name)).filter((n) => /\\/clouds\\.json\\?latitude=/.test(n))", label: 'the forecast requests name only cells',
    expect: (q) => (q.some((x) => /latitude=-34\.1667,/.test(x)) && q.every((x) => !/8688|2093|179\.93|139\.76|35\.68/.test(x))) || q }, // Sydney's cell; no pin's own digits anywhere (Fiji and Tokyo went before)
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
  L.noErrors
];
