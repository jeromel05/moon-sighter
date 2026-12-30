// ---------- compute ----------
$('go').onclick = () => runAll();
async function runAll(auto) { // auto: the search on opening (firstSearch), which leaves the hint on the map
  if (S.busy) { S.runId++; }
  if (ASK.res) ASK.res(false); // a newer search answers an open download question with "not now"
  farAskCancel(); // (and the streets question, for the search that waited for it: 06-streets.js)
  const id = ++S.runId, cafe = CAFE.want; S.busy = true; updateGo(); $('go').textContent = TX('Searching …', 'Suche …'); if (auto !== true) $('mapHint').classList.add('gone');
  try {
    if (!S.baked && S.indexP && !dataFits()) { setStatus(TX('Loading the map data …', 'Lade die Kartendaten …'), 0.01); await S.indexP; if (id !== S.runId) return; } // a slow start: where the app has data is not known yet
    if (dataFits()) { /* loaded data already covers the circle */ }
    else if (S.baked && tilesAround().keys.length) { if (!(await loadBaked(id)) || id !== S.runId) return; if (!dataFits()) { setStatus(TX('The pin moved while loading. Tap search again.', 'Die Markierung wurde beim Laden verschoben. Tippe noch einmal auf Suchen.')); return; } }
    else if (FM.ok !== false) { if (!(await loadFar(id)) || id !== S.runId) return; if (!dataFits()) { setStatus(TX('The pin moved while loading. Tap search again.', 'Die Markierung wurde beim Laden verschoben. Tippe noch einmal auf Suchen.')); return; } } // outside Berlin: OpenFreeMap's tiles (06-streets.js)
    else if (S.baked) { await loadBaked(id); return; } // (says where spots can be searched)
    else if (!S.features) { setStatus(TX('Load map data first (Settings).', 'Lade zuerst Kartendaten (Einstellungen).')); return; }
    const fit = dataFits(), was = S.pendVer;
    while (S.sceneH !== defHNow() || !sceneOK()) { // another height for buildings without one, or another projection of the map (again, if it changes meanwhile)
      const h = defHNow(), fs = S.features, sc = await inSlices(Core.buildSteps(fs, sceneOpts(h, S)), () => id === S.runId && S.features === fs); if (!sc) return;
      setScene(sc, h); dataInfo();
    }
    if (fit && S.pendVer !== was && !dataFits()) { setStatus(TX('The pin moved while loading. Tap search again.', 'Die Markierung wurde beim Laden verschoben. Tippe noch einmal auf Suchen.')); return; }
    const sc = S.scene, [cx, cy] = sc.proj.toXY(S.lat, S.lon), ver = S.pendVer;
    setStatus(TX('Choosing spots …', 'Wähle Plätze …'), 0.02); await tick();
    const found = await inSlices(Core.candidateSteps(sc, cx, cy, S.radius, S.spacing, 6000), () => id === S.runId); if (!found) return;
    const cand = meetCand(sc, found); // (with a shared meeting point itself: 15-share.js)
    if (!cand.n) { setStatus(TX('No streets or parks found here.', 'Hier gibt es keine Straßen oder Parks.')); return; }
    cafeDrop(); CAFE.want = cafe; S.cand = cand; S.hor = S.horBare = S.horLeaf = S.vis = null; S.sel = -1; S.nights = null; compassStop(); // old results stop being clickable
    S.edge = edgesOf(sc, cand);
    scheduleMap(); // the buildings, drawn while the workers are busy
    const sk = await skylines(sc, cand, id); if (!sk) return; // a newer search took over
    terrainSoon(); await Promise.race([TERR.p, new Promise((r) => setTimeout(r, 8000))]); if (id !== S.runId) return; // the hills around this pin (16-terrain.js)
    mergeTerrain(sk.hor, cand.n); mergeTerrain(sk.horL, cand.n); S.terrVer = TERR.ver;
    S.horBare = sk.hor; S.horLeaf = sk.horL; S.hor = horFor(S.date);
    // the pin (or a setting) changed while this was worked out: the results are for where it was, and the search button stays
    S.cxy = [cx, cy]; S.pending = S.pendVer !== ver; if (!S.pending) flyTo(cx, cy, fitScale());
    S.tIdx = -1;
    refreshNight();
    setStatus(''); modeChips(); ['modes', 'legend'].forEach((k) => $(k).classList.remove('hide'));
    if (S.meet && !S.pending) meetSpot(); // a shared meeting point: its spot, at its time (15-share.js)
    if (cafe && CAFE.want && isSun()) await cafeOn(id); // the terraces were open: here too
    growSoon(); // (07-grow.js)
  } catch (e) { setStatus(TX('Error: ', 'Fehler: ') + e.message); $('err').textContent += (e.stack || e) + '\n'; }
  finally { if (id === S.runId) { S.busy = false; } setStatus($('status').textContent); updateGo(); }
}

