// Live "now": while the timeline is on the current time it follows the clock (a 5-minute step at a time), and at the
// end of the night goes on to the next; once moved it stays put until "Now". And the coming nights: each shows the moon's
// phase and how much of it is lit, and the best time (the moon highest while the night's best spot sees it).
const L = require('./lib');
// move the page's clock on by some minutes (the test's fake clock is Date.now), then let the app check, as its timer does
const ahead = (min) => `{ const n0 = Date.now; Date.now = () => n0() + ${min} * 60000; } __ev.liveTick(); 1`;
// the clock time on the timeline for now, in Berlin: worked out in the page, as its clock runs on while the test does
const nowHM = "new Date(Math.round(Date.now() / 300000) * 300000).toLocaleTimeString('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' })";
const state = "[document.querySelector('#tNow b').textContent, __S.date, !document.getElementById('nowBtn').classList.contains('hide'), " + nowHM + "]";
module.exports = [
  ...L.ready, ...L.search,
  { eval: state, label: 'on the current time', expect: (v) => (v[0] === '21:00' && v[1] === '2026-11-24' && !v[2]) || v },
  { eval: ahead(12) }, { eval: state, label: '12 minutes later: it moved on', expect: (v) => (v[0] === v[3] && v[0] >= '21:10' && !v[2]) || v },
  // moved by hand: it stays there as the clock goes on
  L.tapTimeline(0.25), { eval: "document.querySelector('#tNow b').textContent", label: 'moved by hand' },
  { eval: "window.__held = document.querySelector('#tNow b').textContent; 1" },
  { eval: ahead(30) }, { eval: "[window.__held, " + state + "]", label: 'half an hour later: still where it was put', expect: (v) => (v[0] === v[1][0] && v[1][2]) || v },
  // "Now" brings it back, and it follows the clock again
  { eval: "document.getElementById('nowBtn').click(); " + state, label: 'Now', expect: (v) => (v[0] === v[3] && v[0] >= '21:40' && !v[2]) || v },
  // on the Sky tab the time stays (its 3D clock follows the timeline, and a time picked there must not be undone)
  { eval: "window.__t0 = document.querySelector('#tNow b').textContent; document.getElementById('tb-sky').click(); await new Promise((r) => setTimeout(r, 200)); const s = document.getElementById('v3slider'); s.value = 2000; s.oninput(); window.__v3 = s.value; 1" },
  { eval: ahead(12) }, { eval: "[document.getElementById('v3slider').value === window.__v3, __S.live]", label: 'Sky tab: the 3D time stays', expect: (v) => (v[0] && v[1]) || v },
  { eval: "document.getElementById('tb-map').click(); await new Promise((r) => setTimeout(r, 200)); __ev.liveTick(); [window.__t0, document.querySelector('#tNow b').textContent]", label: 'back on the map: it catches up', expect: (v) => v[1] > v[0] || v },
  // a best spot with the keyboard focus keeps it when the list moves on with the time
  { eval: "const r = document.querySelectorAll('#top .it')[1]; r.focus(); window.__fi = r.dataset.i; 1" },
  { eval: "window.__t1 = document.querySelector('#tNow b').textContent; 1" },
  { eval: ahead(10) }, { eval: "const a = document.activeElement; [a && a.closest('#top') ? 'in the list' : 'lost: ' + (a && a.tagName), window.__t1 < document.querySelector('#tNow b').textContent]", label: 'focus stays in the best spots as they move on', expect: (v) => (v[0] === 'in the list' && v[1]) || v },
  // the next morning after 09:00: on to the coming night
  { eval: ahead(12 * 60) }, { wait: "__S.date === '2026-11-25' && document.querySelector('#nights .it')", label: 'the next night', ms: 60000 },
  { eval: state, label: 'next night, its start', expect: (v) => (v[0] === '16:00' && v[1] === '2026-11-25' && !v[2]) || v },
  // the coming nights: phase and lit share, best time
  // (the best time: the moon up and seen from the best spot, the sun 12° or more down; a night without one shows none)
  { eval: "[...document.querySelectorAll('#nights .it')].map((d, q) => { const r = __S.nights[q], nb = d.querySelector('.nb'), k = __ev.bestTime(r); return [d.querySelector('.nl').textContent, nb && nb.textContent, Math.round(r.ph.frac * 100), k >= 0 ? r.best : 0, k < 0 || (r.tr.alt[k] > 0 && r.tr.salt[k] <= -12 && r.see[k] > 0), d.querySelector('.nv').textContent]; })", label: 'coming nights: lit share and best time',
    expect: (v) => (v.length === 14 && v.filter((x) => x[3] > 0).length >= 5 && v.every((x) => /^\S+ \d+%$/.test(x[0]) && x[0].endsWith(' ' + x[2] + '%') && x[4] && (x[3] > 0 ? /^best \d\d:\d\d$/.test(x[1]) : x[1] === null))) || JSON.stringify(v) },
  { eval: "document.querySelector('#bodySeg [data-b=sun]').click(); await new Promise((r) => setTimeout(r, 300)); await new Promise((r) => { const w = () => (document.querySelector('#nights .it') && __S.nights ? r() : setTimeout(w, 100)); w(); }); const d = document.querySelector('#nights .it'); [!!d.querySelector('.nl'), (d.querySelector('.nb') || {}).textContent]", label: 'sun mode: no moon phase, a best time', expect: (v) => (!v[0] && /^best \d\d:\d\d$/.test(v[1])) || v },
  L.noErrors
];
