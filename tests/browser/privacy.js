// What the app sends: after a session ("Start at my location" at a made-up position, a search there, a spot, the 3D view, sun mode, a district
// download, the forecast), every request must go to the app's own site, the forecast request must be the fixed
// Berlin grid, and no request, stored value or saved data may contain the position.
const L = require('./lib');
const PIN = [52.50123, 13.41234]; // in the built-in area; its digits must never leave the page
const GRID = 'latitude=52.4,52.4,52.4,52.52,52.52,52.52,52.64,52.64,52.64&longitude=13.15,13.4,13.65,13.15,13.4,13.65,13.15,13.4,13.65&hourly=';
const GEO = "(() => { navigator.geolocation.getCurrentPosition = (ok) => setTimeout(() => ok({ coords: { latitude: 52.50123, longitude: 13.41234, accuracy: 10 } }), 50); })();";
module.exports = [
  { cdp: 'Page.addScriptToEvaluateOnNewDocument', params: { source: GEO } }, ...L.ready, { eval: 'location.reload(); 1' }, { sleep: 800 }, ...L.ready,
  { eval: "document.getElementById('startHere').click(); await new Promise((r) => setTimeout(r, 400)); document.getElementById('latlon').value", label: 'start at my (made-up) location', expect: (v) => v === '52.5012, 13.4123' || v },
  { eval: "document.getElementById('go').click(); 1" }, { wait: "__S.cand && __S.vis && !__S.busy && document.querySelector('#nights .it')", label: 'search', ms: 120000 },
  { eval: "document.querySelector('#top .it').click(); document.getElementById('v3play').click(); await new Promise((r) => setTimeout(r, 1200)); document.getElementById('v3play').click(); document.querySelector('.chip[data-v=orbit]').click(); document.getElementById('next').click(); document.querySelector('#bodySeg [data-b=sun]').click(); await new Promise((r) => setTimeout(r, 500)); document.querySelector('#bodySeg [data-b=moon]').click(); 1", label: 'spot, 3D, next night, sun mode' },
  L.pin(...L.NORTH, true), { wait: "!document.getElementById('packAsk').classList.contains('hide')", ms: 20000 },
  { eval: "document.getElementById('packYes').click(); 1" }, { wait: "__S.packsHave.size === 1 && !__S.busy", label: 'district downloaded', ms: 120000 },
  { requests: true, label: 'every request stays on the app’s own site', expect: (urls) => {
    const site = new URL(urls[0]).origin, away = urls.filter((u) => !u.startsWith(site + '/') && !/^(data|blob):/.test(u));
    return away.length === 0 || 'went elsewhere: ' + away.join(' ');
  } },
  { requests: true, label: 'the forecast asks for the fixed grid only', expect: (urls) => {
    const c = urls.filter((u) => new URL(u).pathname === '/clouds.json');
    return (c.length >= 1 && c.every((u) => u.split('?')[1].startsWith(GRID))) || 'forecast requests: ' + c.join(' ');
  } },
  { requests: true, label: 'a district download names only its file (and terrain only its square)', expect: (urls) => {
    const p = urls.filter((u) => /^https?:/.test(u) && new URL(u).pathname.startsWith('/host/')); // (the page's own address names the test hosts)
    return (p.length >= 1 && p.some((u) => /\/host\/packs\//.test(u)) && p.every((u) => /\/host\/packs\/[a-z-]+\.ndjson\.gz$/.test(u) || /\/host\/terrain\/[NS]\d\d[EW]\d{3}\.bin\.gz$/.test(u))) || 'pack requests: ' + p.join(' '); // a district's file, or a terrain square's
  } },
  { requests: true, label: 'no request contains the position', expect: (urls) => !urls.some((u) => u.includes('50123') || u.includes('41234')) || 'position sent' },
  { eval: "JSON.stringify(Object.assign({}, localStorage))", label: 'stored settings hold no position', expect: (v) => !/50123|41234/.test(v) || 'position stored' },
  { eval: "await new Promise((r) => { const q = indexedDB.open('moonspots', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('features'); g.onsuccess = () => r(g.result == null); }; })", label: 'no saved map area', expect: (v) => v === true },
  L.noErrors
];
