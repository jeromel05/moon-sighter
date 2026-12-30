// ---------- map data: built-in tiles and district packs ----------
// tiles/index.json describes a grid of ~1 km tiles over Berlin, Potsdam and the land around them (rows and columns from
// tile.i0 and tile.j0, negative west and south of the origin); each tile holds OSM features, cadastre outlines and trees
// touching it. Features crossing tile edges appear in several tiles and are de-duplicated by id. The tiles of the central
// districts ship next to the page; every district can also be downloaded as one pack (gzip, one "key<TAB>tile JSON" per
// line) from the data site in index.json, and is kept in IndexedDB. The request names the district file and nothing else.
const tileKey = (lat, lon) => { const g = S.baked.tile; return Math.floor((lat - g.s0) / g.dlat) + '_' + Math.floor((lon - g.w0) / g.dlon); };
function inBaked(lat, lon) { return !!S.baked && S.bundled.has(tileKey(lat, lon)); }
function inRegion(lat, lon) { return !!S.baked && S.haveSet.has(tileKey(lat, lon)); } // the app has map data there
function tilesAround(r = S.radius) { // tile keys with data under the search circle (or one of r metres) plus the 600 m skyline margin
  const g = S.baked.tile, bb = bboxFor(S.lat, S.lon, r), keys = [];
  const gi = g.i0 || 0, gj = g.j0 || 0, i0 = Math.max(gi, Math.floor((bb[0] - g.s0) / g.dlat)), i1 = Math.min(gi + g.ni - 1, Math.floor((bb[2] - g.s0) / g.dlat));
  const j0 = Math.max(gj, Math.floor((bb[1] - g.w0) / g.dlon)), j1 = Math.min(gj + g.nj - 1, Math.floor((bb[3] - g.w0) / g.dlon));
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (S.haveSet.has(i + '_' + j)) keys.push(i + '_' + j);
  return { keys, i0, i1, j0, j1 };
}
const PDB = { p: null };
function pdb() {
  if (!PDB.p) PDB.p = new Promise((res, rej) => { const rq = indexedDB.open('moonspots-packs', 1); rq.onupgradeneeded = () => { rq.result.createObjectStore('tiles'); rq.result.createObjectStore('packs'); }; rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error || new Error('storage unavailable')); rq.onblocked = () => rej(new Error('storage busy')); setTimeout(() => rej(new Error('storage not answering')), 8000);  }).catch((e) => { PDB.p = null; throw e; }); // try again next time
  return PDB.p;
}
// one transaction; fn(store) may return a request whose result is passed on
async function pdo(store, mode, fn) {
  const d = await pdb();
  return new Promise((res, rej) => { const tx = d.transaction(store, mode), r = fn(tx.objectStore(store)); tx.oncomplete = () => res(r ? r.result : undefined); tx.onerror = tx.onabort = () => rej(tx.error || new Error('storage failed')); });
}
async function loadPackState() {
  S.packsHave = new Map();
  try { for (const rec of (await pdo('packs', 'readonly', (st) => st.getAll())) || []) S.packsHave.set(rec.id, rec); } catch (e) { /* no storage: built-in data only */ }
  packsChanged();
}
function packsChanged() {
  S.local = new Set(S.bundled); for (const r of S.packsHave.values()) for (const k of r.tiles) S.local.add(k);
  S.packVer = (S.packVer || 0) + 1; markLocalDistricts(); renderPacks(); drawMap(); offerUpdate();
}
// downloaded districts whose data is older than the data this version of the app knows about
const outdated = () => (S.baked ? S.baked.packs.filter((p) => S.packsHave.has(p.id) && S.packsHave.get(p.id).file !== p.file) : []);
function offerUpdate() {
  const old = outdated(), el = $('updAsk'); if (!el) return;
  if (!old.length || S.updLater || ASK.res || DL.size) { el.classList.add('hide'); return; }
  $('updMsg').innerHTML = TX('Newer map data is available for ', 'Neuere Kartendaten gibt es für ') + '<b>' + esc(old.map((p) => p.name).join(TX(' and ', ' und '))) + '</b> (' + mb(old.reduce((a, p) => a + p.bytes, 0)) + ').';
  el.classList.remove('hide');
}
$('updYes').onclick = async () => {
  $('updAsk').classList.add('hide'); if (DL.size) return;
  try { await fetchPacks(outdated(), null); setStatus(TX('Map data updated.', 'Kartendaten aktualisiert.')); }
  catch (e) { packsChanged(); setStatus(TX('Update failed: ', 'Aktualisierung fehlgeschlagen: ') + e.message + '.'); }
};
$('updNo').onclick = () => { S.updLater = true; $('updAsk').classList.add('hide'); };
function markLocalDistricts() { if (!OV || !OV.districts || !S.baked) return; for (const d of OV.districts) { const p = S.baked.packs.find((q) => (d.pack ? q.id === d.pack : q.name === d.name)); d.local = !!p && p.tiles.every((k) => S.local.has(k)); } S.packVer = (S.packVer || 0) + 1; }
const mb = (b) => (b / 1e6 < 10 ? nf(b / 1e6, 1) : Math.round(b / 1e6)) + ' MB';
// Downloads in flight, by pack id. Settings and a search can ask for the same district at the same time: the second
// joins the first download (and follows its progress), so a pack is never fetched and written twice at once.
const DL = new Map();
function downloadPack(p, onFrac) {
  let d = DL.get(p.id);
  if (!d) {
    const fns = new Set(); d = { fns, frac: 0 };
    d.p = fetchPack(p, (f) => { d.frac = f; fns.forEach((fn) => fn(f)); }).finally(() => { DL.delete(p.id); renderPacks(); offerUpdate(); });
    DL.set(p.id, d); if (S.packErr === p.id) S.packErr = ''; renderPacks(); offerUpdate(); // Settings shows it coming; no update offer meanwhile
  }
  if (onFrac) d.fns.add(onFrac);
  return d.p;
}
// A connection can go quiet without breaking: a download that brings nothing for 30 s (while the app is on screen: in the
// background a phone pauses it) is given up, so it cannot hold a search, or its own Retry button, for good.
const DLW = { ms: 30000 };
async function fetchPack(p, onFrac) {
  const ctl = new AbortController(); let dog = 0;
  const alive = () => { clearTimeout(dog); dog = setTimeout(() => (document.hidden || performance.now() - SKW.shown < DLW.ms ? alive() : ctl.abort()), DLW.ms); };
  alive();
  try { return await fetchPack0(p, onFrac, ctl.signal, alive); }
  catch (e) { throw ctl.signal.aborted ? new Error(TX('it stopped halfway, check the connection', 'er blieb hängen, prüfe die Verbindung')) : e; }
  finally { clearTimeout(dog); }
}
async function fetchPack0(p, onFrac, signal, alive) {
  if (typeof DecompressionStream === 'undefined') throw new Error(TX('this browser cannot unpack the download', 'dieser Browser kann den Download nicht entpacken'));
  const url = new URL(S.baked.host + p.file, location.href).href;
  let r; try { r = await fetch(url, { cache: 'no-store', signal }); } catch (e) { if (signal.aborted) throw e; await new Promise((ok) => setTimeout(ok, 1500)); r = await fetch(url, { cache: 'no-store', signal }); } // one retry for a dropped connection
  if (!r.ok) throw new Error(r.status === 404 ? TX('the data site does not have this district yet', 'die Datenseite hat diesen Bezirk noch nicht') : 'HTTP ' + r.status);
  let got = 0, parts = [], batch = []; const seen = new Set(), wrote = [], recv = [];
  const count = new TransformStream({ transform(ch, ctl) { alive(); got += ch.byteLength; recv.push(ch); onFrac(Math.min(1, got / p.bytes)); ctl.enqueue(ch); } });
  // unpack here unless the server already did (gzip files start with 1f 8b)
  const raw = r.body.pipeThrough(count).getReader(), first = await raw.read(), gz = !!first.value && first.value[0] === 0x1f && first.value[1] === 0x8b;
  const src = new ReadableStream({ start(ctl) { if (first.value) ctl.enqueue(first.value); if (first.done) ctl.close(); }, async pull(ctl) { const x = await raw.read(); if (x.done) ctl.close(); else ctl.enqueue(x.value); } });
  const rd = (gz ? src.pipeThrough(new DecompressionStream('gzip')) : src).pipeThrough(new TextDecoderStream()).getReader();
  const line = (ln) => { const tab = ln.indexOf('\t'); if (tab < 0) return; const k = ln.slice(0, tab); seen.add(k); if (!S.bundled.has(k)) batch.push([k, ln.slice(tab + 1)]); };
  const flush = async () => { if (!batch.length) return; const b = batch; batch = []; await pdo('tiles', 'readwrite', (st) => { for (const [k, v] of b) { st.put(v, k); wrote.push(k); } }); };
  const others = () => { const keep = new Set(); for (const [o, r2] of S.packsHave) if (o !== p.id) for (const k of r2.tiles) keep.add(k); return keep; };
  try {
    for (;;) {
      const { value, done } = await rd.read();
      if (value) { let a = 0, nl; while ((nl = value.indexOf('\n', a)) >= 0) { parts.push(value.slice(a, nl)); line(parts.join('')); parts = []; a = nl + 1; } if (a < value.length) parts.push(value.slice(a)); }
      if (batch.length >= 6 || done) await flush(); alive(); // (slow storage is not a quiet connection)
      if (done) break;
    }
    if (p.tiles.some((k) => !seen.has(k))) throw new Error(TX('the download was incomplete', 'der Download war unvollständig'));
    // the file must match the fingerprint built into the app (skipped if the server unpacked it on the way)
    if (p.sha256 && gz && window.crypto && crypto.subtle) {
      const all = new Uint8Array(got); let o = 0; for (const c of recv) { all.set(c, o); o += c.byteLength; }
      const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', all))].map((b) => b.toString(16).padStart(2, '0')).join('');
      if (h !== p.sha256) throw new Error(TX('the download was damaged', 'der Download war beschädigt'));
    }
  } catch (e) { // do not leave half a district behind (unless this district was already complete from before)
    if (!S.packsHave.has(p.id)) { const keep = others(); await pdo('tiles', 'readwrite', (st) => { for (const k of wrote) if (!keep.has(k)) st.delete(k); }).catch(() => {}); }
    else if (wrote.length) { S.packsHave.delete(p.id); await pdo('packs', 'readwrite', (st) => st.delete(p.id)).catch(() => {}); } // an update failed halfway: old and new tiles mixed
    throw e;
  }
  const old = S.packsHave.get(p.id), rec = { id: p.id, file: p.file, tiles: p.tiles, bytes: p.raw, at: Date.now() };
  if (old) { const keep = others(), now = new Set(p.tiles); await pdo('tiles', 'readwrite', (st) => { for (const k of old.tiles) if (!now.has(k) && !keep.has(k)) st.delete(k); }); }
  await pdo('packs', 'readwrite', (st) => st.put(rec, p.id));
  S.packsHave.set(p.id, rec);
  if (old && S.bakedKey && !S.far) { S.bakedKey = 'old'; markPending(); } // the results are from the older tiles: a search reads the new ones
}
async function removePack(id) {
  const rec = S.packsHave.get(id); if (!rec) return;
  const keep = new Set(); for (const [o, r] of S.packsHave) if (o !== id) for (const k of r.tiles) keep.add(k);
  await pdo('tiles', 'readwrite', (st) => { for (const k of rec.tiles) if (!keep.has(k)) st.delete(k); });
  await pdo('packs', 'readwrite', (st) => st.delete(id));
  S.packsHave.delete(id); packsChanged();
}
// the fewest packs that cover the missing tiles
function packsFor(miss) {
  const left = new Set(miss), out = [];
  while (left.size) {
    let best = null, bn = 0; for (const p of S.baked.packs) { let n = 0; for (const k of p.tiles) if (left.has(k)) n++; if (n > bn) { bn = n; best = p; } }
    if (!best) break; out.push(best); for (const k of best.tiles) left.delete(k);
  }
  return out;
}
const ASK = { res: null };
function askDownload(packs) { // resolves true (download) or false (not now, or a newer search started)
  if (ASK.res) ASK.res(false);
  const total = packs.reduce((a, p) => a + p.bytes, 0), names = packs.map((p) => p.name);
  $('packMsg').innerHTML = GER ? 'Die Kartendaten für <b>' + esc(names.join(' und ')) + '</b> sind noch nicht auf diesem ' + (NATIVE ? 'Handy' : 'Gerät') + '. Einmal laden (' + mb(total) + '), danach geht es auch offline.'
    : 'Map data for <b>' + esc(names.join(' and ')) + '</b> isn’t on this ' + (NATIVE ? 'phone' : 'device') + ' yet. Download it once (' + mb(total) + ') and it works offline from then on.';
  $('packAsk').classList.remove('hide'); $('go').classList.add('gone'); $('updAsk').classList.add('hide');
  return new Promise((res) => { ASK.res = (v) => { ASK.res = null; $('packAsk').classList.add('hide'); updateGo(); offerUpdate(); res(v); }; });
}
$('packYes').onclick = () => ASK.res && ASK.res(true);
$('packNo').onclick = () => ASK.res && ASK.res(false);
async function fetchPacks(packs, runId) {
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* best effort */ }
  const total = packs.reduce((a, p) => a + p.bytes, 0); let before = 0;
  $('updAsk').classList.add('hide');
  for (const p of packs) {
    await downloadPack(p, (f) => { if (runId == null ? !S.busy : runId === S.runId) setStatus(TX('Downloading ', 'Lade ') + p.name + ' … ' + mb(before + f * p.bytes) + TX(' of ', ' von ') + mb(total), (before + f * p.bytes) / total); });
    before += p.bytes;
  }
  packsChanged();
}
async function getTile(k) {
  // (no-cache: the browser's own copy only if the site says it is still the current one, or new map data would come mixed
  // with old; offline, the service worker has them)
  if (S.bundled.has(k)) { // a dropped connection (busy server) gets two more tries
    for (let a = 0; ; a++) { try { return await fetchJSON('tiles/t_' + k + '.json', { cache: 'no-cache' }, 120000); } catch (e) { if (a >= 2 || e.status) throw e; await new Promise((r) => setTimeout(r, 400 * (a + 1))); } }
  }
  const txt = await pdo('tiles', 'readonly', (st) => st.get(k));
  if (txt == null) { const e = new Error('tile ' + k + ' missing'); e.missing = k; throw e; }
  return JSON.parse(txt);
}
async function loadBaked(runId) {
  if (S.packReady) await Promise.race([S.packReady, new Promise((r) => setTimeout(r, 4000))]); // the districts already on the device (storage that never answers must not block the search)
  const B = S.baked;
  let around, keys, guard = 0;
  for (;;) { // the pin can move while the download question is open: follow it
    around = tilesAround(); keys = around.keys;
    if (!keys.length) { setStatus(TX('Spots can be searched here with the street map: Settings → Streets and buildings outside Berlin.', 'Plätze lassen sich hier mit der Straßenkarte suchen: Einstellungen → Straßen und Gebäude außerhalb Berlins.')); return false; }
    const miss = keys.filter((k) => !S.local.has(k));
    if (!miss.length || guard++ > 3) break;
    const packs = packsFor(miss), ask = packs.filter((p) => !DL.has(p.id)); // a district already downloading (from Settings) is just waited for
    if (ask.length && !(await askDownload(ask))) { if (runId === S.runId) setStatus(GER ? 'Nicht geladen. Wähle einen Ort in einem Bezirk, der schon auf diesem ' + (NATIVE ? 'Handy' : 'Gerät') + ' ist, oder lade ihn unter Einstellungen.' : 'Not downloaded. Pick a place in a district that is on this ' + (NATIVE ? 'phone' : 'device') + ', or download it under Settings.'); return false; }
    if (runId !== S.runId) return false;
    try { await fetchPacks(packs, runId); }
    catch (e) { packsChanged(); setStatus(TX('Download failed: ', 'Download fehlgeschlagen: ') + e.message + '.' + (/HTTP|fetch|network/i.test(e.message) ? TX(' Check the connection and try again.', ' Prüfe die Verbindung und versuche es noch einmal.') : '')); return false; }
    if (runId !== S.runId) return false;
  }
  const key = keys.join(',');
  // a district being downloaded or updated (from Settings or the update banner) is waited for: its tiles are being
  // rewritten, and reading them now could mix old and new
  const busy = [...DL.entries()].map(([id, d]) => [B.packs.find((q) => q.id === id), d]).filter(([p]) => p && p.tiles.some((k) => keys.includes(k)));
  if (busy.length) {
    for (const [p, d] of busy) { const show = (f) => { if (runId === S.runId) setStatus(TX('Waiting for the download of ', 'Warte auf den Download von ') + p.name + ' … ' + Math.round(f * 100) + '%', f); }; show(d.frac); d.fns.add(show); }
    await Promise.all(busy.map(([, d]) => d.p.catch(() => {}))); if (runId !== S.runId) return false;
  }
  if (S.bakedKey === key && S.features && !busy.length) return true;
  let done = 0, tiles;
  setStatus('', 0.02);
  let failed = false;
  try { tiles = await Promise.all(keys.map((k) => getTile(k).then((t) => { done++; if (!failed) setStatus('', 0.02 + 0.03 * done / keys.length); return t; }))); }
  catch (e) {
    failed = true; S.lastLoadErr = e.stack || String(e);
    if (e.missing) { for (const [id, r] of S.packsHave) if (r.tiles.includes(e.missing)) { S.packsHave.delete(id); pdo('packs', 'readwrite', (st) => st.delete(id)).catch(() => {}); } packsChanged(); setStatus(TX('Some map data was missing. Tap search again to download it.', 'Einige Kartendaten fehlten. Tippe noch einmal auf Suchen, um sie zu laden.')); }
    else setStatus(TX('Could not load the map data: ', 'Kartendaten konnten nicht geladen werden: ') + e.message);
    return false;
  }
  if (runId !== S.runId) return false;
  const ok = () => runId === S.runId, d = await inSlices(tileSteps(tiles, around), ok); if (!d) return false;
  setStatus('', 0.05);
  return adoptInSlices(d.features, TX('map data (', 'Kartendaten (') + B.built + ')', Object.assign(d, { bakedKey: key }), ok);
}
// the tiles of tilesAround put together, each building and street once; in steps, as in the engine (core.js). With had (the
// data loaded so far), these are the tiles to add to it.
function* tileSteps(tiles, { i0, i1, j0, j1 }, had) {
  const g = S.baked.tile, seenF = new Set(), seenA = new Set(), features = had ? had.features.slice() : [], alkis = had ? had.alkis.slice() : [], trees = had ? had.trees.slice() : []; let z = 0;
  for (const [list, seen] of [[features, seenF], [alkis, seenA]]) for (const f of list) { seen.add(f.id); if (!(++z & 4095)) yield; }
  for (const t of tiles) {
    yield; for (const f of t.f) if (!seenF.has(f.id)) { seenF.add(f.id); features.push(f); }
    for (const a of t.a) if (!seenA.has(a.id)) { seenA.add(a.id); alkis.push(a); }
    for (let k = 0; k < t.t.length; k++) trees.push(t.t[k]);
  }
  return { features, alkis, trees, cover: [g.s0 + i0 * g.dlat, g.w0 + j0 * g.dlon, g.s0 + (i1 + 1) * g.dlat, g.w0 + (j1 + 1) * g.dlon] };
}
// Settings: every district with its size, and download / remove
function renderPacks() {
  const el = $('packList'); if (!el || !S.baked) return;
  let used = 0; for (const r of S.packsHave.values()) used += r.bytes || 0;
  el.innerHTML = S.baked.packs.map((p, n) => { const on = S.packsHave.has(p.id), old = on && S.packsHave.get(p.id).file !== p.file;
    return (p.group && (!n || S.baked.packs[n - 1].group !== p.group) ? '<div class="pgrp">' + TX('Around Berlin', 'Rund um Berlin') + '</div>' : '') + '<div class="it" style="cursor:default"><span><b>' + esc(p.name) + '</b><span class="sz">' + (on ? (old ? TX('older data', 'ältere Daten') : TX('on this ', 'auf diesem ') + (NATIVE ? TX('phone', 'Handy') : TX('device', 'Gerät'))) : mb(p.bytes)) + '</span></span>' +
      '<button data-p="' + esc(p.id) + '" data-a="' + (on && !old ? 'rm' : 'dl') + '">' + (on && !old ? TX('Remove', 'Entfernen') : old ? TX('Update', 'Aktualisieren') : S.packErr === p.id ? TX('Retry', 'Nochmal') : TX('Download', 'Laden')) + '</button></div>'; }).join('') +
    '<div class="muted" style="margin-top:6px">' + (used ? TX('Downloaded map data uses about ', 'Geladene Kartendaten belegen etwa ') + mb(used) + '. ' : '') + TX('Kreuzberg, north Neukölln and Friedrichshain are built in.', 'Kreuzberg, Nord-Neukölln und Friedrichshain sind eingebaut.') + '</div>';
  el.querySelectorAll('button[data-p]').forEach((b) => {
    const d = DL.get(b.dataset.p), pct = (f) => { b.textContent = Math.round(f * 100) + '%'; };
    if (d) { b.disabled = true; pct(d.frac); d.fns.add(pct); } // downloading (from here or from a search): its progress
    b.onclick = async () => {
      const p = S.baked.packs.find((q) => q.id === b.dataset.p); b.disabled = true;
      try { if (b.dataset.a === 'rm') await removePack(p.id); else { await downloadPack(p); packsChanged(); } }
      catch (e) { const rm = b.dataset.a === 'rm'; if (!rm) S.packErr = p.id; renderPacks(); setStatus((rm ? TX('Could not remove it (', 'Entfernen fehlgeschlagen (') : TX('Download failed (', 'Download fehlgeschlagen (')) + e.message + ').'); }
    };
  });
}

