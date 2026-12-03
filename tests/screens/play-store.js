// Google Play screenshots (1080 × 1920, 9:16) from the real app on the full-moon night of 24 Nov 2026, in English or German:
//   python3 tests/serve.py 8767 &
//   LIVE=1 FAKE_NOW=2026-11-24T20:00:00Z W=360 H=640 DPR=3 node tests/cdp.js "http://127.0.0.1:8767/" docs/play-store/en/ screens/play-store.js
//   LIVE=1 FAKE_NOW=2026-11-24T20:00:00Z W=360 H=640 DPR=3 STORE_LANG=de node tests/cdp.js "http://127.0.0.1:8767/" docs/play-store/de/ screens/play-store.js
const L = require('../browser/lib');
const de = process.env.STORE_LANG === 'de';
const top = (id, dy) => ({ eval: `const e = document.getElementById('${id}'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - ${dy || 64}); 1` });
module.exports = [
  // a clean start: the chosen language, no cloud forecast (it would be for today, not for the night shown)
  { eval: `localStorage.clear(); localStorage.setItem('moonspots-lang', '${de ? 'de' : 'en'}'); localStorage.setItem('moonspots-clouds-off', '1'); indexedDB.deleteDatabase('moonspots-packs'); location.reload(); 1` }, { sleep: 1500 },
  ...L.ready, { sleep: 800 },
  // 1. the light of the moon along the streets at 21:00
  ...L.search, { sleep: 1500 }, { eval: 'window.scrollTo(0, 0); 1' }, { sleep: 500 },
  { shot: '1-map', viewport: true },
  // 2. a spot: when it sees the moon, its skyline with the moon's path
  { eval: "document.querySelector('#top .it').click(); 1" }, { sleep: 1200 }, top('spotCard'), { sleep: 700 },
  { shot: '2-spot', viewport: true },
  // 3. the night: the moon's height over the night and the best spots
  top('moonCard'), { sleep: 700 },
  { shot: '3-night', viewport: true },
  // 4. the sky from here in 3D, with the stars and planets named
  L.tab('sky'), { eval: "document.getElementById('v3stars').click(); 1" }, { sleep: 900 },
  { shot: '4-sky', viewport: true },
  // 5. the year's sky events
  L.tab('events'), { eval: 'window.scrollTo(0, 0); 1' }, { sleep: 700 },
  { shot: '5-events', viewport: true },
  // 6. the whole area: Berlin's districts, Potsdam and the towns around
  L.tab('map'), { eval: "__S.sel = -1; window.scrollTo(0, 0); const V = __S.view, [x, y] = __S.cand ? [V.cx, V.cy] : [0, 0]; 1" },
  { eval: "const S = __S; S.view.scale = 0.0055; S.view.cx = -8500; S.view.cy = -3000; __ev.drawMap(); 1" }, { sleep: 900 },
  { shot: '6-area', viewport: true },
  // 7. sun mode: sunny spots on a spring evening
  { eval: "document.querySelector('#bodySeg [data-b=sun]').click(); 1" }, { sleep: 400 }, L.setDate('2027-05-15'),
  { eval: "const S = __S; S.view.scale = 0; __ev.drawMap(); 1" }, ...L.search, L.atTime('18:00'), { sleep: 1500 }, { eval: 'window.scrollTo(0, 0); 1' }, { sleep: 500 },
  { shot: '7-sun', viewport: true },
  L.noErrors
];
