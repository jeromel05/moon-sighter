// The bigger map: the button under the compass puts the map card over the whole screen (above the tab bar, with the legend
// still under the map), the map drawn at its new size; the button, the back button and Escape put it back, at the same
// place on the page. In red night mode the card still covers the screen (a filter on main would pin it to main instead).
const L = require('./lib');
const wait = (ms) => `await new Promise((r) => setTimeout(r, ${ms}));`;
const card = "(() => { const r = document.getElementById('mapCard').getBoundingClientRect(), m = document.getElementById('map'), w = m.parentElement, lg = document.getElementById('legend').getBoundingClientRect(), t = document.getElementById('tabs').getBoundingClientRect(); " +
  "return { top: Math.round(r.top), h: Math.round(r.height), vh: innerHeight, mapH: m.clientHeight, wrapH: w.clientHeight, px: m.height, dpr: devicePixelRatio, legend: lg.bottom <= innerHeight + 1 && lg.height > 0, " +
  "tabsCovered: document.getElementById('mapCard').contains(document.elementFromPoint(innerWidth / 2, t.top + t.height / 2)), max: document.getElementById('mapCard').classList.contains('max'), " +
  "label: document.getElementById('mapBig').getAttribute('aria-label'), state: history.state, y: Math.round(scrollY) }; })()";
const big = (v) => v.max && v.top === 0 && Math.abs(v.h - v.vh) <= 1 && v.mapH === v.wrapH && v.mapH > v.vh * 0.6 && Math.abs(v.px - Math.round(v.mapH * Math.min(v.dpr, 3))) <= 1 && v.legend && v.tabsCovered && v.label === 'Smaller map' && v.state && v.state.mapmax;
module.exports = [
  ...L.ready, ...L.search,
  { eval: "window.scrollTo(0, 120); " + wait(150) + "window.__h0 = document.getElementById('map').clientHeight; " + card, label: 'small map, a little scrolled', expect: (v) => (!v.max && v.label === 'Larger map' && v.y === 120 && !v.state) || JSON.stringify(v) },
  { eval: "document.getElementById('mapBig').click(); " + wait(200) + card, label: 'bigger: over the whole screen and the tab bar, legend in view, map redrawn at its size', expect: (v) => big(v) || JSON.stringify(v) },
  { shot: 'big', viewport: true },
  // panning and zooming still work, and the spots are still there to tap
  { eval: "const V = __S.view, s0 = V.scale; document.getElementById('map').dispatchEvent(new WheelEvent('wheel', { deltaY: -200, clientX: 150, clientY: 300, bubbles: true, cancelable: true })); " + wait(100) + "V.scale > s0", label: 'zooming in the bigger map', expect: (v) => v === true },
  { eval: "history.back(); " + wait(400) + "const v = " + card + "; v.h0 = window.__h0; v", label: 'back button: the small map again, same height, same place on the page', expect: (v) => (!v.max && v.label === 'Larger map' && v.mapH === v.h0 && v.y === 120 && !v.tabsCovered && !v.state) || JSON.stringify(v) },
  { eval: "document.querySelector('#tabs .on').dataset.tab + location.hash", label: 'still on the map tab', expect: (v) => v === 'map' || v },
  { eval: "document.getElementById('mapBig').click(); " + wait(200) + "document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); " + wait(400) + card, label: 'Escape: small again, and its history step gone', expect: (v) => (!v.max && !v.state && v.y === 120) || JSON.stringify(v) },
  { eval: "document.getElementById('mapBig').click(); " + wait(200) + "document.getElementById('mapBig').click(); " + wait(400) + card, label: 'the button again: small, history step gone', expect: (v) => (!v.max && !v.state && v.y === 120) || JSON.stringify(v) },
  // red night mode: the filter moves to the card, which must still cover the screen
  { eval: "document.getElementById('redBtn').click(); document.getElementById('mapBig').click(); " + wait(200) + "const v = " + card + "; v.filter = getComputedStyle(document.getElementById('mapCard')).filter; v.mainFilter = getComputedStyle(document.querySelector('main')).filter; v", label: 'red night mode: still the whole screen, still grey-red', expect: (v) => (big(v) && /grayscale/.test(v.filter) && v.mainFilter === 'none') || JSON.stringify(v) },
  { eval: "history.back(); " + wait(400) + "document.getElementById('redBtn').click(); [document.getElementById('mapCard').classList.contains('max'), getComputedStyle(document.getElementById('mapCard')).filter]", label: 'and back', expect: (v) => JSON.stringify(v) === '[false,"none"]' || JSON.stringify(v) },
  // forward after back opens it again (as browsers do), and back closes it again
  { eval: "document.getElementById('mapBig').click(); " + wait(200) + "history.back(); " + wait(400) + "const a = document.getElementById('mapCard').classList.contains('max'); history.forward(); " + wait(400) + "const b = document.getElementById('mapCard').classList.contains('max'); history.back(); " + wait(400) + "[a, b, document.getElementById('mapCard').classList.contains('max'), !!history.state]", label: 'back, forward, back: small, big, small', expect: (v) => JSON.stringify(v) === '[false,true,false,false]' || JSON.stringify(v) },
  // the page under it is out of reach of the keyboard (inert), and back in reach afterwards
  { eval: "const ids = ['tabs', 'moonCard', 'topbar', 'mapCard', 'mapBig']; document.getElementById('mapBig').click(); " + wait(200) + "const a = ids.map((i) => document.getElementById(i).inert); document.getElementById('mapBig').click(); " + wait(400) + "a.concat(ids.map((i) => document.getElementById(i).inert))", label: 'inert behind it: tab bar, cards, top bar; not the map card', expect: (v) => JSON.stringify(v) === '[true,true,true,false,false,false,false,false,false,false]' || JSON.stringify(v) },
  // opened right as the map tab comes back (its entrance animation moves it): still the whole screen
  { eval: "__ev.showTab('events'); " + wait(200) + "__ev.showTab('map'); document.getElementById('mapBig').click(); const v = " + card + "; " + wait(400) + "const w = " + card + "; document.getElementById('mapBig').click(); " + wait(400) + "[v, w]", label: 'opened during the tab animation and its step back: the whole screen at once and after, and a history step', expect: (v) => (big(Object.assign({}, v[0], { state: { mapmax: true } })) && big(v[1]) && v[0].mapH === v[1].mapH) || JSON.stringify(v) }, // (its history step follows once the tab bar's step back lands)
  // leaving the map tab while big (out of reach now, but just in case): small again, its history step becomes the tab's,
  // so one back returns to the map
  { eval: "document.getElementById('mapBig').click(); " + wait(200) + "const n = history.length; __ev.showTab('events'); " + wait(200) + "const a = [document.getElementById('mapCard').classList.contains('max'), location.hash, history.length - n]; history.back(); " + wait(400) + "a.concat(document.querySelector('#tabs .on').dataset.tab, history.state)", label: 'leaving the tab closes it; one step; back returns to the map', expect: (v) => JSON.stringify(v) === '[false,"#events",0,"map",null]' || JSON.stringify(v) },
  L.noErrors
];
