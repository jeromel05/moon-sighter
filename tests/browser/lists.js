// The lists under the map: best spots, the whole-night view, picking another night, Settings with the districts.
const L = require('./lib');
module.exports = [
  ...L.ready, ...L.search,
  { eval: "[...document.querySelectorAll('#top .it b')].map((b) => b.textContent)", label: 'best spots', expect: (v) => (v.length >= 1 && v.every((n) => n.length > 2)) || 'names: ' + v },
  { eval: "document.querySelector('#top .it').click(); await new Promise((r) => setTimeout(r, 900)); [document.querySelector('.spotname').textContent, document.querySelector('#top .it.on') !== null]", label: 'tap a best spot', expect: (v) => (v[0].length > 2 && v[1]) || 'spot / highlighted: ' + v },
  { eval: "document.querySelector('.chip[data-mode=total]').click(); document.getElementById('legend').textContent", label: 'whole-night legend', expect: (v) => v.includes('longest') && v.includes('none') },
  { eval: "const row = document.querySelectorAll('#nights .it')[3]; const want = row.querySelector('b').textContent; row.click(); await new Promise((r) => setTimeout(r, 1500)); [want, document.getElementById('dateLabel').textContent]", label: 'pick the fourth night', expect: (v) => v[0] === v[1] || 'row / date: ' + v },
  { eval: "const a = document.getElementById('dateLabel').textContent; document.getElementById('next').click(); [a, document.getElementById('dateLabel').textContent]", label: 'next night', expect: (v) => v[0] !== v[1] },
  { eval: "document.getElementById('settings').open = true; [...document.querySelectorAll('#packList .it')].map((d) => d.innerText.replace(/\\n/g, ' '))", label: 'districts in Settings', expect: (v) => (v.length === 2 && v.every((r) => /Download/.test(r))) || 'rows: ' + v },
  { shot: 'settings', clipFrom: 'settings' },
  L.noErrors
];
