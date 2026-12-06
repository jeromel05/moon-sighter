// "Start at my location" (Settings): asks for the location, moves the pin there, and does so again at every start.
// Far from Berlin the pin goes there too (the place follows); without access the option turns itself off. Only "on" is stored, never the location.
// The phone's location is played by a stand-in that reads localStorage 'test-geo' ({ lat, lon }, or nothing = refused).
const L = require('./lib');
const GEO = "(() => { navigator.geolocation.getCurrentPosition = (ok, fail) => setTimeout(() => { let v = null; try { v = JSON.parse(localStorage.getItem('test-geo') || 'null'); } catch (e) { /* none */ } if (v === 'timeout') fail({ code: 3, message: 'Timeout expired' }); else if (v) ok({ coords: { latitude: v.lat, longitude: v.lon, accuracy: 10 } }); else fail({ code: 1, message: 'User denied Geolocation' }); }, 50); })();";
const reload = [{ eval: 'location.reload(); 1' }, { sleep: 800 }, ...L.ready];
const state = "[document.getElementById('startHere').checked, document.getElementById('latlon').value, localStorage.getItem('moonspots-start-here'), document.getElementById('status').textContent]";
module.exports = [
  { cdp: 'Page.addScriptToEvaluateOnNewDocument', params: { source: GEO } },
  ...L.ready, { eval: "localStorage.setItem('test-geo', JSON.stringify({ lat: 52.4930, lon: 13.4250 })); 1" }, ...reload,
  { eval: "document.getElementById('startHere').checked", label: 'off at first', expect: (v) => v === false },
  { eval: "document.getElementById('startHere').click(); await new Promise((r) => setTimeout(r, 500)); " + state, label: 'turn it on', expect: (v) => (v[0] && v[1] === '52.4930, 13.4250' && v[2] === '1') || v },
  { eval: "JSON.stringify(Object.entries(localStorage).filter(([k]) => k !== 'test-geo'))", label: 'the location is not stored', expect: (v) => !/4930|4250/.test(v) || v },
  ...reload,
  { wait: "document.getElementById('latlon').value === '52.4930, 13.4250'", label: 'starts at my location', ms: 10000 },
  // outside the region: the map stays where it was
  // far from Berlin: the pin and the place go there (Munich, in the same time zone)
  { wait: '__ev.world.towns', label: 'towns loaded', ms: 20000 },
  { eval: "localStorage.setItem('test-geo', JSON.stringify({ lat: 48.1372, lon: 11.5755 })); document.getElementById('loc').click(); await new Promise((r) => setTimeout(r, 500)); " + state + ".concat([__ev.place.name, __ev.place.tz])", label: 'in Munich: the pin and the place go there', expect: (v) => (v[1] === '48.1372, 11.5755' && v[3] === '' && v[4] === 'Munich' && v[5] === 'Europe/Berlin') || v },
  // no access: the option turns itself off again
  { eval: "localStorage.removeItem('test-geo'); const c = document.getElementById('startHere'); c.click(); c.click(); await new Promise((r) => setTimeout(r, 500)); " + state, label: 'access refused', expect: (v) => (!v[0] && v[2] === '0' && /^Location access was refused\. Allow it in the browser’s settings/.test(v[3])) || v },
  // no fix in time: not called refused
  { eval: "localStorage.setItem('test-geo', JSON.stringify('timeout')); document.getElementById('loc').click(); await new Promise((r) => setTimeout(r, 500)); document.getElementById('status').textContent", label: 'no fix in time', expect: (v) => v === 'Could not get your location. Is location switched on? You can also tap the map.' || v },
  { eval: "localStorage.removeItem('test-geo'); 1" },
  ...reload,
  { eval: "document.getElementById('latlon').value", label: 'off: starts at the default place', expect: (v) => v === '52.4990, 13.4177' || v },
  L.noErrors
];
