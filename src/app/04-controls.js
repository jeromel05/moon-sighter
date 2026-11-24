// ---------- controls ----------
function bodyTexts() {
  const sun = isSun();
  document.body.classList.toggle('sun', sun);
  document.querySelectorAll('#bodySeg button').forEach((b) => b.classList.toggle('on', b.dataset.b === S.body));
  $('chipTotal').textContent = sun ? TX('Whole day', 'Ganzer Tag') : TX('Whole night', 'Ganze Nacht');
  $('topH').textContent = sun ? TX('Sunniest spots', 'Sonnigste Plätze') : TX('Best spots', 'Beste Plätze');
  $('nightsH').textContent = sun ? TX('Coming days · sunniest spot', 'Nächste Tage · sonnigster Platz') : TX('Coming nights · best spot', 'Nächste Nächte · bester Platz');
  $('v3H').textContent = sun ? TX('The sun’s path in 3D', 'Der Weg der Sonne in 3D') : TX('The moon’s path in 3D', 'Der Weg des Mondes in 3D');
  $('v3use').textContent = sun ? TX('Show this day', 'Diesen Tag zeigen') : TX('Show this night', 'Diese Nacht zeigen');
  ['starsH', 'stars', 'chipOrbit'].forEach((k) => $(k).classList.toggle('hide', sun));
  if (typeof renderEvents === 'function' && $('events')) renderEvents();
}
function setBody(b) {
  if (b === S.body) return;
  const wasCur = S.date === curDay();
  S.body = b; try { localStorage.setItem('moonspots-body', b); } catch (e) { /* not remembered */ }
  if (isSun() && V3.view === 'orbit') { V3.view = 'sky'; document.querySelectorAll('.chip[data-v]').forEach((x) => x.classList.toggle('on', x.dataset.v === 'sky')); }
  bodyTexts(); V3.capKey = '';
  if (wasCur) S.date = curDay();
  $('date').value = S.date; dateLabel();
  S.tIdx = -1; if (S.hor) refreshNight(); else refreshMoon();
  updateGo(); legend3(); sync3D(); drawMap();
}
document.querySelectorAll('#bodySeg button').forEach((b) => b.onclick = () => setBody(b.dataset.b));
PRESETS.forEach((p, i) => { const o = document.createElement('option'); o.value = i; o.textContent = p[0]; $('preset').appendChild(o); });
$('preset').onchange = () => { const p = PRESETS[+$('preset').value]; moveTo(p[1], p[2]); };
function setCenter(lat, lon) { S.lat = lat; S.lon = lon; $('latlon').value = lat.toFixed(4) + ', ' + lon.toFixed(4); markPending(); if (typeof sync3D === 'function' && cv3) sync3D(); }
// set the search point and glide the map there
function moveTo(lat, lon) { setCenter(lat, lon); $('mapHint').classList.add('gone'); const [x, y] = MP.toXY(lat, lon); flyTo(x, y, Math.max(S.view.scale, fitScale() * 0.7)); }
$('latlon').onchange = () => { const m = $('latlon').value.match(/(-?\d+(?:[.,]\d+)?)\s*[, ;]\s*(-?\d+(?:[.,]\d+)?)/); if (m) { $('preset').selectedIndex = -1; moveTo(parseFloat(m[1].replace(',', '.')), parseFloat(m[2].replace(',', '.'))); } else setCenter(S.lat, S.lon); };
$('radius').onchange = () => { S.radius = +$('radius').value; markPending(); drawMap(); };
$('spacing').onchange = () => { S.spacing = +$('spacing').value; markPending(); };
$('defh').onchange = () => { S.defH = +$('defh').value; markPending(); };
$('dark').onchange = () => { S.dark = $('dark').checked; if (S.hor) refreshNight(); sync3D(); };
$('leaf').onchange = () => { S.leafMode = $('leaf').value; if (S.hor) refreshNight(); sync3D(); };
function leafOn(ds) { if (S.leafMode !== 'auto') return S.leafMode === 'leaf'; const [y, m, d] = ds.split('-').map(Number); return Core.inLeaf(y, m, d); }
function horFor(ds) { return S.horLeaf && leafOn(ds) ? S.horLeaf : S.horBare; }
$('date').onchange = () => { if ($('date').value) setDate($('date').value); };
$('date').addEventListener('click', () => { try { $('date').showPicker(); } catch (e) { /* the native picker opens anyway */ } });
$('prev').onclick = () => setDate(addDays(S.date, -1));
$('next').onclick = () => setDate(addDays(S.date, 1));
document.querySelectorAll('.chip[data-mode]').forEach((b) => b.onclick = () => { S.mode = b.dataset.mode; document.querySelectorAll('.chip[data-mode]').forEach((x) => x.classList.toggle('on', x === b)); drawMap(); renderTop(); });
$('loc').onclick = () => {
  const fail = (e) => setStatus(NATIVE
    ? TX('Could not get your location', 'Standort nicht verfügbar') + (e && e.code === 1 ? TX(': allow it under Settings → Apps → Moon spots → Permissions.', ': erlaube ihn unter Einstellungen → Apps → Moon spots → Berechtigungen.') : TX('. Is location switched on?', '. Ist der Standort eingeschaltet?'))
    : TX('Location is blocked in this viewer. Tap the map instead.', 'Der Standort ist hier gesperrt. Tippe stattdessen auf die Karte.'));
  try { setStatus(TX('Finding your location …', 'Standort wird gesucht …')); navigator.geolocation.getCurrentPosition((p) => { $('preset').selectedIndex = -1; setStatus(''); moveTo(p.coords.latitude, p.coords.longitude); }, fail, { timeout: NATIVE ? 20000 : 8000, maximumAge: 120000 }); }
  catch (e) { fail(e); }
};

