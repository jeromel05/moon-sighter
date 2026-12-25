// The 3D view: play four weeks at top speed, switch to Earth and orbit, then "Show this night".
const L = require('./lib');
// the page jumps to the night the 3D clock shows, at the same time
// (to the timeline's 5-minute step; the clock is moved on to the evening first, as the playback stops at any time of
// day, and a night's timeline has no early afternoon)
const mins = (s) => { const m = /(\d\d):(\d\d)/.exec(s); return m ? +m[1] * 60 + +m[2] : NaN; };
const document_time = (v) => Math.abs(mins(v[0]) - mins(v[2])) <= 5 || '3D clock / date / time line: ' + v;
module.exports = [
  ...L.ready, ...L.search,
  { eval: "document.getElementById('tb-sky').click(); document.getElementById('card3d').scrollIntoView(); document.getElementById('v3stars').click(); document.querySelector('#top .it').click(); 1" }, { sleep: 600 },
  { eval: "document.getElementById('tb-sky').click(); document.getElementById('card3d').scrollIntoView(); const sp=document.getElementById('v3speed'); sp.value=sp.options[sp.options.length-1].value; sp.dispatchEvent(new Event('change')); let n=0, worst=0, last=performance.now(); const t0=last; await new Promise(r=>{const f=(now)=>{n++; worst=Math.max(worst,now-last); last=now; if(now-t0<4000) requestAnimationFrame(f); else r();}; document.getElementById('v3play').click(); requestAnimationFrame(f);}); document.getElementById('v3play').click(); [n, Math.round(worst), document.getElementById('v3t').textContent]", label: 'play 4 s at 3 days/s', expect: (v) => (v[0] >= 60 && v[1] < 500) || 'frames / worst gap (ms): ' + v },
  { shot: 'after', clipFrom: 'card3d' },
  { eval: "document.querySelector('.chip[data-v=orbit]').click(); await new Promise((r) => setTimeout(r, 300)); document.getElementById('v3cap').innerText.replace(/\\n/g, ' | ')", label: 'Earth and orbit', expect: (v) => /^The moon is now \d+° (north|south) of the equator: \| Berlin sees (high, long|low, short) arcs\.$/.test(v) || v },
  { shot: 'orbit', clipFrom: 'card3d' },
  { eval: "document.querySelector('.chip[data-v=sky]').click(); const sl = document.getElementById('v3slider'), at = () => document.getElementById('v3t').textContent; for (let k = 0; k < 300 && !/ 2[0-3]:/.test(at()); k++) { sl.value = +sl.value + (k < 150 ? 10 : -10) * (k === 150 ? 151 : 1); sl.dispatchEvent(new Event('input')); await new Promise((r) => requestAnimationFrame(() => r())); } const t = at(); document.getElementById('v3use').click(); await new Promise((r) => setTimeout(r, 400)); [t, document.getElementById('dateLabel').textContent, document.getElementById('tNow').textContent]", label: 'show this night', expect: (v) => document_time(v) },
  L.noErrors
];
