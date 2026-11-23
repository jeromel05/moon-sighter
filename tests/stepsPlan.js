const at = (f, lab) => ({ eval: "const cv=document.getElementById('tl'), r=cv.getBoundingClientRect(); const fire=(type,x)=>cv.dispatchEvent(new PointerEvent(type,{clientX:x,clientY:r.top+50,pointerType:'mouse',bubbles:true,pointerId:1})); const x=r.left+30+(r.width-38)*(" + f + "); fire('pointerdown',x); fire('pointerup',x); document.getElementById('tNow').textContent + ' || ' + document.getElementById('stars').innerText.replace(/\\n/g,' / ')", label: lab });
module.exports = [
  { wait: "document.getElementById('dataInfo').textContent.includes('Built in')", ms: 30000 }, { sleep: 600 },
  { eval: "document.getElementById('date').value='2026-11-23'; document.getElementById('date').dispatchEvent(new Event('change')); 1" },
  at(1/16, '17:00'), at(3/16, '19:00'), at(7/16, '23:00'), at(12/16, '04:00'), at(14.5/16, '06:30'), at(15.4/16, '07:25'),
  { eval: "document.getElementById('v3stars').click(); 1" }, at(14.5/16, '06:30 again'),
  { eval: "document.getElementById('card3d').scrollIntoView(); 1" }, { sleep: 400 }, { shot: 'sky0630', clipFrom: 'card3d' },
  at(3/16, '19:00'), { sleep: 300 }, { shot: 'sky1900', clipFrom: 'card3d' },
  { eval: "document.getElementById('moonCard').scrollIntoView(); 1" }, { sleep: 300 }, { shot: 'list', clipFrom: 'moonCard' },
  { eval: "document.getElementById('err').textContent || 'no errors shown'", label: 'error box' }
];
