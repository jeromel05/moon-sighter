// README screenshot script: writes docs/screenshots/*.png from the real app (real districts, live cloud forecast).
//   python3 tests/serve.py 8767 &
//   LIVE=1 W=378 H=900 DPR=2 node tests/cdp.js "http://127.0.0.1:8767/" docs/screenshots/ screens/readme-moon.js
const at = (f) => ({ eval: "const cv=document.getElementById('tl'), r=cv.getBoundingClientRect(); const fire=(type,x)=>cv.dispatchEvent(new PointerEvent(type,{clientX:x,clientY:r.top+50,pointerType:'mouse',bubbles:true,pointerId:1})); const x=r.left+30+(r.width-38)*(" + f + "); fire('pointerdown',x); fire('pointerup',x); document.getElementById('tNow').textContent" });
module.exports = [
  { wait: 'window.__S && __S.ready', ms: 30000 }, { sleep: 1500 },
  { eval: "const s=document.createElement('style'); s.textContent='#topbar{position:static!important}#tabs{display:none!important}'; /* no tab bar over the shots; tabs are switched by script */ document.head.appendChild(s); window.scrollTo(0,0); 1" }, { sleep: 300 },
  { eval: "document.getElementById('go').click(); 1" }, { wait: "document.querySelector('#nights .it')", ms: 60000 }, { sleep: 1200 },
  at(6/16), { sleep: 700 },
  { shot: '2-results', clipFrom: 'mapCard' },
  { eval: "document.querySelector('#top .it').click(); 1" }, { sleep: 1200 }, at(6/16), { sleep: 700 },
  { shot: '3-spot-detail', clipFrom: 'spotCard' },
  { shot: '3-spot-map', clipFrom: 'mapCard' },
  at(14/16), { sleep: 400 },
  { shot: '4-night', clipFrom: 'moonCard' },
  { eval: "document.getElementById('tb-sky').click(); window.scrollTo(0,0); 1" }, { sleep: 600 },
  { eval: "document.getElementById('tb-sky').click(); document.getElementById('chipList').click(); 1" }, { sleep: 400 },
  { shot: '4-stars', clipFrom: 'card3d' },
  { eval: "document.querySelector('.chip[data-v=sky]').click(); document.getElementById('tb-map').click(); 1" }, { sleep: 300 },
  { eval: "document.getElementById('tb-map').click(); window.scrollTo(0,0); 1" }, { sleep: 600 }, at(6/16), { sleep: 400 },
  { shot: '5-best', clipFrom: 'topCard' },
  { shot: '5-nights', clipFrom: 'nightsCard' },
  { eval: "document.getElementById('tb-sky').click(); window.scrollTo(0,0); 1" }, { sleep: 600 },
  { eval: "document.getElementById('v3stars').click(); 1" }, { sleep: 600 },
  { shot: '6-sky-3d', clipFrom: 'card3d' },
  { eval: "document.querySelector('.chip[data-v=orbit]').click(); 1" }, { sleep: 800 },
  { shot: '7-orbit', clipFrom: 'card3d' },
  { eval: "document.getElementById('err').textContent || 'no errors shown'", label: 'error box' }
];
