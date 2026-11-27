// Steps shared by the browser tests (see tests/cdp.js for what a step can do).
// The tests run on the test site from tests/make-site.js: Kreuzberg, Neukölln and Tempelhofer Feld are built in;
// the east edge is offered as two downloads, "Test north" (tile 20_27 sits in it) and "Test south" (tile 15_26).

// wait until the app has started, with its tiles index and the districts already on the device
const ready = [{ wait: 'window.__S && __S.ready', label: 'app ready', ms: 30000 }, { sleep: 300 }];

// the error box at the bottom of the page must stay empty
const noErrors = { eval: "document.getElementById('err').textContent || 'no errors shown'", label: 'error box', expect: (v) => v === 'no errors shown' || 'errors: ' + v };

// put the pin somewhere (as typing coordinates in Settings does), optionally searching straight away
const pin = (lat, lon, search) => ({ eval: `__S.lat=${lat};__S.lon=${lon};const f=document.getElementById('latlon');f.value='${lat}, ${lon}';f.onchange();${search ? "document.getElementById('go').click();" : ''}1` });
// the centre of a tile of the test site, as [lat, lon]
const tileCentre = (key) => { const [i, j] = key.split('_').map(Number); return [+(52.332 + (i + 0.5) * 0.009).toFixed(5), +(13.0845 + (j + 0.5) * 0.0145).toFixed(5)]; };
const NORTH = tileCentre('20_27'), SOUTH = tileCentre('15_26');

// press "Find spots here" and wait for the results, including the coming nights
const search = [{ eval: "document.getElementById('go').click();1" }, { wait: "__S.cand && __S.vis && !__S.busy && document.querySelector('#nights .it')", label: 'search results', ms: 120000 }];

// pick a date with the date field
const setDate = (ds) => ({ eval: `const d=document.getElementById('date');d.value='${ds}';d.onchange();1` });
// move the timeline to a Berlin clock time ('HH:MM'); the value is the time line under the timeline
const atTime = (hm, expect) => ({ label: 'time ' + hm, expect, eval: `const tr=__S.track;let k=-1;for(let i=0;i<tr.n;i++){if(new Date(tr.t[i]).toLocaleTimeString('en-GB',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit'})==='${hm}'){k=i;break;}}if(k<0)throw new Error('${hm} is not on the timeline');__S.tIdx=k;document.getElementById('date').onchange();document.getElementById('tNow').textContent` });
// tap the timeline at a fraction of its width, like a finger would
const tapTimeline = (f, label, expect) => ({ label, expect, eval: "const cv=document.getElementById('tl'),r=cv.getBoundingClientRect();const fire=(type,x)=>cv.dispatchEvent(new PointerEvent(type,{clientX:x,clientY:r.top+50,pointerType:'mouse',bubbles:true,pointerId:1}));const x=r.left+30+(r.width-38)*(" + f + ");fire('pointerdown',x);fire('pointerup',x);document.getElementById('tNow').textContent" });

// open a tab at the bottom: 'map', 'sky', 'events' or 'settings'
const tab = (t) => ({ eval: `document.getElementById('tb-${t}').click(); await new Promise((r) => setTimeout(r, 150)); document.querySelector('#tabs .on').dataset.tab`, label: 'tab ' + t, expect: (v) => v === t || v });

module.exports = { tab, ready, noErrors, pin, tileCentre, NORTH, SOUTH, search, setDate, atTime, tapTimeline };
