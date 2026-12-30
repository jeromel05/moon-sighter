// ---------- 3D scenes: the sky dome over the spot, and Earth with the moon's orbit ----------
// moon drawn with its phase: lit fraction `frac`, bright limb pointing at screen angle `ang`
function drawPhase(c, x, y, r, frac, ang, glow) {
  if (glow) { const g = c.createRadialGradient(x, y, r * 0.6, x, y, r * 3.4); g.addColorStop(0, 'rgba(255,240,200,' + (0.18 + 0.4 * frac).toFixed(2) + ')'); g.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 3.4, 0, 7); c.fill(); }
  c.save(); c.translate(x, y); c.rotate(ang);
  c.fillStyle = '#2c3048'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  const rx = r * Math.abs(1 - 2 * frac);
  c.fillStyle = '#fff4d2'; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
  if (frac >= 0.5) c.ellipse(0, 0, Math.max(0.01, rx), r, 0, Math.PI / 2, 3 * Math.PI / 2, false); else c.ellipse(0, 0, Math.max(0.01, rx), r, 0, Math.PI / 2, -Math.PI / 2, true);
  c.fill(); c.restore();
}
// smoothly shaded sphere rendered per pixel (Earth or moon), lit from world direction `sun`
const sphereCv = { earth: document.createElement('canvas'), moon: document.createElement('canvas') };
function shadeSphere(c, kind, x, y, rpx, sun, cam) {
  const dpr = V3.dpr, R = Math.max(2, rpx * dpr), n = Math.ceil(2 * R) + 2, cv = sphereCv[kind];
  if (cv.width !== n) { cv.width = n; cv.height = n; }
  const g = cv.getContext('2d'), img = g.createImageData(n, n), d = img.data, h = n / 2;
  const ls = [dot3(sun, cam.right), dot3(sun, cam.up), dot3(sun, cam.toCam)]; // sun direction in screen axes
  for (let py = 0; py < n; py++) for (let px = 0; px < n; px++) {
    const nx = (px + 0.5 - h) / R, ny = -(py + 0.5 - h) / R, r2 = nx * nx + ny * ny; if (r2 > 1.04) continue;
    const nz = Math.sqrt(Math.max(0, 1 - r2)), l = nx * ls[0] + ny * ls[1] + nz * ls[2], i = (py * n + px) * 4;
    const edge = clamp01((1 - Math.sqrt(r2)) * R + 0.5), limb = 0.55 + 0.45 * nz;
    let rr, gg, bb;
    if (kind === 'earth') { const day = smooth(-0.12, 0.18, l), lit = (0.35 + 0.65 * clamp01(l)) * limb; rr = 14 + day * (40 * lit + 20); gg = 26 + day * (95 * lit + 30); bb = 52 + day * (170 * lit + 30); }
    else { const day = smooth(-0.04, 0.1, l), lit = (0.55 + 0.45 * clamp01(l)) * limb; rr = 32 + day * 205 * lit; gg = 35 + day * 198 * lit; bb = 52 + day * 172 * lit; }
    d[i] = rr; d[i + 1] = gg; d[i + 2] = bb; d[i + 3] = 255 * edge;
  }
  g.putImageData(img, 0, 0);
  c.drawImage(cv, x - n / 2 / dpr, y - n / 2 / dpr, n / dpr, n / dpr);
}
// One full moon pass (rise to set) for the night starting on date ds: the culmination closest to that midnight.
function moonPass(ds) {
  const [y, m, d] = ds.split('-').map(Number), t0 = Core.localToUTC(y, m, d, 0, 0), step = 600000, n = 48 * 6 + 1, midnight = 24 * 6; // 10-min samples over 48 h from 00:00
  const T = [], A = [], Z = [];
  for (let i = 0; i < n; i++) { const ms = t0 + i * step, p = Astro.moonPos(ms, S.lat, S.lon); T.push(ms); A.push(p.alt); Z.push(p.az); }
  let best = -1; for (let i = 1; i < n - 1; i++) if (A[i] > 0 && A[i] >= A[i - 1] && A[i] > A[i + 1] && (best < 0 || Math.abs(i - midnight) < Math.abs(best - midnight))) best = i;
  if (best < 0) return null;
  let l = best, r = best; while (l > 0 && A[l - 1] > -0.5) l--; while (r < n - 1 && A[r + 1] > -0.5) r++;
  const pts = []; for (let i = l; i <= r; i++) pts.push({ t: T[i], alt: A[i], az: Z[i], dark: Astro.sunPos(T[i], S.lat, S.lon).alt < -6 });
  return { ds, pts, top: pts.reduce((a, b) => (b.alt > a.alt ? b : a)) };
}
// the sun's pass on calendar day ds (sunrise to sunset); every point counts, so `dark` is always true
function sunPass(ds) {
  const [y, m, d] = ds.split('-').map(Number), t0 = Core.localToUTC(y, m, d, 0, 0), pts = [];
  for (let i = 0; i <= 288; i++) { const t = t0 + i * 300000, p = Astro.sunPos(t, S.lat, S.lon); if (p.alt > -0.27) pts.push({ t, alt: p.alt, az: p.az, dark: true }); }
  return pts.length > 1 ? { ds, pts, top: pts.reduce((a, b) => (b.alt > a.alt ? b : a)) } : null;
}
function passFor(ds) {
  const key = S.body + '|' + ds + '|' + S.lat.toFixed(3) + '|' + S.lon.toFixed(3);
  if (!V3.passes.has(key)) { if (V3.passes.size > 90) V3.passes.delete(V3.passes.keys().next().value); V3.passes.set(key, isSun() ? sunPass(ds) : moonPass(ds)); }
  return V3.passes.get(key);
}
// the pass the moon (or sun) is on at time t (rise to set), or the next one if it is below the horizon
function passAt(t) {
  const ds = isSun() ? calDay(t) : nightOf(t), all = [addDays(ds, -1), ds, addDays(ds, 1)].map(passFor).filter(Boolean);
  return all.find((p) => t >= p.pts[0].t && t <= p.pts[p.pts.length - 1].t) || all.filter((p) => p.pts[0].t > t).sort((a, b) => a.pts[0].t - b.pts[0].t)[0] || all[0] || null;
}
function monthPasses() { const a = []; for (let k = 0; k < 28; k += 3) a.push(passFor(addDays(S.date, k))); return a; }
// sky colours (zenith, horizon) following the sun's altitude
const SKY = [[-18, [5, 8, 20], [9, 13, 30]], [-12, [7, 11, 28], [14, 20, 44]], [-6, [12, 19, 46], [36, 42, 82]], [-2, [20, 32, 70], [86, 70, 98]], [1, [30, 52, 102], [140, 112, 112]], [8, [40, 72, 132], [104, 134, 180]], [30, [44, 80, 146], [112, 146, 196]]];
function skyCols(a) {
  if (a <= SKY[0][0]) return [SKY[0][1], SKY[0][2]];
  for (let i = 1; i < SKY.length; i++) if (a <= SKY[i][0]) { const f = (a - SKY[i - 1][0]) / (SKY[i][0] - SKY[i - 1][0]), mix = (p, q) => p.map((v, j) => Math.round(v + (q[j] - v) * f)); return [mix(SKY[i - 1][1], SKY[i][1]), mix(SKY[i - 1][2], SKY[i][2])]; }
  return [SKY[SKY.length - 1][1], SKY[SKY.length - 1][2]];
}
const rgb = (a, al) => 'rgba(' + a[0] + ',' + a[1] + ',' + a[2] + ',' + (al == null ? 1 : al) + ')';
function drawSky(c, W, H, sun) {
  const sc = Math.min(W * 0.4, H * 0.56) * V3.zoom.sky, P = makeProj(W / 2, H * 0.6, sc), cur = passAt(V3.t), month = monthPasses();
  const fade = (d) => 1 - 0.4 * clamp01((d + 0.6) / 1.6); // far side of the dome is dimmer
  // ground disc with compass
  c.beginPath(); for (let a = 0; a <= 360; a += 4) { const q = P(...dome(0, a)); a ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.closePath();
  { const o = P(0, 0, 0), g = c.createRadialGradient(o[0], o[1], 4, o[0], o[1], sc * 1.1); g.addColorStop(0, '#182036'); g.addColorStop(1, '#0b1020'); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(120,135,190,.55)'; c.lineWidth = 1.2; c.stroke(); }
  const labs = [], keep = [], lab = (txt, x, y, col, size, pri, dys) => labs.push({ txt, x, y, col, size, pri, dys });
  for (const [t, a] of [['N', 0], [TX('E', 'O'), 90], ['S', 180], ['W', 270]]) { const q = P(1.12 * Math.sin(a * RADc), 1.12 * Math.cos(a * RADc), 0); lab(t, q[0], q[1] + 4, '#c8cde3', 12, 7); }
  // faint dome grid: 30° and 60° circles and two meridians
  c.strokeStyle = 'rgba(170,180,215,.16)'; c.lineWidth = 1; c.setLineDash([2, 5]);
  for (const al of [30, 60]) { c.beginPath(); for (let a = 0; a <= 360; a += 4) { const q = P(...dome(al, a)); a ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.stroke(); }
  for (const a of [0, 90]) { c.beginPath(); for (let al = 0; al <= 180; al += 4) { const q = P(...dome(al <= 90 ? al : 180 - al, al <= 90 ? a : a + 180)); al ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.stroke(); }
  c.setLineDash([]);
  { const q = P(...dome(30, 140)), q2 = P(...dome(60, 140)); lab('30°', q[0], q[1], 'rgba(170,180,215,.6)', 10, 1); lab('60°', q2[0], q2[1], 'rgba(170,180,215,.6)', 10, 1); }
  // (drawn over the ground disc: seen from above, anything in the sky is in front of the ground)
  // the bright stars a city observer can see, turning with the sky and fading in twilight; figures and names when toggled on
  const night = smooth(-4, -14, sun.alt), sky = (sun.alt < 1 || V3.stars) ? skyNow(V3.t) : null;
  if (sky) {
    const at = (h) => { const ca = Math.cos(h.alt); return P(ca * Math.sin(h.az), ca * Math.cos(h.az), Math.sin(h.alt)); };
    if (V3.stars) {
      c.strokeStyle = 'rgba(150,180,255,' + (0.5 * Math.max(night, 0.45)).toFixed(2) + ')'; c.lineWidth = 1.1;
      for (const k of SKYCAT.con) {
        let n = 0, x = 0, y = 0;
        for (const [a, b] of k.lines) { const ha = sky.s[a], hb = sky.s[b]; if (ha.alt < 0 || hb.alt < 0) continue; const qa = at(ha), qb = at(hb); c.beginPath(); c.moveTo(qa[0], qa[1]); c.lineTo(qb[0], qb[1]); c.stroke(); }
        for (const i of k.mem) if (sky.s[i].alt > 0.05) { const q = at(sky.s[i]); x += q[0]; y += q[1]; n++; }
        if (n) lab(conName(k.name), x / n, y / n + 14, 'rgba(170,195,255,.95)', 11, k.name === 'Southern Cross' ? 4 : 3, [0, -28]); // the south's best-known figure is named first (it sits among Centaurus' stars)
      }
    }
    for (let i = 0; i < SKYCAT.stars.length; i++) {
      const h = sky.s[i]; if (h.alt < 0.02) continue; const q = at(h), st = SKYCAT.stars[i];
      const vis = clamp01((h.margin + 1) / 1.5), al = Math.max(night * (0.2 + 0.8 * vis), V3.stars ? 0.45 : 0) * fade(q[2]);
      if (al < 0.03) continue; const r = 0.7 + Math.max(0, 2.6 - st.m) * 0.45;
      c.fillStyle = 'rgba(232,238,255,' + al.toFixed(2) + ')'; c.beginPath(); c.arc(q[0], q[1], r, 0, 7); c.fill();
    }
    // the fainter stars, only where the sky is dark enough for them (none in a city), and only those that can be seen
    for (let i = 0; i < sky.f.length; i++) {
      const h = sky.f[i]; if (h.alt < 0.02 || h.margin < -0.3) continue; const q = at(h), al = night * clamp01((h.margin + 0.3) / 1.2) * fade(q[2]); if (al < 0.03) continue;
      c.fillStyle = 'rgba(225,232,255,' + al.toFixed(2) + ')'; c.beginPath(); c.arc(q[0], q[1], 0.55 + Math.max(0, 5 - SKYCAT.faint[i].m) * 0.15, 0, 7); c.fill();
    }
    for (const h of sky.p) {
      if (h.alt < 0.02) continue; const q = at(h), vis = clamp01((h.margin + 1) / 1.5);
      const al = Math.max(smooth(1, -8, sun.alt) * (0.25 + 0.75 * vis), V3.stars ? 0.5 : 0) * fade(q[2]); if (al < 0.03) continue;
      c.fillStyle = 'rgba(255,214,140,' + al.toFixed(2) + ')'; c.beginPath(); c.arc(q[0], q[1], 1.6 + Math.max(0, 1 - h.m) * 0.55, 0, 7); c.fill();
      if (V3.stars) lab(plName(h.n), q[0], q[1] - 9, 'rgba(255,214,140,.95)', 11, 4 - 0.1 * h.m, [0, 20, -14, 34]); // brighter planet wins a crowded spot
    }
  }
  // depth-sorted primitives (far first): skyline wall, arcs, sun, moon
  const prims = [], hasSpot = S.sel >= 0 && S.hor && S.cand, hills = !hasSpot && !!TERR.hor;
  if (hasSpot || hills) { // the chosen spot's skyline (with the hills in it), or the hills and mountains around the place
    const hb = hasSpot ? S.horBare : TERR.hor, hl = hasSpot && S.leafNow ? S.horLeaf : null, off = hasSpot ? S.sel * NB : 0;
    for (let a = 0; a < 360; a += 2) {
      let mb = 0, ml = 0; for (let b = a / BIN; b < (a + 2) / BIN; b++) { if (hb[off + b] > mb) mb = hb[off + b]; if (hl && hl[off + b] > ml) ml = hl[off + b]; }
      const quad = (h) => [dome(0, a), dome(0, a + 2.05), dome(h, a + 2.05), dome(h, a)].map((v) => P(...v));
      // a wall faces the spot, so on the camera's side we would see its back: those fade out, leaving only a faint edge
      const front = clamp01((Math.cos((a + 1) * RADc - V3.ang.sky[0]) + 0.1) / 0.5);
      const fillQ = (q, col, top) => { c.beginPath(); q.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.globalAlpha = front; c.fillStyle = col; c.fill(); c.globalAlpha = 0.15 + 0.85 * front; c.strokeStyle = top; c.lineWidth = 1; c.beginPath(); c.moveTo(q[2][0], q[2][1]); c.lineTo(q[3][0], q[3][1]); c.stroke(); c.globalAlpha = 1; };
      if (hl && ml > mb) { const q = quad(ml), f = fade((q[0][2] + q[1][2]) / 2); prims.push({ d: (q[0][2] + q[1][2]) / 2 + 0.001, f: () => fillQ(q, 'rgba(30,86,52,' + (0.82 * f).toFixed(2) + ')', 'rgba(90,170,110,.6)') }); }
      if (mb > 0.3) { const q = quad(mb), f = fade((q[0][2] + q[1][2]) / 2); prims.push({ d: (q[0][2] + q[1][2]) / 2, f: () => fillQ(q, (hills ? 'rgba(58,52,78,' : 'rgba(42,50,84,') + (0.9 * f).toFixed(2) + ')', hills ? 'rgba(150,140,190,.6)' : 'rgba(140,155,210,.55)') }); }
    }
  }
  const hues = (k) => 'hsl(' + (190 + k * 14) + ',55%,64%)';
  let kHi = -1, kLo = -1; month.forEach((ps, k) => { if (!ps) return; if (kHi < 0 || ps.top.alt > month[kHi].top.alt) kHi = k; if (kLo < 0 || ps.top.alt < month[kLo].top.alt) kLo = k; });
  // an arc as depth-sorted segments; styleOf(point, i) -> [colour, dash?] or null to skip
  const arc = (ps, styleOf, w, alpha) => {
    const pts = ps.pts.map((p) => ({ p, q: P(...dome(Math.max(0, p.alt), p.az)) }));
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], st = styleOf(a.p, b.p); if (!st) continue; const d = (a.q[2] + b.q[2]) / 2, al = alpha * fade(d);
      prims.push({ d, f: () => { c.strokeStyle = st[0]; c.lineWidth = w; c.globalAlpha = al; c.setLineDash(st[1] ? [5, 5] : []); c.beginPath(); c.moveTo(a.q[0], a.q[1]); c.lineTo(b.q[0], b.q[1]); c.stroke(); c.globalAlpha = 1; c.setLineDash([]); } });
    }
    return pts;
  };
  month.forEach((ps, k) => {
    if (!ps) return; arc(ps, () => [hues(k)], 1.2, 0.42);
    if ((k === kHi || k === kLo) && !(cur && Math.abs(ps.top.t - cur.top.t) < 1.5 * DAY)) { const tq = P(...dome(ps.top.alt, ps.top.az)); lab(fmtDay(calDay(ps.top.t)) + (k === kHi ? TX(' · highest', ' · am höchsten') : TX(' · lowest', ' · am tiefsten')), tq[0], k === kHi ? tq[1] - 16 : tq[1] - 6, hues(k), 11, 4, k === kHi ? [0, 32, -12] : [0, 18]); }
  });
  if (cur) {
    const seenAt = (p) => (isSun() ? 'rgb(' + sunRGB(p.alt) + ')' : Bd().seen); // the sun's path runs amber to red near the horizon
    // ghosts of the two previous passes, fading, so playback shows the path shifting from night to night
    const seen = new Set([cur.top.t]);
    [[1, 0.34], [2, 0.17]].forEach(([k, al]) => { const ps = passFor(addDays(cur.ds, -k)); if (ps && !seen.has(ps.top.t)) { seen.add(ps.top.t); arc(ps, (p) => [seenAt(p)], 1.6, al); } });
    // current pass: solid where the moon has been, dashed ahead; red where the selected spot's skyline hides it; faint in daylight
    const blocked = (p) => (hasSpot ? p.alt - Bd().disc <= Core.maxHorizon(S.hor, S.sel * NB, p.az) : hills && p.alt - Bd().disc <= terrainAt(p.az));
    const pts = arc(cur, (p) => { const ahead = p.t > V3.t; return [!p.dark ? 'rgba(255,246,214,.7)' : blocked(p) ? '#f0647e' : seenAt(p), ahead]; }, 3, 1);
    pts.forEach(({ p, q }) => { const bp = Core.localParts(p.t); if (bp.mi === 0 && bp.h % 2 === 0 && p.alt > 1.5) lab(two(bp.h) + 'h', q[0], q[1] - 8, '#eef0fa', 11, 6, [0, 20]); });
  }
  if (sun.alt > -1) { const q = P(...dome(Math.max(0, sun.alt), sun.az)), o = P(0, 0, 0); keep.push([q[0] - 9, q[1] - 9, q[0] + 9, q[1] + 9]); prims.push({ d: q[2] - 0.04, f: () => {
    const sc = sunRGB(sun.alt); if (isSun()) { c.strokeStyle = 'rgba(' + sc + ',.45)'; c.setLineDash([3, 4]); c.lineWidth = 1; c.beginPath(); c.moveTo(o[0], o[1]); c.lineTo(q[0], q[1]); c.stroke(); c.setLineDash([]); } const g = c.createRadialGradient(q[0], q[1], 2, q[0], q[1], 26); g.addColorStop(0, 'rgba(' + sc + ',.75)'); g.addColorStop(1, 'rgba(' + sc + ',0)'); c.fillStyle = g; c.beginPath(); c.arc(q[0], q[1], 26, 0, 7); c.fill(); c.fillStyle = 'rgb(' + sc.map((v) => Math.min(255, v + 25)) + ')'; /* the sun itself, reddening as it sets */ c.beginPath(); c.arc(q[0], q[1], 7.5, 0, 7); c.fill(); } }); }
  const mp = Astro.moonPos(V3.t, S.lat, S.lon);
  if (mp.alt > -0.5) {
    const m = dome(Math.max(0, mp.alt), mp.az), q = P(...m), o = P(0, 0, 0);
    // bright limb toward the sun: step from the moon a little along the great circle to the sun
    const s = dome(sun.alt, sun.az), dd = [s[0] - m[0] * dot3(m, s), s[1] - m[1] * dot3(m, s), s[2] - m[2] * dot3(m, s)], dl = Math.hypot(...dd) || 1;
    const q2 = P(m[0] + 0.05 * dd[0] / dl, m[1] + 0.05 * dd[1] / dl, m[2] + 0.05 * dd[2] / dl), ang = Math.atan2(q2[1] - q[1], q2[0] - q[0]), ph = Astro.phase(V3.t);
    prims.push({ d: q[2] - 0.05, f: () => { if (!isSun()) { c.strokeStyle = 'rgba(240,213,140,.4)'; c.setLineDash([3, 4]); c.lineWidth = 1; c.beginPath(); c.moveTo(o[0], o[1]); c.lineTo(q[0], q[1]); c.stroke(); c.setLineDash([]); } drawPhase(c, q[0], q[1], 8.5, ph.frac, ang, true); } });
    keep.push([q[0] - 11, q[1] - 11, q[0] + 11, q[1] + 11]);
    if (ph.frac < 0.04 && !isSun()) lab(TX('new moon: unlit, lost in the sun’s glare', 'Neumond: unbeleuchtet, im Sonnenglanz verloren'), q[0], q[1] + 24, '#eef0fa', 11, 10, [0, -38]);
  }
  prims.sort((a, b) => b.d - a.d).forEach((p) => p.f());
  const o = P(0, 0, 0); c.fillStyle = '#eef0fa'; c.beginPath(); c.arc(o[0], o[1], 3.5, 0, 7); c.fill(); lab(hasSpot ? TX('you', 'hier') : placeName(), o[0], o[1] + 16, '#c8cde3', 10, 8);
  placeLabels(c, labs, keep);
  // caption (rebuilt only when its content can change)
  const capKey = 'sky|' + S.body + '|' + (cur && cur.ds) + '|' + S.date + '|' + S.sel + '|' + S.leafNow;
  if (V3.capKey !== capKey) {
    V3.capKey = capKey;
    // two short lines: when and where it comes up and goes down, and when it is highest (or, near new moon, why it is not seen)
    const last = cur && cur.pts[cur.pts.length - 1], hm = (t) => Core.fmtHM(t), ln = (x) => '<div>' + x + '</div>';
    let l1 = '', l2 = '';
    if (cur) {
      l1 = TX(isSun() ? 'Sunrise ' : 'Rise ', 'Aufgang ') + hm(cur.pts[0].t) + ' ' + compass(cur.pts[0].az) + ' · ' + TX(isSun() ? 'Sunset ' : 'Set ', 'Untergang ') + hm(last.t) + ' ' + compass(last.az);
      // among hills (0.5° or more): when it clears them and sinks behind them, instead of its rise and set
      if (TERR.hor && Math.max(...TERR.hor) >= 0.5) { const clear = cur.pts.filter((p) => p.alt - Bd().disc > terrainAt(p.az)), a = clear[0], b = clear[clear.length - 1];
        l1 = !clear.length ? TX('Hidden by the hills all along', 'Die ganze Zeit hinter den Hügeln') : TX('Over the hills ', 'Über den Hügeln ') + hm(a.t) + ' ' + compass(a.az) + TX(' · behind them ', ' · dahinter ') + hm(b.t) + ' ' + compass(b.az); }
      l2 = TX('Highest ', 'Höchster Stand ') + Math.round(cur.top.alt) + TX('° at ', '° um ') + hm(cur.top.t);
      if (!isSun() && Astro.phase(cur.top.t).frac < 0.08) { // near new moon: invisible unless part of the pass is in a dark sky (a thin crescent before dawn or after dusk)
        const dk = cur.pts.find((p) => p.dark && p.alt > 3);
        l2 = !dk ? TX('New moon: up by day only, not visible', 'Neumond: nur am Tag, nicht sichtbar') : TX('Thin crescent: low in the ', 'Schmale Sichel: tief im ') + compass(dk.az) + (dk.t < cur.top.t ? TX(' before dawn', ' vor Sonnenaufgang') : TX(' after dusk', ' nach Sonnenuntergang'));
      }
    }
    $('v3cap').innerHTML = l1 ? ln(l1) + ln(l2) : '';
  }
}
function getOrbit() {
  if (V3.orbKey !== S.date) {
    const pts = [];
    for (let t = V3.t0 - 15 * DAY; t <= V3.t1 + 15 * DAY; t += 2 * 3600000) { const g = Astro.moonGeo(t), r = g.dist / 406000; pts.push({ t, dec: g.dec, v: [r * Math.cos(g.dec) * Math.cos(g.ra), r * Math.cos(g.dec) * Math.sin(g.ra), r * Math.sin(g.dec)] }); }
    V3.orbKey = S.date; V3.orb = { pts, maxDec: Math.max(...pts.map((p) => Math.abs(p.dec))) / RADc };
  }
  return V3.orb;
}
function drawOrbit(c, W, H) {
  const sc = Math.min(W, H) * 0.4 * V3.zoom.orbit, P = makeProj(W / 2, H / 2, sc), cam = camera(), orb = getOrbit(), Re = 0.12, HALF = 13.66 * DAY;
  const g = Astro.moonGeo(V3.t), sg = Astro.sunGeo(V3.t), r = g.dist / 406000;
  const mv = [r * Math.cos(g.dec) * Math.cos(g.ra), r * Math.cos(g.dec) * Math.sin(g.ra), r * Math.sin(g.dec)];
  const sv = [Math.cos(sg.dec) * Math.cos(sg.ra), Math.cos(sg.dec) * Math.sin(sg.ra), Math.sin(sg.dec)];
  // background stars: fixed directions in space, so they turn when you rotate the view (not with time)
  for (const [ra, de, b] of STARS) {
    const v = [Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)]; if (dot3(v, cam.toCam) > -0.05) continue;
    const x = W / 2 + dot3(v, cam.right) * Math.max(W, H) * 0.75, y = H / 2 - dot3(v, cam.up) * Math.max(W, H) * 0.75; if (x < 0 || y < 0 || x > W || y > H) continue;
    c.fillStyle = 'rgba(220,228,255,' + (b * 0.8).toFixed(2) + ')'; const s = 0.6 + b * 1.2; c.fillRect(x - s / 2, y - s / 2, s, s);
  }
  // sunlight comes from this side
  { const e = P(sv[0] * 1.45, sv[1] * 1.45, sv[2] * 1.45), gr = c.createRadialGradient(e[0], e[1], 0, e[0], e[1], sc * 0.9); gr.addColorStop(0, 'rgba(255,200,100,.16)'); gr.addColorStop(1, 'rgba(255,200,100,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, H); }
  // equator plane with rings
  c.beginPath(); for (let a = 0; a <= 360; a += 4) { const q = P(1.14 * Math.cos(a * RADc), 1.14 * Math.sin(a * RADc), 0); a ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.closePath();
  c.fillStyle = 'rgba(90,110,180,.09)'; c.fill(); c.strokeStyle = 'rgba(140,160,220,.35)'; c.lineWidth = 1; c.stroke();
  c.strokeStyle = 'rgba(140,160,220,.12)'; c.beginPath(); for (let a = 0; a <= 360; a += 4) { const q = P(0.57 * Math.cos(a * RADc), 0.57 * Math.sin(a * RADc), 0); a ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.stroke();
  { const q = P(1.14 * Math.cos(250 * RADc), 1.14 * Math.sin(250 * RADc), 0); label(c, TX('plane of Earth’s equator', 'Ebene des Erdäquators'), q[0], q[1] + 15, 'rgba(170,180,215,.8)', 10); }
  { const b = P(sv[0] * 1.32, sv[1] * 1.32, sv[2] * 1.32), a = P(sv[0] * 0.3, sv[1] * 0.3, sv[2] * 0.3); c.strokeStyle = 'rgba(255,200,90,.5)'; c.setLineDash([5, 5]); c.lineWidth = 1.2; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.setLineDash([]); label(c, TX('☀ sunlight from here', '☀ Sonnenlicht von hier'), b[0], b[1] - 8, '#ffc85a', 11); }
  const prims = [];
  // one orbit centred on the clock: past half faint. Yellow north of the equator, blue south; daily drop lines; arrows show the direction
  const op = orb.pts.filter((p) => Math.abs(p.t - V3.t) <= HALF).map((p) => ({ p, q: P(...p.v) }));
  for (let i = 0; i + 1 < op.length; i++) {
    const a = op[i], b = op[i + 1], col = a.p.dec >= 0 ? '#f0d58c' : '#6fa8ff', past = a.p.t < V3.t, al = (past ? 0.28 : 0.95) * (1 - 0.35 * clamp01((a.q[2] + 1) / 2));
    prims.push({ d: (a.q[2] + b.q[2]) / 2, f: () => { c.strokeStyle = col; c.globalAlpha = al; c.lineWidth = 2.2; c.beginPath(); c.moveTo(a.q[0], a.q[1]); c.lineTo(b.q[0], b.q[1]); c.stroke(); c.globalAlpha = 1; } });
    const hrs = Math.round((a.p.t - V3.t0) / 3600000);
    if (hrs % 24 === 0) { const f = P(a.p.v[0], a.p.v[1], 0); prims.push({ d: a.q[2] + 0.001, f: () => { c.strokeStyle = col; c.globalAlpha = past ? 0.1 : 0.3; c.lineWidth = 1; c.beginPath(); c.moveTo(a.q[0], a.q[1]); c.lineTo(f[0], f[1]); c.stroke(); c.globalAlpha = 1; } }); }
    if (!past && hrs % 48 === 24) { const ang = Math.atan2(b.q[1] - a.q[1], b.q[0] - a.q[0]); prims.push({ d: a.q[2] - 0.002, f: () => { c.save(); c.translate(a.q[0], a.q[1]); c.rotate(ang); c.fillStyle = col; c.globalAlpha = 0.9; c.beginPath(); c.moveTo(5, 0); c.lineTo(-3, -4); c.lineTo(-3, 4); c.closePath(); c.fill(); c.restore(); } }); }
  }
  for (const k of [-7, 7]) { // where the moon was a week ago and will be in a week
    const tt = V3.t + k * DAY, a = op.reduce((x, y) => (Math.abs(y.p.t - tt) < Math.abs(x.p.t - tt) ? y : x), op[0]);
    if (a) prims.push({ d: a.q[2] - 0.01, f: () => label(c, (k > 0 ? TX('in 1 week', 'in 1 Woche') : TX('1 week ago', 'vor 1 Woche')), a.q[0], a.q[1] - 9, k > 0 ? '#dfe3f2' : 'rgba(200,205,227,.6)', 10) });
  }
  // Earth: shaded sphere with atmosphere rim, rotating graticule (equator, Berlin's latitude and meridian) and Berlin
  prims.push({ d: 0, f: () => {
    const o = P(0, 0, 0), rp = Re * sc * o[3];
    const at = c.createRadialGradient(o[0], o[1], rp * 0.95, o[0], o[1], rp * 1.35); at.addColorStop(0, 'rgba(110,170,255,.35)'); at.addColorStop(1, 'rgba(110,170,255,0)'); c.fillStyle = at; c.beginPath(); c.arc(o[0], o[1], rp * 1.35, 0, 7); c.fill();
    shadeSphere(c, 'earth', o[0], o[1], rp, sv, cam);
    const rot = (g.gast + S.lon) * RADc, ph = S.lat * RADc, line = (fn, col) => { c.strokeStyle = col; c.lineWidth = 1; c.beginPath(); let pen = false; for (let i = 0; i <= 72; i++) { const v = fn(i / 72 * 2 * Math.PI); if (dot3(v, cam.toCam) < 0.02) { pen = false; continue; } const q = P(v[0] * Re, v[1] * Re, v[2] * Re); pen ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); pen = true; } c.stroke(); };
    line((u) => [Math.cos(u), Math.sin(u), 0], 'rgba(200,215,255,.45)');
    line((u) => [Math.cos(ph) * Math.cos(u), Math.cos(ph) * Math.sin(u), Math.sin(ph)], 'rgba(255,140,170,.35)');
    line((u) => [Math.cos(u) * Math.cos(rot), Math.cos(u) * Math.sin(rot), Math.sin(u)], 'rgba(255,140,170,.35)');
    const a = P(0, 0, -Re * 1.6), b = P(0, 0, Re * 1.8); c.strokeStyle = 'rgba(200,205,227,.7)'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); label(c, 'N', b[0], b[1] - 4, '#c8cde3', 10);
    const bn = [Math.cos(ph) * Math.cos(rot), Math.cos(ph) * Math.sin(rot), Math.sin(ph)], bq = P(bn[0] * Re, bn[1] * Re, bn[2] * Re), front = dot3(bn, cam.toCam) > 0;
    const up = Astro.moonPos(V3.t, S.lat, S.lon).alt > 0, mq = P(...mv);
    c.strokeStyle = up ? BODY.moon.seen : '#f0647e'; c.globalAlpha = 0.85; c.setLineDash(up ? [] : [4, 4]); c.lineWidth = 1.5; c.beginPath(); c.moveTo(bq[0], bq[1]); c.lineTo(mq[0], mq[1]); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    c.fillStyle = front ? '#ff6b8a' : 'rgba(255,107,138,.4)'; c.beginPath(); c.arc(bq[0], bq[1], 3.5, 0, 7); c.fill(); label(c, placeName(), bq[0] + (bq[0] > o[0] ? 24 : -24), bq[1] + 4, '#eef0fa', 11);
  } });
  // the moon, shaded by the sun (its phase as seen from Earth follows)
  const mq = P(...mv);
  prims.push({ d: mq[2], f: () => { const rp = Math.max(6, 0.068 * sc * mq[3]); shadeSphere(c, 'moon', mq[0], mq[1], rp, sv, cam); label(c, TX('Moon', 'Mond'), mq[0], mq[1] - rp - 6, '#eef0fa', 11); } });
  prims.sort((a, b) => b.d - a.d).forEach((p) => p.f());
  label(c, TX('Not to scale', 'Nicht maßstabsgetreu'), 8, H - 8, 'rgba(170,180,215,.75)', 10, 'left');
  const now = performance.now();
  if (!V3.playing || now - V3.capAt > 300) { // throttle text updates while playing
    V3.capAt = now; V3.capKey = '';
    const dec = g.dec / RADc, mp = Astro.moonPos(V3.t, S.lat, S.lon);
    $('v3cap').innerHTML = '<div>' + TX('The moon is now ', 'Der Mond steht jetzt ') + '<b>' + Math.abs(dec).toFixed(0) + '° ' + (dec >= 0 ? TX('north', 'nördlich') : TX('south', 'südlich')) + '</b>' + TX(' of the equator:', ' des Äquators:') + '</div><div>' + esc(PLACE.name || TX('This place', 'Dieser Ort')) + (Math.abs(S.lat) < TROPIC ? TX(' sees arcs of about the same length all month.', ' sieht den ganzen Monat etwa gleich lange Bögen.') : dec >= 0 === S.lat >= 0 ? TX(' sees high, long arcs.', ' sieht hohe, lange Bögen.') : TX(' sees low, short arcs.', ' sieht flache, kurze Bögen.')) + '</div>';
  }
}
function fit3() { // the canvas fills its box, which takes the height the controls leave on the Sky tab
  const w = cv3.clientWidth || 360, h = cv3.clientHeight || Math.round(Math.min(w, 640) * 0.85), dpr = Math.min(window.devicePixelRatio || 1, 3);
  if (w !== V3.w || h !== V3.h || dpr !== V3.dpr) { cv3.width = Math.round(w * dpr); cv3.height = Math.round(h * dpr); V3.w = w; V3.h = h; V3.dpr = dpr; }
  const c = cv3.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); return { c, W: w, H: h };
}
// The moon north of the equator (yellow) goes high over the northern hemisphere and low over the southern; near the
// equator (under 10°) its arcs hardly change.
const TROPIC = 10;
function legend3() {
  const high = TX('high arcs', 'hohe Bögen'), low = TX('low arcs', 'flache Bögen'), [n, s] = Math.abs(S.lat) < TROPIC ? [TX('north of the equator', 'nördlich des Äquators'), TX('south of it', 'südlich davon')] : S.lat >= 0 ? [high, low] : [low, high];
  $('v3leg').innerHTML = V3.view === 'sky'
    ? '<span><i class="ln ok"></i>' + TX('path', 'Weg') + '</span><span><i class="ln dash ok"></i>' + TX('to come', 'folgt') + '</span><span><i class="ln" style="background:#f0647e"></i>' + TX('hidden', 'verdeckt') + '</span><span><i class="ln day"></i>' + TX('daylight', 'Tageslicht') + '</span>' + '<label><input type="checkbox" id="v3stars"' + (V3.stars ? ' checked' : '') + '> ' + TX('Stars', 'Sterne') + '</label>'
    : '<span><i class="ln"></i>' + n + '</span><span><i class="ln" style="background:#6fa8ff"></i>' + s + '</span><span><i class="ln" style="background:' + BODY.moon.seen + '"></i>' + esc(PLACE.name || TX('This place', 'Dieser Ort')) + TX(' sees it', ' sieht ihn') + '</span>';
  const k = $('v3stars'); if (k) k.onchange = () => { V3.stars = k.checked; draw3D(); };
}
function draw3D() {
  if (!cv3 || !S.date) return;
  if (!V3.t0) setT3(cur3Time());
  const sun = Astro.sunPos(V3.t, S.lat, S.lon);
  if (onTab('sky')) { // the canvas only on its own tab (drawn when the tab opens); the clock line below always follows
    const { c, W, H } = fit3();
    if (V3.view === 'sky') { const [top, hor] = skyCols(sun.alt), gr = c.createLinearGradient(0, 0, 0, H * 0.75); gr.addColorStop(0, rgb(top)); gr.addColorStop(1, rgb(hor)); c.fillStyle = gr; } else c.fillStyle = '#070b1a';
    c.fillRect(0, 0, W, H);
    if (V3.view === 'sky') drawSky(c, W, H, sun); else drawOrbit(c, W, H);
  }
  const mp = Astro.moonPos(V3.t, S.lat, S.lon), bp = Core.localParts(V3.t), ds = bp.y + '-' + two(bp.m) + '-' + two(bp.d);
  const el = $('v3t'); fitClock3(el);
  el.innerHTML = clock3(fmtDay(ds, true), two(bp.h) + ':' + two(bp.mi), isSun() ? (sun.alt > 0 ? TX('sun ', 'Sonne ') + Math.round(sun.alt) + '° ' + compass(sun.az) : TX('sun down', 'Sonne unter'))
    : (mp.alt > 0 ? TX('moon ', 'Mond ') + Math.round(mp.alt) + '° ' + compass(mp.az) : TX('moon down', 'Mond unter')) + (sun.alt > -6 ? (sun.alt > 0 ? TX(' · day', ' · Tag') : TX(' · twilight', ' · Dämmerung')) : ''));
}
const clock3 = (day, hm, what) => '<b>' + day + ' ' + hm + '</b> ' + what;
// The clock line under the slider stays on one line at one size while it plays (a second line would shrink the view):
// its size is fitted once, to the widest text the 30 days shown can give. Each part (day, time, height, direction, dusk)
// is measured in the page's own font and the widest of each put together, since a font's widths are not known ahead.
function fitClock3(el) {
  const key = el.clientWidth + '|' + GER + '|' + isSun() + '|' + V3.t0; if (!el.clientWidth || el._key === key) return;
  el.style.fontSize = '15px'; el.innerHTML = clock3('0', '0', '0');
  const c = (fitClock3.cv = fitClock3.cv || document.createElement('canvas')).getContext('2d'), fnt = (e) => { const s = getComputedStyle(e); return s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily; };
  const fb = fnt(el.querySelector('b')), fn = fnt(el), widest = (arr, f) => { c.font = f; let w = -1, best = ''; for (const t of arr) { const x = c.measureText(t).width; if (x > w) { w = x; best = t; } } return best; };
  const days = [], hms = [], degs = [];
  for (let t = V3.t0; t <= V3.t1; t += DAY) { const p = Core.localParts(t); days.push(fmtDay(p.y + '-' + two(p.m) + '-' + two(p.d), true)); }
  for (let h = 0; h < 24; h++) for (let m = 0; m < 60; m++) hms.push(two(h) + ':' + two(m)); // every minute: playing shows any, and digits differ in width
  for (let a = 1; a <= 90; a++) degs.push(a + '° ');
  const body = isSun() ? TX('sun ', 'Sonne ') : TX('moon ', 'Mond '), up = body + widest(degs, fn) + widest([...Array(16)].map((_, k) => compass(k * 22.5)), fn);
  const what = widest([up, TX('sun down', 'Sonne unter'), TX('moon down', 'Mond unter')], fn) + (isSun() ? '' : widest([TX(' · twilight', ' · Dämmerung'), TX(' · day', ' · Tag')], fn));
  el.innerHTML = clock3(widest(days, fb), widest(hms, fb), what);
  let fs = 15; while (el.scrollWidth > el.clientWidth + 0.5 && fs > 10) { fs -= 0.5; el.style.fontSize = fs + 'px'; }
  el._key = key;
}
// ---- controls ----
function setPlaying(on) {
  V3.playing = on; { const b = $('v3play'); b.firstElementChild.classList.toggle('pause', on); b.lastElementChild.textContent = on ? 'Pause' : TX('Play', 'Start'); }
  if (!on) { draw3D(); return; }
  if (V3.t >= V3.t1 - SLIDE_MS) setT3(V3.t0); // at the end: start over
  let last = performance.now();
  const stepF = (now) => {
    if (!V3.playing) return;
    const dt = Math.min(100, now - last); last = now;
    setT3(V3.t + dt / 1000 * +$('v3speed').value * 3600000); // speed = hours of moon time per second
    draw3D();
    if (V3.t >= V3.t1) { setPlaying(false); return; }
    requestAnimationFrame(stepF);
  };
  requestAnimationFrame(stepF);
}
$('v3slider').max = SPAN_D * DAY / SLIDE_MS;
$('v3play').onclick = () => setPlaying(!V3.playing);
$('v3slider').oninput = () => { range3(); V3.t = V3.t0 + +$('v3slider').value * SLIDE_MS; queue3D(); };
$('v3use').onclick = () => { // make the rest of the page show the night the 3D clock is in
  const t = V3.t, ds = isSun() ? calDay(t) : nightOf(t); setPlaying(false);
  S.date = ds; $('date').value = ds; dateLabel();
  if (S.hor) refreshNight(); else refreshMoon();
  S.tIdx = Math.max(0, Math.min(S.track.n - 1, Math.round((t - S.track.t[0]) / (S.track.stepMin * 60000)))); renderTime();
  showTab('map'); $('moonCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  setT3(t); draw3D();
};
// the two views: the sky from here, and Earth and the moon's orbit
function setView3(v) {
  V3.view = v; V3.capKey = '';
  document.querySelectorAll('.chip[data-v]').forEach((x) => x.classList.toggle('on', x.dataset.v === v));
  legend3(); draw3D();
}
document.querySelectorAll('.chip[data-v]').forEach((b) => b.onclick = () => setView3(b.dataset.v));
if (window.ResizeObserver) new ResizeObserver(() => { if (onTab('sky')) queue3D(); }).observe($('v3box')); // the controls under it can change height
$('v3reset').onclick = () => { // ease the camera back to its default angle and zoom
  const v = V3.view, a0 = V3.ang[v].slice(), z0 = V3.zoom[v], a1 = V3D[v], t0 = performance.now(), id = ++V3.easeId;
  let dy = a1[0] - a0[0]; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); // shortest way round
  const stepF = (now) => { if (id !== V3.easeId) return; const f = smooth(0, 1, (now - t0) / 450); V3.ang[v] = [a0[0] + dy * f, a0[1] + (a1[1] - a0[1]) * f]; V3.zoom[v] = z0 + (1 - z0) * f; draw3D(); if (f < 1) requestAnimationFrame(stepF); };
  requestAnimationFrame(stepF);
};
(function () { // drag to turn and tilt, pinch or scroll to zoom (the tab does not scroll, so a finger always turns the view)
  const ptrs = new Map(); let pinch = 0, start = null;
  cv3.addEventListener('pointerdown', (e) => { V3.easeId++; /* a finger ends the ease back */ capture(cv3, e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); start = ptrs.size === 1 ? { x: e.clientX, y: e.clientY } : null; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } cv3.style.cursor = 'grabbing'; });
  cv3.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId)) return; const old = ptrs.get(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 1) {
      if (!start) return; // a finger left over from a pinch
      const a = V3.ang[V3.view]; a[0] -= (e.clientX - old[0]) * 0.009; a[1] = Math.max(V3.view === 'sky' ? 0.02 : -1.4, Math.min(1.45, a[1] + (e.clientY - old[1]) * 0.007));
    } else if (ptrs.size === 2) { // pinch to zoom; both fingers up or down together tilt too
      const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) V3.zoom[V3.view] = Math.max(0.6, Math.min(3, V3.zoom[V3.view] * d / pinch)); pinch = d;
      const an = V3.ang[V3.view]; an[1] = Math.max(V3.view === 'sky' ? 0.02 : -1.4, Math.min(1.45, an[1] + (e.clientY - old[1]) * 0.0035));
    }
    queue3D();
  });
  const end = (e) => { ptrs.delete(e.pointerId); pinch = 0; start = null; if (!ptrs.size) cv3.style.cursor = 'grab'; };
  cv3.addEventListener('pointerup', end); cv3.addEventListener('pointercancel', end);
  cv3.addEventListener('wheel', (e) => { e.preventDefault(); V3.easeId++; V3.zoom[V3.view] = Math.max(0.6, Math.min(3, V3.zoom[V3.view] * Math.exp(-e.deltaY * 0.0015))); queue3D(); }, { passive: false });
})();
legend3();

