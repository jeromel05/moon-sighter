// ---------- map ----------
const mapCv = $('map');
const MAXMAP = { on: false, y: 0, later: false, inert: null }; // the bigger map (at the end of this file)
// What the map shows is kept as three pictures: the streets and buildings (base), the light on them, and the names. While a
// finger or a glide moves the map they are only moved and scaled. They reach further than the screen, by up to PAD px on
// every side, so there is map to move into: at rest what the screen shows is drawn at once and the rest of the picture
// follows in slices (ahead), and during a gesture the next picture is drawn the same way, before this one runs out.
const PAD = 160, PIC_MAX = 5.5e6; // (PIC_MAX: device pixels in one picture; a big screen gets a narrower margin, for memory)
let base = null, gestureOn = false, gestureT = 0, gestId = 0, mapQueued = false; const dimCv = document.createElement('canvas');
const AHEAD = { moving: false, gen: 0, p: null, t: 0, cv: document.createElement('canvas'), W: 0, H: 0 }; // (cv: the canvas the next base is drawn on; W, H: the map's size)
function scheduleMap() { if (mapQueued) return; mapQueued = true; requestAnimationFrame(() => { mapQueued = false; drawMap(); }); }
function gesture() { gestureOn = true; AHEAD.moving = true; const id = ++gestId; clearTimeout(gestureT); gestureT = setTimeout(() => settle(id), 180); }
// the gesture is over once the pictures fit the view it ended on; until then the old ones stay, scaled
async function settle(id) {
  AHEAD.moving = false; // (nothing to keep up with any more: the sharp pictures as soon as can be)
  for (let i = 0; i < 4 && id === gestId; i++) { if (AHEAD.p) await AHEAD.p; else if (!stale(S.view, 0) || !(await ahead(S.view, 0))) break; }
  if (id === gestId) { gestureOn = false; drawMap(); }
}
function padOf(W, H, dpr) { let p = PAD; while (p > 40 && (W + 2 * p) * (H + 2 * p) * dpr * dpr > PIC_MAX) p -= 20; return Math.round(p * dpr) / dpr; } // (whole device pixels)
const mapDpr = () => mapCv.width / AHEAD.W, sizeKey = () => [AHEAD.W, AHEAD.H, mapDpr(), MP.ver].join('|');
// a view's picture with a margin of P px: { cx, cy, scale, P, W, H }, W × H px in all
const frame = (V, P) => ({ cx: V.cx, cy: V.cy, scale: V.scale, P, W: AHEAD.W + 2 * P, H: AHEAD.H + 2 * P, size: sizeKey() });
// whether picture L covers the view V, and m px around it
function holds(L, V, m) {
  const k = V.scale / L.scale, x = Math.abs(L.cx - V.cx) * V.scale, y = Math.abs(L.cy - V.cy) * V.scale;
  return L.W * k / 2 - x >= AHEAD.W / 2 + m - 0.5 && L.H * k / 2 - y >= AHEAD.H / 2 + m - 0.5;
}
// puts picture L where it belongs in the view V: unscaled on whole device pixels, so that it stays sharp
function lay(c, L, V) {
  const k = V.scale / L.scale, d = mapDpr(), w = L.cv.width * k, h = L.cv.height * k; let x = (mapCv.width - w) / 2 + (L.cx - V.cx) * V.scale * d, y = (mapCv.height - h) / 2 - (L.cy - V.cy) * V.scale * d;
  if (k === 1) { x = Math.round(x); y = Math.round(y); }
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(L.cv, x, y, w, h); c.restore();
}
// whether a picture should be drawn again for the view V, with at least m px to spare around it
function due(L, key, V, m) {
  if (!L || L.size !== sizeKey() || L.key !== key || !holds(L, V, m) || L.part && (m || L.part.cx !== V.cx || L.part.cy !== V.cy)) return true;
  const k = V.scale / L.scale; return gestureOn && m ? k > 2.5 : k !== 1;
}
const namesDue = (V, m) => namesOn() && !!m && !holds(NAMES, V, gestureOn ? m / 2 : m); // (at rest those on the screen are always there: drawNames)
const stale = (V, m) => due(base, baseKey(), V, m) || lightOn() && due(light, lightKey(), V, m) || namesDue(V, m);
// a piece of drawing in slices, during a gesture one per frame, so that the map keeps up with the finger; longer ones once
// the map there is about to run out
async function paced(g, ok) {
  for (;;) {
    const end = performance.now() + (!gestureOn ? 4 : !AHEAD.moving ? 12 : base && !holds(base, S.view, 40) ? 10 : 4); let r; do r = g.next(); while (!r.done && (document.hidden || performance.now() < end)); if (r.done) return r.value;
    await (AHEAD.moving && !document.hidden ? new Promise((q) => { const t = setTimeout(q, 60); requestAnimationFrame(() => { clearTimeout(t); setTimeout(q, 0); }); }) : breathe()); if (!ok()) return null;
  }
}
// Draws the pictures that are due (as in stale) for the view V0 with their margin; false if something newer came in between.
function ahead(V0, m) {
  const gen = ++AHEAD.gen, F = frame(V0, padOf(AHEAD.W, AHEAD.H, mapDpr())), C = S.cand, ok = () => gen === AHEAD.gen && onTab('map') && F.size === sizeKey(), V = S.view;
  const p = AHEAD.p = (async () => {
    if (due(base, baseKey(), V, m)) { const b = await paced(baseSteps(F), ok); if (!b || !ok()) return false; setBase(b); }
    if (lightOn() && light && light.part && light.scale === V.scale && !due(Object.assign({}, light, { part: null }), lightKey(), V, m)) paintLight(light); // (only what lies beyond the screen is missing)
    else if (lightOn() && due(light, lightKey(), V, m)) {
      const same = () => ok() && S.cand === C && lightOn(), T = await paced(litSteps(F, C, true), same); if (!T || !same()) return false;
      if (WALLS.key !== wallKey(F)) await paced(wallSteps(F), same); if (!same()) return false;
      LIT = T; paintLight(F);
    }
    if (namesDue(V, m)) { const g = ++NAMES.gen; await paced(gestureOn ? namesOnward(F) : namesAround(), () => ok() && g === NAMES.gen); }
    return ok();
  })().catch(() => false).then((done) => { if (AHEAD.p === p) AHEAD.p = null; if (done) scheduleMap(); return done; });
  return p;
}
// after each drawing of the map: is it time for the next pictures? In a gesture they are drawn for a little further on.
function lookAhead(V) {
  const P = padOf(AHEAD.W, AHEAD.H, mapDpr()); clearTimeout(AHEAD.t);
  if (!gestureOn) { if (stale(V, P / 2)) AHEAD.t = setTimeout(() => { if (!gestureOn && !S.busy && !AHEAD.p && onTab('map') && stale(S.view, P / 2)) ahead(S.view, P / 2); }, 120); return; }
  if (AHEAD.p || !stale(V, 0.6 * P)) return;
  const on = (d) => Math.max(-0.4 * P, Math.min(0.4 * P, d * V.scale)) / V.scale;
  ahead({ cx: V.cx + on(V.cx - base.cx), cy: V.cy + on(V.cy - base.cy), scale: V.scale }, 0.6 * P);
}
const baseKey = () => [S.paintVer, !!OV, S.packVer, sizeKey(), WORLD.ver || 0, sceneOK(), FM.ver, FM.ok, FM.on, !!S.baked, !!S.noTiles].join('|');
function* baseSteps(F) {
  const key = baseKey(), cv = AHEAD.cv, d = mapDpr(), b = sizeCanvas(cv, Math.round(F.W * d), Math.round(F.H * d)); b.setTransform(d, 0, 0, d, 0, 0);
  yield* staticSteps(b, F.W, F.H, sceneOK() ? S.scene : null, F); return Object.assign({ cv, key }, F);
}
function setBase(b) { AHEAD.cv = base ? base.cv : document.createElement('canvas'); base = b; }
function drawBase(c, V) {
  if (!base || base.size !== sizeKey() || !gestureOn && (base.key !== baseKey() || base.scale !== V.scale || !holds(base, V, 0))) { AHEAD.gen++; setBase(Core.run(baseSteps(frame(V, 0)))); }
  lay(c, base, V);
}
// the streets, parks, water and buildings of the view V on W × H px, in steps
function* staticSteps(c, W, H, sc, V) {
  let z = 0; // (things drawn, to stop every so many)
  const sx = (x) => (x - V.cx) * V.scale + W / 2, sy = (y) => H / 2 - (y - V.cy) * V.scale;
  const vis = (bb) => sx(bb[2]) >= 0 && sx(bb[0]) <= W && sy(bb[1]) >= 0 && sy(bb[3]) <= H;
  const poly = function* (list, fill, minPx) { c.fillStyle = fill; for (const o of list) { if (!(++z & 63)) yield; if (!vis(o.bb) || (o.bb[2] - o.bb[0]) * V.scale < minPx && (o.bb[3] - o.bb[1]) * V.scale < minPx) continue; c.beginPath(); for (const r of o.rings) { for (let i = 0; i < r.length; i += 2) { if (i) c.lineTo(sx(r[i]), sy(r[i + 1])); else c.moveTo(sx(r[i]), sy(r[i + 1])); } c.closePath(); } c.fill('evenodd'); } };
  drawWorld(c, W, H, V); // the world underneath (land in the map's own colour, so Berlin looks as it did)
  yield; drawFar(c, W, H, V); yield; // outside Berlin: streets and buildings from OpenFreeMap (06-streets.js)
  // overview of Berlin, then the loaded detail; districts not on the device yet are dimmed, outside Berlin more. Only in
  // Berlin's projection, and not once Berlin is a few pixels across.
  const homeOn = MP.home && V.scale > 0.002;
  if (OV && homeOn) {
    const line = (pts) => { c.beginPath(); for (let i = 0; i < pts.length; i += 2) { if (i) c.lineTo(sx(pts[i]), sy(pts[i + 1])); else c.moveTo(sx(pts[i]), sy(pts[i + 1])); } };
    c.fillStyle = '#14304f'; for (const o of OV.water) if (vis(o.bb)) { line(o.pts); c.fill(); }
    c.fillStyle = '#15321f'; for (const o of OV.green) if (vis(o.bb)) { line(o.pts); c.fill(); }
    const maxCls = V.scale > 0.09 ? 3 : V.scale > 0.045 ? 2 : 1; c.lineCap = 'round'; c.lineJoin = 'round';
    for (let cls = maxCls; cls >= 1; cls--) { c.strokeStyle = cls === 1 ? '#39456e' : '#2a3354'; c.lineWidth = Math.max(cls === 1 ? 1.6 : 1, V.scale * (cls === 1 ? 7 : 4)); for (const o of OV.roads) { if (!(++z & 255)) yield; if (o.cls === cls && vis(o.bb)) { line(o.pts); c.stroke(); } } }
  }
  if (!sc) { if (homeOn) { dim(); districts(); } return; }
  yield* poly(sc.waters, '#14304f', 0); yield* poly(sc.greens, '#15321f', 0);
  c.strokeStyle = '#2a3354'; c.lineWidth = Math.max(1, V.scale * 4); c.lineCap = 'round';
  for (const r of sc.roads) {
    if (!(++z & 63)) yield; if (!r.bb) { const p = r.pts; let x0 = 1e18, x1 = -1e18, y0 = 1e18, y1 = -1e18; for (let i = 0; i < p.length; i += 2) { if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i]; if (p[i + 1] < y0) y0 = p[i + 1]; if (p[i + 1] > y1) y1 = p[i + 1]; } r.bb = [x0, y0, x1, y1]; }
    if (!vis(r.bb)) continue; const p = r.pts; c.beginPath(); for (let i = 0; i < p.length; i += 2) { if (i) c.lineTo(sx(p[i]), sy(p[i + 1])); else c.moveTo(sx(p[i]), sy(p[i + 1])); } c.stroke();
  }
  // tree crowns, once zoomed in far enough to tell them apart
  const T = sc.trees;
  if (T && T.n && V.scale > 0.25) {
    c.fillStyle = 'rgba(56,128,78,.42)';
    for (let i = 0; i < T.n; i++) { if (!(i & 255)) yield; const x = sx(T.x[i]), y = sy(T.y[i]), r = Math.max(1, T.r[i] * V.scale); if (x < -r || y < -r || x > W + r || y > H + r) continue; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  }
  // buildings by height class
  const hs = [[0, 12, '#2a3252'], [12, 25, '#37426a'], [25, 45, '#4a5788'], [45, 1e9, '#6a79b0']];
  if (!sc._cls) sc._cls = hs.map(([lo, hi]) => sc.occ.filter((b) => b.h >= lo && b.h < hi));
  for (let q = 0; q < hs.length; q++) yield* poly(sc._cls[q], hs[q][2], 0.6);
  if (homeOn) { dim(); districts(); }
  function dim() { // on a layer of its own, so neighbouring tiles join without seams
    if (!S.baked || !S.local) return; const g = S.baked.tile, L = dimCv, d = L.getContext('2d');
    if (L.width !== c.canvas.width || L.height !== c.canvas.height) { L.width = c.canvas.width; L.height = c.canvas.height; }
    d.setTransform(c.getTransform()); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, W, H);
    const cell = (k) => { const [i, j] = k.split('_').map(Number), [x0, y0] = MP.homeXY(g.s0 + i * g.dlat, g.w0 + j * g.dlon), [x1, y1] = MP.homeXY(g.s0 + (i + 1) * g.dlat, g.w0 + (j + 1) * g.dlon); return [sx(x0) - 0.5, sy(y1) - 0.5, sx(x1) - sx(x0) + 1, sy(y0) - sy(y1) + 1]; };
    const onScreen = (r) => r[0] + r[2] >= 0 && r[0] <= W && r[1] + r[3] >= 0 && r[1] <= H;
    { const gi = g.i0 || 0, gj = g.j0 || 0, a = cell(gi + '_' + gj), b = cell((gi + g.ni - 1) + '_' + (gj + g.nj - 1)); d.fillStyle = 'rgba(4,6,14,.62)'; d.fillRect(a[0], b[1], b[0] + b[2] - a[0], a[1] + a[3] - b[1]); } // the data's grid, minus the tiles it has
    d.globalCompositeOperation = 'destination-out'; d.fillStyle = '#000'; d.beginPath(); for (const k of S.baked.have) { const r = cell(k); if (onScreen(r)) d.rect(...r); } d.fill();
    d.globalCompositeOperation = 'source-over'; d.fillStyle = 'rgba(4,6,14,.38)'; d.beginPath(); for (const k of S.baked.have) if (!S.local.has(k)) { const r = cell(k); if (onScreen(r)) d.rect(...r); } d.fill();
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(L, 0, 0); c.restore();
  }
  function districts() { // their outlines
    if (!OV || !OV.districts) return;
    c.strokeStyle = 'rgba(160,172,220,.38)'; c.lineWidth = 1; c.setLineDash([4, 4]);
    for (const d of OV.districts) for (const r of d.rings) if (vis(r.bb)) { c.beginPath(); for (let i = 0; i < r.pts.length; i += 2) { if (i) c.lineTo(sx(r.pts[i]), sy(r.pts[i + 1])); else c.moveTo(sx(r.pts[i]), sy(r.pts[i + 1])); } c.closePath(); c.stroke(); }
    c.setLineDash([]);
  }
}
// The world map (Natural Earth, tiles/world.json): the sea, the land in the map's own colour, lakes and country borders.
// Longitudes run on past ±180° from the map's centre, so each ring is drawn at whichever of its copies 360° apart is in
// view (the Pacific is whole, and a zoomed-out world repeats sideways).
function drawWorld(c, W, H, V) {
  if (!WORLD.land) return;
  const kx = MP.kx, ky = MP.ky, s = V.scale, sx = (lon) => ((lon - MP.lon0) * kx - V.cx) * s + W / 2, sy = (lat) => H / 2 - ((lat - MP.lat0) * ky - V.cy) * s;
  const lonL = MP.lon0 + (V.cx - W / 2 / s) / kx, lonR = MP.lon0 + (V.cx + W / 2 / s) / kx, latB = MP.lat0 + (V.cy - H / 2 / s) / ky, latT = MP.lat0 + (V.cy + H / 2 / s) / ky;
  const shifts = (bb) => { const out = []; if (bb[3] < latB || bb[1] > latT) return out; for (let k = Math.floor((lonL - bb[2]) / 360); k <= Math.ceil((lonR - bb[0]) / 360); k++) if (bb[2] + 360 * k >= lonL && bb[0] + 360 * k <= lonR) out.push(360 * k); return out; };
  const tiny = (bb) => (bb[2] - bb[0]) * kx * s < 1.5 && (bb[3] - bb[1]) * ky * s < 1.5;
  const path = (r, d) => { const p = r.p; for (let i = 0; i < p.length; i += 2) { const x = sx(p[i + 1] + d), y = sy(p[i]); if (i) c.lineTo(x, y); else c.moveTo(x, y); } };
  const fill = (list, col) => { c.fillStyle = col; c.beginPath(); for (const o of list) if (!tiny(o.bb)) for (const d of shifts(o.bb)) for (const r of o.rings) { path(r, d); c.closePath(); } c.fill('evenodd'); };
  c.fillStyle = '#10213d'; c.fillRect(0, 0, W, H); fill(WORLD.land, '#0b1126'); fill(WORLD.lakes, '#10213d');
  c.strokeStyle = 'rgba(130,145,200,.38)'; c.lineWidth = 1; c.beginPath(); for (const r of WORLD.borders) for (const d of shifts(r.bb)) path(r, d); c.stroke();
}
// The raw spots instead of the light, to see the measurements without smoothing: Settings → Advanced → "Show the
// raw spots", or open the page with ?points (both remembered). Only the spots that see the moon (or sun) are drawn,
// in its light's colour, fainter the shorter they see it in the whole-night view; the rest is left out to keep it calm.
const DEV = { points: /[?&]points\b/.test(location.search) || (() => { try { return localStorage.getItem('moonspots-points') === '1'; } catch (e) { return false; } })() };
$('rawPts').checked = DEV.points;
$('rawPts').onchange = () => { DEV.points = $('rawPts').checked; try { localStorage.setItem('moonspots-points', DEV.points ? '1' : '0'); } catch (e) { /* session only */ } drawMap(); };
function drawPoints(c, W, H, V) {
  const C = S.cand, rad = Math.max(2, Math.min(6, V.scale * S.spacing * 0.3)), sx = (x) => (x - V.cx) * V.scale + W / 2, sy = (y) => H / 2 - (y - V.cy) * V.scale;
  if (S.mode === 'now' && S.track.alt[S.tIdx] <= Bd().disc) return;
  c.fillStyle = 'rgb(' + lightRGB() + ')';
  for (let i = 0; i < C.n; i++) { const f = lightOf(i); if (f <= 0) continue; const x = sx(C.x[i]), y = sy(C.y[i]); if (x < -8 || y < -8 || x > W + 8 || y > H + 8) continue; c.globalAlpha = 0.3 + 0.7 * f; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill(); }
  c.globalAlpha = 1;
}
// The results as light on the city, as one field rather than a shape per spot (worked out in drawLight: streets and
// paths in even bands of their nearest spot's value, parks blended). Being one field, overlapping reaches get one
// colour, and parallel ways next to each other melt into one band. It is worked out on a coarse grid (2 px), drawn up
// smoothly, the buildings are blacked out at full resolution so their edges stay crisp, and it is screened onto the
// map: shade is just the map.
// What the time does not change is kept from one step of the timeline to the next (LIT, for one view of one result): which
// spot is nearest to each cell, the parks' weights, and the buildings. Spots that join a result (07-grow.js) are added to it.
const lightCv = document.createElement('canvas'), fieldCv = document.createElement('canvas'), wallCv = document.createElement('canvas'); let light = null, resId = 0;
const WALLS = { key: '' }; let LIT = { view: '', id: 0, n: 0, near: null, wd: null, sw: null, reach: null, spots: null };
// Blurs the field a (w × h cells) to round off its grid: a Gaussian of 0.9 cells, along the rows and
// then down the columns. Beyond the edge the field goes on as it ends there, so the map's rim is not darker. Done on the
// cells, before they are drawn up to the screen: far fewer than pixels, and it works where a canvas has no blur filter.
const SOFT = (() => { const g = [0, 1, 2, 3].map((i) => Math.exp(-i * i / (2 * 0.9 * 0.9))), t = g[0] + 2 * (g[1] + g[2] + g[3]); return g.map((v) => v / t); })();
function soften(a, w, h) {
  const [s0, s1, s2, s3] = SOFT, b = new Float32Array(w * h), row = new Float32Array(w + 6), at = (y) => Math.max(0, Math.min(h - 1, y)) * w;
  for (let y = 0; y < h; y++) {
    row.set(a.subarray(y * w, y * w + w), 3); row.fill(row[3], 0, 3); row.fill(row[w + 2], w + 3);
    for (let x = 0, q = y * w; x < w; x++, q++) b[q] = s0 * row[x + 3] + s1 * (row[x + 2] + row[x + 4]) + s2 * (row[x + 1] + row[x + 5]) + s3 * (row[x] + row[x + 6]);
  }
  for (let y = 0; y < h; y++) {
    const o = y * w, u1 = at(y - 1), d1 = at(y + 1), u2 = at(y - 2), d2 = at(y + 2), u3 = at(y - 3), d3 = at(y + 3);
    for (let x = 0; x < w; x++) a[o + x] = s0 * b[o + x] + s1 * (b[u1 + x] + b[d1 + x]) + s2 * (b[u2 + x] + b[d2 + x]) + s3 * (b[u3 + x] + b[d3 + x]);
  }
}
// the light's colour: the moon's teal; the sun's as it is at the chosen time (redder when low), its sunset red in the
// sunset view, its amber in the whole-day view (which is about no one moment)
const lightRGB = () => (!isSun() ? BODY.moon.rgb : S.mode === 'now' ? BODY.sun.rgb : S.mode === 'sunset' ? sunRGB(1) : SUN_HI);
// Sunset view: per spot, the minutes it has the sun in the evening while the sun is low (under 6°, after its highest
// point): where to watch it go down. Worked out once per result.
const SUNSET_ALT = 6;
function sunsetMins() {
  const v = S.vis, tr = S.track; if (v._sunset) return v._sunset;
  let top = 0; for (let k = 0; k < tr.n; k++) if (tr.alt[k] > tr.alt[top]) top = k;
  const ks = []; for (let k = top; k < tr.n; k++) if (tr.alt[k] > 0 && tr.alt[k] <= SUNSET_ALT && v.active[k]) ks.push(k);
  const out = new Float32Array(S.cand.n), lastK = new Int32Array(S.cand.n).fill(-1), lit = new Int32Array(tr.n);
  for (let i = 0; i < S.cand.n; i++) { let m = 0; for (const k of ks) if (v.clr[i * tr.n + k] > 0) { m += tr.stepMin; lastK[i] = k; lit[k]++; } out[i] = m; }
  let busy = ks.length ? ks[0] : -1; for (const k of ks) if (lit[k] > lit[busy]) busy = k; // the low-sun moment when the most spots have it
  out.lastK = lastK; out.busy = busy;
  return (v._sunset = out);
}
const modeVal = () => (S.mode === 'sunset' ? sunsetMins() : S.mode === 'total' ? S.vis.mins : S.vis.longest); // the whole-day (or sunset) value per spot
function lightOf(i) { // 0 (dark) … 1 (brightest)
  const v = S.vis; let f;
  if (S.mode === 'now') f = v.clr[i * S.track.n + S.tIdx] > 0 ? 1 : 0; // seen or not: one even light, no patchwork of clearances
  else { const val = modeVal()[i]; if (val <= 0) return 0; const r = Math.min(1, val / (S.maxVal || 1)); f = S.mode === 'sunset' ? 0.5 + 0.5 * r : 0.15 + 0.85 * r * r; } // few spots see the sun set: let them stand out // squared: most spots see it for a good while, so stretch the top
  return S.edge[i] ? f * 0.5 : f;
}
const litIds = () => { if (!S.cand._id) S.cand._id = ++resId; if (!S.vis._id) S.vis._id = ++resId; return S.cand._id + '|' + S.vis._id; };
const lightOn = () => !!(S.cand && S.vis && S.track && sceneOK()) && !S.cafe && !DEV.points && !(S.mode === 'now' && S.track.alt[S.tIdx] <= Bd().disc); // (down: nothing lit)
const lightKey = () => [litIds(), S.mode, S.tIdx, S.body, S.maxVal, S.paintVer].join('|');
const litView = (F) => [F.W, F.H, F.cx, F.cy, F.scale, S.spacing, F.size].join('|'), wallKey = (F) => S.paintVer + '|' + litView(F);
function drawLight(c, V) {
  if (!lightOn()) return;
  const fits = light && light.size === sizeKey() && (gestureOn || light.scale === V.scale && holds(light, V, 0)); // (a step of the timeline: the same picture in another light)
  if (!fits || light.key !== lightKey() || !gestureOn && due(light, light.key, V, 0)) {
    const F = fits ? light : frame(V, 0); LIT = Core.run(litSteps(F, S.cand));
    if (WALLS.key !== wallKey(F)) { AHEAD.gen++; Core.run(wallSteps(F)); }
    paintLight(F, gestureOn ? null : V); // (at rest what the screen shows of it, so that a step of the timeline is quick; the rest follows: ahead)
  }
  const dim = S.mode === 'now' && overcast(cloudAt(S.track.t[S.tIdx])) ? 0.35 : 1; // overcast: the spots keep their line of sight, but the light is dimmed
  c.save(); c.globalCompositeOperation = 'screen'; c.globalAlpha = dim; lay(c, light, V); c.restore();
}
// The field on a grid of CS px cells. Streets and paths: each cell takes the value of its nearest spot (constant
// until halfway to the next one), within a band about a pavement wide that runs evenly along the way, so a stretch
// of spots with the same result is one uniform band. Parks: a weighted blend of the grid points around, the nearest
// counting most, so a lit part of a park stays lit until a dark point says otherwise. Where both reach, the street
// or path decides.
const CS = 2;
// the cells spot i of C reaches in picture F: cell(q, k) for a street's spot, k its distance, and for a park's, k its nearness (1 … 0)
function reachOf(F, C, i, cell, box) { // (box: only in these cells [x0, y0, x1, y1])
  const sc = F.scale, sp = S.spacing, RD = Math.PI / 180, GW = Math.ceil(F.W / CS) + 1, GH = Math.ceil(F.H / CS) + 1;
  const way = C.dir[i] >= 0, aL = way ? sp * 0.55 : (C.off[i] || sp * 1.5) * 1.3, aC = way ? (C.side[i] >= 0 ? 7 : 8) : aL; // reach along and across, m
  const px = (C.x[i] - F.cx) * sc + F.W / 2, py = F.H / 2 - (C.y[i] - F.cy) * sc, R = Math.max(aL, aC) * sc + CS;
  if (px < -R || py < -R || px > F.W + R || py > F.H + R) return false;
  const ux = way ? Math.sin(C.dir[i] * RD) : 1, uy = way ? Math.cos(C.dir[i] * RD) : 0;
  const iL = 1 / Math.max(aL, 1.5 * CS / sc), iC = 1 / Math.max(aC, 1.5 * CS / sc); // never thinner than a cell or two
  const [bx0, by0, bx1, by1] = box || [0, 0, GW - 1, GH - 1], g0 = Math.max(bx0, Math.floor((px - R) / CS)), g1 = Math.min(bx1, Math.ceil((px + R) / CS)), h0 = Math.max(by0, Math.floor((py - R) / CS)), h1 = Math.min(by1, Math.ceil((py + R) / CS));
  for (let gy = h0; gy <= h1; gy++) {
    const dy = -(gy * CS - py) / sc; // metres north of the spot
    for (let gx = g0; gx <= g1; gx++) {
      const dx = (gx * CS - px) / sc, u = (dx * ux + dy * uy) * iL, v = (dx * uy - dy * ux) * iC, q = gy * GW + gx;
      if (way) { const u2 = u * u; cell(q, u2 * u2 * u2 * u2 + v * v); } // u^8: square ends, an even band
      else { const d2 = u * u + v * v; if (d2 < 1) cell(q, 1 - d2); }
    }
  }
  return true;
}
const parkWeight = (k) => k * k * k / (1 - k + 0.03);
// What the time does not change, for the spots of C in picture F, in steps. Spots that join a result are added to the one
// there is, unless own: work that may be left halfway starts one of its own.
function* litSteps(F, C, own) {
  litIds(); const view = litView(F), N = (Math.ceil(F.W / CS) + 1) * (Math.ceil(F.H / CS) + 1); let T = LIT.view === view && (LIT.id === C._id || !own && C.grew && LIT.id === C.grew) ? LIT : null;
  if (!T) T = { view, id: 0, n: 0, near: new Int32Array(N).fill(-1), wd: new Float32Array(N).fill(1), sw: new Float32Array(N), reach: new Float32Array(N), spots: [] };
  const { near, wd, sw, reach } = T;
  for (let i = T.n; i < C.n; i++) {
    if (!(i & 31)) yield;
    if (C.dir[i] >= 0) reachOf(F, C, i, (q, d) => { if (d < wd[q]) { wd[q] = d; near[q] = i; } });
    else if (reachOf(F, C, i, (q, k) => { sw[q] += parkWeight(k); if (k > reach[q]) reach[q] = k; })) T.spots.push(i);
  }
  T.id = C._id; T.n = C.n; return T;
}
function* wallSteps(F) { // the buildings of picture F, black
  const key = wallKey(F), d = mapDpr(), h = sizeCanvas(wallCv, Math.round(F.W * d), Math.round(F.H * d)), sx = (x) => (x - F.cx) * F.scale + F.W / 2, sy = (y) => F.H / 2 - (y - F.cy) * F.scale; let z = 0;
  WALLS.key = ''; h.setTransform(d, 0, 0, d, 0, 0); h.fillStyle = '#000';
  if (S.scene) for (const o of S.scene.occ) {
    if (!(++z & 63)) yield; if (sx(o.bb[2]) < 0 || sx(o.bb[0]) > F.W || sy(o.bb[1]) < 0 || sy(o.bb[3]) > F.H) continue;
    h.beginPath(); for (const r of o.rings) { for (let i = 0; i < r.length; i += 2) { if (i) h.lineTo(sx(r[i]), sy(r[i + 1])); else h.moveTo(sx(r[i]), sy(r[i + 1])); } h.closePath(); } h.fill('evenodd');
  }
  WALLS.key = key;
}
// picture F of the light at the chosen time, from LIT and the buildings; with V only the part of it on the screen in that view
function paintLight(F, V) {
  const C = S.cand, L = lightCv, d = mapDpr(), GW = Math.ceil(F.W / CS) + 1, GH = Math.ceil(F.H / CS) + 1, N = GW * GH, swv = new Float32Array(N), { near, sw, reach } = LIT, part = V && F.P ? { cx: V.cx, cy: V.cy } : null;
  let box = [0, 0, GW - 1, GH - 1]; // the cells to work out: for a part, a few more all round than it shows (soften)
  const sx0 = part ? (V.cx - F.cx) * F.scale + F.P : 0, sy0 = part ? (F.cy - V.cy) * F.scale + F.P : 0;
  if (part) box = [Math.max(0, Math.floor(sx0 / CS) - 5), Math.max(0, Math.floor(sy0 / CS) - 5), Math.min(GW - 1, Math.ceil((sx0 + AHEAD.W) / CS) + 5), Math.min(GH - 1, Math.ceil((sy0 + AHEAD.H) / CS) + 5)];
  const [bx, by] = box, w = box[2] - bx + 1, h = box[3] - by + 1;
  for (const i of LIT.spots) { const val = lightOf(i); if (val) reachOf(F, C, i, (q, k) => { swv[q] += parkWeight(k) * val; }, box); }
  // to pixels: one tint, as bright as the value (a park's blend eased in at its edge)
  if (fieldCv.width !== GW || fieldCv.height !== GH) { fieldCv.width = GW; fieldCv.height = GH; }
  const f = fieldCv.getContext('2d'), img = f.createImageData(w, h), pix = img.data, [tr0, tg0, tb0] = lightRGB();
  const vals = new Float32Array(C.n).fill(-1), lit = new Float32Array(w * h); // (each spot's value, worked out once)
  for (let y = 0, p = 0; y < h; y++) for (let x = 0, q = (by + y) * GW + bx; x < w; x++, q++, p++) {
    const i = near[q]; let a;
    if (i >= 0) { a = vals[i]; if (a < 0) a = vals[i] = lightOf(i); }
    else if (sw[q]) { const r = Math.min(1, reach[q] / 0.45); a = (swv[q] / sw[q]) * r * r * (3 - 2 * r); }
    else continue;
    lit[p] = a * 0.72; // a glow, not paint: the map shows through
  }
  soften(lit, w, h);
  for (let p = 0, o = 0; p < lit.length; p++, o += 4) { const a = lit[p]; pix[o] = tr0 * a; pix[o + 1] = tg0 * a; pix[o + 2] = tb0 * a; pix[o + 3] = 255; }
  f.putImageData(img, bx, by);
  const c = sizeCanvas(L, Math.round(F.W * d), Math.round(F.H * d)); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  if (part) { c.beginPath(); c.rect(Math.floor(sx0 * d) - 2, Math.floor(sy0 * d) - 2, mapCv.width + 4, mapCv.height + 4); c.clip(); }
  c.fillStyle = '#000'; c.fillRect(0, 0, L.width, L.height);
  c.drawImage(fieldCv, 0, 0, GW * CS * d, GH * CS * d);
  c.drawImage(wallCv, 0, 0); // buildings stay dark
  light = Object.assign({}, F, { cv: L, key: lightKey(), part });
}
// ---------- names on the map: places, then streets along their lines ----------
// On a layer of their own over the moon's light (so its glow does not wash them out). At rest they are written for the very
// view: first those on the screen, whole and clear of the buttons, then those beyond its edge, to be there when the map is
// moved. During a gesture the ones there are stay where they are, and new ones join them. Place names come first, then main
// streets, then side streets as you zoom in. A name that would overlap one already placed, or a button on the map, moves a little (a street's along the street); if there
// is no room there either, it is left out. A street is named once per stretch. Outside Berlin the streets' names come from the map tiles (farStreets), and may follow a bend.
const NAMES = { cv: document.createElement('canvas'), back: document.createElement('canvas'), key: '', size: '', gen: 0, pad: 0, st: null, districts: [] }; // (back: the canvas the next ones are written on)
const PLACE_AT = [0, 0.045, 0.08, 0.15], STREET_AT = [0, 0.05, 0.08, 0.13, 0.3]; // from how many px per metre a place rank or road class is named
const NUDGE = [[0, 0], [0, -14], [0, 14], [-26, 0], [26, 0], [0, -26], [0, 26], [-26, -16], [26, -16], [-26, 16], [26, 16]]; // where else a place's name may go, px
const namesOn = () => !!(OV && OV.places && MP.home) || !!WORLD.towns || farNameKeys().length > 0;
const namesKey = () => [sizeKey(), OV && OV.places && MP.home ? OV.roads.length : 0, S.packVer, $('mapHint').classList.contains('gone'), WORLD.ver || 0, farNameKeys().join(','), S.lat + ',' + S.lon].join('|');
function drawNames(c, V) {
  if (!namesOn()) return; const N = NAMES;
  if (N.size !== sizeKey() || !gestureOn && (N.key !== namesKey() || N.cx !== V.cx || N.cy !== V.cy || N.scale !== V.scale)) writeNames(V);
  lay(c, N, V);
}
function namesCanvas(cv, P) { const d = mapDpr(), b = sizeCanvas(cv, Math.round((AHEAD.W + 2 * P) * d), Math.round((AHEAD.H + 2 * P) * d)); b.setTransform(d, 0, 0, d, P * d, P * d); return b; }
// the names on the screen, at once
function writeNames(V) {
  const N = NAMES, F = frame(V, 0), key = namesKey(); N.gen++; N.pad = padOf(AHEAD.W, AHEAD.H, mapDpr());
  const st = { taken: [], known: new Set(), shown: new Map(), said: [], districts: [] }, n = Core.run(nameSteps(namesCanvas(N.cv, N.pad), F, N.pad, st, 'screen')); Object.assign(N, F, { key, st, n, districts: st.districts });
}
// those around it, up to the picture's edge
function* namesAround() { const N = NAMES; yield* nameSteps(N.cv.getContext('2d'), N, N.pad, N.st, 'around'); Object.assign(N, frame(N, N.pad)); }
// The names for the view F, further on: the ones there are copied as they stand (writing is slow), and only new ones written.
// After a zoom they are all written again.
function* namesOnward(F) {
  const N = NAMES, d = mapDpr(), V = Object.assign({}, F), key = namesKey(), cv = N.back, b = namesCanvas(cv, F.P), st = { taken: [], known: new Set(), shown: new Map(), said: [], districts: N.districts };
  if (N.scale === F.scale && N.size === F.size) {
    const X = Math.round((N.cx - F.cx) * F.scale * d), Y = Math.round((F.cy - N.cy) * F.scale * d), dx = X / d, dy = Y / d; V.cx = N.cx - dx / F.scale; V.cy = N.cy + dy / F.scale; // (by whole device pixels)
    b.save(); b.setTransform(1, 0, 0, 1, 0, 0); b.drawImage(N.cv, (cv.width - N.cv.width) / 2 + X, (cv.height - N.cv.height) / 2 + Y); b.restore();
    for (const e of N.st.said) {
      const o = Object.assign({}, e, { x: e.x + dx, y: e.y + dy, quads: e.quads.map((q) => q.map(([x, y]) => [x + dx, y + dy])) }); 
      if (o.quads.some((q) => q.some((v) => v[0] < -F.P || v[0] > AHEAD.W + F.P || v[1] < -F.P || v[1] > AHEAD.H + F.P))) { // over the edge: rubbed out there, beyond the screen, to be written whole when it is back
        b.save(); b.globalCompositeOperation = 'destination-out'; b.fillStyle = b.strokeStyle = '#000'; b.lineWidth = 4; b.lineJoin = 'round'; b.beginPath(); for (const q of o.quads) { q.forEach((v, k) => (k ? b.lineTo(...v) : b.moveTo(...v))); b.closePath(); } b.fill(); b.stroke(); b.restore(); continue;
      }
      st.said.push(o); st.taken.push(...o.quads); if (o.id) st.known.add(o.id); if (o.street) st.shown.set(o.street, (st.shown.get(o.street) || []).concat([[o.x, o.y]]));
    }
  }
  yield; yield* nameSteps(b, V, F.P, st, 'onward');
  N.back = N.cv; Object.assign(N, F, { cx: V.cx, cy: V.cy, cv, pad: F.P, key: key + '|onward', st }); // (at rest they are written for the view again, clear of the buttons)
}
// what lies on the map, which no name goes under (x0, y0, x1, y1): the buttons for location and red mode (left), the compass and
// the bigger map under it (right), the search field (top), the search button or message (bottom), the legend with the credit
// below it, the hint (under the search field)
function mapControls(W, H) {
  const out = [[0, 0, 58, 110], [W - 62, 0, W, 60], [W - 58, 60, W, 110], [54, 0, W - 60, 56], [W / 2 - 125, H - 92, W / 2 + 125, H - 38], [0, H - 46, W, H]];
  if (!$('mapHint').classList.contains('gone')) out.push([W / 2 - 135, 54, W / 2 + 135, 100]); // "Tap the map to pick a place"
  return out;
}
// Writes the names of the view V, in steps: on the screen, around it (P px more on every side), or in all of that (onward),
// next to the ones st knows of; it returns how many. st: { taken: the room they take, known: which, shown: a street's name ->
// where it is written, said: all of them, districts: the boxes of their names }.
function* nameSteps(c, V, P, st, part) {
  const W = AHEAD.W, H = AHEAD.H, out = part === 'around', [X0, Y0, X1, Y1] = part === 'screen' ? [0, 0, W, H] : [-P, -P, W + P, H + P], { taken, known, shown, said, districts } = st; let z = 0;
  const s = V.scale, sx = (x) => (x - V.cx) * s + W / 2, sy = (y) => H / 2 - (y - V.cy) * s;
  const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  // overlap of two convex quadrilaterals (separating axes)
  const apart = (a, b) => { for (const q of [a, b]) for (let i = 0; i < 4; i++) { const p = q[i], r = q[(i + 1) % 4], nx = r[1] - p[1], ny = p[0] - r[0]; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const v of a) { const d = v[0] * nx + v[1] * ny; a0 = Math.min(a0, d); a1 = Math.max(a1, d); } for (const v of b) { const d = v[0] * nx + v[1] * ny; b0 = Math.min(b0, d); b1 = Math.max(b1, d); } if (a1 < b0 || b1 < a0) return true; } return false; };
  const on = (x, y) => x >= X0 && x <= X1 && y >= Y0 && y <= Y1 && !(out && x > 0 && x < W && y > 0 && y < H);
  if (part === 'screen') taken.push(...mapControls(W, H).map((b) => rect(...b))); else if (out) taken.push(rect(0, 0, W, H));
  const inside = (q) => q.every((v) => v[0] >= X0 + 2 && v[0] <= X1 - 2 && v[1] >= Y0 + 2 && v[1] <= Y1 - 2), free = (q) => inside(q) && taken.every((t) => apart(q, t));
  // a name { x, y, quads: the room it takes, letters: [text, dx, dy, angle], and how they are written }; all edges first, or one letter's covers the next
  const write = (e) => { c.font = e.font; c.fillStyle = e.fill; c.textAlign = e.align; c.textBaseline = e.line; said.push(e); taken.push(...e.quads); if (e.id) known.add(e.id);
    if (e.dot) { c.beginPath(); c.arc(e.x, e.y, 2, 0, 7); c.fillStyle = '#c9cfe8'; c.fill(); c.fillStyle = e.fill; }
    for (const paint of ['strokeText', 'fillText']) for (const [t, dx, dy, a] of e.letters) { c.save(); c.translate(e.x + dx, e.y + dy); if (a) c.rotate(a); c[paint](t, 0, 0); c.restore(); } };
  const say = (x, y, quads, letters, more) => write(Object.assign({ x, y, quads, letters, font: c.font, fill: c.fillStyle, align: c.textAlign, line: c.textBaseline }, more));
  c.lineJoin = 'round'; c.strokeStyle = 'rgba(8,12,28,.92)'; c.lineWidth = 3; c.textBaseline = 'middle';
  // places: towns and neighbourhoods, level with the screen
  let nP = 0, nS = 0; const ovOn = !!(OV && OV.places && MP.home);
  // the districts' while zoomed out, the largest first; a name that would overlap another or a button moves a little, or is left out
  if (OV && OV.districts && MP.home && s > 0.002 && s < PLACE_AT[1]) {
    const fs = s < 0.012 ? 11 : 12; c.font = '600 ' + fs + 'px system-ui'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    for (const d of OV.districts) {
      const x0 = sx(d.x), y0 = sy(d.y); if (known.has('d' + d.name) || !on(x0, y0)) continue; yield;
      const parts = s < 0.022 ? d.name.split('-') : [d.name], w = Math.max(...parts.map((t) => c.measureText(t).width)), h = parts.length * (fs + 2), x = Math.max(X0 + w / 2 + 7, Math.min(X1 - w / 2 - 7, x0)); // (whole, also at the map's edge)
      const q = [0, -16, 16, -32, 32].map((dy) => rect(x - w / 2 - 3, y0 + dy - h / 2 - 2, x + w / 2 + 3, y0 + dy + h / 2 + 2)).find(free); if (!q) continue;
      const y = (q[0][1] + q[2][1]) / 2; c.fillStyle = d.local ? '#c8cde3' : '#8a92b4'; if (!out) districts.push({ name: d.name, b: [...q[0], ...q[2]] });
      say(x, y, [q], parts.map((t, k) => [t, 0, (k - (parts.length - 1) / 2) * (fs + 2) + fs * 0.35, 0]), { id: 'd' + d.name });
    }
  }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  // the world's towns (tiles/world.json), the biggest first and more as you zoom in, each with a dot; near Berlin, once
  // zoomed in, Berlin's own base map names its places instead
  const T = WORLD.towns;
  if (T && !(ovOn && s >= PLACE_AT[1])) {
    const minPop = s < 3e-5 ? 4e6 : s < 1e-4 ? 1e6 : s < 4e-4 ? 2.5e5 : s < 2e-3 ? 6e4 : 0; let num = 0;
    c.textAlign = 'left';
    for (let i = 0; i < T.n && T.pop[i] >= minPop && num < 80; i++) {
      const [px, py] = MP.toXY(T.lat[i], T.lon[i]), x = sx(px), y = sy(py); if (!(++z & 63)) yield; if (known.has('t' + i) || !on(x, y)) continue;
      if (ovOn && s > 0.002 && px > OV.bb[0] && px < OV.bb[2] && py > OV.bb[1] && py < OV.bb[3]) continue; // Berlin's base map names its own (districts, places)
      const big = T.pop[i] >= 1e6, nm = townName(i); c.font = (big ? '600 12px' : '500 11px') + ' system-ui';
      const w = c.measureText(nm).width, q = rect(x - 3, y - 8, x + 7 + w, y + 8); if (!free(q)) continue;
      num++; nP++; c.fillStyle = big ? '#e3e7f7' : '#c9cfe8'; say(x, y, [q], [[nm, 6, 0, 0]], { id: 't' + i, dot: true });
    }
    c.textAlign = 'center';
  }
  if (ovOn && s >= PLACE_AT[1] && s < 2) for (const rank of [1, 2, 3]) {
    if (s < PLACE_AT[rank]) break;
    c.font = (rank === 3 ? '500 11px' : rank === 2 ? '600 12px' : '650 13px') + ' system-ui'; c.fillStyle = rank === 1 ? '#e3e7f7' : '#c9cfe8';
    for (const p of OV.places) {
      if (p.rank !== rank) continue; const x = sx(p.x), y = sy(p.y), id = 'p' + p.name + p.x; if (known.has(id) || !on(x, y)) continue; if (!(++z & 3)) yield;
      const w = c.measureText(p.name).width / 2 + 4, h = rank === 3 ? 8 : 9;
      for (const [dx, dy] of NUDGE) { // the name's middle stands near the middle of the place
        const X = x + dx, Y = y + dy, q = rect(X - w, Y - h, X + w, Y + h); if (!free(q)) continue;
        say(X, Y, [q], [[p.name, 0, 0, 0]], { id }); nP++; break;
      }
    }
  }
  // so close in that no place has its middle in view: the nearest one's name, at the edge of the map on its side
  if (ovOn && !nP && part === 'screen' && s >= PLACE_AT[3] && s < 2) {
    let best = null, bd = 1; for (const p of OV.places) { if (p.rank === 3) continue; const d = Math.hypot(p.x - V.cx, p.y - V.cy) / (p.rank === 1 ? 1200 : 500); if (d < bd) { bd = d; best = p; } } // within about its own size, m
    if (best) {
      c.font = (best.rank === 2 ? '600 12px' : '650 13px') + ' system-ui'; c.fillStyle = best.rank === 1 ? '#e3e7f7' : '#c9cfe8';
      const w = c.measureText(best.name).width / 2 + 4, x = Math.max(w + 4, Math.min(W - w - 4, sx(best.x))), y = Math.max(126, Math.min(H - 104, sy(best.y))), q = rect(x - w, y - 9, x + w, y + 9);
      if (free(q)) { say(x, y, [q], [[best.name, 0, 0, 0]], { id: 'p' + best.name + best.x }); nP++; }
    }
  }
  { const [px, py] = MP.toXY(S.lat, S.lon), x = sx(px), y = sy(py); taken.push(rect(x - 9, y - 28, x + 9, y - 10), rect(x - 3, y - 10, x + 3, y)); } // not under the pin, its head and its tip (a town's name may be: the pin often stands on its middle)
  // streets: the name along the street, on a straight stretch, upright, once per stretch of about 220 px
  c.textAlign = 'center'; const roads = (ovOn ? OV.roads : []).concat(farStreets(farNameKeys()));
  for (const cls of [1, 2, 3, 4]) {
    if (s < STREET_AT[cls]) break;
    c.font = (cls >= 3 ? '500 10.5px' : '600 11px') + ' system-ui'; c.fillStyle = cls >= 3 ? 'rgba(206,212,236,.9)' : 'rgba(228,232,248,.95)';
    const list = roads.filter((r) => r.cls === cls && r.name && sx(r.bb[2]) >= X0 && sx(r.bb[0]) <= X1 && sy(r.bb[1]) >= Y0 && sy(r.bb[3]) <= Y1)
      .sort((a, b) => (b.bb[2] - b.bb[0]) + (b.bb[3] - b.bb[1]) - (a.bb[2] - a.bb[0]) - (a.bb[3] - a.bb[1]));
    for (const r of list) {
      if (!(++z & 3)) yield;
      const n = r.pts.length / 2, X = new Float32Array(n), Y = new Float32Array(n), cum = new Float32Array(n);
      for (let i = 0; i < n; i++) { X[i] = sx(r.pts[2 * i]); Y[i] = sy(r.pts[2 * i + 1]); if (i) cum[i] = cum[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]); }
      const w = c.measureText(r.name).width, L = cum[n - 1]; if (L < w + 10) continue;
      const at = (d) => { let i = 1; while (i < n - 1 && cum[i] < d) i++; const f = (d - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); return [X[i - 1] + (X[i] - X[i - 1]) * f, Y[i - 1] + (Y[i] - Y[i - 1]) * f]; };
      // where along the street the name may go: every 30 px or so of the part in view, from the middle of it outwards
      const m0 = w / 2 + 5, len = L - w - 10, steps = Math.min(80, Math.ceil(len / 30)) || 1, ms = [];
      for (let k = 0; k <= steps; k++) { const m = m0 + len * k / steps, [x, y] = at(m); if (on(x, y)) ms.push(m); }
      if (!ms.length) continue;
      const mid = (ms[0] + ms[ms.length - 1]) / 2; ms.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
      const near = shown.get(r.name), close = (x, y) => near && near.some(([px, py]) => Math.hypot(px - x, py - y) < 220);
      const wrote = (x, y) => { shown.set(r.name, (near || []).concat([[x, y]])); nS++; };
      let done = false;
      for (const m of ms.slice(0, 12)) {
        const d0 = m - w / 2 - 5, d1 = m + w / 2 + 5;
        const [ax, ay] = at(d0), [bx, by] = at(d1), cl = Math.hypot(bx - ax, by - ay) || 1;
        let bent = false; for (let i = 0; i < n && !bent; i++) if (cum[i] > d0 && cum[i] < d1) bent = Math.abs((bx - ax) * (ay - Y[i]) - (ax - X[i]) * (by - ay)) / cl > 3.5; // curves: try elsewhere
        if (bent) continue;
        const cx = (ax + bx) / 2, cy = (ay + by) / 2;
        if (close(cx, cy)) { done = true; break; }
        let ang = Math.atan2(by - ay, bx - ax); if (ang > Math.PI / 2) ang -= Math.PI; else if (ang < -Math.PI / 2) ang += Math.PI;
        const ux = Math.cos(ang), uy = Math.sin(ang), hw = w / 2 + 3, hh = 7, q = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([p, o]) => [cx + p * ux - o * uy, cy + p * uy + o * ux]);
        if (!free(q)) continue;
        say(cx, cy, [q], [[r.name, -0.5 * uy, 0.5 * ux, ang]], { street: r.name }); wrote(cx, cy);
        done = true; break;
      }
      // no straight stretch: outside Berlin, where whole towns have none, letter by letter along the bend
      if (!done && r.curved && LOOSE.test(r.name)) for (const m of ms.slice(0, 12)) {
        const [mx, my] = at(m); if (close(mx, my)) break;
        const g = alongLine(c, r.name, w, m, at); if (!g || !g.boxes.every(free)) continue;
        say(mx, my, g.boxes, g.letters.map(([ch, x, y, a]) => [ch, x - mx - 0.5 * Math.sin(a), y - my + 0.5 * Math.cos(a), a]), { street: r.name }); wrote(mx, my);
        break;
      }
    }
  }
  c.textAlign = 'left'; c.textBaseline = 'alphabetic'; return { places: nP, streets: nS };
}
// Writing whose letters can stand apart (Latin, Greek, Cyrillic, Armenian, Chinese, Japanese, Korean); others, such as
// Arabic or Devanagari, join theirs, so a name in them stays in one piece.
const LOOSE = /^[\u0020-\u02ff\u0370-\u0482\u048a-\u058f\u1e00-\u1fff\u2010-\u2027\u3000-\u30ff\u3400-\u9fff\uac00-\ud7af]+$/;
// A name of width w along a line, its middle at m (at(d) is the point d px along): each letter with its place and angle,
// and boxes around the name in short lengths. Null where the line turns too sharply for it to be read.
function alongLine(c, name, w, m, at) {
  const dir = (d) => { const [x0, y0] = at(d - 7), [x1, y1] = at(d + 7); return Math.atan2(y1 - y0, x1 - x0); }; // over 14 px, so a kink is rounded off
  const turn = (a, b) => { const d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; };
  const [sx, sy] = at(m - w / 2), [ex, ey] = at(m + w / 2), back = ex < sx || (ex === sx && ey < sy), a0 = Math.atan2(ey - sy, ex - sx); // read from left to right
  const letters = [], boxes = []; let prev = null, box = null;
  for (let i = 0; i < name.length; i++) {
    const l = c.measureText(name.slice(0, i)).width, gw = c.measureText(name.slice(0, i + 1)).width - l, o = l + gw / 2 - w / 2, d = back ? m - o : m + o; // (measured in the word, so the spacing is the font's)
    const a = dir(d); if (turn(a, a0) > 1.1 || (prev !== null && turn(a, prev) > 0.4)) return null; prev = a;
    const [x, y] = at(d), ang = back ? a + Math.PI : a; letters.push([name[i], x, y, ang]);
    if (!box) box = [x, y, gw];
    if (Math.hypot(x - box[0], y - box[1]) > 16 || i === name.length - 1) { // one length of the name: a box along it
      const bx = (x + box[0]) / 2, by = (y + box[1]) / 2, t = Math.atan2(y - box[1], x - box[0]) || 0, ux = Math.cos(t), uy = Math.sin(t), hw = Math.hypot(x - box[0], y - box[1]) / 2 + Math.max(gw, box[2]) / 2 + 2;
      boxes.push([[-hw, -7], [hw, -7], [hw, 7], [-hw, 7]].map(([p, q]) => [bx + p * ux - q * uy, by + p * uy + q * ux])); box = [x, y, gw];
    }
  }
  return { letters, boxes };
}
const MAP_UI = 'rgba(13,20,40,.94)'; // what lies on the map: as the buttons there (.fab in style.css)
// a short message at the bottom of the map, where the search button is when there is one
function mapPill(c, W, H, t, top) {
  c.font = '600 13px system-ui'; const w = c.measureText(t).width + 28, x0 = (W - w) / 2, y0 = top ? 68 : H - 78;
  c.fillStyle = MAP_UI; c.beginPath(); c.roundRect(x0, y0, w, 30, 15); c.fill();
  c.fillStyle = '#c8cde3'; c.textAlign = 'center'; c.fillText(t, W / 2, y0 + 19.5); c.textAlign = 'left';
}
const MAP_BELOW = 216;
// The screen's height for sizing the map: the small viewport height (100svh, the screen with a browser's toolbars shown).
// innerHeight grows and shrinks as Safari or Chrome hide their toolbars on scrolling, and the map would jump with it,
// pushing the page about under the finger. Browsers without svh fall back to innerHeight.
const VH = document.createElement('div'); VH.setAttribute('aria-hidden', 'true');
VH.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
document.body.appendChild(VH);
const screenH = () => VH.offsetHeight || window.innerHeight;
// The line of sight toward the moon (or sun) at the chosen time from a point on the map: a bright stretch with the body,
// then thinner to the edge of the map, to follow along the streets; dashed red where it is hidden (by buildings, or
// from the pin by the hills). In two parts: the line goes under the names on the map, the body and its direction over them.
function sightLine(c, { x, y, ok }, W, H, head) {
  const tr = S.track, az = tr.az[S.tIdx] * Math.PI / 180;
  const L = 90, dx = Math.sin(az), dy = -Math.cos(az), far = Math.hypot(W, H);
  if (!head) { c.strokeStyle = ok ? Bd().seen : '#f0647e'; c.setLineDash(ok ? [] : [5, 4]);
  c.globalAlpha = 0.7; c.lineWidth = 2; c.beginPath(); c.moveTo(x + dx * L, y + dy * L); c.lineTo(x + dx * far, y + dy * far); c.stroke(); c.globalAlpha = 1;
  c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx * L, y + dy * L); c.stroke(); c.setLineDash([]); return; }
  c.fillStyle = Bd().col; c.beginPath(); c.arc(x + dx * L, y + dy * L, 6, 0, 7); c.fill();
  const tx = x + dx * (L + 20), ty = y + dy * (L + 20); c.font = '600 12px system-ui'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = 'rgba(6,10,24,.85)'; c.strokeText(compass(tr.az[S.tIdx]), tx, ty + 4); c.fillStyle = Bd().col; c.fillText(compass(tr.az[S.tIdx]), tx, ty + 4); c.textAlign = 'left';
}
function drawMap() {
  if (!onTab('map')) return; // drawn when the map tab opens
  // as tall as leaves the chart of the night in view below it, above the tab bar (the moon card's first line and the
  // chart take MAP_BELOW px); at least 200 px, which a small phone (320 × 568) needs to show both
  const side = Math.min(mapCv.parentElement.clientWidth, 640), top = mapCv.getBoundingClientRect().top + window.scrollY, room = screenH() - top - ($('moonSum').offsetHeight ? MAP_BELOW : MAP_BELOW - 34) - ($('tabs').offsetHeight || 60);
  const { c, W, H } = fitCanvas(mapCv, Math.max(200, MAXMAP.on ? mapCv.parentElement.clientHeight : Math.round(Math.min(side * 1.05, room))));
  c.fillStyle = '#0b1126'; c.fillRect(0, 0, W, H); AHEAD.W = W; AHEAD.H = H;
  const sc = sceneOK() ? S.scene : null, V = S.view; // (the scene only in the projection it was built in)
  if (!V.scale) { const [x, y] = MP.toXY(S.lat, S.lon); V.cx = x; V.cy = y; V.scale = fitScale() * 0.7; }
  const sx = (x) => (x - V.cx) * V.scale + W / 2, sy = (y) => H / 2 - (y - V.cy) * V.scale;
  if (!gestureOn) farLook(); // (06-streets.js)
  drawBase(c, V);
  // the line of sight from the chosen spot, or from the pin over its hills
  let sight = null; if (S.track && S.tIdx >= 0 && S.tIdx < S.track.n) {
    const tr = S.track, k = S.tIdx;
    if (S.sel < 0) { if (tr.alt[k] > Bd().disc) { const [x, y] = MP.toXY(S.lat, S.lon); sight = { x: sx(x), y: sy(y), ok: tr.alt[k] - Bd().disc > (tr.hz ? tr.hz[k] : 0) }; } }
    else if (S.cand && S.vis && sc && tr.alt[k] > 0) sight = { x: sx(S.cand.x[S.sel]), y: sy(S.cand.y[S.sel]), ok: S.vis.clr[S.sel * tr.n + k] > 0 };
  }
  if (S.cand && S.vis && S.track && sc) {
    if (S.mode !== 'now') { let m = 0; const a = modeVal(); for (let i = 0; i < S.cand.n && !(m && i >= coreN()); i++) if (a[i] > m) m = a[i]; S.maxVal = m; } // (measured by the circle's own, so its light stays as it is while the area grows)
    const rad = 5; if (S.cafe) { /* over the names, below */ } else if (DEV.points) drawPoints(c, W, H, V); else drawLight(c, V);
    if (sight) sightLine(c, sight, W, H); drawNames(c, V); if (S.cafe) drawCafes(c, W, H, V); // (15-cafes.js)
    if (S.mode === 'now' && S.track.alt[S.tIdx] <= Bd().disc && $('go').classList.contains('gone')) { // nothing lit: say why, on the map (where the search button is not)
      mapPill(c, W, H, (isSun() ? TX('The sun is down at ', 'Die Sonne ist um ') : TX('The moon is down at ', 'Der Mond ist um ')) + Core.fmtHM(S.track.t[S.tIdx]) + TX('', ' unter'));
    }
    if (S.sel >= 0) {
      const x = sx(S.cand.x[S.sel]), y = sy(S.cand.y[S.sel]);
      c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, rad + 3, 0, 7); c.stroke();
    }
  } else { if (sight) sightLine(c, sight, W, H); drawNames(c, V); }
  if (sight) sightLine(c, sight, W, H, true);
  if (!S.cand && !S.busy && !dataHere()) mapPill(c, W, H, TX('Sky only: the street map is off (Settings)', 'Nur Himmel: Straßenkarte aus (Einstellungen)')); // where the search button would be
  // the pin (search centre) and its circle
  { const [px, py] = MP.toXY(S.lat, S.lon), X = sx(px), Y = sy(py);
    if (dataHere()) { c.strokeStyle = S.pending ? 'rgba(240,213,140,.85)' : 'rgba(240,213,140,.35)'; c.lineWidth = S.pending ? 1.5 : 1; c.setLineDash([5, 5]); c.beginPath(); c.arc(X, Y, S.radius * V.scale, 0, 7); c.stroke(); c.setLineDash([]); } // the search circle, where there is something to search
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(X, Y, 5, 2, 0, 0, 7); c.fill();
    c.fillStyle = '#f0d58c'; c.strokeStyle = '#1a1630'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X, Y); c.bezierCurveTo(X - 3, Y - 8, X - 9, Y - 12, X - 9, Y - 19); c.arc(X, Y - 19, 9, Math.PI, 0); c.bezierCurveTo(X + 9, Y - 12, X + 3, Y - 8, X, Y); c.fill(); c.stroke();
    c.fillStyle = '#1a1630'; c.beginPath(); c.arc(X, Y - 19, 3.2, 0, 7); c.fill(); }
  if (farFailed() && $('mapHint').classList.contains('gone')) mapPill(c, W, H, TX('Some streets did not load', 'Straßen teils nicht geladen'), true); // under the search box: the search button is at the bottom
  // compass with the moon's (or sun's) direction
  const tr = S.track; c.save(); c.translate(W - 32, 32); c.fillStyle = MAP_UI; c.beginPath(); c.arc(0, 0, 22, 0, 7); c.fill();
  c.fillStyle = '#97a0c0'; c.font = '11px system-ui'; c.textAlign = 'center'; c.fillText('N', 0, -10);
  if (tr && tr.alt[S.tIdx] > 0) { const a = tr.az[S.tIdx] * Math.PI / 180; c.fillStyle = Bd().col; c.beginPath(); c.arc(Math.sin(a) * 12, -Math.cos(a) * 12 + 3, 4.5, 0, 7); c.fill(); }
  c.restore();
  // legend
  let h; const lc = 'rgb(' + lightRGB().join(',') + ')', glow = (o) => '<i class="sw" style="background:' + lc + ';opacity:' + o + ';box-shadow:0 0 6px ' + lc + '"></i>', dark = '<i class="sw" style="background:#26304f"></i>';
  if (DEV.points && !S.cafe) h = '<span>' + glow(1) + (isSun() ? TX('Spots in the sun (raw, no smoothing)', 'Plätze in der Sonne (roh, ohne Glättung)') : TX('Spots that see the moon (raw, no smoothing)', 'Plätze mit Blick auf den Mond (roh, ohne Glättung)')) + '</span>';
  else if (S.mode === 'now') h = '<span>' + glow(1) + (isSun() ? TX('in the sun', 'in der Sonne') : TX('moon visible', 'Mond sichtbar')) + '</span><span>' + dark + (isSun() ? TX('in shade', 'im Schatten') : TX('blocked', 'verdeckt')) + '</span>';
  else h = '<span>' + glow(1) + (S.mode === 'sunset' ? TX('longest at sunset', 'am längsten bei Untergang') : isSun() ? TX('most sun', 'meiste Sonne') : TX('longest', 'am längsten')) + '</span><span>' + glow(0.4) + (isSun() ? TX('less', 'weniger') : TX('shorter', 'kürzer')) + '</span><span>' + dark + TX('none', 'keine') + '</span>';
  // the clouds at this time, short, so the legend stays on one line: overcast dims the light (night blue, never yellow)
  if (S.mode === 'now' && tr) { const cl = cloudAt(tr.t[S.tIdx]); if (overcast(cl)) h += '<span class="ovc" id="lgCloud">' + ico('cloud') + Math.round(cl.c) + TX('% overcast', '% bedeckt') + '</span>'; else if (cl && cl.c >= 25) h += '<span id="lgCloud">' + ico('cloud') + Math.round(cl.c) + TX('% cloud', '% Wolken') + '</span>'; }
  const lg = $('legend'), key = h + W + lg.className; // (only when it changes: it lies on the map, above the credit in the corner)
  if (lg._key !== key) { lg._key = key; lg.innerHTML = h; }
  lookAhead(V);
}
(function () { // pan / zoom / tap
  // multi: a second finger came down during this touch, so lifting the fingers is no tap (a two-finger tap must not move the pin)
  const ptrs = new Map(); let moved = false, start = null, multi = false;
  const pos = (e) => { const r = mapCv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  // zoom by k so that the place under screen point a ends up under screen point b (the fingers' middle, or the mouse)
  const zoomAt = (a, b, k) => {
    const V = S.view, W = mapCv.clientWidth, H = parseFloat(mapCv.style.height) || mapCv.clientHeight, s = Math.max(1e-5, Math.min(8, V.scale * k)); // out to the whole earth
    const wx = V.cx + (a.x - W / 2) / V.scale, wy = V.cy - (a.y - H / 2) / V.scale;
    V.scale = s; V.cx = wx - (b.x - W / 2) / s; V.cy = wy + (b.y - H / 2) / s; gesture(); scheduleMap();
  };
  mapCv.addEventListener('pointerdown', (e) => { flyId++; /* a finger on the map ends a glide */ capture(mapCv, e.pointerId); ptrs.set(e.pointerId, pos(e)); start = pos(e); moved = false; if (ptrs.size > 1) multi = true; });
  mapCv.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId)) return; const p = pos(e), old = ptrs.get(e.pointerId); ptrs.set(e.pointerId, p);
    if (Math.hypot(p.x - start.x, p.y - start.y) > 6) moved = true;
    if (ptrs.size === 1 && moved) { S.view.cx -= (p.x - old.x) / S.view.scale; S.view.cy += (p.y - old.y) / S.view.scale; gesture(); scheduleMap(); }
    else if (ptrs.size === 2) { // pinch: zoom about the fingers, and follow them as they move together
      const o = [...ptrs.entries()].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(old.x - o.x, old.y - o.y), d1 = Math.hypot(p.x - o.x, p.y - o.y);
      zoomAt({ x: (old.x + o.x) / 2, y: (old.y + o.y) / 2 }, { x: (p.x + o.x) / 2, y: (p.y + o.y) / 2 }, d0 > 0 ? d1 / d0 : 1); moved = true;
    }
  });
  const up = (e) => { if (ptrs.size === 1 && !moved && !multi) tap(pos(e)); ptrs.delete(e.pointerId); if (!ptrs.size) multi = false; };
  mapCv.addEventListener('pointerup', up); mapCv.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); if (!ptrs.size) multi = false; });
  mapCv.addEventListener('wheel', (e) => { e.preventDefault(); flyId++; const p = pos(e); zoomAt(p, p, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  // tap a dot to inspect it; tap anywhere else to move the pin there
  function tap(p) {
    const V = S.view, W = mapCv.clientWidth, H = parseFloat(mapCv.style.height) || mapCv.clientHeight;
    if (S.cand && S.vis) {
      let best = -1, bd = 22 * 22;
      for (let i = 0; i < S.cand.n; i++) { const x = (S.cand.x[i] - V.cx) * V.scale + W / 2, y = H / 2 - (S.cand.y[i] - V.cy) * V.scale, d = (x - p.x) ** 2 + (y - p.y) ** 2; if (d < bd) { bd = d; best = i; } }
      if (best >= 0) { select(best); return; }
    }
    const ll = MP.toLL(V.cx + (p.x - W / 2) / V.scale, V.cy - (p.y - H / 2) / V.scale);
    $('preset').value = ''; $('mapHint').classList.add('gone'); setCenter(ll[0], ll[1]); setStatus(''); drawMap();
  }
})();
function fitScale() { const W = mapCv.clientWidth || 320, H = parseFloat(mapCv.style.height) || 320; return Math.min(W, H) / 2 / (S.radius * 1.12); }
// glide the map to a point and zoom (eased; the map's pictures are moved during the flight, then drawn afresh)
let flyId = 0;
function flyTo(x, y, scale) {
  const V = S.view; if (!V.scale) { V.cx = x; V.cy = y; V.scale = scale; drawMap(); return; }
  const a = { cx: V.cx, cy: V.cy, s: Math.log(V.scale) }, b = { s: Math.log(scale) }, t0 = performance.now(), id = ++flyId;
  const stepF = (now) => { if (id !== flyId) return; const f = smooth(0, 1, (now - t0) / 500); V.cx = a.cx + (x - a.cx) * f; V.cy = a.cy + (y - a.cy) * f; V.scale = Math.exp(a.s + (b.s - a.s) * f); gesture(); drawMap(); if (f < 1) requestAnimationFrame(stepF); else { clearTimeout(gestureT); settle(gestId); } };
  requestAnimationFrame(stepF);
}
// a spot's name; unnamed paths and parks borrow the nearest named place within 300 m ("Park near Michaelkirchplatz")
// a spot beside a street also names its pavement ("Wiener Straße, north side")
function spotLabel(i, types) {
  const C = S.cand, sd = C.side && C.side[i] >= 0 ? ', ' + sideWord(C.side[i]) : ''; if (C.name[i]) return C.name[i] + sd;
  let best = '', bd = 300 * 300;
  for (let j = 0; j < C.n; j++) if (C.name[j]) { const d = (C.x[j] - C.x[i]) ** 2 + (C.y[j] - C.y[i]) ** 2; if (d < bd) { bd = d; best = C.name[j]; } }
  return types[C.type[i]] + (best ? TX(' near ', ' bei ') + best : '') + sd;
}
const sideWord = (az) => (GER ? ['Nordseite', 'Nordostseite', 'Ostseite', 'Südostseite', 'Südseite', 'Südwestseite', 'Westseite', 'Nordwestseite'] : ['north side', 'north-east side', 'east side', 'south-east side', 'south side', 'south-west side', 'west side', 'north-west side'])[(Math.round(az / 45) % 8 + 8) % 8];
function select(i, center) {
  if (i >= 0 && !(S.hor && S.vis)) return; // a search is still running
  S.sel = i; if (i >= 0) $('mapHint').classList.add('gone'); if (center && i >= 0) flyTo(S.cand.x[i], S.cand.y[i], Math.max(S.view.scale, 0.9));
  if (i >= 0 && S.mode === 'sunset') { const k = sunsetMins().lastK[i]; if (k >= 0 && k !== S.tIdx) { S.tIdx = k; renderTime(); } } // a sunset spot: its last moment of sun
  renderSpot(); drawTimeline(); drawMap(); drawPano(); renderTop(); draw3D();
}

// ---------- the bigger map ----------
// The button under the compass puts the map card over the whole screen for a closer look (with its legend; the
// progress and the questions stay under it); the button again, Escape or the back button put it back where it was. It takes a
// history step, so Android's back button closes it instead of leaving the app.
const MAX_ICON = ['<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'];
function mapBigButton() {
  const b = $('mapBig'), on = MAXMAP.on;
  b.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + MAX_ICON[on ? 1 : 0] + '</svg>';
  b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? TX('Smaller map', 'Karte verkleinern') : TX('Larger map', 'Karte vergrößern'));
}
// how: 'pop' (the history already moved: back closes it, forward opens it again), 'drop' (leaving the map tab: the step
// becomes the new tab's), else the button
const maxStep = () => !!(history.state && history.state.mapmax);
function mapMax(on, how) {
  if (on === MAXMAP.on) return;
  // (right after the tab bar's return to the map, its step back may still be under way: the step is taken once it lands)
  if (on) { MAXMAP.y = window.scrollY; if (how !== 'pop') { if (TABS.skipPop) MAXMAP.later = true; else history.pushState({ mapmax: true }, ''); } }
  else if (MAXMAP.later) MAXMAP.later = false;
  else if (maxStep() && how !== 'pop') { if (how === 'drop') history.replaceState(null, ''); else history.back(); }
  MAXMAP.on = on; document.body.classList.toggle('mapmax', on); $('mapCard').classList.toggle('max', on); mapBigButton();
  // the rest of the page is under the card: out of reach of the keyboard and screen readers too (inert), until it is back
  if (on) { MAXMAP.inert = []; for (let el = $('mapCard'); el && el !== document.body; el = el.parentElement) for (const sib of el.parentElement.children) if (sib !== el && !sib.inert) { sib.inert = true; MAXMAP.inert.push(sib); } }
  else { for (const el of MAXMAP.inert || []) el.inert = false; MAXMAP.inert = null; }
  drawMap();
  if (!on) window.scrollTo(0, MAXMAP.y); // the page shrank under the card while it was out of it
}
mapBigButton();
if (maxStep()) history.replaceState(null, ''); // a reload while it was big starts small: its step is no longer one
$('mapBig').onclick = () => mapMax(!MAXMAP.on);
window.addEventListener('popstate', () => {
  if (TABS.skipPop) { if (MAXMAP.later) { MAXMAP.later = false; history.pushState({ mapmax: true }, ''); } return; } // the tab bar's own step back
  if (MAXMAP.on !== maxStep()) mapMax(maxStep(), 'pop');
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && MAXMAP.on && !e.defaultPrevented) mapMax(false); });
