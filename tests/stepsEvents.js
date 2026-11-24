// sky events and clouds: known eclipses, the coming year's list, jumping to an event, the cloud forecast in the page
const ecl = (fn, iso) => ({ eval: `JSON.stringify(__ev.${fn}(Date.parse('${iso}')))`, label: fn + ' ' + iso });
module.exports = [
  { wait: "window.__ev && __ev.list() && window.__S.clouds", label: 'events + clouds', ms: 60000 },
  // full/new moon times (UT) of past eclipses; published: 7 Sep 2025 total (umbral mag 1.36), 28 Aug 2026 partial (0.93),
  // 31 Dec 2028 total (1.25); 29 Mar 2025 partial solar, 12 Aug 2026 partial solar (deep in Berlin, near sunset)
  ecl('lunarEclipse', '2025-09-07T18:09:00Z'), ecl('lunarEclipse', '2026-08-28T04:18:00Z'), ecl('lunarEclipse', '2028-12-31T16:48:00Z'), ecl('lunarEclipse', '2026-03-03T11:38:00Z'),
  ecl('solarEclipse', '2025-03-29T10:58:00Z'), ecl('solarEclipse', '2026-08-12T17:37:00Z'), ecl('solarEclipse', '2027-08-02T10:05:00Z'),
  { eval: "__ev.list().length + ' events: ' + Object.entries(__ev.list().reduce((o,e)=>{const k=e.title.replace(/ (near|meets|at|in) .*/,'');o[k]=(o[k]||0)+1;return o;},{})).map(([k,v])=>k+' '+v).join(', ')", label: 'counts' },
  { eval: "__ev.list().filter(e=>!/Full moon|Supermoon/.test(e.title)).slice(0,40).map(e=>e.ds+' '+e.body+' '+e.title+' — '+e.desc).join('\\n')", label: 'list' },
  { eval: "[...document.querySelectorAll('#events .it')].map(d=>d.innerText.replace(/\\n/g,' ')).join(' | ')", label: 'card' },
  { eval: "document.getElementById('eventsCard').scrollIntoView();1" }, { sleep: 300 }, { shot: 'a-events', viewport: true },
  { eval: "JSON.stringify({pts:__S.clouds.pts.length, hours:__S.clouds.pts[0].c.length, first:new Date(__S.clouds.pts[0].t0).toISOString(), info:document.getElementById('cloudInfo').textContent, sum:document.getElementById('cloudSum').textContent, now:document.getElementById('tNow').textContent})", label: 'clouds' },
  { eval: "document.querySelector('#events .it').click();1" }, { sleep: 900 },
  { eval: "document.getElementById('dateLabel').textContent + ' | ' + document.getElementById('tNow').textContent", label: 'jumped to first event' },
  { eval: "window.scrollTo(0,0);1" }, { sleep: 300 }, { shot: 'b-jump', viewport: true },
  { eval: "document.getElementById('go').click();1" },
  { wait: "__S.cand && __S.vis && !__S.busy && document.querySelector('#nights .it')", label: 'search', ms: 120000 }, { sleep: 1500 },
  { eval: "[...document.querySelectorAll('#nights .it')].slice(0,6).map(d=>d.innerText.replace(/\\n/g,' ')).join(' | ')", label: 'nights' },
  { eval: "document.querySelector('#top .it') && document.querySelector('#top .it').click();1" }, { sleep: 800 },
  { eval: "document.getElementById('spotInfo').innerText.replace(/\\n/g,' | ')", label: 'spot' },
  { eval: "document.querySelector('#bodySeg [data-b=sun]').click();1" }, { sleep: 800 },
  { eval: "[...document.querySelectorAll('#events .it')].map(d=>d.innerText.replace(/\\n/g,' ')).join(' | ') + ' || ' + document.getElementById('cloudSum').textContent", label: 'sun mode events' },
  { eval: "document.getElementById('cloudOn').click();1" }, { sleep: 300 },
  { eval: "document.getElementById('cloudInfo').textContent + ' | ' + document.getElementById('tNow').textContent + ' | sum hidden ' + document.getElementById('cloudSum').classList.contains('hide')", label: 'clouds off' },
  { eval: "document.getElementById('err').textContent || 'no errors shown'", label: 'error box' }
];
