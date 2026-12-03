// The download packs and the outlines on the overview map, shared by overview.js and packs.js: Berlin's twelve districts
// (Bezirke), and around the city Potsdam and the counties (Kreise) that the region reaches into, each named after its
// towns. Read from raw/districts.json (osm_split.py).
const fs = require('fs'), path = require('path');
const BEZIRKE = ['Charlottenburg-Wilmersdorf', 'Friedrichshain-Kreuzberg', 'Lichtenberg', 'Marzahn-Hellersdorf', 'Mitte', 'Neukölln', 'Pankow', 'Reinickendorf', 'Spandau', 'Steglitz-Zehlendorf', 'Tempelhof-Schöneberg', 'Treptow-Köpenick'];
const KREISE = ['Potsdam', 'Potsdam-Mittelmark', 'Havelland', 'Oberhavel', 'Barnim', 'Märkisch-Oderland', 'Oder-Spree', 'Dahme-Spreewald', 'Teltow-Fläming'];
const slug = (s) => s.toLowerCase().replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ä/g, 'ae').replace(/ß/g, 'ss').replace(/[^a-z]+/g, '-');
const inRing = (la, lo, r) => { let ins = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ai, bi] = r[i], [aj, bj] = r[j]; if ((ai > la) !== (aj > la) && lo < (bj - bi) * (la - ai) / (aj - ai) + bi) ins = !ins; } return ins; };
const inArea = (d, la, lo) => d.rings.some((r) => inRing(la, lo, r));
function load(raw) {
  const D = JSON.parse(fs.readFileSync(path.join(raw || path.join(__dirname, 'raw'), 'districts.json')));
  const berlin = D.find((d) => d.name === 'Berlin' && d.level === 4), mid = (d) => { const r = d.rings[0]; let a = 0, b = 0; for (const p of r) { a += p[0]; b += p[1]; } return [a / r.length, b / r.length]; }; // average corner: well inside Berlin for a district
  const bezirke = BEZIRKE.map((n) => D.find((d) => d.level === 9 && d.name === n && inArea(berlin, ...mid(d))));
  const kreise = KREISE.map((n) => D.find((d) => d.level === 6 && d.name === n));
  if (bezirke.some((d) => !d) || kreise.some((d) => !d)) throw new Error('missing outlines: ' + BEZIRKE.concat(KREISE).filter((n, i) => !(i < 12 ? bezirke[i] : kreise[i - 12])).join(', '));
  const towns = D.filter((d) => d.level === 8 && !inArea(berlin, ...mid(d)));
  return { berlin, bezirke, kreise, towns, packOf: (la, lo) => { const k = kreise.find((d) => inArea(d, la, lo)); return k ? slug(k.name) : null; } };
}
module.exports = { BEZIRKE, KREISE, slug, inRing, inArea, load };
