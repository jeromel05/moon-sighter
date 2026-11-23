const at = (f, lab) => ({ eval: "const cv=document.getElementById('tl'), r=cv.getBoundingClientRect(); const fire=(type,x)=>cv.dispatchEvent(new PointerEvent(type,{clientX:x,clientY:r.top+50,pointerType:'mouse',bubbles:true,pointerId:1})); const x=r.left+30+(r.width-38)*(" + f + "); fire('pointerdown',x); fire('pointerup',x); document.getElementById('tNow').textContent + ' || ' + document.getElementById('stars').innerText.replace(/\\n/g,' / ') + ' || ' + document.getElementById('v3cap').textContent", label: lab });
const day = (d) => ({ eval: "document.getElementById('date').value='" + d + "'; document.getElementById('date').dispatchEvent(new Event('change')); 1" });
module.exports = [
  { wait: "document.getElementById('dataInfo').textContent.includes('Built in')", ms: 30000 }, { sleep: 600 },
  day('2026-12-05'), at(14/16, '5-6 Dec 06:00'), day('2026-12-08'), at(14/16, '8-9 Dec 06:00'), day('2026-12-11'), at(2/16, '11 Dec 18:00'),
  day('2026-07-10'), at(0.2/16, '10 Jul 16:10 (day)'), at(5.5/16, '10 Jul 21:30 (twilight)'),
  { eval: "document.getElementById('err').textContent || 'no errors shown'", label: 'error box' }
];
