// ---------- spot detail ----------
function spotWindows(i) {
  const tr = S.track, n = tr.n; return Core.windows(tr, S.vis.clr.subarray(i * n, (i + 1) * n), n, S.vis.active);
}
function renderSpot() {
  const el = $('spotInfo'), card = $('spotCard');
  if (S.sel < 0 || !S.cand) { card.classList.add('hide'); compassStop(); drawPano(); return; }
  card.classList.remove('hide');
  const i = S.sel, tr = S.track, [lat, lon] = MP.toLL(S.cand.x[i], S.cand.y[i]);
  const name = spotLabel(i, GER ? ['Straße', 'Park oder Platz', 'Brücke', 'Weg'] : ['Street', 'Park or square', 'Bridge', 'Path']);
  const w = spotWindows(i), hm = (k) => Core.fmtHM(tr.t[k]);
  el.innerHTML = '<div class="spotname">' + esc(name) + '</div>' +
    '<div style="margin-top:4px">' + (w.length ? (isSun() ? TX('In the sun ', 'In der Sonne ') : TX('Moon in view ', 'Mond sichtbar ')) + '<b>' + w.map(([a, b]) => hm(a) + '–' + Core.fmtHM(tr.t[b] + tr.stepMin * 60000)).join(', ') + '</b> (' + fmtMin(S.vis.mins[i]) + ')' : isSun() ? TX('No direct sun here this day', 'An diesem Tag hier keine direkte Sonne') : TX('No clear view of the moon this night', 'In dieser Nacht kein freier Blick auf den Mond')) + '</div>' +
    ((inView) => ((a, r) => (a == null ? '' : '<div class="muted" style="margin-top:2px">☁ ' + TX('Forecast for those hours: ', 'Vorhersage für diese Stunden: ') + Math.round(a) + TX('% cloud on average', '% Wolken im Schnitt') + (r != null && r >= 30 ? ' · 🌧 ' + TX('up to ', 'bis ') + Math.round(r) + TX('% chance of rain', '% Regenwahrscheinlichkeit') : r == null && rainLikely(tr, inView) ? ' · 🌧 ' + TX('rain likely', 'Regen wahrscheinlich') : '') + '</div>'))(w.length ? avgCloud(tr, inView) : null, w.length ? maxRain(tr, inView) : null))((k) => S.vis.clr[i * tr.n + k] > 0 && S.vis.active[k]) +
    '<div id="spotLine" class="muted" style="margin-top:2px"></div>' +
    (S.edge[i] ? '<div class="warn" style="margin-top:4px">' + TX('Near the edge of the map data, so maybe too optimistic.', 'Nahe am Rand der Kartendaten, daher vielleicht zu optimistisch.') + '</div>' : '') +
    (isSun() ? sunshineLine(i, w) + streetLine(i) : '') +
    '<div class="acts"><button class="' + (CMP.on ? 'on' : '') + '" id="cmpBtn" type="button" aria-pressed="' + CMP.on + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/></svg>' + TX('Compass', 'Kompass') + '</button>' +
    '<a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + lat.toFixed(6) + ',' + lon.toFixed(6) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>Google Maps</a>' +
    '<button id="shareSpot" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/></svg>' + TX('Share', 'Teilen') + '</button></div>';
  $('shareSpot').onclick = shareSpot; $('cmpBtn').onclick = () => (CMP.on ? compassStop() : compassStart());
  renderSpotLine();
}
// sun mode: forecast minutes of real sunshine while the spot is in the sun
function sunshineLine(i, w) {
  if (!w.length) return ''; const tr = S.track, m = sunshine(tr, (k) => S.vis.clr[i * tr.n + k] > 0 && S.vis.active[k]);
  return m == null ? '' : '<div class="muted" style="margin-top:2px">☀ ' + TX('Forecast: about ', 'Vorhersage: etwa ') + fmtMin(Math.round(m / 5) * 5) + TX(' of real sunshine in those hours', ' echter Sonnenschein in diesen Stunden') + '</div>';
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
    ALIGN.runs = ALIGN.street ? Core.sunAlignments(Astro, S.lat, S.lon, ALIGN.street.bearing, (az) => Core.maxHorizon(hb, at, az), Core.berlinToUTC(y, m, d, 0, 0), 366) : [];
  }
  if (!ALIGN.runs.length) return '';
  const day0 = todayStr(), when = (r) => { const a = fmtDay(addDays(day0, r.first)), b = fmtDay(addDays(day0, r.last)), mid = fmtDay(addDays(day0, r.best.j));
    return (r.last - r.first > 10 ? TX('from ', 'vom ') + a + TX(' to ', ' bis ') + b + TX(', best around ', ', am besten um den ') + mid : TX('around ', 'um den ') + mid) + ' (' + Core.fmtHM(r.best.t) + ')'; };
  const part = (set) => { const rs = ALIGN.runs.filter((r) => r.set === set); return rs.length ? (set ? TX('sets', 'Untergang') : TX('rises', 'Aufgang')) + ' ' + rs.map(when).join(TX(' and ', ' und ')) : ''; };
  const name = ALIGN.street.name ? ' (' + esc(ALIGN.street.name) + ')' : '';
  return '<div class="muted" style="margin-top:2px">☀ ' + TX('Sun along the street', 'Sonne in Straßenachse') + name + ': ' + [part(false), part(true)].filter(Boolean).join('; ') + '</div>';
}
// share the spot (name, when, map link) through the phone's share sheet, or the clipboard in a browser without one
async function shareSpot() {
  const i = S.sel; if (i < 0) return;
  const tr = S.track, [lat, lon] = MP.toLL(S.cand.x[i], S.cand.y[i]), w = spotWindows(i);
  const name = spotLabel(i, GER ? ['Straße', 'Park oder Platz', 'Brücke', 'Weg'] : ['Street', 'Park or square', 'Bridge', 'Path']);
  const when = w.map(([a, b]) => Core.fmtHM(tr.t[a]) + '–' + Core.fmtHM(tr.t[b] + tr.stepMin * 60000)).join(', ');
  const text = (isSun() ? TX('Sunny spot: ', 'Sonnenplatz: ') : TX('Moon spot: ', 'Mondplatz: ')) + name + (when ? ', ' + (isSun() ? TX('in the sun ', 'in der Sonne ') : TX('moon in view ', 'Mond sichtbar ')) + when + ' (' + fmtDate(S.date) + ')' : '');
  const url = 'https://www.google.com/maps/search/?api=1&query=' + lat.toFixed(6) + ',' + lon.toFixed(6);
  const P = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;
  try {
    if (P) await P.share({ title: name, text, url, dialogTitle: TX('Share this spot', 'Platz teilen') });
    else if (navigator.share) await navigator.share({ title: name, text, url });
    else if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text + '\n' + url); setStatus(TX('Copied to the clipboard.', 'In die Zwischenablage kopiert.')); }
    else setStatus(TX('Sharing is not available here. The map link: ', 'Teilen geht hier nicht. Der Kartenlink: ') + url);
  } catch (e) {
    if (e && (e.name === 'AbortError' || /cancel/i.test(e.message || ''))) return; // the share sheet was closed
    setStatus(TX('Could not share: ', 'Teilen ging nicht: ') + (e && e.message || e));
  }
}
// the eight directions in words ("face south-east"), and a height in fists at arm's length (about 10° each)
const dirWord = (az) => (GER ? ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'] : ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'])[(Math.round(az / 45) % 8 + 8) % 8];
function fists(a) {
  if (a < 4) return TX('just above the horizon', 'knapp über dem Horizont');
  const f = Math.round(a / 5) / 2, s = f % 1 ? (Math.floor(f) || '') + '½' : String(f);
  return TX('about ', 'etwa ') + s + (f > 1 ? TX(' fists', ' Fäuste') : TX(' fist', ' Faust')) + TX(' up', ' hoch');
}
// a small north-up dial with the direction of the moon (or sun), like the map
function miniDial(az, clear) {
  const r = az * Math.PI / 180, x = (15 * Math.sin(r)).toFixed(1), y = (-15 * Math.cos(r)).toFixed(1), c = clear ? Bd().seen : '#f0647e';
  return '<svg viewBox="-22 -22 44 44" width="44" height="44" aria-hidden="true"><circle r="20" fill="#131a30" stroke="#2c375c" stroke-width="1.5"/>' +
    '<path d="M0 -20 L-3 -14 L3 -14 Z" fill="#f0647e"/><line x1="0" y1="0" x2="' + x + '" y2="' + y + '" stroke="' + c + '" stroke-width="2"' + (clear ? '' : ' stroke-dasharray="3 2"') + '/>' +
    '<circle r="2" fill="#97a0c0"/><circle cx="' + x + '" cy="' + y + '" r="4.5" fill="' + c + '"/></svg>';
}
// under the spot's times: what the moon (or sun) does there at the chosen time, which way to face, how high to look,
// how far it clears the skyline, and when it comes into view if it is hidden now
function renderSpotLine() {
  const el = $('spotLine'); if (!el || S.sel < 0 || !S.track || !S.hor) return;
  const tr = S.track, k = S.tIdx, az = tr.az[k], h = Core.maxHorizon(S.hor, S.sel * NB, az), hb = Core.maxHorizon(S.horBare, S.sel * NB, az), a = tr.alt[k], d = Bd().disc, sun = isSun();
  const trees = S.leafNow && a - d > hb, why = sun ? (trees ? TX('in the shade of trees', 'im Schatten von Bäumen') : TX('in the shade of buildings', 'im Schatten von Gebäuden')) : trees ? TX('hidden behind trees', 'hinter Bäumen verborgen') : TX('hidden behind buildings', 'hinter Gebäuden verborgen');
  const up = a > d, clear = up && a - d > h, edge = S.leafNow && h > hb + 0.2 ? TX('the treetops', 'den Baumkronen') : TX('the rooftops', 'den Dächern');
  // short: a direction word and a height in fists (no degrees: nobody reads them in the street)
  const dir = '<b>' + dirWord(az) + '</b>';
  let look = '';
  if (up && !sun) look = clear ? TX('Look ', 'Schau nach ') + dir + ', ' + fists(a) + '.' +
      (h >= 2 && a - d - h < 3 ? ' <span class="warn">' + TX('Only just above ', 'Nur knapp über ') + edge + '.</span>' : '')
    : TX('Behind ', 'Hinter ') + edge + TX(', to the ', ', im ') + dir + '.';
  else if (up) look = (sun ? TX('Sun to the ', 'Sonne im ') : '') + dir + ', ' + (clear ? TX('above ', 'über ') : TX('behind ', 'hinter ')) + edge + '.';
  if (!clear) { // when it comes into view (later this night or day)
    const nx = spotWindows(S.sel).find(([s0]) => s0 > k);
    look += (look ? ' ' : '') + (nx ? (sun ? TX('In the sun from ', 'In der Sonne ab ') : TX('In view from ', 'Sichtbar ab ')) + '<b>' + Core.fmtHM(tr.t[nx[0]]) + '</b>.' : sun ? TX('No more sun here this day.', 'An diesem Tag hier keine Sonne mehr.') : TX('No clear view later this night.', 'Später in dieser Nacht kein freier Blick.'));
  }
  el.innerHTML = TX('At ', 'Um ') + Core.fmtHM(tr.t[k]) + ': ' + (!up ? bodyName() + TX(' below the horizon', ' unter dem Horizont') : clear ? '<b class="okc">' + (sun ? TX('in the sun', 'in der Sonne') : TX('visible', 'sichtbar')) + '</b>' : '<b class="badc">' + why + '</b>') +
    (look ? '<div class="look" id="spotLook">' + (up ? miniDial(az, clear) : '') + '<div>' + look + '</div></div>' : '');
  if (CMP.on) renderCompass();
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function drawPano() {
  const cv = $('pano'), { c, W, H } = fitCanvas(cv, 200); c.clearRect(0, 0, W, H);
  if (S.sel < 0 || !S.track || !S.vis) { cv.style.display = 'none'; return; } cv.style.display = 'block';
  const tr = S.track, i = S.sel, A0 = 30, A1 = 330, maxA = 66, L = 26, B = 18, T = 16, R = 6, pw = W - L - R, ph = H - T - B;
  const X = (az) => L + pw * (az - A0) / (A1 - A0), Y = (a) => T + ph * (1 - a / maxA);
  const g = c.createLinearGradient(0, T, 0, T + ph); g.addColorStop(0, '#0b1126'); g.addColorStop(1, '#1f2a52'); c.fillStyle = g; c.fillRect(L, T, pw, ph);
  c.strokeStyle = '#27304e'; c.fillStyle = '#97a0c0'; c.font = '11px system-ui'; c.lineWidth = 1; c.textAlign = 'center';
  for (let a = 45; a <= 315; a += 45) { c.beginPath(); c.moveTo(X(a), T); c.lineTo(X(a), T + ph); c.stroke(); c.fillText(compass(a), X(a), H - 4); }
  c.textAlign = 'left'; for (let a = 0; a <= 60; a += 20) { c.beginPath(); c.moveTo(L, Y(a)); c.lineTo(W - R, Y(a)); c.stroke(); c.fillText(a + '°', 1, Y(a) + 4); }
  // moon track
  const n = tr.n; let prev = null;
  for (let k = 0; k < n; k++) {
    if (tr.alt[k] < -0.5 || tr.az[k] < A0 || tr.az[k] > A1) continue;
    const x = X(tr.az[k]), y = Y(Math.max(0, tr.alt[k])), ok = S.vis.clr[i * n + k] > 0, act = S.vis.active[k];
    c.fillStyle = ok ? (act ? Bd().seen : 'rgba(' + Bd().rgb + ',.4)') : '#f0647e'; c.globalAlpha = ok ? 1 : 0.6; c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill(); c.globalAlpha = 1;
    const p = Core.berlinParts(tr.t[k]); if (p.mi === 0 && p.h % 2 === 0) { c.fillStyle = '#e8ebf7'; c.textAlign = 'center'; c.fillText(two(p.h), x, y - 8); }
  }
  // skyline silhouettes: trees in leaf (green; outline only when bare tonight), then buildings
  const sil = (hor) => { c.beginPath(); c.moveTo(X(A0), Y(0)); for (let az = A0; az <= A1; az += 0.5) { const b = Math.floor(az / BIN) % NB; c.lineTo(X(az), Y(Math.min(maxA, hor[i * NB + b]))); } c.lineTo(X(A1), Y(0)); c.closePath(); };
  if (S.horLeaf) { sil(S.horLeaf); if (S.leafNow) { c.fillStyle = '#0f2a1a'; c.fill(); c.strokeStyle = '#3f8f5a'; c.lineWidth = 1.2; c.stroke(); } else { c.strokeStyle = 'rgba(63,143,90,.6)'; c.setLineDash([3, 3]); c.lineWidth = 1; c.stroke(); c.setLineDash([]); } }
  sil(S.horBare); c.fillStyle = '#04060f'; c.fill(); c.strokeStyle = '#6a79b0'; c.lineWidth = 1.2; c.stroke();
  // now marker
  const k = S.tIdx; if (tr.alt[k] > 0 && tr.az[k] >= A0 && tr.az[k] <= A1) { const x = X(tr.az[k]), y = Y(tr.alt[k]), ok = S.vis.clr[i * n + k] > 0; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 7, 0, 7); c.stroke(); c.fillStyle = ok ? Bd().seen : '#f0647e'; c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.fill(); }
}

