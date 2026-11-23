const day = (d) => ({ eval: "document.getElementById('date').value='" + d + "'; document.getElementById('date').dispatchEvent(new Event('change')); const tr=window.__S.track; const f=(t)=>new Date(t).toLocaleString('en-GB',{timeZone:'Europe/Berlin',day:'2-digit',hour:'2-digit',minute:'2-digit'}); document.getElementById('dateLabel').textContent+' | track '+f(tr.t[0])+' → '+f(tr.t[tr.n-1])+' n='+tr.n+' | '+document.getElementById('moonSum').textContent+' | '+document.getElementById('tNow').textContent", label: d });
const at = (f, lab) => ({ eval: "const cv=document.getElementById('tl'), r=cv.getBoundingClientRect(); const fire=(type,x)=>cv.dispatchEvent(new PointerEvent(type,{clientX:x,clientY:r.top+50,pointerType:'mouse',bubbles:true,pointerId:1})); const x=r.left+30+(r.width-38)*(" + f + "); fire('pointerdown',x); fire('pointerup',x); document.getElementById('tNow').textContent + ' || ' + document.getElementById('stars').innerText.replace(/\\n/g,' / ')", label: lab });
module.exports = [
  { wait: "document.getElementById('dataInfo').textContent.includes('Built in')", ms: 30000 }, { sleep: 600 },
  { eval: "document.getElementById('go').click(); 1" }, { wait: "document.querySelector('#nights .it')", ms: 60000 },
  day('2026-10-24'), day('2026-10-25'), day('2027-03-27'), day('2027-03-28'), day('2028-02-28'), day('2028-02-29'), day('2026-06-21'), day('2049-12-31'),
  at(0.5, 'midsummer midnight'),
  day('2026-11-23'), at(14.5/16, '06:30'),
  { eval: "document.getElementById('moonCard').scrollIntoView(); scrollBy(0,250); 1" }, { sleep: 300 }, { shot: 'list0630', viewport: true },
  { eval: "[...document.querySelectorAll('#stars .it')].map(d=>d.getBoundingClientRect().height).join(',')", label: 'row heights' },
  { eval: "document.getElementById('err').textContent || 'no errors shown'", label: 'error box' }
];
