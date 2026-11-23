const setTime = (hm) => `const tr=window.__S.track; let k=0; for(let i=0;i<tr.n;i++){ const d=new Date(tr.t[i]).toLocaleTimeString('en-GB',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit'}); if(d==='${hm}'){k=i;break;} } window.__S.tIdx=k; document.getElementById('tl').dispatchEvent(new PointerEvent('pointerup')); 1`;
module.exports = [
  { wait: "document.getElementById('dataInfo').textContent.includes('Built in')", ms: 30000 }, { sleep: 600 },
  { eval: "document.getElementById('stars').innerText", label: 'list now (default time)' },
  { eval: "const n=document.getElementById('next'); document.getElementById('date').value='2026-12-09'; document.getElementById('date').dispatchEvent(new Event('change')); 1" },
  { eval: "document.getElementById('tl').getBoundingClientRect().width" },
  { eval: "const cv=document.getElementById('tl'), r=cv.getBoundingClientRect(); const fire=(type,x)=>cv.dispatchEvent(new PointerEvent(type,{clientX:x,clientY:r.top+50,pointerType:'mouse',bubbles:true,pointerId:1})); const x=r.left+30+(r.width-38)*(10/16); fire('pointerdown',x); fire('pointerup',x); document.getElementById('tNow').textContent + ' || ' + document.getElementById('stars').innerText.replace(/\\n/g,' / ')", label: '9 Dec ~02:00 (new moon)' },
  { eval: "const cv=document.getElementById('tl'), r=cv.getBoundingClientRect(); const fire=(type,x)=>cv.dispatchEvent(new PointerEvent(type,{clientX:x,clientY:r.top+50,pointerType:'mouse',bubbles:true,pointerId:1})); const x=r.left+30+(r.width-38)*(4/16); fire('pointerdown',x); fire('pointerup',x); document.getElementById('tNow').textContent + ' || ' + document.getElementById('stars').innerText.replace(/\\n/g,' / ')", label: '9 Dec ~20:00' },
  { eval: "document.getElementById('v3stars').click(); document.getElementById('card3d').scrollIntoView(); 1" }, { sleep: 400 },
  { shot: 'sky3d', clipFrom: 'card3d' },
  { eval: "document.getElementById('date').value='2026-11-23'; document.getElementById('date').dispatchEvent(new Event('change')); const cv=document.getElementById('tl'), r=cv.getBoundingClientRect(); const fire=(type,x)=>cv.dispatchEvent(new PointerEvent(type,{clientX:x,clientY:r.top+50,pointerType:'mouse',bubbles:true,pointerId:1})); const x=r.left+30+(r.width-38)*(10/16); fire('pointerdown',x); fire('pointerup',x); document.getElementById('tNow').textContent + ' || ' + document.getElementById('stars').innerText.replace(/\\n/g,' / ')", label: '23 Nov ~02:00 (full moon)' },
  { eval: "window.scrollTo(0,0); document.getElementById('moonCard').scrollIntoView(); 1" }, { sleep: 300 },
  { shot: 'list', clipFrom: 'moonCard' },
  { eval: "document.getElementById('err').textContent || 'no errors shown'", label: 'error box' }
];
