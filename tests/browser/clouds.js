// Clouds over a spot with a clear line of sight. On 27 Nov 2026 the app said "At 23:00: visible" on Karl-Marx-Straße
// under a 100% overcast sky, and the moon stayed hidden. Overcast (thick low or mid cloud) must change the wording
// everywhere: the spot card, the map legend and light, the best spots and the coming nights. Thin high cloud must not.
const L = require('./lib');
// the same sky over the whole forecast, at every grid point; then redraw as a date change does (it keeps the time)
const sky = (lo, mi, hi) => ({ eval: `for (const p of __S.clouds.pts) { const f = (v) => p.c.map(() => v); p.c = f(Math.max(${lo}, ${mi}, ${hi})); p.lo = f(${lo}); p.mi = f(${mi}); p.hi = f(${hi}); p.vis = f(24000); p.pp = f(0); p.pr = f(0); } document.getElementById('date').onchange(); 1`, label: 'sky: low ' + lo + ', mid ' + mi + ', high ' + hi });
const nights = { wait: "document.querySelector('#nights .it')", label: 'coming nights' };
// what each place says: [spot line, forecast line and its class, legend cloud note, best-spots note, overcast nights, % of the map lit]
const read = { eval: `const t = (id) => { const e = document.getElementById(id); return e ? e.innerText.replace(/\\s+/g, ' ') : null; }, fc = document.getElementById('spotCloud');
  const cv = document.getElementById('map'), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let lit = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 150 && d[i + 1] > d[i] + 60 && d[i + 2] > d[i] + 60) lit++;
  ({ now: t('tNow'), spot: t('spotLine'), fc: fc && fc.innerText, fcWarn: !!fc && fc.classList.contains('ovc'), legend: t('lgCloud'), top: t('topCloud'), ocNights: document.querySelectorAll('#nights .nc.oc').length, best: document.querySelectorAll('#nights .nb').length, lit: Math.round(lit / (d.length / 4) * 1000) / 10 })` };
