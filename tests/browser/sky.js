// The Sky tab fits the phone's screen and does not scroll, so a finger on the 3D view always turns it (a vertical swipe
// used to scroll the page instead). The planets and stars are a third view in the same place, following the 3D clock.
const L = require('./lib');
const swipe = (x, y0, y1) => ({ touch: [{ type: 'touchStart', touchPoints: [{ x, y: y0, id: 1 }] }]
  .concat([1, 2, 3, 4, 5, 6, 7, 8].map((k) => ({ type: 'touchMove', touchPoints: [{ x, y: y0 + (y1 - y0) * k / 8, id: 1 }] })))
  .concat([{ type: 'touchEnd', touchPoints: [] }]) });
const hash = "(() => { const d = document.getElementById('v3').toDataURL(); let h = 0; for (let i = 0; i < d.length; i += 7) h = (h * 31 + d.charCodeAt(i)) | 0; return h; })()";
// [page height fits the screen, scrollY, view's box height, card bottom vs tab bar top]
const fit = "const bar = document.getElementById('tabs').getBoundingClientRect(), card = document.getElementById('card3d').getBoundingClientRect(); [document.documentElement.scrollHeight <= innerHeight, scrollY, Math.round(document.getElementById('v3box').getBoundingClientRect().height), Math.round(bar.top - card.bottom)]";
// the caption under the controls: how many lines it has, whether each fits its line without being cut off, its texts
const capLines = "(() => { const c = document.getElementById('v3cap'), d = [...c.children]; return { n: d.length, fit: d.every((x) => x.scrollWidth <= x.clientWidth && x.getBoundingClientRect().height < 26), t: d.map((x) => x.innerText) }; })()";
module.exports = [
  ...L.ready,
  { eval: "window.scrollTo(0, 400); 1" }, // the map tab scrolled down a little first
  L.tab('sky'), { sleep: 300 },
  { eval: fit, label: 'Sky tab fits the screen (no scroll, the view takes the room, the card ends above the tab bar)', expect: (v) => (v[0] && v[1] === 0 && v[2] >= 280 && v[3] >= 0 && v[3] <= 16) || v },
  { eval: "[getComputedStyle(document.getElementById('v3')).touchAction, document.getElementById('v3').width === Math.round(document.getElementById('v3').clientWidth * devicePixelRatio), document.getElementById('v3').height === Math.round(document.getElementById('v3').clientHeight * devicePixelRatio)]", label: 'the view takes every gesture, drawn at its full size', expect: (v) => (v[0] === 'none' && v[1] && v[2]) || v },
  // simpler controls: no day buttons, a small reset symbol, a legend that names every kind of line
  { eval: "const r = document.getElementById('v3reset'), b = r.getBoundingClientRect(); [!!document.getElementById('v3back'), !!document.getElementById('v3fwd'), Math.round(b.width), r.getAttribute('aria-label'), !!r.querySelector('svg'), r.textContent.trim()]", label: 'no day buttons; reset is a small symbol', expect: (v) => (!v[0] && !v[1] && v[2] <= 50 && v[3] === 'Reset view' && v[4] && v[5] === '') || v },
  { eval: "document.getElementById('v3leg').innerText.replace(/\\s+/g, ' ')", label: 'legend: path, daylight and the grid (no skyline without a spot)', expect: (v) => /^path to come hidden daylight 30° · 60° 4 weeks Constellations$/.test(v) || v },
  // the text below: two short lines, each on one line
  { eval: capLines, label: 'sky caption: two lines', expect: (v) => (v.n === 2 && v.fit && /^Rise \d\d:\d\d \w+ · Set \d\d:\d\d \w+$/.test(v.t[0]) && /^(Highest \d+° at \d\d:\d\d|New moon: .*|Thin crescent: .*)$/.test(v.t[1]) && !/Play/.test(v.t.join())) || JSON.stringify(v) },
  { eval: "document.querySelector('.chip[data-v=orbit]').click(); await new Promise((r) => setTimeout(r, 300)); 1" },
  { eval: capLines, label: 'orbit caption: two lines', expect: (v) => (v.n === 2 && v.fit) || JSON.stringify(v) },
  { eval: "document.querySelector('.chip[data-v=sky]').click(); 1" },
  { eval: "window.__h0 = " + hash + "; const r = document.getElementById('v3').getBoundingClientRect(); [Math.round(r.left + r.width / 2), Math.round(r.top + r.height * 0.3), Math.round(r.top + r.height * 0.8)]", label: 'view' },
  swipe(180, 180, 330), { sleep: 200 },
  { eval: "[" + hash + " !== window.__h0, scrollY]", label: 'a vertical swipe on the view tilts it and leaves the page still', expect: (v) => (v[0] && v[1] === 0) || v },
  // planets and stars: in the view's place, scrolling inside if long, following the 3D clock
  { eval: "document.getElementById('chipList').click(); await new Promise((r) => setTimeout(r, 200)); const s = document.getElementById('stars'); [getComputedStyle(document.getElementById('v3')).display, s.offsetHeight > 200, document.getElementById('v3leg').classList.contains('hide'), /Jupiter|Orion|Big Dipper|Gemini|Nothing bright/.test(s.innerText), scrollY]", label: 'Planets & stars replaces the view', expect: (v) => (v[0] === 'none' && v[1] && v[2] && v[3] && v[4] === 0) || v },
  { eval: "const before = document.getElementById('stars').innerText; for (let i = 0; i < 6; i++) { const sl = document.getElementById('v3slider'); sl.value = +sl.value + 144; sl.dispatchEvent(new Event('input')); } await new Promise((r) => setTimeout(r, 300)); [document.getElementById('stars').innerText !== before, document.getElementById('stars').innerText.match(/\\d\\d:\\d\\d/) ? 1 : 0, document.getElementById('v3t').innerText]", label: 'the list follows the 3D clock', expect: (v) => v[0] || v },
  { eval: fit, label: 'still no scroll with the list', expect: (v) => (v[0] && v[1] === 0) || v },
  { eval: "document.getElementById('v3cap').innerText", label: 'the caption is about the list', expect: (v) => /^Bright enough to see from the city\nat the time shown below\.$/.test(v) || v },
  { shot: 'list', viewport: true },
  { eval: "document.querySelector('.chip[data-v=sky]').click(); 1" }, { sleep: 200 },
  { shot: 'sky', viewport: true },
  // with a chosen spot the skyline is drawn, and the legend names it
  L.tab('map'), ...L.search, { eval: "__ev.select(Math.floor(__S.cand.n / 2)); 1" }, L.tab('sky'), { sleep: 300 },
  { eval: "document.getElementById('v3leg').innerText.replace(/\\s+/g, ' ')", label: 'legend with a spot: the skyline too', expect: (v) => /^path to come hidden daylight skyline 30° · 60° 4 weeks Constellations$/.test(v) || v },
  { eval: capLines, label: 'caption with a spot: still two lines', expect: (v) => (v.n === 2 && v.fit) || JSON.stringify(v) },
  { eval: fit, label: 'and the tab still fits the screen', expect: (v) => (v[0] && v[1] === 0 && v[2] >= 250) || v },
  // German labels fit on the three chips without wrapping
  { eval: "localStorage.setItem('moonspots-lang', 'de'); location.reload(); 1" }, { sleep: 1000 }, ...L.ready, L.tab('sky'), { sleep: 300 },
  { eval: "[...document.querySelectorAll('#v3chips .chip')].map((b) => b.textContent + ':' + Math.round(b.getBoundingClientRect().height))", label: 'German chips on one line', expect: (v) => v.every((x) => +x.split(':')[1] <= 44) || v },
  { eval: capLines, label: 'German caption: two lines', expect: (v) => (v.n === 2 && v.fit && /^Aufgang \d\d:\d\d \w+ · Untergang \d\d:\d\d \w+$/.test(v.t[0])) || JSON.stringify(v) },
  { eval: fit, label: 'German: fits too', expect: (v) => (v[0] && v[1] === 0 && v[2] >= 260) || v },
  { shot: 'sky-de', viewport: true },
  // back on the map, the page scrolls as before
  L.tab('map'), { eval: "[document.body.classList.contains('skytab'), getComputedStyle(document.querySelector('main')).overflow, getComputedStyle(document.querySelector('main')).display]", label: 'map tab: the page scrolls as before', expect: (v) => (!v[0] && v[1] === 'visible' && v[2] === 'block') || v },
  // a phone on its side is too short for it all: the tab scrolls again, and every control can be reached
  { cdp: 'Emulation.setDeviceMetricsOverride', params: { width: 780, height: 360, deviceScaleFactor: 3, mobile: true, screenOrientation: { type: 'landscapePrimary', angle: 90 } } }, { sleep: 300 },
  L.tab('sky'), { sleep: 300 },
  { eval: "const c = document.getElementById('v3cap').getBoundingClientRect(); [document.documentElement.scrollHeight > innerHeight, Math.round(c.bottom + scrollY) <= document.documentElement.scrollHeight, Math.round(document.getElementById('v3box').getBoundingClientRect().height)]", label: 'landscape: scrolls, nothing cut off', expect: (v) => (v[0] && v[1] && v[2] >= 250) || v },
  L.noErrors
];