// 1 for each spot near the edge of the map data, where buildings beyond it are missing: too optimistic
function edgesOf(sc, cand) {
  const c = sc.cover, out = new Uint8Array(cand.n);
  for (let i = 0; i < cand.n; i++) { const mg = Math.min(cand.x[i] - c[0], c[2] - cand.x[i], cand.y[i] - c[1], c[3] - cand.y[i]); out[i] = mg < 400 ? 1 : 0; }
  if (S.baked && S.bakedKey && !S.far) { // near the edge of the region: buildings beyond it are not in the data
    const inCity = (x, y) => inRegion(...sc.proj.toLL(x, y));
    for (let i = 0; i < cand.n; i++) if (!out[i]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [0.7, -0.7], [-0.7, 0.7], [-0.7, -0.7]]) if (!inCity(cand.x[i] + 400 * a, cand.y[i] + 400 * b)) { out[i] = 1; break; }
  }
  return out;
}

// ---------- skylines ----------
// Two skylines per spot: buildings + conifers (bare season), and that plus deciduous trees (in leaf). This is most of a
// search's work, and each spot is independent, so it runs in Web Workers (several cores, and the page stays free to
// scroll and pan). Each worker gets the scene once, packed into typed arrays, then takes chunks of spots in turn.
// Without workers (or if one fails) the page does it itself, in slices of 30 ms. The results are the same either way.
const SKW = { scenes: 0, pool: null, failed: false, off: false, gen: 0, cancel: null, used: 0, shown: -1e9, wait: 15000 };
document.addEventListener('visibilitychange', () => { if (!document.hidden) SKW.shown = performance.now(); }); // for the watchdog below
function skyPool() {
  if (SKW.off || SKW.failed || typeof Worker === 'undefined') return null;
  if (SKW.pool) return SKW.pool;
  try {
    const url = engineURL(function () { // runs in the worker
      let sc = null; const NB = Core.NB;
      onmessage = (e) => {
        const d = e.data; if (d.scene) { sc = Core.unpackScene(d.scene); return; }
        const n = d.xs.length, hor = new Float32Array(n * NB), horL = d.trees ? new Float32Array(n * NB) : null;
        for (let i = 0; i < n; i++) {
          Core.horizonAt(sc, d.xs[i], d.ys[i], d.eye, d.Rh, hor, i * NB);
          if (horL) { horL.set(hor.subarray(i * NB, (i + 1) * NB), i * NB); Core.treesAt(sc, d.xs[i], d.ys[i], d.eye, d.Rh, hor, horL, i * NB); }
        }
        postMessage({ gen: d.gen, from: d.from, hor, horL }, horL ? [hor.buffer, horL.buffer] : [hor.buffer]);
      };
    });
    const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)); // leave a core for the page
    SKW.pool = Array.from({ length: n }, () => new Worker(url));
  } catch (e) { SKW.failed = true; SKW.pool = null; }
  return SKW.pool;
}
// quiet: for the area growing in the background (07-grow.js): no progress shown, and at most half the workers, in small
// pieces, so that a new search gets them at once
function skyWorkers(all, sc, cand, hor, horL, id, quiet) {
  if (SKW.cancel) SKW.cancel(false); // an older search still waiting: it is over
  return new Promise((res, rej) => {
    const pool = quiet ? all.slice(0, Math.ceil(all.length / 2)) : all, gen = ++SKW.gen, CH = quiet ? 16 : 48, total = Math.ceil(cand.n / CH); let next = 0, done = 0, over = false;
    // watchdog: no progress for 15 s while the app is on screen (a phone pauses an app in the background, workers too,
    // and needs a moment to catch up when it comes back): the workers are given up and the page does the work
    let dog = 0; const alive = () => { clearTimeout(dog); dog = setTimeout(() => (document.hidden || performance.now() - SKW.shown < SKW.wait ? alive() : fail(new Error('workers not answering'))), SKW.wait); };
    const fail = (err) => { SKW.failed = true; all.forEach((x) => x.terminate()); if (SKW.pool === all) SKW.pool = null; finish(null, err); };
    const finish = (v, err) => { if (over) return; over = true; clearTimeout(dog); if (SKW.cancel === finish) SKW.cancel = null; if (err) rej(err); else res(v); };
    SKW.cancel = finish; alive();
    try { let p = null; const v = sc._id || (sc._id = ++SKW.scenes); for (const w of pool) if (w._scene !== v) { w.postMessage({ scene: p || (p = Core.packScene(sc)) }); w._scene = v; } } // (each scene once)
    catch (e) { fail(e); return; } // a scene that cannot be sent: the page does it
    const send = (w) => { if (next >= total) return; const a = next++ * CH, b = Math.min(cand.n, a + CH); w.postMessage({ gen, from: a, xs: cand.x.slice(a, b), ys: cand.y.slice(a, b), eye: S.eye, Rh: 600, trees: !!horL }); };
    pool.forEach((w) => {
      w.onmessage = (e) => {
        const d = e.data; if (d.gen !== gen || over) return; // a chunk of an older search
        hor.set(d.hor, d.from * NB); if (horL) horL.set(d.horL, d.from * NB);
        if (id !== S.runId) return finish(false);
        done++; alive(); if (!quiet) setStatus('', 0.05 + 0.9 * done / total);
        if (done === total) finish(true); else send(w);
      };
      w.onerror = (e) => { e.preventDefault(); fail(new Error('worker failed')); };
    });
    try { pool.forEach((w) => { send(w); if (!quiet) send(w); }); } catch (e) { fail(e); } // two chunks in flight each, so a worker never waits for the page
  });
}
async function skylines(sc, cand, id) {
  const hasTrees = sc.trees.n > 0, hor = new Float32Array(cand.n * NB), horL = hasTrees ? new Float32Array(cand.n * NB) : null;
  const pool = skyPool();
  if (pool) { try { const ok = await skyWorkers(pool, sc, cand, hor, horL, id); if (ok) SKW.used++; return ok ? { hor, horL } : null; } catch (e) { /* fall back to the page */ } }
  let i = 0;
  while (i < cand.n) {
    const tEnd = performance.now() + 30;
    while (i < cand.n && performance.now() < tEnd) {
      Core.horizonAt(sc, cand.x[i], cand.y[i], S.eye, 600, hor, i * NB);
      if (hasTrees) { horL.set(hor.subarray(i * NB, (i + 1) * NB), i * NB); Core.treesAt(sc, cand.x[i], cand.y[i], S.eye, 600, hor, horL, i * NB); }
      i++;
    }
    setStatus('', 0.05 + 0.9 * i / cand.n); await tick();
    if (id !== S.runId) return null;
  }
  return { hor, horL };
}

