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
  { shot: 'german', viewport: true },
  { cdp: 'Emulation.setDeviceMetricsOverride', params: { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false } }, { sleep: 500 },
  { eval: "window.dispatchEvent(new Event('resize')); 1" }, { sleep: 300 },
  { eval: audit, label: 'German, desktop', expect: clean },
  { eval: "window.scrollTo(0, 0); 1" }, { shot: 'desktop', viewport: true },
  L.noErrors
];
