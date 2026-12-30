// Streets and buildings outside Berlin, from OpenFreeMap's vector tiles (a stand-in with Kitzbühel's tiles, at zoom 13
// and 14): asked once first, then the streets on the map (zoom 13), the buildings for a search (zoom 14), kept on the
// device; the coming nights at the pin before a search; and the setting.
const L = require('./lib');
const ofm = "performance.getEntriesByType('resource').map((e) => e.name).filter((n) => /\\/host\\/ofm\\//.test(n)).map((n) => n.split('/host/ofm/')[1])";
const view = (lat, lon, s) => ({ eval: `const [x, y] = __ev.mp.toXY(${lat}, ${lon}); Object.assign(__S.view, { cx: x, cy: y, scale: ${s} }); __ev.drawMap(); await new Promise((r) => setTimeout(r, 300)); 1` });
const asking = "!document.getElementById('mapAsk').classList.contains('hide')";
const KB = [47.4464, 12.3922];
module.exports = [
  ...L.ready,
  // Berlin has its own map data: zoomed in, no question and no tiles
  view(52.499, 13.4177, 0.4), { eval: "[" + asking + ", " + ofm + "]", label: 'Berlin: no question, no tiles', expect: (v) => (!v[0] && v[1].length === 0) || v },
  // Kitzbühel, before anything is fetched: the coming nights at the pin, in the open (the mountains count)
  L.pin(...KB), { sleep: 1500 }, { wait: "__S.nights && __S.nights.length === 14 && __S.nights[0].pin && __ev.terr.hor", label: 'nights at the pin', ms: 20000 },
  { eval: "[document.getElementById('nightsH').textContent, document.getElementById('nightsCard').classList.contains('hide'), document.querySelectorAll('#nights .it').length, __S.nights.filter((r) => r.best > 0).length]",
    label: 'coming nights in the open here', expect: (v) => (v[0] === 'Coming nights · in the open here' && !v[1] && v[2] === 14 && v[3] > 3) || v },
  // zoomed in: the question first, nothing fetched yet
  view(...KB, 0.12), { eval: "[" + asking + ", " + ofm + ", document.getElementById('go').classList.contains('gone')]", label: 'zoomed in at Kitzbühel: asked first, nothing fetched', expect: (v) => (v[0] && v[1].length === 0 && !v[2]) || v },
  { shot: 'asked', clipFrom: 'mapCard' },
  { eval: "document.getElementById('mapYes').click(); 1" }, { wait: "__ev.fm.tiles.size >= 2 && __ev.fm.loading.size === 0", label: 'street tiles', ms: 20000 }, { sleep: 400 },
  { eval: "[" + ofm + ", document.getElementById('osmc').textContent, " + asking + ", localStorage.getItem('moonspots-streets'), document.getElementById('mapFar').checked]", label: 'streets: zoom 13 tiles only, credited',
    expect: (v) => (v[0].length > 0 && v[0].every((k) => /^13\//.test(k)) && /OpenMapTiles/.test(v[1]) && /OpenStreetMap/.test(v[1]) && !v[2] && v[3] === '1' && v[4]) || v },
  { shot: 'streets', clipFrom: 'mapCard' },
  // the streets' names, from the zoom 13 tiles until the building tiles, which name the short ones too, are there
  { eval: "const k = __ev.farNameKeys(); [k.length, k.every((q) => /^13\\//.test(q)), __ev.farStreets(k).map((r) => r.name).filter((n, i, a) => a.indexOf(n) === i).length]", label: 'street names from the tiles shown', expect: (v) => (v[0] >= 2 && v[1] && v[2] > 5) || v },
  // a street's pieces joined end to end: whichever way round each runs, straight on at a fork, not across a gap
  { eval: "const l = (...p) => ({ cls: 3, pts: p }), len = (a) => a.map((r) => r.pts.length / 2).sort().join(); [len(__ev.joinLines([l(0, 0, 50, 0), l(100, 0, 51, 0), l(100, 0, 150, 5)])), len(__ev.joinLines([l(0, 0, 50, 0), l(90, 0, 150, 0)])), JSON.stringify(__ev.joinLines([l(50, 0, 60, 80), l(50, 0, 100, 0), l(0, 0, 50, 0)]).map((r) => r.pts.length / 2)), __ev.joinLines([{ cls: 1, pts: [0, 0, 9, 0] }, l(9, 0, 20, 0)])[0].cls]",
    label: 'pieces of a street joined', expect: (v) => (v[0] === '4' && v[1] === '2,2' && v[2] === '[3,2]' && v[3] === 1) || JSON.stringify(v) },
  { eval: "[__ev.fw.used, __ev.fw.page, __ev.fw.failed]", label: 'the tiles read in a worker, not on the page', expect: (v) => (v[0] >= 4 && v[1] === 0 && !v[2]) || v },
  // a search: the buildings come from zoom 14; untagged ones count as the place's average
  ...L.search,
  { eval: "[__S.far, __S.scene.stats.buildings, __S.scene.stats.tagged, __S.scene.stats.defaultHeight, __S.farH, __S.cand.n, " + ofm + ".filter((k) => /^14\\//.test(k)).length, document.getElementById('nightsH').textContent, document.getElementById('dataInfo').textContent]",
    label: 'search outside Berlin: untagged buildings as the median of the tagged ones nearby', expect: (v) => (v[0] === true && v[1] > 1000 && v[2] > 100 && v[4].why === 'median' && v[3] === v[4].h && v[3] >= 6 && v[3] <= 12 && v[5] > 50 && v[6] >= 2 && v[7] === 'Coming nights · best spot' && /The others count as \d+ m, the median of the \d+ nearby/.test(v[8])) || v },
  { eval: "const k14 = " + ofm + ".filter((k) => /^14\\//.test(k)).map((k) => k.replace('.pbf', '').split('/').map(Number)), sq = new Map(); for (const [, x, y] of k14) { const q = (x >> 1) + '/' + (y >> 1); sq.set(q, (sq.get(q) || 0) + 1); } [...sq.values()]",
    label: 'building tiles asked for in whole squares of zoom 13 (four at a time)', expect: (v) => (v.length > 0 && v.every((n) => n === 4)) || v },
  { eval: "[...document.querySelectorAll('#top .it b')].map((b) => b.textContent)", label: 'spots named after their streets', expect: (v) => (v.length > 0 && v.some((t) => /straße|gasse|weg|Promenade|platz/i.test(t))) || v },
  { eval: "const T = __ev.terr.hor, H = __S.horBare; let low = 0; for (let i = 0; i < __S.cand.n; i++) for (let b = 0; b < 720; b++) if (H[i * 720 + b] < T[b] - 1e-6) low++; low", label: 'the spots’ skylines include the mountains', expect: (v) => v === 0 || v + ' bins below' },
  // after it the names come from the building tiles; a street the edge of two tiles cuts is one line; none is under the pin
  // (once the map has stopped gliding to the search: while it moves, the names of before are moved along)
  // scrolled a little at a time, too little for a new picture of the map: every square that comes onto the screen is still asked for, and none beyond it
  { eval: `const F = __ev.fm, V = __S.view, x0 = V.cx, W = document.getElementById('map').clientWidth, H = parseFloat(document.getElementById('map').style.height), rest = (ms) => new Promise((r) => setTimeout(r, ms)), first = new Set([...F.tiles.keys(), ...F.loading.keys()]);
    const under = () => { const [n, w] = __ev.mp.toLL(V.cx - W / 2 / V.scale, V.cy + H / 2 / V.scale), [s, e] = __ev.mp.toLL(V.cx + W / 2 / V.scale, V.cy - H / 2 / V.scale); return __ev.farKeys(13, [s, w, n, e]); }, all = new Set(); let missed = 0, still = 0, steps = 0;
    for (; steps < 60 && all.size < 6; steps++) { const b = __ev.pics().base; V.cx += 30 / V.scale; __ev.drawMap(); if (__ev.pics().base === b) still++; for (const k of under()) { if (!first.has(k)) all.add(k); if (!F.tiles.has(k) && !F.loading.has(k) && !F.failed.has(k)) missed++; } await rest(30); }
    const extra = [...F.tiles.keys(), ...F.loading.keys(), ...F.failed.keys()].filter((k) => /^13/.test(k) && !first.has(k) && !all.has(k)); V.cx = x0; __ev.drawMap(); await rest(400); [all.size > 0, still > 0, missed, extra]`, label: 'small scrolls: the squares on the screen, no others', expect: (v) => (v[0] && v[1] && v[2] === 0 && v[3].length === 0) || v },
  { sleep: 700 }, { wait: "__ev.names.cx === __S.view.cx && __ev.names.cy === __S.view.cy && __ev.names.scale === __S.view.scale", label: 'the map at rest', ms: 10000 },
  { eval: "__ev.drawMap(); const k = __ev.farNameKeys(), L = __ev.farStreets(k), east = __ev.mp.toXY(47.446, 12.392578125)[0], s0 = __S.view.scale, n = [0.142, 0.5].map((s) => { __S.view.scale = s; __ev.drawMap(); return Object.assign({}, __ev.names.n).streets; }); __S.view.scale = s0; __ev.drawMap(); [k.some((q) => /^14\\//.test(q)), L.filter((r) => r.bb[0] < east - 20 && r.bb[2] > east + 20).map((r) => r.name).length, n]",
    label: 'street names after a search: from the building tiles, joined across tiles, written on the map', expect: (v) => (v[0] && v[1] >= 5 && v[2][0] >= 1 && v[2][1] >= 3) || JSON.stringify(v) },
  { shot: 'search', clipFrom: 'mapCard' },
  // a spot from these tiles: its card, its line of sight, and the 3D view of its buildings and the mountains
  { eval: "document.querySelector('#top .it').click(); await new Promise((r) => setTimeout(r, 500)); [__S.sel >= 0, document.getElementById('spotInfo').innerText.length > 20]", label: 'a spot chosen', expect: (v) => (v[0] && v[1]) || v },
  { eval: "document.getElementById('tb-sky').click(); await new Promise((r) => setTimeout(r, 800)); document.getElementById('v3cap').textContent", label: '3D view of the spot', expect: (v) => (typeof v === 'string' && v.length > 5) || v },
  { shot: 'spot-3d', clipFrom: 'card3d' }, L.tab('map'),
  // kept on the device: after a reload, none of the tiles fetched before is asked for again
  { eval: "sessionStorage.setItem('ofm1', JSON.stringify(" + ofm + ".map((k) => k.replace('.pbf', '')))); location.reload(); 1" }, { sleep: 800 }, ...L.ready,
  view(...KB, 0.12), { wait: "__ev.fm.tiles.size >= 2 && __ev.fm.loading.size === 0", label: 'tiles again', ms: 20000 },
  { eval: "const before = JSON.parse(sessionStorage.getItem('ofm1')), now = " + ofm + ".map((k) => k.replace('.pbf', '')); [now.filter((k) => before.includes(k)), [...__ev.fm.tiles.keys()].filter((k) => before.includes(k)).length, " + asking + "]",
    label: 'after a reload: from the device, not asked again', expect: (v) => (v[0].length === 0 && v[1] > 0 && !v[2]) || v },
  // turned off: no streets, no search here, no question
  { eval: "document.getElementById('mapFar').click(); __ev.drawMap(); await new Promise((r) => setTimeout(r, 200)); [document.getElementById('go').classList.contains('gone'), document.getElementById('osmc').textContent.trim(), " + asking + ", document.getElementById('mapFarInfo').textContent, __ev.farNameKeys().length]",
    label: 'Settings off: no streets, no names of them, no search, not asked', expect: (v) => (v[0] && v[4] === 0 && v[1] === '© OpenStreetMap' && !v[2] && /^Off/.test(v[3])) || v },
  // never answered, and a search is the first thing: asked then; "No thanks" fetches nothing
  { eval: "localStorage.removeItem('moonspots-streets'); for (const k of Object.keys(localStorage)) if (/ofm/.test(k)) localStorage.removeItem(k); location.reload(); 1" }, { sleep: 800 }, ...L.ready,
  L.pin(47.4664, 12.3522), { sleep: 300 }, { eval: "document.getElementById('go').click(); await new Promise((r) => setTimeout(r, 300)); " + asking, label: 'a search asks first', expect: (v) => v === true || v },
  { eval: "document.getElementById('mapNo').click(); await new Promise((r) => setTimeout(r, 300)); [" + ofm + ", document.getElementById('status').textContent, document.getElementById('mapFar').checked, document.getElementById('go').classList.contains('gone')]",
    label: 'No thanks: nothing fetched, and said why', expect: (v) => (v[0].length === 0 && /needs the street map/.test(v[1]) && !v[2] && v[3]) || v },
  // without the worker the page reads a tile to the same features; the bytes kept on the device are not handed away
  { eval: "const buf = await (await fetch(location.origin + '/host/ofm/14/8755/5732.pbf')).arrayBuffer(), a = await __ev.farRead(buf, 14, 8755, 5732); __ev.fw.off = true; const b = await __ev.farRead(buf, 14, 8755, 5732); __ev.fw.off = false;" +
      " [a.n, b.n, a.pts.length === b.pts.length && a.pts.every((v, i) => v === b.pts[i]) && a.cls.every((v, i) => v === b.cls[i]), JSON.stringify(a.tags) === JSON.stringify(b.tags), __ev.fw.page, buf.byteLength > 0]",
    label: 'worker and page read a tile the same; the bytes stay', expect: (v) => (v[0] > 1000 && v[0] === v[1] && v[2] && v[3] && v[4] === 1 && v[5]) || v },
  // a worker that never answers: the page takes over after the wait, for that tile and from then on
  { eval: "const W0 = window.Worker; window.Worker = class { postMessage() {} terminate() {} }; __ev.fw.w = null; __ev.fw.ms = 300; const buf = await (await fetch(location.origin + '/host/ofm/14/8755/5733.pbf')).arrayBuffer(), p = await __ev.farRead(buf, 14, 8755, 5733); window.Worker = W0; [p.n, __ev.fw.failed, __ev.fw.page]",
    label: 'a silent worker: the page reads it instead', expect: (v) => (v[0] > 100 && v[1] === true && v[2] === 2) || v },
  L.noErrors
];
