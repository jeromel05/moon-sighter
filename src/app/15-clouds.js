// ---------- clouds ----------
// Hourly cloud cover and rain for the next 16 days from Open-Meteo (CC BY 4.0), for a 3 × 3 grid of points around the
// place; the nearest point is picked here. Around Berlin (within 60 km of its centre) the grid is fixed: every copy of the
// app sends the same request, so it says nothing about where you are. Elsewhere the grid covers a coarse cell, half a
// degree of latitude (about 55 km) and about as wide, so the request says only which cell the place is in, and everyone
// in that cell sends the same one.
const CLOUD = { api: (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('cloudapi')) || 'https://api.open-meteo.com/v1/forecast', grid: [], cell: '' }; // the override is for local tests only
function cloudGrid(lat, lon) {
  if (Math.hypot(lat - 52.52, (lon - 13.40) * 0.61) * 111.2 < 60) { const g = []; for (const la of [52.40, 52.52, 52.64]) for (const lo of [13.15, 13.40, 13.65]) g.push([la, lo]); return { cell: 'berlin', grid: g }; }
  // the cell: half a degree of latitude; in longitude half a degree times about 1 / cos(latitude), so it stays near square
  const la = Math.max(-89.5, Math.min(89.5, Math.round(lat * 2) / 2)), w = 0.5 * Math.max(1, Math.round(1 / Math.cos(la * Math.PI / 180)));
  const lo = wrap180(Math.round(lon / w) * w), r4 = (v) => Math.round(v * 1e4) / 1e4, g = [];
  for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) g.push([r4(la + dy * 0.5 / 3), r4(wrap180(lo + dx * w / 3))]);
  return { cell: la + ',' + lo, grid: g };
}
{ const c = cloudGrid(PLACE.lat, PLACE.lon); CLOUD.grid = c.grid; CLOUD.cell = c.cell; }
async function loadClouds(force) {
  if (!S.cloudOn) { $('farAsk').classList.add('hide'); cloudsChanged(); return; } // (no question while it is off)
  // outside Berlin the request names a square of about 55 km around the place: only with the user's yes, asked once
  $('farAsk').classList.toggle('hide', CLOUD.cell === 'berlin' || FAR.ok !== null);
  if (CLOUD.cell !== 'berlin' && FAR.ok !== true) { S.clouds = null; cloudsChanged(); return; }
  if (!force && S.clouds && Date.now() - S.clouds.at < 2 * HR) return;
  try { const c = JSON.parse(localStorage.getItem('moonspots-clouds') || 'null'); if (!force && c && (c.cell || 'berlin') === CLOUD.cell && Date.now() - c.at < 2 * HR && c.pts && c.pts[0] && c.pts[0].sun && 'pr' in c.pts[0]) { /* a forecast cached by an older version lacks fog, sunshine or rain */ S.clouds = c; cloudsChanged(); return; } } catch (e) { /* refetch */ }
  const cell = CLOUD.cell, grid = CLOUD.grid; // the cell asked for (the place may move on before the answer comes)
  const q = '?latitude=' + grid.map((p) => p[0]).join(',') + '&longitude=' + grid.map((p) => p[1]).join(',') + '&hourly=cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,visibility,sunshine_duration,precipitation,precipitation_probability&forecast_days=16&timeformat=unixtime&timezone=GMT';
  try {
    const j = await fetchJSON(CLOUD.api + q, { cache: 'no-store' }, 20000), arr = Array.isArray(j) ? j : [j];
    if (!arr[0] || !arr[0].hourly) throw new Error('unexpected reply');
    if (cell !== CLOUD.cell) return; // for a place left meanwhile (its own request is under way)
    S.clouds = { at: Date.now(), cell, pts: arr.map((o, k) => ({ lat: grid[k][0], lon: grid[k][1], t0: o.hourly.time[0] * 1000, c: o.hourly.cloud_cover, lo: o.hourly.cloud_cover_low, mi: o.hourly.cloud_cover_mid, hi: o.hourly.cloud_cover_high, vis: o.hourly.visibility || null, sun: o.hourly.sunshine_duration || null, pr: o.hourly.precipitation || null, pp: o.hourly.precipitation_probability || null })) };
    try { localStorage.setItem('moonspots-clouds', JSON.stringify(S.clouds)); } catch (e) { /* kept for this session */ }
    S.cloudErr = '';
  } catch (e) { S.cloudErr = e.message; }
  cloudsChanged();
}
// cloud cover (%) at time t over the search centre, interpolated between hours; null outside the forecast
function cloudAt(t) {
  const C = S.cloudOn && S.clouds; if (!C) return null;
  let p = C.pts[0], bd = 1e9; for (const q of C.pts) { const d = (q.lat - S.lat) ** 2 + (wrap180(q.lon - S.lon) * Math.cos(S.lat * RADc)) ** 2; if (d < bd) { bd = d; p = q; } }
  const x = (t - p.t0) / HR, i = Math.floor(x); if (i < 0 || i + 1 >= p.c.length || p.c[i] == null || p.c[i + 1] == null) return null;
  const f = x - i, v = (a) => (a && a[i] != null && a[i + 1] != null ? a[i] + (a[i + 1] - a[i]) * f : null);
  // sunshine_duration at time stamp m is the seconds of sun in the hour before it, so a moment in (m-1, m] reads index m
  // the same goes for rain: millimetres in the hour, and the chance (%) of more than 0.1 mm in it
  const hour = (a) => (a && a[i + 1] != null ? a[i + 1] : null), sun = p.sun && p.sun[i + 1] != null ? p.sun[i + 1] / 3600 : null;
  return { c: v(p.c), lo: v(p.lo), mi: v(p.mi), hi: v(p.hi), vis: v(p.vis), sun, pr: hour(p.pr), pp: hour(p.pp) };
}
// rain likely (a 50% chance or more, or half a millimetre in the hour), and the short note for the time line (the rain icon, "60% rain")
const rainy = (c) => (c.pp != null && c.pp >= 50) || (c.pr != null && c.pr >= 0.5);
const rainNote = (c) => (c && ((c.pp != null && c.pp >= 30) || (c.pr != null && c.pr >= 0.1)) ? ico('rain') + (c.pp != null ? Math.round(c.pp) + '% ' : '') + TX('rain', 'Regen') + (c.pr >= 0.1 ? ' (' + nf(c.pr, 1) + ' mm)' : '') : '');
const rainLikely = (tr, use) => { for (let k = 0; k < tr.n; k++) if (use(k)) { const c = cloudAt(tr.t[k]); if (c && rainy(c)) return true; } return false; };
const maxRain = (tr, use) => { let m = null; for (let k = 0; k < tr.n; k++) if (use(k)) { const c = cloudAt(tr.t[k]); if (c && c.pp != null) m = Math.max(m || 0, c.pp); } return m; };
const foggy = (c) => c.vis != null && c.vis < 1000, hazy = (c) => c.vis != null && c.vis < 5000;
const cloudWord = (c) => (foggy(c) ? TX('fog', 'Nebel') : cloudWord0(c) + (hazy(c) ? TX(', hazy', ', dunstig') : ''));
// "overcast" only when overcast() says so (thick low or mid cloud), as the legend, the dimmed light and the spot card do:
// 90% cover that is partly thin high cloud lets the moon through, so it is "mostly cloudy"
const cloudWord0 = (c) => (c.c < 25 ? TX('clear', 'klar') : Math.max(c.lo, c.mi) < 25 && c.hi >= 50 ? TX('thin high cloud', 'dünne hohe Wolken') : overcast(c) ? TX('overcast', 'bedeckt') : c.c < 70 ? TX('partly cloudy', 'teils bewölkt') : TX('mostly cloudy', 'überwiegend bewölkt'));
// forecast minutes of real sunshine over the steps that count
function sunshine(tr, use) { let s = 0, n = 0; for (let k = 0; k < tr.n; k++) if (use(k)) { const c = cloudAt(tr.t[k]); if (!c || c.sun == null) return null; s += c.sun * tr.stepMin; n++; } return n ? s : null; } // null when the forecast does not cover every step
// Overcast: so much low or mid cloud that the moon (or sun) is most likely hidden, however open the spot. Thin high
// cloud lets it through, so only the thick layers count. The spots still show their line of sight; the texts say so.
const OVERCAST = 85;
const thickCloud = (c) => Math.max(c.lo != null ? c.lo : c.c, c.mi != null ? c.mi : 0);
const overcast = (c) => !!c && thickCloud(c) >= OVERCAST;
function avgThick(tr, use) { let s = 0, n = 0; for (let k = 0; k < tr.n; k++) if (use(k)) { const c = cloudAt(tr.t[k]); if (c) { s += thickCloud(c); n++; } } return n ? s / n : null; }
const theBody = () => (isSun() ? TX('the sun', 'die Sonne') : TX('the moon', 'der Mond')); // as the subject of a sentence
function avgCloud(tr, use) { let s = 0, n = 0; for (let k = 0; k < tr.n; k++) if (use(k)) { const c = cloudAt(tr.t[k]); if (c) { s += c.c; n++; } } return n ? s / n : null; }
const matters = (tr) => (k) => (isSun() ? tr.alt[k] > 0 : tr.salt[k] < -6 && tr.alt[k] > 0);
function cloudsChanged() {
  const i = $('cloudInfo');
  if (i) i.textContent = !S.cloudOn ? TX('Off: no request is made.', 'Aus: Es wird nichts abgefragt.') : CLOUD.cell !== 'berlin' && FAR.ok !== true ? TX('Here only if you allow it outside Berlin (below).', 'Hier nur, wenn du es außerhalb Berlins erlaubst (unten).') : S.clouds ? TX('Updated ', 'Aktualisiert ') + Core.fmtHM(S.clouds.at) + TX(' · covers the next 16 days', ' · für die nächsten 16 Tage') + (S.cloudErr ? TX(' · last update failed', ' · letzte Aktualisierung fehlgeschlagen') : '') : S.cloudErr ? TX('Could not load the forecast (', 'Vorhersage nicht verfügbar (') + S.cloudErr + ').' : TX('Loading …', 'Lädt …');
  if (S.track) renderTime(); renderEvents(); renderNights(); renderSpot(); renderAnswer();
}
try { S.cloudOn = localStorage.getItem('moonspots-clouds-off') !== '1'; } catch (e) { S.cloudOn = true; }
$('cloudOn').checked = S.cloudOn;
// the forecast outside Berlin: null until asked, then the answer (Settings → Also outside Berlin changes it)
const FAR = { ok: (() => { try { const v = localStorage.getItem('moonspots-clouds-far'); return v === '1' ? true : v === '0' ? false : null; } catch (e) { return null; } })() };
function setFar(ok) { FAR.ok = ok; $('cloudFar').checked = ok; try { localStorage.setItem('moonspots-clouds-far', ok ? '1' : '0'); } catch (e) { /* this session only */ } $('farAsk').classList.add('hide'); loadClouds(); }
$('cloudFar').checked = FAR.ok === true;
$('cloudFar').onchange = () => setFar($('cloudFar').checked);
$('farYes').onclick = () => setFar(true); $('farNo').onclick = () => setFar(false);
$('cloudOn').onchange = () => { S.cloudOn = $('cloudOn').checked; try { localStorage.setItem('moonspots-clouds-off', S.cloudOn ? '0' : '1'); } catch (e) { /* session only */ } if (S.cloudOn) loadClouds(); else cloudsChanged(); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') loadClouds(); });


