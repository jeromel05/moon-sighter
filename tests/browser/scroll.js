// Scrolling the map: its pictures reach beyond the screen and the next ones are drawn before they run out (09-map.js), so no
// empty strip comes in at the edge, also on a slow phone; and what is there once it rests is
// exactly what a fresh drawing gives.
const L = require('./lib');
// swipes of dx, dy px in ms each, one after the other, a pointer event per frame; the share of the screen (%, over
// all frames) that had no picture of the streets, of the light or of the names, and the longest time between two frames
const swipe = (list, ms = 220, rest = 120) => `const mv = document.getElementById('map'), r = mv.getBoundingClientRect(), W = r.width, H = r.height, frame = () => new Promise((q) => requestAnimationFrame(q)), P = () => (__ev.pics ? __ev.pics() : null);
  const fire = (type, x, y) => mv.dispatchEvent(new PointerEvent(type, { clientX: r.left + x, clientY: r.top + y, pointerType: 'touch', pointerId: 1, isPrimary: true, bubbles: true }));
  const o = { frames: 0, base: 0, light: 0, names: 0, gap: 0 }; let last = 0;
  const look = (t) => { if (last) o.gap = Math.max(o.gap, Math.round(t - last)); last = t; o.frames++; const p = P(); if (!p) return; for (const k of ['base', 'light', 'names']) { const L = p[k], V = __S.view; if (!L) continue; const q = V.scale / L.scale, side = (w, S, d) => Math.max(0, Math.min(S / 2, d + w * q / 2) - Math.max(-S / 2, d - w * q / 2)) / S; o[k] += 100 * (1 - side(L.W, W, (L.cx - V.cx) * V.scale) * side(L.H, H, (V.cy - L.cy) * V.scale)); } };
  for (const [dx, dy] of ${JSON.stringify(list)}) {
    const x0 = W / 2 - dx / 2, y0 = H / 2 - dy / 2, t0 = performance.now(); fire('pointerdown', x0, y0);
    for (let f = 0; f < 1;) { const t = await frame(); f = Math.min(1, (performance.now() - t0) / ${ms}); fire('pointermove', x0 + dx * f, y0 + dy * f); await 0; look(t); }
    fire('pointerup', x0 + dx, y0 + dy); const t1 = performance.now(); while (performance.now() - t1 < ${rest}) look(await frame());
  }
  for (const k of ['base', 'light', 'names']) o[k] = Math.round(10 * o[k] / o.frames) / 10; o`;
const calm = { wait: '(() => { const p = __ev.pics(); return !p.gestureOn && !p.ahead.p && !p.stale(80) && !/waiting|growing/.test(__ev.grow.state); })()', label: 'at rest, with a margin around the screen', ms: 60000 };
// (hardly anything where there is a graphics chip; a slow test computer without one is late by a strip. With nothing drawn
// ahead it is about nine tenths over quick swipes)
const covered = (v) => (v.frames > 10 && v.base <= 50 && v.light <= 50) || v;
// The map as it is now against a fresh drawing: how many values differ by more than a little. The browser smooths some edges
// a little differently each time, so it is held against the same map one pixel off. Moved by a multiple of 2 px first (a picture
// is never put between two pixels, and the light is worked out on a grid of 2 px), and without the outermost 8 px, where a fresh one lacks what starts beyond the edge.
const same = { eval: `const cv = document.getElementById('map'), d = cv.width / cv.clientWidth, V = __S.view, p = __ev.pics().base, on = (a, b) => b + Math.round((a - b) * V.scale / 2) * 2 / V.scale; V.cx = on(V.cx, p.cx); V.cy = on(V.cy, p.cy);
  const e = Math.round(8 * d), w = cv.width - 2 * e, h = cv.height - 2 * e, shot = () => cv.getContext('2d').getImageData(e, e, w, h).data, unlike = (a, b, q) => { let n = 0; for (let i = 0; i < a.length - q; i++) if (Math.abs(a[i + q] - b[i]) > 12) n++; return n; };
  __ev.drawMap(); const kept = __ev.pics().base === p, a = shot(); __ev.afresh(); const b = shot(); [kept, unlike(a, b, 0), unlike(a, b, 4)]`, label: 'as a fresh drawing', expect: (v) => (v[0] && v[1] < v[2] / 10) || v };
