// ---------- moon summary + timeline ----------
function renderMoonSummary() {
  const tr = S.track; if (!tr) return;
  let mx = 0; for (let k = 0; k < tr.n; k++) if (tr.alt[k] > tr.alt[mx]) mx = k;
  const max = tr.alt[mx] > 0 ? TX(' · max ', ' · max. ') + tr.alt[mx].toFixed(0) + '°' : '';
  let head;
  if (isSun()) {
    const segs = upSegments(tr), a = segs.length && segs[0][0], b = segs.length && segs[segs.length - 1][1];
    head = '<b>' + ico('sun') + (segs.length ? TX('Sunrise ', 'Aufgang ') + Core.fmtHM(tr.t[a]) + TX(' · sunset ', ' · Untergang ') + Core.fmtHM(tr.t[b]) : TX('The sun does not rise', 'Die Sonne geht nicht auf')) + '</b>';
  } else {
    const nm = phaseNm(Astro.phase(Core.localToUTC(...S.date.split('-').map(Number), 22, 0)));
    head = '<b>' + nm.glyph + ' ' + nm.name + '</b> · ' + upShort(tr);
  }
  const el = $('moonSum'); el._full = head + max; el._short = head; fitLine(el);
}
// one line, always: on a narrow phone a long line ("Zunehmender Mond · bis 06:45 · max. 62°") shrinks the type a little, down
// to 12.5 px; if it still does not fit, it leaves out its least important part, the greatest height
function fitLine(el) {
  if (!el || el._full == null) return;
  el.innerHTML = el._full; el.style.fontSize = '15px';
  if (!el.clientWidth) return; // on a hidden tab: fitted when the tab opens
  const shrink = () => { let fs = 15; while (el.scrollWidth > el.clientWidth + 0.5 && fs > 12.5) { fs -= 0.5; el.style.fontSize = fs + 'px'; } };
  shrink(); if (el.scrollWidth > el.clientWidth + 0.5) { el.innerHTML = el._short; el.style.fontSize = '15px'; shrink(); }
}
const CLOUD_DARK = '#4f5d9c'; // overcast or fog on the timeline's cloud band
// the line under the chart whole beside the Now button: where there is no room, "moon 24° WNW"
function fitNow() { const e = $('tNow').firstElementChild; if (!e || !e.clientWidth) return; e.classList.remove('tight'); if (e.scrollWidth > e.clientWidth) e.classList.add('tight'); }
function drawTimeline() {
  if (!onTab('map')) return; // drawn when the map tab opens
  fitNow();
  const tr = S.track; const cv = $('tl'); const { c, W, H } = fitCanvas(cv, 120); c.clearRect(0, 0, W, H);
  if (!tr) return;
  const L = 30, R = 8, T = 8, B = 20, pw = W - L - R, ph = H - T - B, X = (k) => L + pw * k / (tr.n - 1), maxA = Math.max(60, Math.ceil(Math.max(...tr.alt) / 10) * 10), Y = (a) => T + ph * (1 - a / maxA);
  // the curve in its "seen" colour; the sun's runs from amber up high to red at the horizon (a gradient by height)
  const byAlt = (op) => { if (!isSun()) return 'rgba(' + Bd().rgb + ',' + op + ')'; const g = c.createLinearGradient(0, Y(SUN_STOPS[3][0]), 0, Y(SUN_STOPS[0][0])); SUN_STOPS.slice().reverse().forEach(([a, col]) => g.addColorStop((Y(a) - Y(SUN_STOPS[3][0])) / (Y(SUN_STOPS[0][0]) - Y(SUN_STOPS[3][0])), 'rgba(' + col + ',' + op + ')')); return g; };
  c.save(); c.beginPath(); c.roundRect(L, T, pw, ph, 8); c.clip();
  for (let k = 0; k < tr.n - 1; k++) { const s = tr.salt[k]; c.fillStyle = s > 0 ? '#2d3a63' : s > -6 ? '#1f2a52' : s > -12 ? '#151d3c' : '#0b1126'; c.fillRect(X(k), T, X(k + 1) - X(k) + 0.6, ph); }
  c.restore(); c.strokeStyle = 'rgba(150,165,220,.13)'; c.fillStyle = '#97a0c0'; c.font = '11px system-ui'; c.lineWidth = 1;
  const cloudy = !!(cloudAt(tr.t[0]) || cloudAt(tr.t[tr.n - 1]));
  for (let a = 0; a <= maxA; a += 20) { c.beginPath(); c.moveTo(L, Y(a)); c.lineTo(W - R, Y(a)); c.stroke(); if (Y(a) - T > (cloudy ? 18 : 10)) c.fillText(a + '°', 2, Y(a) + 4); } // a label close to the top would touch the cloud icon
  for (let k = 0; k < tr.n; k++) { const p = Core.localParts(tr.t[k]); if (p.mi === 0 && p.h % 2 === 0) { c.fillText(two(p.h), X(k) - 6, H - 5); } }
  c.beginPath(); c.moveTo(X(0), Y(0)); for (let k = 0; k < tr.n; k++) c.lineTo(X(k), Y(Math.max(0, tr.alt[k]))); c.lineTo(X(tr.n - 1), Y(0)); c.closePath(); c.fillStyle = byAlt(0.1); c.fill(); // in its "seen" colour, like its light on the map
  // the hills and mountains in the body's direction at each moment (when the terrain reaches above 0°)
  if (tr.hz && tr.hz.some((v) => v > 0.05)) { c.beginPath(); c.moveTo(X(0), Y(0)); for (let k = 0; k < tr.n; k++) c.lineTo(X(k), Y(Math.max(0, Math.min(maxA, tr.hz[k])))); c.lineTo(X(tr.n - 1), Y(0)); c.closePath(); c.fillStyle = 'rgba(58,52,78,.85)'; c.fill(); c.strokeStyle = 'rgba(150,140,190,.7)'; c.lineWidth = 1; c.stroke(); }
  // the curve: bright where it is up and clear of the hills, faint behind them
  const clear = (k) => !tr.hz || tr.alt[k] > tr.hz[k] - 0.27;
  for (const pass of [false, true]) { c.beginPath(); let pen = false; for (let k = 0; k < tr.n; k++) { if (tr.alt[k] < 0 || clear(k) !== pass && !(pass && k && clear(k - 1))) { pen = false; continue; } if (!pen) { c.moveTo(X(k), Y(tr.alt[k])); pen = true; } else c.lineTo(X(k), Y(tr.alt[k])); } c.strokeStyle = byAlt(pass ? 1 : 0.35); c.lineWidth = 2.5; c.stroke(); }
  // cloud band: thin high cloud on top (pale, the moon shines through it), thick low and mid cloud below, pale and the
  // stronger the more there is; overcast or fog, which hide the moon, in solid night blue (never yellow: that is the sun's)
  const D = cv.width / W, snap = (k) => Math.round(X(k) * D) / D; // (on whole pixels: see-through pieces that overlap would show as stripes)
  for (let k = 0; k < tr.n - 1; k++) {
    const cl = cloudAt(tr.t[k]); if (!cl) continue; const x = snap(k), w = snap(k + 1) - x;
    c.fillStyle = 'rgba(214,220,240,' + (0.06 + 0.5 * cl.hi / 100).toFixed(2) + ')'; c.fillRect(x, T, w, 3);
    c.fillStyle = overcast(cl) || foggy(cl) ? CLOUD_DARK : 'rgba(214,220,240,' + (0.08 + 0.6 * thickCloud(cl) / 100).toFixed(2) + ')'; c.fillRect(x, T + 3, w, 5);
  }
  // rain: short slanted streaks falling from the cloud band, the likelier the stronger
  c.lineWidth = 1.3; c.lineCap = 'round';
  for (let k = 0; k < tr.n - 1; k++) {
    const p = Core.localParts(tr.t[k]); if (p.mi % 20) continue; // a streak every 20 minutes
    const cl = cloudAt(tr.t[k]); if (!cl || !((cl.pp != null && cl.pp >= 30) || (cl.pr != null && cl.pr >= 0.1))) continue;
    const x = X(k), y = T + 11 + (p.mi / 20 % 2) * 4; c.strokeStyle = 'rgba(110,175,255,' + Math.min(1, 0.35 + (cl.pp != null ? cl.pp : 60) / 120).toFixed(2) + ')';
    c.beginPath(); c.moveTo(x + 1.5, y); c.lineTo(x - 0.5, y + 5); c.stroke();
  }
  c.lineCap = 'butt';
  // meteor showers: a pale violet band along the bottom where meteors are expected (brighter where more are), and a
  // shooting star over the best hour
  for (const m of meteorsFor(tr, S.date)) {
    for (let k = 0; k < tr.n - 1; k++) if (m.rates[k] >= 1) { c.fillStyle = 'rgba(201,184,255,' + (0.18 + 0.6 * m.rates[k] / m.max).toFixed(2) + ')'; c.fillRect(snap(k), T + ph - 10, snap(k + 1) - snap(k), 3); }
    const x = X(m.kBest), y = T + ph - 17, g = c.createLinearGradient(x - 13, y - 9, x, y); g.addColorStop(0, 'rgba(201,184,255,0)'); g.addColorStop(1, 'rgba(230,222,255,.95)');
    c.strokeStyle = g; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 13, y - 9); c.lineTo(x, y); c.stroke(); c.lineCap = 'butt';
    c.fillStyle = '#efe9ff'; c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill();
  }
  if (cloudy) { c.save(); c.translate(11, T - 3); c.scale(0.55, 0.55); c.strokeStyle = '#97a0c0'; c.lineWidth = 1.7 / 0.55; c.lineJoin = 'round'; c.stroke(new Path2D(ICO.cloud)); c.restore(); } // the cloud icon, as in the texts
  if (S.sel >= 0 && S.vis) { const row = S.vis.clr, n = tr.n; for (let k = 0; k < n; k++) if (row[S.sel * n + k] > 0 && S.vis.active[k]) { c.fillStyle = isSun() ? 'rgb(' + sunRGB(tr.alt[k]) + ')' : Bd().seen; c.fillRect(X(k) - 1, T + ph - 5, X(1) - X(0) + 1, 5); } }
  const kx = X(S.tIdx); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(kx, T); c.lineTo(kx, T + ph); c.stroke();
  c.fillStyle = '#fff'; c.strokeStyle = '#10172a'; c.lineWidth = 2; c.beginPath(); c.arc(kx, Y(Math.max(0, tr.alt[S.tIdx])), 6, 0, 7); c.fill(); c.stroke();
}
// a touch drag counts once it has gone 6 px, mostly sideways (vertical swipes belong to page scrolling)
const sideways = (s, e) => { const dx = Math.abs(e.clientX - s.x), dy = Math.abs(e.clientY - s.y); return dx > 6 && dx > dy; };
(function () { // scrub the timeline
  // a finger only scrubs once it moves sideways (or taps), so a vertical swipe that starts here just scrolls the page
  const cv = $('tl'); let down = null;
  const at = (e) => { if (!S.track) return; const r = cv.getBoundingClientRect(), L = 30, R = 8, x = (e.clientX - r.left - L) / (r.width - L - R); S.tIdx = Math.max(0, Math.min(S.track.n - 1, Math.round(x * (S.track.n - 1)))); renderTime(); };
  cv.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, on: e.pointerType !== 'touch' }; capture(cv, e.pointerId); if (down.on) at(e); });
  cv.addEventListener('pointermove', (e) => { if (!down) return; if (!down.on && sideways(down, e)) down.on = true; if (down.on) at(e); });
  cv.addEventListener('pointerup', (e) => { if (down && (down.on || Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8)) at(e); down = null; });
  cv.addEventListener('pointercancel', () => { down = null; });
  // the keyboard (it is a slider): arrows 5 minutes, Page Up / Down an hour, Home / End the ends of the night
  cv.addEventListener('keydown', (e) => {
    if (!S.track || e.altKey || e.ctrlKey || e.metaKey) return; const st = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -12, PageUp: 12 }[e.key];
    let k = S.tIdx; if (st) k += st; else if (e.key === 'Home') k = 0; else if (e.key === 'End') k = S.track.n - 1; else return;
    e.preventDefault(); S.tIdx = Math.max(0, Math.min(S.track.n - 1, k)); renderTime();
  });
})();
// the timeline as a slider for screen readers: its position and what the line under it says
function timeAria() {
  const cv = $('tl'), tr = S.track; if (!tr) return;
  cv.setAttribute('aria-label', isSun() ? TX('Time of day', 'Uhrzeit am Tag') : TX('Time of night', 'Uhrzeit in der Nacht'));
  cv.setAttribute('aria-valuemin', '0'); cv.setAttribute('aria-valuemax', String(tr.n - 1)); cv.setAttribute('aria-valuenow', String(S.tIdx));
  const part = (sel) => { const e = $('tNow').querySelector(sel); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
  cv.setAttribute('aria-valuetext', [part('.t1').replace(/^(\d\d:\d\d)/, '$1,'), part('.t2')].filter(Boolean).join(', '));
}
// back to the current time: tonight (or today, for the sun) at the time it is now, or the nearest end of the window
$('nowBtn').onclick = () => { if (S.date !== curDay()) { S.tIdx = -1; setDate(curDay()); } else if (S.track) { S.tIdx = defaultTimeIdx(S.track, S.vis); renderTime(); } };
// a light sky at a time of the night: before dusk, after dawn, or a night that never gets dark (the far north in summer)
function lightNote(tr, k) {
  let a = -1, b = -1; for (let i = 0; i < tr.n; i++) if (tr.salt[i] <= -6) { if (a < 0) a = i; b = i; }
  return a < 0 ? TX('no dark sky tonight', 'wird heute Nacht nicht dunkel') : k < a ? TX('not dark yet', 'noch nicht dunkel') : TX('light again', 'schon wieder hell');
}
function renderTime() {
  const tr = S.track; if (!tr) return;
  const alt = tr.alt[S.tIdx], az = tr.az[S.tIdx];
  const cl = cloudAt(tr.t[S.tIdx]), wx = !cl ? '' : foggy(cl) ? ico('fog') + TX('fog', 'Nebel') + ' (' + (Math.round(cl.vis / 100) * 100) + TX(' m visibility)', ' m Sicht)') : ico('cloud') + Math.round(cl.c) + '% ' + cloudWord(cl);
  const mt = meteorsFor(tr, S.date).find((m) => m.rates[S.tIdx] >= 1), met = mt ? ico('meteor') + mt.name + ' ~' + Math.round(mt.rates[S.tIdx]) + TX('/h', '/h') : ''; // a meteor shower at this time
  const l2 = [alt > -0.27 && tr.hz && alt <= tr.hz[S.tIdx] - 0.27 ? TX('behind the hills', 'hinter den Hügeln') : '', !isSun() && tr.salt[S.tIdx] > -6 ? lightNote(tr, S.tIdx) : '', wx, met, rainNote(cl)].filter(Boolean).join(' · ');
  $('tNow').innerHTML = '<div class="t1"><b>' + Core.fmtHM(tr.t[S.tIdx]) + '</b> ' + (alt > -0.27 ? bodyName() + ' ' + Math.round(alt) + '°<span class="hi">' + TX(' high in the', ' hoch im') + '</span> ' + compass(az) : bodyName() + TX(' below the horizon', ' unter dem Horizont')) + '</div><div class="t2">' + l2 + '</div>';
  timeAria();
  S.live = S.date === curDay() && S.tIdx === defaultTimeIdx(tr, S.vis); // on the current time: it follows the clock (liveTick)
  $('nowBtn').classList.toggle('hide', S.live); // "Now" shows once the time line has moved off the current time
  drawTimeline(); drawMap(); drawPano(); renderSpotLine(); sync3D(); // sync3D also brings the star list to this time
  if (S.mode === 'now') renderTop(); // "at this time" ranks by what each spot sees now
  tintSun();
}

// Live: while the timeline shows the current time (nobody has moved it), it moves on with the clock, a 5-minute step at
// a time, and at the end of the night (09:00, or later where the night runs later: see tonightStr; midnight for the sun) it goes on to the next one. Once moved, it stays
// where it was put; "Now" brings it back and it follows the clock again.
function liveTick() {
  if (!S.live || !S.track || S.busy || document.hidden || onTab('sky')) return false; // on the Sky tab its 3D clock follows the timeline: a time picked there must stay
  if (S.date !== curDay()) { S.tIdx = -1; setDate(curDay()); return true; } // (S.live is off at a shared meeting time, unless that is now)
  const k = defaultTimeIdx(S.track, S.vis); if (k === S.tIdx) return false;
  S.tIdx = k; renderTime(); return true;
}
setInterval(liveTick, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) liveTick(); });
