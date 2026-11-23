const hammer = `
  const S=window.__S, mv=document.getElementById('map'), tl=document.getElementById('tl'); let hits=0, during=0;
  const fire=(el,type,x,y)=>el.dispatchEvent(new PointerEvent(type,{clientX:x,clientY:y,pointerType:'touch',bubbles:true,pointerId:7,isPrimary:true}));
  const old=S.cand; document.getElementById('go').click();
  for(let k=0;k<400;k++){
    await new Promise(r=>setTimeout(r,40));
    if(S.cand && S.cand!==old && !S.hor){ during++;
      const r=mv.getBoundingClientRect(), V=S.view, W=mv.clientWidth, H=parseFloat(mv.style.height)||mv.clientHeight, i=k%S.cand.n;
      const x=r.left+(S.cand.x[i]-V.cx)*V.scale+W/2, y=r.top+H/2-(S.cand.y[i]-V.cy)*V.scale; fire(mv,'pointerdown',x,y); fire(mv,'pointerup',x,y); hits++;
      const it=document.querySelector('#top .it'); if(it) it.click();
      const t=tl.getBoundingClientRect(); fire(tl,'pointerdown',t.left+60+k,t.top+50); fire(tl,'pointerup',t.left+60+k,t.top+50);
      if(k%5===0) document.getElementById('next') && document.getElementById('next').click();
    }
    if(S.hor && S.cand!==old) break;
  }
  'taps during search: '+hits+' | sel after: '+S.sel+' | busy: '+S.busy`;
module.exports = [
  { wait: "document.getElementById('dataInfo').textContent.includes('Built in')", ms: 30000 }, { sleep: 600 },
  { eval: "document.getElementById('go').click(); 1" }, { wait: "document.querySelector('#nights .it')", ms: 60000, label: 'first results' },
  { eval: "const S=window.__S; S.radius=900; const mv=document.getElementById('map'), r=mv.getBoundingClientRect(); const f=(t)=>mv.dispatchEvent(new PointerEvent(t,{clientX:r.left+12,clientY:r.top+r.height-12,pointerType:'touch',bubbles:true,pointerId:3,isPrimary:true})); f('pointerdown'); f('pointerup'); S.lat.toFixed(4)+','+S.lon.toFixed(4)", label: 'moved pin' },
  { eval: hammer, label: 'hammer during search' },
  { wait: "window.__S.hor && !window.__S.busy", ms: 60000, label: 'search done' }, { sleep: 500 },
  { eval: "const it=document.querySelector('#top .it'); it.click(); await new Promise(r=>setTimeout(r,300)); document.querySelector('.spotname').textContent + ' | ' + document.getElementById('spotLine').textContent", label: 'select after' },
  { eval: "document.getElementById('err').textContent || 'no errors shown'", label: 'error box' }
];
