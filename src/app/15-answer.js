// ---------- the answer ----------
// The card at the top of the map tab: when and where to go, in two lines ("Tonight: best 19:40–22:10", "clear · 6 min from
// the pin: Görlitzer Park"). Each spot of the search is judged by its longest stretch from now on in which it sees the moon
// (or has sun), it is dark enough, and the forecast shows no overcast, fog or rain; more than ANS_CAP minutes count as that
// many. The answer is the nearest spot that comes within ANS_SHARE of the best: nobody walks 25 minutes for 5 more minutes.
// Before a search it says only what is known without buildings, and never names a spot. A meeting point somebody shared
// (S.meet, 15-share.js) shows here instead, until it is closed. Tapping the card does what it says (ANS_ACT).
const ANS_CAP = 150, ANS_SHARE = 0.8, ANS_MIN = 20;
let ANS_ACT = null;
const badSky = (c) => !!c && (overcast(c) || foggy(c) || rainy(c));
// the first step that still lies ahead: on the current night (or day) the step it is now, else the whole track counts
const stepNow = (tr) => (S.date !== curDay() ? 0 : Math.max(0, Math.floor((Date.now() - tr.t[0]) / (tr.stepMin * 60000))));
// the longest run of steps for which ok(k): [first, last], or null
function longestRun(n, k0, ok) { let a = -1, best = null; for (let k = k0; k <= n; k++) { const y = k < n && ok(k); if (y && a < 0) a = k; if (!y && a >= 0) { if (!best || k - a > best[1] - best[0] + 1) best = [a, k - 1]; a = -1; } } return best; }
function answerSpot() {
  const v = S.vis, tr = S.track, C = S.cand, n = tr.n, k0 = stepNow(tr), key = k0 + '|' + (S.cloudOn && S.clouds ? S.clouds.at : 0);
  if (v._ans && v._ans.key === key) return v._ans;
  const up = new Uint8Array(n), fine = new Uint8Array(n); let any = false;
  for (let k = k0; k < n; k++) if (v.active[k] && tr.alt[k] > Bd().disc) { up[k] = 1; any = true; fine[k] = badSky(cloudAt(tr.t[k])) ? 0 : 1; }
  const pick = (use, n1 = coreN()) => { // among the circle's spots, or if none will do, those of the wider area (07-grow.js)
    const len = new Int32Array(n1), from = new Int32Array(n1), cap = ANS_CAP / tr.stepMin; let top = 0;
    for (let i = 0; i < n1; i++) {
      if (S.edge[i]) continue; const row = i * n; let run = 0;
      for (let k = k0; k < n; k++) { if (use[k] && v.clr[row + k] > 0) { if (++run > len[i]) { len[i] = run; from[i] = k - run + 1; } } else run = 0; }
      top = Math.max(top, Math.min(cap, len[i]));
    }
    if (top * tr.stepMin < ANS_MIN) return n1 < C.n ? pick(use, C.n) : null;
    let best = -1, bd = Infinity; for (let i = 0; i < n1; i++) if (Math.min(cap, len[i]) >= ANS_SHARE * top) { const d = Math.hypot(C.x[i] - S.cxy[0], C.y[i] - S.cxy[1]); if (d < bd) { bd = d; best = i; } }
    return { i: best, a: from[best], b: from[best] + len[best] - 1, d: bd };
  };
  const spot = any ? pick(fine) : null;
  return (v._ans = { key, k0, spot, why: spot ? '' : !any ? 'down' : pick(up) ? 'sky' : 'hidden' }); // (sky: only the weather is in the way)
}
// the next night (or day) of the list below with a good stretch: { ds, tr, a, b }
function nextGood() {
  if (!S.nights) return null;
  for (const r of S.nights) {
    if (r.ds <= S.date || !r.see) continue; const tr = r.tr;
    const w = longestRun(tr.n, 0, (k) => r.see[k] > 0 && (isSun() || !S.dark || tr.salt[k] < -6) && !badSky(cloudAt(tr.t[k])));
    if (w && (w[1] - w[0] + 1) * tr.stepMin >= ANS_MIN) return { ds: r.ds, tr, a: w[0], b: w[1] };
  }
  return null;
}
// the forecast for the first ANS_CAP minutes of a stretch, on average, in a word or two; '' without one
function skyWords(tr, a, b) {
  const s = { c: 0, lo: 0, mi: 0, hi: 0, vis: 0 }; let n = 0; for (let k = a; k <= Math.min(b, a + ANS_CAP / tr.stepMin); k++) { const c = cloudAt(tr.t[k]); if (c) { n++; for (const q in s) s[q] += c[q] != null ? c[q] : q === 'vis' ? 2e4 : 0; } }
  if (!n) return ''; for (const q in s) s[q] /= n; return cloudWord(s);
}
// on foot: 80 m a minute, and streets a third longer than the straight line. Only a pin set by the phone's location is "you"
function walkText(d) {
  if (d < 40) return S.atMe ? TX('right here', 'gleich hier') : TX('at the pin', 'an der Markierung');
  const m = Math.max(1, Math.round(d * 1.33 / 80)) + ' min '; return m + (S.atMe ? TX('walk', 'zu Fuß') : TX('from the pin', 'ab Markierung'));
}
const dayWord = () => { const t = curDay(); return S.date === t ? (isSun() ? TX('Today', 'Heute') : TX('Tonight', 'Heute Nacht')) : S.date === addDays(t, 1) ? (isSun() ? TX('Tomorrow', 'Morgen') : TX('Tomorrow night', 'Morgen Nacht')) : fmtDate(S.date); };
const endHM = (tr, k) => Core.fmtHM(tr.t[k] + tr.stepMin * 60000);
function answerText() {
  const tr = S.track, sun = isSun(), day = dayWord() + ': ', hm = (k) => Core.fmtHM(tr.t[k]);
  if (S.meet) return meetText();
  const goNext = (q) => ({ l2: TX('Next: ', 'Nächste Chance: ') + fmtDate(q.ds) + TX(', from ', ', ab ') + Core.fmtHM(q.tr.t[q.a]) + ((w) => (w ? ' · ' + w : ''))(skyWords(q.tr, q.a, q.b)), act: () => { S.tIdx = -1; setDate(q.ds); } });
  const next = nextGood(), later = next ? goNext(next) : { l2: '', act: null };
  if (S.vis && S.cand && !S.pending && !S.busy) { // measured spots around the pin
    const r = answerSpot(), s = r.spot;
    if (s) {
      const on = S.date === curDay() && s.a <= r.k0, till = endHM(tr, s.b);
      const l1 = sun ? (on ? TX('sun until ', 'Sonne bis ') + till : TX('sun ', 'Sonne ') + hm(s.a) + '–' + till) : on ? TX('best now, until ', 'ideal jetzt, bis ') + till : TX('best ', 'ideal ') + hm(s.a) + '–' + till;
      return { l1: day + l1, l2: [skyWords(tr, s.a, s.b), walkText(s.d) + ': ' + spotLabel(s.i, GER ? ['Straße', 'Park', 'Brücke', 'Weg'] : ['Street', 'Park', 'Bridge', 'Path'])].filter(Boolean).join(' · '),
        act: () => { S.tIdx = s.a; select(s.i, true); S.tIdx = s.a; renderTime(); } };
    }
    return { l1: day + (r.why === 'sky' ? (sun ? TX('clouds, hardly any sun', 'Wolken, kaum Sonne') : TX('clouds, moon likely hidden', 'Wolken, Mond wohl verdeckt'))
      : r.why === 'down' ? (sun ? (S.date === curDay() ? TX('no more sun', 'keine Sonne mehr') : TX('no sun', 'keine Sonne')) : r.k0 && tr.alt.some((a, k) => k < r.k0 && a > 0) ? TX('the moon has set', 'Mond schon untergegangen') : TX('no moon while it is dark', 'kein Mond, solange es dunkel ist'))
      : sun ? (S.cafe ? TX('no terrace here in the sun', 'keine Terrasse hier in der Sonne') : TX('no direct sun here', 'keine direkte Sonne hier')) : TX('no clear view near here', 'keine freie Sicht in der Nähe')), l2: later.l2, act: later.act };
  }
  // no spots yet (or the pin has moved on): the open sky at the pin, over its hills
  const k0 = stepNow(tr), w = longestRun(tr.n, k0, (k) => tr.alt[k] > Math.max(0, tr.hz ? tr.hz[k] : 0) && (sun || !S.dark || tr.salt[k] < -6));
  const polar = !sun ? '' : tr.alt.every((a) => a > 0) ? TX('the sun does not set', 'Sonne geht nicht unter') : tr.alt.every((a) => a <= 0) ? TX('the sun does not rise', 'Sonne geht nicht auf') : '';
  const l1 = day + (polar || (w ? (sun ? TX('sun up ', 'Sonne ') : TX('moon up ', 'Mond ')) + hm(w[0]) + '–' + endHM(tr, w[1]) : sun ? TX('no more sun', 'keine Sonne mehr') : TX('no moon while it is dark', 'kein Mond, solange es dunkel ist')));
  if (S.busy) return { l1, l2: TX('Looking for the best spot …', 'Suche den besten Platz …'), act: null };
  if (!w) return { l1, l2: later.l2, act: later.act };
  const sky = skyWords(tr, w[0], w[1]);
  return dataHere() ? { l1, l2: (sky ? sky + ' · ' : '') + TX('tap to find a spot', 'tippen für einen Platz'), act: () => runAll() } : { l1, l2: sky, act: null };
}
function renderAnswer() {
  const tr = S.track; if (!tr || !S.date || tr.ds !== S.date) return; // (called while the page is still being set up)
  const a = answerText(), b = $('ansGo'), l1 = b.firstElementChild, l2 = b.lastElementChild, tall = $('ans').offsetHeight;
  ANS_ACT = a.act; if (l1.textContent !== a.l1) l1.textContent = a.l1; if (l2.textContent !== a.l2) l2.textContent = a.l2;
  l2.classList.toggle('hide', !a.l2); b.disabled = !a.act; $('ans').classList.toggle('meet', !!S.meet); $('ans').classList.toggle('go', !!a.act && !S.meet);
  ['ansRoute', 'ansX'].forEach((x) => $(x).classList.toggle('hide', !S.meet));
  if (S.meet) $('ansRoute').href = mapsLink(S.meet.lat, S.meet.lon);
  fitAnswer(); if (tall !== $('ans').offsetHeight) scheduleMap(); // the map gives way, so the chart below it stays in view
}
// the first line always whole: it shrinks from 21 px down to 13 if it must; the second ends in "…" (the spot's name)
function fitAnswer() { const l = $('ansGo').firstElementChild; let f = 21; l.style.fontSize = f + 'px'; if (!l.clientWidth) return; while (l.scrollWidth > l.clientWidth + 0.5 && f > 13) { f -= 0.5; l.style.fontSize = f + 'px'; } }
$('ansGo').onclick = () => { if (ANS_ACT) ANS_ACT(); };
$('ansX').onclick = () => { S.meet = null; renderAnswer(); drawMap(); };
setInterval(() => { if (!document.hidden) renderAnswer(); }, 60000); // the time goes on

// On opening, the search runs by itself, so the answer is there without a tap: only where all its map data is on the device
// already (built in, downloaded, or kept from before), so it asks nothing and loads nothing from anywhere else. (The web
// app does load the built-in tiles from its own site the first time, about 1 MB: not in the browser's data-saver mode.)
// On a test server only with ?auto=1.
const AUTO = NATIVE || !/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || new URLSearchParams(location.search).get('auto') === '1';
function dataOnDevice() {
  if (!S.baked) return false; const { keys } = tilesAround(); if (keys.length) return keys.every((k) => S.local.has(k));
  if (FM.ok !== true) return false; const kept = farKept(); return farCut().keys.every((k) => kept[k]);
}
async function firstSearch(again) { if (AUTO && (!S.cand || S.pending || S.busy) && (again || !S.busy) && // again: also in place of a search that is running (for a place left since)
    !(navigator.connection && navigator.connection.saveData) && dataOnDevice()) await runAll(true); }