// ---------- lists ----------
function renderTop() {
  const el = $('top'); $('topCard').classList.toggle('hide', !S.cand); if (!S.cand || !S.vis) return;
  const n = S.track.n, N = S.cand.n, v = S.vis; let score;
  if (S.mode === 'now') score = (i) => { if (S.track.alt[S.tIdx] <= Bd().disc) return -1; const cl = v.clr[i * n + S.tIdx]; return cl > 0 ? (isSun() ? v.mins[i] + 1 : cl + v.mins[i] / 1000) : -1; }; // sun: in the sun now, most sun over the day first
  else score = (i) => v.mins[i];
  const idx = Array.from({ length: N }, (_, i) => i).filter((i) => score(i) > 0 && !S.edge[i]).sort((a, b) => score(b) - score(a));
  const out = [];
  const names = new Set(); // one entry per named street or park, and unnamed ones at least 120 m apart
  for (const i of idx) { const nm = S.cand.name[i]; if (nm ? !names.has(nm) : out.every((j) => Math.hypot(S.cand.x[i] - S.cand.x[j], S.cand.y[i] - S.cand.y[j]) > 120)) { out.push(i); if (nm) names.add(nm); } if (out.length >= 3) break; }
  if (!out.length) { el.innerHTML = '<span class="muted">' + (isSun() ? (S.mode === 'now' ? TX('No spot here is in the sun at this time.', 'Um diese Zeit ist hier kein Platz in der Sonne.') : TX('No spot here gets direct sun this day.', 'An diesem Tag bekommt hier kein Platz direkte Sonne.')) : S.mode === 'now' ? TX('No spot here sees the moon at this time.', 'Um diese Zeit sieht hier kein Platz den Mond.') : TX('No spot here sees the moon this night.', 'In dieser Nacht sieht hier kein Platz den Mond.')) + '</span>'; return; }
  const types = GER ? ['Straße', 'Park', 'Brücke', 'Weg'] : ['Street', 'Park', 'Bridge', 'Path'];
  el.innerHTML = out.map((i, r) => '<div class="it' + (i === S.sel ? ' on' : '') + '" data-i="' + i + '"><span>' + (r + 1) + '. <b>' + esc(spotLabel(i, types)) + '</b></span><span>' + fmtMin(v.mins[i]) + '</span></div>').join('');
  el.querySelectorAll('.it').forEach((d) => d.onclick = () => { select(+d.dataset.i, true); $('mapCard').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
}
// the next three nights (or days), and the rest of the fortnight behind a button; the chosen one always shows
const NIGHTS_SHOWN = 3;
function renderNights() {
  const el = $('nights'), more = $('nightsMore'); $('nightsCard').classList.toggle('hide', !S.cand); if (!S.nights) { more.classList.add('hide'); return; }
  el.innerHTML = S.nights.map((r, q) => '<div class="it nt' + (r.ds === S.date ? ' on' : '') + (q >= NIGHTS_SHOWN ? ' extra' : '') + '" data-d="' + r.ds + '">' +
    '<span><b>' + fmtDate(r.ds) + '</b> ' + (isSun() ? '' : Astro.phaseName(r.ph).glyph) + eventsOn(r.ds).filter((e) => e.icon !== '🌕').slice(0, 2).map((e) => ' <span title="' + esc(e.title) + '">' + e.icon + '</span>').join('') + '</span>' +
    '<span class="nc">' + ((a) => (a == null ? '' : '☁ ' + Math.round(a) + '%'))(avgCloud(r.tr, matters(r.tr))) + '<span class="nr"' + (rainLikely(r.tr, matters(r.tr)) ? ' title="' + TX('rain likely', 'Regen wahrscheinlich') + '">🌧' : '>') + '</span></span>' +
    '<span class="nv">' + (r.best ? fmtMin(r.best) : '<span class="muted">' + TX('none', 'keine') + '</span>') + '</span></div>').join('');
  el.classList.toggle('all', S.nightsAll);
  const n = S.nights.length, unit = isSun() ? TX(' days', ' Tage') : TX(' nights', ' Nächte');
  more.classList.toggle('hide', n <= NIGHTS_SHOWN); more.setAttribute('aria-expanded', String(S.nightsAll));
  more.textContent = S.nightsAll ? TX('Show fewer', 'Weniger zeigen') + ' ▴' : TX('Show all ', 'Alle ') + n + unit + TX('', ' zeigen') + ' ▾';
  el.querySelectorAll('.it').forEach((d) => d.onclick = () => { S.tIdx = -1; setDate(d.dataset.d); $('mapCard').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
}
$('nightsMore').onclick = () => { S.nightsAll = !S.nightsAll; renderNights(); };
const _renderSpot = renderSpot; renderSpot = function () { _renderSpot(); if (S.nights) renderNights(); };