const keep = (label, expect) => Object.assign({}, read, { label, expect: (v) => expect(v) === true || JSON.stringify(v) });
module.exports = [
  ...L.ready,
  { wait: '__S.clouds && __S.clouds.pts.length === 9', label: 'forecast loaded' },
  { eval: "const r = document.getElementById('radius'); r.value = '300'; __S.radius = 300; 1" },
  L.pin(52.48268, 13.43199), // Karl-Marx-Straße 60, Neukölln
  ...L.search,
  // the spot that clears the skyline by the most at this time (full moon, 21:00), tapped like a finger would
  { eval: "const S=__S,n=S.track.n;let b=-1,bc=0;for(let i=0;i<S.cand.n;i++){const c=S.vis.clr[i*n+S.tIdx];if(c>bc&&!S.edge[i]){bc=c;b=i;}}const mv=document.getElementById('map'),r=mv.getBoundingClientRect(),V=S.view,W=mv.clientWidth,H=parseFloat(mv.style.height),x=r.left+(S.cand.x[b]-V.cx)*V.scale+W/2,y=r.top+H/2-(S.cand.y[b]-V.cy)*V.scale,f=(t)=>mv.dispatchEvent(new PointerEvent(t,{clientX:x,clientY:y,pointerType:'touch',bubbles:true,pointerId:2,isPrimary:true}));f('pointerdown');f('pointerup');[S.sel===b,Math.round(bc)]", label: 'a spot with a clear view', expect: (v) => (v[0] && v[1] > 2) || v },
  { sleep: 300 }, { wait: "!__ev.pics().gestureOn && __ev.grow.state === 'done'", label: 'the glide over and the area grown: how much is lit', ms: 60000 },

  sky(0, 0, 0), nights,
  keep('clear sky: visible, no cloud warnings, best times', (v) => (v.best >= 5 && /: visible/.test(v.spot) && !/overcast|Clouds/.test(v.spot) && !v.fcWarn && v.legend === null && v.top === null && v.ocNights === 0 && v.lit >= 3) || 'clear'),

  sky(100, 20, 0), nights,
  keep('overcast: the spot card says so', (v) => /^At 21:00: clear view, but overcast$/.test(v.spot) || 'spot line'),
  keep('overcast: forecast line warns', (v) => (v.fcWarn && /100% cloud: overcast, so the moon will most likely stay hidden/.test(v.fc)) || 'forecast line'),
  keep('overcast: legend, best spots, nights', (v) => (/^100% overcast$/.test(v.legend) && /^Overcast at this time: these spots have a clear line of sight, but clouds will most likely hide the moon\.$/.test(v.top) && v.ocNights >= 3) || 'legend / top / nights'),
  keep('overcast: the map light is dimmed', (v) => v.lit < 1),
  keep('overcast: no best time on any night', (v) => v.best === 0),
  keep('overcast: the line under the timeline agrees', (v) => / 100% overcast/.test(v.now) || 'time line'),
  // the timeline's cloud band: overcast in night blue, never the yellow of the sun (it was amber for fog, and pale before)
  { eval: "const cv = document.getElementById('tl'), d = cv.getContext('2d').getImageData(Math.round(cv.width / 2), Math.round(13 * cv.width / cv.clientWidth), 1, 1).data; [d[0], d[1], d[2]]", label: 'overcast band: night blue', expect: (v) => (v[2] > v[0] + 50 && v[2] > v[1] + 40 && v[0] < 110) || v },
  { eval: "const l = document.getElementById('legend'); [Math.round(l.getBoundingClientRect().height), l.scrollWidth <= l.clientWidth]", label: 'legend: one line, nothing cut off', expect: (v) => (v[0] <= 30 && v[1]) || v },
  { eval: "window.scrollTo(0, 0); 1" }, { sleep: 300 }, { shot: 'overcast', viewport: true },
  { eval: "const S=__S;let k=0;for(let i=0;i<S.cand.n;i++)if(S.vis.clr[i*S.track.n+S.tIdx]>0)k++;k", label: 'the spots keep their line of sight', expect: (v) => v > 0 },
  // the whole night: the best spots say the night is overcast
  { eval: "document.getElementById('chipTotal').click(); document.getElementById('topCloud') && document.getElementById('topCloud').innerText", label: 'whole night', expect: (v) => /^Overcast this night: /.test(v) || v },
  { eval: "document.querySelector('#modes [data-mode=now]').click(); 1" },

  // thin high cloud lets the moon through: no warnings, the plain cloud note in the legend
  sky(0, 0, 100), nights,
  keep('thin high cloud: still visible', (v) => (/: visible/.test(v.spot) && !v.fcWarn && /^100% cloud$/.test(v.legend) && v.top === null && v.ocNights === 0 && v.lit >= 3) || 'high cloud'),
  // 90% cover, but the thick layers stay under the overcast mark: "mostly cloudy" under the timeline, as the legend says
  // "cloud" (it once said "90% overcast" there, with "90% cloud" in the legend and the map not dimmed)
  sky(70, 40, 90), nights,
  keep('90% cloud, not thick: nobody says overcast', (v) => (/ 90% mostly cloudy/.test(v.now) && /^90% cloud$/.test(v.legend) && !v.fcWarn && v.top === null && v.lit >= 3) || 'mostly cloudy'),
  // mostly cloudy but not overcast: no warnings either
  sky(60, 30, 0), nights,
  keep('60% low cloud: no overcast warning', (v) => (/: visible/.test(v.spot) && !v.fcWarn && v.top === null && v.ocNights === 0) || 'partly'),
  // under one even sky the time line's cloud band is one even colour in the dark hours (its pieces overlapped, which showed as stripes)
  { eval: "const cv = document.getElementById('tl'), d = cv.width / cv.clientWidth, W = cv.clientWidth - 38, n = __S.track.n, x0 = Math.round((30 + W * 0.4) * d), w = Math.round(W * 0.35 * d), a = cv.getContext('2d').getImageData(x0, Math.round(14 * d), w, 1).data, kx = (30 + W * __S.tIdx / (n - 1)) * d; const s = new Set(); for (let x = 0; x < w; x++) if (Math.abs(x0 + x - kx) > 4 * d) s.add(a[4 * x]); [Math.min(...s), Math.max(...s)]", label: 'the cloud band has no stripes', expect: (v) => (v[0] > 60 && v[1] - v[0] <= 3) || v }, // (3: rounding)
  L.noErrors
];
