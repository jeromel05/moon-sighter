// ---------- cafés in the sun ----------
// Sun mode's fourth view: the café, restaurant and bar terraces around the pin, each lit or in shade at the chosen time, and
// a list of those in the sun with how long it lasts. Around Berlin they are the places OpenStreetMap says have outdoor
// seating, in one small file with the built-in map data (tiles/cafes.json, made by tools/cafes.py): nothing is asked from
// anyone. Elsewhere they come with the street map's tiles that the search has loaded anyway; those do not say whether there
// are tables outside, so the spot card does not claim it. A terrace is measured in front of the house, towards the street
// (Core.terrace). The view takes the place of the search's spots (S.cand and what belongs to them), so the timeline, the
// spot card, the 3D view, the answer and the coming days work on terraces as they do on spots; CAFE.spots keeps the
// others. Worked out only when the view is opened.
const CAFE = { spots: null, data: null, p: null, max: 1500, want: false }; // want: the view is open or on its way (another view, or the moon, chosen meanwhile calls it off)
const CAFE_KIND = { cafe: ['Café', 'Café'], restaurant: ['Restaurant', 'Restaurant'], bar: ['Bar', 'Bar'], pub: ['Pub', 'Kneipe'], biergarten: ['Beer garden', 'Biergarten'], ice_cream: ['Ice cream shop', 'Eisdiele'] };
const cafeKind = (k) => { const w = CAFE_KIND[k]; return w ? TX(w[0], w[1]) : TX('Café', 'Café'); };
const cafesHere = () => isSun() && !!S.scene && (S.far || !!(S.baked && S.baked.cafes && S.bakedKey)); // whether there is anything to show the view for
function modeChips() {
  const four = cafesHere() || S.cafe; $('chipCafe').classList.toggle('hide', !four); $('modes').classList.toggle('four', four); $('chipSunset').classList.toggle('hide', !isSun());
  document.querySelectorAll('.chip[data-mode]').forEach((x) => { const on = x.dataset.mode === (S.cafe ? 'cafe' : S.mode); x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
  $('topH').textContent = !isSun() ? TX('Best spots', 'Beste Plätze') : S.cafe ? (S.far ? TX('Cafés in the sun', 'Cafés in der Sonne') : TX('Terraces in the sun', 'Terrassen in der Sonne')) : S.mode === 'sunset' ? TX('Sunset spots', 'Plätze für den Sonnenuntergang') : TX('Sunniest spots', 'Sonnigste Plätze');
  $('nightsH').textContent = nightsTitle();
}
// the file for Berlin and around: { format, built, q, s, w, kinds, p: [lat, lon, kind, name, …] }, positions as whole
// steps of 1/q degree from s, w. Read once; a failed try is made again next time.
function cafeFile() {
  if (!CAFE.p) CAFE.p = fetchJSON('tiles/cafes.json', {}, 30000).then((o) => {
    if (!o || o.format !== 'moonspots-cafes/1') throw new Error('unexpected file'); const out = [];
    for (let i = 0; i < o.p.length; i += 4) out.push({ lat: o.s + o.p[i] / o.q, lon: o.w + o.p[i + 1] / o.q, kind: o.kinds[o.p[i + 2]], name: o.p[i + 3], seats: true }); return (CAFE.data = out);
  }).catch((e) => { CAFE.p = null; throw e; });
  return CAFE.p;
}
async function cafeList() {
  if (!S.far) return cafeFile();
  const out = [], want = Mvt.CLASSES.indexOf('cafe');
  for (const t of await Promise.all(farCut().keys.map(farTile))) { const P = t.p; for (let i = 0; i < P.n; i++) if (P.cls[i] === want) { const k = P.ring[P.feat[i]]; out.push({ lat: P.pts[2 * k], lon: P.pts[2 * k + 1], kind: P.tags[i].kind, name: P.tags[i].name, seats: P.tags[i].kind === 'biergarten' }); } }
  return out;
}
// their terraces inside the search circle, as the search's own spots are kept (type 4), nearest first
function cafeCand(list) {
  const sc = S.scene, [cx, cy] = S.cxy, near = [];
  for (const q of list) { const [x, y] = sc.proj.toXY(q.lat, q.lon), d = Math.hypot(x - cx, y - cy); if (d <= S.radius) near.push([d, x, y, q]); }
  near.sort((a, b) => a[0] - b[0]); const got = [];
  for (const [, x, y, q] of near) { if (got.length >= CAFE.max) break; const t = Core.terrace(sc, x, y); if (t) got.push([t.x, t.y, Object.assign({ open: t.open }, q)]); }
  const n = got.length, nan = new Float32Array(n).fill(NaN);
  return { n, x: Float64Array.from(got, (g) => g[0]), y: Float64Array.from(got, (g) => g[1]), type: new Uint8Array(n).fill(4), name: got.map((g) => g[2].name || cafeKind(g[2].kind)), side: nan, off: new Float32Array(n), dir: nan, thinned: false, info: got.map((g) => g[2]) };
}
// into the view. id: the search it follows on from (runAll, when the view was open before it), else a run of its own
async function cafeOn(id) {
  const own = id == null; if (S.cafe || (own && (S.busy || !S.hor || !S.cand))) return;
  CAFE.want = true; const off = () => { if (id === S.runId && CAFE.want && isSun()) return false; if (id === S.runId) setStatus(''); return true; };
  if (own) { id = ++S.runId; S.busy = true; updateGo(); }
  try {
    setStatus(TX('Looking for cafés …', 'Suche Cafés …'), 0.02); await tick();
    let list; try { list = await cafeList(); } catch (e) { if (!off()) setStatus(TX('The list of cafés could not be loaded: ', 'Die Liste der Cafés konnte nicht geladen werden: ') + e.message); return; }
    if (off()) return; const cand = cafeCand(list);
    if (!cand.n) { setStatus(S.far ? TX('No cafés known in this circle.', 'In diesem Umkreis sind keine Cafés bekannt.') : TX('No café with outdoor seating known in this circle.', 'In diesem Umkreis ist kein Café mit Außenplätzen bekannt.')); return; }
    const sk = await skylines(S.scene, cand, id); if (!sk || off()) return;
    mergeTerrain(sk.hor, cand.n); mergeTerrain(sk.horL, cand.n);
    CAFE.spots = { cand: S.cand, horBare: S.horBare, horLeaf: S.horLeaf, edge: S.edge, mode: S.mode };
    Object.assign(S, { cand, horBare: sk.hor, horLeaf: sk.horL, edge: edgesOf(S.scene, cand), sel: -1, nights: null, cafe: true, mode: 'now' });
    $('mapHint').classList.add('gone'); compassStop(); modeChips(); refreshNight(); setStatus('');
  } finally { if (!S.cafe && id === S.runId) CAFE.want = false; if (own && id === S.runId) { S.busy = false; setStatus($('status').textContent); updateGo(); } }
}
// back to the search's own spots
function cafeOff() {
  const s = CAFE.spots; cafeDrop(); if (!s || !S.cand) return;
  Object.assign(S, { cand: s.cand, horBare: s.horBare, horLeaf: s.horLeaf, edge: s.edge, sel: -1, nights: null, mode: s.mode }); compassStop(); modeChips(); refreshNight(); growSoon();
}
function cafeDrop() { S.cafe = CAFE.want = false; CAFE.spots = null; } // the results are going anyway (a new search, a new place)
// how long each terrace stays in the sun from the chosen time on (minutes, 0 in the shade)
function sunLeft(i) { const n = S.track.n, v = S.vis; let k = S.tIdx; while (k < n && v.clr[i * n + k] > 0 && v.active[k]) k++; return (k - S.tIdx) * S.track.stepMin; }
const distText = (m) => (m < 950 ? Math.max(10, Math.round(m / 10) * 10) + ' m' : nf(m / 1000, 1) + ' km');
// the list: those with an hour or more of sun left first, the nearest on top; then the others, the longest first
const CAFE_ROWS = 6;
function cafeRank() {
  const C = S.cand, out = []; for (let i = 0; i < C.n; i++) { const m = sunLeft(i); if (m > 0) out.push({ i, m, d: Math.hypot(C.x[i] - S.cxy[0], C.y[i] - S.cxy[1]) }); }
  return out.sort((a, b) => (b.m >= 60) - (a.m >= 60) || (a.m >= 60 ? a.d - b.d : b.m - a.m || a.d - b.d));
}
// with none in the sun at the chosen time (in the evening, say): those with the longest sun of the day, { i, a, b, d }
function cafeDay() {
  const C = S.cand, out = []; for (let i = 0; i < C.n; i++) { const w = spotWindows(i).sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]))[0]; if (w) out.push({ i, a: w[0], b: w[1], d: Math.hypot(C.x[i] - S.cxy[0], C.y[i] - S.cxy[1]) }); }
  return out.sort((p, q) => (q.b - q.a) - (p.b - p.a) || p.d - q.d);
}
function renderCafes(el) {
  const now = cafeRank(), day = now.length ? null : cafeDay(), all = day || now, tr = S.track, hm = Core.fmtHM(tr.t[S.tIdx]), oc = overcast(cloudAt(tr.t[S.tIdx])); CAFE.top = all.slice(0, CAFE_ROWS).map((r) => r.i);
  const head = '<div class="muted" id="cafeSum" style="margin-bottom:4px">' + TX('At ' + hm + ': ' + now.length + ' of ' + S.cand.n + ' in the sun', 'Um ' + hm + ': ' + now.length + ' von ' + S.cand.n + ' in der Sonne') + (oc && all.length ? TX(', but overcast', ', aber bedeckt') : '') + (day ? (day.length ? TX('. The longest sun this day:', '. Die längste Sonne an diesem Tag:') : TX('. No direct sun on any of them this day.', '. An diesem Tag hat keine direkte Sonne.')) : '') + '</div>';
  keepFocus(el, 'data-i', () => { el.innerHTML = head + all.slice(0, CAFE_ROWS).map((r, q) => '<div class="it' + (r.i === S.sel ? ' on' : '') + '" data-i="' + r.i + '" tabindex="0" role="button"><span class="cn"><i class="idx">' + (q + 1) + '</i><span><b>' + esc(S.cand.name[r.i]) + '</b><small>' + cafeKind(S.cand.info[r.i].kind) + ' · ' + distText(r.d) + '</small></span></span><span>' + (day ? Core.fmtHM(tr.t[r.a]) + '–' + endHM(tr, r.b) : TX('until ', 'bis ') + Core.fmtHM(tr.t[S.tIdx] + r.m * 60000)) + '</span></div>').join(''); });
  el.querySelectorAll('.it').forEach((d) => d.onclick = () => { const r = day && day.find((q) => q.i === +d.dataset.i); if (r) { S.tIdx = r.a; renderTime(); } /* (to when its sun begins) */ select(+d.dataset.i, true); $('mapCard').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
}
// on the map: a dot per terrace, in the sun's colour or dark, and the list's numbers on the first ones
function drawCafes(c, W, H, V) {
  const C = S.cand, tr = S.track, n = tr.n, k = S.tIdx, up = tr.alt[k] > Bd().disc, sx = (x) => (x - V.cx) * V.scale + W / 2, sy = (y) => H / 2 - (y - V.cy) * V.scale, r0 = Math.max(2.5, Math.min(5.5, 2.5 + V.scale * 4)), sun = 'rgb(' + BODY.sun.rgb + ')', top = CAFE.top || [];
  c.save(); c.lineWidth = 1; for (const pass of [0, 1]) for (let i = 0; i < C.n; i++) { // the lit ones over the others
    const lit = up && S.vis.clr[i * n + k] > 0; if (lit !== !!pass) continue; const x = sx(C.x[i]), y = sy(C.y[i]); if (x < -8 || y < -8 || x > W + 8 || y > H + 8) continue;
    c.fillStyle = lit ? sun : '#3b4672'; c.strokeStyle = lit ? '#1a1630' : '#8a94ba'; c.beginPath(); c.arc(x, y, r0, 0, 7); c.fill(); c.stroke();
  }
  { c.font = '700 11px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let q = Math.min(top.length, CAFE_ROWS) - 1; q >= 0; q--) { const i = top[q]; if (!(i < C.n)) continue; const lit = up && S.vis.clr[i * n + k] > 0, x = sx(C.x[i]), y = sy(C.y[i]); c.fillStyle = lit ? sun : '#3b4672'; c.strokeStyle = lit ? '#1a1630' : '#8a94ba'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 8.5, 0, 7); c.fill(); c.stroke(); c.fillStyle = lit ? '#1a1630' : '#e8ebf7'; c.fillText(String(q + 1), x, y + 0.5); } }
  c.restore();
}
// the café's line on the spot card: what it is, and what is known about its tables outside
const cafeNote = (i) => { const q = S.cand.info[i]; return '<div class="muted" id="cafeNote">' + cafeKind(q.kind) + (q.seats ? TX(' with outdoor seating', ' mit Außenplätzen') : TX(' · not known if it has tables outside', ' · Außenplätze nicht bekannt')) + (q.open ? '' : TX('. Sun on the pavement in front', '. Sonne auf dem Gehweg davor')) + '</div>'; };
