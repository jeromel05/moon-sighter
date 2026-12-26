// Scene building, horizon profiles and moon visibility. No DOM, runs in node and in the browser.
const Core = (function () {
  'use strict';
  const RAD = Math.PI / 180, DEG = 180 / Math.PI;
  const NB = 720;            // azimuth bins (0.5 deg)
  const BIN = 360 / NB;

  // ---------------- time (the place's time zone) ----------------
  // Every clock time and calendar date the app shows is in the place's own time zone (Berlin until told otherwise).
  // The offset from UTC is looked up once per quarter hour and kept: Intl's formatToParts is slow, and drawing a night
  // asks for hundreds of times. Zones switch on quarter hours of UTC (Lord Howe moves its clocks by half an hour at
  // 15:30 UTC, Chatham sits at +12:45), so the offset is the same throughout each quarter hour.
  const Q = 900000, mkFmt = (tz) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  let ZONE = 'Europe/Berlin', dtf = mkFmt(ZONE); const OFFS = new Map();
  // switch the time zone; false (and nothing changes) if the browser does not know it
  function setZone(tz) {
    if (tz === ZONE) return true; let f; try { f = mkFmt(tz); } catch (e) { return false; }
    ZONE = tz; dtf = f; OFFS.clear(); return true;
  }
  const zone = () => ZONE;
  function offsetMs(ms) { // the zone's offset from UTC at the instant ms
    const qk = Math.floor(ms / Q); let off = OFFS.get(qk);
    if (off === undefined) {
      const p = {}; for (const x of dtf.formatToParts(new Date(qk * Q))) p[x.type] = x.value;
      off = Date.UTC(+p.year, +p.month - 1, +p.day, (+p.hour) % 24, +p.minute, +p.second) - qk * Q;
      if (OFFS.size > 50000) OFFS.clear(); OFFS.set(qk, off);
    }
    return off;
  }
  function localParts(ms) {
    const d = new Date(ms + offsetMs(ms));
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds() };
  }
  // The instant a clock in the zone shows y-m-d h:mi. The offsets a day before and a day after are the only candidates
  // (zones switch at most once in two days). A time shown twice, when the clocks go back, gives the earlier instant; a time
  // skipped when they go forward gives the instant as far past the switch as the time was (02:30 on the spring switch in
  // Berlin is 03:30), so the start of a day whose midnight is skipped (Chile, Cuba) is the first moment of that day.
  function localToUTC(y, m, d, h, mi) {
    const naive = Date.UTC(y, m - 1, d, h, mi), oa = offsetMs(naive - 86400000), ob = offsetMs(naive + 86400000);
    const ua = naive - oa, ub = naive - ob, okA = offsetMs(ua) === oa, okB = offsetMs(ub) === ob;
    if (okA && okB) return Math.min(ua, ub);
    return okB && !okA ? ub : ua;
  }
  const two = (n) => (n < 10 ? '0' : '') + n;
  function fmtHM(ms) { const p = localParts(ms); return two(p.h) + ':' + two(p.mi); }
  function fmtDate(ms) { const p = localParts(ms); return p.y + '-' + two(p.m) + '-' + two(p.d); }

  // ---------------- tag handling ----------------
  const ROAD_OK = new Set(['primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'pedestrian', 'footway', 'path', 'cycleway', 'track', 'primary_link', 'secondary_link', 'tertiary_link']);
  const GREEN_LEISURE = new Set(['park', 'garden', 'pitch', 'playground', 'common', 'recreation_ground', 'dog_park']);
  const GREEN_LANDUSE = new Set(['grass', 'recreation_ground', 'village_green', 'cemetery', 'meadow']);
  function classify(t) {
    if (!t) return null;
    if (t.building && t.building !== 'no') return 'building';
    if (t['building:part'] && t['building:part'] !== 'no') return 'part';
    if (t.natural === 'water' || t.waterway === 'riverbank' || t.landuse === 'reservoir') return 'water';
    if (t.access === 'private' || t.access === 'no') return null;
    if (t.highway) {
      if (t.area === 'yes') return 'green';
      if (!ROAD_OK.has(t.highway)) return null;
      if (t.footway === 'sidewalk' || t.footway === 'crossing' || t.tunnel === 'yes' || t.tunnel === 'building_passage' || t.indoor) return null;
      return 'road';
    }
    if (t.leisure && GREEN_LEISURE.has(t.leisure)) return 'green';
    if (t.landuse && GREEN_LANDUSE.has(t.landuse)) return 'green';
    if (t.place === 'square') return 'green';
    return null;
  }
  const KEEP = ['height', 'building:height', 'est_height', 'building:levels', 'roof:height', 'roof:levels', 'min_height', 'name', 'highway', 'bridge', 'layer', 'building', 'building:part', 'height:m', 'measuredHeight', 'Height'];
  function slim(t) { const o = {}; for (const k of KEEP) if (t[k] != null) o[k] = t[k]; return o; }
  function parseNum(v) {
    if (v == null) return NaN;
    const m = String(v).replace(',', '.').match(/-?\d+(\.\d+)?/);
    return m ? parseFloat(m[0]) : NaN;
  }
  function heightOf(t, defH) {
    let h = parseNum(t.height);
    if (!(h > 0)) h = parseNum(t['building:height']);
    if (!(h > 0)) h = parseNum(t['height:m']);
    if (!(h > 0)) h = parseNum(t.measuredHeight);
    if (!(h > 0)) h = parseNum(t.Height);
    if (!(h > 0)) h = parseNum(t.est_height);
    if (h > 0) return { h, tagged: true };
    const lv = parseNum(t['building:levels']);
    if (lv > 0) { const rh = parseNum(t['roof:height']), rl = parseNum(t['roof:levels']); return { h: rh > 0 || rl > 0 ? lv * 3.2 + (rh > 0 ? rh : rl * 2.8) : levelsToH(lv), tagged: true }; }
    return { h: defH, tagged: false };
  }
  // A building with no height anywhere (OSM, the registers): small sheds, garages and carports (the 3D model leaves most of
  // them out) are low; a house gets two storeys and a roof; anything else larger gets the default height (Settings).
  const LOW = { garage: 3, garages: 3, carport: 3, shed: 3, hut: 3, cabin: 3, greenhouse: 3, allotment_house: 3, kiosk: 3.5, toilets: 3, container: 3, roof: 4, bunker: 3 };
  const HOUSE = { house: 8.5, detached: 8.5, semidetached_house: 8.5, bungalow: 4.5, terrace: 9 };
  function guessH(t, area, defH) { if (defH === 0) return 0; const k = t.building || t['building:part'] || ''; return LOW[k] || (area < 40 ? 3.5 : HOUSE[k] || defH); }
  // Height (m, roof included) from a floor count: the median height of Berlin buildings that have both a floor count and a
  // measured height in OpenStreetMap (1,654 of them). Old five-storey blocks with tall ceilings reach 21–22 m (the city's
  // classic eaves height), while six to ten floors are mostly post-war, at about 3.2 m a floor. Beyond 11, 3.2 m a floor.
  const LV_H = [0, 4, 8.5, 12, 14, 21, 20.5, 22.5, 25, 29, 31, 35];
  function levelsToH(lv) {
    if (lv > 11) return lv * 3.2 + 1.5;
    const a = Math.floor(lv), f = lv - a; return f ? LV_H[a] + (LV_H[Math.min(11, a + 1)] - LV_H[a]) * f : LV_H[a];
  }

  // ---------------- input parsing -> features ----------------
  // feature: { c: 'building'|'part'|'road'|'green'|'water', t: tags, rings: [{ pts: [[lat,lon],...], inner: bool }] }
  // the same point to 7 decimals (keyOf equal), without writing out the text when the numbers already tell
  const samePt = (p, q) => (p[0] === q[0] && p[1] === q[1]) || (Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[1] - q[1]) < 1e-6 && keyOf(p) === keyOf(q));
  function keyOf(p) { return p[0].toFixed(7) + ',' + p[1].toFixed(7); }
  function stitch(ways) { // join open polylines into closed rings
    const rings = [];
    const open = ways.map((w) => w.slice());
    while (open.length) {
      let cur = open.pop();
      let guard = 0;
      while (keyOf(cur[0]) !== keyOf(cur[cur.length - 1]) && guard++ < 10000) {
        const end = keyOf(cur[cur.length - 1]);
        let found = -1, rev = false;
        for (let i = 0; i < open.length; i++) {
          if (keyOf(open[i][0]) === end) { found = i; break; }
          if (keyOf(open[i][open[i].length - 1]) === end) { found = i; rev = true; break; }
        }
        if (found < 0) break;
        let nxt = open.splice(found, 1)[0];
        if (rev) nxt = nxt.reverse();
        cur = cur.concat(nxt.slice(1));
      }
      if (cur.length >= 4 && keyOf(cur[0]) === keyOf(cur[cur.length - 1])) rings.push(cur);
    }
    return rings;
  }
  function featuresFromOverpass(json) {
    const out = [];
    for (const el of json.elements || []) {
      const c = classify(el.tags);
      if (!c) continue;
      const t = slim(el.tags);
      if (el.type === 'way' && el.geometry) {
        const pts = el.geometry.map((g) => [g.lat, g.lon]);
        if (pts.length < 2) continue;
        const closed = samePt(pts[0], pts[pts.length - 1]);
        const id = 'w' + el.id;
        if (c === 'road') out.push({ id, c, t, rings: [{ pts, inner: false }] });
        else if (closed && pts.length >= 4) out.push({ id, c, t, rings: [{ pts, inner: false }] });
      } else if (el.type === 'relation' && el.members && c !== 'road') {
        const outerW = [], innerW = [];
        for (const m of el.members) {
          if (m.type !== 'way' || !m.geometry) continue;
          const pts = m.geometry.map((g) => [g.lat, g.lon]);
          (m.role === 'inner' ? innerW : outerW).push(pts);
        }
        const rings = stitch(outerW).map((pts) => ({ pts, inner: false })).concat(stitch(innerW).map((pts) => ({ pts, inner: true })));
        if (rings.length) out.push({ id: 'r' + el.id, c, t, rings });
      }
    }
    return out;
  }
  function featuresFromGeoJSON(gj) {
    const out = [];
    const feats = gj.type === 'FeatureCollection' ? gj.features : (gj.type === 'Feature' ? [gj] : []);
    const ll = (c) => [c[1], c[0]];
    for (const f of feats) {
      if (!f.geometry) continue;
      const props = f.properties || {};
      const tags = props.tags ? Object.assign({}, props, props.tags) : props;
      let c = classify(tags);
      if (!c) { // plain building footprints with only a height attribute
        if (/Polygon/.test(f.geometry.type) && (tags.height != null || tags.measuredHeight != null || tags.Height != null || tags['building:levels'] != null)) c = 'building';
        else continue;
      }
      const t = slim(tags);
      const g = f.geometry;
      if (g.type === 'LineString' && c === 'road') out.push({ c, t, rings: [{ pts: g.coordinates.map(ll), inner: false }] });
      else if (g.type === 'MultiLineString' && c === 'road') for (const l of g.coordinates) out.push({ c, t, rings: [{ pts: l.map(ll), inner: false }] });
      else if (g.type === 'Polygon' && c !== 'road') out.push({ c, t, rings: g.coordinates.map((r, i) => ({ pts: r.map(ll), inner: i > 0 })) });
      else if (g.type === 'MultiPolygon' && c !== 'road') for (const poly of g.coordinates) out.push({ c, t, rings: poly.map((r, i) => ({ pts: r.map(ll), inner: i > 0 })) });
    }
    return out;
  }
  function featuresFromAny(json) {
    if (json && json.elements) return featuresFromOverpass(json);
    if (json && (json.type === 'FeatureCollection' || json.type === 'Feature')) return featuresFromGeoJSON(json);
    throw new Error('Unrecognised file: expected Overpass JSON (out geom) or GeoJSON');
  }

  function overpassQuery(s, w, n, e) {
    const bb = `(${s.toFixed(5)},${w.toFixed(5)},${n.toFixed(5)},${e.toFixed(5)})`;
    return `[out:json][timeout:180];(` +
      `way["building"]${bb};relation["building"]${bb};way["building:part"]${bb};` +
      `way["highway"~"^(primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|footway|path|cycleway|track|primary_link|secondary_link|tertiary_link)$"]${bb};` +
      `way["leisure"~"^(park|garden|pitch|playground|common|dog_park)$"]${bb};relation["leisure"="park"]${bb};` +
      `way["landuse"~"^(grass|recreation_ground|village_green|cemetery|meadow|reservoir)$"]${bb};way["place"="square"]${bb};` +
      `way["natural"="water"]${bb};relation["natural"="water"]${bb};way["waterway"="riverbank"]${bb};` +
      `);out geom;`;
  }

  // ---------------- Berlin open data (Geoportal Berlin WFS, dl-de/zero-2-0) ----------------
  // ALKIS cadastre: floor count (aog) for nearly every building. Tree register: height + crown width per tree.
  const WFS = 'https://gdi.berlin.de/services/wfs/';
  function wfsUrl(service, layer, props, s, w, n, e, filterXml) {
    const p = new URLSearchParams({ SERVICE: 'WFS', VERSION: '2.0.0', REQUEST: 'GetFeature', TYPENAMES: service + ':' + layer, OUTPUTFORMAT: 'application/json', SRSNAME: 'EPSG:4326', PROPERTYNAME: props });
    if (filterXml) p.set('FILTER', filterXml); else p.set('BBOX', [s, w, n, e].map((v) => v.toFixed(5)).join(',') + ',urn:ogc:def:crs:EPSG::4326');
    return WFS + service + '?' + p.toString();
  }
  function berlinUrls(s, w, n, e) {
    const f = '<fes:Filter xmlns:fes="http://www.opengis.net/fes/2.0" xmlns:gml="http://www.opengis.net/gml/3.2"><fes:And>' +
      '<fes:PropertyIsEqualTo><fes:ValueReference>bezeich</fes:ValueReference><fes:Literal>AX_Gebaeude</fes:Literal></fes:PropertyIsEqualTo>' +
      '<fes:BBOX><fes:ValueReference>geom</fes:ValueReference><gml:Envelope srsName="urn:ogc:def:crs:EPSG::4326"><gml:lowerCorner>' + s.toFixed(5) + ' ' + w.toFixed(5) + '</gml:lowerCorner><gml:upperCorner>' + n.toFixed(5) + ' ' + e.toFixed(5) + '</gml:upperCorner></gml:Envelope></fes:BBOX>' +
      '</fes:And></fes:Filter>';
    return {
      alkis: wfsUrl('alkis_gebaeude', 'gebaeude', 'aog,geom', s, w, n, e, f),
      street: wfsUrl('baumbestand', 'strassenbaeume', 'baumhoehe,kronedurch,art_gruppe,geom', s, w, n, e),
      park: wfsUrl('baumbestand', 'anlagenbaeume', 'baumhoehe,kronedurch,art_gruppe,geom', s, w, n, e)
    };
  }
  const r6 = (v) => Math.round(v * 1e6) / 1e6;
  // -> [{ a: floors, r: [[[lat,lon],...] outer, inner...] }]
  function alkisFromGeoJSON(gj) {
    const out = [];
    for (const f of gj.features || []) {
      const a = f.properties && f.properties.aog; if (!(a > 0) || !f.geometry) continue;
      const g = f.geometry, polys = g.type === 'MultiPolygon' ? g.coordinates : g.type === 'Polygon' ? [g.coordinates] : [];
      polys.forEach((poly, k) => out.push({ id: (f.id || '') + (k ? '#' + k : ''), a, r: poly.map((ring) => ring.map((c) => [r6(c[1]), r6(c[0])])) }));
    }
    return out;
  }
  // -> flat [lat, lon, height m, crown diameter m, conifer 0/1, ...]
  function treesFromGeoJSON(gj, out) {
    out = out || [];
    for (const f of gj.features || []) {
      if (!f.geometry || f.geometry.type !== 'Point') continue;
      const p = f.properties || {}, c = f.geometry.coordinates;
      let h = +p.baumhoehe, d = +p.kronedurch;
      if (!(h > 0)) h = 10;
      if (!(d > 0)) d = Math.max(3, 0.6 * h);
      out.push(r6(c[1]), r6(c[0]), Math.round(h * 10) / 10, Math.round(d * 10) / 10, p.art_gruppe === 'Nadelbäume' ? 1 : 0);
    }
    return out;
  }
  // Combined data file written by "Save data file", or a plain Overpass / GeoJSON export.
  function dataFromAny(json) {
    if (json && typeof json.format === 'string' && json.format.indexOf('moonspots-data') === 0) {
      if (!Array.isArray(json.features)) throw new Error('Data file has no features');
      return { features: json.features, alkis: json.alkis || null, trees: json.trees || null, source: json.source || '' };
    }
    return { features: featuresFromAny(json), alkis: null, trees: null, source: '' };
  }
  // Deciduous trees are in leaf from 20 April to 10 November in the north (Berlin's season), six months later in the
  // south, and all year in the tropics (between the tropics of Cancer and Capricorn).
  function inLeaf(y, m, d, lat = 52.5) {
    const md = m * 100 + d;
    return Math.abs(lat) < 23.44 ? true : lat > 0 ? md >= 420 && md <= 1110 : md >= 1020 || md <= 510;
  }

  // ---------------- scene ----------------
  function ringArea(p) { let a = 0; for (let i = 0, n = p.length / 2; i < n; i++) { const j = (i + 1) % n; a += p[2 * i] * p[2 * j + 1] - p[2 * j] * p[2 * i + 1]; } return a / 2; }
  function pointInRing(x, y, p) {
    let ins = false;
    for (let i = 0, n = p.length / 2, j = n - 1; i < n; j = i++) {
      const xi = p[2 * i], yi = p[2 * i + 1], xj = p[2 * j], yj = p[2 * j + 1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
    }
    return ins;
  }
  function pointInPoly(x, y, rings) { let ins = false; for (const r of rings) if (pointInRing(x, y, r)) ins = !ins; return ins; }

  class Grid {
    constructor(cell) { this.cell = cell; this.m = new Map(); }
    key(ix, iy) { return (ix + 20000) * 40000 + (iy + 20000); }
    addBox(id, x0, y0, x1, y1) {
      const c = this.cell, ix0 = Math.floor(x0 / c), ix1 = Math.floor(x1 / c), iy0 = Math.floor(y0 / c), iy1 = Math.floor(y1 / c);
      for (let ix = ix0; ix <= ix1; ix++) for (let iy = iy0; iy <= iy1; iy++) {
        const k = this.key(ix, iy); let a = this.m.get(k); if (!a) { a = []; this.m.set(k, a); } a.push(id);
      }
    }
    get(ix, iy) { return this.m.get(this.key(ix, iy)); }
  }

  // The long pieces of work come as generators that stop every so often (…Steps), so that a search in the background can
  // do them in slices between the page's frames (07-grow.js); run does one from beginning to end.
  const run = (g) => { let r; do r = g.next(); while (!r.done); return r.value; };
  const buildScene = (features, opts) => run(buildSteps(features, opts));
  function* buildSteps(features, opts) {
    opts = opts || {}; let z = 0; // (z: things done, to stop every so many)
    const defH = opts.defaultHeight != null ? opts.defaultHeight : 18; // 0: buildings without a height count as nothing
    // origin = centre of data bbox (or given)
    let s = 90, n = -90, w = 180, e = -180;
    for (const f of features) { if (!(++z & 1023)) yield; for (const r of f.rings) for (const p of r.pts) { if (p[0] < s) s = p[0]; if (p[0] > n) n = p[0]; if (p[1] < w) w = p[1]; if (p[1] > e) e = p[1]; } }
    if (!features.length) throw new Error('No usable features in data');
    const lat0 = opts.lat0 != null ? opts.lat0 : (s + n) / 2, lon0 = opts.lon0 != null ? opts.lon0 : (w + e) / 2;
    const ky = 6371008.8 * RAD, kx = ky * Math.cos(lat0 * RAD);
    const proj = { lat0, lon0, kx, ky, toXY: (lat, lon) => [(lon - lon0) * kx, (lat - lat0) * ky], toLL: (x, y) => [lat0 + y / ky, lon0 + x / kx] };

    const conv = (r, inner) => {
      let pts = r.pts; if (pts.length > 1 && samePt(pts[0], pts[pts.length - 1])) pts = pts.slice(0, -1);
      const a = new Float64Array(pts.length * 2);
      for (let i = 0; i < pts.length; i++) { a[2 * i] = (pts[i][1] - lon0) * kx; a[2 * i + 1] = (pts[i][0] - lat0) * ky; }
      const ar = ringArea(a);
      // outer rings CCW (solid on the left), inner rings CW (solid still on the left)
      if ((!inner && ar < 0) || (inner && ar > 0)) { const b = new Float64Array(a.length); const nn = a.length / 2; for (let i = 0; i < nn; i++) { b[2 * i] = a[2 * (nn - 1 - i)]; b[2 * i + 1] = a[2 * (nn - 1 - i) + 1]; } return b; }
      return a;
    };
    const bbox = (rings) => { let x0 = 1e18, y0 = 1e18, x1 = -1e18, y1 = -1e18; for (const r of rings) for (let i = 0; i < r.length; i += 2) { if (r[i] < x0) x0 = r[i]; if (r[i] > x1) x1 = r[i]; if (r[i + 1] < y0) y0 = r[i + 1]; if (r[i + 1] > y1) y1 = r[i + 1]; } return [x0, y0, x1, y1]; };

    const buildings = [], parts = [], roads = [], greens = [], waters = [];
    for (const f of features) {
      if (!(++z & 255)) yield;
      if (f.c === 'road') {
        const pts = f.rings[0].pts; const l = new Float64Array(pts.length * 2);
        for (let i = 0; i < pts.length; i++) { l[2 * i] = (pts[i][1] - lon0) * kx; l[2 * i + 1] = (pts[i][0] - lat0) * ky; }
        roads.push({ pts: l, name: f.t.name || '', bridge: f.t.bridge === 'yes', hw: f.t.highway || '' });
      } else {
        const rings = f.rings.map((r) => conv(r, r.inner));
        if (rings.some((r) => r.length < 6)) continue;
        const o = { rings, bb: bbox(rings), t: f.t };
        if (f.c === 'building') buildings.push(o); else if (f.c === 'part') parts.push(o);
        else if (f.c === 'green') { o.name = f.t.name || ''; greens.push(o); } else waters.push(o);
      }
    }
    // heights; building:parts override untagged outlines they cover. A raised part (min_height 3 m or more: an overhang,
    // a canopy, a bridge between wings) is left out, so it must not hide its outline either, or the building would vanish.
    const occ = [];
    let nTagged = 0;
    const partGrid = new Grid(100);
    parts.forEach((p, i) => { const mh = parseNum(p.t.min_height); p.skip = mh >= 3; if (p.skip) return; const r = p.rings[0]; let cx = 0, cy = 0; const nn = r.length / 2; for (let k = 0; k < nn; k++) { cx += r[2 * k]; cy += r[2 * k + 1]; } p.cx = cx / nn; p.cy = cy / nn; partGrid.addBox(i, p.cx, p.cy, p.cx, p.cy); });
    // Register heights: Berlin's cadastre (ALKIS) floor counts, used where OSM has no height, and Brandenburg's 3D building
    // model (LoD2), whose measured heights (h, metres) are better than OSM's and replace them
    let alkisAt = null, measured = false;
    // is the point inside? (the outline is worked out when first asked for: most never are)
    const holds = (o, x, y) => { if (!o.rings) { o.rings = o.src.map((r, i) => conv({ pts: r }, i > 0)); if (o.rings.some((r) => r.length < 6)) o.rings = []; } return pointInPoly(x, y, o.rings); };
    if (opts.alkis && opts.alkis.length) {
      const AC = 25, ag = new Grid(AC), al = [];
      for (const o of opts.alkis) {
        if (!(++z & 255)) yield; let s = 90, n = -90, w = 180, e = -180; for (const r of o.r) for (const p of r) { if (p[0] < s) s = p[0]; if (p[0] > n) n = p[0]; if (p[1] < w) w = p[1]; if (p[1] > e) e = p[1]; }
        const bb = [(w - lon0) * kx, (s - lat0) * ky, (e - lon0) * kx, (n - lat0) * ky]; ag.addBox(al.length, bb[0], bb[1], bb[2], bb[3]);
        al.push({ src: o.r, rings: null, bb, h: o.h > 0 ? o.h : o.a > 0 ? levelsToH(o.a) : 0, meas: o.h > 0 }); if (o.h > 0) measured = true;
      }
      alkisAt = (x, y) => { const a = ag.get(Math.floor(x / AC), Math.floor(y / AC)); let m = null; if (a) for (const id of a) { const o = al[id]; if ((!m || o.h > m.h) && x >= o.bb[0] && x <= o.bb[2] && y >= o.bb[1] && y <= o.bb[3] && holds(o, x, y)) m = o; } return m; };
    }
    // the tallest register building under a few points just inside the outline (centroids fall into courtyards)
    const alkisFloors = (b) => {
      const r = b.rings[0], nn = r.length / 2, es = [];
      for (let i = 0; i < nn; i++) { const j = (i + 1) % nn, L = Math.hypot(r[2 * j] - r[2 * i], r[2 * j + 1] - r[2 * i + 1]); if (L > 2.5) es.push([L, i, j]); }
      es.sort((p, q) => q[0] - p[0]); let m = null;
      for (const [L, i, j] of es.slice(0, 6)) { const ex = (r[2 * j] - r[2 * i]) / L, ey = (r[2 * j + 1] - r[2 * i + 1]) / L, x = (r[2 * i] + r[2 * j]) / 2 - ey, y = (r[2 * i + 1] + r[2 * j + 1]) / 2 + ex, o = alkisAt(x, y); if (o && (!m || o.h > m.h)) m = o; }
      return m;
    };
    let nAlkis = 0;
    const fill = (b) => { if (!alkisAt || (b.tagged && !measured)) return; /* only a measured height replaces one from OSM */ const o = alkisFloors(b); if (o && o.h > 0 && (!b.tagged || o.meas)) { b.h = o.h; b.tagged = true; b.alkis = true; } };
    for (const b of buildings) {
      if (!(++z & 63)) yield; const hh = heightOf(b.t, defH); b.h = hh.tagged ? hh.h : guessH(b.t, Math.abs(ringArea(b.rings[0])), defH); b.tagged = hh.tagged;
      if (!b.tagged) { // covered by parts?
        const c = partGrid.cell; let covered = false;
        for (let ix = Math.floor(b.bb[0] / c); ix <= Math.floor(b.bb[2] / c) && !covered; ix++) for (let iy = Math.floor(b.bb[1] / c); iy <= Math.floor(b.bb[3] / c) && !covered; iy++) {
          const a = partGrid.get(ix, iy); if (!a) continue;
          for (const id of a) { const p = parts[id]; if (p.cx >= b.bb[0] && p.cx <= b.bb[2] && p.cy >= b.bb[1] && p.cy <= b.bb[3] && pointInPoly(p.cx, p.cy, b.rings)) { covered = true; break; } }
        }
        b.covered = covered;
      }
      if (!b.covered) { fill(b); occ.push(b); if (b.tagged) nTagged++; if (b.alkis) nAlkis++; }
    }
    for (const p of parts) { if (!(++z & 63)) yield; if (p.skip) continue; const hh = heightOf(p.t, defH); p.h = hh.tagged ? hh.h : guessH(p.t, Infinity, defH); /* a small part is usually a piece of a bigger building: no size rule */ p.tagged = hh.tagged; fill(p); occ.push(p); if (p.tagged) nTagged++; if (p.alkis) nAlkis++; }

    // trees: crown as a solid column of the crown's width (cautious: ignores the gap under the crown)
    const tr = opts.trees || [], nT = Math.floor(tr.length / 5);
    const tx = new Float64Array(nT), ty = new Float64Array(nT), th = new Float32Array(nT), trad = new Float32Array(nT), tcon = new Uint8Array(nT);
    for (let i = 0; i < nT; i++) {
      if (!(i & 8191)) yield; tx[i] = (tr[5 * i + 1] - lon0) * kx; ty[i] = (tr[5 * i] - lat0) * ky; th[i] = tr[5 * i + 2]; trad[i] = tr[5 * i + 3] / 2; tcon[i] = tr[5 * i + 4];
    }

    // edges + indices
    let nEdges = 0; for (const b of occ) for (const r of b.rings) nEdges += r.length / 2;
    const ex1 = new Float64Array(nEdges), ey1 = new Float64Array(nEdges), ex2 = new Float64Array(nEdges), ey2 = new Float64Array(nEdges), eh = new Float32Array(nEdges);
    const bgrid = new Grid(100);
    let k = 0;
    for (let bi = 0; bi < occ.length; bi++) {
      const b = occ[bi]; if (!(bi & 511)) yield; bgrid.addBox(bi, b.bb[0], b.bb[1], b.bb[2], b.bb[3]);
      for (const r of b.rings) {
        const nn = r.length / 2;
        for (let i = 0; i < nn; i++) {
          const j = (i + 1) % nn;
          ex1[k] = r[2 * i]; ey1[k] = r[2 * i + 1]; ex2[k] = r[2 * j]; ey2[k] = r[2 * j + 1]; eh[k] = b.h;
          k++;
        }
      }
    }
    const cv = opts.cover || [s, w, n, e], [bx0, by0] = proj.toXY(cv[0], cv[1]), [bx1, by1] = proj.toXY(cv[2], cv[3]);
    return {
      proj, occ, buildings: occ, roads, greens, waters, nEdges, ex1, ey1, ex2, ey2, eh, bgrid,
      trees: { n: nT, x: tx, y: ty, h: th, r: trad, con: tcon },
      cover: [bx0, by0, bx1, by1], stats: { buildings: occ.length, tagged: nTagged, alkis: nAlkis, defaultHeight: defH, trees: nT }
    };
  }

  function inBuilding(scene, x, y) {
    const c = scene.bgrid.cell, a = scene.bgrid.get(Math.floor(x / c), Math.floor(y / c));
    if (!a) return false;
    for (const id of a) { const b = scene.occ[id]; if (x >= b.bb[0] && x <= b.bb[2] && y >= b.bb[1] && y <= b.bb[3] && pointInPoly(x, y, b.rings)) return true; }
    return false;
  }
  function inAny(list, x, y) { for (const o of list) if (x >= o.bb[0] && x <= o.bb[2] && y >= o.bb[1] && y <= o.bb[3] && pointInPoly(x, y, o.rings)) return o; return null; }

  // ---------------- candidate spots ----------------
  // Distance (m) from (px, py) along the unit direction (dx, dy) to the first building wall, or null beyond maxD.
  function wallDist(scene, px, py, dx, dy, maxD) {
    const { xy, at, cells } = wallsOf(scene), c = HCELL, qx = px + dx * maxD, qy = py + dy * maxD; let best = Infinity;
    for (let ix = Math.floor(Math.min(px, qx) / c); ix <= Math.floor(Math.max(px, qx) / c); ix++) for (let iy = Math.floor(Math.min(py, qy) / c); iy <= Math.floor(Math.max(py, qy) / c); iy++) {
      const k = cells.get(Grid.prototype.key(ix, iy)); if (k === undefined) continue;
      for (let q = 4 * at[2 * k], end = 4 * at[2 * k + 2]; q < end; q += 4) {
        const wx = xy[q] - px, wy = xy[q + 1] - py, exx = xy[q + 2] - xy[q], eyy = xy[q + 3] - xy[q + 1], den = dx * eyy - dy * exx; if (den > -1e-12 && den < 1e-12) continue;
        const t = (wx * eyy - wy * exx) / den; if (!(t > 0 && t < best)) continue;
        const u = (wx * dy - wy * dx) / den; if (u >= 0 && u <= 1) best = t;
      }
    }
    return best <= maxD ? best : null;
  }
  // Where people stand: along streets on both pavements (3 m in front of the buildings, at most 12 m from the middle of
  // the street, or 7 m where no building is near), along paths and bridges in the middle, and in parks on a grid.
  // side: the compass direction (deg) from the street's middle to the spot's pavement, NaN when not beside a street;
  // off: the spot's distance (m) from the street's middle (0 when not beside a street).
  const PATHS = new Set(['pedestrian', 'footway', 'path', 'cycleway', 'track']);
  // Where a café's tables stand: 2.5 m in front of its house, on the side where a street is near. (x, y) is the café's point,
  // usually somewhere inside the building; each way out of it is weighed by its length plus the distance from there to the
  // nearest street, so a courtyard wins only when no street is about as close. A point in the open stays where it is; null
  // when there is no way out within 45 m.
  const TABLES = 2.5;
  function terrace(scene, x, y) {
    if (!inBuilding(scene, x, y)) return { x, y, open: true };
    const segs = [], R = 90; for (const r of scene.roads) { if (r.hw !== 'pedestrian' && PATHS.has(r.hw)) continue; const p = r.pts; for (let i = 0; i + 3 < p.length; i += 2) if (Math.max(p[i], p[i + 2]) > x - R && Math.min(p[i], p[i + 2]) < x + R && Math.max(p[i + 1], p[i + 3]) > y - R && Math.min(p[i + 1], p[i + 3]) < y + R) segs.push(p[i], p[i + 1], p[i + 2], p[i + 3]); }
    const toStreet = (px, py) => { let b = 45 * 45; for (let i = 0; i < segs.length; i += 4) { const dx = segs[i + 2] - segs[i], dy = segs[i + 3] - segs[i + 1], L2 = dx * dx + dy * dy, f = L2 ? Math.max(0, Math.min(1, ((px - segs[i]) * dx + (py - segs[i + 1]) * dy) / L2)) : 0, ex = segs[i] + f * dx - px, ey = segs[i + 1] + f * dy - py, d = ex * ex + ey * ey; if (d < b) b = d; } return Math.sqrt(b); };
    let best = null, bs = Infinity;
    for (let a = 0; a < 32; a++) {
      const ux = Math.sin(a * Math.PI / 16), uy = Math.cos(a * Math.PI / 16); let t = 0.5; while (t <= 45 && inBuilding(scene, x + ux * t, y + uy * t)) t += 0.5;
      if (t > 45 || t >= bs) continue; const px = x + ux * (t + TABLES), py = y + uy * (t + TABLES); if (inBuilding(scene, px, py)) continue;
      const s = t + toStreet(px, py); if (s < bs) { bs = s; best = { x: px, y: py, open: false }; }
    }
    return best;
  }
  const cellKey = (ix, iy) => (ix + 1e6) * 2e6 + iy + 1e6; // one number for a cell of a fine grid (text would be slower)
  const candidates = (scene, cx, cy, radius, spacing, maxN) => run(candidateSteps(scene, cx, cy, radius, spacing, maxN));
  function* candidateSteps(scene, cx, cy, radius, spacing, maxN) {
    maxN = maxN || 6000;
    const xs = [], ys = [], type = [], name = [], side = [], offs = [], dirs = [];
    const seen = new Set(), q = spacing * 0.6;
    const add = (x, y, t, nm, sd, of, dr) => {
      const dx = x - cx, dy = y - cy; if (dx * dx + dy * dy > radius * radius) return;
      const qq = sd >= 0 ? 4 : q, k = 2 * cellKey(Math.round(x / qq), Math.round(y / qq)) + (sd >= 0 ? 1 : 0); if (seen.has(k)) return; // pavements on a finer grid, so both sides of a narrow street stay
      if (inBuilding(scene, x, y)) return;
      seen.add(k); xs.push(x); ys.push(y); type.push(t); name.push(nm); side.push(sd >= 0 ? sd : NaN); offs.push(of || 0); dirs.push(dr >= 0 ? dr : NaN);
    };
    // the carriageways nearby, on a 20 m grid: a pavement spot that would stand in the middle of another road (a side
    // street's spot inside the junction) is left out. A road with the same name is no other road: one street is often
    // several ways end to end, and a narrow street's pavement spot by the join would otherwise count as on the next one
    const RG = 20, rgrid = new Map(), roads = scene.roads;
    for (let ri = 0; ri < roads.length; ri++) { const r = roads[ri]; if (!(ri & 255)) yield; if (r.bridge || PATHS.has(r.hw)) continue; const p = r.pts; for (let i = 0; i + 3 < p.length; i += 2) {
      const x0 = Math.min(p[i], p[i + 2]) - 5, x1 = Math.max(p[i], p[i + 2]) + 5, y0 = Math.min(p[i + 1], p[i + 3]) - 5, y1 = Math.max(p[i + 1], p[i + 3]) + 5;
      if (x0 > cx + radius + 30 || x1 < cx - radius - 30 || y0 > cy + radius + 30 || y1 < cy - radius - 30) continue;
      for (let gx = Math.floor(x0 / RG); gx <= Math.floor(x1 / RG); gx++) for (let gy = Math.floor(y0 / RG); gy <= Math.floor(y1 / RG); gy++) { const k = cellKey(gx, gy); let l = rgrid.get(k); if (!l) rgrid.set(k, l = []); l.push(ri, i); }
    } }
    const onOtherRoad = (x, y, own) => { const l = rgrid.get(cellKey(Math.floor(x / RG), Math.floor(y / RG))); if (!l) return false;
      for (let q = 0; q < l.length; q += 2) { const o = roads[l[q]]; if (l[q] === own || (o.name && o.name === roads[own].name)) continue; const p = o.pts, i = l[q + 1], ax = p[i], ay = p[i + 1], dx = p[i + 2] - ax, dy = p[i + 3] - ay, L2 = dx * dx + dy * dy || 1;
        const f = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)), ex = ax + f * dx - x, ey = ay + f * dy - y; if (ex * ex + ey * ey < 25) return true; }
      return false; };
    for (let ri = 0; ri < roads.length; ri++) {
      if (!(ri & 15)) yield; const r = roads[ri], p = r.pts, mid = r.bridge || PATHS.has(r.hw), tp = r.bridge ? 2 : PATHS.has(r.hw) ? 3 : 0; let carry = 0;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const x1 = p[i], y1 = p[i + 1], x2 = p[i + 2], y2 = p[i + 3], L = Math.hypot(x2 - x1, y2 - y1);
        if (L === 0) continue;
        if (Math.min(x1, x2) > cx + radius + 15 || Math.max(x1, x2) < cx - radius - 15 || Math.min(y1, y2) > cy + radius + 15 || Math.max(y1, y2) < cy - radius - 15) { carry = 0; continue; }
        const ux = (x2 - x1) / L, uy = (y2 - y1) / L, dr = (Math.atan2(ux, uy) * DEG + 360) % 180; // the way's direction, 0–180°
        let d = carry;
        while (d <= L) {
          const x = x1 + (x2 - x1) * d / L, y = y1 + (y2 - y1) * d / L;
          if (mid) add(x, y, tp, r.name, -1, 0, dr);
          else for (const s of [1, -1]) { // left and right of the street
            const nx = -uy * s, ny = ux * s, w = wallDist(scene, x, y, nx, ny, 40), off = w == null ? 7 : Math.min(12, Math.max(1.5, w - 3)), sx = x + nx * off, sy = y + ny * off;
            if (!inAny(scene.waters, sx, sy) && !onOtherRoad(sx, sy, ri)) add(sx, sy, 0, r.name, (Math.atan2(nx, ny) * DEG + 360) % 360, off, dr);
          }
          d += spacing;
        }
        carry = d - L;
      }
    }
    // open areas (parks, squares): grid, adaptively coarsened
    let sg = spacing * 1.5;
    for (let attempt = 0; attempt < 6; attempt++) {
      let cnt = 0;
      for (const g of scene.greens) {
        if (g.bb[0] > cx + radius || g.bb[2] < cx - radius || g.bb[1] > cy + radius || g.bb[3] < cy - radius) continue;
        const x0 = Math.max(g.bb[0], cx - radius), x1 = Math.min(g.bb[2], cx + radius), y0 = Math.max(g.bb[1], cy - radius), y1 = Math.min(g.bb[3], cy + radius);
        for (let x = Math.ceil(x0 / sg) * sg; x <= x1; x += sg) { yield; for (let y = Math.ceil(y0 / sg) * sg; y <= y1; y += sg) if (pointInPoly(x, y, g.rings)) cnt++; }
      }
      if (cnt <= 1500) break; sg *= 1.4;
    }
    for (const g of scene.greens) {
      if (g.bb[0] > cx + radius || g.bb[2] < cx - radius || g.bb[1] > cy + radius || g.bb[3] < cy - radius) continue;
      const x0 = Math.max(g.bb[0], cx - radius), x1 = Math.min(g.bb[2], cx + radius), y0 = Math.max(g.bb[1], cy - radius), y1 = Math.min(g.bb[3], cy + radius);
      for (let x = Math.ceil(x0 / sg) * sg; x <= x1; x += sg) { yield; for (let y = Math.ceil(y0 / sg) * sg; y <= y1; y += sg) if (pointInPoly(x, y, g.rings) && !inAny(scene.waters, x, y)) add(x, y, 1, g.name, -1, sg); } // off: the grid's spacing, for the map
    }
    let N = xs.length;
    if (N > maxN) { // thin out deterministically
      const step = N / maxN, keep = [];
      for (let i = 0; i < maxN; i++) keep.push(Math.floor(i * step));
      return { n: keep.length, x: Float64Array.from(keep.map((i) => xs[i])), y: Float64Array.from(keep.map((i) => ys[i])), type: Uint8Array.from(keep.map((i) => type[i])), name: keep.map((i) => name[i]), side: Float32Array.from(keep.map((i) => side[i])), off: Float32Array.from(keep.map((i) => offs[i])), dir: Float32Array.from(keep.map((i) => dirs[i])), thinned: true };
    }
    return { n: N, x: Float64Array.from(xs), y: Float64Array.from(ys), type: Uint8Array.from(type), name, side: Float32Array.from(side), off: Float32Array.from(offs), dir: Float32Array.from(dirs), thinned: false };
  }

  // ---------------- horizon ----------------
  // Grid cells within reach, nearest first (cached per reach and cell size): near walls are measured first, so the
  // skyline they make lets far walls and trees that cannot rise above it be skipped cheaply.
  const CELLS = new Map();
  function cellsByDistance(Rh, c) {
    const key = Rh + '/' + c; let o = CELLS.get(key); if (o) return o;
    const n = Math.ceil(Rh / c) + 1, a = [];
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const d = Math.max(0, Math.hypot(Math.max(0, Math.abs(i) - 1), Math.max(0, Math.abs(j) - 1)) * c); if (d <= Rh) a.push([d, i, j]); }
    a.sort((p, q) => p[0] - q[0]); o = a; CELLS.set(key, o); return o;
  }
  // The walls sorted by grid cell for horizonAt, each with its numbers next to it in memory (worked out once per scene).
  // Per cell: first the walls that lie in it alone, the tallest first, so that the rest can be passed over at once when one
  // is hidden; then those that reach into other cells too, each with its number, to be measured once.
  const HCELL = 100;
  const wallsOf = (scene) => scene.walls || run(wallSteps(scene));
  function* wallSteps(scene) {
    const { ex1, ey1, ex2, ey2, eh } = scene, n = ex1.length, c = HCELL, cells = new Map(), K = Grid.prototype.key, size = []; // size: per cell, how many of the first and of the second kind
    const cell = (ix, iy) => { const k = K(ix, iy); let i = cells.get(k); if (i === undefined) { cells.set(k, i = cells.size); size.push(0, 0); } return i; };
    const home = new Int32Array(n), xs = new Int32Array(4 * n); // the wall's only cell, or -1 and the cells it reaches from and to
    for (let i = 0; i < n; i++) {
      if (!(i & 8191)) yield; const x0 = Math.floor(Math.min(ex1[i], ex2[i]) / c), x1 = Math.floor(Math.max(ex1[i], ex2[i]) / c), y0 = Math.floor(Math.min(ey1[i], ey2[i]) / c), y1 = Math.floor(Math.max(ey1[i], ey2[i]) / c);
      if (x0 === x1 && y0 === y1) size[2 * (home[i] = cell(x0, y0))]++;
      else { home[i] = -1; xs[4 * i] = x0; xs[4 * i + 1] = x1; xs[4 * i + 2] = y0; xs[4 * i + 3] = y1; for (let ix = x0; ix <= x1; ix++) for (let iy = y0; iy <= y1; iy++) size[2 * cell(ix, iy) + 1]++; }
    }
    const at = new Int32Array(size.length + 1); for (let k = 0; k < size.length; k++) at[k + 1] = at[k] + size[k];
    const m = at[size.length], next = at.slice(), xy = new Float64Array(4 * m), h = new Float32Array(m), id = new Int32Array(m);
    const put = (k, i) => { const q = next[k]++; xy[4 * q] = ex1[i]; xy[4 * q + 1] = ey1[i]; xy[4 * q + 2] = ex2[i]; xy[4 * q + 3] = ey2[i]; h[q] = eh[i]; id[q] = i; };
    const runs = []; for (let i = 0; i < n; i++) if (!i || eh[i] !== eh[i - 1]) runs.push(i); // a building's walls follow each other: whole buildings are put in order of height
    const to = new Map(runs.map((i, r) => [i, r + 1 < runs.length ? runs[r + 1] : n])); yield; runs.sort((p, q) => eh[q] - eh[p]); let z = 0;
    for (const r of runs) { if (!(++z & 1023)) yield; for (let i = r, end = to.get(r); i < end; i++) {
      if (home[i] >= 0) put(2 * home[i], i); else for (let ix = xs[4 * i]; ix <= xs[4 * i + 1]; ix++) for (let iy = xs[4 * i + 2]; iy <= xs[4 * i + 3]; iy++) put(2 * cell(ix, iy) + 1, i);
    } }
    return (scene.walls = { n, xy, h, id, at, keys: Float64Array.from(cells.keys()), cells, stamp: new Uint32Array(n), stampId: 0 });
  }
  // which eighth of the compass (0: N–NE, 1: NE–E, … 7: NW–N) the direction (x east, y north) lies in, without trigonometry
  const octant = (x, y) => (x >= 0 ? (y > 0 ? (x < y ? 0 : 1) : (x >= -y ? 2 : 3)) : (y < 0 ? (-x < -y ? 4 : 5) : (-x >= y ? 6 : 7)));
  // distance from the origin to the segment (x1, y1)–(x2, y2)
  const segDist = (x1, y1, x2, y2) => { const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy, f = L2 ? Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / L2)) : 0, qx = x1 + f * dx, qy = y1 + f * dy; return Math.sqrt(qx * qx + qy * qy); };
  // the direction (x east, y north) in bins, 0 to 720: within 0.02 of a bin, several times quicker than Math.atan2
  function roughBin(x, y) {
    const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y, big = ax > ay, r = big ? ay / ax : ax / ay, s = r * r;
    let a = r * (0.99997726 + s * (-0.33262347 + s * (0.19354346 + s * (-0.11643287 + s * (0.05265332 - s * 0.01172120))))) * ROUGH;
    if (big) a = NB / 4 - a; if (y < 0) a = NB / 2 - a; return x < 0 ? NB - a : a;
  }
  // the lowest slope of a skyline towards (x, y), over a circle there with the sine of its angular radius given
  function lowest(S, x, y, sin) {
    const b = roughBin(x, y), w = Math.asin(sin) * ROUGH + 1.1; let m = Infinity;
    for (let j = Math.floor(b - w), j1 = Math.floor(b + w); j <= j1; j++) { const v = S[j < 0 ? j + NB : j >= NB ? j - NB : j]; if (v < m) { m = v; if (!v) break; } }
    return m;
  }
  const ROUGH = DEG / BIN, OCT_LOW = new Float64Array(8), SLOPE = new Float64Array(NB);
  const BSIN = new Float64Array(NB), BCOS = new Float64Array(NB); for (let b = 0; b < NB; b++) { BSIN[b] = Math.sin((b + 0.5) * BIN * RAD); BCOS[b] = Math.cos((b + 0.5) * BIN * RAD); } // the middle of each bin
  // Writes max elevation angle (deg) of any building edge for each azimuth bin into out[off .. off+NB). Worked out as
  // slopes (height over distance), which need no trigonometry to compare; they become angles at the end.
  function horizonAt(scene, px, py, eyeH, Rh, out, off) {
    const W = wallsOf(scene), { xy, h, id, at, cells: index, stamp } = W, sid = ++W.stampId, c = HCELL, cx = Math.floor(px / c), cy = Math.floor(py / c), S = SLOPE.fill(0);
    const Rh2 = Rh * Rh, cells = cellsByDistance(Rh, c), half = c / 2, round = c * Math.SQRT1_2 + 1e-6;
    const oct = OCT_LOW.fill(0); let lastD = -1; // the lowest skyline so far in each eighth of the compass
    for (let ci = 0; ci < cells.length; ci++) {
      const cd = cells[ci];
      if (cd[0] > lastD + c) { // refreshed every cell of distance
        for (let o = 0; o < 8; o++) { let m = Infinity; for (let i = o * NB / 8; i < (o + 1) * NB / 8; i++) if (S[i] < m) m = S[i]; oct[o] = m; }
        lastD = cd[0];
      }
      const k = index.get(Grid.prototype.key(cx + cd[1], cy + cd[2])); if (k === undefined) continue;
      let q = at[2 * k]; const mid = at[2 * k + 1], end = at[2 * k + 2];
      // the cell's own walls up to this height are hidden: below the skyline everywhere the cell spans (the circle around it)
      let low = eyeH;
      const mx = (cx + cd[1]) * c + half - px, my = (cy + cd[2]) * c + half - py, dc = Math.sqrt(mx * mx + my * my);
      if (dc > 1.5 * round && q < mid) {
        low = eyeH + lowest(S, mx, my, round / dc) * (dc - round) * (1 - 1e-6);
      }
      for (; q < end; q++) {
        if (q >= mid) { const i = id[q]; if (stamp[i] === sid || h[q] <= eyeH) continue; stamp[i] = sid; } else if (h[q] <= low) { q = mid - 1; continue; }
        const ehh = h[q] - eyeH;
        const x1 = xy[4 * q] - px, y1 = xy[4 * q + 1] - py, x2 = xy[4 * q + 2] - px, y2 = xy[4 * q + 3] - py;
        const exx = x2 - x1, eyy = y2 - y1, num = x1 * eyy - y1 * exx;
        if (num >= 0) continue;                                 // faces away (observer on the solid side)
        if (x1 * x1 + y1 * y1 > Rh2 && x2 * x2 + y2 * y2 > Rh2) continue;
        const oa = octant(x1, y1), ob = octant(x2, y2), od = (ob - oa + 8) % 8, near = segDist(x1, y1, x2, y2), t0 = ehh / (near > 0.3 ? near : 0.3);
        if (od <= 1 || od === 7) { // within one or two neighbouring eighths: hidden if below their skyline, or below it everywhere it spans
          if (t0 <= oct[oa] && t0 <= oct[ob]) continue;
          let r0 = roughBin(x1, y1), r1 = roughBin(x2, y2); if (r1 < r0) { const r = r0; r0 = r1; r1 = r; } if (r1 - r0 > NB / 2) { const r = r0; r0 = r1; r1 = r + NB; }
          if (r1 - r0 < 24) { let hid = true; for (let j = Math.floor(r0 - 0.1), j1 = Math.floor(r1 + 0.1); j <= j1; j++) if (S[j < 0 ? j + NB : j >= NB ? j - NB : j] < t0) { hid = false; break; } if (hid) continue; }
        }
        let a1 = Math.atan2(x1, y1) * DEG, a2 = Math.atan2(x2, y2) * DEG;
        let diff = a2 - a1; if (diff > 180) diff -= 360; else if (diff < -180) diff += 360;
        const wdt = Math.abs(diff); if (wdt < 1e-7 || wdt > 179.9) continue;
        let lo = diff > 0 ? a1 : a2; if (lo < 0) lo += 360;   // start azimuth in [0,360)
        const hi = lo + wdt, b0 = Math.floor(lo / BIN), b1 = Math.floor(hi / BIN);
        for (let b = b0; b <= b1; b++) {
          const u = (b + 0.5) * BIN, bi = b % NB; let dx = BSIN[bi], dy = BCOS[bi];
          if (u < lo || u > hi) { const ur = (u < lo ? lo : hi) * RAD; dx = Math.sin(ur); dy = Math.cos(ur); } // the bin's middle, or the wall's end nearest to it
          const den = dx * eyy - dy * exx; if (den > -1e-12 && den < 1e-12) continue;
          let t = num / den; if (t < 0.3) t = 0.3;
          const sl = ehh / t; if (sl > S[bi]) S[bi] = sl;
        }
      }
    }
    for (let i = 0; i < NB; i++) out[off + i] = Math.atan(S[i]) * DEG;
  }

  // The trees sorted by grid cell in the same way, with the widest crown of each cell.
  const crownsOf = (scene) => scene.trees.crowns || run(crownSteps(scene));
  function* crownSteps(scene) {
    const T = scene.trees, c = HCELL, cells = new Map(), lists = [], K = Grid.prototype.key;
    for (let i = 0; i < T.n; i++) { if (!(i & 4095)) yield; const k = K(Math.floor(T.x[i] / c), Math.floor(T.y[i] / c)); let q = cells.get(k); if (q === undefined) { cells.set(k, q = lists.length); lists.push([]); } lists[q].push(i); }
    const at = new Int32Array(lists.length + 1), wide = new Float32Array(lists.length), xy = new Float64Array(2 * T.n), h = new Float32Array(T.n), r = new Float32Array(T.n), con = new Uint8Array(T.n); let q = 0;
    for (let k = 0; k < lists.length; k++) { const l = lists[k]; if (!(k & 31)) yield; at[k] = q; l.sort((a, b) => T.h[b] - T.h[a]); for (const i of l) { xy[2 * q] = T.x[i]; xy[2 * q + 1] = T.y[i]; h[q] = T.h[i]; r[q] = T.r[i]; con[q++] = T.con[i]; if (T.r[i] > wide[k]) wide[k] = T.r[i]; } } at[lists.length] = q;
    return (T.crowns = { n: T.n, xy, h, r, con, at, wide, keys: Float64Array.from(cells.keys()), cells });
  }
  const LEAF = new Float64Array(NB), BARE = new Float64Array(NB);
  // Adds trees to two horizons that already hold the buildings: conifers go into both, deciduous trees only into outLeaf
  // (the in-leaf horizon). Nearest cells first, in slopes, and skipping what the skyline already hides, as in horizonAt.
  function treesAt(scene, px, py, eyeH, Rh, outBare, outLeaf, off) {
    if (!scene.trees || !scene.trees.n) return;
    const { xy, h, r: crown, con, at, wide, cells: index } = crownsOf(scene), c = HCELL, Rh2 = Rh * Rh, cx = Math.floor(px / c), cy = Math.floor(py / c), cells = cellsByDistance(Rh, c), half = c / 2, round = c * Math.SQRT1_2 + 1e-6;
    const L = LEAF, B = BARE; for (let i = 0; i < NB; i++) { L[i] = Math.tan(outLeaf[off + i] * RAD); B[i] = Math.tan(outBare[off + i] * RAD); }
    for (let ci = 0; ci < cells.length; ci++) {
      const cd = cells[ci], k = index.get(Grid.prototype.key(cx + cd[1], cy + cd[2])); if (k === undefined) continue;
      const mx = (cx + cd[1]) * c + half - px, my = (cy + cd[2]) * c + half - py, dc = Math.sqrt(mx * mx + my * my), R = round + wide[k];
      let low = eyeH; if (dc > 1.5 * R) low = eyeH + lowest(B, mx, my, R / dc) * (dc - R) * (1 - 1e-6); // trees up to this height are below both skylines (the bare one is the lower)
      for (let q = at[k], end = at[k + 1]; q < end && h[q] > low; q++) {
        const hh = h[q] - eyeH;
        const dx = xy[2 * q] - px, dy = xy[2 * q + 1] - py, d2 = dx * dx + dy * dy; if (d2 > Rh2) continue;
        const d = Math.sqrt(d2), r = crown[q], cf = con[q];
        let b0, b1, sl;
        if (d <= r) { b0 = 0; b1 = NB - 1; sl = hh / Math.max(0.5, r - d); } // standing under the crown
        else {
          sl = hh / Math.max(0.5, d - r);
          if (d > 1.5 * r) { // hidden everywhere it spans? (its half-width in bins: asin x is at most 1.1 x up to 2/3)
            const F = cf ? B : L, b = roughBin(dx, dy), w = 1.1 * r / d * ROUGH + 0.1; let hid = true;
            for (let j = Math.floor(b - w), j1 = Math.floor(b + w); j <= j1; j++) if (F[j < 0 ? j + NB : j >= NB ? j - NB : j] < sl) { hid = false; break; }
            if (hid) continue;
          }
          const az = Math.atan2(dx, dy) * DEG, hw = Math.asin(r / d) * DEG; b0 = Math.floor((az - hw) / BIN); b1 = Math.floor((az + hw) / BIN);
        }
        for (let b = b0; b <= b1; b++) {
          const bi = ((b % NB) + NB) % NB;
          if (sl > L[bi]) { L[bi] = sl; outLeaf[off + bi] = Math.max(outLeaf[off + bi], Math.atan(sl) * DEG); }
          if (cf && sl > B[bi]) { B[bi] = sl; outBare[off + bi] = Math.max(outBare[off + bi], Math.atan(sl) * DEG); }
        }
      }
    }
  }

  function maxHorizon(hor, off, az) { // largest horizon angle across the moon disc (+-0.27 deg)
    let i0 = Math.floor((az - 0.27) / BIN), i1 = Math.floor((az + 0.27) / BIN), m = 0;
    for (let i = i0; i <= i1; i++) { const v = hor[off + ((i % NB) + NB) % NB]; if (v > m) m = v; }
    return m;
  }

  // ---------------- track ----------------
  // body: 'moon' (default) or 'sun'; salt is always the sun's altitude
  function makeTrack(Astro, startMs, endMs, stepMin, lat, lon, body) {
    const n = Math.floor((endMs - startMs) / (stepMin * 60000)) + 1;
    const t = new Float64Array(n), alt = new Float32Array(n), az = new Float32Array(n), salt = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const ms = startMs + i * stepMin * 60000; t[i] = ms;
      const sp = Astro.sunPos(ms, lat, lon), m = body === 'sun' ? sp : Astro.moonPos(ms, lat, lon); alt[i] = m.alt; az[i] = m.az;
      salt[i] = sp.alt;
    }
    return { n, t, alt, az, salt, stepMin };
  }

  // What visibility needs of each step, found once and not once per spot: whether it counts (active: a dark sky), the
  // clearance while the body is down (base), the steps when it is up, and the bins under its disc (two or three, the same
  // as maxHorizon's: b1 is the middle one, or the first again).
  function steps(track, darkOnly, disc) {
    const S = track.n, active = new Uint8Array(S), b0 = new Int32Array(S), b1 = new Int32Array(S), b2 = new Int32Array(S), base = new Float32Array(S), up = [];
    for (let k = 0; k < S; k++) {
      active[k] = (!darkOnly || track.salt[k] < -6) ? 1 : 0; base[k] = track.alt[k] - disc; if (track.alt[k] > disc) up.push(k);
      const i0 = Math.floor((track.az[k] - 0.27) / BIN), i1 = Math.floor((track.az[k] + 0.27) / BIN), w = (i) => ((i % NB) + NB) % NB; b0[k] = w(i0); b1[k] = w(i1 - i0 === 2 ? i0 + 1 : i0); b2[k] = w(i1);
    }
    return { active, b0, b1, b2, base, up: Int32Array.from(up) };
  }
  // visibility of each candidate over the track.
  // clr[i*S+k] = (alt - disc) - horizon  (> 0: clear; disc 0.27 = the whole moon clears it, 0 = the sun's centre does;
  // while it is below the horizon, just alt - disc: still <= 0, without looking at the skyline)
  function visibility(track, cand, hor, darkOnly, disc) {
    if (disc == null) disc = 0.27;
    const S = track.n, N = cand.n, { active, b0, b1, b2, base, up } = steps(track, darkOnly, disc), nUp = up.length;
    const clr = new Float32Array(N * S);
    const mins = new Float32Array(N), longest = new Float32Array(N), first = new Int32Array(N), last = new Int32Array(N), alt = track.alt;
    for (let i = 0; i < N; i++) {
      let run = 0, best = 0, tot = 0, prev = -2, f = -1, l = -1; const off = i * NB, row = i * S;
      clr.set(base, row); // below the horizon no skyline can matter: the clearance is then just its height (<= 0)
      for (let q = 0; q < nUp; q++) {
        const k = up[q], v0 = hor[off + b0[k]], v1 = hor[off + b1[k]], v2 = hor[off + b2[k]]; let h = v0 > v1 ? v0 : v1; if (v2 > h) h = v2; if (h < 0) h = 0;
        const cl = (alt[k] - disc) - h; clr[row + k] = cl;
        if (cl > 0 && active[k]) { tot++; run = prev === k - 1 ? run + 1 : 1; prev = k; if (run > best) best = run; if (f < 0) f = k; l = k; }
      }
      first[i] = f; last[i] = l; mins[i] = tot * track.stepMin; longest[i] = best * track.stepMin;
    }
    return { clr, mins, longest, first, last, active, S };
  }
  // Only each spot's minutes, the same as visibility gives (for the coming nights: no clearances to store).
  function visibleMins(track, cand, hor, darkOnly, disc) {
    const N = cand.n, { active, b0, b1, b2, up } = steps(track, darkOnly, disc), ks = up.filter((k) => active[k]), n = ks.length, mins = new Float32Array(N);
    const need = Float64Array.from(ks, (k) => track.alt[k] - disc), c0 = ks.map((k) => b0[k]), c1 = ks.map((k) => b1[k]), c2 = ks.map((k) => b2[k]);
    for (let i = 0; i < N; i++) {
      let tot = 0; const off = i * NB;
      for (let q = 0; q < n; q++) { const a = need[q]; if (hor[off + c0[q]] < a && hor[off + c1[q]] < a && hor[off + c2[q]] < a) tot++; }
      mins[i] = tot * track.stepMin;
    }
    return mins;
  }

  // A scene's walls and trees as flat typed arrays (wallsOf, crownsOf), so it can be copied to a Web Worker cheaply;
  // unpackScene there gives horizonAt and treesAt what they read, and the results are the same.
  function* indexSteps(sc) { if (!sc.walls) yield* wallSteps(sc); if (!sc.trees.crowns) yield* crownSteps(sc); } // what packScene needs, ahead of it
  function packScene(sc) {
    const plain = (o) => { const c = Object.assign({}, o); delete c.cells; delete c.stamp; return c; };
    return { walls: plain(wallsOf(sc)), trees: { n: sc.trees.n, crowns: plain(crownsOf(sc)) } };
  }
  function unpackScene(p) {
    const cells = (o) => { const m = new Map(); o.keys.forEach((k, i) => m.set(k, i)); return m; };
    return { walls: Object.assign({}, p.walls, { cells: cells(p.walls), stamp: new Uint32Array(p.walls.n), stampId: 0 }), trees: { n: p.trees.n, crowns: Object.assign({}, p.trees.crowns, { cells: cells(p.trees.crowns) }) } };
  }

  function windows(track, clrRow, S, activeArr) { // list of [startIdx, endIdx] visible runs
    const w = []; let s = -1;
    for (let k = 0; k < S; k++) {
      const ok = clrRow[k] > 0 && activeArr[k];
      if (ok && s < 0) s = k; if ((!ok || k === S - 1) && s >= 0) { w.push([s, ok ? k : k - 1]); s = -1; }
    }
    return w;
  }

  // ---------------- sun along a street ----------------
  // Direction (deg from north, 0–180) of the road nearest to (x, y) within 25 m, and its name; null if none.
  // With a name, a road of that name is preferred (at a junction, a pavement belongs to its own street).
  function streetAt(scene, x, y, name) {
    if (name) { const own = streetAt({ roads: scene.roads.filter((r) => r.name === name) }, x, y); if (own) return own; }
    let best = null, bd = 25 * 25;
    for (const r of scene.roads) {
      const p = r.pts;
      for (let k = 0; k + 3 < p.length; k += 2) {
        const ax = p[k], ay = p[k + 1], dx = p[k + 2] - ax, dy = p[k + 3] - ay, L2 = dx * dx + dy * dy; if (L2 < 25) continue;
        const f = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)), qx = ax + f * dx - x, qy = ay + f * dy - y, d = qx * qx + qy * qy;
        if (d < bd) { bd = d; best = { bearing: (Math.atan2(dx, dy) * DEG + 360) % 180, name: r.name }; }
      }
    }
    return best;
  }
  // The days, from day0 (ms, Berlin midnight) on, when the sun crosses the street's line low over the skyline, so it
  // shines down the street: its altitude at that azimuth is 0.3–6° above horizonAt(az) (in degrees).
  // -> [{ set: bool, first, last, best }] runs of days; best = { t, alt } on the middle day of the run.
  function sunAlignments(Astro, lat, lon, bearing, horizonAt, day0, days) {
    const hits = []; // { j, set, t, alt }
    const w180 = (a) => ((a % 360) + 540) % 360 - 180;
    for (let j = 0; j < days; j++) {
      let prev = null;
      for (let t = day0 + j * 86400000 + 3 * 3600000; t <= day0 + j * 86400000 + 23 * 3600000; t += 600000) {
        const p = Astro.sunPos(t, lat, lon);
        if (prev && Math.max(p.alt, prev.alt) > -1) for (const b of [bearing, bearing + 180]) {
          const d0 = w180(prev.az - b), d1 = w180(p.az - b);
          // the sun's azimuth passes the street's direction b: rightwards in the north, leftwards in the south, either in the tropics
          if (((d0 <= 0 && d1 > 0) || (d0 >= 0 && d1 < 0)) && Math.abs(d1 - d0) < 30) {
            const f = -d0 / (d1 - d0), alt = prev.alt + f * (p.alt - prev.alt), h = horizonAt(b % 360);
            if (alt > h + 0.3 && alt < Math.max(h, 0) + 6) hits.push({ j, set: (b % 360) > 180, t: prev.t + f * (t - prev.t), alt });
          }
        }
        prev = { t, az: p.az, alt: p.alt };
      }
    }
    const runs = [];
    for (const set of [false, true]) {
      const hs = hits.filter((h) => h.set === set);
      for (let k = 0; k < hs.length;) { let e = k; while (e + 1 < hs.length && hs[e + 1].j - hs[e].j <= 2) e++; runs.push({ set, first: hs[k].j, last: hs[e].j, best: hs[(k + e) >> 1] }); k = e + 1; }
    }
    return runs.sort((a, b) => a.first - b.first);
  }

  // ---------------- demo scene (synthetic, NOT real Berlin) ----------------
  function demoFeatures(lat0, lon0) {
    const ky = 6371008.8 * RAD, kx = ky * Math.cos(lat0 * RAD);
    const ll = (x, y) => [lat0 + y / ky, lon0 + x / kx];
    const rect = (x0, y0, x1, y1) => [ll(x0, y0), ll(x1, y0), ll(x1, y1), ll(x0, y1), ll(x0, y0)];
    const f = [];
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = -5; i <= 4; i++) for (let j = -5; j <= 3; j++) {
      const x0 = i * 120, y0 = j * 100;
      if (i === 0 && j === 0) { f.push({ c: 'green', t: { name: 'Demo park' }, rings: [{ pts: rect(x0, y0, x0 + 100, y0 + 80), inner: false }] }); continue; }
      if (j === -4) continue; // river band
      const h = 16 + Math.round(rnd() * 8);
      const tags = rnd() < 0.6 ? { building: 'yes', 'building:levels': String(Math.round((h - 1.5) / 3.2)) } : { building: 'yes' };
      f.push({ c: 'building', t: tags, rings: [{ pts: rect(x0, y0, x0 + 100, y0 + 80), inner: false }, { pts: rect(x0 + 14, y0 + 14, x0 + 86, y0 + 66), inner: true }] });
    }
    f.push({ c: 'building', t: { building: 'yes', height: '80', name: 'Demo tower' }, rings: [{ pts: rect(130, 120, 150, 140), inner: false }] });
    f.push({ c: 'water', t: { natural: 'water' }, rings: [{ pts: rect(-640, -390, 520, -330), inner: false }] });
    for (let i = -5; i <= 5; i++) f.push({ c: 'road', t: { highway: 'residential', name: 'Demo Strasse ' + (i + 6), bridge: i === 1 ? 'yes' : undefined }, rings: [{ pts: [ll(i * 120 - 10, -520), ll(i * 120 - 10, 330)], inner: false }] });
    for (let j = -5; j <= 3; j++) f.push({ c: 'road', t: { highway: 'residential', name: 'Demo Allee ' + (j + 6) }, rings: [{ pts: [ll(-640, j * 100 - 10), ll(520, j * 100 - 10)], inner: false }] });
    return f;
  }

  return { NB, BIN, run, setZone, zone, localParts, localToUTC, fmtHM, fmtDate, classify, featuresFromAny, featuresFromOverpass, featuresFromGeoJSON, overpassQuery, berlinUrls, alkisFromGeoJSON, treesFromGeoJSON, dataFromAny, inLeaf, buildScene, buildSteps, indexSteps, candidateSteps, inBuilding, candidates, horizonAt, treesAt, maxHorizon, makeTrack, visibility, visibleMins, packScene, unpackScene, windows, demoFeatures, pointInPoly, streetAt, sunAlignments, heightOf, levelsToH, wallDist, terrace };
})();

