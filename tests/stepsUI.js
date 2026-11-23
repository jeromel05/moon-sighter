const tapAt = (x, y) => ({ touch: [{ type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }, { type: 'touchEnd', touchPoints: [] }] });
const R = (id) => `(()=>{const r=document.getElementById('${id}').getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)]})()`;
module.exports = [
  { wait: "document.getElementById('dataInfo').textContent.includes('Built in')", label: 'index', ms: 30000 },
  { sleep: 1500 },
  { eval: R('map') + ".join(',') + ' | go: ' + document.getElementById('go').textContent + ' | sum: ' + document.getElementById('moonSum').textContent + ' | t: ' + document.getElementById('tNow').textContent", label: 'first screen' },
  { shot: 'a-first', viewport: true },
  // tap the map 60 px right of the centre to move the pin
  { eval: "window.__m=" + R('map') + "; 1" },
  { eval: "const m=window.__m; JSON.stringify([m[0]+m[2]/2+60, m[1]+m[3]/2-40])", label: 'tap point' },
  tapAt(240, 190), { sleep: 400 },
  { eval: "document.getElementById('latlon').value + ' | hint gone: ' + document.getElementById('mapHint').classList.contains('gone')", label: 'pin moved to' },
  { shot: 'b-pin', viewport: true },
  { eval: "document.getElementById('go').click(); 1" },
  { sleep: 1500 }, { shot: 'c-progress', viewport: true },
  { wait: "!document.getElementById('topCard').classList.contains('hide') && document.querySelector('#nights .it')", label: 'results', ms: 120000 },
  { sleep: 800 },
  { eval: "'go hidden: ' + document.getElementById('go').classList.contains('gone') + ' | status: ' + document.getElementById('status').textContent", label: 'after search' },
  { shot: 'd-results', viewport: true },
  tapAt(180, 230), { sleep: 900 },
  { eval: "document.getElementById('spotCard').classList.contains('hide') ? 'no spot (tapped empty → pin moved: ' + document.getElementById('latlon').value + ')' : document.getElementById('spotInfo').innerText", label: 'tap near centre' },
  { eval: "window.scrollTo(0,0); 1" },
  { screens: 'scr' },
  { eval: "document.getElementById('err').textContent || 'no errors shown'", label: 'error box' }
];
