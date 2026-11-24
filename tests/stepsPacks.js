// district packs: built-in search, a search in a district that is not on the device (ask, download, results),
// the pack list in Settings, and the pack surviving a reload. Start with a fresh profile: rm -rf tests/chrome-prof
const S = (e) => 'window.__S.' + e;
const go = (lat, lon) => ({ eval: `__S.lat=${lat};__S.lon=${lon};document.getElementById('latlon').value='${lat}, ${lon}';document.getElementById('latlon').onchange();document.getElementById('go').click();1` });
module.exports = [
  { wait: "document.getElementById('dataInfo').textContent.includes('Built in') && window.__S.packsHave", label: 'index + pack state', ms: 30000 },
  { sleep: 1500 },
  { eval: "JSON.stringify({fmt:__S.baked.format, tiles:__S.baked.have.length, builtin:__S.bundled.size, packs:__S.baked.packs.length, have:[...__S.packsHave.keys()], packRows:document.querySelectorAll('#packList .it').length})", label: 'state' },
  { eval: "__S.view.scale=0.0075;const [x,y]=[0,-2000];__S.view.cx=x;__S.view.cy=y;window.dispatchEvent(new Event('resize'));1" }, { sleep: 600 },
  { shot: 'a-berlin', viewport: true },
  go(52.4990, 13.4177),
  { wait: "!document.getElementById('topCard').classList.contains('hide') && document.querySelector('#nights .it')", label: 'built-in results', ms: 120000 },
  { eval: "'ask shown: ' + !document.getElementById('packAsk').classList.contains('hide') + ' | cand ' + __S.cand.n + ' | ' + document.getElementById('dataInfo').textContent.slice(0,80)", label: 'kreuzberg' },
  go(52.4572, 13.3200),
  { wait: "!document.getElementById('packAsk').classList.contains('hide')", label: 'asks to download', ms: 20000 },
  { eval: "document.getElementById('packMsg').textContent + ' | go: ' + document.getElementById('go').textContent", label: 'question' },
  { shot: 'b-ask', viewport: true },
  { eval: "document.getElementById('packYes').click();1" },
  { sleep: 300 }, { eval: "document.getElementById('status').textContent", label: 'during download' },
  { wait: "!document.getElementById('topCard').classList.contains('hide') && __S.cand && __S.vis && document.querySelector('#nights .it') && __S.bakedKey.includes('_')", label: 'steglitz results', ms: 180000 },
  { eval: "JSON.stringify({have:[...__S.packsHave.keys()], cand:__S.cand.n, edge:[...__S.edge].filter(Boolean).length, bld:__S.scene.stats.buildings, trees:__S.scene.trees.n, status:document.getElementById('status').textContent})", label: 'after download' },
  { shot: 'c-steglitz', viewport: true },
  { eval: "document.getElementById('settings').open=true;document.getElementById('settings').scrollIntoView();1" }, { sleep: 400 },
  { eval: "[...document.querySelectorAll('#packList .it')].map(d=>d.innerText.replace(/\\n/g,' ')).join(' | ')", label: 'pack list' },
  { shot: 'd-settings', viewport: true },
  { cdp: 'Page.reload', params: { ignoreCache: true } }, { sleep: 500 },
  { wait: "window.__S && window.__S.packsHave && window.__S.packsHave.size", label: 'pack remembered after reload', ms: 30000 },
  go(52.4572, 13.3200),
  { wait: "__S.cand && __S.vis && document.querySelector('#nights .it') || !document.getElementById('packAsk').classList.contains('hide')", label: 'second search', ms: 120000 },
  { eval: "'asked again: ' + !document.getElementById('packAsk').classList.contains('hide') + ' | cand ' + (__S.cand && __S.cand.n)", label: 'no second download' },
  // outside Berlin
  go(52.30, 13.10), { sleep: 1500 },
  { eval: "document.getElementById('status').textContent", label: 'outside Berlin' },
  { eval: "document.getElementById('err').textContent || 'no errors shown'", label: 'error box' }
];
