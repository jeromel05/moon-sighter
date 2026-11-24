// review fixes: the pin moved while the download question is open, a missing pack on the data site, a pack that fails its fingerprint, the Pleiades in events
const pin = (lat, lon) => ({ eval: `__S.lat=${lat};__S.lon=${lon};document.getElementById('latlon').value='${lat}, ${lon}';document.getElementById('latlon').onchange();1` });
const asked = "!document.getElementById('packAsk').classList.contains('hide')";
module.exports = [
  { wait: "window.__S && __S.packsHave && window.__ev && __ev.list()", ms: 60000 },
  { eval: "__ev.list().filter(e=>/Pleiades/.test(e.title)).map(e=>e.ds+' '+e.desc).join(' | ') || 'none'", label: 'Pleiades events' },
  pin(52.4572, 13.3200), { eval: "document.getElementById('go').click();1" }, { wait: asked, ms: 20000, label: 'asks for Steglitz' },
  pin(52.5360, 13.2000), { sleep: 300 }, // Spandau, while the question is open
  { eval: "document.getElementById('packYes').click();1" },
  { wait: asked + " && document.getElementById('packMsg').textContent.includes('Spandau')", ms: 60000, label: 'follows the pin: asks for Spandau' },
  { eval: "document.getElementById('packMsg').textContent + ' | have: ' + [...__S.packsHave.keys()]", label: 'question' },
  { eval: "__S.baked.host='missing/';document.getElementById('packYes').click();1" },
  { wait: "/Download failed/.test(document.getElementById('status').textContent)", ms: 30000, label: '404' },
  { eval: "document.getElementById('status').textContent", label: 'message' },
  // a pack whose bytes do not match the fingerprint in the app is rejected and leaves nothing behind
  { eval: "__S.baked.host='host/'; __S.baked.packs.find(p=>p.id==='spandau').sha256='0'.repeat(64); document.getElementById('go').click(); 1" },
  { wait: asked, ms: 20000 }, { eval: "document.getElementById('packYes').click();1" },
  { wait: "/Download/.test(document.getElementById('status').textContent) && !__S.busy", ms: 60000, label: 'tampered pack' },
  { eval: "document.getElementById('status').textContent + ' | stored: ' + [...__S.packsHave.keys()]", label: 'damaged message' },
  { eval: "document.getElementById('err').textContent || 'no errors shown'", label: 'error box' }
];
