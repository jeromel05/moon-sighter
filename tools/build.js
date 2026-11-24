// Builds index.html, the whole app in one file, from the parts in src/:
//   node tools/build.js            write index.html
//   node tools/build.js --check    exit 1 if index.html is not what src/ builds (used by the tests and CI)
// src/page.html is the page; each line "@@include <file>" is replaced by that file from src/, unchanged.
// The app's scripts are plain scripts joined in order (no bundler): the files in src/app share one scope,
// so a function in one file can use a constant from another, as long as it runs after both are loaded.
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = path.join(__dirname, '..', 'src'), OUT = path.join(__dirname, '..', 'index.html');
function build() {
  const used = new Set();
  const html = fs.readFileSync(path.join(SRC, 'page.html'), 'utf8').replace(/^@@include (\S+)\n/gm, (_, f) => {
    const p = path.join(SRC, f);
    if (!fs.existsSync(p)) throw new Error('src/page.html includes ' + f + ', which does not exist');
    used.add(f); return fs.readFileSync(p, 'utf8');
  });
  // every source file must be included, so nothing is silently left out
  const all = (d) => fs.readdirSync(path.join(SRC, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(path.join(d, e.name)) : [path.join(d, e.name)]));
  const unused = all('').filter((f) => f !== 'page.html' && !used.has(f) && !path.basename(f).startsWith('.'));
  if (unused.length) throw new Error('not included in src/page.html: ' + unused.join(', '));
  // both scripts must parse (a stray // comment or bracket would otherwise only show up in the browser)
  html.split('<script>').slice(1).forEach((part, k) => {
    const code = part.split('</script>')[0], offset = html.split('<script>').slice(0, k + 1).join('<script>').split('\n').length - 1;
    try { new vm.Script(code); } catch (e) { const line = +((e.stack.match(/evalmachine\.<anonymous>:(\d+)/) || [])[1] || 0); throw new Error('script ' + (k + 1) + ' does not parse: ' + e.message + (line ? ' (index.html line ' + (offset + line) + ': ' + code.split('\n')[line - 1].trim().slice(0, 100) + ')' : '')); }
  });
  return html;
}
let html; try { html = build(); } catch (e) { console.error('build failed: ' + e.message); process.exit(1); }
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (cur !== html) { console.error('index.html is out of date: run node tools/build.js'); process.exit(1); }
  console.log('index.html is up to date');
} else {
  fs.writeFileSync(OUT, html);
  console.log('built index.html (' + (html.length / 1024).toFixed(0) + ' KB)');
}
