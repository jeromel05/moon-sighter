// ---------- compute ----------
$('go').onclick = () => runAll();
async function runAll() {
  if (S.busy) { S.runId++; }
  if (ASK.res) ASK.res(false); // a newer search answers an open download question with "not now"
  const id = ++S.runId; S.busy = true; updateGo(); $('go').textContent = TX('Searching …', 'Suche …'); $('mapHint').classList.add('gone');
  try {
    if (S.scene && coversArea()) { /* loaded data already covers the circle */ }
    else if (S.baked) { if (!(await loadBaked(id))) return; if (!coversArea()) { setStatus(TX('The pin moved while loading. Tap search again.', 'Die Markierung wurde beim Laden verschoben. Tippe noch einmal auf Suchen.')); return; } }
    else if (!S.features) { setStatus(TX('Load map data first (Settings).', 'Lade zuerst Kartendaten (Einstellungen).')); return; }
    if (S.sceneH !== S.defH || !S.scene) { buildSceneNow(); dataInfo(); }
    const sc = S.scene, [cx, cy] = sc.proj.toXY(S.lat, S.lon);
    setStatus(TX('Choosing spots …', 'Wähle Plätze …'), 0.02); await tick();
    const cand = Core.candidates(sc, cx, cy, S.radius, S.spacing, 6000);
    if (!cand.n) { setStatus(TX('No streets or parks found here.', 'Hier gibt es keine Straßen oder Parks.')); return; }
    S.cand = cand; S.hor = S.horBare = S.horLeaf = S.vis = null; S.sel = -1; S.nights = null; compassStop(); // old results stop being clickable
    const c = sc.cover; S.edge = new Uint8Array(cand.n);
    for (let i = 0; i < cand.n; i++) { const mg = Math.min(cand.x[i] - c[0], c[2] - cand.x[i], cand.y[i] - c[1], c[3] - cand.y[i]); S.edge[i] = mg < 400 ? 1 : 0; }
    if (S.baked && S.bakedKey) { // near Berlin's border: buildings beyond it are not in the data
      const D = OV && OV.districts && OV.districts.length ? OV.districts : null;
      const inCity = (x, y) => (D ? D.some((d) => d.rings.some((r) => x >= r.bb[0] && x <= r.bb[2] && y >= r.bb[1] && y <= r.bb[3]) && Core.pointInPoly(x, y, d.rings.map((r) => r.pts))) : inBerlin(...MP.toLL(x, y)));
      for (let i = 0; i < cand.n; i++) if (!S.edge[i]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [0.7, -0.7], [-0.7, 0.7], [-0.7, -0.7]]) if (!inCity(cand.x[i] + 400 * a, cand.y[i] + 400 * b)) { S.edge[i] = 1; break; }
    }
    // two skylines per spot: buildings + conifers (bare season), and that plus deciduous trees (in leaf)
    const hasTrees = sc.trees.n > 0, hor = new Float32Array(cand.n * NB), horL = hasTrees ? new Float32Array(cand.n * NB) : null; let i = 0;
    while (i < cand.n) {
      const tEnd = performance.now() + 30;
      while (i < cand.n && performance.now() < tEnd) {
        Core.horizonAt(sc, cand.x[i], cand.y[i], S.eye, 600, hor, i * NB);
        if (hasTrees) { horL.set(hor.subarray(i * NB, (i + 1) * NB), i * NB); Core.treesAt(sc, cand.x[i], cand.y[i], S.eye, 600, hor, horL, i * NB); }
        i++;
      }
      setStatus('', 0.05 + 0.9 * i / cand.n); await tick();
      if (id !== S.runId) return;
    }
    S.horBare = hor; S.horLeaf = horL; S.hor = horFor(S.date);
    S.cxy = [cx, cy]; S.pending = false; flyTo(cx, cy, fitScale());
    S.tIdx = -1;
    refreshNight();
    setStatus(''); ['modes', 'legend'].forEach((k) => $(k).classList.remove('hide'));
  } catch (e) { setStatus(TX('Error: ', 'Fehler: ') + e.message); $('err').textContent += (e.stack || e) + '\n'; }
  finally { if (id === S.runId) { S.busy = false; } setStatus($('status').textContent); updateGo(); }
}

