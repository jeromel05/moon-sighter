// README screenshot script: writes docs/screenshots/*.png from the real app (real districts, live cloud forecast).
//   python3 tests/serve.py 8767 &
//   LIVE=1 W=378 H=900 DPR=2 node tests/cdp.js "http://127.0.0.1:8767/" docs/screenshots/ screens/readme-events.js
module.exports = [
  { wait: 'window.__S && __S.ready && window.__ev && __ev.list() && __S.clouds', ms: 60000 }, { sleep: 800 },
  { eval: "const s=document.createElement('style'); s.textContent='#topbar{position:static!important}'; document.head.appendChild(s); 1" },
  { shot: '9-events', clipFrom: 'eventsCard' },
  { eval: "window.scrollTo(0,0);1" }, { sleep: 400 },
  { shot: '9-clouds', clipFrom: 'moonCard' }
];
