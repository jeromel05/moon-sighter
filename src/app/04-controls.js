// ---------- controls ----------
function bodyTexts() {
  const sun = isSun();
  document.body.classList.toggle('sun', sun); tintSun();
  document.querySelectorAll('#bodySeg button').forEach((b) => b.classList.toggle('on', b.dataset.b === S.body));
  $('chipTotal').textContent = sun ? TX('Whole day', 'Ganzer Tag') : TX('Whole night', 'Ganze Nacht');
  if (!sun && S.mode === 'sunset') S.mode = 'now'; // the sunset view is for the sun only
  $('chipSunset').classList.toggle('hide', !sun); document.querySelectorAll('.chip[data-mode]').forEach((x) => x.classList.toggle('on', x.dataset.mode === S.mode));
  $('topH').textContent = !sun ? TX('Best spots', 'Beste Plätze') : S.mode === 'sunset' ? TX('Sunset spots', 'Plätze für den Sonnenuntergang') : TX('Sunniest spots', 'Sonnigste Plätze');
  $('nightsH').textContent = nightsTitle();
  $('v3H').textContent = sun ? TX('The sun’s path in 3D', 'Der Weg der Sonne in 3D') : TX('The moon’s path in 3D', 'Der Weg des Mondes in 3D');
  $('v3use').textContent = sun ? TX('Show this day', 'Diesen Tag zeigen') : TX('Show this night', 'Diese Nacht zeigen');
  $('chipOrbit').classList.toggle('hide', sun);
  if (typeof renderEvents === 'function' && $('events')) renderEvents();
}
function setBody(b) {
  if (b === S.body) return;
  const wasCur = S.date === curDay();
  S.body = b; try { localStorage.setItem('moonspots-body', b); } catch (e) { /* not remembered */ }
  if (isSun() && V3.view !== 'sky') setView3('sky'); // no orbit view for the sun
  bodyTexts(); V3.capKey = '';
  if (wasCur) S.date = curDay();
  $('date').value = S.date; dateLabel();
  S.tIdx = -1; if (S.hor) refreshNight(); else refreshMoon();
  updateGo(); legend3(); sync3D(); drawMap();
}
document.querySelectorAll('#bodySeg button').forEach((b) => b.onclick = () => setBody(b.dataset.b));
{ const o = document.createElement('option'); o.value = ''; o.textContent = TX('Choose a place …', 'Ort wählen …'); o.disabled = true; o.hidden = true; $('preset').appendChild(o); }
PRESETS.forEach((p, i) => { const o = document.createElement('option'); o.value = i; o.textContent = p[0]; $('preset').appendChild(o); });
$('preset').onchange = () => { if ($('preset').value === '') return; const p = PRESETS[+$('preset').value]; moveTo(p[1], p[2]); };
// hint: a town picked in the search ({ name, tz }); a pin far from the place makes it a new place (placeFollow, 16-place.js).
// The last place put by hand (a tap, a search, coordinates) is remembered on the phone for the next start; one from the
// phone's location (hint.gps) never is, and neither is the start-up's own.
const PIN_KEY = 'moonspots-place';
function setCenter(lat, lon, hint) {
  lat = Math.max(-89.99, Math.min(89.99, lat)); // (a tap above the top of the world map; at the pole itself there is no east or west)
  S.lat = lat; S.lon = lon; $('latlon').value = lat.toFixed(4) + ', ' + lon.toFixed(4); mapFollow(lat, lon); markPending();
  if (!(hint && (hint.gps || hint.boot))) try { localStorage.setItem(PIN_KEY, JSON.stringify({ lat: +lat.toFixed(4), lon: +lon.toFixed(4), name: (hint && hint.name) || '', tz: (hint && hint.tz) || '' })); } catch (e) { /* not remembered */ }
  if (placeFollow(lat, lon, hint && (hint.name || hint.tz) ? hint : null) && S.date) { S.tIdx = -1; refreshMoon(); } /* (at start-up the night comes after) */ if (typeof sync3D === 'function' && cv3) sync3D(); clearTimeout(setCenter.tt); setCenter.tt = setTimeout(terrainSoon, 150); }
// set the search point and glide the map there
function moveTo(lat, lon, hint) { setCenter(lat, lon, hint); $('mapHint').classList.add('gone'); const [x, y] = MP.toXY(lat, lon), v = S.view.scale;
  flyTo(x, y, dataHere() ? Math.max(v, fitScale() * 0.7) : v > 0.003 && v < 0.05 ? v : 0.012); } // with no map data, wide enough to show the towns around
$('latlon').onchange = () => { const m = $('latlon').value.match(/(-?\d+(?:[.,]\d+)?)\s*[, ;]\s*(-?\d+(?:[.,]\d+)?)/); if (!m) { setCenter(S.lat, S.lon); return; }
  const la = parseFloat(m[1].replace(',', '.')), lo = parseFloat(m[2].replace(',', '.'));
  if (Math.abs(la) > 90 || Math.abs(lo) > 180) { $('latlon').value = S.lat.toFixed(4) + ', ' + S.lon.toFixed(4); setStatus(TX('No such place: the latitude goes from -90 to 90, the longitude from -180 to 180.', 'Diesen Ort gibt es nicht: Die Breite geht von -90 bis 90, die Länge von -180 bis 180.')); return; }
  $('preset').value = ''; moveTo(la, lo); };