function defaultTimeIdx(track, vis) {
  const now = Date.now(), k = Math.round((now - track.t[0]) / (track.stepMin * 60000));
  // tonight (or today in sun mode): the current time, or the nearest end of the window when now falls outside it
  if (S.date === curDay() || (k >= 0 && k < track.n)) return Math.max(0, Math.min(track.n - 1, k));
  // another night or day: the moment when most spots see the moon (or are in the sun)
  if (!vis) { let ma = 0; for (let k = 0; k < track.n; k++) if (track.alt[k] > track.alt[ma] && (isSun() || track.salt[k] < -6)) ma = k; return ma; }
  let best = -1, bestV = -1; // step where most spots see the moon (dark only) or are in the sun
  for (let k = 0; k < track.n; k++) { if (!vis.active[k] || track.alt[k] < 3) continue; let c = 0; for (let i = 0; i < S.cand.n; i += 7) if (vis.clr[i * track.n + k] > 0) c++; if (c > bestV) { bestV = c; best = k; } }
  if (best >= 0) return best;
  let ma = 0; for (let k = 0; k < track.n; k++) if (track.alt[k] > track.alt[ma]) ma = k; return ma;
}
// the moon for the chosen night, before any spots are known
function refreshMoon() {
  S.track = trackFor(S.date);
  if (S.tIdx < 0 || S.tIdx >= S.track.n) S.tIdx = defaultTimeIdx(S.track, null);
  renderMoonSummary(); renderTime();
}
function refreshNight() {
  S.track = trackFor(S.date);
  S.hor = horFor(S.date); S.leafNow = !!S.horLeaf && S.hor === S.horLeaf;
  S.vis = visFor(S.track, S.hor);
  if (S.tIdx < 0 || S.tIdx >= S.track.n) S.tIdx = defaultTimeIdx(S.track, S.vis);
  renderMoonSummary(); renderTime(); renderTop(); renderSpot();
  S.nights = null; computeNights(); // always restart: settings may have changed mid-calculation
}
async function computeNights() {
  if (!S.hor) return;
  const gen = S.nightsGen = (S.nightsGen || 0) + 1, rows = [], date0 = S.date, body = S.body; // a newer call cancels this one
  $('nightsCard').classList.remove('hide'); $('nights').innerHTML = '<span class="muted">' + TX('Calculating …', 'Berechne …') + '</span>';
  for (let j = 0; j < 14; j++) {
    const ds = addDays(date0, j), tr = trackFor(ds), v = visFor(tr, horFor(ds));
    let best = 0, bi = 0; for (let i = 0; i < S.cand.n; i++) if (v.mins[i] > best) { best = v.mins[i]; bi = i; }
    let mx = 0, mxk = 0; for (let k = 0; k < tr.n; k++) if (tr.alt[k] > mx) { mx = tr.alt[k]; mxk = k; }
    const ph = Astro.phase(Core.berlinToUTC(...ds.split('-').map(Number), 22, 0));
    rows.push({ ds, tr, mins: v.mins, best, bi, mx, up: upText(tr), ph, leaf: !!S.horLeaf && leafOn(ds) });
    await tick(); if (gen !== S.nightsGen || !S.hor || body !== S.body) return;
  }
  S.nights = rows; renderNights();
}
function upSegments(track) {
  const segs = []; let s = -1;
  for (let k = 0; k < track.n; k++) { const u = track.alt[k] > -0.27; if (u && s < 0) s = k; if ((!u || k === track.n - 1) && s >= 0) { segs.push([s, u ? k : k - 1]); s = -1; } }
  return segs;
}
// short form for the summary line
function upShort(track) {
  const segs = upSegments(track); if (!segs.length) return TX('not up tonight', 'heute Nacht nicht am Himmel');
  const [a, b] = segs[0], last = track.n - 1, hm = (k) => Core.fmtHM(track.t[k]);
  return a === 0 && b === last ? TX('up all night', 'die ganze Nacht am Himmel') : a === 0 ? TX('up until ', 'Untergang ') + hm(b) : b === last ? TX('rises ', 'Aufgang ') + hm(a) : TX('up ', 'am Himmel ') + hm(a) + '–' + hm(b);
}
function upText(track) {
  const segs = upSegments(track); if (!segs.length) return 'not up';
  return segs.map(([a, b]) => (a === 0 ? '≤16:00' : Core.fmtHM(track.t[a])) + '–' + (b === track.n - 1 ? '≥08:00' : Core.fmtHM(track.t[b]))).join(', ');
}

