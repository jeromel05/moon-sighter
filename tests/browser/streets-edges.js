// Streets and buildings outside Berlin: the edge cases. Berlin never asks OpenFreeMap, not even at start-up; a search
// waiting for the question keeps it while the map moves; a pin moved while the tiles load; the credit while a search's
// buildings are on the map; the squares the tiles come in, everywhere; the height rule; and a search across 180°.
const L = require('./lib');
const ofm = "performance.getEntriesByType('resource').map((e) => e.name).filter((n) => /\\/host\\/ofm\\//.test(n)).map((n) => n.split('/host/ofm/')[1])";
const view = (lat, lon, s) => ({ eval: `const [x, y] = __ev.mp.toXY(${lat}, ${lon}); Object.assign(__S.view, { cx: x, cy: y, scale: ${s} }); __ev.drawMap(); await new Promise((r) => setTimeout(r, 300)); 1` });
const asking = "!document.getElementById('mapAsk').classList.contains('hide')";
const KB = [47.4464, 12.3922];
// a square of synthetic buildings (lat, lon, size in degrees, tagged height or none), for the height rule
const box = "const sq = (la, lo, d, h) => ({ c: 'building', t: h ? { height: String(h) } : {}, rings: [{ inner: false, pts: [[la, lo], [la, lo + d], [la + d, lo + d], [la + d, lo]] }] });";
module.exports = [
  ...L.ready,
  // the squares: four building tiles of a zoom-13 square at 47°; zoom 12 beyond 66° (16), zoom 11 beyond 79°; streets alone at 47°
  { eval: "[__ev.farGroup('14/8755/5732'), __ev.farGroup('13/4377/2866').length, __ev.farGroup('14/' + [8755, 3500].join('/')).length, __ev.farGroup('14/8755/1500').length]",
    label: 'tiles come in whole squares', expect: (v) => (v[0].join() === '14/8754/5732,14/8754/5733,14/8755/5732,14/8755/5733' && v[1] === 1 && v[2] === 16 && v[3] === 64) || v },
  // across the 180° meridian a view's tiles are those on both sides
  { eval: "__ev.farKeys(13, [-16.95, 179.97, -16.90, -179.97]).map((k) => +k.split('/')[1])", label: 'a view across 180°: tiles on both sides', expect: (v) => (v.includes(8191) && v.includes(0) && v.length >= 2 && v.length <= 6) || v },
  // the height rule: open country, the median of the tagged ones, a dense city, a town
  { eval: box + " const bb = [0, 0, 0.01, 0.01], f = (n, h, d) => Array.from({ length: n }, (_, i) => sq(0.0001 + (i % 30) * 0.0003, 0.0001 + Math.floor(i / 30) * 0.0003, d, h ? h(i) : 0));" +
      " [__ev.farHeightOf(f(20, null, 0.00005), bb), __ev.farHeightOf(f(300, (i) => (i % 3 ? 0 : 6 + (i % 5)), 0.0002), bb), __ev.farHeightOf(f(900, null, 0.0002), bb), __ev.farHeightOf(f(300, null, 0.0002), bb)]",
    label: 'heights: open country, median, dense city, town', expect: (v) => (v[0].why === 'open' && v[0].h === 0 && v[1].why === 'median' && v[1].h >= 6 && v[1].h <= 10 && v[2].why === 'city' && v[2].h === 15 && v[3].why === 'town' && v[3].h === 9) || v },
  // Berlin, with the street map allowed: never asked for, also not at start-up before the app's index is in
  { eval: "localStorage.setItem('moonspots-streets', '1'); location.reload(); 1" }, { sleep: 800 }, ...L.ready,
  view(52.499, 13.4177, 0.4), { sleep: 400 }, { eval: ofm, label: 'Berlin with the street map on: nothing asked of OpenFreeMap', expect: (v) => v.length === 0 || v },
  // not answered yet, a search asks; zoomed out meanwhile, the question stays (the search waits for it); yes: it goes on
  { eval: "localStorage.removeItem('moonspots-streets'); location.reload(); 1" }, { sleep: 800 }, ...L.ready,
  L.pin(...KB), { sleep: 1500 }, { eval: "document.getElementById('go').click(); await new Promise((r) => setTimeout(r, 300)); " + asking, label: 'search: asked', expect: (v) => v === true || v },
  view(...KB, 0.01), view(52.499, 13.4177, 0.4), { eval: asking, label: 'zoomed out and over to Berlin: the question stays', expect: (v) => v === true || v },
  view(...KB, 0.12), { eval: "document.getElementById('mapYes').click(); 1" }, { wait: "__S.cand && __S.vis && !__S.busy", label: 'answered: the search goes on', ms: 60000 },
  // a search's buildings stay credited when the map is zoomed out
  view(...KB, 0.03), { eval: "document.getElementById('osmc').textContent", label: 'zoomed out: the search’s buildings still credited', expect: (v) => /OpenMapTiles.*OpenStreetMap/.test(v) || v },
  // the pin moves while the tiles load: said so, nothing wrong searched
  { eval: "window.__f0 = window.fetch; window.fetch = (u, o) => (/\\/host\\/ofm\\//.test(String(u)) ? new Promise((r) => setTimeout(r, 1200)).then(() => window.__f0(u, o)) : window.__f0(u, o)); 1" },
  L.pin(47.4664, 12.3522), { sleep: 1500 }, { eval: "document.getElementById('go').click(); await new Promise((r) => setTimeout(r, 300)); __S.lat = 47.4964; __S.lon = 12.3522; 1" },
  { wait: "!__S.busy", label: 'search over', ms: 30000 },
  { eval: "window.fetch = window.__f0; document.getElementById('status').textContent", label: 'the pin moved while loading: said so', expect: (v) => /pin moved while loading/.test(v) || v },
  // searched again 1 km away (beyond what the first search covered), in the same squares of tiles: the features are cut
  // to the new circle, not the old one
  L.pin(47.4464, 12.3922), { sleep: 1500 }, ...L.search, L.pin(47.4464, 12.3790), { sleep: 1500 }, ...L.search,
  { eval: "[document.getElementById('status').textContent, __S.pending, Math.round(__S.scene.cover[0])]", label: 'searched again nearby: results, not "the pin moved"', expect: (v) => (!/pin moved/.test(v[0]) && v[1] === false) || v },
  // a search across the 180° meridian (the test site has Kitzbühel's tiles there too): the buildings on both sides, all near the pin
  L.pin(47.4464, 179.999), { sleep: 1500 }, ...L.search,
  { eval: "const [px] = __ev.mp.toXY(47.4464, 179.999), sc = __S.scene; let w = 0, e = 0, far = 0; for (const b of sc.occ) { const x = (b.bb[0] + b.bb[2]) / 2 - px; if (Math.abs(x) > 4000) far++; else if (x < 0) w++; else e++; } [w, e, far, __S.cand.n]",
    label: 'across 180°: buildings on both sides of the meridian, none thrown 360° away', expect: (v) => (v[0] > 100 && v[1] > 100 && v[2] === 0 && v[3] > 50) || v },
  L.noErrors
];
