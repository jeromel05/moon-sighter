// ---------- map ----------
const mapCv = $('map');
const MAXMAP = { on: false, y: 0, later: false, inert: null }; // the bigger map (at the end of this file)
// Static layers (water, parks, streets, trees, buildings) are drawn once into an offscreen canvas per view.
// While a pan or zoom gesture is running the cached image is just moved and scaled; it is redrawn once the gesture stops.
let base = null, gestureOn = false, gestureT = 0, mapQueued = false; const dimCv = document.createElement('canvas');
function scheduleMap() { if (mapQueued) return; mapQueued = true; requestAnimationFrame(() => { mapQueued = false; drawMap(); }); }
function gesture() { gestureOn = true; clearTimeout(gestureT); gestureT = setTimeout(() => { gestureOn = false; drawMap(); }, 180); }
function drawBase(c, W, H, sc, V) {
  const dpr = mapCv.width / W, key = S.paintVer + '|' + !!OV + '|' + S.packVer + '|' + W + '|' + H + '|' + dpr + '|' + MP.ver + '|' + (WORLD.ver || 0) + '|' + !!sc + '|' + FM.ver + '|' + FM.ok + '|' + !!S.baked + '|' + !!S.noTiles;
  const same = base && base.key === key;
  if (same && base.cx === V.cx && base.cy === V.cy && base.scale === V.scale) { c.drawImage(base.cv, 0, 0, W, H); return; }
  if (same && gestureOn) { const k = V.scale / base.scale; c.drawImage(base.cv, W / 2 - W / 2 * k + (base.cx - V.cx) * V.scale, H / 2 - H / 2 * k - (base.cy - V.cy) * V.scale, W * k, H * k); return; }
  const cv = (base && base.cv) || document.createElement('canvas'), b = sizeCanvas(cv, mapCv.width, mapCv.height); b.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawStatic(b, W, H, sc, V);
  base = { cv, key, cx: V.cx, cy: V.cy, scale: V.scale };
  c.drawImage(cv, 0, 0, W, H);
}
function drawStatic(c, W, H, sc, V) {
  const sx = (x) => (x - V.cx) * V.scale + W / 2, sy = (y) => H / 2 - (y - V.cy) * V.scale;
  const vis = (bb) => sx(bb[2]) >= 0 && sx(bb[0]) <= W && sy(bb[1]) >= 0 && sy(bb[3]) <= H;
  const poly = (list, fill, minPx) => { c.fillStyle = fill; for (const o of list) { if (!vis(o.bb) || (o.bb[2] - o.bb[0]) * V.scale < minPx && (o.bb[3] - o.bb[1]) * V.scale < minPx) continue; c.beginPath(); for (const r of o.rings) { for (let i = 0; i < r.length; i += 2) { if (i) c.lineTo(sx(r[i]), sy(r[i + 1])); else c.moveTo(sx(r[i]), sy(r[i + 1])); } c.closePath(); } c.fill('evenodd'); } };
  drawWorld(c, W, H, V); // the world underneath (land in the map's own colour, so Berlin looks as it did)
  drawFar(c, W, H, V); // outside Berlin: streets and buildings from OpenFreeMap (06-streets.js)
  // overview of Berlin, then the loaded detail; districts not on the device yet are dimmed, outside Berlin more. Only in
  // Berlin's projection, and not once Berlin is a few pixels across.
  const homeOn = MP.home && V.scale > 0.002;
  if (OV && homeOn) {
    const line = (pts) => { c.beginPath(); for (let i = 0; i < pts.length; i += 2) { if (i) c.lineTo(sx(pts[i]), sy(pts[i + 1])); else c.moveTo(sx(pts[i]), sy(pts[i + 1])); } };
    c.fillStyle = '#14304f'; for (const o of OV.water) if (vis(o.bb)) { line(o.pts); c.fill(); }
    c.fillStyle = '#15321f'; for (const o of OV.green) if (vis(o.bb)) { line(o.pts); c.fill(); }
    const maxCls = V.scale > 0.09 ? 3 : V.scale > 0.045 ? 2 : 1; c.lineCap = 'round'; c.lineJoin = 'round';
    for (let cls = maxCls; cls >= 1; cls--) { c.strokeStyle = cls === 1 ? '#39456e' : '#2a3354'; c.lineWidth = Math.max(cls === 1 ? 1.6 : 1, V.scale * (cls === 1 ? 7 : 4)); for (const o of OV.roads) if (o.cls === cls && vis(o.bb)) { line(o.pts); c.stroke(); } }
  }
  if (!sc) { if (homeOn) { dim(); districts(); } return; }
  poly(sc.waters, '#14304f', 0); poly(sc.greens, '#15321f', 0);
  c.strokeStyle = '#2a3354'; c.lineWidth = Math.max(1, V.scale * 4); c.lineCap = 'round';
  for (const r of sc.roads) {
    if (!r.bb) { const p = r.pts; let x0 = 1e18, x1 = -1e18, y0 = 1e18, y1 = -1e18; for (let i = 0; i < p.length; i += 2) { if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i]; if (p[i + 1] < y0) y0 = p[i + 1]; if (p[i + 1] > y1) y1 = p[i + 1]; } r.bb = [x0, y0, x1, y1]; }
    if (!vis(r.bb)) continue; const p = r.pts; c.beginPath(); for (let i = 0; i < p.length; i += 2) { if (i) c.lineTo(sx(p[i]), sy(p[i + 1])); else c.moveTo(sx(p[i]), sy(p[i + 1])); } c.stroke();
  }
  // tree crowns, once zoomed in far enough to tell them apart
  const T = sc.trees;
  if (T && T.n && V.scale > 0.25) {
    c.fillStyle = 'rgba(56,128,78,.42)';
    for (let i = 0; i < T.n; i++) { const x = sx(T.x[i]), y = sy(T.y[i]), r = Math.max(1, T.r[i] * V.scale); if (x < -r || y < -r || x > W + r || y > H + r) continue; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  }
  // buildings by height class
  const hs = [[0, 12, '#2a3252'], [12, 25, '#37426a'], [25, 45, '#4a5788'], [45, 1e9, '#6a79b0']];
  if (!sc._cls) sc._cls = hs.map(([lo, hi]) => sc.occ.filter((b) => b.h >= lo && b.h < hi));
  hs.forEach((h, q) => poly(sc._cls[q], h[2], 0.6));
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
  function districts() { // outlines, and names while zoomed out
    if (!OV || !OV.districts) return;
    c.strokeStyle = 'rgba(160,172,220,.38)'; c.lineWidth = 1; c.setLineDash([4, 4]);
    for (const d of OV.districts) for (const r of d.rings) if (vis(r.bb)) { c.beginPath(); for (let i = 0; i < r.pts.length; i += 2) { if (i) c.lineTo(sx(r.pts[i]), sy(r.pts[i + 1])); else c.moveTo(sx(r.pts[i]), sy(r.pts[i + 1])); } c.closePath(); c.stroke(); }
    c.setLineDash([]);
    if (V.scale >= PLACE_AT[1]) return; // from there on the places' own names
    const fs = V.scale < 0.012 ? 11 : 12, boxes = mapControls(W, H); NAMES.districts = []; c.font = '600 ' + fs + 'px system-ui'; c.textAlign = 'center'; c.lineJoin = 'round';
    for (const d of OV.districts) { // largest districts first; a label that would overlap one already placed or a button moves a little, or is left out
      const x0 = sx(d.x), y0 = sy(d.y), parts = V.scale < 0.022 ? d.name.split('-') : [d.name], w = Math.max(...parts.map((t) => c.measureText(t).width)), h = parts.length * (fs + 2);
      if (x0 < 0 || x0 > W || y0 < 0 || y0 > H) continue; const x = Math.max(w / 2 + 7, Math.min(W - w / 2 - 7, x0)); // (whole, also at the map's edge)
      const at = [0, -16, 16, -32, 32].map((q) => [x - w / 2 - 3, y0 + q - h / 2 - 2, x + w / 2 + 3, y0 + q + h / 2 + 2]), b = at.find((b) => b[1] > 0 && b[3] < H && !boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])); if (!b) continue; boxes.push(b); NAMES.districts.push({ name: d.name, b }); const y = (b[1] + b[3]) / 2;
      parts.forEach((t, q) => { const yy = y + (q - (parts.length - 1) / 2) * (fs + 2) + fs * 0.35; c.lineWidth = 3; c.strokeStyle = 'rgba(6,10,24,.85)'; c.strokeText(t, x, yy); c.fillStyle = d.local ? '#c8cde3' : '#8a92b4'; c.fillText(t, x, yy); }); }
    c.textAlign = 'left';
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
// map: shade is just the map. Cached per result and view like the base map, and moved during pan and zoom gestures.
// What the time does not change is kept from one step of the timeline to the next (LIT, for one view of one result): which
// spot is nearest to each cell, the parks' weights, and the buildings. Spots that join a result (07-grow.js) are added to it.
const lightCv = document.createElement('canvas'), fieldCv = document.createElement('canvas'), wallCv = document.createElement('canvas'); let light = null, resId = 0;
const LIT = { key: '', n: 0, near: null, wd: null, sw: null, reach: null, spots: null, walls: '' };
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
function drawLight(c, W, H, V) {
  const C = S.cand, dpr = mapCv.width / W, tr = S.track; if (!C._id) C._id = ++resId; if (!S.vis._id) S.vis._id = ++resId;
  if (S.mode === 'now' && tr.alt[S.tIdx] <= Bd().disc) return; // down: nothing lit
  const key = [C._id, S.vis._id, S.mode, S.tIdx, S.body, S.maxVal, W, H, dpr, S.paintVer].join('|'), L = lightCv;
  const dim = S.mode === 'now' && overcast(cloudAt(tr.t[S.tIdx])) ? 0.35 : 1; // overcast: the spots keep their line of sight, but the light is dimmed
  const put = (x, y, w, h) => { c.save(); c.globalCompositeOperation = 'screen'; c.globalAlpha = dim; c.drawImage(L, x, y, w, h); c.restore(); };
  if (light && light.key === key) {
    if (light.cx === V.cx && light.cy === V.cy && light.scale === V.scale) return put(0, 0, W, H);
    if (gestureOn) { const k = V.scale / light.scale; return put(W / 2 - W / 2 * k + (light.cx - V.cx) * V.scale, H / 2 - H / 2 * k - (light.cy - V.cy) * V.scale, W * k, H * k); }
  }
  // the field on a grid of CS px cells. Streets and paths: each cell takes the value of its nearest spot (constant
  // until halfway to the next one), within a band about a pavement wide that runs evenly along the way, so a stretch
  // of spots with the same result is one uniform band. Parks: a weighted blend of the grid points around, the nearest
  // counting most, so a lit part of a park stays lit until a dark point says otherwise. Where both reach, the street
  // or path decides.
  const CS = 2, GW = Math.ceil(W / CS) + 1, GH = Math.ceil(H / CS) + 1, N = GW * GH;
  const sc = V.scale, sp = S.spacing, RD = Math.PI / 180, view = '|' + [W, H, dpr, V.cx, V.cy, sc, sp].join('|'), fresh = LIT.key !== C._id + view && !(C.grew && LIT.key === C.grew + view), wallKey = S.paintVer + view;
  if (fresh) Object.assign(LIT, { n: 0, near: new Int32Array(N).fill(-1), wd: new Float32Array(N).fill(1), sw: new Float32Array(N), reach: new Float32Array(N), spots: [] });
  const swv = new Float32Array(N), { near, wd, sw, reach } = LIT, old = LIT.spots.length, count = old + C.n - LIT.n, n0 = LIT.n; LIT.key = C._id + view; LIT.n = C.n;
  for (let z = 0; z < count; z++) { // the parks' lit ones among the spots it knows, and every new one (all of them for a new view)
    const add = z >= old, i = add ? n0 + z - old : LIT.spots[z], val = lightOf(i); if (!add && !val) continue;
    const way = C.dir[i] >= 0, aL = way ? sp * 0.55 : (C.off[i] || sp * 1.5) * 1.3, aC = way ? (C.side[i] >= 0 ? 7 : 8) : aL; // reach along and across, m
    const px = (C.x[i] - V.cx) * sc + W / 2, py = H / 2 - (C.y[i] - V.cy) * sc, R = Math.max(aL, aC) * sc + CS;
    if (px < -R || py < -R || px > W + R || py > H + R) continue;
    if (add && !way) LIT.spots.push(i);
    const ux = way ? Math.sin(C.dir[i] * RD) : 1, uy = way ? Math.cos(C.dir[i] * RD) : 0;
    const iL = 1 / Math.max(aL, 1.5 * CS / sc), iC = 1 / Math.max(aC, 1.5 * CS / sc); // never thinner than a cell or two
    const g0 = Math.max(0, Math.floor((px - R) / CS)), g1 = Math.min(GW - 1, Math.ceil((px + R) / CS)), h0 = Math.max(0, Math.floor((py - R) / CS)), h1 = Math.min(GH - 1, Math.ceil((py + R) / CS));
    for (let gy = h0; gy <= h1; gy++) {
      const dy = -(gy * CS - py) / sc; // metres north of the spot
      for (let gx = g0; gx <= g1; gx++) {
        const dx = (gx * CS - px) / sc, u = (dx * ux + dy * uy) * iL, v = (dx * uy - dy * ux) * iC, q = gy * GW + gx;
        if (way) { const u2 = u * u, d = u2 * u2 * u2 * u2 + v * v; if (d < wd[q]) { wd[q] = d; near[q] = i; } continue; } // u^8: square ends, an even band
        const d2 = u * u + v * v; if (d2 >= 1) continue;
        const k = 1 - d2, w = k * k * k / (d2 + 0.03); swv[q] += w * val; if (add) { sw[q] += w; if (k > reach[q]) reach[q] = k; }
      }
    }
  }
  // to pixels: one tint, as bright as the value (a park's blend eased in at its edge)
  if (fieldCv.width !== GW || fieldCv.height !== GH) { fieldCv.width = GW; fieldCv.height = GH; }
  const f = fieldCv.getContext('2d'), img = f.createImageData(GW, GH), pix = img.data, [tr0, tg0, tb0] = lightRGB();
  const vals = new Float32Array(C.n).fill(-1), lit = new Float32Array(N); // (each spot's value, worked out once)
  for (let q = 0; q < N; q++) {
    const i = near[q]; let a;
    if (i >= 0) { a = vals[i]; if (a < 0) a = vals[i] = lightOf(i); }
    else if (sw[q]) { const r = Math.min(1, reach[q] / 0.45); a = (swv[q] / sw[q]) * r * r * (3 - 2 * r); }
    else continue;
    lit[q] = a * 0.72; // a glow, not paint: the map shows through
  }
  soften(lit, GW, GH);
  for (let q = 0, o = 0; q < N; q++, o += 4) { const a = lit[q]; pix[o] = tr0 * a; pix[o + 1] = tg0 * a; pix[o + 2] = tb0 * a; pix[o + 3] = 255; }
  f.putImageData(img, 0, 0);
  if (L.width !== mapCv.width || L.height !== mapCv.height) { L.width = mapCv.width; L.height = mapCv.height; }
  const h = L.getContext('2d'); h.setTransform(1, 0, 0, 1, 0, 0); h.imageSmoothingEnabled = true; h.imageSmoothingQuality = 'high';
  h.fillStyle = '#000'; h.fillRect(0, 0, L.width, L.height);
  h.drawImage(fieldCv, 0, 0, GW * CS * dpr, GH * CS * dpr);
  // buildings stay dark
  const sx = (x) => (x - V.cx) * sc + W / 2, sy = (y) => H / 2 - (y - V.cy) * sc;
  if (LIT.walls !== wallKey) { LIT.walls = wallKey; const w = sizeCanvas(wallCv, L.width, L.height); w.setTransform(1, 0, 0, 1, 0, 0); w.clearRect(0, 0, L.width, L.height); w.setTransform(dpr, 0, 0, dpr, 0, 0); w.fillStyle = '#000'; walls(w); }
  h.drawImage(wallCv, 0, 0);
  function walls(h) {
    if (S.scene) for (const o of S.scene.occ) {
      if (sx(o.bb[2]) < 0 || sx(o.bb[0]) > W || sy(o.bb[1]) < 0 || sy(o.bb[3]) > H) continue;
      h.beginPath(); for (const r of o.rings) { for (let i = 0; i < r.length; i += 2) { if (i) h.lineTo(sx(r[i]), sy(r[i + 1])); else h.moveTo(sx(r[i]), sy(r[i + 1])); } h.closePath(); } h.fill('evenodd');
    }
  }
  light = { key, cx: V.cx, cy: V.cy, scale: V.scale };
  put(0, 0, W, H);
}
// ---------- names on the map: places, then streets along their lines ----------
// On a layer of their own over the moon's light (so its glow does not wash them out), cached per view like the base map and
// only moved and scaled during a gesture. Place names come first, then main streets, then side streets as you zoom in. A
// name that would overlap one already placed, or a button on the map, moves a little (a street's along the street); if there
// is no room there either, it is left out. A street is named once per stretch. Outside Berlin the streets' names come from the map tiles (farStreets), and may follow a bend.
const NAMES = { cv: document.createElement('canvas'), key: '' };
const PLACE_AT = [0, 0.045, 0.08, 0.15], STREET_AT = [0, 0.05, 0.08, 0.13, 0.3]; // from how many px per metre a place rank or road class is named
const NUDGE = [[0, 0], [0, -14], [0, 14], [-26, 0], [26, 0], [0, -26], [0, 26], [-26, -16], [26, -16], [-26, 16], [26, 16]]; // where else a place's name may go, px
function drawNames(c, W, H, V) {
  const ovOn = !!(OV && OV.places && MP.home), far = farNameKeys(); if (!ovOn && !WORLD.towns && !far.length) return;
  const N = NAMES, dpr = mapCv.width / W, key = W + '|' + H + '|' + dpr + '|' + (ovOn ? OV.roads.length : 0) + '|' + $('mapHint').classList.contains('gone') + '|' + MP.ver + '|' + (WORLD.ver || 0) + '|' + far.join(',') + '|' + S.lat + ',' + S.lon;
  if (N.key === key && N.cx === V.cx && N.cy === V.cy && N.scale === V.scale) { c.drawImage(N.cv, 0, 0, W, H); return; }
  if (N.key === key && gestureOn) { const k = V.scale / N.scale; c.drawImage(N.cv, W / 2 - W / 2 * k + (N.cx - V.cx) * V.scale, H / 2 - H / 2 * k - (N.cy - V.cy) * V.scale, W * k, H * k); return; }
  const b = sizeCanvas(N.cv, mapCv.width, mapCv.height); b.setTransform(dpr, 0, 0, dpr, 0, 0); b.clearRect(0, 0, W, H);
  N.n = layoutNames(b, W, H, V);
  Object.assign(N, { key, cx: V.cx, cy: V.cy, scale: V.scale });
  c.drawImage(N.cv, 0, 0, W, H);
}
// what lies on the map, which no name goes under (x0, y0, x1, y1): the buttons for location and red mode (left), the compass and
// the bigger map under it (right), the search field (top), the search button or message (bottom), the legend with the credit
// below it, the hint (under the search field)
function mapControls(W, H) {
  const out = [[0, 0, 58, 110], [W - 62, 0, W, 60], [W - 58, 60, W, 110], [54, 0, W - 60, 56], [W / 2 - 125, H - 92, W / 2 + 125, H - 38], [0, H - 46, W, H]];
  if (!$('mapHint').classList.contains('gone')) out.push([W / 2 - 135, 54, W / 2 + 135, 100]); // "Tap the map to pick a place"
  return out;
}
function layoutNames(c, W, H, V) {
  const s = V.scale, sx = (x) => (x - V.cx) * s + W / 2, sy = (y) => H / 2 - (y - V.cy) * s;
  const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  // overlap of two convex quadrilaterals (separating axes)
  const apart = (a, b) => { for (const q of [a, b]) for (let i = 0; i < 4; i++) { const p = q[i], r = q[(i + 1) % 4], nx = r[1] - p[1], ny = p[0] - r[0]; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const v of a) { const d = v[0] * nx + v[1] * ny; a0 = Math.min(a0, d); a1 = Math.max(a1, d); } for (const v of b) { const d = v[0] * nx + v[1] * ny; b0 = Math.min(b0, d); b1 = Math.max(b1, d); } if (a1 < b0 || b1 < a0) return true; } return false; };
  const taken = mapControls(W, H).map((b) => rect(...b));
  const free = (q) => q.every((v) => v[0] >= 2 && v[0] <= W - 2 && v[1] >= 2 && v[1] <= H - 2) && taken.every((t) => apart(q, t));
  const halo = (t, x, y) => { c.strokeText(t, x, y); c.fillText(t, x, y); };
  c.lineJoin = 'round'; c.strokeStyle = 'rgba(8,12,28,.92)'; c.lineWidth = 3; c.textBaseline = 'middle';
  // places: towns and neighbourhoods, level with the screen
  c.textAlign = 'center'; let nP = 0; const ovOn = !!(OV && OV.places && MP.home);
  // the world's towns (tiles/world.json), the biggest first and more as you zoom in, each with a dot; near Berlin, once
  // zoomed in, Berlin's own base map names its places instead
  const T = WORLD.towns;
  if (T && !(ovOn && s >= PLACE_AT[1])) {
    const minPop = s < 3e-5 ? 4e6 : s < 1e-4 ? 1e6 : s < 4e-4 ? 2.5e5 : s < 2e-3 ? 6e4 : 0; let shown = 0;
    c.textAlign = 'left';
    for (let i = 0; i < T.n && T.pop[i] >= minPop && shown < 80; i++) {
      const [px, py] = MP.toXY(T.lat[i], T.lon[i]), x = sx(px), y = sy(py); if (x < 0 || x > W || y < 0 || y > H) continue;
      if (ovOn && s > 0.002 && px > OV.bb[0] && px < OV.bb[2] && py > OV.bb[1] && py < OV.bb[3]) continue; // Berlin's base map names its own (districts, places)
      const big = T.pop[i] >= 1e6, nm = townName(i); c.font = (big ? '600 12px' : '500 11px') + ' system-ui';
      const w = c.measureText(nm).width, q = rect(x - 3, y - 8, x + 7 + w, y + 8); if (!free(q)) continue;
      taken.push(q); shown++; nP++; c.fillStyle = '#c9cfe8'; c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill(); c.fillStyle = big ? '#e3e7f7' : '#c9cfe8'; halo(nm, x + 6, y);
    }
    c.textAlign = 'center';
  }
  if (ovOn && s >= PLACE_AT[1] && s < 2) for (const rank of [1, 2, 3]) {
    if (s < PLACE_AT[rank]) break;
    c.font = (rank === 3 ? '500 11px' : rank === 2 ? '600 12px' : '650 13px') + ' system-ui'; c.fillStyle = rank === 1 ? '#e3e7f7' : '#c9cfe8';
    for (const p of OV.places) {
      if (p.rank !== rank) continue; const x = sx(p.x), y = sy(p.y); if (x < 0 || x > W || y < 0 || y > H) continue;
      const w = c.measureText(p.name).width / 2 + 4, h = rank === 3 ? 8 : 9;
      for (const [dx, dy] of NUDGE) { // the name's middle stands near the middle of the place
        const X = x + dx, Y = y + dy, q = rect(X - w, Y - h, X + w, Y + h); if (!free(q)) continue;
        taken.push(q); halo(p.name, X, Y); nP++; break;
      }
    }
  }
  // so close in that no place has its middle in view: the nearest one's name, at the edge of the map on its side
  if (ovOn && !nP && s >= PLACE_AT[3] && s < 2) {
    let best = null, bd = 1; for (const p of OV.places) { if (p.rank === 3) continue; const d = Math.hypot(p.x - V.cx, p.y - V.cy) / (p.rank === 1 ? 1200 : 500); if (d < bd) { bd = d; best = p; } } // within about its own size, m
    if (best) {
      c.font = (best.rank === 2 ? '600 12px' : '650 13px') + ' system-ui'; c.fillStyle = best.rank === 1 ? '#e3e7f7' : '#c9cfe8';
      const w = c.measureText(best.name).width / 2 + 4, x = Math.max(w + 4, Math.min(W - w - 4, sx(best.x))), y = Math.max(126, Math.min(H - 104, sy(best.y))), q = rect(x - w, y - 9, x + w, y + 9);
      if (free(q)) { taken.push(q); halo(best.name, x, y); nP++; }
    }
  }
  { const [px, py] = MP.toXY(S.lat, S.lon), x = sx(px), y = sy(py); taken.push(rect(x - 9, y - 28, x + 9, y - 10), rect(x - 3, y - 10, x + 3, y)); } // not under the pin, its head and its tip (a town's name may be: the pin often stands on its middle)
  // streets: the name along the street, on a straight stretch, upright, once per stretch of about 220 px
  const shown = new Map(); // name -> screen points where it is written
  let nS = 0; const roads = (ovOn ? OV.roads : []).concat(farStreets(farNameKeys()));
  for (const cls of [1, 2, 3, 4]) {
    if (s < STREET_AT[cls]) break;
    c.font = (cls >= 3 ? '500 10.5px' : '600 11px') + ' system-ui'; c.fillStyle = cls >= 3 ? 'rgba(206,212,236,.9)' : 'rgba(228,232,248,.95)';
    const list = roads.filter((r) => r.cls === cls && r.name && sx(r.bb[2]) >= 0 && sx(r.bb[0]) <= W && sy(r.bb[1]) >= 0 && sy(r.bb[3]) <= H)
      .sort((a, b) => (b.bb[2] - b.bb[0]) + (b.bb[3] - b.bb[1]) - (a.bb[2] - a.bb[0]) - (a.bb[3] - a.bb[1]));
    for (const r of list) {
      const n = r.pts.length / 2, X = new Float32Array(n), Y = new Float32Array(n), cum = new Float32Array(n);
      for (let i = 0; i < n; i++) { X[i] = sx(r.pts[2 * i]); Y[i] = sy(r.pts[2 * i + 1]); if (i) cum[i] = cum[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]); }
      const w = c.measureText(r.name).width, L = cum[n - 1]; if (L < w + 10) continue;
      const at = (d) => { let i = 1; while (i < n - 1 && cum[i] < d) i++; const f = (d - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); return [X[i - 1] + (X[i] - X[i - 1]) * f, Y[i - 1] + (Y[i] - Y[i - 1]) * f]; };
      // where along the street the name may go: every 30 px or so of the part in view, from the middle of it outwards
      const m0 = w / 2 + 5, len = L - w - 10, steps = Math.min(80, Math.ceil(len / 30)) || 1, ms = [];
      for (let k = 0; k <= steps; k++) { const m = m0 + len * k / steps, [x, y] = at(m); if (x > 0 && x < W && y > 0 && y < H) ms.push(m); }
      const mid = (ms[0] + ms[ms.length - 1]) / 2; ms.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
      const near = shown.get(r.name), close = (x, y) => near && near.some(([px, py]) => Math.hypot(px - x, py - y) < 220);
      const wrote = (qs, x, y) => { taken.push(...qs); shown.set(r.name, (near || []).concat([[x, y]])); nS++; };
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
        wrote([q], cx, cy); c.save(); c.translate(cx, cy); c.rotate(ang); halo(r.name, 0, 0.5); c.restore();
        done = true; break;
      }
      // no straight stretch: outside Berlin, where whole towns have none, letter by letter along the bend
      if (!done && r.curved && LOOSE.test(r.name)) for (const m of ms.slice(0, 12)) {
        const [mx, my] = at(m); if (close(mx, my)) break;
        const g = alongLine(c, r.name, w, m, at); if (!g || !g.boxes.every(free)) continue;
        wrote(g.boxes, mx, my);
        for (const paint of ['strokeText', 'fillText']) for (const [ch, x, y, a] of g.letters) { c.save(); c.translate(x, y); c.rotate(a); c[paint](ch, 0, 0.5); c.restore(); } // (all edges first, or one letter's covers the next)
        break;
      }
    }
  }
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  return { places: nP, streets: nS };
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
  c.fillStyle = '#0b1126'; c.fillRect(0, 0, W, H);
  const sc = sceneOK() ? S.scene : null, V = S.view; // (the scene only in the projection it was built in)
  if (!V.scale) { const [x, y] = MP.toXY(S.lat, S.lon); V.cx = x; V.cy = y; V.scale = fitScale() * 0.7; }
  const sx = (x) => (x - V.cx) * V.scale + W / 2, sy = (y) => H / 2 - (y - V.cy) * V.scale;
  drawBase(c, W, H, sc, V);
  // the line of sight from the chosen spot, or from the pin over its hills
  let sight = null; if (S.track && S.tIdx >= 0 && S.tIdx < S.track.n) {
    const tr = S.track, k = S.tIdx;
    if (S.sel < 0) { if (tr.alt[k] > Bd().disc) { const [x, y] = MP.toXY(S.lat, S.lon); sight = { x: sx(x), y: sy(y), ok: tr.alt[k] - Bd().disc > (tr.hz ? tr.hz[k] : 0) }; } }
    else if (S.cand && S.vis && sc && tr.alt[k] > 0) sight = { x: sx(S.cand.x[S.sel]), y: sy(S.cand.y[S.sel]), ok: S.vis.clr[S.sel * tr.n + k] > 0 };
  }
  if (S.cand && S.vis && S.track && sc) {
    if (S.mode !== 'now') { let m = 0; const a = modeVal(); for (let i = 0; i < S.cand.n && !(m && i >= coreN()); i++) if (a[i] > m) m = a[i]; S.maxVal = m; } // (measured by the circle's own, so its light stays as it is while the area grows)
    const rad = 5; if (S.cafe) { /* over the names, below */ } else if (DEV.points) drawPoints(c, W, H, V); else drawLight(c, W, H, V);
    if (sight) sightLine(c, sight, W, H); drawNames(c, W, H, V); if (S.cafe) drawCafes(c, W, H, V); // (15-cafes.js)
    if (S.mode === 'now' && S.track.alt[S.tIdx] <= Bd().disc && $('go').classList.contains('gone')) { // nothing lit: say why, on the map (where the search button is not)
      mapPill(c, W, H, (isSun() ? TX('The sun is down at ', 'Die Sonne ist um ') : TX('The moon is down at ', 'Der Mond ist um ')) + Core.fmtHM(S.track.t[S.tIdx]) + TX('', ' unter'));
    }
    if (S.sel >= 0) {
      const x = sx(S.cand.x[S.sel]), y = sy(S.cand.y[S.sel]);
      c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, rad + 3, 0, 7); c.stroke();
    }
  } else { if (sight) sightLine(c, sight, W, H); drawNames(c, W, H, V); }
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
// glide the map to a point and zoom (eased; the cached map image is moved during the flight, then redrawn)
let flyId = 0;
function flyTo(x, y, scale) {
  const V = S.view; if (!V.scale) { V.cx = x; V.cy = y; V.scale = scale; drawMap(); return; }
  const a = { cx: V.cx, cy: V.cy, s: Math.log(V.scale) }, b = { s: Math.log(scale) }, t0 = performance.now(), id = ++flyId;
  const stepF = (now) => { if (id !== flyId) return; const f = smooth(0, 1, (now - t0) / 500); V.cx = a.cx + (x - a.cx) * f; V.cy = a.cy + (y - a.cy) * f; V.scale = Math.exp(a.s + (b.s - a.s) * f); gesture(); drawMap(); if (f < 1) requestAnimationFrame(stepF); };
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
