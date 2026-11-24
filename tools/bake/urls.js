// writes raw/u_<block>.txt (building register, street trees, park trees) for every OSM block that osm_split.py produced
const fs = require('fs'), path = require('path'), { Core } = require('../load.js');
const G = JSON.parse(fs.readFileSync(path.join(__dirname, 'grid.json'))), RAW = path.join(__dirname, 'raw'), B = G.block;
const keys = fs.readdirSync(RAW).filter((f) => /^osm_\d+_\d+\.json$/.test(f)).map((f) => f.slice(4, -5)).sort();
for (const k of keys) {
  const [bi, bj] = k.split('_').map(Number), s = G.s0 + bi * B * G.dlat, w = G.w0 + bj * B * G.dlon, u = Core.berlinUrls(s, w, s + B * G.dlat, w + B * G.dlon);
  fs.writeFileSync(path.join(RAW, 'u_' + k + '.txt'), [u.alkis, u.street, u.park].join('\n') + '\n');
}
fs.writeFileSync(path.join(__dirname, 'blocks.txt'), keys.join(' ') + '\n');
console.log(keys.length, 'blocks');
