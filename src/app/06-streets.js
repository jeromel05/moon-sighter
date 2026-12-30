// ---------- streets and buildings outside Berlin ----------
// Where the app has no map data of its own, the map's streets, parks, water and buildings, and the buildings a spot
// search measures, come from OpenFreeMap's vector tiles (OpenStreetMap data in the OpenMapTiles schema; free, no key, no
// cookies; src/engine/mvt.js reads them). Tiles come at zoom 13 (streets) and 14 (buildings), where the map is looked at,
// always as whole squares of zoom 13 (about 3 × 3 km, 10 km², at 50°; coarser beyond 66°, so never under 3 km²): the four
// building tiles of a square are fetched together, so the requests tell no more than the square (farGroup). That is
// finer than the forecast's square, so the app asks once first (FM.ok: null until asked); Settings → Streets and
// buildings outside Berlin changes the answer. Tiles are kept on the device (up to FM_MAX bytes, the least recently used
// go first), so a place looked at at home works offline later.
// Buildings without a height count as the average around the pin (farHeightOf): nothing in the open country, else the
// median of the buildings nearby that have one, else 15 m in a dense city and 9 m in a town. No single trees here.
// On a test server, ?tilesapi= points the fetches elsewhere (tiles at <tilesapi><z>/<x>/<y>.pbf).
const FM = {
  on: '', // what of these tiles the map shows (farLook)
  ok: (() => { try { const v = localStorage.getItem('moonspots-streets'); return v === '1' ? true : v === '0' ? false : null; } catch (e) { return null; } })(),
  api: (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('tilesapi')) || '',
  tpl: '', tiles: new Map(), loading: new Map(), failed: new Map(), ver: 0, res: null, fetched: 0,
  view: null, retry: 0, tplP: null // the tiles the map shows now; the timer that tries failed ones again; the tile address on its way
};
const FM_TILEJSON = 'https://tiles.openfreemap.org/planet/latest', FM_MAX = 80e6;
// Tiles in memory (a big city's is several MB once read): those the map shows, however many, and up to FM_MEM in all. A
// view of more than FM_VIEW is too wide for streets; a search (up to 1.5 km and its margin) may need more near the poles.
const FM_MEM = 32, FM_VIEW = 96, FM_SEARCH = 400;
const FM_SCENE = new Set(['building', 'part', 'road', 'green', 'water'].map((c) => Mvt.CLASSES.indexOf(c))); // what a skyline measures ('way', 'wood' and 'name' are only drawn)
// Reading the tiles (a big city's take about 40 ms each on a desktop, several times that on a phone) runs in a worker of
// its own, which hands them back packed in typed arrays (Mvt.pack: moved, not copied). The map draws from those arrays;
// a search unpacks only what lies under its circle. Without workers, or if the worker fails or does not answer within
// 15 s, the page reads them; the result is the same.
const FW = { w: null, failed: false, off: false, id: 0, wait: new Map(), used: 0, page: 0, ms: 15000 };
function tileWorker() {
  if (FW.off || FW.failed || typeof Worker === 'undefined') return null;
  if (FW.w) return FW.w;
  try {
    FW.w = engineWorker(function () { // runs in the worker
      onmessage = (e) => {
        const d = e.data;
        try { const p = Mvt.pack(Mvt.features(new Uint8Array(d.buf), d.z, d.x, d.y)); postMessage({ id: d.id, p }, [p.cls.buffer, p.feat.buffer, p.ring.buffer, p.inner.buffer, p.pts.buffer]); }
        catch (err) { postMessage({ id: d.id, err: String((err && err.message) || err) }); } // (a damaged tile)
      };
    });
    FW.w.onmessage = (e) => { const d = e.data, q = FW.wait.get(d.id); if (!q) return; FW.wait.delete(d.id); clearTimeout(q.tt); if (d.err) q.rej(new Error(d.err)); else { FW.used++; q.res(d.p); } };
    FW.w.onerror = () => tileWorkerFailed();
  } catch (e) { FW.failed = true; FW.w = null; }
  return FW.w;
}
function tileWorkerFailed() { // from now on the page reads them, also those still waiting
  FW.failed = true; try { FW.w.terminate(); } catch (e) { /* gone already */ } FW.w = null;
  const q = [...FW.wait.values()]; FW.wait.clear(); for (const x of q) { clearTimeout(x.tt); try { x.res(readOnPage(x.buf, x.z, x.x, x.y)); } catch (e) { x.rej(e); } }
}
function readOnPage(buf, z, x, y) { FW.page++; return Mvt.pack(Mvt.features(new Uint8Array(buf), z, x, y)); }
// a tile's bytes into its packed features (the bytes stay as they are: the worker gets a copy)
function farRead(buf, z, x, y) {
  const w = tileWorker(); if (!w) return Promise.resolve().then(() => readOnPage(buf, z, x, y));
  return new Promise((res, rej) => {
    const id = ++FW.id, copy = buf.slice(0);
    FW.wait.set(id, { res, rej, buf, z, x, y, tt: setTimeout(tileWorkerFailed, FW.ms) });
    w.postMessage({ id, buf: copy, z, x, y }, [copy]);
  });
}
// The height of a building without one, from the buildings under the search circle and its 600 m margin (the box bb):
// in the open country (buildings cover under 3% of the ground) nothing; where 25 or more have a height, their median
// (OpenStreetMap's heights and floor counts: 8 m in Kitzbühel or a Munich suburb, 15 m in central Lisbon, 22 m in
// Paris); else 15 m where buildings cover a quarter of the ground or more (a dense city), and 9 m (a town).
function farHeightOf(features, bb) {
  const ky = 111195, kx = ky * Math.cos((bb[0] + bb[2]) / 2 * Math.PI / 180), A = (bb[2] - bb[0]) * ky * (bb[3] - bb[1]) * kx, hs = []; let built = 0;
  for (const f of features) {
    if (f.c !== 'building' && f.c !== 'part') continue; const p = f.rings[0].pts; let la = 0, lo = 0; for (const q of p) { la += q[0]; lo += q[1]; } la /= p.length; lo /= p.length;
    if (la < bb[0] || la > bb[2] || lo < bb[1] || lo > bb[3]) continue;
    if (f.c === 'building') for (const r of f.rings) { let s = 0; const q = r.pts; for (let i = 0; i < q.length; i++) { const j = (i + 1) % q.length; s += q[i][1] * q[j][0] - q[j][1] * q[i][0]; } built += (r.inner ? -1 : 1) * Math.abs(s / 2) * kx * ky; }
    if (f.t.height && !(+f.t.min_height > 0)) hs.push(+f.t.height);
  }
  const cover = built / A; hs.sort((a, b) => a - b);
  if (cover < 0.03) return { h: 0, why: 'open' };
  if (hs.length >= 25) return { h: Math.max(3, Math.min(40, Math.round(hs[hs.length >> 1]))), why: 'median', n: hs.length };
  return cover >= 0.25 ? { h: 15, why: 'city' } : { h: 9, why: 'town' };
}
const farHeight = () => (S.farH ? S.farH.h : 0);
// whether the map shows these tiles at a point: wherever the app has no map data of its own (and not before it knows
// where that is: at start-up its index comes a moment later, on a slow connection much later, and Berlin must never be
// asked for; S.noTiles: there is no index, 17-start.js)
const farAt = (lat, lon) => (!!S.baked || !!S.noTiles) && !inRegion(lat, lon);
function farTemplate() { return FM.tplP || (FM.tplP = farTemplate0().finally(() => { FM.tplP = null; })); } // (one request, however many tiles wait for it)
async function farTemplate0() {
  if (FM.tpl) return FM.tpl;
  if (FM.api) return (FM.tpl = FM.api + '{z}/{x}/{y}.pbf');
  try { const c = JSON.parse(localStorage.getItem('moonspots-ofm-tpl') || 'null'); if (c && Date.now() - c.t < 864e5) return (FM.tpl = c.tpl); } catch (e) { /* ask again */ }
  const tj = await fetchJSON(FM_TILEJSON, { cache: 'no-cache' }, 20000), tpl = tj && tj.tiles && tj.tiles[0];
  if (!tpl || !/\{z\}/.test(tpl)) throw new Error(TX('no tile address', 'keine Kachel-Adresse'));
  try { localStorage.setItem('moonspots-ofm-tpl', JSON.stringify({ tpl, t: Date.now() })); } catch (e) { /* this session only */ }
  return (FM.tpl = tpl);
}
// the tiles kept on the device: key → [bytes, last used]
const farKept = () => { try { return JSON.parse(localStorage.getItem('moonspots-ofm') || '{}'); } catch (e) { return {}; } };
function farKeep(key, bytes) {
  const k = farKept(); k[key] = [bytes, Date.now()]; let tot = 0; for (const v of Object.values(k)) tot += v[0];
  for (const [kk] of Object.entries(k).sort((a, b) => a[1][1] - b[1][1])) { if (tot <= FM_MAX) break; if (kk === key) continue; tot -= k[kk][0]; delete k[kk]; idb('del', 'ofm:' + kk); }
  try { localStorage.setItem('moonspots-ofm', JSON.stringify(k)); } catch (e) { /* the list is lost: the tiles stay until overwritten */ }
}
// a tile's features ('z/x/y'), from memory, the device, or OpenFreeMap (then kept)
function farTile(key) {
  const m = FM.tiles.get(key); if (m) { m.t = Date.now(); return Promise.resolve(m); }
  if (!FM.loading.has(key)) FM.loading.set(key, farTile0(key).finally(() => FM.loading.delete(key)));
  return FM.loading.get(key);
}
async function farTile0(key) {
  const [z, x, y] = key.split('/').map(Number);
  let raw = await idb('get', 'ofm:' + key); const old = raw;
  if (raw && raw.b && (farKept()[key] || [0, 0])[1] < Date.now() - 864e5) farKeep(key, raw.b.byteLength); // used again (noted at most once a day)
  if (raw && Date.now() - raw.t > 60 * 864e5) raw = null; // older than two months: fetched again (kept if that fails)
  if (!raw) {
    try {
      const r = await fetchBytes((await farTemplate()).replace('{z}', z).replace('{x}', x).replace('{y}', y), { cache: 'no-store' }, 30000);
      if (!r.ok && r.status !== 404) throw new Error('HTTP ' + r.status); // (no tile: nothing there)
      raw = { b: r.status === 404 || r.status === 204 || !r.buf ? new ArrayBuffer(0) : r.buf, t: Date.now() }; FM.fetched++; idb('put', 'ofm:' + key, raw); farKeep(key, raw.b.byteLength);
    } catch (e) { if (!old) throw e; raw = old; }
  }
  let p; try { p = await farRead(raw.b, z, x, y); } catch (e) { idb('del', 'ofm:' + key); throw e; } // (a damaged tile is not kept: fetched again next time)
  const o = { p, z, t: Date.now(), xy: null };
  FM.tiles.set(key, o);
  // the least recently used go, but never one the map shows: it would be read again for the next frame, and push out another
  if (FM.tiles.size > FM_MEM) { const old = [...FM.tiles.entries()].filter(([k]) => k !== key && !(FM.view && FM.view.has(k))).sort((a, b) => a[1].t - b[1].t); for (const [k] of old.slice(0, FM.tiles.size - FM_MEM)) FM.tiles.delete(k); }
  return o;
}
// The tiles fetched with a tile: all of those in the same square of zoom 13 (12 beyond 66°, 11 beyond 79°: never under
// 3 km²), whatever part is needed
function farGroup(key) {
  const [z, x, y] = key.split('/').map(Number), lat = Math.abs(Mvt.tileBox(z, x, y)[0]), B = lat > 79 ? 11 : lat > 66 ? 12 : 13; if (z <= B) return [key];
  const d = z - B, m = 1 << d, x0 = (x >> d) << d, y0 = (y >> d) << d, out = [];
  for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) out.push(z + '/' + (x0 + i) + '/' + (y0 + j));
  return out;
}
const farWhole = (keys) => [...new Set(keys.flatMap(farGroup))];
// the tiles at zoom z over a box [s, w, n, e] (across the 180° meridian when e < w); none if there are more than max
function farKeys(z, bb, max = FM_SEARCH) {
  const e = bb[3] < bb[1] ? bb[3] + 360 : bb[3], [xa, ya] = Mvt.tileAt(Math.min(85, bb[2]), bb[1], z), [xb, yb] = Mvt.tileAt(Math.max(-85, bb[0]), e, z), n = Math.pow(2, z), out = [];
  if ((xb - xa + 1) * (yb - ya + 1) > max) return out;
  for (let x = xa; x <= xb; x++) for (let y = ya; y <= yb; y++) out.push(z + '/' + ((x % n) + n) % n + '/' + y);
  return out;
}
// ---- on the map ----
// Streets from zoom 13 once the map shows less than about 5 km across, buildings from zoom 14 once it shows about 1 km
// (those of a search are drawn with its results anyway).
const FAR_STREETS = 0.07, FAR_BUILDINGS = 0.3;
// the tiles of zoom 13 under w × h px of the view V
function farUnder(V, w, h) { const [la1, lo0] = MP.toLL(V.cx - w / 2 / V.scale, V.cy + h / 2 / V.scale), [la0, lo1] = MP.toLL(V.cx + w / 2 / V.scale, V.cy - h / 2 / V.scale); return farKeys(13, [la0, lo0, la1, lo1], FM_VIEW); }
// What the map needs from OpenFreeMap where it rests: asks whether it may, and loads the tiles the screen shows (only those:
// PRIVACY.md). FM.on: the square whose buildings are drawn, '-' for streets only, '' where nothing is.
function farLook() {
  const shown = S.far && sceneOK(), V = S.view; // a search's buildings from these tiles are on the map too
  const off = () => { FM.on = ''; FM.view = null; if (!FM.res) farAskShow(false); farCredit(shown); }; // (a search waiting for the answer keeps the question)
  if (V.scale < FAR_STREETS || FM.ok === false) return off();
  const [lc, oc] = MP.toLL(V.cx, V.cy); if (!farAt(lc, oc)) return off();
  // the streets of the whole view
  const seen = farUnder(V, AHEAD.W, AHEAD.H); if (!seen.length) return off(); // (too wide a view)
  if (FM.ok !== true) { FM.on = ''; farAskShow(true); farCredit(shown); return; }
  // the buildings only of the square under its centre (four tiles; a big city's can be 1 MB each)
  const near = V.scale >= FAR_BUILDINGS ? farGroup('14/' + Mvt.tileAt(Math.max(-85, Math.min(85, lc)), oc, 14).join('/')) : [], keys = farWhole(seen).concat(near);
  const wide = 2 * padOf(AHEAD.W, AHEAD.H, mapDpr()); FM.on = near[0] || '-'; FM.view = new Set(keys.concat(farUnder(V, AHEAD.W + wide, AHEAD.H + wide).filter((k) => FM.tiles.has(k)))); // (and what is in memory just beyond the screen)
  for (const k of keys) if (!FM.tiles.has(k) && !(Date.now() - (FM.failed.get(k) || 0) < 30000)) farTile(k).then(() => { FM.failed.delete(k); FM.ver++; scheduleMap(); }, () => { FM.failed.set(k, Date.now()); FM.ver++; scheduleMap(); }); // (one that failed: again after 30 s)
  if (farFailed() && !FM.retry) FM.retry = setTimeout(farRetry, 30500);
  farCredit(keys.some((k) => FM.tiles.has(k)) || shown);
}
// draws those there are under W × H px of the view V: beyond the screen what is in memory from before
function drawFar(c, W, H, V) {
  if (!FM.on || !FM.view) return; for (const k of farUnder(V, W, H)) if (FM.tiles.has(k)) FM.view.add(k); // (kept in memory, and their streets named)
  const have = [...FM.view].map((k) => FM.tiles.get(k)).filter(Boolean);
  const sx = (x) => (x - V.cx) * V.scale + W / 2, sy = (y) => H / 2 - (y - V.cy) * V.scale;
  have.forEach(farXY);
  const ring = (t, r, close) => { const a = t.xy.a, R = t.p.ring; for (let k = R[r]; k < R[r + 1]; k++) { const X = sx(a[2 * k]), Y = sy(a[2 * k + 1]); if (k === R[r]) c.moveTo(X, Y); else c.lineTo(X, Y); } if (close) c.closePath(); };
  const cl = (names) => names.map((n) => Mvt.CLASSES.indexOf(n));
  const fill = (names, col, z) => { const want = cl(names); c.fillStyle = col; c.beginPath(); for (const t of have) if (t.z === z) { const P = t.p; for (let i = 0; i < P.n; i++) if (want.includes(P.cls[i])) for (let r = P.feat[i]; r < P.feat[i + 1]; r++) ring(t, r, true); } c.fill('evenodd'); };
  fill(['wood'], '#11261b', 13); fill(['green'], '#15321f', 13); fill(['water'], '#14304f', 13);
  c.lineCap = 'round'; c.lineJoin = 'round'; const ways = cl(['road', 'way']);
  for (const [ranks, col, w] of [[[6], '#222a47', 2.5], [[4, 5], '#2a3354', 5], [[3], '#323d63', 7], [[1, 2], '#39456e', 9]]) {
    c.strokeStyle = col; c.lineWidth = Math.max(ranks[0] === 6 ? 0.6 : 1, V.scale * w); c.beginPath();
    for (const t of have) if (t.z === 13) { const P = t.p; for (let i = 0; i < P.n; i++) if (ways.includes(P.cls[i]) && ranks.includes(P.tags[i].rank)) ring(t, P.feat[i], false); }
    c.stroke();
  }
  if (V.scale >= FAR_BUILDINGS) fill(['building', 'part'], '#2a3252', 14);
}
function farXY(t) { // a tile's points on the map, projected once per tile and projection
  if (t.xy && t.xy.ver === MP.ver) return t.xy.a;
  const P = t.p.pts, a = new Float64Array(P.length); for (let i = 0; i < P.length; i += 2) { const q = MP.toXY(P[i], P[i + 1]); a[i] = q[0]; a[i + 1] = q[1]; } t.xy = { ver: MP.ver, a };
  return a;
}
// The tiles the map takes its street names from (09-map.js): those of zoom 13 it shows, or in place of one the four of
// zoom 14 under it when they are in memory anyway (close in, or after a search): they name the short streets too.
function farNameKeys() {
  const out = []; if (!FM.view) return out;
  for (const k of FM.view) {
    const [z, x, y] = k.split('/').map(Number); if (z !== 13) continue;
    const four = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => '14/' + (2 * x + i) + '/' + (2 * y + j));
    if (four.every((q) => FM.tiles.has(q))) out.push(...four); else if (FM.tiles.has(k)) out.push(k);
  }
  return out;
}
// The named streets of those tiles as the map's names want them, { name, cls, pts, bb, curved } in metres: cls 1 main roads, 2
// larger streets, 3 side streets, 4 service ways, tracks and paths. The tiles cut a street at their edges and at many of
// its junctions, into pieces often shorter than its name: they are joined end to end first. Kept until the tiles change.
const FN = { key: '', list: [] };
function farStreets(keys) {
  const key = keys.join(',') + '|' + MP.ver; if (FN.key === key) return FN.list;
  const by = new Map(), want = Mvt.CLASSES.indexOf('name');
  for (const k of keys) {
    const t = FM.tiles.get(k), P = t.p, a = farXY(t);
    for (let i = 0; i < P.n; i++) {
      if (P.cls[i] !== want) continue; const g = P.tags[i], pts = Array.from(a.subarray(2 * P.ring[P.feat[i]], 2 * P.ring[P.feat[i] + 1]));
      if (pts.length < 4) continue; if (!by.has(g.name)) by.set(g.name, []); by.get(g.name).push({ cls: g.rank <= 2 ? 1 : g.rank === 3 ? 2 : g.rank === 4 ? 3 : 4, pts });
    }
  }
  const list = [];
  for (const [name, parts] of by) for (const r of joinLines(parts)) {
    const p = r.pts, bb = [Infinity, Infinity, -Infinity, -Infinity];
    for (let k = 0; k < p.length; k += 2) { bb[0] = Math.min(bb[0], p[k]); bb[1] = Math.min(bb[1], p[k + 1]); bb[2] = Math.max(bb[2], p[k]); bb[3] = Math.max(bb[3], p[k + 1]); }
    list.push({ name, cls: r.cls, pts: p, bb, curved: true });
  }
  FN.key = key; return (FN.list = list);
}
// Joins one street's pieces { cls, pts } where one ends within 4 m of another's end, onto the one that goes on straightest
// (never back at a sharp angle), into lines as long as they get; each piece is used once. A line has its best class.
function joinLines(parts) {
  const flip = (p) => { const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; };
  const left = parts.slice(), out = [];
  while (left.length) {
    let { cls, pts } = left.pop();
    for (let side = 0; side < 2; side++) { // on from its end, then (turned round) from its start
      for (;;) {
        const n = pts.length, x = pts[n - 2], y = pts[n - 1], ux = x - pts[n - 4], uy = y - pts[n - 3], ul = Math.hypot(ux, uy) || 1; let best = -1, bc = 0.3, turned = null;
        left.forEach((q, i) => { for (const p of [q.pts, null]) {
          const m = q.pts.length, [ax, ay, cx, cy] = p ? [p[0], p[1], p[2], p[3]] : [q.pts[m - 2], q.pts[m - 1], q.pts[m - 4], q.pts[m - 3]];
          if (Math.abs(ax - x) > 4 || Math.abs(ay - y) > 4) continue; const c = ((cx - ax) * ux + (cy - ay) * uy) / (ul * (Math.hypot(cx - ax, cy - ay) || 1)); if (c > bc) { bc = c; best = i; turned = !p; }
        } });
        if (best < 0) break;
        const q = left.splice(best, 1)[0]; cls = Math.min(cls, q.cls); pts = pts.concat((turned ? flip(q.pts) : q.pts).slice(2));
      }
      pts = flip(pts);
    }
    out.push({ cls, pts });
  }
  return out;
}
// tiles that could not be loaded: the map says so (drawMap), and asks again after half a minute, or once back online
const farFailed = () => !!FM.view && [...FM.view].some((k) => FM.failed.has(k) && !FM.tiles.has(k));
function farRetry() { clearTimeout(FM.retry); FM.retry = 0; if (!FM.failed.size) return; FM.ver++; scheduleMap(); }
window.addEventListener('online', () => { FM.failed.clear(); FM.ver++; scheduleMap(); });
// the map's credit, small in the corner: OpenStreetMap always, OpenMapTiles while its tiles are on the map (their licences ask
// for both; OpenFreeMap, which serves them, leaves its own name optional here and is named in the question and in About)
function farCredit(on) {
  const el = $('osmc'); if (!el || el._far === on) return; el._far = on;
  el.innerHTML = (on ? '<a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> ' : '') + '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>';
}
// the question, on the map card, while the map is zoomed in outside Berlin and nobody has answered yet
function farAskShow(on) { const el = $('mapAsk'); if (el && el.classList.contains('hide') === on) el.classList.toggle('hide', !on); }
function setStreets(ok) {
  FM.ok = ok; $('mapFar').checked = ok; try { localStorage.setItem('moonspots-streets', ok ? '1' : '0'); } catch (e) { /* this session only */ }
  farAskShow(false); if (FM.res) { const r = FM.res; FM.res = null; r(ok); }
  farInfo(); base = null; updateGo(); drawMap();
}
// a search outside Berlin before anyone answered: the question, then the search goes on (or not). A newer search, or a
// new place, answers it "not now" for the search (the question stays, unanswered).
function askStreets() { farAskShow(true); return new Promise((res) => { FM.res = res; }); }
function farAskCancel() { if (FM.res) { const r = FM.res; FM.res = null; r(false); } }
function farInfo() {
  const el = $('mapFarInfo'); if (!el) return;
  el.textContent = FM.ok ? TX('On: map tiles from OpenFreeMap (OpenStreetMap data), in squares of about 3 km where you look at the map; kept on this device.', 'An: Kartenkacheln von OpenFreeMap (Daten von OpenStreetMap), in Quadraten von etwa 3 km dort, wo du auf die Karte schaust; auf diesem Gerät gespeichert.')
    : TX('Off: outside Berlin only the world map, and no spot search.', 'Aus: Außerhalb Berlins nur die Weltkarte und keine Platzsuche.');
}
$('mapFar').checked = FM.ok === true; farInfo();
$('mapFar').onchange = () => setStreets($('mapFar').checked);
$('mapYes').onclick = () => setStreets(true); $('mapNo').onclick = () => setStreets(false);
// ---- for a search ----
// The buildings, streets and parks under the search circle and the 600 m the skylines reach, from zoom 14
function farCut(r = S.radius) { // the box, the tiles over it, and the name of the data cut to it
  const bb = bboxFor(S.lat, S.lon, r), keys = farWhole(farKeys(14, bb));
  return { bb, keys, key: 'far:' + keys.join(',') + '@' + bb.map((v) => v.toFixed(5)).join(',') };
}
async function loadFar(runId) {
  if (FM.ok !== true) {
    const yes = FM.ok === null && await askStreets(); if (runId !== S.runId) return false;
    if (!yes && FM.ok === null) { setStatus(''); return false; } // (not answered: a newer search or place took over)
    if (!yes) { setStatus(TX('Spot search here needs the street map (Settings → Streets and buildings outside Berlin).', 'Die Platzsuche braucht hier die Straßenkarte (Einstellungen → Straßen und Gebäude außerhalb Berlins).')); return false; }
  }
  const { bb, keys, key } = farCut();
  if (S.bakedKey === key && S.features) return true;
  let done = 0, tiles; setStatus(TX('Loading the streets and buildings …', 'Lade Straßen und Gebäude …'), 0.02);
  try { tiles = await Promise.all(keys.map((k) => farTile(k).then((t) => { done++; if (runId === S.runId) setStatus(TX('Loading the streets and buildings …', 'Lade Straßen und Gebäude …'), 0.02 + 0.03 * done / keys.length); return t; }))); }
  catch (e) { if (runId === S.runId) setStatus(TX('Could not load the streets and buildings: ', 'Straßen und Gebäude konnten nicht geladen werden: ') + e.message + (/HTTP|fetch|network/i.test(e.message) ? TX('. Check the connection and try again.', '. Prüfe die Verbindung und versuche es noch einmal.') : '')); return false; }
  if (runId !== S.runId) return false;
  const ok = () => runId === S.runId, features = await inSlices(farSteps(tiles, bb), ok); if (!features) return false;
  if (!features.length) { setStatus(TX('No streets or parks found here.', 'Hier gibt es keine Straßen oder Parks.')); return false; }
  setStatus('', 0.05);
  return adoptInSlices(features, TX('OpenStreetMap, via OpenFreeMap', 'OpenStreetMap, über OpenFreeMap'), { cover: bb, bakedKey: key, far: true, farH: farHeightOf(features, bb) }, ok);
}
// what of these tiles reaches into the box (whole squares come), unpacked; in steps, as in the engine (core.js)
function* farSteps(tiles, bb) {
  const features = [], lon0 = (bb[1] + bb[3]) / 2;
  for (const t of tiles) {
    const P = t.p, X = P.pts;
    for (let i = 0; i < P.n; i++) {
      if (!(i & 255)) yield;
      if (!FM_SCENE.has(P.cls[i])) continue;
      const k0 = P.ring[P.feat[i]], k1 = P.ring[P.feat[i] + 1], d = Math.round((lon0 - X[2 * k0 + 1]) / 360) * 360; // across the 180° meridian: next to the pin
      let s = 90, w = 1e9, n = -90, e = -1e9; for (let k = k0; k < k1; k++) { const la = X[2 * k], lo = X[2 * k + 1] + d; if (la < s) s = la; if (la > n) n = la; if (lo < w) w = lo; if (lo > e) e = lo; }
      if (!(n >= bb[0] && s <= bb[2] && e >= bb[1] && w <= bb[3])) continue;
      const f = Mvt.unpack(P, i); if (d) for (const r of f.rings) for (const q of r.pts) q[1] += d; // (a fresh copy: the tile keeps its own)
      features.push(f);
    }
  }
  return features;
}
