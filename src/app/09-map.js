// ---------- map ----------
const mapCv = $('map');
// Static layers (water, parks, streets, trees, buildings) are drawn once into an offscreen canvas per view.
// While a pan or zoom gesture is running the cached image is just moved and scaled; it is redrawn once the gesture stops.
let base = null, gestureOn = false, gestureT = 0, mapQueued = false; const dimCv = document.createElement('canvas');
function scheduleMap() { if (mapQueued) return; mapQueued = true; requestAnimationFrame(() => { mapQueued = false; drawMap(); }); }
function gesture() { gestureOn = true; clearTimeout(gestureT); gestureT = setTimeout(() => { gestureOn = false; drawMap(); }, 180); }
function drawBase(c, W, H, sc, V) {
  const dpr = mapCv.width / W, key = S.sceneVer + '|' + !!OV + '|' + S.packVer + '|' + W + '|' + H + '|' + dpr;
  const same = base && base.key === key;
  if (same && base.cx === V.cx && base.cy === V.cy && base.scale === V.scale) { c.drawImage(base.cv, 0, 0, W, H); return; }
  if (same && gestureOn) { const k = V.scale / base.scale; c.drawImage(base.cv, W / 2 - W / 2 * k + (base.cx - V.cx) * V.scale, H / 2 - H / 2 * k - (base.cy - V.cy) * V.scale, W * k, H * k); return; }
  const cv = (base && base.cv) || document.createElement('canvas'); cv.width = mapCv.width; cv.height = mapCv.height;
  const b = cv.getContext('2d'); b.setTransform(dpr, 0, 0, dpr, 0, 0); b.clearRect(0, 0, W, H);
  drawStatic(b, W, H, sc, V);
  base = { cv, key, cx: V.cx, cy: V.cy, scale: V.scale };
  c.drawImage(cv, 0, 0, W, H);
}
function drawStatic(c, W, H, sc, V) {
  const sx = (x) => (x - V.cx) * V.scale + W / 2, sy = (y) => H / 2 - (y - V.cy) * V.scale;
  const vis = (bb) => sx(bb[2]) >= 0 && sx(bb[0]) <= W && sy(bb[1]) >= 0 && sy(bb[3]) <= H;
  const poly = (list, fill, minPx) => { c.fillStyle = fill; for (const o of list) { if (!vis(o.bb) || (o.bb[2] - o.bb[0]) * V.scale < minPx && (o.bb[3] - o.bb[1]) * V.scale < minPx) continue; c.beginPath(); for (const r of o.rings) { for (let i = 0; i < r.length; i += 2) { if (i) c.lineTo(sx(r[i]), sy(r[i + 1])); else c.moveTo(sx(r[i]), sy(r[i + 1])); } c.closePath(); } c.fill('evenodd'); } };
  // overview of Berlin underneath, then the loaded detail; districts not on the device yet are dimmed, outside Berlin more
  if (OV) {
    const line = (pts) => { c.beginPath(); for (let i = 0; i < pts.length; i += 2) { if (i) c.lineTo(sx(pts[i]), sy(pts[i + 1])); else c.moveTo(sx(pts[i]), sy(pts[i + 1])); } };
    c.fillStyle = '#14304f'; for (const o of OV.water) if (vis(o.bb)) { line(o.pts); c.fill(); }
    c.fillStyle = '#15321f'; for (const o of OV.green) if (vis(o.bb)) { line(o.pts); c.fill(); }
    const maxCls = V.scale > 0.09 ? 3 : V.scale > 0.045 ? 2 : 1; c.lineCap = 'round'; c.lineJoin = 'round';
    for (let cls = maxCls; cls >= 1; cls--) { c.strokeStyle = cls === 1 ? '#39456e' : '#2a3354'; c.lineWidth = Math.max(cls === 1 ? 1.6 : 1, V.scale * (cls === 1 ? 7 : 4)); for (const o of OV.roads) if (o.cls === cls && vis(o.bb)) { line(o.pts); c.stroke(); } }
  }
  if (!sc) { dim(); districts(); return; }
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
  dim(); districts();
  function dim() { // on a layer of its own, so neighbouring tiles join without seams
    if (!S.baked || !S.local) return; const g = S.baked.tile, L = dimCv, d = L.getContext('2d');
    if (L.width !== c.canvas.width || L.height !== c.canvas.height) { L.width = c.canvas.width; L.height = c.canvas.height; }
    d.setTransform(c.getTransform()); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, W, H);
    const cell = (k) => { const [i, j] = k.split('_').map(Number), [x0, y0] = MP.toXY(g.s0 + i * g.dlat, g.w0 + j * g.dlon), [x1, y1] = MP.toXY(g.s0 + (i + 1) * g.dlat, g.w0 + (j + 1) * g.dlon); return [sx(x0) - 0.5, sy(y1) - 0.5, sx(x1) - sx(x0) + 1, sy(y0) - sy(y1) + 1]; };
    const onScreen = (r) => r[0] + r[2] >= 0 && r[0] <= W && r[1] + r[3] >= 0 && r[1] <= H;
    d.fillStyle = 'rgba(4,6,14,.62)'; d.fillRect(0, 0, W, H);
    d.globalCompositeOperation = 'destination-out'; d.fillStyle = '#000'; d.beginPath(); for (const k of S.baked.have) { const r = cell(k); if (onScreen(r)) d.rect(...r); } d.fill();
    d.globalCompositeOperation = 'source-over'; d.fillStyle = 'rgba(4,6,14,.38)'; d.beginPath(); for (const k of S.baked.have) if (!S.local.has(k)) { const r = cell(k); if (onScreen(r)) d.rect(...r); } d.fill();
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(L, 0, 0); c.restore();
  }
  function districts() { // outlines, and names while zoomed out
    if (!OV || !OV.districts) return;
    c.strokeStyle = 'rgba(160,172,220,.38)'; c.lineWidth = 1; c.setLineDash([4, 4]);
    for (const d of OV.districts) for (const r of d.rings) if (vis(r.bb)) { c.beginPath(); for (let i = 0; i < r.pts.length; i += 2) { if (i) c.lineTo(sx(r.pts[i]), sy(r.pts[i + 1])); else c.moveTo(sx(r.pts[i]), sy(r.pts[i + 1])); } c.closePath(); c.stroke(); }
    c.setLineDash([]);
    if (V.scale > 0.05) return;
    const fs = V.scale < 0.012 ? 11 : 12, boxes = []; c.font = '600 ' + fs + 'px system-ui'; c.textAlign = 'center'; c.lineJoin = 'round';
    for (const d of OV.districts) { // largest districts first; a label that would overlap one already placed is skipped
      const x = sx(d.x), y = sy(d.y), parts = V.scale < 0.022 ? d.name.split('-') : [d.name], w = Math.max(...parts.map((t) => c.measureText(t).width)), h = parts.length * (fs + 2);
      const b = [x - w / 2 - 3, y - h / 2 - 2, x + w / 2 + 3, y + h / 2 + 2]; if (b[2] < 0 || b[0] > W || b[3] < 0 || b[1] > H || boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue; boxes.push(b);
      parts.forEach((t, q) => { const yy = y + (q - (parts.length - 1) / 2) * (fs + 2) + fs * 0.35; c.lineWidth = 3; c.strokeStyle = 'rgba(6,10,24,.85)'; c.strokeText(t, x, yy); c.fillStyle = d.local ? '#c8cde3' : '#8a92b4'; c.fillText(t, x, yy); }); }
    c.textAlign = 'left';
  }
}
function colorFor(i) {
  const tr = S.track, v = S.vis, n = tr.n;
  if (S.mode === 'now') {
    if (tr.alt[S.tIdx] <= Bd().disc) return '#4a4f66';
    const cl = v.clr[i * n + S.tIdx];
    if (isSun()) { if (cl <= 0) return '#3e4c86'; const f = Math.min(cl, 15) / 15; return 'rgb(' + Math.round(228 + 27 * f) + ',' + Math.round(160 + 62 * f) + ',' + Math.round(52 + 50 * f) + ')'; }
    if (cl > 0) { const f = Math.min(cl, 20) / 20; return 'rgb(' + Math.round(40 + 140 * f) + ',' + Math.round(170 + 80 * f) + ',' + Math.round(100 + 90 * f) + ')'; }
    return '#9a3a52';
  }
  const val = S.mode === 'total' ? v.mins[i] : v.longest[i];
  if (val <= 0) return '#4a4f66';
  const f = Math.min(1, val / (S.maxVal || 1));
  return 'rgb(' + Math.round(80 + 165 * f) + ',' + Math.round(50 + 160 * f) + ',' + Math.round(150 - 40 * f) + ')';
}
function drawMap() {
  const side = Math.min(mapCv.parentElement.clientWidth - 24, 640), { c, W, H } = fitCanvas(mapCv, Math.max(300, Math.round(Math.min(side * 1.05, window.innerHeight * 0.72))));
  c.fillStyle = '#0b1126'; c.fillRect(0, 0, W, H);
  const sc = S.scene, V = S.view;
  if (!V.scale) { const [x, y] = MP.toXY(S.lat, S.lon); V.cx = x; V.cy = y; V.scale = fitScale() * 0.7; }
  const sx = (x) => (x - V.cx) * V.scale + W / 2, sy = (y) => H / 2 - (y - V.cy) * V.scale;
  drawBase(c, W, H, sc, V);
  if (S.cand && S.vis && S.track) {
    if (S.mode !== 'now') { let m = 0; const a = S.mode === 'total' ? S.vis.mins : S.vis.longest; for (let i = 0; i < S.cand.n; i++) if (a[i] > m) m = a[i]; S.maxVal = m; }
    const rad = Math.max(2, Math.min(7, V.scale * S.spacing * 0.42));
    for (let i = 0; i < S.cand.n; i++) { const x = sx(S.cand.x[i]), y = sy(S.cand.y[i]); if (x < -8 || y < -8 || x > W + 8 || y > H + 8) continue; c.globalAlpha = S.edge[i] ? 0.4 : 1; c.fillStyle = colorFor(i); c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill(); }
    c.globalAlpha = 1;
    if (S.sel >= 0) {
      const x = sx(S.cand.x[S.sel]), y = sy(S.cand.y[S.sel]), tr = S.track, alt = tr.alt[S.tIdx], az = tr.az[S.tIdx] * Math.PI / 180;
      if (alt > 0) { // the line of sight: a bright stretch with the moon (or sun), then thinner to the edge of the map, to follow along the streets
        const L = 90, ok = S.vis.clr[S.sel * tr.n + S.tIdx] > 0, dx = Math.sin(az), dy = -Math.cos(az), far = Math.hypot(W, H);
        c.strokeStyle = ok ? Bd().col : '#f0647e'; c.setLineDash(ok ? [] : [5, 4]);
        c.globalAlpha = 0.7; c.lineWidth = 2; c.beginPath(); c.moveTo(x + dx * L, y + dy * L); c.lineTo(x + dx * far, y + dy * far); c.stroke(); c.globalAlpha = 1;
        c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx * L, y + dy * L); c.stroke(); c.setLineDash([]);
        c.fillStyle = Bd().col; c.beginPath(); c.arc(x + dx * L, y + dy * L, 6, 0, 7); c.fill();
        const tx = x + dx * (L + 20), ty = y + dy * (L + 20); c.font = '600 12px system-ui'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = 'rgba(6,10,24,.85)'; c.strokeText(compass(tr.az[S.tIdx]), tx, ty + 4); c.fillStyle = Bd().col; c.fillText(compass(tr.az[S.tIdx]), tx, ty + 4); c.textAlign = 'left';
      }
      c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, rad + 3, 0, 7); c.stroke();
    }
  }
  // the pin (search centre) and its circle
  { const [px, py] = MP.toXY(S.lat, S.lon), X = sx(px), Y = sy(py);
    c.strokeStyle = S.pending ? 'rgba(245,211,107,.85)' : 'rgba(245,211,107,.35)'; c.lineWidth = S.pending ? 1.5 : 1; c.setLineDash([5, 5]); c.beginPath(); c.arc(X, Y, S.radius * V.scale, 0, 7); c.stroke(); c.setLineDash([]);
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(X, Y, 5, 2, 0, 0, 7); c.fill();
    c.fillStyle = '#f5d36b'; c.strokeStyle = '#1a1630'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X, Y); c.bezierCurveTo(X - 3, Y - 8, X - 9, Y - 12, X - 9, Y - 19); c.arc(X, Y - 19, 9, Math.PI, 0); c.bezierCurveTo(X + 9, Y - 12, X + 3, Y - 8, X, Y); c.fill(); c.stroke();
    c.fillStyle = '#1a1630'; c.beginPath(); c.arc(X, Y - 19, 3.2, 0, 7); c.fill(); }
  // compass with the moon's (or sun's) direction
  const tr = S.track; c.save(); c.translate(W - 34, 34); c.fillStyle = 'rgba(11,17,38,.8)'; c.beginPath(); c.arc(0, 0, 26, 0, 7); c.fill(); c.strokeStyle = '#27304e'; c.stroke();
  c.fillStyle = '#97a0c0'; c.font = '11px system-ui'; c.textAlign = 'center'; c.fillText('N', 0, -13);
  if (tr && tr.alt[S.tIdx] > 0) { const a = tr.az[S.tIdx] * Math.PI / 180; c.fillStyle = Bd().col; c.beginPath(); c.arc(Math.sin(a) * 15, -Math.cos(a) * 15 + 4, 5, 0, 7); c.fill(); }
  c.restore();
  // legend
  const lg = $('legend');
  if (S.mode === 'now') lg.innerHTML = isSun() ? '<span><i class="sw" style="background:#ffd466"></i>' + TX('in the sun', 'in der Sonne') + '</span><span><i class="sw" style="background:#3e4c86"></i>' + TX('in shade', 'im Schatten') + '</span><span><i class="sw" style="background:#4a4f66"></i>' + TX('sun down', 'Sonne unter') + '</span>'
    : '<span><i class="sw" style="background:#4ade80"></i>' + TX('moon visible', 'Mond sichtbar') + '</span><span><i class="sw" style="background:#9a3a52"></i>' + TX('blocked', 'verdeckt') + '</span><span><i class="sw" style="background:#4a4f66"></i>' + TX('moon down', 'Mond unter') + '</span>';
  else lg.innerHTML = '<span><i class="sw" style="background:#f5d36b"></i>' + (isSun() ? TX('most sun', 'meiste Sonne') : TX('longest', 'am längsten')) + '</span><span><i class="sw" style="background:#6a4a96"></i>' + (isSun() ? TX('less', 'weniger') : TX('shorter', 'kürzer')) + '</span><span><i class="sw" style="background:#4a4f66"></i>' + TX('none', 'keine') + '</span>';
  if (S.mode === 'now' && tr) { const cl = cloudAt(tr.t[S.tIdx]); if (cl && cl.c >= 25) lg.innerHTML += '<span>☁ ' + Math.round(cl.c) + TX('% cloud forecast', '% Wolken (Vorhersage)') + '</span>'; }
}
(function () { // pan / zoom / tap
  const ptrs = new Map(); let lastD = 0, moved = false, start = null;
  const pos = (e) => { const r = mapCv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  mapCv.addEventListener('pointerdown', (e) => { capture(mapCv, e.pointerId); ptrs.set(e.pointerId, pos(e)); start = pos(e); moved = false; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; lastD = Math.hypot(a.x - b.x, a.y - b.y); } });
  mapCv.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId)) return; const p = pos(e), old = ptrs.get(e.pointerId); ptrs.set(e.pointerId, p);
    if (Math.hypot(p.x - start.x, p.y - start.y) > 6) moved = true;
    if (ptrs.size === 1 && moved) { S.view.cx -= (p.x - old.x) / S.view.scale; S.view.cy += (p.y - old.y) / S.view.scale; gesture(); scheduleMap(); }
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (lastD) { S.view.scale = Math.max(0.006, Math.min(8, S.view.scale * d / lastD)); gesture(); scheduleMap(); } lastD = d; moved = true; }
  });
  const up = (e) => { if (ptrs.size === 1 && !moved) tap(pos(e)); ptrs.delete(e.pointerId); lastD = 0; };
  mapCv.addEventListener('pointerup', up); mapCv.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); });
  mapCv.addEventListener('wheel', (e) => { e.preventDefault(); const f = Math.exp(-e.deltaY * 0.0015); S.view.scale = Math.max(0.006, Math.min(8, S.view.scale * f)); gesture(); scheduleMap(); }, { passive: false });
  // tap a dot to inspect it; tap anywhere else to move the pin there
  function tap(p) {
    const V = S.view, W = mapCv.clientWidth, H = parseFloat(mapCv.style.height) || mapCv.clientHeight;
    if (S.cand && S.vis) {
      let best = -1, bd = 22 * 22;
      for (let i = 0; i < S.cand.n; i++) { const x = (S.cand.x[i] - V.cx) * V.scale + W / 2, y = H / 2 - (S.cand.y[i] - V.cy) * V.scale, d = (x - p.x) ** 2 + (y - p.y) ** 2; if (d < bd) { bd = d; best = i; } }
      if (best >= 0) { select(best); return; }
    }
    const ll = MP.toLL(V.cx + (p.x - W / 2) / V.scale, V.cy - (p.y - H / 2) / V.scale);
    $('preset').selectedIndex = -1; $('mapHint').classList.add('gone'); setCenter(ll[0], ll[1]); setStatus(''); drawMap();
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
  S.sel = i; if (center && i >= 0) flyTo(S.cand.x[i], S.cand.y[i], Math.max(S.view.scale, 0.9));
  renderSpot(); drawTimeline(); drawMap(); drawPano(); renderTop(); draw3D();
}

