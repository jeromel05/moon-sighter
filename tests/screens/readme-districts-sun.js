// README screenshot script: writes docs/screenshots/*.png from the real app (real districts, live cloud forecast).
//   python3 tests/serve.py 8767 &
//   LIVE=1 W=378 H=900 DPR=2 node tests/cdp.js "http://127.0.0.1:8767/" docs/screenshots/ screens/readme-districts-sun.js
const go = (lat, lon, click) => ({ eval: `__S.lat=${lat};__S.lon=${lon};document.getElementById('latlon').value='${lat}, ${lon}';document.getElementById('latlon').onchange();${click ? "document.getElementById('go').click();" : ''}1` });
module.exports = [
  { wait: 'window.__S && __S.ready', ms: 30000 }, { sleep: 1200 },
  { eval: "const s=document.createElement('style'); s.textContent='#topbar{position:static!important}#tabs{display:none!important}'; /* no tab bar over the shots; tabs are switched by script */ document.head.appendChild(s); window.scrollTo(0,0); 1" },
  { eval: "document.getElementById('mapHint').classList.add('gone');__S.view.scale=0.0105;__S.view.cx=-1500;__S.view.cy=-1800;window.dispatchEvent(new Event('resize'));1" }, { sleep: 600 },
  { shot: '1-pick', clipFrom: 'mapCard' },
  go(52.4572, 13.3200), { sleep: 900 }, { eval: "document.getElementById('go').click();1" },
  { wait: "!document.getElementById('packAsk').classList.contains('hide')", ms: 20000 }, { sleep: 300 },
  { shot: '1-download', clipFrom: 'mapCard' },
  { eval: "document.getElementById('packNo').click();1" },
  { eval: "document.querySelector('#bodySeg [data-b=sun]').click();1" },
  go(52.4990, 13.4177), { sleep: 900 }, { eval: "document.getElementById('go').click();1" },
  { wait: "__S.cand && __S.vis && !__S.busy && document.querySelector('#nights .it')", ms: 120000 },
  { eval: "document.getElementById('date').value='2026-06-21';document.getElementById('date').onchange();1" }, { sleep: 1500 },
  { eval: "__S.tIdx=Math.round((Date.UTC(2026,5,21,11,0)-__S.track.t[0])/300000);document.getElementById('date').onchange();window.scrollTo(0,0);1" }, { sleep: 800 },
  { shot: '8-sun', clipFrom: 'mapCard' },
  { eval: "document.querySelector('#top .it').click(); 1" }, { sleep: 1200 },
  { eval: "window.scrollTo(0,0);1" }, { sleep: 300 },
  { shot: '8-sun-spot', clipFrom: 'spotCard' },
  { eval: "document.getElementById('err').textContent || 'no errors shown'", label: 'error box' }
];
