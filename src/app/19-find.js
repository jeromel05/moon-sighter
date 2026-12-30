// ---------- finding a street or place ----------
// The field over the map finds streets, neighbourhoods, towns and districts by name, from the names in the base map
// (tiles/overview.json, which covers the whole region), and the towns of the world (tiles/world.json: 15,000 people or
// more, by their English, German and own names), as you type. That runs on the device: nothing typed leaves it.
// House numbers are not in the map data, so a number after a street's name is ignored and the pin goes onto that street.
// For more (parks, house numbers, cafés, stations) "Search online" asks OpenStreetMap's Nominatim, only when tapped (its
// rules allow no search-as-you-type): the request holds what was typed and the app's language, never the pin, the map's
// view or the phone's position, so it finds places anywhere. On a test server, ?geoapi= points it elsewhere.
const GEO = { busy: '', api: (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('geoapi')) || 'https://nominatim.openstreetmap.org/search', cache: new Map(), at: 0 };
const FIND = { idx: null, key: '', steps: null, hits: [], on: -1 };
// lower case, without accents, ß as ss, letters that are no accented one as they are usually typed (ł as l, ø as o, ı as i),
// and ä / ae alike, so "Strasse", "strasse" and "Straße" match, and "Plock" finds Płock; squash drops the
// spaces and punctuation too, so "Wienerstr." finds "Wiener Straße"
const LETTERS = { ß: 'ss', ł: 'l', ø: 'o', đ: 'd', ð: 'd', ı: 'i', ħ: 'h', æ: 'ae', œ: 'oe', ĳ: 'ij', ə: 'e', ǝ: 'e', þ: 'th' };
const fold = (s) => s.toLowerCase().replace(/[ßłøđðıħæœĳəǝþ]/g, (c) => LETTERS[c]).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
const squash = (s) => s.replace(/[^\p{L}\p{N}]|\p{Lm}/gu, ''); // (any script's letters: "Москва" and "東京" can be searched online)
// The list of names is made when the field is first touched, in slices, so that it is ready by the first letter without
// holding up the keyboard; whoever needs it sooner finishes it at once. Made again when the other list arrives.
const findKey = () => { const ov = !!(OV && OV.places), T = !!WORLD.towns; return ov || T ? ov + '|' + T : ''; };
function findSteps0() { const key = findKey(); if (!key || FIND.key === key) return; FIND.key = key; FIND.idx = null; const g = FIND.steps = (function* () { const idx = yield* findSteps(); if (FIND.steps === g) { FIND.idx = idx; FIND.steps = null; } })(); } // (the list is there with its last step)
function findIndex() { findSteps0(); if (FIND.steps) Core.run(FIND.steps); return FIND.idx; }
function findSoon() { findSteps0(); const g = FIND.steps; if (g) inSlices(g, () => FIND.steps === g, 8); }
function* findSteps() {
  const haveOV = !!(OV && OV.places), T = WORLD.towns, out = []; let z = 0; // (z: things done, to stop every so many)
  // the towns of the world: each of its names (Munich, München), ranked by size
  if (T) for (let i = 0; i < T.n; i++) { if (!(++z & 255)) yield; for (const name of new Set([T.name[i], T.en[i], T.de[i]].filter(Boolean))) { const f = fold(name); out.push({ name, kind: 'town', town: i, la: T.lat[i], lo: T.lon[i], rank: T.pop[i] >= 1e6 ? 1 : T.pop[i] >= 1e5 ? 2 : 3, f, s: squash(f) }); } }
  if (!haveOV) return out;
  const near = OV.places.filter((p) => p.rank <= 2);
  const placeNear = (x, y, not) => { let b = '', bd = 5000 * 5000; for (const p of near) { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd && p.name !== not) { bd = d; b = p.name; } } return b; };
  const inRings = (x, y, rings) => { let ins = false; for (const r of rings) { if (x < r.bb[0] || x > r.bb[2] || y < r.bb[1] || y > r.bb[3]) continue; const p = r.pts; for (let i = 0, n = p.length / 2, j = n - 1; i < n; j = i++) { const xi = p[2 * i], yi = p[2 * i + 1], xj = p[2 * j], yj = p[2 * j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins; } } return ins; };
  const districtOf = (x, y) => { const d = (OV.districts || []).find((q) => inRings(x, y, q.rings)); return d ? d.name : ''; };
  const add = (name, kind, x, y, ctx, rank) => { const f = fold(name), [la, lo] = MP.homeLL(x, y); out.push({ name, kind, la, lo, ctx, rank, f, s: squash(f) }); }; // (the base map is in Berlin's projection)
  // streets: the pieces of one name within 600 m of each other are one street (Bahnhofstraße is a different street in
  // every town); the pin goes on the street, at the point of it nearest its middle
  const byName = new Map();
  for (const r of OV.roads) {
    if (!(++z & 1023)) yield; if (!r.name) continue; let cl = byName.get(r.name); if (!cl) byName.set(r.name, cl = []);
    const b = r.bb, c = cl.find((q) => b[0] < q.bb[2] + 600 && b[2] > q.bb[0] - 600 && b[1] < q.bb[3] + 600 && b[3] > q.bb[1] - 600);
    if (c) { c.bb = [Math.min(c.bb[0], b[0]), Math.min(c.bb[1], b[1]), Math.max(c.bb[2], b[2]), Math.max(c.bb[3], b[3])]; c.ways.push(r); } else cl.push({ bb: b.slice(), ways: [r] });
  }
  // a street met in the middle can start as two groups (its pieces come in no order): groups that touch become one
  const touch = (p, q) => p.bb[0] < q.bb[2] + 600 && p.bb[2] > q.bb[0] - 600 && p.bb[1] < q.bb[3] + 600 && p.bb[3] > q.bb[1] - 600;
  for (const cl of byName.values()) { if (!(++z & 1023)) yield; for (let merged = true; merged;) { // until nothing touches: a grown group may now touch an earlier one
    merged = false;
    for (let a = 0; a < cl.length && !merged; a++) for (let b = a + 1; b < cl.length; b++) if (touch(cl[a], cl[b])) {
      const p = cl[a], q = cl.splice(b, 1)[0]; p.bb = [Math.min(p.bb[0], q.bb[0]), Math.min(p.bb[1], q.bb[1]), Math.max(p.bb[2], q.bb[2]), Math.max(p.bb[3], q.bb[3])]; p.ways.push(...q.ways); merged = true; break;
    }
  } }
  for (const [name, cl] of byName) for (const c of cl) {
    if (!(++z & 63)) yield;
    const mx = (c.bb[0] + c.bb[2]) / 2, my = (c.bb[1] + c.bb[3]) / 2; let bx = mx, by = my, bd = Infinity;
    for (const r of c.ways) for (let i = 0; i < r.pts.length; i += 2) { const d = (r.pts[i] - mx) ** 2 + (r.pts[i + 1] - my) ** 2; if (d < bd) { bd = d; bx = r.pts[i]; by = r.pts[i + 1]; } }
    add(name, 'street', bx, by, placeNear(bx, by) || districtOf(bx, by), 9);
  }
  for (const p of OV.places) { if (!(++z & 31)) yield; add(p.name, 'place', p.x, p.y, districtOf(p.x, p.y) || placeNear(p.x, p.y, p.name), p.rank); }
  for (const d of OV.districts || []) add(d.name, 'district', d.x, d.y, '', 0);
  return out;
}
// the best matches: the whole name starting with what was typed, then a word of it, then anywhere in it; then districts
// and places before streets, bigger places first; then the nearest to the middle of the map (of eight Müllerstraßen, the
// one in Wedding for someone looking at Berlin's centre), then shorter names first
function findMatches(q) {
  const idx = findIndex(); if (!idx) return null;
  const qf = fold(q).replace(/\s*\d+\s*[a-z]?\s*$/, '').trim(), qs = squash(qf); if (qs.length < 2) return [];
  const hits = [];
  for (const e of idx) {
    const sc = e.s === qs ? 4 : e.s.startsWith(qs) ? 3 : (e.f.includes(' ' + qf) || e.f.includes('-' + qf)) ? 2 : e.s.includes(qs) ? 1 : 0;
    if (sc) hits.push([sc, e]);
  }
  const [vla, vlo] = MP.toLL(S.view.cx, S.view.cy), dist = (e) => (e.d == null ? (e.d = Math.round(kmTo(vla, vlo, e.la, e.lo) * 2)) : e.d); // in steps of 500 m, so a much shorter name still wins nearby
  for (const [, e] of hits) e.d = null;
  hits.sort((a, b) => b[0] - a[0] || a[1].rank - b[1].rank || dist(a[1]) - dist(b[1]) || a[1].name.length - b[1].name.length || a[1].name.localeCompare(b[1].name, 'de'));
  const seen = new Set(), out = []; // a district and a town of the same name (Potsdam, Teltow) once, and a town once by any of its names
  for (const [, e] of hits) { const k = e.name + '|' + Math.round(e.la * 40) + '|' + Math.round(e.lo * 25), t = e.town != null ? 't' + e.town : k; if (seen.has(k) || seen.has(t)) continue; seen.add(k); seen.add(t); out.push(e); if (out.length >= 8) break; }
  return out;
}
(function () {
  const box = $('msearch'), inp = $('q'), res = $('qres');
  inp.placeholder = TX('Street or place', 'Straße oder Ort'); inp.setAttribute('aria-label', TX('Search for a street or place', 'Straße oder Ort suchen')); res.setAttribute('aria-label', TX('Streets and places', 'Straßen und Orte'));
  const kindName = (e) => (e.kind === 'town' ? townWhere(e.town) : e.kind === 'district' ? TX('District or town', 'Bezirk oder Gemeinde') : e.kind === 'place' ? TX('Area', 'Ortsteil') + (e.ctx ? ' · ' + e.ctx : '') : e.ctx);
  const mark = () => { res.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === FIND.on)); if (FIND.on >= 0) { inp.setAttribute('aria-activedescendant', 'qr' + FIND.on); const b = $('qr' + FIND.on); if (b) b.scrollIntoView({ block: 'nearest' }); } else inp.removeAttribute('aria-activedescendant'); };
  const close = () => { box.classList.remove('open'); res.classList.add('hide'); inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); FIND.on = -1; };
  const show = () => {
    const q = inp.value.trim(); if (!q) { res.classList.add('hide'); inp.setAttribute('aria-expanded', 'false'); return; }
    const hits = findMatches(q) || []; FIND.on = -1;
    FIND.hits = squash(fold(q)).length >= 2 ? hits.concat([{ online: true, q }]) : hits; // the last option: search online
    list(!findIndex() ? TX('The list of streets is still loading.', 'Die Straßenliste lädt noch.') : !hits.length ? TX('No street or place of that name in the app’s map.', 'Keine Straße und kein Ort dieses Namens in der Karte der App.') : '');
  };
  const list = (note) => {
    res.innerHTML = (note ? '<div class="none">' + note + '</div>' : '') + FIND.hits.map((e, k) => '<button type="button" role="option" id="qr' + k + '" data-n="' + k + '" tabindex="-1"' + (e.online ? ' class="online"' : '') + '>' +
      (e.online ? ico('search') + '<b>' + TX('Search online for “', 'Online suchen nach „') + esc(e.q) + TX('”', '“') + '</b><small>' + TX('Parks, house numbers and more, from OpenStreetMap. Sends what you typed, never where you are.', 'Parks, Hausnummern und mehr, von OpenStreetMap. Sendet, was du eingegeben hast, nie wo du bist.') + '</small>'
        : '<b>' + esc(e.name) + '</b>' + (kindName(e) ? '<small>' + esc(kindName(e)) + '</small>' : '')) + '</button>').join('');
    res.classList.remove('hide'); inp.setAttribute('aria-expanded', 'true');
  };
  // online: one request when asked (and at most one a second), kept for the session
  const online = async (q) => {
    const key = q.toLowerCase() + '|' + LOCALE; let hits = GEO.cache.get(key);
    if (!hits) {
      if (GEO.busy) return; GEO.busy = key; // one at a time: Enter again while it runs does nothing
      FIND.hits = []; list(TX('Searching online …', 'Suche online …'));
      const at = Math.max(Date.now(), GEO.at + 1100); GEO.at = at; if (at > Date.now()) await new Promise((r) => setTimeout(r, at - Date.now())); // at most one a second, the slot taken before waiting
      const url = GEO.api + '?' + new URLSearchParams({ q, format: 'jsonv2', addressdetails: '1', limit: '8', 'accept-language': GER ? 'de' : 'en' }); // anywhere: no country, no area
      try {
        const j = await fetchJSON(url, { cache: 'no-store' }, 12000);
        hits = (Array.isArray(j) ? j : []).map(onlineHit).filter(Boolean);
        GEO.cache.set(key, hits); GEO.busy = '';
      } catch (err) { GEO.busy = ''; if (inp.value.trim() === q) { FIND.hits = [{ online: true, q }]; list(TX('Could not search online. Check the connection and try again.', 'Die Online-Suche hat nicht geklappt. Prüfe die Verbindung und versuche es noch einmal.')); } return; }
    }
    if (inp.value.trim() !== q) return; // typed on meanwhile
    FIND.hits = hits; FIND.on = -1; list(hits.length ? '' : TX('Nothing found online either.', 'Auch online nichts gefunden.'));
  };
  const choose = (e) => {
    if (!e) return; if (e.online) { online(e.q); return; }
    inp.value = e.name; close(); inp.blur();
    $('preset').value = ''; setStatus('');
    if (e.town != null) { const T = WORLD.towns; moveTo(e.la, e.lo, { name: townName(e.town), tz: T.zones[T.tz[e.town]] }); } // the town's own name and zone
    else moveTo(e.la, e.lo);
  };
  inp.addEventListener('focus', () => { box.classList.add('open'); findSoon(); if (inp.value.trim()) show(); });
  inp.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== inp) close(); }, 150));
  inp.addEventListener('input', show);
  inp.addEventListener('keydown', (e) => {
    const n = FIND.hits.length;
    if (e.key === 'ArrowDown' && n) { e.preventDefault(); FIND.on = (FIND.on + 1) % n; mark(); }
    else if (e.key === 'ArrowUp' && n) { e.preventDefault(); FIND.on = FIND.on < 0 ? n - 1 : (FIND.on - 1 + n) % n; mark(); } // from none: the last
    else if (e.key === 'Enter') { e.preventDefault(); if (GEO.busy) return; if (!FIND.hits.length) show(); choose(FIND.hits[FIND.on >= 0 ? FIND.on : 0]); } // no match offline: the first option is the online search
    else if (e.key === 'Escape') { e.preventDefault(); close(); inp.blur(); }
  });
  FIND.refresh = () => { if (document.activeElement === inp && inp.value.trim()) show(); }; // the street list has arrived
  res.addEventListener('pointerdown', (e) => e.preventDefault()); // a tap on a result keeps the field's focus until it is chosen
  res.addEventListener('click', (e) => { const b = e.target.closest('button[data-n]'); if (b) choose(FIND.hits[+b.dataset.n]); });
})();
// a Nominatim answer as a result: its name (or street and house number), and what and where it is
function onlineHit(x) {
  const a = x.address || {}, la = parseFloat(x.lat), lo = parseFloat(x.lon); if (!isFinite(la) || !isFinite(lo)) return null; // (0 is a place, too: the equator, Greenwich)
  const street = [a.road || a.pedestrian || a.footway, a.house_number].filter(Boolean).join(' ');
  const name = (a.house_number && street) || x.name || street || String(x.display_name || '').split(',')[0];
  const what = x.type === 'park' || x.category === 'leisure' && x.type === 'garden' ? TX('Park', 'Park') : a.house_number ? TX('Address', 'Adresse') : x.category === 'railway' || x.type === 'station' ? TX('Station', 'Bahnhof') : '';
  const where = a.suburb || a.city_district || a.town || a.village || a.city || '';
  return { name, la, lo, ctx: [what, [where && where !== name ? where : '', a.country || ''].filter(Boolean).join(', ')].filter(Boolean).join(' · '), kind: 'online' };
}
