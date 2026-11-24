// German: switch the language, search, open a spot, sun mode, 3D, events; list leftover English words; red night mode
const eng = "(()=>{const t=document.querySelector('main').innerText.replace(/Moon spots|OpenStreetMap|Open-Meteo|Google Maps|Geoportal Berlin|Datenlizenz Deutschland|CC BY|ODbL|ALKIS|Friedrichshain-Kreuzberg|Kottbusser Tor|Tempelhofer Feld|Treptower Park|Prenzlauer Berg|Big Dipper/g,'');const hits=new Set();for(const w of [' the ',' and ',' of ',' with ',' at ',' in the ',' from ',' night',' moon',' sun ',' spot',' Show',' Search',' Find',' Settings',' Download',' none','Tonight','Today','Planets','stars','cloud','Rises','Sunrise','highest','Press','Remove','Language']) if(t.toLowerCase().includes(w.toLowerCase())) hits.add(w.trim());return [...hits].join(', ')||'none'})()";
module.exports = [
  { wait: "window.__S && __S.packsHave", ms: 30000 },
  { eval: "localStorage.setItem('moonspots-lang','de'); location.reload(); 1" }, { sleep: 1500 },
  { wait: "window.__ev && __ev.list() && window.__S.clouds", ms: 60000, label: 'German page ready' },
  { eval: "document.documentElement.lang + ' | ' + document.getElementById('go').textContent + ' | ' + document.getElementById('dateLabel').textContent + ' | ' + document.getElementById('moonSum').textContent + ' | ' + document.getElementById('tNow').textContent", label: 'top texts' },
  { eval: "document.getElementById('go').click();1" }, { wait: "__S.cand && __S.vis && !__S.busy && document.querySelector('#nights .it')", ms: 120000, label: 'search' }, { sleep: 800 },
  { eval: "document.querySelector('#top .it').click();1" }, { sleep: 800 },
  { eval: "document.getElementById('spotInfo').innerText.replace(/\\n/g,' | ') + ' || ' + document.getElementById('legend').innerText.replace(/\\n/g,' ')", label: 'spot + legend' },
  { eval: "[...document.querySelectorAll('#events .it')].slice(0,5).map(d=>d.innerText.replace(/\\n/g,' ')).join(' | ')", label: 'events' },
  { eval: "document.getElementById('v3cap').textContent + ' || ' + document.getElementById('v3t').textContent + ' || ' + document.getElementById('v3leg').innerText.replace(/\\n/g,' ')", label: '3D' },
  { eval: "document.getElementById('settings').open=true; document.querySelector('#about').open=true; 1" }, { sleep: 300 },
  { eval: eng, label: 'English words left (moon mode)' },
  { eval: "window.scrollTo(0,0);1" }, { shot: 'a-de', viewport: true },
  { eval: "document.getElementById('spotCard').scrollIntoView();1" }, { sleep: 200 }, { shot: 'b-de-spot', viewport: true },
  { eval: "document.querySelector('#bodySeg [data-b=sun]').click();1" }, { sleep: 1200 },
  { eval: "document.getElementById('moonSum').textContent + ' | ' + document.getElementById('cloudSum').textContent + ' | ' + [...document.querySelectorAll('#events .it')].slice(0,2).map(d=>d.innerText.replace(/\\n/g,' ')).join(' | ')", label: 'sun mode' },
  { eval: eng, label: 'English words left (sun mode)' },
  { eval: "__ev.list().map(e=>e.title).filter((v,i,a)=>a.indexOf(v)===i).join(' / ')", label: 'event titles' },
  { eval: "__ev.list().filter(e=>/Plejaden|trifft|Opposition|Sternschnuppen|Finsternis/.test(e.title)).slice(0,6).map(e=>e.title+': '+e.desc).join('\\n')", label: 'event samples' },
  { eval: "document.querySelector('#bodySeg [data-b=moon]').click(); document.getElementById('redBtn').click(); window.scrollTo(0,0); 1" }, { sleep: 600 },
  { eval: "document.body.classList.contains('red') + ' ' + getComputedStyle(document.getElementById('redveil')).display + ' saved=' + localStorage.getItem('moonspots-red')", label: 'red mode on' },
  { shot: 'c-red', viewport: true },
  { eval: "document.getElementById('card3d').scrollIntoView();1" }, { sleep: 300 }, { shot: 'd-red-3d', viewport: true },
  { eval: "document.getElementById('redBtn').click(); localStorage.setItem('moonspots-lang','auto'); document.body.classList.contains('red')", label: 'red off again' },
  { eval: "document.getElementById('err').textContent || 'no errors shown'", label: 'error box' }
];
