// The main flow on a phone: first screen, tap the map to move the pin, search, results, tap a spot.
const L = require('./lib');
const tap = (x, y) => ({ touch: [{ type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }, { type: 'touchEnd', touchPoints: [] }] });
module.exports = [
  ...L.ready,
  { eval: "document.getElementById('go').textContent", label: 'search button', expect: (v) => v === 'Find moon spots here' },
  { eval: "document.getElementById('dateLabel').textContent", label: 'date', expect: (v) => v === 'Tonight' },
  { eval: "document.getElementById('moonSum').textContent", label: 'moon summary', expect: (v) => /moon|crescent|quarter|gibbous/i.test(v) },
  { eval: "document.getElementById('tNow').textContent", label: 'time line', expect: (v) => /^\d\d:\d\d /.test(v) },
  { eval: "document.getElementById('dataInfo').textContent", label: 'map data', expect: (v) => v.startsWith('Built in: ') },
  { shot: 'first', viewport: true },
  // a real finger tap on the map, right of the pin, moves the pin there
  { eval: "window.__before = document.getElementById('latlon').value; 1" },
  tap(240, 260), { sleep: 300 }, // (below the search field)
  { eval: "[document.getElementById('latlon').value !== window.__before, document.getElementById('mapHint').classList.contains('gone')]", label: 'tap moves the pin', expect: (v) => (v[0] && v[1]) || 'pin moved / hint gone: ' + v },
  ...L.search,
  { eval: "[document.getElementById('go').classList.contains('gone'), document.getElementById('status').textContent]", label: 'after the search', expect: (v) => (v[0] && v[1] === '') || 'button hidden / status: ' + v },
  { eval: '__S.cand.n', label: 'spots', expect: (v) => v > 500 },
  { eval: "document.querySelectorAll('#top .it').length", label: 'best spots', expect: (v) => v >= 1 },
  { eval: "document.querySelectorAll('#nights .it').length", label: 'coming nights', expect: (v) => v === 14 },
  { eval: "document.getElementById('legend').textContent", label: 'legend', expect: (v) => v.includes('moon visible') },
  { sleep: 800 }, // the glide to the results has ended (during a glide the names are only moved, not laid out again)
  // far out, the districts' names: whole, and none under a button, the search field, the credit or each other
  { eval: "const s0 = __S.view.scale; __S.view.scale = 0.0105; __ev.drawMap(); const D = __ev.names.districts.slice(), c = document.getElementById('map'), R = c.getBoundingClientRect(); __S.view.scale = s0; __ev.drawMap(); const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]; const ui = ['loc', 'redBtn', 'mapBig', 'findBox', 'go', 'osmc', 'legend'].map((i) => document.getElementById(i)).filter((e) => e && e.offsetWidth).map((e) => { const r = e.getBoundingClientRect(); return [r.left - R.left, r.top - R.top, r.right - R.left, r.bottom - R.top]; }); [D.length, ui.length, D.filter((d) => d.b[0] < 0 || d.b[1] < 0 || d.b[2] > R.width || d.b[3] > R.height || ui.some((u) => hit(u, d.b)) || D.some((o) => o !== d && hit(o.b, d.b))).map((d) => d.name)]", label: 'district names clear of the buttons and the edges', expect: (v) => (v[0] >= 5 && v[1] >= 4 && !v[2].length) || v },
  // names on the map: main streets at the results' zoom; none zoomed far out (the district names are there), places a few km across, more streets close in
  { eval: "const n = () => Object.assign({}, __ev.names.n), z = (s) => { __S.view.scale = s; __ev.drawMap(); return n(); }, s0 = __S.view.scale, a = n(), far = z(0.03), mid = z(0.07), near = z(0.3); z(s0); [a, far, mid, near]", label: 'names on the map: at the results, far out, a few km across, close in',
    expect: (v) => (v[0].streets >= 1 && v[1].streets === 0 && v[1].places === 0 && v[2].places >= 1 && v[3].streets >= 3) || JSON.stringify(v) },
  // enough names to tell where one is: several at the zoom of a new search, and the neighbourhood's even when its middle is out of view
  // (counts that hold with wide and narrow system fonts: how many names fit depends on the font)
  { eval: "const z = (s) => { __S.view.scale = s; __ev.drawMap(); return Object.assign({}, __ev.names.n); }, s0 = __S.view.scale, v = [z(0.1), z(0.14), z(0.5), z(0.9)]; z(s0); v", label: 'names at every zoom', expect: (v) => (v[0].places >= 4 && v[1].streets >= 4 && v[2].places === 1 && v[3].places === 1 && v[3].streets >= 1) || JSON.stringify(v) },
  // the results are drawn as light: a good share of the map glows the moon's teal, and buildings stay dark
  { eval: "const cv = document.getElementById('map'), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let lit = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 150 && d[i + 1] > d[i] + 60 && d[i + 2] > d[i] + 60) lit++; Math.round(lit / (d.length / 4) * 100)", label: 'map glows where the moon is visible (% of pixels)', expect: (v) => (v >= 3 && v <= 60) || v },
  // Settings → Advanced → raw spots: dots only where the moon is seen, in its teal, none for the blocked ones
  { eval: "document.getElementById('rawPts').click(); const cv = document.getElementById('map'), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let mint = 0, red = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] === 90 && d[i + 1] === 214 && d[i + 2] === 230) mint++; if (d[i] === 0x9a && d[i + 1] === 0x3a && d[i + 2] === 0x52) red++; } const lg = document.getElementById('legend').textContent, saved = localStorage.getItem('moonspots-points'); document.getElementById('rawPts').click(); [mint > 500, red, lg, saved, localStorage.getItem('moonspots-points')]", label: 'raw spots', expect: (v) => (v[0] && v[1] === 0 && /^Spots that see the moon \(raw, no smoothing\)/.test(v[2]) && v[3] === '1' && v[4] === '0') || JSON.stringify(v) },
  // tap one of the dots: its card opens with the moon's hours and the skyline
  { eval: "const S=__S,mv=document.getElementById('map'),r=mv.getBoundingClientRect(),V=S.view,W=mv.clientWidth,H=parseFloat(mv.style.height),i=Math.floor(S.cand.n/2),x=r.left+(S.cand.x[i]-V.cx)*V.scale+W/2,y=r.top+H/2-(S.cand.y[i]-V.cy)*V.scale,f=(t)=>mv.dispatchEvent(new PointerEvent(t,{clientX:x,clientY:y,pointerType:'touch',bubbles:true,pointerId:2,isPrimary:true}));f('pointerdown');f('pointerup');1" },
  { sleep: 600 },
  { eval: "document.getElementById('spotCard').classList.contains('hide') ? '' : document.getElementById('spotInfo').innerText", label: 'spot card', expect: (v) => /Moon in view|No clear view/.test(v) },
  { eval: "getComputedStyle(document.getElementById('pano')).display", label: 'skyline drawn', expect: (v) => v === 'block' },
  { shot: 'results', viewport: true },
  L.noErrors
];
