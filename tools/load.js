// loads Astro and Core from the app's first <script> so Node tools can use the same engine
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(process.env.APP || path.join(__dirname, '..', 'index.html'), 'utf8');
const s = html.split('<script>')[1].split('</script>')[0];
module.exports = new Function(s + ';return {Astro,Core};')();
