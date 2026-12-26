// The chart on the spot card: the skyline toward the moon (or sun), drawn as in the picture to share. It is centred on the
// body and turns with the time; a body behind the buildings shows as a red ring; below the horizon there is no body.
const L = require('./lib');
// the colour in the middle of the body, and whether the ring around it is red
const look = "(() => { const cv = document.getElementById('pano'), c = cv.getContext('2d'), d = cv.width / cv.clientWidth, W = cv.clientWidth, H = cv.clientHeight, tr = __S.track, k = __S.tIdx, base = H - 28, px = W / Math.max(120, Math.min(240, W / 2.7)), py = Math.min(px, (base - 26) / Math.max(1, ...tr.alt)), y = base - tr.alt[k] * py; " +
  "const at = (x, y) => [...c.getImageData(Math.round(x * d), Math.round(y * d), 1, 1).data].slice(0, 3); return { mid: at(W / 2, y), ring: at(W / 2, y - 9.2), low: at(W / 2, H - 1), alt: tr.alt[k], clear: __S.vis.clr[__S.sel * tr.n + k] > 0 }; })()";
// the first step at which the chosen spot sees it (1), or it is up but hidden (0), at least 12° high; -1: below the horizon
const go = (what) => "const tr = __S.track, up = (k) => __S.vis.clr[__S.sel * tr.n + k] > 0; let k = -1; for (let q = 0; q < tr.n && k < 0; q++) if (" + (what < 0 ? 'tr.alt[q] < -2' : 'tr.alt[q] > 12 && up(q) === ' + !!what) + ") k = q; if (k >= 0) { __S.tIdx = k - 1; document.getElementById('tl').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); } const v = k < 0 ? null : " + look + "; v";
const pale = (p) => p[0] > 235 && p[1] > 200 && p[2] > 90, red = (p) => p[0] > 170 && p[0] > p[1] + 60 && p[0] > p[2] + 40;
const seen = { eval: go(1), label: 'in view: the body in the middle, at its height', expect: (v) => (v && v.clear && pale(v.mid)) || JSON.stringify(v) };
// a spot that sees it for part of the time it is up, not all of it
const spot = { eval: "const n = __S.track.n, C = __S.cand; let b = -1; for (let i = 0; i < C.n && b < 0; i++) { let y = 0, h = 0; for (let k = 0; k < n; k++) if (__S.track.alt[k] > 12) { if (__S.vis.clr[i * n + k] > 0) y++; else h++; } if (y > 20 && h > 20) b = i; } __ev.select(b); await new Promise((r) => setTimeout(r, 300)); b", label: 'a spot with buildings in the way', expect: (v) => v >= 0 };
module.exports = [
  ...L.ready, ...L.search,
  spot,
  seen,
  { eval: go(0), label: 'hidden: a red ring, not the bright disc', expect: (v) => (v && !v.clear && red(v.ring) && !pale(v.mid)) || JSON.stringify(v) },
  { shot: 'hidden' },
  L.setDate('2026-11-14'), { sleep: 300 }, { eval: go(-1), label: 'below the horizon: no body, ground at the bottom', expect: (v) => (v && !pale(v.mid) && Math.max(...v.low) < 60) || JSON.stringify(v) },
  { eval: "document.querySelector('#bodySeg [data-b=sun]').click(); 1" }, L.setDate('2026-06-21'), { sleep: 300 }, spot, seen,
  // trees in leaf: leaves in many shades with the sky between them, not a plain block; the sun behind them shines through
  { eval: "const tr = __S.track, n = tr.n, NB = Core.NB, C = __S.cand; let b = -1, kk = -1; for (let i = 0; i < C.n && b < 0; i++) for (let k = 0; k < n && b < 0; k += 6) if (tr.alt[k] > 25 && !(__S.vis.clr[i * n + k] > 0) && tr.alt[k] - 8 > Core.maxHorizon(__S.horBare, i * NB, tr.az[k])) { b = i; kk = k; } if (b >= 0) { __ev.select(b); __S.tIdx = kk - 1; document.getElementById('tl').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await new Promise((r) => setTimeout(r, 300)); } " +
    "const cv = document.getElementById('pano'), c = cv.getContext('2d'), d = cv.width / cv.clientWidth, W = cv.clientWidth, base = cv.clientHeight - 28, px = W / Math.max(120, Math.min(240, W / 2.7)), y = base - tr.alt[kk] * Math.min(px, (base - 26) / Math.max(1, ...tr.alt)); const a = c.getImageData(Math.round((W / 2 - 7) * d), Math.round((y - 7) * d), Math.round(14 * d), Math.round(14 * d)).data; const s = new Set(); let lit = 0; for (let j = 0; j < a.length; j += 4) { s.add((a[j] >> 3) + ',' + (a[j + 1] >> 3)); if (a[j] > 200 && a[j + 1] > 170) lit++; } [b, s.size, lit]", label: 'the sun behind leaves: shades, and light coming through', expect: (v) => (v[0] >= 0 && v[1] > 25 && v[2] > 3) || v },
  { shot: 'leaves' },
  // long after sunset the sky is dark, not an evening sky
  { eval: "const tr = __S.track; __S.tIdx = 0; document.getElementById('tl').dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true })); await new Promise((r) => setTimeout(r, 200)); let k = tr.n - 1; const cv = document.getElementById('pano'), p = [...cv.getContext('2d').getImageData(cv.width >> 1, 3, 1, 1).data]; const g = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height - 40).data; let top = 0; for (let q = 0; q < g.length; q += 40) top = Math.max(top, g[q + 1] - g[q + 2]); [Math.round(tr.alt[__S.tIdx]), p[0], p[1], p[2], top]", label: 'after sunset: a dark sky, and no bright green', expect: (v) => (v[0] < -2 && v[3] < 100 && v[4] < 20) || v },
  // the legend lies on the map, clear of the credit and the edges, also a long one in German
  { eval: "localStorage.setItem('moonspots-lang', 'de'); window.__old = 1; location.reload(); 1" }, { wait: '!window.__old && window.__S && __S.ready', label: 'reloaded in German' }, ...L.search,
  { eval: "const r = (i) => document.getElementById(i).getBoundingClientRect(); const out = []; for (const m of ['now', 'total', 'sunset']) { document.querySelector('.chip[data-mode=' + m + ']').click(); await new Promise((q) => setTimeout(q, 200)); const a = r('legend'), b = r('osmc'), c = r('map'); out.push(a.width > 40 && a.left >= c.left && a.right <= c.right && a.bottom <= c.bottom && a.bottom <= b.top && b.height < 14 && b.right <= c.right - 8 && c.bottom - b.bottom < 8); } out", label: 'the credit small in the corner, the legend above it', expect: (v) => v.every(Boolean) || v },
  L.noErrors
];
