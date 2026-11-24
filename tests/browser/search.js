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
  tap(240, 190), { sleep: 300 },
  { eval: "[document.getElementById('latlon').value !== window.__before, document.getElementById('mapHint').classList.contains('gone')]", label: 'tap moves the pin', expect: (v) => (v[0] && v[1]) || 'pin moved / hint gone: ' + v },
  ...L.search,
  { eval: "[document.getElementById('go').classList.contains('gone'), document.getElementById('status').textContent]", label: 'after the search', expect: (v) => (v[0] && v[1] === '') || 'button hidden / status: ' + v },
  { eval: '__S.cand.n', label: 'spots', expect: (v) => v > 500 },
  { eval: "document.querySelectorAll('#top .it').length", label: 'best spots', expect: (v) => v >= 1 },
  { eval: "document.querySelectorAll('#nights .it').length", label: 'coming nights', expect: (v) => v === 14 },
  { eval: "document.getElementById('legend').textContent", label: 'legend', expect: (v) => v.includes('moon visible') },
  // tap one of the dots: its card opens with the moon's hours and the skyline
  { eval: "const S=__S,mv=document.getElementById('map'),r=mv.getBoundingClientRect(),V=S.view,W=mv.clientWidth,H=parseFloat(mv.style.height),i=Math.floor(S.cand.n/2),x=r.left+(S.cand.x[i]-V.cx)*V.scale+W/2,y=r.top+H/2-(S.cand.y[i]-V.cy)*V.scale,f=(t)=>mv.dispatchEvent(new PointerEvent(t,{clientX:x,clientY:y,pointerType:'touch',bubbles:true,pointerId:2,isPrimary:true}));f('pointerdown');f('pointerup');1" },
  { sleep: 600 },
  { eval: "document.getElementById('spotCard').classList.contains('hide') ? '' : document.getElementById('spotInfo').innerText", label: 'spot card', expect: (v) => /Moon in view|No clear view/.test(v) },
  { eval: "getComputedStyle(document.getElementById('pano')).display", label: 'skyline drawn', expect: (v) => v === 'block' },
  { shot: 'results', viewport: true },
  L.noErrors
];
