// red night mode: the page in shades of red, dimmed
function setRed(on) { document.body.classList.toggle('red', on); $('redOn').checked = on; try { localStorage.setItem('moonspots-red', on ? '1' : '0'); } catch (e) { /* this session only */ } }
$('redBtn').onclick = () => setRed(!document.body.classList.contains('red'));
$('redOn').onchange = () => setRed($('redOn').checked);
try { if (localStorage.getItem('moonspots-red') === '1') setRed(true); } catch (e) { /* off */ }
