// Where to look: the spot card's direction line, the line of sight on the map, the compass arrow, and the rain forecast.
// The clock is 24 Nov 2026, 21:00 Berlin time (run.sh): a full moon, well up in the east.
const L = require('./lib');
const look = "(document.getElementById('spotLine').textContent)";
// the phone's compass, played by events: turned `delta` degrees from the moon (+ = to its right), lying flat, or held
// upright like a camera and tilted up by `up` degrees ('alt': up at the moon). Compass north is 5° west of true north.
const face = (delta, up) => ({ label: 'phone turned ' + delta + '° from the moon' + (up == null ? ', flat' : ', upright'), eval:
  `const az = __S.track.az[__S.tIdx], alt = __S.track.alt[__S.tIdx], up = ${up == null ? 'null' : up}, h = az + (${delta}), alpha = ((5 - h) % 360 + 720) % 360;
   const ev = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
   for (let n = 0; n < 40; n++) window.dispatchEvent(new DeviceOrientationEvent(ev, { alpha, beta: up == null ? 0 : 90 + up, gamma: 0, absolute: true }));
   await new Promise((r) => setTimeout(r, 200)); document.getElementById('cmpTxt').innerText.replace(/\\n/g, ' | ')` });
const hiddenSpot = "const tr = __S.track, n = tr.n, k = __S.tIdx; let pick = -1; for (let i = 0; i < __S.cand.n && pick < 0; i++) if (__S.vis.clr[i * n + k] <= 0 && !__S.edge[i]) pick = i; __ev.select(pick); await new Promise((r) => setTimeout(r, 400)); ";
const DIR = '(north|north-east|east|south-east|south|south-west|west|north-west)';
const dial = "({ mid: document.getElementById('cmpMid').textContent, mid2: document.getElementById('cmpMid2').textContent, turn: document.getElementById('cmpTurn').getAttribute('d'), ring: getComputedStyle(document.getElementById('cmpRing')).stroke, gauge: document.getElementById('cmpAltTx').textContent })";
module.exports = [
  ...L.ready, ...L.search,
  { eval: "document.querySelector('#top .it').click(); await new Promise((r) => setTimeout(r, 600)); " + look, label: 'a spot with the moon in view',
    expect: (v) => new RegExp('^At 21:00: visibleLook ' + DIR + ', about [\\d½]+ fists up\\.( Only just above the (rooftops|treetops)\\.)?$').test(v) || v },
  { shot: 'map-sightline', clipFrom: 'mapCard' },
  { eval: "const C = __S.cand, i = [...Array(C.n).keys()].find((j) => C.name[j] && C.side[j] >= 0); __ev.select(i); await new Promise((r) => setTimeout(r, 300)); [document.querySelector('.spotname').textContent, C.name[i], [...C.side].filter((v) => v >= 0).length, C.n]", label: 'a spot on a pavement names its side', expect: (v) => (v[0] === v[1] + ', ' + v[0].split(', ').pop() && new RegExp('^' + DIR + ' side$').test(v[0].split(', ').pop()) && v[2] > v[3] / 3) || JSON.stringify(v) },
  { eval: hiddenSpot + look, label: 'a spot where it is hidden', expect: (v) => new RegExp('^At 21:00: hidden behind (buildings|trees)Behind the (rooftops|treetops), to the ' + DIR + '\\. (In view from \\d\\d:\\d\\d\\.|No clear view later this night\\.)$').test(v) || v },
  // the compass
  { eval: "document.getElementById('cmpBtn').click(); await new Promise((r) => setTimeout(r, 300)); [document.getElementById('pointMe').classList.contains('hide'), document.getElementById('cmpBtn').getAttribute('aria-pressed'), document.getElementById('cmpTxt').innerText.replace(/\\n/g, ' | ')]", label: 'compass on', expect: (v) => (!v[0] && v[1] === 'true' && /^Waiting for the compass …$/.test(v[2])) || v },
  { ...face(0), expect: (v) => /^✓ Facing the moon \| About [\d½]+ fists up\. \| Hidden from this spot at 21:00\.$/.test(v) || v },
  { eval: "document.querySelector('#top .it').click(); await new Promise((r) => setTimeout(r, 400)); document.getElementById('pointMe').classList.contains('hide')", label: 'another spot: the compass stays on', expect: (v) => v === false },
  { ...face(-40), expect: (v) => v === 'Turn right' || v },
  { eval: dial, label: 'the dial, turned 40° from the moon', expect: (v) => (v.mid === '→' && v.mid2 === '' && /^M0 -47 A47 47 0 0 1 /.test(v.turn) && v.ring !== 'rgb(92, 240, 166)' && v.gauge === 'how high') || JSON.stringify(v) },
  { shot: 'compass', clipFrom: 'spotCard' },
  { ...face(90), expect: (v) => /^Turn left$/.test(v) || v },
  { ...face(4), expect: (v) => /^✓ Facing the moon \| About [\d½]+ fists up\.$/.test(v) || v },
  { eval: dial, label: 'the dial, facing the moon', expect: (v) => (v.mid === '✓' && v.mid2 === '' && v.turn === '' && v.ring === 'rgb(92, 240, 166)') || JSON.stringify(v) },
  { ...face(0, 0), expect: (v) => /^✓ Facing the moon \|.* Tilt up a little\.$/.test(v) || v },
  { ...face(0, 'alt'), expect: (v) => /^✓ Facing the moon \|.* Right on it\.$/.test(v) || v },
  { ...face(-40, 'alt'), expect: (v) => /^Turn right$/.test(v) || v }, // held up at the sky, the camera still gives the way
  { eval: "document.getElementById('cmpStop').click(); [document.getElementById('pointMe').classList.contains('hide'), document.getElementById('cmpBtn').getAttribute('aria-pressed')]", label: 'stop', expect: (v) => (v[0] && v[1] === 'false') || v },
  { eval: "document.getElementById('cmpBtn').click(); await new Promise((r) => setTimeout(r, 3300)); document.getElementById('cmpTxt').innerText", label: 'no compass readings', expect: (v) => /No compass reading\./.test(v) || v },
  { eval: "document.getElementById('cmpStop').click(); 1" },
  // the coming nights: three, and the rest behind a button
  { eval: "const vis = () => [...document.querySelectorAll('#nights .it')].filter((d) => d.offsetParent).length; const b = document.getElementById('nightsMore'); const r = [vis(), b.textContent]; b.click(); r.push(vis(), b.textContent, b.getAttribute('aria-expanded')); b.click(); r.push(vis()); r", label: 'coming nights: 3, then all 14', expect: (v) => JSON.stringify(v) === JSON.stringify([3, 'Show all 14 nights ▾', 14, 'Show fewer ▴', 'true', 3]) || JSON.stringify(v) },
  // rain: the test forecast has rain on the evening of 25 Nov, 18:00–23:00 Berlin time
  { eval: "[...document.querySelectorAll('#nights .it')].filter((d) => /🌧/.test(d.textContent)).map((d) => d.dataset.d).join(' ')", label: 'rain in the coming nights', expect: (v) => v === '2026-11-25' || v },
  L.setDate('2026-11-25'), { wait: '__S.vis && !__S.busy', label: 'the next night', ms: 60000 },
  L.atTime('20:00', (v) => / · 🌧 80% rain \(1\.2 mm\)$/.test(v) || v),
  // rain on the timeline: blue streaks under the cloud band during the rainy hours, and none once it is over
  { eval: "const cv = document.getElementById('tl'), c = cv.getContext('2d'), tr = __S.track, d = cv.width / cv.clientWidth, X = (k) => (30 + (cv.clientWidth - 38) * k / (tr.n - 1)) * d; const at = (hm) => tr.t.findIndex((t) => new Date(t).toLocaleTimeString('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' }) === hm); const blue = (k0, k1) => { const im = c.getImageData(X(k0), 8 * d, X(k1) - X(k0), 16 * d).data; let n = 0; for (let i = 0; i < im.length; i += 4) if (im[i + 2] > 170 && im[i + 2] > im[i] + 60 && im[i + 2] > im[i + 1] + 30) n++; return n; }; [blue(at('19:00'), at('22:00')) > 20, blue(at('00:00'), at('04:00')) === 0]", label: 'rain streaks on the timeline', expect: (v) => JSON.stringify(v) === '[true,true]' || JSON.stringify(v) },
  { eval: "document.querySelector('#top .it').click(); await new Promise((r) => setTimeout(r, 500)); document.getElementById('spotInfo').innerText", label: 'rain on the spot card', expect: (v) => /☁ Forecast for those hours: \d+% cloud on average · 🌧 up to 80% chance of rain/.test(v) || v },
  L.atTime('16:00', (v) => / · 🌧 40% rain$/.test(v) || v), // a lower chance, and no amount
  { shot: 'rain-timeline', clipFrom: 'moonCard' },
  // a new search clears the chosen spot, so an open compass closes
  { eval: "__ev.select(0); await new Promise((r) => setTimeout(r, 300)); document.getElementById('cmpBtn').click(); document.getElementById('pointMe').classList.contains('hide')", label: 'compass open again', expect: (v) => v === false },
  ...L.search, { eval: "document.getElementById('pointMe').classList.contains('hide')", label: 'closed by the new search', expect: (v) => v === true },
  L.noErrors
];
