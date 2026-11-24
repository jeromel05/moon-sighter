// sun mode: switch, search, share of spots in the sun at noon in June vs December, a spot's sunny hours,
// Tempelhofer Feld (open: sun all day), the 3D sun path, and back to the moon
const go = (lat, lon) => ({ eval: `__S.lat=${lat};__S.lon=${lon};document.getElementById('latlon').value='${lat}, ${lon}';document.getElementById('latlon').onchange();document.getElementById('go').click();1` });
const done = "__S.cand && __S.vis && !__S.busy && document.querySelector('#nights .it')";
const setDay = (ds) => ({ eval: `document.getElementById('date').value='${ds}';document.getElementById('date').onchange();1` });
const atHour = (h) => ({ eval: `const tr=__S.track;let k=0;for(let i=0;i<tr.n;i++){const p=new Date(tr.t[i]).toLocaleString('en-GB',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit'});if(p==='${h}'){k=i;break;}}__S.tIdx=k;document.getElementById('tl').dispatchEvent(new Event('x'));1` });
const share = "(()=>{const v=__S.vis,n=__S.track.n,k=__S.tIdx;let c=0;for(let i=0;i<__S.cand.n;i++)if(v.clr[i*n+k]>0)c++;return Math.round(100*c/__S.cand.n)+'% of '+__S.cand.n+' spots in the sun at '+document.getElementById('tNow').textContent})()";
module.exports = [
  { wait: "window.__S && __S.packsHave", label: 'boot', ms: 30000 },
  { eval: "document.querySelector('#bodySeg [data-b=sun]').click();1" }, { sleep: 300 },
  { eval: "[document.getElementById('dateLabel').textContent, document.getElementById('go').textContent, document.getElementById('chipTotal').textContent, document.getElementById('stars').classList.contains('hide'), document.getElementById('moonSum').textContent, document.getElementById('tNow').textContent].join(' | ')", label: 'sun texts' },
  go(52.4990, 13.4177), { wait: done, label: 'kreuzberg', ms: 120000 },
  setDay('2026-06-21'), { sleep: 1200 },
  { eval: "document.getElementById('moonSum').textContent + ' | track ' + new Date(__S.track.t[0]).toISOString() + ' .. ' + new Date(__S.track.t[__S.track.n-1]).toISOString()", label: 'june day' },
  { eval: "__S.tIdx=Math.round((Date.UTC(2026,5,21,11,0)-__S.track.t[0])/300000);document.getElementById('date').onchange();1" }, { sleep: 400 },
  { eval: share, label: 'June 13:00' },
  { shot: 'a-june', viewport: true },
  setDay('2026-12-21'), { sleep: 1200 },
  { eval: "__S.tIdx=Math.round((Date.UTC(2026,11,21,11,0)-__S.track.t[0])/300000);document.getElementById('date').onchange();1" }, { sleep: 400 },
  { eval: share, label: 'December 12:00' },
  { eval: "document.getElementById('moonSum').textContent", label: 'december summary' },
  setDay('2026-06-21'), { sleep: 1200 },
  { eval: "__S.tIdx=Math.round((Date.UTC(2026,5,21,11,0)-__S.track.t[0])/300000);document.getElementById('date').onchange();1" }, { sleep: 400 },
  { eval: "let b=-1;for(let i=0;i<__S.cand.n;i++)if(__S.vis.mins[i]>200&&__S.vis.mins[i]<500&&!__S.edge[i]){b=i;break;}window.__pick=b;b", label: 'pick a part-sunny spot' },
  { eval: "window.__sel=1; 1" },
  { eval: "(()=>{const i=window.__pick;const ev=new Event('x');return i})()" },
  { eval: "document.querySelector('#top .it') && document.querySelector('#top .it').click(); 1" }, { sleep: 900 },
  { eval: "document.getElementById('spotInfo').innerText.replace(/\\n/g,' | ')", label: 'top spot card' },
  { eval: "document.getElementById('spotCard').scrollIntoView();1" }, { sleep: 300 },
  { shot: 'b-spot', viewport: true },
  { eval: "document.getElementById('nightsCard').scrollIntoView();[...document.querySelectorAll('#nights .it')].slice(0,4).map(d=>d.innerText.replace(/\\n/g,' ')).join(' | ')", label: 'coming days' },
  { eval: "document.getElementById('card3d').scrollIntoView();1" }, { sleep: 500 },
  { eval: "document.getElementById('v3cap').textContent + ' || ' + document.getElementById('v3t').textContent + ' || orbit chip hidden: ' + document.getElementById('chipOrbit').classList.contains('hide')", label: '3D' },
  { shot: 'c-3d', viewport: true },
  // Tempelhofer Feld: an open field
  go(52.4745, 13.4010), { wait: done, label: 'tempelhof', ms: 120000 },
  { eval: "(()=>{const C=__S.cand,v=__S.vis;let best=-1,bd=1e9;for(let i=0;i<C.n;i++){const d=C.x[i]**2+C.y[i]**2;const [x0,y0]=__S.cxy;const dd=(C.x[i]-x0)**2+(C.y[i]-y0)**2;if(dd<bd){bd=dd;best=i;}}const tr=__S.track;let up=0;for(let k=0;k<tr.n;k++)if(tr.alt[k]>0)up++;return 'centre spot sun '+v.mins[best]+' min of '+up*5+' min with the sun up ('+Math.round(Math.sqrt(bd))+' m from pin)'})()", label: 'field centre' },
  { eval: "document.querySelector('#bodySeg [data-b=moon]').click();1" }, { sleep: 800 },
  { eval: "[document.getElementById('dateLabel').textContent, document.getElementById('go').textContent, document.getElementById('chipTotal').textContent, document.getElementById('stars').classList.contains('hide'), document.getElementById('moonSum').textContent.slice(0,40), document.getElementById('v3H').textContent].join(' | ')", label: 'back to moon' },
  { eval: "document.getElementById('err').textContent || 'no errors shown'", label: 'error box' }
];
