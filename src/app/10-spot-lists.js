// ---------- spot detail ----------
function spotWindows(i) {
  const tr = S.track, n = tr.n; return Core.windows(tr, S.vis.clr.subarray(i * n, (i + 1) * n), n, S.vis.active);
}
function renderSpot() {
  const el = $('spotInfo'), card = $('spotCard');
  if (S.sel < 0 || !S.cand) { card.classList.add('hide'); compassStop(); renderShare(); drawPano(); return; }
  card.classList.remove('hide');
  const i = S.sel, tr = S.track, [lat, lon] = S.scene.proj.toLL(S.cand.x[i], S.cand.y[i]);
  const name = spotLabel(i, GER ? ['Straße', 'Park oder Platz', 'Brücke', 'Weg'] : ['Street', 'Park or square', 'Bridge', 'Path']);
  const w = spotWindows(i), hm = (k) => Core.fmtHM(tr.t[k]);
  el.innerHTML = '<div class="spotname">' + esc(name) + '</div>' +
    (S.cafe ? cafeNote(i) : '') + '<div style="margin-top:4px">' + (w.length ? (isSun() ? TX('In the sun ', 'In der Sonne ') : TX('Moon in view ', 'Mond sichtbar ')) + '<b>' + w.map(([a, b]) => hm(a) + '–' + Core.fmtHM(tr.t[b] + tr.stepMin * 60000)).join(', ') + '</b> (' + fmtMin(S.vis.mins[i]) + ')' : isSun() ? TX('No direct sun here this day', 'An diesem Tag hier keine direkte Sonne') : TX('No clear view of the moon this night', 'In dieser Nacht kein freier Blick auf den Mond')) + '</div>' +
    forecastLine(i, w) +
    '<div id="spotLine" class="muted" style="margin-top:2px"></div>' +
    (S.edge[i] ? '<div class="warn" style="margin-top:4px">' + TX('Near the edge of the map data, so maybe too optimistic.', 'Nahe am Rand der Kartendaten, daher vielleicht zu optimistisch.') + '</div>' : '') +
    (isSun() && !S.cafe ? streetLine(i) : '') +
    '<div class="acts"><button class="' + (CMP.on ? 'on' : '') + '" id="cmpBtn" type="button" aria-pressed="' + CMP.on + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/></svg>' + TX('Compass', 'Kompass') + '</button>' +
    '<button id="shareBtn" type="button" aria-controls="shareBox"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg>' + TX('Share', 'Teilen') + '</button>' +
    '<a target="_blank" rel="noopener" href="' + mapsLink(lat, lon) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>Google Maps</a></div>';
  $('cmpBtn').onclick = () => (CMP.on ? compassStop() : compassStart());
  $('shareBtn').onclick = () => { SHR.on = !SHR.on; renderShare(); if (SHR.on) $('shareBox').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };
  renderSpotLine();
}
// the forecast while the spot sees it, in one short line: cloud, the chance of rain, and in sun mode the real sunshine
function forecastLine(i, w) {
  if (!w.length) return ''; const tr = S.track, inView = (k) => S.vis.clr[i * tr.n + k] > 0 && S.vis.active[k], a = avgCloud(tr, inView); if (a == null) return '';
  const r = maxRain(tr, inView), m = isSun() ? sunshine(tr, inView) : null, oc = avgThick(tr, inView) >= OVERCAST;
  return '<div class="' + (oc ? 'ovc' : 'muted') + '" id="spotCloud" style="margin-top:2px">' + ico('cloud') + Math.round(a) + TX('% cloud', '% Wolken') +
    (oc ? TX(': overcast, so ', ': bedeckt, ') + theBody() + TX(' will most likely stay hidden', ' bleibt sehr wahrscheinlich verborgen') : '') +
    (r != null && r >= 30 ? ' · ' + ico('rain') + TX('up to ', 'bis ') + Math.round(r) + '%' : r == null && rainLikely(tr, inView) ? ' · ' + ico('rain') + TX('rain likely', 'Regen wahrscheinlich') : '') +
    (m != null ? ' · ' + ico('sun') + TX('about ', 'etwa ') + fmtMin(Math.round(m / 5) * 5) + TX(' of sun', ' Sonne') : '') + '</div>';
}
// sun mode: the days of the coming year when the sun rises or sets in line with the spot's street
const ALIGN = { key: '', runs: null, street: null };
function streetLine(i) {
  const key = S.sceneVer + '|' + S.cand.x[i].toFixed(1) + ',' + S.cand.y[i].toFixed(1) + '|' + todayStr(); // a new search reuses indices
  if (ALIGN.key !== key) {
    ALIGN.key = key; const C = S.cand, sd = C.side && C.side[i];
    // the street and its skyline from the street's middle, as the sun shines down it (a pavement spot steps back there)
    let hb = S.horBare, at = i * NB, mx = C.x[i], my = C.y[i];
    if (sd >= 0 && C.off[i] > 0) { const r = sd * Math.PI / 180; mx -= Math.sin(r) * C.off[i]; my -= Math.cos(r) * C.off[i];
      hb = new Float32Array(NB); Core.horizonAt(S.scene, mx, my, S.eye, 600, hb, 0); Core.treesAt(S.scene, mx, my, S.eye, 600, hb, new Float32Array(hb), 0); at = 0; } // bare trees: conifers only
    ALIGN.street = Core.streetAt(S.scene, mx, my, sd >= 0 ? C.name[i] : '');
    const [y, m, d] = todayStr().split('-').map(Number);
    ALIGN.runs = ALIGN.street ? Core.sunAlignments(Astro, S.lat, S.lon, ALIGN.street.bearing, (az) => Core.maxHorizon(hb, at, az), Core.localToUTC(y, m, d, 0, 0), 366) : [];
  }
  // only the next time (the run that starts first; it may be going on now), in one short line
  const r = ALIGN.runs.reduce((a, x) => (!a || x.first < a.first ? x : a), null); if (!r) return '';
  const day = r.first <= 0 && r.last >= 0 ? TX('these days', 'in diesen Tagen') : TX('around ', 'um den ') + fmtDay(addDays(todayStr(), r.best.j));
  return '<div class="muted" style="margin-top:2px">' + ico('sun') + TX('Sun straight down the street ', 'Sonne in Straßenachse ') + day + ' (' + Core.fmtHM(r.best.t) + ')</div>'; // the moment it lines up, low over the skyline (not always sunrise or sunset: a tall street sees it higher)
}
// a height in fists at arm's length (about 10° each); the compass panel uses it
function fists(a) {
  if (a < 4) return TX('just above the horizon', 'knapp über dem Horizont');
  const f = Math.round(a / 5) / 2, s = f % 1 ? (Math.floor(f) || '') + '½' : String(f);
  return TX('about ', 'etwa ') + s + (f > 1 ? TX(' fists', ' Fäuste') : TX(' fist', ' Faust')) + TX(' up', ' hoch');
}
// under the spot's times: whether the moon (or sun) is seen there at the chosen time, and either how narrowly it clears
// the skyline or, if it is hidden, when it comes into view
function renderSpotLine() {
  const el = $('spotLine'); if (!el || S.sel < 0 || !S.track || !S.hor) return;
  const tr = S.track, k = S.tIdx, az = tr.az[k], h = Core.maxHorizon(S.hor, S.sel * NB, az), hb = Core.maxHorizon(S.horBare, S.sel * NB, az), a = tr.alt[k], d = Bd().disc, sun = isSun();
  const trees = S.leafNow && a - d > hb, why = sun ? (trees ? TX('in the shade of trees', 'im Schatten von Bäumen') : TX('in the shade of buildings', 'im Schatten von Gebäuden')) : trees ? TX('hidden behind trees', 'hinter Bäumen verborgen') : TX('hidden behind buildings', 'hinter Gebäuden verborgen');
  const up = a > d, clear = up && a - d > h, edge = S.leafNow && h > hb + 0.2 ? TX('the treetops', 'den Baumkronen') : TX('the rooftops', 'den Dächern');
  const oc = clear && overcast(cloudAt(tr.t[k])); // a clear line of sight, but the forecast is overcast at this time
  // after the status, one short remark: how narrowly it clears the skyline, or (if hidden) when it comes into view
  let more = '';
  if (clear && !sun && h >= 2 && a - d - h < 3) more = '<span class="warn">' + TX('only just above ', 'nur knapp über ') + edge + '</span>';
  else if (!clear) {
    const nx = spotWindows(S.sel).find(([s0]) => s0 > k);
    more = nx ? (sun ? TX('in the sun from ', 'in der Sonne ab ') : TX('in view from ', 'sichtbar ab ')) + '<b>' + Core.fmtHM(tr.t[nx[0]]) + '</b>' : sun ? TX('no more sun this day', 'heute keine Sonne mehr') : TX('no clear view later', 'später kein freier Blick');
  }
  el.innerHTML = TX('At ', 'Um ') + Core.fmtHM(tr.t[k]) + ': ' + (!up ? bodyName() + TX(' below the horizon', ' unter dem Horizont') : oc ? '<b class="cldc">' + (sun ? TX('open to the sun, but overcast', 'zur Sonne offen, aber bedeckt') : TX('clear view, but overcast', 'freie Sicht, aber bedeckt')) + '</b>'
    : clear ? '<b class="okc">' + (sun ? TX('in the sun', 'in der Sonne') : TX('visible', 'sichtbar')) + '</b>' : '<b class="badc">' + why + '</b>') + (more ? ' · ' + more : '');
  if (CMP.on) renderCompass();
  renderShare(); // (the time in it follows the timeline)
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Where the moon (or sun) culminates that night: south where its declination is below the latitude (always, from Berlin
// and anywhere north of the tropics), north in the southern hemisphere; in the tropics it can be either. The declination
// comes from the track's middle step. (The spot chart looks there when the body does not rise at all.)
function panoCentre(tr) {
  const k = tr.n >> 1, la = S.lat * RADc, a = tr.alt[k] * RADc, z = tr.az[k] * RADc;
  const dec = Math.asin(Math.max(-1, Math.min(1, Math.sin(la) * Math.sin(a) + Math.cos(la) * Math.cos(a) * Math.cos(z)))) / RADc;
  return dec < S.lat ? 180 : 0;
}
// The skyline from the chosen spot toward the moon (or sun) at step k, to scale, as one would see it: the sky, the body's path
// with a dot every ten minutes and the hours, its disc in a glow, and the trees in leaf and the buildings in front. Both the
// chart on the spot card and the picture to share (15-share.js) are drawn by it. v: W × H, base (the horizon's y), az0 (the
// azimuth at the left edge), px and py per degree, u (the size of dots and disc), fs (the hours' type), top (no hours above).
function skyline(c, v) {
  const tr = S.track, i = S.sel, n = tr.n, sun = isSun(), { W, H, base, az0, px, py, k, u, fs } = v, span = W / px;
  const g = c.createLinearGradient(0, 0, 0, base); const part = (x) => Math.max(0, Math.min(1, x)), low = part(1 - tr.alt[k] / 12), dark = part(-tr.alt[k] / 10), mix = (...a) => 'rgb(' + a[0].map((q, j) => { const w = q + (a[1][j] - q) * low; return Math.round(w + (a[2][j] - w) * dark); }) + ')'; // (a low sun: a warm horizon under a deeper blue; once it is down: on into the night)
  (sun ? [mix([31, 79, 147], [34, 52, 108], [7, 11, 26]), mix([169, 205, 236], [246, 178, 122], [38, 51, 106])] : ['#070b1a', '#26336a']).forEach((q, j) => g.addColorStop(j, q)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const X = (az) => { const r = ((az - az0) % 360 + 360) % 360; return (r > 180 + span / 2 ? r - 360 : r) * px; }, Y = (a) => base - a * py, up = tr.alt[k] > 0, mx = X(tr.az[k]), my = Y(tr.alt[k]);
  const leafy = !!S.horLeaf && S.leafNow, at = (hor) => (az) => Math.max(0, hor[i * NB + Math.floor(((az % 360) + 360) % 360 / BIN) % NB]), bare = at(S.horBare), top = leafy ? at(S.horLeaf) : bare;
  for (let q = 0; q < n; q++) {
    const p = Core.localParts(tr.t[q]), x = X(tr.az[q]), y = Y(tr.alt[q]); if (tr.alt[q] < 0 || p.mi % 10 || x < 0 || x > W) continue;
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(x, y, (p.mi ? 3 : 6) * u, 0, 7); c.fill();
    if (p.mi || y < v.top || (up && Math.hypot(x - mx, y - my) < 40 * u + fs * 1.4)) continue;
    const rises = q + 1 < n && tr.alt[q + 1] > tr.alt[q]; if (rises ? x < fs * 3.4 : x > W - fs * 3.4) continue; // beside the path, on its outer side
    const x0 = x + (rises ? -3.4 : 0.55) * fs, y0 = y - fs * 0.45; let shut = false; for (let j = 0; j <= 6 && !shut; j++) { const az = az0 + (x0 + j / 6 * fs * 2.85) / px; shut = Y(Math.max(bare(az), top(az))) < y0 + 2 * u; } if (shut) continue; // (not half behind a building)
    c.font = '500 ' + fs + 'px system-ui, sans-serif'; c.textAlign = rises ? 'right' : 'left'; c.fillStyle = 'rgba(255,255,255,.7)'; c.fillText(two(p.h) + ':00', x + (rises ? -1 : 1) * fs * 0.55, y0);
  }
  if (up) {
    const R = 150 * u, gl = c.createRadialGradient(mx, my, 10 * u, mx, my, R); gl.addColorStop(0, sun ? 'rgba(255,220,120,.9)' : 'rgba(253,243,207,.55)'); gl.addColorStop(1, 'rgba(253,243,207,0)');
    c.fillStyle = gl; c.fillRect(mx - R, my - R, 2 * R, 2 * R); c.fillStyle = sun ? '#ffd76a' : '#fdf3cf'; c.beginPath(); c.arc(mx, my, 34 * u, 0, 7); c.fill();
  }
  if (leafy) drawLeaves(c, v, top, bare, sun, sun ? dark : 0, up ? { x: mx, y: my, R: 150 * u } : null); // (10-leaves.js)
  c.fillStyle = sun ? 'rgb(' + [[40, 4], [50, 6], [74, 15]].map(([a, b]) => Math.round(a + (b - a) * dark)) + ')' : '#04060f'; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += W / 540) c.lineTo(x, Y(bare(az0 + x / px))); c.lineTo(W, H); c.closePath(); c.fill();
  return { X, Y };
}
// the chart on the spot card: 120° around the moon (or sun) at the chosen time (more on a wide screen), so it turns as the
// time moves on. Behind the buildings its path shows in faint red, and the body itself as a red ring.
function drawPano() {
  if (!onTab('map')) return; // drawn when the map tab opens
  const cv = $('pano'); if (S.sel < 0 || !S.track || !S.vis) { cv.style.display = 'none'; return; } cv.style.display = 'block';
  cv.setAttribute('aria-label', isSun() ? TX('The skyline from this spot, with the sun’s path', 'Die Silhouette um diesen Platz mit der Bahn der Sonne') : TX('The skyline from this spot, with the moon’s path', 'Die Silhouette um diesen Platz mit der Bahn des Mondes'));
  const tr = S.track, i = S.sel, n = tr.n, { c, W, H } = fitCanvas(cv, 236), up = (q) => q >= 0 && q < n && tr.alt[q] > 0;
  let k = S.tIdx; for (let d = 1; d < n && !up(k); d++) k = up(S.tIdx - d) ? S.tIdx - d : up(S.tIdx + d) ? S.tIdx + d : k; // below the horizon: toward where it is up next to that time
  const mid = up(k) ? tr.az[k] : panoCentre(tr), span = Math.max(120, Math.min(240, W / 2.7)), px = W / span, base = H - 28, az0 = mid - span / 2, py = Math.min(px, (base - 26) / Math.max(1, ...tr.alt));
  const { X, Y } = skyline(c, { W, H, base, az0, px, py, k: S.tIdx, u: 0.27, fs: 11, top: 12 });
  c.fillStyle = 'rgba(240,100,126,.6)'; for (let q = 0; q < n; q++) { if (tr.alt[q] < 0 || S.vis.clr[i * n + q] > 0 || Core.localParts(tr.t[q]).mi % 10) continue; const x = X(tr.az[q]); if (x < 0 || x > W) continue; c.beginPath(); c.arc(x, Y(tr.alt[q]), 1.2, 0, 7); c.fill(); }
  if (up(S.tIdx) && !(S.vis.clr[i * n + S.tIdx] > 0)) { const x = X(tr.az[S.tIdx]), y = Y(tr.alt[S.tIdx]); c.fillStyle = tr.alt[S.tIdx] - Bd().disc > Core.maxHorizon(S.horBare, i * NB, tr.az[S.tIdx]) ? 'rgba(240,100,126,0)' : 'rgba(240,100,126,.22)'; /* (behind leaves only: it shines through them) */ c.strokeStyle = '#f0647e'; c.lineWidth = 1.8; c.beginPath(); c.arc(x, y, 9.2, 0, 7); c.fill(); c.stroke(); }
  c.fillStyle = 'rgba(5,8,20,.6)'; c.fillRect(0, base + 4, W, H - base - 4); c.font = '600 11.5px system-ui, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#c8cde3';
  const step = span > 150 ? 45 : 22.5; for (let a = Math.ceil(az0 / step) * step; a < az0 + span; a += step) { const x = (a - az0) * px; if (x > 16 && x < W - 16) c.fillText(compass(a), x, H - 8); }
  c.textAlign = 'left';
}

// ---------- lists ----------
function renderTop() {
  const el = $('top'); $('topCard').classList.toggle('hide', !S.cand); if (!S.cand || !S.vis) return;
  if (S.cafe) { renderCafes(el); return; }
  const n = S.track.n, N = S.cand.n, v = S.vis; let score;
  if (S.mode === 'now') score = (i) => { if (S.track.alt[S.tIdx] <= Bd().disc) return -1; const cl = v.clr[i * n + S.tIdx]; return cl > 0 ? (isSun() ? v.mins[i] + 1 : cl + v.mins[i] / 1000) : -1; }; // sun: in the sun now, most sun over the day first
  else if (S.mode === 'sunset') { const sv = sunsetMins(); score = (i) => (sv[i] > 0 ? sv[i] + v.mins[i] / 1e4 : -1); } // longest low evening sun first
  else score = (i) => v.mins[i];
  const sc = new Float64Array(N), idx = []; // each spot scored once (scoring inside the sort ran it ~25 times per spot)
  for (let i = 0; i < N && !(idx.length && i >= coreN()); i++) { sc[i] = S.edge[i] ? -1 : score(i); if (sc[i] > 0) idx.push(i); } // (the wider area's only when the circle has none: 07-grow.js)
  idx.sort((a, b) => sc[b] - sc[a]);
  const out = [];
  const types = GER ? ['Straße', 'Park', 'Brücke', 'Weg'] : ['Street', 'Park', 'Bridge', 'Path'], names = new Set(); // one entry per street, park or label shown ("Path near …" twice reads as a duplicate)
  for (const i of idx) { const nm = S.cand.name[i] || spotLabel(i, types); if (!names.has(nm) && (S.cand.name[i] || out.every((j) => Math.hypot(S.cand.x[i] - S.cand.x[j], S.cand.y[i] - S.cand.y[j]) > 120))) { out.push(i); names.add(nm); } if (out.length >= 3) break; }
  if (!out.length) { el.innerHTML = '<span class="muted">' + (isSun() ? (S.mode === 'now' ? TX('No spot here is in the sun at this time.', 'Um diese Zeit ist hier kein Platz in der Sonne.') : S.mode === 'sunset' ? TX('No spot here sees the sun go down this day.', 'Von keinem Platz hier sieht man an diesem Tag die Sonne untergehen.') : TX('No spot here gets direct sun this day.', 'An diesem Tag bekommt hier kein Platz direkte Sonne.')) : S.mode === 'now' ? TX('No spot here sees the moon at this time.', 'Um diese Zeit sieht hier kein Platz den Mond.') : TX('No spot here sees the moon this night.', 'In dieser Nacht sieht hier kein Platz den Mond.')) + '</span>'; return; }
  // overcast at the chosen time (or over most of the night or day): the ranking is by line of sight, the clouds are another matter
  const tr = S.track, now = S.mode === 'now', oc = now ? overcast(cloudAt(tr.t[S.tIdx])) : avgThick(tr, matters(tr)) >= OVERCAST;
  const note = !oc ? '' : '<div class="ovc" id="topCloud" style="margin-bottom:6px">' + ico('cloud') + (now ? TX('Overcast at this time', 'Um diese Zeit bedeckt') : isSun() ? TX('Overcast this day', 'An diesem Tag bedeckt') : TX('Overcast this night', 'In dieser Nacht bedeckt')) +
    TX(': these spots have a clear line of sight, but clouds will most likely hide ', ': Diese Plätze haben freie Sicht, aber Wolken verdecken ') + (isSun() ? TX('the sun', 'die Sonne') : TX('the moon', 'den Mond')) + TX('.', ' sehr wahrscheinlich.') + '</div>';
  keepFocus(el, 'data-i', () => { el.innerHTML = note + out.map((i, r) => '<div class="it' + (i === S.sel ? ' on' : '') + '" data-i="' + i + '" tabindex="0" role="button"><span class="cn"><i class="idx">' + (r + 1) + '</i><b>' + esc(spotLabel(i, types)) + '</b></span><span>' + fmtMin(S.mode === 'sunset' ? sunsetMins()[i] : v.mins[i]) + '</span></div>').join(''); });
  el.querySelectorAll('.it').forEach((d) => d.onclick = () => { select(+d.dataset.i, true); $('mapCard').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
}
// the list's heading: the best spot of a search, or (before one) the open ground at the pin
function nightsTitle() {
  const pin = S.nights ? S.nights[0].pin : !S.cand, sun = isSun();
  if (S.cafe && !pin) return TX('Coming days · sunniest café', 'Nächste Tage · sonnigstes Café');
  return pin ? (sun ? TX('Coming days · in the open here', 'Nächste Tage · im Freien hier') : TX('Coming nights · in the open here', 'Nächste Nächte · im Freien hier'))
    : sun ? TX('Coming days · sunniest spot', 'Nächste Tage · sonnigster Platz') : TX('Coming nights · best spot', 'Nächste Nächte · bester Platz');
}
// the next three nights (or days), and the rest of the fortnight behind a button; the chosen one always shows
const NIGHTS_SHOWN = 3;
// A night's best time: when the moon stands highest while the night's best spot sees it, in a dark sky (the sun 12° or
// more below the horizon, whatever "only count after dusk" says: in twilight the sky is still light) and with no overcast
// forecast at that hour. -1 when there is no such moment: then the row shows none. Sun mode: the highest sun the
// sunniest spot gets, out of overcast. Worked out as the row is drawn, so a forecast that comes in later counts.
function bestTime(r) {
  if (!r.see) return -1; const tr = r.tr; let bk = -1;
  for (let k = 0; k < tr.n; k++) if (r.see[k] > 0 && (isSun() || tr.salt[k] <= -12) && !overcast(cloudAt(tr.t[k])) && (bk < 0 || tr.alt[k] > tr.alt[bk])) bk = k;
  return bk;
}
function renderNights() {
  const el = $('nights'), more = $('nightsMore'); $('nightsCard').classList.toggle('hide', !S.cand && !S.nights); $('nightsH').textContent = nightsTitle(); if (!S.nights) { more.classList.add('hide'); return; }
  el.innerHTML = S.nights.map((r, q) => '<div class="it nt' + (r.ds === S.date ? ' on' : '') + (q >= NIGHTS_SHOWN ? ' extra' : '') + '" data-d="' + r.ds + '" tabindex="0" role="button">' +
    '<span><b>' + fmtDate(r.ds) + '</b>' + eventsOn(r.ds).filter((e) => e.icon !== '🌕').slice(0, 2).map((e) => ' <span title="' + esc(e.title) + '">' + evIcon(e.icon) + '</span>').join('') +
    (isSun() ? '' : '<span class="nl" title="' + TX('of the moon lit', 'des Mondes beleuchtet') + '">' + phaseNm(r.ph).glyph + ' ' + Math.round(r.ph.frac * 100) + '%</span>') + '</span>' + // the phase, and how much of the moon is lit
    '<span class="nc' + (avgThick(r.tr, matters(r.tr)) >= OVERCAST ? ' oc" title="' + TX('overcast', 'bedeckt') : '') + '">' + ((a) => (a == null ? '' : ico('cloud') + Math.round(a) + '%'))(avgCloud(r.tr, matters(r.tr))) + '<span class="nr"' + (rainLikely(r.tr, matters(r.tr)) ? ' title="' + TX('rain likely', 'Regen wahrscheinlich') + '">' + ico('rain') : '>') + '</span></span>' +
    '<span class="nv">' + (r.best ? fmtMin(r.best) + ((k) => (k >= 0 ? '<span class="nb">' + TX('best ', 'ideal ') + Core.fmtHM(r.tr.t[k]) + '</span>' : ''))(bestTime(r)) : '<span class="muted">' + TX('none', 'keine') + '</span>') + '</span></div>').join('');
  el.classList.toggle('all', S.nightsAll);
  const n = S.nights.length, unit = isSun() ? TX(' days', ' Tage') : TX(' nights', ' Nächte');
  more.classList.toggle('hide', n <= NIGHTS_SHOWN); more.setAttribute('aria-expanded', String(S.nightsAll));
  more.textContent = S.nightsAll ? TX('Show fewer', 'Weniger zeigen') + ' ▴' : TX('Show all ', 'Alle ') + n + unit + TX('', ' zeigen') + ' ▾';
  el.querySelectorAll('.it').forEach((d) => d.onclick = () => { S.tIdx = -1; setDate(d.dataset.d); $('mapCard').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
}
$('nightsMore').onclick = () => { S.nightsAll = !S.nightsAll; renderNights(); };
// the rows of the lists (best spots, coming nights, events) are buttons: Enter or Space opens one, as a tap does
document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.list [role=button]')) { e.preventDefault(); e.target.click(); } });
// a list redrawn while one of its rows has the keyboard focus (the best spots move on with the live time): the same row keeps it
function keepFocus(el, attr, draw) {
  const a = document.activeElement, v = a && el.contains(a) && a.closest('[' + attr + ']') ? a.closest('[' + attr + ']').getAttribute(attr) : null;
  const at = v != null ? [...el.querySelectorAll('[' + attr + ']')].findIndex((x) => x.getAttribute(attr) === v) : -1;
  draw(); if (v != null) { const rows = el.querySelectorAll('[' + attr + ']'), r = el.querySelector('[' + attr + '="' + v + '"]') || rows[Math.min(at, rows.length - 1)]; if (r) r.focus({ preventScroll: true }); } // the row gone (out of the top three): the one in its place
}
const _renderSpot = renderSpot; renderSpot = function () { _renderSpot(); if (S.nights) renderNights(); };

