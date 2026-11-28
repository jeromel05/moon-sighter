// Download edge cases: the pin moved while the question is open, a district missing on the data site, and a
// download that fails its fingerprint (rejected, nothing kept).
const L = require('./lib');
const asked = "!document.getElementById('packAsk').classList.contains('hide')", msg = "document.getElementById('packMsg').textContent";
const tilesStored = "await new Promise((r) => { const q = indexedDB.open('moonspots-packs'); q.onsuccess = () => { const c = q.result.transaction('tiles').objectStore('tiles').count(); c.onsuccess = () => r(c.result); }; })";
module.exports = [
  ...L.ready,
  L.pin(...L.NORTH, true), { wait: asked, label: 'asks for Test north', ms: 20000 },
  L.pin(...L.SOUTH, false), { sleep: 200 }, // moved while the question is open
  { eval: "document.getElementById('packYes').click(); 1" },
  { wait: asked + ' && ' + msg + ".includes('Test south')", label: 'follows the pin: asks for Test south', ms: 60000 },
  { eval: '[...__S.packsHave.keys()]', label: 'north downloaded first', expect: (v) => v.join() === 'test-north' || v },
  // the data site does not have the file
  { eval: "__S.baked.host = 'missing/'; document.getElementById('packYes').click(); 1" },
  { wait: "/Download failed/.test(document.getElementById('status').textContent)", label: 'missing district', ms: 30000 },
  { eval: "document.getElementById('status').textContent", label: 'message', expect: (v) => v === 'Download failed: the data site does not have this district yet.' || v },
  // the file arrives, but does not match the fingerprint in the app
  { eval: "__S.baked.host = 'host/'; __S.baked.packs.find((p) => p.id === 'test-south').sha256 = '0'.repeat(64); document.getElementById('go').click(); 1" },
  { wait: asked, ms: 20000 }, { eval: "document.getElementById('packYes').click(); 1" },
  { wait: "/Download failed/.test(document.getElementById('status').textContent) && !__S.busy", label: 'damaged download', ms: 60000 },
  { eval: "[document.getElementById('status').textContent, [...__S.packsHave.keys()].join()]", label: 'rejected', expect: (v) => (v[0] === 'Download failed: the download was damaged.' && v[1] === 'test-north') || v },
  { eval: tilesStored, label: 'only the north tiles stored', expect: (v) => v === 10 || v + ' tiles' },
  // a download started in Settings, then a search in that district straight away: the search waits for that download
  // instead of asking again and fetching the same district a second time
  { eval: "window.__nf = 0; const f0 = window.fetch; window.fetch = (u, ...a) => { if (/test-south/.test(String(u))) __nf++; return f0(u, ...a); }; __S.baked.packs.find((p) => p.id === 'test-south').sha256 = '';" +
      "document.getElementById('tb-settings').click(); await new Promise((r) => setTimeout(r, 100)); document.querySelector('#packList button[data-p=\"test-south\"]').click();" +
      "document.getElementById('tb-map').click(); document.getElementById('go').click(); 1" },
  { wait: "__S.vis && !__S.busy && __S.packsHave.has('test-south')", label: 'search after the Settings download', ms: 60000 },
  { eval: "[__nf, document.getElementById('packAsk').classList.contains('hide'), [...__S.packsHave.keys()].sort().join()]", label: 'one download, no second question',
    expect: (v) => (v[0] === 1 && v[1] === true && v[2] === 'test-north,test-south') || JSON.stringify(v) },
  L.noErrors
];
