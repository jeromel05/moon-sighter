// ---------- hills and mountains (phase 2) ----------
// The terrain's horizon at the pin (src/engine/terrain.js): the moon or sun counts as up only once it clears it (the
// timeline, its summary, the coming nights), the 3D sky draws its ridges, and every spot's skyline is at least as high.
// The terrain comes in 5° squares (tools/terrain.js). The index and Berlin's square are built in (tiles/terrain/);
// another square is fetched from the app's data site once, the first time a place needs it, and kept on the device. The
// request names the square (about 550 × 350 km at 50°) and nothing else; squares of open sea are never asked for.
// Settings → Hills and mountains turns it off: then nothing is fetched, and the horizon is flat, as before.
// On a test server, ?terrainapi= points the fetches elsewhere.
const TERR = {
  on: (() => { try { return localStorage.getItem('moonspots-terrain') !== '0'; } catch (e) { return true; } })(),
  host: (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('terrainapi')) || 'https://jeromel05.github.io/moon-spots-data/terrain/',
  index: null, have: null, builtin: null, squares: new Map(), hor: null, at: null, err: '', gen: 0, ver: 0, ph: null, phAt: null, phVer: 0
};
async function terrainIndex() {
  if (TERR.index) return TERR.index;
  try { const ix = await fetchJSON('tiles/terrain/index.json', { cache: 'no-cache' }, 20000); if (ix && ix.format === 'moonspots-terrain/1') { TERR.index = ix; TERR.have = new Set(ix.have); TERR.builtin = new Set(ix.builtin || []); } }
  catch (e) { /* no terrain: flat */ }
  return TERR.index;
}
async function gunzip(buf) { // a square as stored (gzip), unless the server unpacked it already
  const b = new Uint8Array(buf); if (!(b[0] === 0x1f && b[1] === 0x8b)) return b;
  return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
// a square's heights: from memory, the app's own files, the device's store, or the data site (then stored)
const TSQ = new Map(); // squares being loaded: asked for twice, loaded once
function terrainSquare(k) {
  if (TERR.squares.has(k)) return Promise.resolve(TERR.squares.get(k));
  if (!TSQ.has(k)) TSQ.set(k, terrainSquare0(k).finally(() => TSQ.delete(k)));
  return TSQ.get(k);
}
async function terrainSquare0(k) {
  if (!TERR.have.has(k)) { TERR.squares.set(k, null); return null; } // open sea
  // only a square that reads well is used and kept: a hotel's log-in page can come in its place, with HTTP 200
  const read = async (raw) => Terrain.decode(await gunzip(raw)); let h = null;
  if (TERR.builtin.has(k)) try { const r = await fetch('tiles/terrain/' + k + '.bin.gz', { cache: 'no-cache' }); if (r.ok) h = await read(await r.arrayBuffer()); } catch (e) { /* from the store or the data site, below */ }
  if (!h) { const raw = await idb('get', 'terrain:' + k); if (raw) try { h = await read(raw); } catch (e) { idb('del', 'terrain:' + k); } } // (a damaged one kept by an older version: fetched again)
  if (!h) {
    const r = await fetchBytes(TERR.host + k + '.bin.gz', { cache: 'no-store' }, 30000); if (!r.ok) throw new Error('HTTP ' + r.status);
    try { h = await read(r.buf); } catch (e) { const err = new Error(TX('the answer was not terrain data', 'die Antwort waren keine Geländedaten')); err.again = true; throw err; }
    idb('put', 'terrain:' + k, r.buf);
  }
  TERR.squares.set(k, h);
  if (TERR.squares.size > 12) for (const key of TERR.squares.keys()) { if (TERR.squares.size <= 12) break; TERR.squares.delete(key); } // a few in memory
  return h;
}
// The horizon takes 30–50 ms on a desktop and several times that on a phone, so it is worked out in a worker of its own
// and the page does not stall. The worker keeps the squares of the latest request and is sent only those it lacks.
// Without workers, or if the worker fails or does not answer within 10 s, the page does it; the result is the same.
const TW = { w: null, failed: false, off: false, has: new Set(), id: 0, wait: new Map(), used: 0, page: 0 };
function terrainWorker() {
  if (TW.off || TW.failed || typeof Worker === 'undefined') return null;
  if (TW.w) return TW.w;
  try {
    TW.w = engineWorker(function () { // runs in the worker
      const sq = new Map();
      onmessage = (e) => {
        const d = e.data;
        for (const k of [...sq.keys()]) if (!d.keys.includes(k)) sq.delete(k); // the squares of this request only
        for (const k in d.add) sq.set(k, d.add[k]);
        try {
          const get = Terrain.sampler((k) => sq.get(k) || null), out = d.pts.map((p) => Terrain.horizon(get, p[0], p[1], d.eye));
          postMessage({ id: d.id, out, ground: out.map((h) => h.ground) }, out.map((h) => h.buffer));
        } catch (err) { postMessage({ id: d.id, err: String((err && err.message) || err) }); }
      };
    });
    TW.w.onmessage = (e) => { const d = e.data, q = TW.wait.get(d.id); if (!q) return; TW.wait.delete(d.id); clearTimeout(q.tt);
      if (d.err) { q.rej(new Error(d.err)); return; }
      d.out.forEach((h, i) => { h.ground = d.ground[i]; }); TW.used++; q.res(d.out); };
    TW.w.onerror = () => terrainWorkerFailed();
  } catch (e) { TW.failed = true; TW.w = null; }
  return TW.w;
}
function terrainWorkerFailed() { // from now on the page does it, also for the requests still waiting
  TW.failed = true; try { TW.w.terminate(); } catch (e) { /* gone already */ } TW.w = null;
  const q = [...TW.wait.values()]; TW.wait.clear(); for (const x of q) { clearTimeout(x.tt); try { x.res(horizonsOnPage(x.pts, x.sq, x.eye)); } catch (e) { x.rej(e); } }
}
function horizonsOnPage(pts, sq, eye) { TW.page++; const get = Terrain.sampler((k) => sq.get(k) || null); return pts.map((p) => Terrain.horizon(get, p[0], p[1], eye)); }
// the horizons at the points pts ([lat, lon]), from the squares sq (key: heights, or null for sea)
function terrainHorizons(pts, sq, eye) {
  const w = terrainWorker(); if (!w) return Promise.resolve(horizonsOnPage(pts, sq, eye));
  return new Promise((res, rej) => {
    const keys = [...sq.keys()], add = {}; for (const k of keys) if (!TW.has.has(k)) add[k] = sq.get(k);
    TW.has = new Set(keys); const id = ++TW.id;
    TW.wait.set(id, { res, rej, pts, sq, eye, tt: setTimeout(terrainWorkerFailed, 10000) });
    w.postMessage({ id, keys, add, pts, eye });
  });
}
// The horizon at the pin (the timeline, the 3D sky, the spots), worked out again when the pin has moved 300 m (the
// terrain counted starts 2 km out); and at the place, for the events (14-events.js), once for each place. Away from
// Berlin the place is where the pin was when it moved there, so usually one horizon serves both.
function terrainUpdate() { return (TERR.p = terrainUpdate0()); }
const near300 = (a, b) => !!(a && b) && kmTo(a[0], a[1], b[0], b[1]) < 0.3;
const placeDone = () => !!TERR.phAt && TERR.phAt[0] === PLACE.lat && TERR.phAt[1] === PLACE.lon; // worked out (or failed) for this place
// the place's horizon for the events, or null (none yet, none there, or turned off)
const placeHor = () => (TERR.on && placeDone() ? TERR.ph : null);
// now rather than after the pin's short wait (a search needs the horizon of its own pin, the events their place's)
function terrainSoon() {
  clearTimeout(setCenter.tt); const w = TERR.want;
  if (!TERR.p || !w || !near300(w, [S.lat, S.lon]) || w[2] !== PLACE.lat || w[3] !== PLACE.lon || w[4] !== TERR.on) terrainUpdate();
  return TERR.p;
}
async function terrainUpdate0() {
  const pin = [S.lat, S.lon], pl = [PLACE.lat, PLACE.lon]; TERR.want = pin.concat(pl, TERR.on); TERR.lastTry = Date.now();
  if (!TERR.on) {
    ++TERR.gen; if (TERR.hor) { TERR.hor = null; TERR.ver++; terrainChanged(); } TERR.at = null;
    if (TERR.ph) TERR.phVer++; TERR.ph = null; TERR.phAt = pl; TERR.phErr = false; terrainInfo(); eventsTerrain(); return;
  }
  const needPin = !(TERR.hor && near300(TERR.at, pin)), needPl = !placeDone(); if (!needPin && !needPl) return;
  const gen = ++TERR.gen, same = needPin && needPl && near300(pin, pl), pts = [];
  if (needPin) { pts.push(pin); terrainInfo(TX('Loading …', 'Lädt …')); }
  if (needPl && !same) pts.push(pl);
  let res = null, err = '', net = false;
  try {
    if (!(await terrainIndex())) throw new Error(TX('no terrain data', 'keine Geländedaten'));
    const sq = new Map(); for (const p of pts) for (const k of Terrain.squaresAround(p[0], p[1])) if (!sq.has(k)) sq.set(k, await terrainSquare(k));
    if (gen !== TERR.gen) return; // the pin moved on meanwhile
    res = await terrainHorizons(pts, sq, S.eye);
  } catch (e) { err = e.message; net = e instanceof TypeError || !!e.again; } // no connection, or something else answered (then tried again, below)
  if (gen !== TERR.gen) return;
  if (needPin) { TERR.hor = res ? res[0] : null; TERR.at = res ? pin : null; TERR.err = err; TERR.net = net; TERR.ver++; TERR.tried = pin; }
  if (needPl) { const h = res ? res[same ? 0 : pts.length - 1] : null; if (h || TERR.ph) TERR.phVer++; TERR.ph = h; TERR.phAt = pl; TERR.phErr = net; }
  if (needPin) { terrainInfo(); terrainChanged(); }
  if (needPl) eventsTerrain();
}
// A square that could not be fetched for want of a connection is tried again when the phone is back online, or when
// the app comes back to the screen (at most once a minute). A square that is not on the site (HTTP 404) is not.
function terrainRetry() {
  if (!TERR.on) return;
  if (TERR.phErr && !TERR.ph) TERR.phAt = null;
  if ((TERR.net && !TERR.hor) || !placeDone()) terrainUpdate();
}
window.addEventListener('online', terrainRetry);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - (TERR.lastTry || 0) > 60000) terrainRetry(); });
// the terrain's horizon (degrees) at an azimuth, 0 without terrain
const terrainAt = (az) => (TERR.hor ? TERR.hor[((Math.floor(az / BIN) % NB) + NB) % NB] : 0);
// a skyline array (n spots × NB) raised to the terrain's horizon where that is higher (in place)
function mergeTerrain(hor, n) { const T = TERR.hor; if (!T || !hor) return; for (let i = 0; i < n; i++) for (let b = 0; b < NB; b++) { const v = T[b]; if (v > hor[i * NB + b]) hor[i * NB + b] = v; } }
// a new horizon: the night's track again, the spots' skylines (if a search was done with an older one: search again)
function terrainChanged() {
  if (S.hor && S.cand && S.terrVer !== TERR.ver) S.pending = true; // its skylines were worked out with another horizon
  updateGo(); if (!S.date) return;
  if (S.hor) refreshNight(); else refreshMoon(); V3.capKey = ''; sync3D();
}
function terrainInfo(msg) {
  const el = $('terrInfo'); if (!el) return;
  const hi = TERR.hor ? Math.max(...TERR.hor) : 0, az = TERR.hor ? TERR.hor.indexOf(hi) * BIN : 0;
  el.textContent = !TERR.on ? TX('Off: the horizon is flat, and nothing is fetched.', 'Aus: Der Horizont ist flach, und nichts wird geladen.')
    : msg || (TERR.err ? TX('Not available here (', 'Hier nicht verfügbar (') + TERR.err + TX('): the horizon is taken as flat.', '): Der Horizont gilt als flach.')
      : TERR.hor ? TX('Ground here about ', 'Boden hier etwa ') + Math.round(TERR.hor.ground) + ' m' + (hi >= 0.5 ? TX('; the highest ridge ', '; der höchste Grat ') + nf(hi, 1) + TX('° up in the ', '° hoch im ') + compass(az) : TX('; no hills to speak of', '; keine nennenswerten Hügel')) + '.' : '');
}
$('terrOn').checked = TERR.on;
$('terrOn').onchange = () => { TERR.on = $('terrOn').checked; try { localStorage.setItem('moonspots-terrain', TERR.on ? '1' : '0'); } catch (e) { /* this session only */ } TERR.at = null; TERR.phAt = null; terrainUpdate(); };
