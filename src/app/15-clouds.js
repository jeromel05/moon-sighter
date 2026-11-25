// ---------- clouds ----------
// Hourly cloud cover and rain for the next 16 days from Open-Meteo (CC BY 4.0), for a fixed 3 × 3 grid over Berlin: every copy
// of the app sends the same request, so it says nothing about where you are. The nearest grid point is picked here.
const CLOUD = { api: (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('cloudapi')) || 'https://api.open-meteo.com/v1/forecast', grid: [] }; // the override is for local tests only
for (const la of [52.40, 52.52, 52.64]) for (const lo of [13.15, 13.40, 13.65]) CLOUD.grid.push([la, lo]);
async function loadClouds(force) {
  if (!S.cloudOn) { cloudsChanged(); return; }
  if (!force && S.clouds && Date.now() - S.clouds.at < 2 * HR) return;
  try { const c = JSON.parse(localStorage.getItem('moonspots-clouds') || 'null'); if (!force && c && Date.now() - c.at < 2 * HR && c.pts && c.pts[0] && c.pts[0].sun && 'pr' in c.pts[0]) { /* a forecast cached by an older version lacks fog, sunshine or rain */ S.clouds = c; cloudsChanged(); return; } } catch (e) { /* refetch */ }
  const q = '?latitude=' + CLOUD.grid.map((p) => p[0]).join(',') + '&longitude=' + CLOUD.grid.map((p) => p[1]).join(',') + '&hourly=cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,visibility,sunshine_duration,precipitation,precipitation_probability&forecast_days=16&timeformat=unixtime&timezone=GMT';
  try {
    const j = await fetchJSON(CLOUD.api + q, { cache: 'no-store' }, 20000), arr = Array.isArray(j) ? j : [j];
    if (!arr[0] || !arr[0].hourly) throw new Error('unexpected reply');
    S.clouds = { at: Date.now(), pts: arr.map((o, k) => ({ lat: CLOUD.grid[k][0], lon: CLOUD.grid[k][1], t0: o.hourly.time[0] * 1000, c: o.hourly.cloud_cover, lo: o.hourly.cloud_cover_low, mi: o.hourly.cloud_cover_mid, hi: o.hourly.cloud_cover_high, vis: o.hourly.visibility || null, sun: o.hourly.sunshine_duration || null, pr: o.hourly.precipitation || null, pp: o.hourly.precipitation_probability || null })) };
    try { localStorage.setItem('moonspots-clouds', JSON.stringify(S.clouds)); } catch (e) { /* kept for this session */ }
    S.cloudErr = '';
  } catch (e) { S.cloudErr = e.message; }
  cloudsChanged();
}
// cloud cover (%) at time t over the search centre, interpolated between hours; null outside the forecast
function cloudAt(t) {
  const C = S.cloudOn && S.clouds; if (!C) return null;
  let p = C.pts[0], bd = 1e9; for (const q of C.pts) { const d = (q.lat - S.lat) ** 2 + ((q.lon - S.lon) * 0.61) ** 2; if (d < bd) { bd = d; p = q; } }
  const x = (t - p.t0) / HR, i = Math.floor(x); if (i < 0 || i + 1 >= p.c.length || p.c[i] == null || p.c[i + 1] == null) return null;
  const f = x - i, v = (a) => (a && a[i] != null && a[i + 1] != null ? a[i] + (a[i + 1] - a[i]) * f : null);
  // sunshine_duration at time stamp m is the seconds of sun in the hour before it, so a moment in (m-1, m] reads index m
  // the same goes for rain: millimetres in the hour, and the chance (%) of more than 0.1 mm in it
  const hour = (a) => (a && a[i + 1] != null ? a[i + 1] : null), sun = p.sun && p.sun[i + 1] != null ? p.sun[i + 1] / 3600 : null;
  return { c: v(p.c), lo: v(p.lo), mi: v(p.mi), hi: v(p.hi), vis: v(p.vis), sun, pr: hour(p.pr), pp: hour(p.pp) };
}
// rain likely (a 50% chance or more, or half a millimetre in the hour), and the short note for the time line ("🌧 60% rain")
const rainy = (c) => (c.pp != null && c.pp >= 50) || (c.pr != null && c.pr >= 0.5);
const rainNote = (c) => (c && ((c.pp != null && c.pp >= 30) || (c.pr != null && c.pr >= 0.1)) ? ' · 🌧 ' + (c.pp != null ? Math.round(c.pp) + '% ' : '') + TX('rain', 'Regen') + (c.pr >= 0.1 ? ' (' + nf(c.pr, 1) + ' mm)' : '') : '');
// "rain likely 19:00–22:00" for the steps that matter; gaps of under an hour are bridged
function rainStory(tr, use) {
  const runs = [];
  for (let k = 0; k < tr.n; k++) { if (!use(k)) continue; const c = cloudAt(tr.t[k]); if (!c || !rainy(c)) continue; const r = runs[runs.length - 1]; if (r && k - r.b <= 12) r.b = k; else runs.push({ a: k, b: k }); }
  if (!runs.length) return '';
  if (runs.length > 2) return TX('showers likely at times', 'zeitweise Schauer wahrscheinlich');
  return TX('rain likely ', 'Regen wahrscheinlich ') + runs.map((r) => Core.fmtHM(tr.t[r.a]) + '–' + Core.fmtHM(tr.t[r.b] + tr.stepMin * 60000)).join(TX(' and ', ' und '));
}
const rainLikely = (tr, use) => { for (let k = 0; k < tr.n; k++) if (use(k)) { const c = cloudAt(tr.t[k]); if (c && rainy(c)) return true; } return false; };
const maxRain = (tr, use) => { let m = null; for (let k = 0; k < tr.n; k++) if (use(k)) { const c = cloudAt(tr.t[k]); if (c && c.pp != null) m = Math.max(m || 0, c.pp); } return m; };
const foggy = (c) => c.vis != null && c.vis < 1000, hazy = (c) => c.vis != null && c.vis < 5000;
const cloudCat = (c) => (foggy(c) ? 3 : c.c < 25 ? 0 : c.c < 70 || Math.max(c.lo, c.mi) < 25 ? 1 : 2); // clear, partly or thin high cloud, cloudy, fog
const cloudWord = (c) => (foggy(c) ? TX('fog', 'Nebel') : cloudWord0(c) + (hazy(c) ? TX(', hazy', ', dunstig') : ''));
const cloudWord0 = (c) => (c.c < 25 ? TX('clear', 'klar') : Math.max(c.lo, c.mi) < 25 && c.hi >= 50 ? TX('thin high cloud', 'dünne hohe Wolken') : c.c < 70 ? TX('partly cloudy', 'teils bewölkt') : c.c < 90 ? TX('mostly cloudy', 'überwiegend bewölkt') : TX('overcast', 'bedeckt'));
// "cloudy until 01:00, then clear" for the steps of a track that matter (dark hours for the moon, daylight for the sun)
function cloudStory(tr, use) {
  let runs = [];
  for (let k = 0; k < tr.n; k++) { if (!use(k)) continue; const c = cloudAt(tr.t[k]); if (!c) continue; const cat = cloudCat(c), r = runs[runs.length - 1];
    if (r && r.cat === cat && r.b === k - 1) r.b = k; else runs.push({ cat, a: k, b: k }); }
  if (!runs.length) return '';
  for (let guard = 0; runs.length > 1 && guard < 50; guard++) { // fold runs shorter than 1.5 h into a neighbour
    let i = -1; runs.forEach((r, j) => { if (r.b - r.a < 17 && (i < 0 || r.b - r.a < runs[i].b - runs[i].a)) i = j; }); if (i < 0) break;
    const nb = i === 0 ? 1 : i === runs.length - 1 ? i - 1 : (runs[i - 1].b - runs[i - 1].a >= runs[i + 1].b - runs[i + 1].a ? i - 1 : i + 1);
    runs[nb].a = Math.min(runs[nb].a, runs[i].a); runs[nb].b = Math.max(runs[nb].b, runs[i].b); runs.splice(i, 1);
    runs = runs.reduce((o, r) => { const l = o[o.length - 1]; if (l && l.cat === r.cat) l.b = Math.max(l.b, r.b); else o.push(r); return o; }, []);
  }
  const W = GER ? ['klar', 'teils bewölkt', 'bewölkt', 'neblig'] : ['clear', 'partly cloudy', 'cloudy', 'foggy'], hm = (k) => Core.fmtHM(tr.t[k]), whole = isSun() ? TX('all day', 'den ganzen Tag') : TX('all night', 'die ganze Nacht');
  if (runs.length === 1) return GER ? whole + ' ' + W[runs[0].cat] : W[runs[0].cat] + ' ' + whole;
  if (runs.length === 2) return W[runs[0].cat] + TX(' until ', ' bis ') + hm(runs[1].a) + TX(', then ', ', danach ') + W[runs[1].cat];
  if (runs.length === 3) return W[runs[0].cat] + TX(' until ', ' bis ') + hm(runs[1].a) + ', ' + W[runs[1].cat] + TX(' until ', ' bis ') + hm(runs[2].a) + TX(', then ', ', danach ') + W[runs[2].cat];
  const clear = runs.filter((r) => r.cat === 0).sort((a, b) => (b.b - b.a) - (a.b - a.a))[0];
  return TX('changeable', 'wechselhaft') + (clear ? TX(', clearest ', ', am klarsten ') + hm(clear.a) + '–' + hm(clear.b) : '');
}
// forecast minutes of real sunshine over the steps that count
function sunshine(tr, use) { let s = 0, n = 0; for (let k = 0; k < tr.n; k++) if (use(k)) { const c = cloudAt(tr.t[k]); if (!c || c.sun == null) return null; s += c.sun * tr.stepMin; n++; } return n ? s : null; } // null when the forecast does not cover every step
function avgCloud(tr, use) { let s = 0, n = 0; for (let k = 0; k < tr.n; k++) if (use(k)) { const c = cloudAt(tr.t[k]); if (c) { s += c.c; n++; } } return n ? s / n : null; }
const matters = (tr) => (k) => (isSun() ? tr.alt[k] > 0 : tr.salt[k] < -6 && tr.alt[k] > 0);
function renderCloudSum() {
  const el = $('cloudSum'), tr = S.track; if (!el) return;
  const st = tr && S.cloudOn ? cloudStory(tr, matters(tr)) : '';
  const sh = st && isSun() ? sunshine(tr, matters(tr)) : null;
  const rn = st ? rainStory(tr, matters(tr)) : '';
  el.textContent = st ? TX('☁ Forecast: ', '☁ Vorhersage: ') + st + (isSun() ? (sh != null ? TX(', about ', ', etwa ') + fmtMin(Math.round(sh / 5) * 5) + TX(' of sunshine', ' Sonnenschein') : '') : '') + (rn ? ' · 🌧 ' + rn : '') + (isSun() ? '' : TX(' (while the moon is up)', ' (solange der Mond am Himmel steht)')) : '';
  el.classList.toggle('hide', !st);
}
function cloudsChanged() {
  const i = $('cloudInfo');
  if (i) i.textContent = !S.cloudOn ? TX('Off: no request is made.', 'Aus: Es wird nichts abgefragt.') : S.clouds ? TX('Updated ', 'Aktualisiert ') + Core.fmtHM(S.clouds.at) + TX(' · covers the next 16 days', ' · für die nächsten 16 Tage') + (S.cloudErr ? TX(' · last update failed', ' · letzte Aktualisierung fehlgeschlagen') : '') : S.cloudErr ? TX('Could not load the forecast (', 'Vorhersage nicht verfügbar (') + S.cloudErr + ').' : TX('Loading …', 'Lädt …');
  renderCloudSum(); if (S.track) renderTime(); renderEvents(); renderNights(); renderSpot();
}
try { S.cloudOn = localStorage.getItem('moonspots-clouds-off') !== '1'; } catch (e) { S.cloudOn = true; }
$('cloudOn').checked = S.cloudOn;
$('cloudOn').onchange = () => { S.cloudOn = $('cloudOn').checked; try { localStorage.setItem('moonspots-clouds-off', S.cloudOn ? '0' : '1'); } catch (e) { /* session only */ } if (S.cloudOn) loadClouds(); else cloudsChanged(); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') loadClouds(); });


