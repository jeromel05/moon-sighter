// ---------- data ----------
function bboxFor(lat, lon, r) { const m = r + 600, dlat = m / 111195, dlon = m / (111195 * Math.cos(lat * Math.PI / 180)); return [lat - dlat, lon - dlon, lat + dlat, lon + dlon]; }
function dataInfo() {
  const el = $('dataInfo');
  if (!S.features) { el.innerHTML = S.baked ? TX('Built in: ', 'Eingebaut: ') + esc(TX(S.baked.builtin.label, S.baked.builtin.label.replace(' and ', ' und '))) + ' (' + esc(S.baked.built) + ')' + TX('. The other districts download once, the first time you search there.', '. Die anderen Bezirke werden einmalig geladen, wenn du dort zum ersten Mal suchst.') : TX('No map data loaded yet.', 'Noch keine Kartendaten geladen.'); return; }
  const sc = S.scene || Core.buildScene(S.features, { defaultHeight: defHNow() }), st = sc.stats, pct = st.buildings ? Math.round(100 * st.tagged / st.buildings) : 0;
  const fh = S.far && S.farH ? ' ' + (S.farH.why === 'open' ? TX('The others count as nothing: open country.', 'Die übrigen zählen nicht: offenes Land.') : TX('The others count as ', 'Die übrigen zählen als ') + S.farH.h + ' m' + (S.farH.why === 'median' ? TX(', the median of the ' + S.farH.n + ' nearby with a height.', ', der Median der ' + S.farH.n + ' in der Nähe mit Höhe.') : S.farH.why === 'city' ? TX(' (a dense city).', ' (dichte Stadt).') : TX(' (a town).', ' (Ort).'))) : '';
  el.innerHTML = '<b>' + st.buildings.toLocaleString(LOCALE) + '</b> ' + TX('buildings (', 'Gebäude (') + pct + TX('% with real heights)', '% mit echter Höhe)') + (st.trees ? ', <b>' + st.trees.toLocaleString(LOCALE) + '</b> ' + TX('trees', 'Bäume') : '') + '.' + fh + ' ' + esc(S.source.charAt(0).toUpperCase() + S.source.slice(1)) + '.' +
    (S.source.indexOf('Demo') >= 0 ? '<div class="warn">' + TX('Synthetic demo city, not real Berlin.', 'Erfundene Demo-Stadt, nicht das echte Berlin.') + '</div>' : '');
  $('btnSave').classList.toggle('hide', S.source.indexOf('Demo') >= 0 || !!S.baked || NATIVE); // the hosted viewer and the app cannot save files
}
// the app's key-value store: one connection, kept open (opened again if the browser closed it). Storage that does not
// answer within KV.ms counts as empty, so that tiles and terrain are fetched instead of waited for without end; the time the
// app is in the background, where a phone pauses it, does not count (as for the workers: 07-search.js).
const KV = { p: null, ms: 8000 };
function kvLate(f) { // calls f once the time is up; returns what calls that off
  let t = 0; const arm = () => { t = setTimeout(() => (document.hidden || performance.now() - SKW.shown < KV.ms ? arm() : f()), KV.ms); }; arm(); return () => clearTimeout(t);
}
function kvdb() {
  if (KV.p) return KV.p;
  const p = KV.p = new Promise((res, rej) => {
    const rq = indexedDB.open('moonspots', 1), drop = () => { if (KV.p === p) KV.p = null; }; let late = false;
    const inTime = kvLate(() => { late = true; rej(new Error('storage not answering')); });
    rq.onupgradeneeded = () => rq.result.createObjectStore('kv');
    rq.onerror = () => { inTime(); rej(rq.error); };
    rq.onsuccess = () => { inTime(); const d = rq.result; if (late) { d.close(); return; } d.onclose = drop; d.onversionchange = () => { d.close(); drop(); }; res(d); };
  });
  p.catch(() => { if (KV.p === p) KV.p = null; }); // (the next call tries again)
  return p;
}
async function idb(op, key, val) { // the value, or null (nothing there, or no storage: the app works without)
  for (let go = 0; go < 2; go++) {
    const p = kvdb(), drop = (d) => { if (KV.p === p) KV.p = null; d.close(); }; let d; try { d = await p; } catch (e) { return null; }
    try {
      return await new Promise((res, rej) => {
        const tx = d.transaction('kv', op === 'get' ? 'readonly' : 'readwrite'), st = tx.objectStore('kv'), r = op === 'get' ? st.get(key) : op === 'del' ? st.delete(key) : st.put(val, key);
        const inTime = kvLate(() => { drop(d); res(null); }), done = (v) => { inTime(); res(v); }; // (no answer: the next call opens it anew)
        r.onsuccess = () => done(r.result || null); r.onerror = tx.onerror = tx.onabort = () => done(null);
      });
    } catch (e) { if (e.name !== 'InvalidStateError') return null; drop(d); } // the connection was lost without a word: once more, on a new one
  }
  return null;
}
// the height of a building without one: Settings' in Berlin, outside it the average where the pin is (06-streets.js)
const defHNow = () => (S.far ? farHeight() : S.defH);
const sceneOpts = (h, d) => ({ defaultHeight: h, alkis: d.alkis, trees: d.trees, cover: d.cover, lat0: MP.lat0, lon0: MP.lon0 }); // (d: S, or data on its way there)
function buildSceneNow() { const h = defHNow(); setScene(Core.buildScene(S.features, sceneOpts(h, S)), h); }
function setScene(sc, h) { S.scene = sc; S.sceneH = h; S.paintVer = S.sceneVer = (S.sceneVer || 0) + 1; } // (paintVer: the scene the map's pictures were drawn from; one grown beyond the view (07-grow.js) leaves them as they are)
// the scene and its spots are drawn on the map only in the projection they were built in (Berlin's, for the app's own data)
const sceneOK = () => !!S.scene && S.scene.proj.lat0 === MP.lat0 && S.scene.proj.lon0 === MP.lon0;
function adoptFeatures(features, source, persist, extra) {
  if (!features.length) throw new Error('No buildings or streets found in that data');
  if (S.busy && !(extra && extra.scene)) { S.runId++; S.busy = false; if (ASK.res) ASK.res(false); farAskCancel(); updateGo(); } // a file or the demo city: a search under way was for the data before it, and so was what it asked
  S.features = features; S.source = source; S.alkis = (extra && extra.alkis) || null; S.trees = (extra && extra.trees) || null; S.cover = (extra && extra.cover) || null; S.scene = null;
  S.bakedKey = (extra && extra.bakedKey) || ''; S.far = !!(extra && extra.far); if (S.far) S.farH = extra.farH;
  cafeDrop(); S.cand = null; S.hor = S.horBare = S.horLeaf = S.vis = null; S.sel = -1; S.nights = null; compassStop();
  if (extra && extra.scene) setScene(extra.scene, extra.sceneH); else buildSceneNow();
  dataInfo();
  if (persist && !S.baked) idb('put', 'features', { features, alkis: S.alkis, trees: S.trees, source, saved: Date.now() });
}
// the same for a search: the scene is built in slices first, and only then takes the place of the old one. False once ok() is.
async function adoptInSlices(features, source, d, ok) {
  const h = d.far ? d.farH.h : S.defH, scene = await inSlices(Core.buildSteps(features, sceneOpts(h, d)), ok); if (!scene) return false;
  await inSlices(Core.indexSteps(scene), ok); if (!ok()) return false; // (what the workers will ask for)
  adoptFeatures(features, source, false, Object.assign({ scene, sceneH: h }, d)); return true;
}
$('btnSave').onclick = () => {
  if (!S.features) return;
  const blob = new Blob([JSON.stringify({ format: 'moonspots-data/1', source: S.source, saved: Date.now(), features: S.features, alkis: S.alkis, trees: S.trees })], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'moon-spots-data.json'; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  setStatus(TX('Saved moon-spots-data.json (', 'moon-spots-data.json gespeichert (') + mb(blob.size) + TX('). Send it to your phone and use “Load file…” there.', '). Schick sie aufs Handy und nimm dort „Datei laden …“.'));
};
// whether the loaded data reaches under the search circle, and m metres beyond it
function coversArea(m = 0) {
  if (!S.scene) return false;
  const [x, y] = S.scene.proj.toXY(S.lat, S.lon), c = S.scene.cover, r = S.radius + m;
  return x - r >= c[0] - 1 && x + r <= c[2] + 1 && y - r >= c[1] - 1 && y + r <= c[3] + 1;
}
// Whether a search can use the loaded data as it is: the skylines reach 600 m beyond the circle, so the data must too
// (or be all there is around this pin, at the edge of the region). A file or the demo city: under the circle is enough,
// there is no more of it. An older district that was updated since ('old') is read again.
function dataFits() {
  if (!S.scene || S.bakedKey === 'old') return false;
  if (!S.bakedKey) return coversArea();
  return S.bakedKey === (S.far ? farCut().key : tilesAround().keys.join(',')) || coversArea(600);
}
function centreOnData() { // move the centre into the loaded data if it is outside
  const c = S.scene.cover, [x, y] = S.scene.proj.toXY(S.lat, S.lon);
  if (x < c[0] || x > c[2] || y < c[1] || y > c[3]) { const ll = S.scene.proj.toLL((c[0] + c[2]) / 2, (c[1] + c[3]) / 2); setCenter(ll[0], ll[1]); $('preset').value = ''; }
}
$('btnFile').onclick = () => $('file').click();
$('file').onchange = async () => {
  const f = $('file').files[0]; if (!f) return;
  try {
    setStatus(TX('Reading ', 'Lese ') + f.name + ' …', 0.1); await tick();
    const json = JSON.parse(await f.text()); setStatus(TX('Parsing …', 'Verarbeite …'), 0.5); await tick();
    const d = Core.dataFromAny(json);
    adoptFeatures(d.features, d.source ? d.source + TX(' via ', ' über ') + f.name : TX('file ', 'Datei ') + f.name, true, d); centreOnData(); setStatus(TX('Map data loaded.', 'Kartendaten geladen.'));
  } catch (e) { setStatus(TX('Could not use that file: ', 'Datei nicht nutzbar: ') + e.message); }
  $('file').value = '';
};
$('btnDemo').onclick = () => { adoptFeatures(Core.demoFeatures(52.4990, 13.4177), TX('Demo city (synthetic)', 'Demo-Stadt (erfunden)'), false); setCenter(52.4990, 13.4177); $('preset').value = '0'; $('radius').value = '500'; S.radius = 500; setStatus(TX('Demo city loaded.', 'Demo-Stadt geladen.')); moveTo(52.4990, 13.4177); };
// A Web Worker that runs the engine (the page's first script, the same code) and then main (a function, sent as its
// source): the skylines (07-search.js), the terrain's horizons (16-terrain.js) and the map tiles (06-streets.js). Throws
// where there are no workers. engineURL: the same code for several workers.
function engineURL(main) {
  const eng = [...document.scripts].find((x) => x.textContent.includes('const Terrain = (function')); if (!eng) throw new Error('engine not found');
  return URL.createObjectURL(new Blob([eng.textContent + '\n;(' + main + ')();'], { type: 'text/javascript' }));
}
const engineWorker = (main) => new Worker(engineURL(main));
// a file's bytes ({ ok, status, buf }), given up after ms, body included (a connection that hangs must not hold a search
// or the terrain forever); a timeout is a TypeError, like no connection
async function fetchBytes(url, opts, ms) {
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, Object.assign({ signal: ctl.signal }, opts || {})); return { ok: r.ok, status: r.status, buf: r.ok ? await r.arrayBuffer() : null }; }
  catch (e) { throw ctl.signal.aborted ? new TypeError(TX('no answer (timed out)', 'keine Antwort (Zeitüberschreitung)')) : e; }
  finally { clearTimeout(to); }
}
async function fetchJSON(url, opts, ms) {
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms || 150000);
  try { const r = await fetch(url, Object.assign({ signal: ctl.signal }, opts || {})); if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; } return await r.json(); }
  finally { clearTimeout(to); }
}
