// README screenshot of the events card and the cloud forecast (W=378 DPR=2)
module.exports = [
  { wait: "window.__ev && __ev.list() && window.__S.clouds", ms: 60000 }, { sleep: 800 },
  { eval: "const s=document.createElement('style'); s.textContent='#topbar{position:static!important}'; document.head.appendChild(s); 1" },
  { shot: '9-events', clipFrom: 'eventsCard' },
  { eval: "window.scrollTo(0,0);1" }, { sleep: 400 },
  { shot: '9-clouds', clipFrom: 'moonCard' }
];
