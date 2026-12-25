// ---------- tabs ----------
// Four sections behind the bar at the bottom: the map (with the timeline, the chosen spot and the lists), the sky (the 3D
// view, planets and stars), events, and settings. Each tab keeps its scroll position; tapping the open tab scrolls it to
// the top. Leaving the map adds a history step, so Android's back button returns to the map. (TABS is in 03-state.js.)
function showTab(t, fromHistory) {
  if (!$('tab-' + t)) return;
  // the Sky tab scrolls inside the page (main) on a short screen, the others with the window: both are kept and restored
  const main = document.querySelector('main');
  if (t === TABS.cur) { if (!fromHistory) { window.scrollTo({ top: 0, behavior: 'smooth' }); if (main.scrollTop) main.scrollTo({ top: 0, behavior: 'smooth' }); } return; }
  if (t !== 'map' && MAXMAP.on) { // (the page under the bigger map is out of reach, but just in case): its step becomes this tab's
    mapMax(false, 'drop'); if (!fromHistory) { history.replaceState({ tab: t }, '', '#' + t); fromHistory = true; }
  }
  if (!fromHistory) {
    if (t === 'map') { if (history.state && history.state.tab) { TABS.skipPop = true; history.back(); } } // undo the step taken when leaving the map
    else if (TABS.cur === 'map') history.pushState({ tab: t }, '', '#' + t);
    else history.replaceState({ tab: t }, '', '#' + t);
  }
  TABS.y[TABS.cur] = window.scrollY; if (TABS.cur === 'sky') TABS.skyY = main.scrollTop;
  if (TABS.cur === 'sky' && V3.playing) setPlaying(false); // no animation behind a hidden tab
  if (TABS.cur === 'map') compassStop(); // its panel is on the spot card: no sensor running behind a hidden tab
  TABS.cur = t; document.body.classList.toggle('skytab', t === 'sky'); // the Sky tab fits the screen and does not scroll
  document.querySelectorAll('.tab').forEach((el) => el.classList.toggle('on', el.id === 'tab-' + t));
  document.querySelectorAll('#tabs [data-tab]').forEach((b) => { const on = b.dataset.tab === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
  window.scrollTo(0, TABS.y[t] || 0); main.scrollTop = t === 'sky' ? TABS.skyY || 0 : 0;
  // the canvases of a hidden tab are not drawn; draw them now that they are visible (reading their width lays the page
  // out, so they get their real size), in the same frame as the switch
  if (t === 'map') { drawMap(); drawTimeline(); drawPano(); fitLine($('moonSum')); renderAnswer(); } else if (t === 'sky') draw3D(); else if (t === 'events') meteorsSoon(); // a meteor shower in the next days: shooting stars
}
document.querySelectorAll('#tabs [data-tab]').forEach((b) => b.onclick = () => showTab(b.dataset.tab));
window.addEventListener('popstate', () => { if (TABS.skipPop) { TABS.skipPop = false; return; } showTab((history.state && history.state.tab) || 'map', true); });
history.scrollRestoration = 'manual'; // the tabs keep their own places; the browser restoring one on back would undo a jump to the map
if (location.hash) history.replaceState(null, '', location.pathname + location.search); // always start on the map
