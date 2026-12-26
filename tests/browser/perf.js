// Speed on a slow phone: the CPU slowed 4×, a 1 km search, the area growing after it, scrubbing the timeline, and drawing the 3D views.
// (Chrome slows only the page's own thread, so the search, done in workers, looks faster here than on a slow phone.)
// The limits are generous (a test computer may be slow too); the log shows the measured times.
const L = require('./lib');
const ms = (label, js, limit) => ({ label, eval: js, expect: (v) => v <= limit || v + ' ms (limit ' + limit + ')' });
module.exports = [
  { cdp: 'Emulation.setCPUThrottlingRate', params: { rate: 4 } },
  ...L.ready,
  ms('search, 1 km', "const t0 = performance.now(); document.getElementById('go').click(); await new Promise((r) => { const f = () => (__S.vis && !__S.busy ? r() : setTimeout(f, 100)); f(); }); Math.round(performance.now() - t0)", 60000),
  // the area growing afterwards (07-grow.js) must not be felt: the longest the page is held up at a stretch
  // (from when it starts: the map's own redraw after its glide to the results comes before that)
  { wait: "__ev.grow.state === 'growing'", label: 'the area growing', ms: 60000 },
  { eval: "window.__long = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => __long.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] }); window.__n0 = __S.cand.n; 1" },
  { wait: "__ev.grow.state === 'done'", label: 'the area grown', ms: 120000 },
  ms('longest hold-up while the area grows', "if (!(__S.cand.n > __n0)) throw new Error('did not grow'); console.log(__long.join(' ')); Math.max(0, ...__long)", 300),
  { eval: "document.querySelector('#top .it').click(); 1" },
  ms('one timeline step (map, skyline, 3D)', "const cv = document.getElementById('tl'), r = cv.getBoundingClientRect(); const t0 = performance.now(); for (let i = 0; i < 10; i++) { const x = r.left + 40 + i * 20; cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: x, clientY: r.top + 50, pointerType: 'mouse', bubbles: true, pointerId: 1 })); cv.dispatchEvent(new PointerEvent('pointerup', { clientX: x, clientY: r.top + 50, pointerType: 'mouse', bubbles: true, pointerId: 1 })); } Math.round((performance.now() - t0) / 10)", 600),
  // the 3D view draws on the next animation frame (on its own tab only): time each step until that frame is done
  L.tab('sky'),
  ms('one 3D sky frame', "const frame = () => new Promise((r) => requestAnimationFrame(() => r())); await frame(); const t0 = performance.now(); for (let i = 0; i < 5; i++) { const sl = document.getElementById('v3slider'); sl.value = +sl.value + 144; sl.dispatchEvent(new Event('input')); await frame(); } Math.round((performance.now() - t0) / 5)", 400),
  ms('one 3D orbit frame', "const frame = () => new Promise((r) => requestAnimationFrame(() => r())); document.querySelector('.chip[data-v=orbit]').click(); await frame(); const t0 = performance.now(); for (let i = 0; i < 5; i++) { const sl = document.getElementById('v3slider'); sl.value = +sl.value + 144; sl.dispatchEvent(new Event('input')); await frame(); } Math.round((performance.now() - t0) / 5)", 400),
  { wait: "!/Calculating/.test(document.getElementById('nights').textContent)", label: 'coming nights done', ms: 120000 },
  { cdp: 'Emulation.setCPUThrottlingRate', params: { rate: 1 } },
  L.noErrors
];
