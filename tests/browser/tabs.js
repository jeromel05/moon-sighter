// The tabs at the bottom: switching, the back button (back to the map), each tab keeping its scroll position, tapping
// the open tab to scroll to the top, playback and the compass stopping behind a hidden tab, an event opening its page, and no dot on
// Events for an ordinary full moon (the test clock is the full moon of 24 Nov 2026; calendar.js tests the dot for a rare one).
const L = require('./lib');
const state = "[document.querySelector('#tabs .on').dataset.tab, [...document.querySelectorAll('.tab')].filter((t) => t.classList.contains('on')).map((t) => t.id).join(), location.hash]";
const wait = (ms) => `await new Promise((r) => setTimeout(r, ${ms}));`;
// wait until a smooth scroll has come to rest (slow machines take a while): the same position for 300 ms, at most 5 s
const settled = "await (async () => { let y = -1, same = 0; for (let n = 0; n < 50 && same < 3; n++) { await new Promise((r) => setTimeout(r, 100)); same = scrollY === y ? same + 1 : 0; y = scrollY; } })(); ";
module.exports = [
  ...L.ready, ...L.search,
  { eval: "document.getElementById('tb-sky').click(); " + wait(100) + state, label: 'Sky', expect: (v) => JSON.stringify(v) === '["sky","tab-sky","#sky"]' || JSON.stringify(v) },
  { eval: "document.getElementById('tb-events').click(); " + wait(100) + state, label: 'Events, replacing Sky in the history', expect: (v) => JSON.stringify(v) === '["events","tab-events","#events"]' || JSON.stringify(v) },
  { eval: "history.back(); " + wait(400) + state, label: 'back: the map', expect: (v) => JSON.stringify(v) === '["map","tab-map",""]' || JSON.stringify(v) },
  // scroll positions
  { eval: "window.scrollTo(0, 500); " + wait(100) + "const y = Math.round(scrollY); document.getElementById('tb-settings').click(); " + wait(100) + "const s = Math.round(scrollY); document.getElementById('tb-map').click(); " + wait(200) + "[y, s, Math.round(scrollY)]", label: 'each tab keeps its place', expect: (v) => (v[0] > 300 && v[1] === 0 && Math.abs(v[2] - v[0]) < 2) || JSON.stringify(v) },
  { eval: "document.getElementById('tb-map').click(); " + wait(1200) + "Math.round(scrollY)", label: 'tapping the open tab scrolls to the top', expect: (v) => v < 3 || v },
  // the 3D animation stops behind a hidden tab
  { eval: "document.getElementById('tb-sky').click(); " + wait(150) + "document.getElementById('v3play').click(); " + wait(300) + "const a = document.getElementById('v3play').textContent; document.getElementById('tb-events').click(); " + wait(150) + "[a, document.getElementById('v3play').textContent]", label: 'playback pauses when leaving the Sky tab', expect: (v) => (/Pause/.test(v[0]) && /Play/.test(v[1])) || JSON.stringify(v) },
  { eval: "document.getElementById('tb-map').click(); " + wait(150) + "document.querySelector('#top .it').click(); " + wait(300) + "document.getElementById('cmpBtn').click(); " + wait(100) + "const a = document.getElementById('pointMe').classList.contains('hide'); document.getElementById('tb-sky').click(); " + wait(150) + "[a, document.getElementById('pointMe').classList.contains('hide')]", label: 'the compass stops when leaving the map', expect: (v) => JSON.stringify(v) === '[false,true]' || JSON.stringify(v) },
  // an event opens its page in the browser (stopped here): the app stays on the Events tab
  { eval: "document.getElementById('tb-events').click(); " + wait(150) + "document.getElementById('events').addEventListener('click', (e) => e.preventDefault(), { once: true }); document.querySelector('#events .it a.evl').click(); " + wait(300) + "document.querySelector('#tabs .on').dataset.tab", label: 'an event stays on the Events tab', expect: (v) => v === 'events' || v },
  { eval: "!document.getElementById('evDot').classList.contains('hide')", label: 'a full moon tonight but nothing rare this week: no dot on Events (calendar.js has one)', expect: (v) => v === false },
  // the map is not drawn behind a hidden tab (no size there, wasted work), and is drawn again once the map tab opens
  { eval: "document.getElementById('tb-map').click(); " + wait(300) + "const m = document.getElementById('map'), w0 = m.width, img = m.toDataURL(); document.getElementById('tb-events').click(); " + wait(150) +
      "__S.tIdx = (__S.tIdx + 40) % __S.track.n; document.getElementById('date').onchange(); " + wait(150) + "const hidden = [m.width === w0, m.toDataURL() === img]; document.getElementById('tb-map').click(); " + wait(300) + "hidden.concat(m.width === w0, m.toDataURL() !== img)",
    label: 'hidden map: same size, untouched; back on the map: redrawn at its own size', expect: (v) => JSON.stringify(v) === '[true,true,true,true]' || JSON.stringify(v) },
  L.noErrors
];
