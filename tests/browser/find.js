// Finding a street or place by name, from the field over the map. As you type it runs on the device (no request is made),
// and online (Nominatim) only when asked; it copes with "str.", "ue" for "ü" and a house number, puts the nearest of several streets of one name first,
// and moves the pin there. Keys: arrows to pick, Enter to go, Escape to close.
const L = require('./lib');
const type = (q, label, expect) => ({ label, expect, eval: `const i = document.getElementById('q'); i.focus(); i.value = ${JSON.stringify(q)}; i.dispatchEvent(new Event('input')); [...document.querySelectorAll('#qres button')].map((b) => b.querySelector('b').textContent + ' / ' + ((b.querySelector('small') || {}).textContent || '')).concat([...document.querySelectorAll('#qres .none')].map((d) => 'none: ' + d.textContent))` });
module.exports = [
  ...L.ready, { wait: "document.querySelector('#map') && window.__S.view.scale", ms: 5000 }, { sleep: 1200 }, // the base map with its names
  { requests: true, label: 'requests so far', expect: (u) => !!(global.__before = u.length) || true },
  type('wiener str', 'an abbreviation', (v) => (v[0] && /^Wiener Straße \/ (Wrangelkiez|Reichenberger kiez)$/.test(v[0]) && v.filter((x) => /kiez$/.test(x)).length === 1) || v),
  type('oranienstr. 25', 'a house number is ignored', (v) => v[0] === 'Oranienstraße / Luisenstadt' || v),
  type('Muellerstrasse', 'ue and ss; the nearest Müllerstraße first', (v) => (v.length >= 5 && v[0] === 'Müllerstraße / Wedding') || v),
  type('kreuzberg', 'the area before the street and the district', (v) => (v[0] === 'Kreuzberg / Area · Friedrichshain-Kreuzberg' && v.includes('Friedrichshain-Kreuzberg / District or town')) || v),
  type('xyzzy', 'nothing found offline: the online search offered', (v) => (v.length === 2 && /^Search online for “xyzzy”/.test(v[0]) && /^none: No street or place/.test(v[1])) || v),
  { requests: true, label: 'typing made no request', expect: (u) => u.length === global.__before || 'new: ' + u.slice(global.__before).join(' ') },
  // the keyboard: down twice, Enter: the second match is chosen and the pin goes there
  type('Lausitzer', 'two matches', (v) => (v[0] === 'Lausitzer Platz / Reichenberger kiez' && v[1] === 'Lausitzer Straße / Reichenberger kiez') || v),
  { eval: "const i = document.getElementById('q'), k = (key) => i.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); const pin = document.getElementById('latlon').value; k('ArrowDown'); k('ArrowDown'); const act = i.getAttribute('aria-activedescendant'); k('Enter'); await new Promise((r) => setTimeout(r, 700)); [act, i.value, document.getElementById('qres').classList.contains('hide'), pin !== document.getElementById('latlon').value, __S.pending, document.getElementById('go').classList.contains('gone')]",
    label: 'arrows and Enter', expect: (v) => (v[0] === 'qr1' && v[1] === 'Lausitzer Straße' && v[2] && v[3] && v[4] && !v[5]) || v },
  // a tap on a result
  type('Alexanderpl', 'Alexanderplatz', (v) => v[0] === 'Alexanderplatz / Mitte' || v[0].startsWith('Alexanderplatz') || v),
  { eval: "document.querySelector('#qres button').click(); await new Promise((r) => setTimeout(r, 700)); const [la, lo] = document.getElementById('latlon').value.split(', ').map(Number); [la, lo]", label: 'tapped: the pin on Alexanderplatz', expect: (v) => (Math.abs(v[0] - 52.5219) < 0.004 && Math.abs(v[1] - 13.4132) < 0.006) || v },
  // Escape closes the list
  type('Wien', 'some matches'),
  { eval: "const i = document.getElementById('q'); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); [document.getElementById('qres').classList.contains('hide'), document.getElementById('msearch').classList.contains('open'), i.getAttribute('aria-expanded')]", label: 'Escape', expect: (v) => (v[0] && !v[1] && v[2] === 'false') || v },
  // online, when asked: parks and addresses, anywhere; what was typed goes out, never the pin or an area
  L.pin(52.49871, 13.42653),
  type('Görlitzer Park', 'not in the offline names: offered online', (v) => (v.length === 2 && /^none: No street or place/.test(v[1]) && /^Search online for “Görlitzer Park” \/ /.test(v[0])) || v),
  { requests: true, label: 'requests before', expect: (u) => !!(global.__b2 = u.length) || true },
  { eval: "const i = document.getElementById('q'); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await new Promise((r) => { const w = () => (document.querySelector('#qres button:not(.online) b') ? r() : setTimeout(w, 100)); w(); }); [...document.querySelectorAll('#qres button')].map((b) => b.querySelector('b').textContent + ' / ' + ((b.querySelector('small') || {}).textContent || ''))", label: 'Enter with no offline match: searched online', expect: (v) => JSON.stringify(v) === JSON.stringify(['Görlitzer Park / Park · Kreuzberg', 'Oranienstraße 25 / Address · Kreuzberg', 'Görlitzer Park / Park · München']) || v },
  { requests: true, label: 'one request: what was typed, no area, not the pin', expect: (u) => { const n = u.slice(global.__b2).filter((x) => /geo\.json/.test(x)); if (n.length !== 1) return 'requests: ' + n.join(' '); const q = new URL(n[0]).searchParams; return (q.get('q') === 'Görlitzer Park' && [...q.keys()].sort().join() === 'accept-language,addressdetails,format,limit,q' && !/49871|42653/.test(n[0])) || n[0]; } },
  { eval: "document.querySelector('#qres button').click(); await new Promise((r) => setTimeout(r, 700)); document.getElementById('latlon').value", label: 'the pin on Görlitzer Park', expect: (v) => v === '52.4966, 13.4374' || v },
  // Enter again while an online search is still running does nothing: no second request, and the pin does not jump to
  // the first street found offline (the answer is slowed down here to give the second Enter time)
  { eval: "window.__geo = 0; const f0 = window.fetch; window.fetch = (u, o) => { if (/geo\\.json/.test(String(u))) { window.__geo++; return new Promise((r) => setTimeout(r, 900)).then(() => f0(u, o)); } return f0(u, o); }; const i = document.getElementById('q'), k = (key) => i.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); i.focus(); i.value = 'Oranienstr'; i.dispatchEvent(new Event('input')); const pin = document.getElementById('latlon').value; k('ArrowUp'); k('Enter'); await new Promise((r) => setTimeout(r, 1300)); k('Enter'); k('Enter'); await new Promise((r) => setTimeout(r, 1500)); window.fetch = f0; [window.__geo, pin === document.getElementById('latlon').value, [...document.querySelectorAll('#qres button b')].map((b) => b.textContent)]",
    label: 'Enter during an online search', expect: (v) => (v[0] === 1 && v[1] && v[2].includes('Oranienstraße 25')) || v },
  { eval: "document.getElementById('q').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); 1" },
  // the same search again comes from the session's memory, without a request
  type('Görlitzer Park', 'again'), { requests: true, label: 'before', expect: (u) => !!(global.__b3 = u.length) || true },
  { eval: "document.querySelector('#qres button.online').click(); await new Promise((r) => setTimeout(r, 300)); document.querySelectorAll('#qres button').length", label: 'answered from memory', expect: (v) => v === 3 || v },
  { requests: true, label: 'no second request', expect: (u) => u.slice(global.__b3).filter((x) => /geo\.json/.test(x)).length === 0 || 'asked again' },
  { eval: "document.getElementById('q').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); 1" },
  // the towns of the world, offline: by their English, German and own names; picking one makes it the place, in its zone
  { wait: '__ev.world.towns', label: 'towns loaded', ms: 30000 },
  type('sydney', 'Sydney', (v) => v[0] === 'Sydney / New South Wales, Australia' || v),
  type('Muenchen', 'München (ue for ü), once', (v) => (v[0] === 'München / Bavaria, Germany' && v.filter((x) => /Bavaria/.test(x)).length === 1) || v),
  type('paris', 'the town Paris before the Pariser Platz', (v) => (/^Paris \/ .*France$/.test(v[0])) || v),
  type('springfield', 'several Springfields, each with its state', (v) => (v.filter((x) => /^Springfield \/ \w.*, United States$/.test(x)).length >= 3) || v),
  { eval: "const i = document.getElementById('q'); i.value = 'kathmandu'; i.dispatchEvent(new Event('input')); document.querySelector('#qres button').click(); await new Promise((r) => setTimeout(r, 400)); [__ev.place.name, __ev.place.tz, document.getElementById('latlon').value]",
    label: 'Kathmandu picked: the place, in its own zone', expect: (v) => (v[0] === 'Kathmandu' && v[1] === 'Asia/Kathmandu' && /^27\.7\d+, 85\.3\d+$/.test(v[2])) || v },
  L.pin(52.49871, 13.42653),
  // letters that are no accented one, typed as on any keyboard; other scripts are not found offline, but can be asked online
  type('plock', 'Płock', (v) => v.some((x) => /^Płock \/ .*Poland$/.test(x)) || v),
  type('Płock', 'and as it is written', (v) => v.some((x) => /^Płock \/ .*Poland$/.test(x)) || v), type('Wrocław', 'and the other way round', (v) => /^Wroc[lł]aw \/ /.test(v[0]) || v),
  type('diyarbakir', 'Diyarbakır', (v) => v.some((x) => /^Diyarbakır \/ /.test(x)) || v), type('lillestrom', 'Lillestrøm', (v) => v.some((x) => /^Lillestrøm \/ /.test(x)) || v),
  type('marsa el bahar', 'nothing, no error'),
  type('Москва', 'another script: offered online', (v) => v.some((x) => /^Search online for “Москва”/.test(x)) || v), type('東京', 'and this one', (v) => v.some((x) => /^Search online for “東京”/.test(x)) || v),
  { eval: "const i = document.getElementById('q'); i.value = ''; i.dispatchEvent(new Event('input')); i.blur(); 1" },
  // a search from there finds spots
  ...L.search,
  // the list of names finished within its first slice (as when the app is hidden): it is there all the same
  { eval: "const F = __ev.find(), i = document.getElementById('q'); i.blur(); i.value = 'wiener str'; F.key = ''; F.idx = null; F.steps = null; Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); i.dispatchEvent(new Event('focus')); delete document.hidden; await new Promise((r) => setTimeout(r, 200)); i.dispatchEvent(new Event('input')); [!!F.idx, document.querySelector('#qres button b') && document.querySelector('#qres button b').textContent]", label: 'the list made in one go', expect: (v) => (v[0] && v[1] === 'Wiener Straße') || v },
  L.noErrors
];