const west = [[260, 0], [260, 0], [260, 0]], round = [[-240, 60], [-240, -160], [0, -260], [200, -200], [220, 100], [60, 260]];
module.exports = [
  { cdp: 'Emulation.setCPUThrottlingRate', params: { rate: process.env.CI ? 1 : 2 } }, // (GitHub's computers are slow enough)
  ...L.ready, calm,
  { eval: swipe(west), label: 'swipes before a search', expect: covered }, calm, same,
  L.pin(52.4990, 13.4177), ...L.search, { sleep: 800 }, calm, same, calm,
  { eval: swipe(west.concat(round)), label: 'swipes over the results', expect: covered }, calm, { shot: 'after', viewport: true }, same,
  // back over the results, with time to stop in between
  { eval: "__ev.select(__S.cand.n >> 1); 1" }, calm, { eval: swipe(round, 220, 450), label: 'swipes with a stop after each', expect: covered }, calm,
  // a glide that zooms (to a place typed in): sharp again soon after it (it takes half a second itself)
  { eval: "__S.view.scale *= 0.5; __ev.drawMap(); 1" }, calm, { eval: "const V = __S.view, s0 = V.scale, t0 = performance.now(), frame = () => new Promise((r) => requestAnimationFrame(r)); document.getElementById('latlon').value = '52.4990, 13.4177'; document.getElementById('latlon').onchange(); let end = 0; for (;;) { await frame(); const p = __ev.pics(), t = performance.now() - t0; if (!end && t > 480 && V.scale !== s0) { const s = V.scale; await frame(); if (V.scale === s) end = t; } if (end && !p.gestureOn) break; if (t > 8000) break; } Math.round(performance.now() - t0 - end)", label: 'ms until sharp after a glide', expect: (v) => v < 2500 || v }, calm,
  // close in, and a time chosen after it: the light is that of the new time
  { eval: "__S.view.scale *= 2.2; __ev.drawMap(); 1" }, calm, { eval: swipe(round), label: 'swipes close in', expect: covered },
  calm, // a step of the timeline draws the light of the screen only; the rest of it follows once the time rests, and is as complete
  { eval: "const key = (k) => document.getElementById('tl').dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); key('PageDown'); await new Promise((r) => setTimeout(r, 30)); const p = __ev.pics().light; [!!p && !!p.part, p && p.P > 0]", label: 'a time step: the light on the screen only', expect: (v) => (v[0] && v[1]) || v }, same, calm,
  { eval: "document.getElementById('tl').dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp', bubbles: true })); 1" }, calm, { eval: "!__ev.pics().light.part", label: 'then all of it', expect: (v) => v }, same,
  // one way and back without a stop: no name half written (what is in the names' picture lies where whole names are known to be)
  { eval: "__S.view.scale = 0.16; __ev.drawMap(); 1" }, calm,
  { eval: `const mv = document.getElementById('map'), r = mv.getBoundingClientRect(), W = r.width, H = r.height, fire = (type, x, y) => mv.dispatchEvent(new PointerEvent(type, { clientX: r.left + x, clientY: r.top + y, pointerType: 'touch', pointerId: 1, isPrimary: true, bubbles: true }));
    const o = { pictures: 0, cut: 0, stray: 0 }, seen = new Set(); let x = W / 2, y = H / 2; fire('pointerdown', x, y);
    const check = () => { const N = __ev.pics().names; if (seen.has(N.key + N.cx + N.cy)) return; seen.add(N.key + N.cx + N.cy); o.pictures++; const P = N.pad, d = N.cv.width / (W + 2 * P);
      for (const e of N.st.said) if (e.quads.some((q) => q.some((v) => v[0] < -P || v[0] > W + P || v[1] < -P || v[1] > H + P))) o.cut++;
      const t = document.createElement('canvas'); t.width = N.cv.width; t.height = N.cv.height; const c = t.getContext('2d'); c.drawImage(N.cv, 0, 0); c.setTransform(d, 0, 0, d, P * d, P * d); c.globalCompositeOperation = 'destination-out'; c.lineWidth = 5; for (const e of N.st.said) for (const q of e.quads) { c.beginPath(); q.forEach((v, k) => (k ? c.lineTo(...v) : c.moveTo(...v))); c.closePath(); c.fill(); c.stroke(); }
      const a = c.getImageData(0, 0, t.width, t.height).data; let n = 0; for (let i = 3; i < a.length; i += 4) if (a[i] > 60) n++; if (n > 30) o.stray += n; };
    for (const [dx, dy] of [[-420, 0], [420, 60], [-300, -260], [260, 300], [-380, 40]]) { const x0 = x, y0 = y; for (let k = 1; k <= 24; k++) { x = x0 + dx * k / 24; y = y0 + dy * k / 24; fire('pointermove', x, y); await new Promise((q) => requestAnimationFrame(q)); check(); } }
    fire('pointerup', x, y); o`, label: 'one way and back: no name cut off', expect: (v) => (v.pictures >= 4 && v.cut === 0 && v.stray === 0) || v },
  L.noErrors
];
