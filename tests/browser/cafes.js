// Sun mode's cafés: the view and its list at a chosen time (checked against the terraces' own sun, step by step), terraces
// outside their houses, a café's card, back to the usual spots; again after a new search; and outside Berlin from the tiles
// the search loaded, with no claim about tables outside. (The cafés of the test site are made up: tests/make-site.js.)
const L = require('./lib');
const rows = "[...document.querySelectorAll('#top .it')].map((d) => d.innerText.replace(/\\n+/g, ' | '))";
const chip = "document.getElementById('chipCafe').classList.contains('hide')";
const opened = { wait: "__S.cafe && !__S.busy && __S.nights", label: 'cafés worked out', ms: 60000 };
module.exports = [
  ...L.ready, ...L.search,
  { eval: "[" + chip + ", performance.getEntriesByType('resource').some((e) => /cafes/.test(e.name))]", label: 'with the moon: no cafés, nothing loaded', expect: (v) => (v[0] && !v[1]) || v },
  { eval: "document.querySelector('#bodySeg [data-b=sun]').click(); 1" }, L.setDate('2026-06-21'), L.atTime('17:00'),
  { eval: "window.__spots = __S.cand.n; [" + chip + ", document.getElementById('chipCafe').textContent]", label: 'with the sun: the view is there', expect: (v) => (!v[0] && v[1] === 'Cafés') || v },
  { eval: "document.getElementById('chipCafe').click(); 1" }, opened,
  { eval: "[document.getElementById('cafeSum').textContent, " + rows + ", document.getElementById('topH').textContent, document.getElementById('nightsH').textContent, document.querySelector('#tNow b').textContent]", label: 'terraces in the sun at 17:00',
    expect: (v) => (/^At 17:00: \d+ of \d+ in the sun/.test(v[0]) && v[1].length === 6 && v[1].every((t) => /^\d\. Test café \d+ \| until \d\d:\d\d · \d+ m$/.test(t)) && v[2] === 'Terraces in the sun' && v[3] === 'Coming days · sunniest café' && v[4] === '17:00') || JSON.stringify(v) },
  // the list against the sun itself: every one shown is in the sun now and until the time given, those with an hour left come first, nearest first
  { eval: `const n = __S.track.n, k = __S.tIdx, v = __S.vis, left = (i) => { let q = k; while (q < n && v.clr[i * n + q] > 0) q++; return (q - k) * 5; }, d = (i) => Math.hypot(__S.cand.x[i] - __S.cxy[0], __S.cand.y[i] - __S.cxy[1]);
      const all = [...Array(__S.cand.n).keys()].filter((i) => left(i) > 0), long = all.filter((i) => left(i) >= 60).sort((a, b) => d(a) - d(b)), ids = [...document.querySelectorAll('#top .it')].map((e) => +e.dataset.i);
      [+document.getElementById('cafeSum').textContent.match(/: (\\d+) of/)[1] === all.length, ids.join() === long.slice(0, 6).join(), all.length < __S.cand.n]`, label: 'the right ones, nearest first', expect: (v) => v.every(Boolean) || v },
  { eval: "let inside = 0, far = 0; for (let i = 0; i < __S.cand.n; i++) { if (Core.inBuilding(__S.scene, __S.cand.x[i], __S.cand.y[i])) inside++; const q = __S.cand.info[i], [x, y] = __S.scene.proj.toXY(q.lat, q.lon); if (Math.hypot(x - __S.cand.x[i], y - __S.cand.y[i]) > 50) far++; } [inside, far, __S.cand.n > 100]", label: 'terraces are outside, in front of their house', expect: (v) => (v[0] === 0 && v[1] === 0 && v[2]) || v },
  { shot: 'list', viewport: true },
  { eval: "document.querySelector('#top .it').click(); await new Promise((r) => setTimeout(r, 700)); [document.getElementById('spotInfo').innerText.replace(/\\n+/g, ' | '), document.getElementById('ansGo').innerText]", label: 'a café’s card', expect: (v) => (/^Test café \d+ \| \S.* with outdoor seating\. Sun on the pavement in front \| In the sun .*\| At 17:00: in the sun/.test(v[0]) && /^Sun 21 Jun: sun /.test(v[1]) && /Test café/.test(v[1])) || v },
  { shot: 'card', viewport: true },
  // before sunrise and in the evening: still names to choose from, those with the longest sun of the day, and a tap goes to its start
  L.atTime('22:00'), { eval: "[" + rows + ", document.getElementById('cafeSum').textContent]", label: 'after sunset', expect: (v) => (/^At 22:00: 0 of \d+ in the sun\. The longest sun this day:$/.test(v[1]) && v[0].length === 6 && v[0].every((t) => /^\d\. Test café \d+ \| \d\d:\d\d–\d\d:\d\d · \d+ (m|km)$|^\d\. Test café \d+ \| \d\d:\d\d–\d\d:\d\d · [\d.]+ km$/.test(t))) || JSON.stringify(v) },
  { eval: "const e = document.querySelector('#top .it'), i = +e.dataset.i, from = e.innerText.match(/(\\d\\d:\\d\\d)–/)[1]; e.click(); await new Promise((r) => setTimeout(r, 300)); [__S.sel === i, document.querySelector('#tNow b').textContent === from, /^At \\S+: [1-9]\\d* of/.test(document.getElementById('cafeSum').textContent)]", label: 'tapped: that café when its sun begins', expect: (v) => v.every(Boolean) || v },
  L.atTime('04:30'), { eval: "[" + rows + ".length, document.getElementById('cafeSum').textContent]", label: 'before sunrise', expect: (v) => (v[0] === 6 && /^At 04:30: 0 of/.test(v[1])) || v },
  // a new search keeps the view; another view, or the moon, brings the spots back
  L.pin(52.4975, 13.4200, true), { sleep: 300 }, opened, { eval: "[__S.cafe, __S.cand.type[0], document.querySelector('.chip.on[data-mode]').id]", label: 'open again after a new search', expect: (v) => (v[0] && v[1] === 4 && v[2] === 'chipCafe') || v },
  { eval: "document.getElementById('chipTotal').click(); [__S.cafe, __S.mode, __S.cand.n > 1000, __S.vis.mins.length === __S.cand.n, document.getElementById('topH').textContent]", label: 'back to the spots', expect: (v) => (!v[0] && v[1] === 'total' && v[2] && v[3] && v[4] === 'Sunniest spots') || v },
  { eval: "document.getElementById('chipCafe').click(); 1" }, opened,
  { eval: "document.querySelector('#bodySeg [data-b=moon]').click(); [__S.cafe, __S.cand.n > 1000, " + chip + ", document.getElementById('topH').textContent, __S.vis.mins.length === __S.cand.n]", label: 'to the moon', expect: (v) => (!v[0] && v[1] && v[2] && v[3] === 'Best spots' && v[4]) || v },
  // something else chosen while the cafés are still being worked out: that wins
  { eval: "document.querySelector('#bodySeg [data-b=sun]').click(); document.getElementById('chipCafe').click(); const busy = __S.busy; document.querySelector('#bodySeg [data-b=moon]').click(); [busy, __S.body]", label: 'the moon while they load', expect: (v) => (v[0] && v[1] === 'moon') || v }, { wait: '!__S.busy', label: 'done', ms: 30000 },
  { eval: "[__S.cafe, __S.cand.n > 1000, document.getElementById('topH').textContent, document.getElementById('status').textContent]", label: 'the moon stays', expect: (v) => (!v[0] && v[1] && v[2] === 'Best spots' && v[3] === '') || v },
  { eval: "document.querySelector('#bodySeg [data-b=sun]').click(); document.getElementById('chipCafe').click(); document.getElementById('chipTotal').click(); 1" }, { wait: '!__S.busy', label: 'done', ms: 30000 },
  { eval: "[__S.cafe, __S.mode, document.querySelector('.chip.on[data-mode]').id]", label: 'another view while they load', expect: (v) => (!v[0] && v[1] === 'total' && v[2] === 'chipTotal') || v },
  // a search started while they load: the cafés open there
  { eval: "document.getElementById('chipCafe').click(); document.getElementById('radius').dispatchEvent(new Event('change')); document.getElementById('go').click(); 1" }, opened,
  { eval: "document.getElementById('chipNow') && 1; __S.cafe && __S.cand.type[0] === 4", label: 'open after that search', expect: (v) => v === true },
  { requests: true, label: 'the list came from the app’s own files, once', expect: (urls) => urls.filter((u) => /cafes\.json/.test(u)).length === 1 || urls.filter((u) => /cafes/.test(u)).join(' ') },
  // outside Berlin
  { eval: "localStorage.setItem('moonspots-streets', '1'); localStorage.setItem('moonspots-body', 'sun'); location.reload(); 1" }, { sleep: 800 }, ...L.ready,
  L.pin(47.4464, 12.3922), { sleep: 600 }, ...L.search, L.setDate('2026-06-21'), L.atTime('15:00'),
  { eval: "window.__reqs = performance.getEntriesByType('resource').length; document.getElementById('chipCafe').click(); 1" }, opened,
  { eval: "document.querySelector('#top .it').click(); [__S.cand.n > 20, performance.getEntriesByType('resource').length === window.__reqs, document.getElementById('topH').textContent, [...document.querySelectorAll('#top .it b')].every((b) => b.textContent.length > 1), document.getElementById('cafeNote').textContent]", label: 'Kitzbühel: from the tiles already there, and honest about tables outside',
    expect: (v) => (v[0] && v[1] && v[2] === 'Cafés in the sun' && v[3] && /(not known if it has tables outside|Beer garden with outdoor seating)(\. Sun on the pavement in front)?$/.test(v[4])) || JSON.stringify(v) },
  { shot: 'far', viewport: true },
  L.noErrors
];