function defaultTimeIdx(track, vis) {
  const now = Date.now(), k = Math.round((now - track.t[0]) / (track.stepMin * 60000));
  // tonight (or today in sun mode): the current time, or the nearest end of the window when now falls outside it
  if (S.date === curDay() || (k >= 0 && k < track.n)) return Math.max(0, Math.min(track.n - 1, k));
  // another night or day: the moment when most spots see the moon (or are in the sun)
  if (!vis) { let ma = 0; for (let k = 0; k < track.n; k++) if (track.alt[k] > track.alt[ma] && (isSun() || track.salt[k] < -6)) ma = k; return ma; }
  let best = -1, bestV = -1; // step where most spots see the moon (dark only) or are in the sun
  for (let k = 0; k < track.n; k++) { if (!vis.active[k] || track.alt[k] < 3) continue; let c = 0; for (let i = 0; i < coreN(); i += 7) if (vis.clr[i * track.n + k] > 0) c++; if (c > bestV) { bestV = c; best = k; } }
  if (best >= 0) return best;
  let ma = 0; for (let k = 0; k < track.n; k++) if (track.alt[k] > track.alt[ma]) ma = k; return ma;
}
// the moon for the chosen night, before any spots are known
function refreshMoon() {
  const was = S.track; S.track = trackFor(S.date);
  S.tIdx = was && S.tIdx >= 0 && S.tIdx < was.n ? sameTimeIdx(was, S.tIdx, S.track) : defaultTimeIdx(S.track, null);
  renderMoonSummary(); renderTime(); renderAnswer();
  if (!S.hor) computeNights(); // the coming nights from the pin, until there are spots
}
function refreshNight() {
  const was = S.track; S.track = trackFor(S.date);
  S.hor = horFor(S.date); S.leafNow = !!S.horLeaf && S.hor === S.horLeaf;
  S.vis = visFor(S.track, S.hor);
  S.tIdx = was && S.tIdx >= 0 && S.tIdx < was.n ? sameTimeIdx(was, S.tIdx, S.track) : defaultTimeIdx(S.track, S.vis);
  renderMoonSummary(); renderTime(); renderTop(); renderSpot(); renderAnswer();
  S.nights = null; computeNights(); // always restart: settings may have changed mid-calculation
}
// The coming fortnight: for each night, how long the best spot of the search sees the moon (or sun). Before a search
// (or where there is nothing to search), how long it is up over the hills at the pin, in the open: no buildings count.
const FLAT = new Float32Array(NB), ONE = { n: 1 };
async function computeNights() {
  if (!S.date) return;
  const pin = !S.hor, gen = S.nightsGen = (S.nightsGen || 0) + 1, rows = [], date0 = S.date, body = S.body; // a newer call cancels this one
  const over = () => gen !== S.nightsGen || !S.hor !== pin || body !== S.body; // after each pause: a newer call, or a search has cleared the spots
  if (!pin) { $('nightsCard').classList.remove('hide'); $('nights').innerHTML = '<span class="muted">' + TX('Calculating …', 'Berechne …') + '</span>'; await tick(); if (over()) return; } // (the page shows the chosen night first)
  for (let j = 0; j < 14; j++) {
    const ds = addDays(date0, j), tr = trackFor(ds), hor = pin ? TERR.hor || FLAT : horFor(ds), dark = !isSun() && S.dark, mins = Core.visibleMins(tr, pin ? ONE : { n: coreN() }, hor, dark, Bd().disc);
    let best = 0, bi = 0; for (let i = 0; i < mins.length; i++) if (mins[i] > best) { best = mins[i]; bi = i; }
    const see = best ? Core.visibility(tr, ONE, hor.subarray(bi * NB, (bi + 1) * NB), dark, Bd().disc).clr : null; // the best spot's view through the night, for its best time (bestTime)
    let mx = 0, mxk = 0; for (let k = 0; k < tr.n; k++) if (tr.alt[k] > mx) { mx = tr.alt[k]; mxk = k; }
    const ph = Astro.phase(Core.localToUTC(...ds.split('-').map(Number), 22, 0));
    rows.push({ ds, tr, mins, best, bi, see, mx, ph, leaf: !pin && !!S.horLeaf && leafOn(ds), pin });
    if (!pin || j % 7 === 6) { await tick(); if (over()) return; }
  }
  S.nights = rows; renderNights(); renderAnswer(); // (which may point to the next good night)
}
function upSegments(track) {
  const segs = []; let s = -1;
  for (let k = 0; k < track.n; k++) { const u = track.alt[k] > (track.hz ? track.hz[k] : 0) - 0.27; /* up, and clear of the hills */ if (u && s < 0) s = k; if ((!u || k === track.n - 1) && s >= 0) { segs.push([s, u ? k : k - 1]); s = -1; } }
  return segs;
}
// short form for the summary line
function upShort(track) {
  const segs = upSegments(track); if (!segs.length) return TX('not up tonight', 'heute nicht oben'); // short: the summary line must fit
  const [a, b] = segs[0], last = track.n - 1, hm = (k) => Core.fmtHM(track.t[k]);
  return a === 0 && b === last ? TX('up all night', 'ganze Nacht') : a === 0 ? TX('until ', 'bis ') + hm(b) : b === last ? TX('from ', 'ab ') + hm(a) : hm(a) + '–' + hm(b); // up until it sets, from when it rises
}

