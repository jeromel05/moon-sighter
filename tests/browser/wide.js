// A big screen: the bigger map 1920 and 2560 pixels wide over Kitzbühel, zoomed out as far as streets go. The view needs
// more street tiles than the app otherwise keeps in memory: each is read once and stays while it is on the map.
const L = require('./lib');
const size = (width, height) => ({ cdp: 'Emulation.setDeviceMetricsOverride', params: { width, height, deviceScaleFactor: 1, mobile: false } });
const view = "const [x, y] = __ev.mp.toXY(47.4464, 12.3922); Object.assign(__S.view, { cx: x, cy: y, scale: 0.075 }); __ev.drawMap(); await new Promise((r) => setTimeout(r, 500)); 1";
const settled = "__ev.fm.view && [...__ev.fm.view].every((k) => __ev.fm.tiles.has(k))";
const idle = "const v0 = __ev.fm.ver, t0 = new Set(__ev.fm.tiles.values()); await new Promise((r) => setTimeout(r, 1500)); [__ev.fm.view.size, __ev.fm.ver - v0, [...__ev.fm.tiles.values()].filter((t) => !t0.has(t)).length, __ev.fm.loading.size]";
module.exports = [
  size(1920, 1000), ...L.ready,
  { eval: "localStorage.setItem('moonspots-streets', '1'); location.reload(); 1" }, { sleep: 800 }, ...L.ready,
  L.pin(47.4464, 12.3922), { eval: "document.getElementById('mapBig').click(); 1" }, { sleep: 1500 }, { eval: view },
  { wait: settled, label: '1920 wide: every tile of the view read', ms: 30000 }, { sleep: 500 },
  { eval: idle, label: 'more than 32 tiles, none read again while nothing happens', expect: (v) => (v[0] > 32 && v[1] === 0 && v[2] === 0 && v[3] === 0) || JSON.stringify(v) },
  size(2560, 1300), { sleep: 500 }, { eval: view }, { wait: settled + " && __ev.fm.view.size > 48", label: '2560 wide: streets too', ms: 30000 }, { sleep: 500 },
  { eval: idle, label: 'and quiet', expect: (v) => (v[1] === 0 && v[2] === 0 && v[3] === 0) || JSON.stringify(v) },
  // zoomed in again: back to a few dozen in memory once other tiles are read
  { eval: "const [x, y] = __ev.mp.toXY(47.4464, 12.3922); Object.assign(__S.view, { cx: x, cy: y, scale: 0.4 }); __ev.drawMap(); 1" }, { wait: settled, label: 'zoomed in', ms: 20000 },
  { eval: "__ev.fm.tiles.size", label: 'at most 32 kept in memory', expect: (v) => v <= 32 || v },
  L.noErrors
];