$('radius').onchange = () => { S.radius = +$('radius').value; markPending(); drawMap(); };
$('spacing').onchange = () => { S.spacing = +$('spacing').value; markPending(); };
$('defh').onchange = () => { S.defH = +$('defh').value; markPending(); };
$('dark').onchange = () => { S.dark = $('dark').checked; if (S.hor) refreshNight(); else if (S.date) refreshMoon(); sync3D(); };
$('leaf').onchange = () => { S.leafMode = $('leaf').value; if (S.hor) refreshNight(); sync3D(); };
function leafOn(ds) { if (S.leafMode !== 'auto') return S.leafMode === 'leaf'; const [y, m, d] = ds.split('-').map(Number); return Core.inLeaf(y, m, d, PLACE.lat); }
function horFor(ds) { return S.horLeaf && leafOn(ds) ? S.horLeaf : S.horBare; }
$('date').onchange = () => { if ($('date').value) setDate($('date').value); };
$('date').addEventListener('click', () => { try { $('date').showPicker(); } catch (e) { /* the native picker opens anyway */ } });
$('prev').onclick = () => setDate(addDays(S.date, -1));
$('next').onclick = () => setDate(addDays(S.date, 1));
document.querySelectorAll('.chip[data-mode]').forEach((b) => b.onclick = () => {
  S.mode = b.dataset.mode; document.querySelectorAll('.chip[data-mode]').forEach((x) => x.classList.toggle('on', x === b));
  $('topH').textContent = !isSun() ? TX('Best spots', 'Beste Plätze') : S.mode === 'sunset' ? TX('Sunset spots', 'Plätze für den Sonnenuntergang') : TX('Sunniest spots', 'Sonnigste Plätze');
  if (S.mode === 'sunset' && S.track && S.vis) { const k = sunsetMins().busy; if (k >= 0) { S.tIdx = k; renderTime(); } } // the timeline to the low-sun moment most spots share
  drawMap(); renderTop(); });
// the phone's location: moves the pin and the map there. Resolves true when the location could be read.
// atStart: at start-up, quietly (only a refused permission is reported), and not if the pin was moved meanwhile.
function findMe(atStart) {
  return new Promise((done) => {
    // code 1: access refused; anything else (no fix in time, location off): could not get it
    const fail = (e) => { const refused = !!e && e.code === 1; if (!atStart || refused) setStatus(NATIVE
    ? TX('Could not get your location', 'Standort nicht verfügbar') + (refused ? TX(': allow it under Settings → Apps → Moon spots → Permissions.', ': erlaube ihn unter Einstellungen → Apps → Moon spots → Berechtigungen.') : TX('. Is location switched on?', '. Ist der Standort eingeschaltet?'))
    : refused ? TX('Location access was refused. Allow it in the browser’s settings for this site, or tap the map instead.', 'Der Zugriff auf den Standort wurde abgelehnt. Erlaube ihn in den Browser-Einstellungen für diese Seite, oder tippe stattdessen auf die Karte.')
    : TX('Could not get your location. Is location switched on? You can also tap the map.', 'Standort nicht verfügbar. Ist der Standort eingeschaltet? Du kannst auch auf die Karte tippen.')); else unfind(); done(false); };
    const pin0 = S.lat + ',' + S.lon, finding = TX('Finding your location …', 'Standort wird gesucht …');
    const unfind = () => { if ($('status').textContent === finding) setStatus(''); }; // a search may have started meanwhile: keep its progress
    try {
      setStatus(finding);
      navigator.geolocation.getCurrentPosition((p) => {
        const la = p.coords.latitude, lo = p.coords.longitude; unfind();
        if (atStart && S.lat + ',' + S.lon !== pin0) return done(true); // the pin was moved meanwhile: leave it
        $('preset').value = ''; moveTo(la, lo, { gps: true }); done(true); // (never remembered)
      }, fail, { timeout: NATIVE ? 20000 : 8000, maximumAge: 120000 });
    } catch (e) { fail(e); }
  });
}
$('loc').onclick = () => findMe(false);
// Settings: start at the phone's location. Only this choice is stored, never the location.
const saveStartHere = (on) => { try { localStorage.setItem('moonspots-start-here', on ? '1' : '0'); } catch (e) { /* this session only */ } };
try { $('startHere').checked = localStorage.getItem('moonspots-start-here') === '1'; } catch (e) { /* off */ }
$('startHere').onchange = async () => {
  const on = $('startHere').checked; saveStartHere(on);
  if (on && !(await findMe(false))) { $('startHere').checked = false; saveStartHere(false); } // no access: turn it off again
};

