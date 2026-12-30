// ---------- init ----------
window.addEventListener('resize', () => { drawTimeline(); drawMap(); drawPano(); draw3D(); fitLine($('moonSum')); fitAnswer(); });
try { if (localStorage.getItem('moonspots-body') === 'sun') S.body = 'sun'; } catch (e) { /* moon */ }
// the last place put by hand, if there is one (not with a test's ?place)
const PIN0 = (() => { if (PLACE.test) return null; try { const p = JSON.parse(localStorage.getItem(PIN_KEY) || 'null'); return p && isFinite(p.lat) && isFinite(p.lon) && Math.abs(p.lat) <= 90 ? p : null; } catch (e) { return null; } })();
if (PIN0) { S.lat = PIN0.lat; S.lon = PIN0.lon; }
bodyTexts(); setCenter(S.lat, S.lon, PIN0 ? { boot: true, name: PIN0.name, tz: PIN0.tz } : { boot: true }); S.date = curDay(); $('date').value = S.date; dateLabel(); $('preset').value = PIN0 ? '' : '0'; S.tIdx = -1; refreshMoon(); drawMap(); updateGo(); legend3();
if (MEET0) openMeet(MEET0); // opened from a shared link (15-share.js)
// the overview is delta-encoded integers (1e-5°); decode into map coordinates with bounding boxes
async function loadOverview() {
  try {
    const o = await fetchJSON('tiles/overview.json', { cache: 'no-cache' }, 30000); if (!o || !/^moonspots-overview\/[123]$/.test(o.format)) return;
    const dec = (arr) => { const pts = new Float32Array(arr.length); let a = 0, b = 0, x0 = 1e18, y0 = 1e18, x1 = -1e18, y1 = -1e18;
      for (let i = 0; i < arr.length; i += 2) { a += arr[i]; b += arr[i + 1]; const [x, y] = MP.homeXY(o.region.s + a / o.q, o.region.w + b / o.q); pts[i] = x; pts[i + 1] = y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      return { pts, bb: [x0, y0, x1, y1] }; };
    OV = { roads: o.roads.map(([cls, arr, n]) => Object.assign(dec(arr), { cls, name: o.names && n >= 0 ? o.names[n] : '' })),
      places: (o.places || []).map(([name, la, lo, rank]) => { const [x, y] = MP.homeXY(la, lo); return { name, x, y, rank }; }), green: o.green.map(dec), water: o.water.map(dec),
      districts: (o.districts || []).map((d) => { const [x, y] = MP.homeXY(d.at[0], d.at[1]), rings = d.rings.map(dec); return { name: d.name, pack: d.pack, x, y, rings, size: Math.max(...rings.map((r) => (r.bb[2] - r.bb[0]) * (r.bb[3] - r.bb[1]))) }; }).sort((a, b) => b.size - a.size) };
    OV.bb = OV.roads.reduce((b, r) => [Math.min(b[0], r.bb[0]), Math.min(b[1], r.bb[1]), Math.max(b[2], r.bb[2]), Math.max(b[3], r.bb[3])], [1e18, 1e18, -1e18, -1e18]); // the area it covers
    markLocalDistricts();
    drawMap(); if (FIND.refresh) FIND.refresh(); // a search typed before the street list arrived
  } catch (e) { /* the map still works without it */ }
}
setTimeout(() => { renderEvents(); computeEvents(); loadClouds(); }, 200);
setTimeout(loadWorld, 400); // the world map and its towns (16-place.js)
setTimeout(terrainSoon, 300); terrainInfo(); // the hills around the first place (16-terrain.js)
zoneLabel();
// The index of the built-in tiles next to this page (S.baked). Until it is in (or known not to be there: S.noTiles, a page
// opened on its own), a search waits for it, and the map asks nobody else for streets.
async function loadIndex() {
  for (let a = 0; ; a++) {
    let ix;
    try { ix = await fetchJSON('tiles/index.json', { cache: 'no-store' }, 60000); }
    catch (e) { if (a < 3 && !e.status && !(e instanceof SyntaxError) && location.protocol !== 'file:') { await new Promise((r) => setTimeout(r, 1000 * (a + 1))); continue; } } // a dropped connection
    if (!ix || ix.format !== 'moonspots-tiles/2') { S.noTiles = true; drawMap(); return; }
    S.baked = ix; S.bundled = new Set(ix.builtin.have); S.haveSet = new Set(ix.have); S.local = new Set(S.bundled); S.packsHave = new Map();
    try { $('hostName').textContent = new URL(ix.host, location.href).host; } catch (e) { /* keep the generic name */ }
    [...$('preset').options].forEach((o) => { const p = o.value !== '' && PRESETS[+o.value]; if (p && inBaked(p[1], p[2])) o.textContent = p[0] + TX(' · built in', ' · eingebaut'); });
    dataInfo(); drawMap();
    loadOverview(); // light base map for picking a place
    updateGo(); // the search button only where the map data reaches
    idb('put', 'features', null); // older versions kept the last downloaded area here; it is never used now
    S.packReady = loadPackState(); return;
  }
}
(async function boot() {
  const race = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]);
  if (location.hash.indexOf('#demo') === 0) { $('btnDemo').click(); await runAll(); if (location.hash === '#demosel') { const k = Math.floor(S.cand.n * 0.43); select(k, true); } return; }
  S.indexP = loadIndex().catch(() => { if (!S.baked) S.noTiles = true; });
  await race(S.indexP, 4000); if (S.packReady) await S.packReady; // slower than that: the page starts, and the index is taken when it comes
  const found = $('startHere').checked && !S.meet ? findMe(true) : null; // Settings: start at my location
  // back in the app after a while (Android keeps it running in the background): show the current date and time again
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
    if (S.meet && S.meet.t < Date.now() - 2 * 3600000 && hiddenAt && Date.now() - hiddenAt >= S.resumeAfter) S.meet = null; // a meeting that is over
    if (hiddenAt && Date.now() - hiddenAt >= S.resumeAfter && !S.meet) { S.date = curDay(); $('date').value = S.date; dateLabel(); S.tIdx = -1; if (S.hor) refreshNight(); else refreshMoon(); sync3D(); }
  });
  S.ready = true; // startup done (the tests wait for this)
  if (found) await Promise.race([found, new Promise((r) => setTimeout(r, 8000))]); await firstSearch(); // the answer without a tap (15-answer.js)
  await S.indexP; if (S.baked) return;
  try { // single data file shipped next to this page?
    const r = await race(fetch('berlin-data.json', { cache: 'no-store' }), 3000);
    if (r && r.ok) { const d = Core.dataFromAny(await r.json()); adoptFeatures(d.features, d.source || TX('bundled OpenStreetMap data', 'mitgelieferte OpenStreetMap-Daten'), false, d); centreOnData(); setStatus(TX('Data ready. Tap “Find moon spots here”.', 'Daten bereit. Tippe auf „Hier Mondplätze finden“.')); return; }
  } catch (e) { /* none */ }
  const saved = await race(idb('get', 'features'), 3000);
  if (saved && saved.features) { try { adoptFeatures(saved.features, saved.source + TX(' (saved ', ' (gespeichert am ') + new Date(saved.saved).toLocaleDateString(LOCALE) + ')', false, saved); centreOnData(); setStatus(TX('Using the data saved from last time.', 'Die zuletzt gespeicherten Daten werden verwendet.')); } catch (e) { /* ignore */ } }
})();
window.__S = S; window.__ev = { rareLine, grow: GROW, terr: TERR, tw: TW, fm: FM, fw: FW, farRead, farHeight, farKeys, farGroup, farNameKeys, farStreets, joinLines, farFailed, farRetry, dlw: DLW, kv: KV, idb, find: () => FIND, setCenter, legend3, farHeightOf, placeHor, evHor: () => EV.hor, evHv: () => EV.hv, terrainAt, terrainUpdate, cloudGrid, place: PLACE, world: WORLD, mp: MP, glow: GLOW, skyEstimate, skyClass, townNear, placeFollow, dataHere, decl, nightWindow, dayWindow, panoCentre, trackFor, v3: V3, skyNow, skycat: SKYCAT, lunarEclipse, solarEclipse, list: () => EV.list, liveTick, meteors, meteorsSoon, meteorsFor, bestTime, select, drawMap, showTab, dev: DEV, skw: SKW, names: NAMES, pics: () => ({ base, light, names: NAMES, gestureOn, ahead: AHEAD, holds: (L, m) => !!L && holds(L, S.view, m), stale: (m) => stale(S.view, m) }), afresh: () => { base = light = null; NAMES.key = ''; LIT = { view: '', id: 0 }; WALLS.key = ''; drawMap(); }, cafe: CAFE, meetFrom, meetHash, answerSpot, longestRun, share: SHR }; // for the test scripts
