// Layout audit on a narrow phone (360 px), in English and German, before and after a search, and on a desktop:
// nothing may stick out sideways, buttons and fields must be at least 38 px tall, and button labels must not wrap.
const L = require('./lib');
const audit1 = `(() => {
  const W = innerWidth, out = [];
  if (document.documentElement.scrollWidth > W) out.push('page scrolls sideways: ' + document.documentElement.scrollWidth + ' > ' + W);
  for (const e of document.querySelectorAll('body *')) {
    const r = e.getBoundingClientRect(); if (!r.width || !e.offsetParent && getComputedStyle(e).position !== 'fixed') continue;
    if (e.closest('#redveil') || e.closest('.hide') || getComputedStyle(e).visibility === 'hidden') continue;
    const name = e.tagName + (e.id ? '#' + e.id : '') + ' "' + (e.textContent || '').trim().slice(0, 25) + '"';
    if (r.right > W + 0.5 || r.left < -0.5) out.push('sticks out: ' + name + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
    const control = /^(BUTTON|SELECT|INPUT)$/.test(e.tagName) && !/^(checkbox|file|range|date)$/.test(e.type);
    if (control && r.height < 38) out.push('too small to tap: ' + name + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
    if (e.tagName === 'BUTTON' && r.height > 50 && !e.classList.contains('fab') && !e.closest('#tabs')) out.push('label wraps: ' + name + ' ' + Math.round(r.height) + ' px tall');
    if (e.tagName === 'SELECT' && e.scrollWidth > e.clientWidth + 1) out.push('text cut off: ' + name);
  }
  return out;
})()`;
// every tab in turn, then back to the map
const audit = `await (async () => { const out = []; for (const t of ['map', 'sky', 'events', 'settings']) { document.getElementById('tb-' + t).click(); await new Promise((r) => setTimeout(r, 300)); out.push(...${audit1}.map((x) => t + ': ' + x)); } document.getElementById('tb-map').click(); return out; })()`;
const clean = (v) => v.length === 0 || v.join(' | ');
const openAll = { eval: "document.getElementById('about').open = true; document.getElementById('advanced').open = true; 1" };
module.exports = [
  ...L.ready, openAll,
  { eval: audit, label: 'English, first screen', expect: clean },
  ...L.search, { eval: "document.querySelector('#top .it').click(); 1" }, { sleep: 400 },
  { eval: audit, label: 'English, with results', expect: clean },
  // the map and the chart of the night on one screen, without scrolling: the whole map below the date bar, the whole chart above the tab bar
  { eval: "window.scrollTo(0, 0); const r = (id) => document.getElementById(id).getBoundingClientRect(); [Math.round(r('map').top - r('topbar').bottom), Math.round(r('tabs').top - r('tl').bottom), Math.round(r('map').height)]", label: 'map and chart both in view', expect: (v) => (v[0] >= 0 && v[1] >= 0 && v[2] >= 260) || v },
  { eval: "document.querySelector('#bodySeg [data-b=sun]').click(); 1" }, { sleep: 400 },
  { eval: audit, label: 'English, sun mode', expect: clean },
  { eval: "document.querySelector('#bodySeg [data-b=moon]').click(); localStorage.setItem('moonspots-lang', 'de'); location.reload(); 1" }, { sleep: 1000 }, ...L.ready, openAll,
  { eval: audit, label: 'German, first screen', expect: clean },
  ...L.search, { eval: "document.querySelector('#top .it').click(); 1" }, { sleep: 400 },
  { eval: audit, label: 'German, with results', expect: clean },
  { eval: "document.getElementById('shareBtn').click(); 1" }, { sleep: 300 },
  { eval: audit, label: 'German, sharing a spot', expect: clean },
  { eval: "document.getElementById('shareX').click(); document.querySelector('#bodySeg [data-b=sun]').click(); document.getElementById('chipCafe').click(); 1" }, { wait: '__S.cafe && !__S.busy', label: 'cafés', ms: 60000 }, { sleep: 300 },
  { eval: audit, label: 'German, cafés in the sun', expect: clean },
  { eval: "document.querySelector('#bodySeg [data-b=moon]').click(); location.hash = '#meet=52.49910_13.41750_moon_202611242100'; 1" }, { sleep: 500 },
  { eval: audit, label: 'German, a shared meeting point', expect: clean },
  { eval: "document.getElementById('ansX').click(); 1" },
  { shot: 'german', viewport: true },
  { cdp: 'Emulation.setDeviceMetricsOverride', params: { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false } }, { sleep: 500 },
  { eval: "window.dispatchEvent(new Event('resize')); 1" }, { sleep: 300 },
  { eval: audit, label: 'German, desktop', expect: clean },
  { eval: "window.scrollTo(0, 0); 1" }, { shot: 'desktop', viewport: true },
  // a small phone (320 × 568): the map leaves the chart of the night in view above the tab bar, and the Sky tab, too short
  // for the view and all its controls, scrolls so that none of them stays hidden behind the tab bar (they once did)
  { cdp: 'Emulation.setDeviceMetricsOverride', params: { width: 320, height: 568, deviceScaleFactor: 2, mobile: true } }, { sleep: 400 },
  { eval: "window.dispatchEvent(new Event('resize')); window.scrollTo(0, 0); await new Promise((r) => setTimeout(r, 300)); const r = (id) => document.getElementById(id).getBoundingClientRect(); [Math.round(r('tl').bottom), Math.round(r('tabs').top), Math.round(r('map').height)]", label: '320 × 568: chart above the tab bar', expect: (v) => (v[0] <= v[1] && v[2] >= 200) || v },
  L.tab('sky'), { sleep: 300 },
  { eval: "const m = document.querySelector('main'); m.scrollTop = m.scrollHeight; await new Promise((r) => setTimeout(r, 200)); const r = (id) => document.getElementById(id).getBoundingClientRect(); [Math.round(r('v3use').bottom), Math.round(r('v3cap').bottom), Math.round(r('tabs').top), Math.round(r('v3').height)]", label: '320 × 568: Sky tab controls reachable', expect: (v) => (v[0] <= v[2] && v[1] <= v[2] && v[3] >= 190) || v },
  // the Sky tab keeps its scroll position across tabs, and tapping it while open scrolls it back to the top
  { eval: "const m = document.querySelector('main'); m.scrollTop = 40; document.getElementById('tb-map').click(); await new Promise((r) => setTimeout(r, 200)); document.getElementById('tb-sky').click(); await new Promise((r) => setTimeout(r, 200)); const kept = m.scrollTop; document.getElementById('tb-sky').click(); await new Promise((r) => setTimeout(r, 800)); [kept, m.scrollTop]", label: 'Sky tab: scroll kept, then back to the top', expect: (v) => (v[0] >= 1 && v[1] === 0) || v },
  L.tab('map'),
  // a browser's toolbar hiding on scroll changes innerHeight, but not the map's height (it jumped 44 px on an iPhone in Safari)
  { cdp: 'Emulation.setDeviceMetricsOverride', params: { width: 390, height: 664, deviceScaleFactor: 2, mobile: true } }, { sleep: 400 },
  { eval: "window.dispatchEvent(new Event('resize')); await new Promise((r) => setTimeout(r, 200)); const h0 = document.getElementById('map').getBoundingClientRect().height; Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => 750 }); window.dispatchEvent(new Event('resize')); await new Promise((r) => setTimeout(r, 200)); [Math.round(h0), Math.round(document.getElementById('map').getBoundingClientRect().height)]", label: 'toolbar hides: the map keeps its height', expect: (v) => v[0] === v[1] || v },
  L.noErrors
];
