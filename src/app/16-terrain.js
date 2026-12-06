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
  index: null, have: null, builtin: null, squares: new Map(), hor: null, at: null, err: '', gen: 0, ver: 0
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
async function terrainSquare(k) {
  if (TERR.squares.has(k)) return TERR.squares.get(k);
  if (!TERR.have.has(k)) { TERR.squares.set(k, null); return null; } // open sea
  let raw = null;
  if (TERR.builtin.has(k)) { const r = await fetch('tiles/terrain/' + k + '.bin.gz', { cache: 'force-cache' }); if (r.ok) raw = await r.arrayBuffer(); }
  if (!raw) raw = await idb('get', 'terrain:' + k);
  if (!raw) { const r = await fetch(TERR.host + k + '.bin.gz', { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); raw = await r.arrayBuffer(); idb('put', 'terrain:' + k, raw); }
  const h = Terrain.decode(await gunzip(raw)); TERR.squares.set(k, h);
  if (TERR.squares.size > 12) for (const key of TERR.squares.keys()) { if (TERR.squares.size <= 12) break; TERR.squares.delete(key); } // a few in memory
  return h;
}
// the horizon at the pin, worked out again when the pin has moved 300 m (the terrain counted starts 2 km out)
function terrainUpdate() { return (TERR.p = terrainUpdate0()); }
// now rather than after the pin's short wait (a search needs the horizon of its own pin)
function terrainSoon() { clearTimeout(setCenter.tt); if (!TERR.p || !TERR.tried || kmTo(S.lat, S.lon, TERR.tried[0], TERR.tried[1]) >= 0.3) terrainUpdate(); return TERR.p; }
async function terrainUpdate0() {
  if (!TERR.on) { if (TERR.hor) { TERR.hor = null; TERR.ver++; terrainChanged(); } terrainInfo(); return; }
  const lat = S.lat, lon = S.lon; if (TERR.hor && TERR.at && kmTo(lat, lon, TERR.at[0], TERR.at[1]) < 0.3) return;
  const gen = ++TERR.gen; terrainInfo(TX('Loading …', 'Lädt …'));
  try {
    if (!(await terrainIndex())) throw new Error(TX('no terrain data', 'keine Geländedaten'));
    const keys = Terrain.squaresAround(lat, lon), sq = new Map();
    for (const k of keys) sq.set(k, await terrainSquare(k));
    if (gen !== TERR.gen) return; // the pin moved on meanwhile
    TERR.hor = Terrain.horizon(Terrain.sampler((k) => sq.get(k)), lat, lon, S.eye); TERR.at = [lat, lon]; TERR.err = ''; TERR.ver++;
  } catch (e) { if (gen !== TERR.gen) return; TERR.hor = null; TERR.at = null; TERR.err = e.message; TERR.ver++; } // (tried again at the next move)
  TERR.tried = [lat, lon];
  terrainInfo(); terrainChanged();
}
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
$('terrOn').onchange = () => { TERR.on = $('terrOn').checked; try { localStorage.setItem('moonspots-terrain', TERR.on ? '1' : '0'); } catch (e) { /* this session only */ } TERR.at = null; terrainUpdate(); };
