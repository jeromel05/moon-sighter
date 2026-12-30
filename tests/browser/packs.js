// District downloads: a built-in search needs none; a search in "Test north" asks, downloads and finds spots;
// the district shows in Settings, survives a reload, and can be removed again (leaving nothing stored).
const L = require('./lib');
const [la, lo] = L.NORTH, asked = "!document.getElementById('packAsk').classList.contains('hide')";
const tilesStored = "await new Promise((r) => { const q = indexedDB.open('moonspots-packs'); q.onsuccess = () => { const c = q.result.transaction('tiles').objectStore('tiles').count(); c.onsuccess = () => r(c.result); }; })";
module.exports = [
  ...L.ready,
  { eval: "({ format: __S.baked.format, packs: __S.baked.packs.map((p) => p.name), stored: __S.packsHave.size, builtin: __S.bundled.size, all: __S.baked.have.length })", label: 'test site', expect: (v) => (v.format === 'moonspots-tiles/2' && v.packs.join() === 'Test north,Test south' && v.stored === 0 && v.builtin < v.all) || JSON.stringify(v) },
  // Kreuzberg is built in: no question
  ...L.search,
  { eval: asked, label: 'no download question for Kreuzberg', expect: (v) => v === false },
  // the north of the test area is not: the app asks first
  L.pin(la, lo, true),
  { wait: asked, label: 'asks before downloading', ms: 20000 },
  { eval: "[document.getElementById('packMsg').textContent, document.getElementById('go').classList.contains('gone')]", label: 'the question', expect: (v) => (/^Map data for Test north isn’t on this device yet\. Download it once \([\d.]+ MB\)/.test(v[0]) && v[1]) || v },
  { shot: 'ask', viewport: true },
  { eval: "document.getElementById('packYes').click(); 1" },
  { wait: "__S.cand && __S.vis && !__S.busy && __S.bakedKey.includes('20_27') && document.querySelector('#nights .it')", label: 'results after the download', ms: 120000 },
  { eval: "({ stored: [...__S.packsHave.keys()], spots: __S.cand.n, buildings: __S.scene.stats.buildings, status: document.getElementById('status').textContent })", label: 'downloaded', expect: (v) => (v.stored.join() === 'test-north' && v.spots > 300 && v.buildings > 1000 && v.status === '') || JSON.stringify(v) },
  { eval: tilesStored, label: 'tiles stored', expect: (v) => v === 10 || v + ' tiles' },
  { eval: "[...document.querySelectorAll('#packList .it')].map((d) => d.innerText.replace(/\\n/g, ' '))", label: 'Settings', expect: (v) => (/^Test north\s*on this device\s*Remove/.test(v[0]) && /^Test south\s*[\d.]+ MB\s*Download/.test(v[1])) || v },
  // after a reload the district is still there: no second question
  { cdp: 'Page.reload' }, { sleep: 500 }, ...L.ready,
  { eval: '__S.packsHave.size', label: 'remembered after reload', expect: (v) => v === 1 },
  L.pin(la, lo, true),
  { wait: "(__S.cand && __S.vis && !__S.busy && document.querySelector('#nights .it')) || " + asked, label: 'second search', ms: 120000 },
  { eval: asked, label: 'no second question', expect: (v) => v === false },
  // pretend the app was updated with newer data for it: after a reload it offers the update, which replaces it
  { eval: "await new Promise((r) => { const q = indexedDB.open('moonspots-packs'); q.onsuccess = () => { const st = q.result.transaction('packs', 'readwrite').objectStore('packs'); const g = st.get('test-north'); g.onsuccess = () => { g.result.file = 'packs/test-north-old.ndjson.gz'; st.put(g.result, 'test-north').onsuccess = () => r(1); }; }; })", label: 'make the stored district older' },
  { cdp: 'Page.reload' }, { sleep: 500 }, ...L.ready,
  { eval: "[!document.getElementById('updAsk').classList.contains('hide'), document.getElementById('updMsg').textContent]", label: 'update offered', expect: (v) => (v[0] && /^Newer map data is available for Test north \([\d.]+ MB\)\.$/.test(v[1])) || v },
  // (searched with the older data first: after the update, a search there reads the new tiles)
  L.pin(la, lo, true), { wait: "__S.cand && __S.vis && !__S.busy", label: 'searched with the older data', ms: 60000 },
  { eval: "window.__sc0 = __S.scene; document.getElementById('updYes').click(); 1" },
  { wait: "__S.packsHave.get('test-north').file === 'packs/test-north.ndjson.gz' && /updated/.test(document.getElementById('status').textContent)", label: 'updated', ms: 60000 },
  { eval: "[document.getElementById('updAsk').classList.contains('hide'), document.getElementById('status').textContent]", label: 'offer gone', expect: (v) => (v[0] && v[1] === 'Map data updated.') || v },
  // the update's progress went to the bar, not onto the search button (it once said "Searching … 100%" with no search running)
  { eval: "const g = document.getElementById('go'); [g.textContent, g.classList.contains('gone')]", label: 'search button after the update', expect: (v) => (v[0] === 'Find moon spots here' && !v[1]) || v },
  { eval: "document.getElementById('go').click(); 1" }, { wait: "!__S.busy && __S.vis && __S.hor", label: 'searched again', ms: 60000 },
  { eval: "[__S.scene !== window.__sc0, __S.bakedKey.includes('20_27')]", label: 'with the new data', expect: (v) => (v[0] && v[1]) || v },
  { eval: tilesStored, label: 'still 10 tiles stored', expect: (v) => v === 10 || v + ' tiles' },
  // remove it in Settings: the stored tiles go too
  { eval: "document.querySelector('#packList button[data-a=rm]').click(); await new Promise((r) => setTimeout(r, 500)); __S.packsHave.size", label: 'remove', expect: (v) => v === 0 },
  { eval: tilesStored, label: 'nothing left stored', expect: (v) => v === 0 || v + ' tiles left' },
  // outside the region the app covers: a search button, since a search there can use the street map (06-streets.js, asked
  // first); with the street map off, none (and if a search is started anyway, it says why there are no spots)
  L.pin(52.30, 13.10), { eval: "document.getElementById('go').classList.contains('gone')", label: 'outside the region, street map not answered yet: a search button', expect: (v) => v === false },
  { eval: "const c = document.getElementById('mapFar'); c.click(); c.click(); [c.checked, document.getElementById('go').classList.contains('gone')]", label: 'street map off: no search button', expect: (v) => (!v[0] && v[1]) || v },
  { eval: "document.getElementById('go').click(); 1" }, { sleep: 800 },
  { eval: "document.getElementById('status').textContent", label: 'outside the region', expect: (v) => v === 'Spots can be searched here with the street map: Settings → Streets and buildings outside Berlin.' || v },
  // the demo city chosen while a search waits for the answer about a download: the question goes with the search
  L.pin(...L.SOUTH, true), { wait: asked, label: 'asks for Test south', ms: 20000 },
  { eval: "document.getElementById('btnDemo').click(); await new Promise((r) => setTimeout(r, 300)); [" + asked + ", __S.busy, /Demo/.test(__S.source)]", label: 'the demo city: the question is gone', expect: (v) => (!v[0] && !v[1] && v[2]) || v },
  L.noErrors
];
