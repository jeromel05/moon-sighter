module.exports = [
  { wait: "document.getElementById('dataInfo').textContent.includes('Built in')", ms: 30000 }, { sleep: 600 },
  { eval: "document.getElementById('go').click(); 1" }, { wait: "document.querySelector('#nights .it')", ms: 60000 },
  { eval: "document.getElementById('card3d').scrollIntoView(); document.getElementById('v3stars').click(); document.querySelector('#top .it').click(); 1" }, { sleep: 800 },
  { eval: "document.getElementById('card3d').scrollIntoView(); const sp=document.getElementById('v3speed'); sp.value=sp.options[sp.options.length-1].value; sp.dispatchEvent(new Event('change')); let n=0, worst=0, last=performance.now(); const t0=last; await new Promise(r=>{const f=(now)=>{n++; worst=Math.max(worst,now-last); last=now; if(now-t0<4000) requestAnimationFrame(f); else r();}; document.getElementById('v3play').click(); requestAnimationFrame(f);}); document.getElementById('v3play').click(); 'frames '+n+' in 4s, worst gap '+Math.round(worst)+' ms | '+document.getElementById('v3t').textContent", label: 'playback 4s fastest' },
  { sleep: 300 }, { shot: 'after', clipFrom: 'card3d' },
  { eval: "document.querySelector('.chip[data-v=orbit]').click(); 1" }, { sleep: 400 }, { shot: 'orbit', clipFrom: 'card3d' },
  { eval: "document.querySelector('.chip[data-v=sky]').click(); document.getElementById('v3use').click(); 1" }, { sleep: 400 },
  { eval: "document.getElementById('dateLabel').textContent + ' | ' + document.getElementById('tNow').textContent", label: 'show this night' },
  { eval: "document.getElementById('err').textContent || 'no errors shown'", label: 'error box' }
];
