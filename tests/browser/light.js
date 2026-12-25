// The light on the map keeps what the time does not change (the spot nearest to each cell, the parks' weights, the
// buildings) from one step of the timeline to the next: every step must look the same as one drawn from scratch.
const L = require('./lib');
const pixels = "const cv = document.getElementById('map'), shot = () => cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; const chip = (m) => document.querySelector('.chip[data-mode=' + m + ']').click(); const at = (k) => { __S.tIdx = k; chip('now'); return shot(); };"
  + " const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 3) n++; return n / a.length; };";
// a step drawn with what was kept, against the same step just after another view (a hair away: 0.1 mm), so that all is worked out again
const same = (label) => ({ label, expect: (v) => (v[0] === 0 && v[1] === 0 && v[2] > 0.002) || v,
  eval: pixels + " const V = __S.view; at(40); const kept = at(75), other = at(150); const anew = (k) => { V.cx += 1e-4; at(100); V.cx -= 1e-4; return at(k); }, new150 = anew(150), new75 = anew(75); [diff(kept, new75), diff(other, new150), diff(kept, other)]" });
module.exports = [
  ...L.ready, ...L.search, same('steps of the timeline: as drawn from scratch'),
  { eval: "document.getElementById('zoomIn') && document.getElementById('zoomIn').click(); __S.view.scale *= 1.8; 1" }, same('zoomed in'),
  L.pin(52.4735, 13.4030), ...L.search, { eval: "__S.cand.n", label: 'spots at Tempelhofer Feld', expect: (v) => v > 100 || v }, same('a big park, after a new search'),
  // the rim of the map is as bright as the rest of a lit area (the soft edge must not darken it)
  { eval: pixels + " const V = __S.view; V.scale *= 4; at(75); const d = shot(), W = cv.width, H = cv.height, col = (x) => { let s = 0; for (let y = H * 0.3 | 0; y < H * 0.7; y++) s += d[4 * (y * W + x) + 1]; return s; }; V.scale /= 4; [col(0) / col(12), col(W - 1) / col(W - 13)]", label: 'the rim of the map', expect: (v) => v.every((r) => r > 0.93 && r < 1.07) || v },
  L.noErrors
];
