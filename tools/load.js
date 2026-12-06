// Loads the app's engine (Astro, Core, Magnetic, Tz, Terrain and Mvt, from src/engine/) so Node tools use exactly the same code as the app.
// APP=<some index.html> loads them from a built page's first <script> instead.
const fs = require('fs'), path = require('path');
const s = process.env.APP
  ? fs.readFileSync(process.env.APP, 'utf8').split('<script>')[1].split('</script>')[0]
  : ['astro.js', 'core.js', 'magnetic.js', 'tz.js', 'terrain.js', 'mvt.js'].map((f) => fs.readFileSync(path.join(__dirname, '..', 'src', 'engine', f), 'utf8')).join('');
module.exports = new Function(s + ';return {Astro,Core,Magnetic,Tz,Terrain,Mvt};')();
