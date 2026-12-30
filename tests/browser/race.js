// Taps while the search and the coming-nights calculation are still running must not break anything:
// taps on the map, the timeline and the lists during a search, then quick date and tree changes mid-calculation.
const L = require('./lib');
const hammer = `
  const S=window.__S, mv=document.getElementById('map'), tl=document.getElementById('tl'); let hits=0;
  const fire=(el,type,x,y)=>el.dispatchEvent(new PointerEvent(type,{clientX:x,clientY:y,pointerType:'touch',bubbles:true,pointerId:7,isPrimary:true}));
  const old=S.cand; document.getElementById('go').click();
  for(let k=0;k<400;k++){
    await new Promise(r=>setTimeout(r,40));
    if(S.cand && S.cand!==old && !S.hor){
      const r=mv.getBoundingClientRect(), V=S.view, W=mv.clientWidth, H=parseFloat(mv.style.height)||mv.clientHeight, i=k%S.cand.n;
      const x=r.left+(S.cand.x[i]-V.cx)*V.scale+W/2, y=r.top+H/2-(S.cand.y[i]-V.cy)*V.scale; fire(mv,'pointerdown',x,y); fire(mv,'pointerup',x,y); hits++;
      const it=document.querySelector('#top .it'); if(it) it.click();
      const t=tl.getBoundingClientRect(); fire(tl,'pointerdown',t.left+60+k,t.top+50); fire(tl,'pointerup',t.left+60+k,t.top+50);
      if(k%5===0) document.getElementById('next').click();
    }
    if(S.hor && S.cand!==old) break;
  }
  hits`;
module.exports = [
  { cdp: 'Emulation.setCPUThrottlingRate', params: { rate: 3 } }, // a slower phone: the search takes long enough to tap into
  ...L.ready, ...L.search,
  { eval: "const S=__S; S.radius=900; const mv=document.getElementById('map'), r=mv.getBoundingClientRect(); const f=(t)=>mv.dispatchEvent(new PointerEvent(t,{clientX:r.left+12,clientY:r.top+r.height-12,pointerType:'touch',bubbles:true,pointerId:3,isPrimary:true})); f('pointerdown'); f('pointerup'); 1", label: 'move the pin' },
  { eval: hammer, label: 'taps during the search', expect: (v) => v > 0 || 'no taps landed during the search' },
  { wait: '__S.hor && !__S.busy && document.querySelector("#nights .it")', label: 'search done', ms: 120000 },
  { eval: "document.querySelector('#top .it').click(); await new Promise((r) => setTimeout(r, 300)); document.querySelector('.spotname').textContent + ' | ' + document.getElementById('spotLine').textContent", label: 'select after', expect: (v) => / \| At \d\d:\d\d: /.test(v) },
  // two days ahead and trees forced into leaf while the coming nights are being worked out
  { eval: "document.getElementById('next').click(); document.getElementById('next').click(); const d=document.getElementById('leaf'); d.value='leaf'; d.dispatchEvent(new Event('change')); 1", label: 'quick changes' },
  { wait: "!/Calculating/.test(document.getElementById('nights').textContent) && document.querySelector('#nights .it')", label: 'nights list finishes', ms: 120000 },
  { eval: "[document.querySelector('#nights .it.on b') && document.querySelector('#nights .it.on b').textContent, document.getElementById('dateLabel').textContent, document.querySelector('#nights .it').dataset.d === document.getElementById('date').value]", label: 'list follows the new date', expect: (v) => (v[0] === v[1] && v[2]) || 'highlighted / date label / first row is the date: ' + v },
  { cdp: 'Emulation.setCPUThrottlingRate', params: { rate: 1 } },
  // a search clears the old spots just as the coming nights set out to count them (an error in the page fails the test)
  { eval: "document.getElementById('go').click(); 1" }, { wait: "__S.cand && __S.vis && !__S.busy && __S.nights", label: 'spots again', ms: 60000 },
  { eval: "const { cand, hor, vis } = __S; document.getElementById('next').click(); Object.assign(__S, { cand: null, hor: null, vis: null }); await new Promise((r) => setTimeout(r, 150)); const n = __S.nights; Object.assign(__S, { cand, hor, vis }); document.getElementById('prev').click(); await new Promise((r) => setTimeout(r, 1500)); [n, __S.nights && __S.nights.length]", label: 'spots cleared under the coming nights', expect: (v) => (v[0] === null && v[1] === 14) || v },
  // settings, the pin and the data change while a search rebuilds the buildings or chooses its spots
  { cdp: 'Emulation.setCPUThrottlingRate', params: { rate: 4 } },
  { eval: "const h = document.getElementById('defh'), set = (v) => { h.value = v; h.onchange(); }, S = __S; __ev.grow.off = true; const vals = [...h.options || []].map((o) => o.value), [a, b] = vals.length ? vals.filter((v) => +v !== S.defH) : ['9', '21']; set(a); const sc = S.scene; document.getElementById('go').click(); const early = S.scene === sc; set(b); for (let i = 0; i < 600 && S.busy; i++) await new Promise((r) => setTimeout(r, 50)); [early, S.sceneH === S.defH || S.pending, S.sceneH, S.defH, S.pending, !!S.vis]", label: 'another height during the rebuild: not taken for the new one', expect: (v) => (v[0] && v[1] && v[5]) || v },
  { eval: "const h = document.getElementById('defh'), S = __S, [la, lo] = [S.lat, S.lon]; S.defH = S.defH + 1; const sc = S.scene, old = S.cand; document.getElementById('go').click(); const early = S.scene === sc; __ev.setCenter(la + 0.02, lo); for (let i = 0; i < 600 && S.busy; i++) await new Promise((r) => setTimeout(r, 50)); const out = [early, S.cand === null || S.cand === old, document.getElementById('status').textContent]; __ev.setCenter(la, lo); out", label: 'the pin moved during the rebuild: no spots where the data ends', expect: (v) => (v[0] && v[1] && /pin moved/.test(v[2])) || v },
  { eval: "const S = __S, st = document.getElementById('status'); document.getElementById('go').click(); let hit = false; for (let i = 0; i < 4000 && S.busy && !hit; i++) { hit = /Choosing/.test(st.textContent); if (!hit) await new Promise((r) => setTimeout(r, 0)); } const old = S.scene; document.getElementById('btnDemo').click(); const demo = S.scene; await new Promise((r) => setTimeout(r, 2500)); [hit, demo !== old, S.scene === demo, S.busy, S.cand === null]", label: 'other data during a search: the search is given up', expect: (v) => (v[0] && v[1] && v[2] && !v[3] && v[4]) || v },
  { cdp: 'Emulation.setCPUThrottlingRate', params: { rate: 1 } },
  { eval: "const S = __S, go = async () => { document.getElementById('go').click(); for (let i = 0; i < 1200 && (S.busy || !S.vis); i++) await new Promise((r) => setTimeout(r, 25)); return S.horBare; }; const a = await go(), used = __ev.skw.used; __ev.skw.off = true; const b = await go(); __ev.skw.off = false; let d = 0; for (let i = 0; i < b.length; i++) if (a[i] !== b[i]) d++; [used > 0, a !== b, a.length === b.length, d]", label: 'the next search is for the new data, in the workers too', expect: (v) => (v[0] && v[1] && v[2] && v[3] === 0) || v },
  L.noErrors
];
