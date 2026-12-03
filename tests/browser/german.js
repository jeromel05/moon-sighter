// German: switch the language, search, open a spot, sun mode, 3D, events; list leftover English words; red night mode
// English left on the page (case-sensitive, so German words like "finden" do not count); names and credits are fine
const eng = "(()=>{const t=document.querySelector('main').innerText.replace(/Moon spots|OpenStreetMap|Open-Meteo|Google Maps|Geoportal Berlin|Datenlizenz Deutschland|CC BY|ODbL|ALKIS|Friedrichshain-Kreuzberg|Kottbusser Tor|Tempelhofer Feld|Treptower Park|Prenzlauer Berg|Test north|Test south/g,'');const hits=new Set();for(const w of [' the ',' and ',' of ',' with ',' at ',' in the ',' from ','night','moon',' sun ','spot','Show','Search','Find','Settings','Download','none','Tonight','Today','Planets','stars','cloud','Rises','Sunrise','highest','Press','Remove','Language','Big Dipper']) if(t.includes(w)) hits.add(w.trim());return [...hits].join(', ')||'none'})()";
const L = require('./lib');
// the same, on every tab in turn
const engAll = `await (async () => { const res = []; for (const t of ['map', 'sky', 'events', 'settings']) { document.getElementById('tb-' + t).click(); await new Promise((r) => setTimeout(r, 80)); const v = ${eng}; if (v !== 'none') res.push(t + ': ' + v); } document.getElementById('tb-map').click(); return res.length ? res.join(' | ') : 'none'; })()`;
module.exports = [
  ...L.ready,
  { eval: "localStorage.setItem('moonspots-lang','de'); location.reload(); 1" }, { sleep: 1000 },
  { wait: "window.__S && __S.ready && window.__ev && __ev.list() && window.__S.clouds", ms: 60000, label: 'German page ready' },
  // option texts are not in innerText, so the "Jump to" placeholder (shown once the pin is moved by a tap) is checked on its own
  { eval: "document.querySelector('#preset option[value=\"\"]').textContent", label: 'Jump to: placeholder', expect: (v) => v === 'Ort wählen …' || v },
  { eval: "document.documentElement.lang + ' | ' + document.getElementById('go').textContent + ' | ' + document.getElementById('dateLabel').textContent + ' | ' + document.getElementById('moonSum').textContent + ' | ' + document.getElementById('tNow').textContent", label: 'top texts', expect: (v) => /^de \| Hier Mondplätze finden \| (Heute Nacht|Morgen|\S+, \d+\. \S+) \| .+ · .+ \| \d\d:\d\d (Mond|.+)/.test(v) || v },
  { eval: "document.getElementById('go').click();1" }, { wait: "__S.cand && __S.vis && !__S.busy && document.querySelector('#nights .it')", ms: 120000, label: 'search' }, { sleep: 500 },
  { eval: "document.querySelector('#top .it').click();1" }, { sleep: 800 },
  { eval: "document.getElementById('spotInfo').innerText.replace(/\\n/g,' | ') + ' || ' + document.getElementById('legend').innerText.replace(/\\n/g,' ')", label: 'spot + legend', expect: (v) => /(Mond sichtbar|In dieser Nacht kein freier Blick).*Kompass \| Google Maps \|\| Mond sichtbar verdeckt/.test(v) || v },
  { eval: "const C = __S.cand, i = [...Array(C.n).keys()].find((j) => C.name[j] && C.side[j] >= 0); __ev.select(i); await new Promise((r) => setTimeout(r, 300)); const t = document.querySelector('.spotname').textContent; document.querySelector('#top .it').click(); await new Promise((r) => setTimeout(r, 300)); t", label: 'pavement side', expect: (v) => /, (Nord|Nordost|Ost|Südost|Süd|Südwest|West|Nordwest)seite$/.test(v) || v },
  { eval: "document.getElementById('spotLine').textContent", label: 'where to look', expect: (v) => /^Um \d\d:\d\d: (sichtbar( · nur knapp über den (Dächern|Baumkronen))?|hinter (Gebäuden|Bäumen) verborgen · (sichtbar ab \d\d:\d\d|später kein freier Blick)|Mond unter dem Horizont( · .*)?)$/.test(v) || v },
  { eval: "document.getElementById('cmpBtn').click(); const az = __S.track.az[__S.tIdx], ev = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation'; for (let n = 0; n < 40; n++) window.dispatchEvent(new DeviceOrientationEvent(ev, { alpha: ((5 - az + 30) % 360 + 720) % 360, beta: 0, gamma: 0, absolute: true })); await new Promise((r) => setTimeout(r, 300)); document.getElementById('cmpTxt').innerText.replace(/\\n/g, ' | ') + ' || ' + document.getElementById('cmpHint').textContent.slice(0, 20)", label: 'compass', expect: (v) => /^(Dreh dich nach rechts( \| Von hier aus um \d\d:\d\d verdeckt\.)? \|\||Der Mond ist um)/.test(v) && /\|\| Kompass ungenau\? S/.test(v) || v },
  { eval: "[...document.querySelectorAll('#tabs span')].map((s) => s.textContent).join(' ')", label: 'tab names', expect: (v) => v === 'Karte Himmel Ereignisse Einstellungen' || v },
  L.tab('events'),
  { eval: "[...document.querySelectorAll('#events .it')].slice(0,5).map(d=>d.innerText.replace(/\\n/g,' ')).join(' | ')", label: 'events', expect: (v) => /\S+, \d+\. \S+ /.test(v) && !/ the | at /.test(v) || v },
  L.tab('sky'),
  { eval: "document.getElementById('v3cap').innerText.replace(/\\n/g, ' | ') + ' || ' + document.getElementById('v3t').textContent + ' || ' + document.getElementById('v3leg').innerText.replace(/\\n/g,' ')", label: '3D', expect: (v) => /^Aufgang \d\d:\d\d \w+ · Untergang \d\d:\d\d \w+ \| Höchster Stand \d+° um \d\d:\d\d \|\|/.test(v) && /Weg folgt verdeckt Tageslicht (Horizont )?Sterne/.test(v) || v },
  L.tab('map'), { eval: "document.querySelector('#about').open=true; document.getElementById('advanced').open=true; 1" }, { sleep: 300 },
  { eval: engAll, label: 'English words left (moon mode)', expect: (v) => v === 'none' || v },
  { eval: "window.scrollTo(0,0);1" }, { shot: 'a-de', viewport: true },
  { eval: "document.getElementById('spotCard').scrollIntoView();1" }, { sleep: 200 }, { shot: 'b-de-spot', viewport: true },
  { eval: "document.querySelector('#bodySeg [data-b=sun]').click();1" }, { sleep: 1200 },
  { eval: "document.getElementById('moonSum').textContent + ' | ' + [...document.querySelectorAll('#events .it')].slice(0,2).map(d=>d.innerText.replace(/\\n/g,' ')).join(' | ')", label: 'sun mode', expect: (v) => /^☀ Aufgang \d\d:\d\d · Untergang \d\d:\d\d/.test(v) || v },
  { eval: engAll, label: 'English words left (sun mode)', expect: (v) => v === 'none' || v },
  { eval: "__ev.list().map(e=>e.title).filter((v,i,a)=>a.indexOf(v)===i).join(' / ')", label: 'event titles', expect: (v) => (/Vollmond/.test(v) && /(Sternschnuppen)/.test(v) && /Kürzester Tag|Längster Tag/.test(v) && !/Full moon|meteor shower/.test(v)) || v },
  { eval: "__ev.list().filter(e=>/Plejaden|trifft|Opposition|Sternschnuppen|Finsternis/.test(e.title)).slice(0,6).map(e=>e.title+': '+e.desc).join('\\n')", label: 'event samples', expect: (v) => !/ the | at | from /.test(v) || v },
  { eval: "document.querySelector('#bodySeg [data-b=moon]').click(); document.getElementById('redBtn').click(); window.scrollTo(0,0); 1" }, { sleep: 600 },
  { eval: "document.body.classList.contains('red') + ' ' + getComputedStyle(document.getElementById('redveil')).display + ' saved=' + localStorage.getItem('moonspots-red')", label: 'red mode on', expect: (v) => v === 'true block saved=1' || v },
  { shot: 'c-red', viewport: true },
  { eval: "document.getElementById('tb-sky').click(); document.getElementById('card3d').scrollIntoView();1" }, { sleep: 300 }, { shot: 'd-red-3d', viewport: true },
  { eval: "document.getElementById('redBtn').click(); localStorage.setItem('moonspots-lang','auto'); document.body.classList.contains('red')", label: 'red off again', expect: (v) => v === false },
  // the moon summary above the timeline stays on one line, whatever the phase and times (it was two on 6 Dec: "max. 6°" wrapped)
  ...['2026-12-06', '2026-12-10', '2026-12-17', '2026-12-21', '2026-12-28'].map((d) => ({ eval: "document.getElementById('tb-map').click(); document.querySelector('#bodySeg [data-b=moon]').click(); const i = document.getElementById('date'); i.value = '" + d + "'; i.onchange(); await new Promise((r) => setTimeout(r, 100)); const e = document.getElementById('moonSum'); [e.textContent, e.getBoundingClientRect().height < 26, e.clientWidth > 0 && e.scrollWidth <= e.clientWidth + 1, parseFloat(e.style.fontSize)]", label: 'summary on one line, ' + d, expect: (v) => (v[1] && v[2] && v[3] >= 12.5) || v })),
  // a narrower phone: the line shrinks its type instead of wrapping
  { cdp: 'Emulation.setDeviceMetricsOverride', params: { width: 320, height: 700, deviceScaleFactor: 3, mobile: true } }, { sleep: 300 },
  { eval: "document.getElementById('tb-map').click(); const i = document.getElementById('date'); i.value = '2026-12-21'; i.onchange(); await new Promise((r) => setTimeout(r, 100)); const e = document.getElementById('moonSum'); [e.textContent, e.getBoundingClientRect().height < 26, e.clientWidth > 0 && e.scrollWidth <= e.clientWidth + 1, parseFloat(e.style.fontSize)]", label: 'summary on a 320 px phone: smaller, and without the height if need be', expect: (v) => (v[1] && v[2] && v[3] < 15 && v[3] >= 12.5 && /^🌔 Zunehmender Mond · bis 06:45( · max\. 62°)?$/.test(v[0])) || v },
  { cdp: 'Emulation.setDeviceMetricsOverride', params: { width: 280, height: 700, deviceScaleFactor: 3, mobile: true } }, { sleep: 300 },
  { eval: "const e = document.getElementById('moonSum'); [e.textContent, e.getBoundingClientRect().height < 26, e.clientWidth > 0 && e.scrollWidth <= e.clientWidth + 1]", label: 'summary on a 280 px screen: the height left out', expect: (v) => (v[0] === '🌔 Zunehmender Mond · bis 06:45' && v[1] && v[2]) || v },
  L.noErrors
];
