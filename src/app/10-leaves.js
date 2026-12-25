// ---------- trees in leaf, for the skyline pictures ----------
// What is known of a tree is its height and the width of its crown, so its shape against the sky is a plain block. Here it
// is filled with leaves: a tile of foliage with gaps, through which the sky, the glow and the disc behind it show, and a
// round crown with an outline of clumps in place of ruled lines. Everything stands at its own azimuth and height, so the
// leaves stay put as the view turns with the time. The outline strays from the real one by some six degrees at most (at a
// crown's corners); what is hidden and when is worked out from the skyline itself, never from the picture.
// tiles: the foliage; strips: the leaves all around the last spots drawn (made once, so a drag of the time stays quick)
const LEAF_TILE = 30, LEAF_R = 13, LEAVES = { tiles: new Map(), strips: new Map(), cv: document.createElement('canvas') }; // (degrees: a tile across, a whole number of them goes around the horizon; the round of a crown's corner)
// numbers that look random but are the same every time
function leafRnd(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// the tile at so many device pixels per degree, by day or by night; it repeats without a seam: clumps of leaves, lit from
// above, the lower ones over the upper ones, and between them the gaps
function leafTile(ppd, sun) {
  const T = Math.max(16, Math.round(LEAF_TILE * ppd)), key = T + (sun ? 'd' : 'n'); if (LEAVES.tiles.has(key)) return LEAVES.tiles.get(key);
  if (LEAVES.tiles.size > 5) LEAVES.tiles.clear();
  const cv = document.createElement('canvas'), c = sizeCanvas(cv, T, T), u = T / LEAF_TILE, rnd = leafRnd(11), N = 11, cell = T / N;
  const wrap = (x, y, r, draw) => { for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) if (x + dx > -r && x + dx < T + r && y + dy > -r && y + dy < T + r) draw(x + dx, y + dy); };
  const ramp = sun ? ['#1c3b30', '#23493a', '#2d5b42', '#3a6f4a', '#4d8653', '#6b9f60'] : ['#0a1a18', '#0d221d', '#112b24', '#17372c', '#1f4636', '#2b5843'];
  for (let j = 0; j < 420; j++) { const x = rnd() * T, y = rnd() * T, l = (0.7 + 0.7 * rnd()) * u, t = rnd() * 3.142; c.globalAlpha = 0.4; c.fillStyle = ramp[1 + (j & 1)]; wrap(x, y, l, (X, Y) => { c.beginPath(); c.ellipse(X, Y, l, l * 0.6, t, 0, 7); c.fill(); }); } // (leaves deeper in, seen through the gaps: the light comes through them, too)
  for (let j = 0; j < N * N; j++) {
    const x = (j % N + 0.5 + (rnd() - 0.5) * 1.1) * cell, y = (Math.floor(j / N) + 0.5 + (rnd() - 0.5) * 1.1) * cell, r = (1.35 + 0.95 * rnd()) * u;
    c.globalAlpha = 0.9; c.fillStyle = ramp[0]; wrap(x, y, r, (X, Y) => { c.beginPath(); c.arc(X, Y, r * 0.8, 0, 7); c.fill(); });
    for (let q = 0; q < 28; q++) {
      const a = rnd() * 6.283, d = Math.sqrt(rnd()) * r, dx = Math.cos(a) * d, dy = Math.sin(a) * d, l = (0.34 + 0.3 * rnd()) * u, t = rnd() * 3.142, lit = 0.42 - 0.42 * dy / r - 0.12 * dx / r + (rnd() - 0.5) * 0.4;
      c.globalAlpha = 0.88; c.fillStyle = ramp[Math.max(0, Math.min(5, Math.floor(lit * 6)))]; wrap(x + dx, y + dy, l, (X, Y) => { c.beginPath(); c.ellipse(X, Y, l, l * 0.55, t, 0, 7); c.fill(); });
    }
  }
  LEAVES.tiles.set(key, cv); return cv;
}
// The leaves all around a spot, as wide as the whole horizon. hs: the height of the skyline in each azimuth bin, on: where
// that is leaves (0 or 1); ppx, ppy: device pixels per degree; h, y0: the strip's height and the horizon's y in it.
function leafStrip(hs, on, ppx, ppy, h, y0, sun) {
  let sum = 0; for (let q = 0; q < NB; q++) sum = (Math.imul(sum, 31) + Math.round(hs[q] * 100) * 2 + on[q]) | 0;
  const W = Math.round(360 * ppx), key = [sum, W, ppy.toFixed(3), h, y0, sun].join(); if (LEAVES.strips.has(key)) return LEAVES.strips.get(key);
  if (LEAVES.strips.size > 1) LEAVES.strips.delete(LEAVES.strips.keys().next().value); // (one for the chart, one for the picture to share)
  const B = (q) => ((q % NB) + NB) % NB, m = Math.round(LEAF_R / BIN), out = new Float32Array(NB);
  for (let q = 0; q < NB; q++) {
    if (!on[q]) { out[q] = -1; continue; }
    // rounded toward whatever is lower beside it, as far as the crown is wide: a narrow one becomes a dome
    let a = 1, b = 1; while (a < 2 * m && hs[B(q - a)] > hs[q] - 1) a++; while (b < 2 * m && hs[B(q + b)] > hs[q] - 1) b++; const wide = (a + b - 1) * BIN / 2; let cut = 0;
    for (let t = -m; t <= m; t++) { const r = Math.min(LEAF_R, wide, hs[q] - hs[B(q + t)]), d = (Math.abs(t) - 0.5) * BIN; if (t && d < r) cut = Math.max(cut, r - Math.sqrt(r * r - (r - d) * (r - d))); }
    // its top in lobes, some 6° wide
    const z = Math.floor(q / 12), w = 2 * (q / 12 - z) - 1; out[q] = Math.max(0, hs[q] - cut - 1.5 * (1 - Math.sqrt(1 - 0.92 * w * w)) - 0.9 * leafRnd(z + 5)());
  }
  const cv = document.createElement('canvas'), o = sizeCanvas(cv, W, h), px = W / 360, X = (q) => (q + 0.5) * BIN * px, Y = (a) => y0 - a * ppy, at = (q) => out[B(q)], E = 8; // (E: some bins over the seam at north)
  // the inside, a little in from the outline, and the clumps along it, down the sides too
  o.beginPath(); o.moveTo(X(-E), h);
  for (let q = -E; q < NB + E; q++) { const v = Math.min(at(q - 2), at(q), at(q + 2)); o.lineTo(X(q), v < 0 ? h : Y(Math.max(0, v - 1.2))); } o.lineTo(X(NB + E), h); o.closePath();
  const clump = (q, a, side, seed) => { const r = 0.6 + 0.85 * leafRnd(seed)(), x = X(q) + side * r * 0.7 * px, y = Y(a - (side ? 0 : r * 0.75)); o.moveTo(x + r * px, y); o.arc(x, y, r * px, 0, 7); };
  for (let q = -E; q < NB + E; q++) {
    const v = at(q), g = at(q + 1), id = B(q); if (v >= 0 && id % 2 === 0) clump(q, v, 0, id);
    if (Math.abs(g - v) > 1.2) for (let a = Math.max(0, Math.min(v, g)) + 0.5, s = 1; a < Math.max(v, g) - 1; a += 1, s++) clump(v > g ? q : q + 1, a, v > g ? -1 : 1, id * 131 + s);
  }
  const tile = leafTile(px, sun), p = o.createPattern(tile, 'repeat'), f = LEAF_TILE * px / tile.width; p.setTransform(new DOMMatrix([f, 0, 0, f, 0, y0]));
  o.save(); o.clip(); o.fillStyle = p; o.fillRect(0, 0, W, h); o.restore();
  o.globalCompositeOperation = 'source-atop'; const g = o.createLinearGradient(0, Y(40), 0, y0); g.addColorStop(0, 'rgba(4,10,16,0)'); g.addColorStop(1, sun ? 'rgba(12,26,34,.5)' : 'rgba(3,6,14,.6)'); o.fillStyle = g; o.fillRect(0, 0, W, h); // darker toward the ground
  LEAVES.strips.set(key, cv); return cv;
}
// The leaves of skyline(): between the horizon with the trees (leafH, degrees at an azimuth) and the one without (bareH).
// v: as there; dark: 0 by day to 1 in the night (sun mode); body: where the moon or sun stands { x, y, R: the reach of its glow }, or null: it lights the leaves around it.
function drawLeaves(c, v, leafH, bareH, sun, dark, body) {
  const { W, H, base, az0, px, py } = v, hs = new Float32Array(NB), on = new Uint8Array(NB); let any = false;
  for (let q = 0; q < NB; q++) { const az = (q + 0.5) * BIN, l = leafH(az), b = bareH(az); on[q] = l > b + 0.3 ? 1 : 0; hs[q] = on[q] ? l : b; any = any || !!on[q]; } if (!any) return;
  const dpr = c.getTransform().a, w = Math.round(W * dpr), h = Math.round(base * dpr), strip = leafStrip(hs, on, px * dpr, py * dpr, h, base * dpr, sun), x0 = -Math.round(((az0 % 360) + 360) % 360 * strip.width / 360);
  const o = sizeCanvas(LEAVES.cv, w, h); o.drawImage(strip, x0, 0); if (x0 + strip.width < w) o.drawImage(strip, x0 + strip.width, 0);
  if (dark) { o.globalCompositeOperation = 'source-atop'; o.fillStyle = 'rgba(5,10,22,' + (0.78 * dark).toFixed(2) + ')'; o.fillRect(0, 0, w, h); }
  if (body) { // on the leaves only: the light coming through around the body
    const R = body.R * 1.6 * dpr, x = body.x * dpr, y = body.y * dpr, l = o.createRadialGradient(x, y, 0, x, y, R); l.addColorStop(0, sun ? 'rgba(255,224,110,.72)' : 'rgba(226,232,190,.45)'); l.addColorStop(0.4, sun ? 'rgba(206,206,90,.34)' : 'rgba(170,196,170,.16)'); l.addColorStop(1, 'rgba(180,200,100,0)');
    o.globalCompositeOperation = 'source-atop'; o.fillStyle = l; o.fillRect(x - R, y - R, 2 * R, 2 * R);
  }
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(LEAVES.cv, 0, 0); c.restore();
}
