// README screenshot script: writes docs/screenshots/9-*.png from the app with the test site's sample forecast (the README says so).
//   NOW=2026-12-11T20:00:00Z node tests/make-site.js /tmp/site && python3 tests/serve.py 8767 /tmp/site &
//   FAKE_NOW=2026-12-11T20:00:00Z W=378 H=900 DPR=2 node tests/cdp.js "http://127.0.0.1:8767/?cloudapi=http://127.0.0.1:8767/clouds.json" docs/screenshots/ screens/readme-events.js
module.exports = [
  { wait: 'window.__S && __S.ready && window.__ev && __ev.list() && __S.clouds', ms: 60000 }, { sleep: 800 },
  { eval: "const s=document.createElement('style'); s.textContent='#topbar{position:static!important}#tabs{display:none!important}'; /* no tab bar over the shots; tabs are switched by script */ document.head.appendChild(s); 1" },
  { eval: "document.getElementById('tb-events').click(); window.scrollTo(0,0); 1" }, { sleep: 1500 }, { wait: "!document.getElementById('meteors')", label: 'the shooting stars are over', ms: 20000 },
  { eval: "const s=document.createElement('style'); s.id='evcut'; s.textContent='#events>:nth-child(n+9){display:none}'; document.head.appendChild(s); 1" }, { sleep: 200 }, // the first weeks, not the whole year
  { shot: '9-events', clipFrom: 'eventsCard' },
  { eval: "document.getElementById('evcut').remove(); 1" },
  { eval: "document.getElementById('tb-map').click(); window.scrollTo(0,0); const d=document.getElementById('date'); d.value='2026-12-18'; d.onchange(); 1" }, { sleep: 600 },
  { eval: "const n=__S.track.n; __S.tIdx=Math.round(n*0.32); document.getElementById('tl').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true})); 1" }, { sleep: 300 },
  { shot: '9-clouds', clipFrom: 'moonCard' }
];
