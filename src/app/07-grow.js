// ---------- the area grows in the background ----------
// Once a search is done and the page is at rest, the spots go on beyond its circle, ring by ring, up to GROW.add metres
// further: their light joins the map, and they can be tapped like any other. The answer, the best spots and the coming
// nights stay with the circle that was asked for, so nothing changes while somebody reads it; only where the circle has
// no spot to offer do they look at the wider area. The first S.cand.core spots are the circle's, the rest the rings'.
// It must never be felt. The skylines are worked out in the workers, by half of them at most. What the page has to do
// itself (a bigger scene, the spots' places) comes in slices of GROW.slice ms with a pause after each, and stops while
// somebody touches, scrolls or types, while another tab is open, or while anything else is being worked out. A new search,
// place, setting or the cafés end it. It asks for nothing: only map data the search on opening would use, too (built in,
// downloaded, or kept from before; dataOnDevice in 15-answer.js). The web app may load some built-in tiles from its own site
// for it, once (around Kottbusser Tor 1.6 MB), but not in the browser's data-saver mode. Without workers it does nothing.
const GROW = { add: 500, step: 100, max: 10000, slice: 6, rest: 400, touch: -1e9, gen: 0, state: '', off: false }; // (max: spots in all, for memory and quick steps of the time)
['pointerdown', 'pointermove', 'touchmove', 'wheel', 'keydown', 'scroll', 'input'].forEach((t) => window.addEventListener(t, () => { GROW.touch = performance.now(); }, { passive: true, capture: true }));
const coreN = () => S.cand.core || S.cand.n; // how many of the spots are the circle's own
const atRest = () => !document.hidden && onTab('map') && !gestureOn && !S.busy && !!S.nights && !DL.size && performance.now() - GROW.touch > GROW.rest;
function growSoon() { const gen = ++GROW.gen; GROW.state = 'waiting'; setTimeout(() => { if (gen === GROW.gen) grow(gen).catch(() => {}).then(() => { if (gen === GROW.gen) GROW.state = 'done'; }); }, 500); } // (whatever goes wrong, the search's own result stands)
// how far it can go with what is on the device: { r, and what to load for it, if anything }
function growTarget() {
  const save = navigator.connection && navigator.connection.saveData;
  for (let r = S.radius + GROW.add; r > S.radius; r -= GROW.step) {
    if (coversArea(r - S.radius + (S.bakedKey ? 600 : 0))) return { r }; // (as in dataFits)
    if (!S.bakedKey || S.bakedKey === 'old' || save) continue;
    if (S.far) { const c = farCut(r), kept = farKept(); if (c.keys.length && c.keys.every((k) => kept[k])) return { r, far: c, key: c.key }; continue; }
    const a = tilesAround(r), key = a.keys.join(','); if (key === S.bakedKey) return { r }; // the edge of the region: there is no more
    if (a.keys.length && a.keys.every((k) => S.local.has(k))) return { r, around: a, key };
  }
  return null;
}
GROW.target = growTarget; // (for the tests)
async function grow(gen) {
  if (GROW.off || !S.cand || !S.vis || S.cafe || S.pending || !skyPool()) return;
  const id = S.runId; let cur = S.cand;
  const ok = () => gen === GROW.gen && id === S.runId && S.cand === cur && !S.pending && !S.cafe && S.terrVer === TERR.ver;
  const calm = () => new Promise((res) => { const f = () => (!ok() || atRest() ? res(ok()) : setTimeout(f, 150)); setTimeout(f, 4); });
  const slices = async (g) => { for (;;) { if (!(await calm())) return null; const end = performance.now() + GROW.slice; let r; do r = g.next(); while (!r.done && performance.now() < end); if (r.done) return r.value; } };
  if (!(await calm())) return; const to = growTarget(), from = cur.reach || S.radius; if (!to || to.r <= from) return;
  GROW.state = 'growing';
  if (to.key) { // a bigger scene, in place of the search's: the same heights, more of the city
    const was = S.bakedKey, old = was.split(','), had = !to.far && S.alkis && S.trees && old.every((k) => to.around.keys.includes(k)) ? { features: S.features, alkis: S.alkis, trees: S.trees } : null; // (then only the tiles around them are read)
    const tiles = []; for (const k of to.far ? to.far.keys : to.around.keys.filter((q) => !had || !old.includes(q))) { if (!(await calm())) return; tiles.push(await (to.far ? farTile(k) : getTile(k))); }
    const d = to.far ? { features: await slices(farSteps(tiles, to.far.bb)), alkis: null, trees: null, cover: to.far.bb } : await slices(tileSteps(tiles, to.around, had)); if (!d || !d.features) return;
    const h = S.sceneH, sc = await slices(Core.buildSteps(d.features, { defaultHeight: h, alkis: d.alkis, trees: d.trees, cover: d.cover, lat0: MP.lat0, lon0: MP.lon0 })); if (!sc) return;
    await slices(Core.indexSteps(sc)); if (!(await calm()) || S.bakedKey !== was || S.sceneH !== h || !sceneOK() || sc.proj.lat0 !== MP.lat0 || sc.proj.lon0 !== MP.lon0) return;
    const V = S.view, w = mapCv.clientWidth / 2 / V.scale, t = parseFloat(mapCv.style.height) / 2 / V.scale, c = S.scene.cover, inView = !(V.cx - w > c[0] && V.cx + w < c[2] && V.cy - t > c[1] && V.cy + t < c[3]);
    Object.assign(S, d, { scene: sc, bakedKey: to.key, sceneVer: S.sceneVer + 1 }); if (inView) S.paintVer = S.sceneVer; dataInfo(); // (nothing new in view: the map's pictures stand)
  }
  // the spots beyond the circle, the nearest first; as thinly spread as the circle's, if those had to be thinned out
  const sc = S.scene, [cx, cy] = S.cxy, all = await slices(Core.candidateSteps(sc, cx, cy, to.r, S.spacing, 1e9)); if (!all) return;
  const core = cur.core || cur.n, n0 = cur.n, dist = new Float64Array(all.n); let ring = [], inside = 0;
  for (let i = 0; i < all.n; i++) { dist[i] = Math.hypot(all.x[i] - cx, all.y[i] - cy); if (dist[i] > from) ring.push(i); if (dist[i] <= S.radius) inside++; }
  if (cur.thinned && core < inside) ring = Array.from({ length: Math.floor(ring.length * core / inside) }, (_, j) => ring[Math.floor(j * inside / core)]);
  ring.sort((a, b) => dist[a] - dist[b]); ring.length = Math.min(ring.length, Math.max(0, GROW.max - n0)); if (!ring.length) return;
  const N = n0 + ring.length, leaf = !!S.horLeaf || sc.trees.n > 0, more = (a, b) => { const o = new a.constructor(N); o.set(a.subarray(0, n0)); ring.forEach((i, j) => { o[n0 + j] = b[i]; }); return o; };
  const C = { x: more(cur.x, all.x), y: more(cur.y, all.y), type: more(cur.type, all.type), name: cur.name.slice(0, n0).concat(ring.map((i) => all.name[i])), side: more(cur.side, all.side), off: more(cur.off, all.off), dir: more(cur.dir, all.dir), thinned: cur.thinned };
  // the skylines of all of them, in one piece each; the circle's are copied over as they are
  if (!(await calm())) return; const hb = new Float32Array(N * NB); hb.set(S.horBare.subarray(0, n0 * NB));
  if (!(await calm())) return; const hl = leaf ? new Float32Array(N * NB) : null; if (hl) hl.set((S.horLeaf || S.horBare).subarray(0, n0 * NB));
  let a = n0;
  for (let r = from + GROW.step; a < N; r += GROW.step) {
    let b = a; while (b < N && dist[ring[b - n0]] <= r) b++; if (b === a) continue;
    const part = { n: b - a, x: C.x.subarray(a, b), y: C.y.subarray(a, b) }, pb = hb.subarray(a * NB, b * NB), pl = hl && hl.subarray(a * NB, b * NB), pool = skyPool();
    if (!(await calm()) || !pool || !(await skyWorkers(pool, sc, part, pb, pl, id, true)) || !(await calm())) return;
    mergeTerrain(pb, part.n); mergeTerrain(pl, part.n); const edge = edgesOf(sc, part);
    if (!(await calm())) return;
    growBy(Object.assign({}, C, { n: b, core, reach: r }), hb, hl, edge, a); cur = S.cand; a = b;
  }
}
// the spots from n0 on join the results
function growBy(C, hb, hl, edge, n0) {
  const m = C.n - n0, was = S.vis, tr = S.track, join = (p, q) => { const o = new p.constructor(p.length + q.length); o.set(p); o.set(q, p.length); return o; };
  C.grew = S.cand._id; Object.assign(S, { cand: C, horBare: hb, horLeaf: hl, edge: join(S.edge, edge) }); S.hor = horFor(S.date); S.leafNow = !!hl && S.hor === hl;
  const v = Core.visibility(tr, { n: m }, S.hor.subarray(n0 * NB, C.n * NB), !isSun() && S.dark, Bd().disc);
  S.vis = { clr: join(was.clr, v.clr), mins: join(was.mins, v.mins), longest: join(was.longest, v.longest), first: join(was.first, v.first), last: join(was.last, v.last), active: was.active, S: was.S };
  const has = was._ans && was._ans.spot && was._ans.spot.i < C.core; if (has) S.vis._ans = was._ans; // (the circle's answer stands)
  drawMap(); if (!has) renderAnswer(); if (!$('top').querySelector('.it')) renderTop();
}
