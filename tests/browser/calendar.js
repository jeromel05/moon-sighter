// The Events tab as a calendar: each row a link to a page about the event (Wikipedia, or timeanddate for an eclipse), a planet
// by a bright star, the dot on the tab only for a rare event within a week, shooting stars for a meteor shower (an overlay
// with a card when tapped) and its hours on the timeline
// (when its row is tapped, and once a day when the Events tab opens in the days before its peak).
const L = require('./lib');
const row = (re) => `[...document.querySelectorAll('#events .it')].find((d) => ${re}.test(d.textContent))`;
const dot = "!document.getElementById('evDot').classList.contains('hide')";
const stars = "!!document.getElementById('meteors')";
const at = (iso) => [{ eval: `location.href = location.href.split('#')[0].replace(/&now=[^&]*/, '') + '&now=${iso}'; 1` }, { sleep: 1000 }, ...L.ready, { wait: '__ev.list() && __ev.list().some((e) => e.rare)', label: 'events worked out', ms: 90000 }];
module.exports = [
  ...L.ready, { wait: '__ev.list() && __ev.list().some((e) => e.rare)', label: 'events worked out', ms: 90000 },
  // planets by bright stars: Mars passes Regulus in May 2027; two stars never make a pair
  { eval: "__ev.list().filter((e) => e.title === 'Mars near Regulus').map((e) => e.ds + ' ' + e.desc)", label: 'Mars near Regulus', expect: (v) => (v.length === 1 && /^2027-05-14 Mars 1\.\d° from Regulus at \d\d:\d\d, /.test(v[0])) || v },
  { eval: "const st = ['Regulus', 'Spica', 'Antares', 'Aldebaran', 'the Pleiades']; __ev.list().filter((e) => st.filter((n) => e.title.includes(n)).length > 1).length", label: 'no star-star pairs', expect: (v) => v === 0 || v },
  // every event has a page to read more on; eclipses on timeanddate, named after the date of the greatest eclipse
  { eval: "__ev.list().filter((e) => !/^https:\\/\\/(en\\.wikipedia\\.org\\/wiki\\/|www\\.timeanddate\\.com\\/eclipse\\/(lunar|solar)\\/\\d{4}-[a-z]+-\\d+$)/.test(e.src || '')).map((e) => e.title + ' ' + e.src)", label: 'every event has a source', expect: (v) => v.length === 0 || v },
  { eval: "const f = (k) => (__ev.list().find((e) => e.kind === k) || {}).src; [f('lunar-pen'), f('solar'), f('shower')]", label: 'eclipse and meteor sources', expect: (v) => (v[0] === 'https://www.timeanddate.com/eclipse/lunar/2027-february-20' && v[1] === 'https://www.timeanddate.com/eclipse/solar/2027-august-2' && v[2] === 'https://en.wikipedia.org/wiki/Geminids') || v },
  L.tab('events'),
  // a row is a link to its page, opened in the browser (the tap is stopped here before it leaves, so no request is made)
  { eval: "const d = " + row('/Geminids/') + ".querySelector('a.evl'); [d.tagName, d.href, d.target, d.rel, d.title, !!d.querySelector('.evgo')]", label: 'a row is a link', expect: (v) => (v[0] === 'A' && v[1] === 'https://en.wikipedia.org/wiki/Geminids' && v[2] === '_blank' && v[3] === 'noopener' && v[4] === 'Read more on Wikipedia' && v[5]) || v },
  { eval: "const d = [...document.querySelectorAll('#events .it')].find((x) => /eclipse/.test(x.textContent)).querySelector('a.evl'); d ? [d.href, d.title] : 'none'", label: 'an eclipse: its page on timeanddate', expect: (v) => (/^https:\/\/www\.timeanddate\.com\/eclipse\/(lunar|solar)\/\d{4}-[a-z]+-\d+$/.test(v[0]) && v[1] === 'Read more on timeanddate.com') || v },
  { eval: "document.getElementById('events').addEventListener('click', (e) => e.preventDefault()); 1" }, // no page opens in the test
  // tapping a meteor shower's icon: its shooting stars over the app, staying, with a card (when, how many, a link to read more)
  // the icon on the left is not part of the link: a meteor shower's plays its shooting stars, another's only bounces, and
  // the rest of the row opens the page (every page is stopped here before it opens; none must even be asked for)
  { eval: "window.__opened = 0; document.getElementById('events').addEventListener('click', (e) => { if (e.target.closest('a')) { window.__opened++; e.preventDefault(); } }); 1" },
  { eval: "const d = [...document.querySelectorAll('#events .it')].find((x) => /Full moon/.test(x.textContent)), i = d.querySelector('.evi'); i.click(); await new Promise((r) => setTimeout(r, 100)); [window.__opened, !!document.getElementById('meteors'), i.classList.contains('pop'), !i.closest('a'), i.getAttribute('role')]", label: 'another icon: no page, no stars, a bounce', expect: (v) => (v[0] === 0 && !v[1] && v[2] && v[3] && v[4] === null) || v },
  { eval: row('/Geminids/') + ".querySelector('a.evl').click(); await new Promise((r) => setTimeout(r, 200)); [window.__opened, !!document.getElementById('meteors')]", label: 'the rest of a meteor row: the page, no stars', expect: (v) => (v[0] === 1 && !v[1]) || v },
  { eval: "window.__opened = 0; " + row('/Geminids/') + ".querySelector('.evi').click(); await new Promise((r) => setTimeout(r, 3500)); const m = document.getElementById('meteors'), a = m && m.querySelector('.mtrgo'); [!!m && m.classList.contains('stay'), m && m.querySelector('#mtrT').textContent, a && a.href, a && a.textContent, document.activeElement && document.activeElement.className, document.querySelector('#tabs .on').dataset.tab, window.__opened]", label: 'a meteor icon tapped: the overlay stays, no page',
    expect: (v) => (v[0] && v[1] === 'Geminids meteor shower' && v[2] === 'https://en.wikipedia.org/wiki/Geminids' && v[3] === 'Read more on Wikipedia ↗' && v[4] === 'mtrx' && v[5] === 'events' && v[6] === 0) || v },
  { eval: "const cv = document.querySelector('#meteors canvas'), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let lit = 0; for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 40 && d[i] + d[i + 1] + d[i + 2] > 300) lit++; lit", label: 'shooting stars on the screen', expect: (v) => v > 20 || v },
  { eval: "document.querySelector('#meteors .mtrcard').click(); await new Promise((r) => setTimeout(r, 100)); !!document.getElementById('meteors')", label: 'a tap on the card keeps it', expect: (v) => v === true },
  { eval: "document.querySelector('#meteors .mtrx').click(); await new Promise((r) => setTimeout(r, 800)); !!document.getElementById('meteors')", label: 'Close', expect: (v) => v === false },
  { eval: "const i = " + row('/Geminids/') + ".querySelector('.evi'); i.focus(); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 300)); const open = !!document.getElementById('meteors'); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 800)); [open, !!document.getElementById('meteors')]", label: 'from the keyboard: Enter on the icon opens it, Escape closes it', expect: (v) => (v[0] && !v[1]) || v },
  // the timeline: the Geminids' night shows when meteors are expected, and how many at the chosen time
  { eval: "(() => { const d = document.getElementById('date'); d.value = '2026-12-13'; d.onchange(); const m = __ev.meteorsFor(__S.track, __S.date); if (m.length !== 1) return JSON.stringify(m.map((x) => x.name)); const k = m[0].kBest; __S.tIdx = k; d.onchange(); return [m[0].name, Math.round(m[0].max), new Date(__S.track.t[k]).toLocaleTimeString('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' }), document.querySelector('#tNow .t2').textContent]; })()", label: 'Geminids on the timeline',
    expect: (v) => (v[0] === 'Geminids' && v[1] >= 10 && /^0[0-4]:\d\d$/.test(v[2]) && /Geminids ~\d+\/h/.test(v[3])) || v },
  { eval: "const d = document.getElementById('date'); d.value = '2026-12-11'; d.onchange(); const a = __ev.meteorsFor(__S.track, __S.date); d.value = '2026-11-28'; d.onchange(); [a.length && Math.round(a[0].max), __ev.meteorsFor(__S.track, __S.date).length]", label: 'two nights before: fewer; a night without a shower: none', expect: (v) => (v[0] >= 2 && v[0] < 10 && v[1] === 0) || v },
  { eval: dot, label: 'full moon tonight, nothing rare this week: no dot', expect: (v) => v === false },
  // a week before Mars's opposition (rare): the dot
  ...at('2027-02-14T19:00:00Z'),
  { eval: "[" + dot + ", document.getElementById('tb-events').getAttribute('aria-label')]", label: 'rare event within a week: the dot', expect: (v) => (v[0] && v[1] === 'Events: a rare one coming up') || v },
  // two days before the Geminids: opening the Events tab plays the shooting stars, once that day
  ...at('2026-12-11T19:00:00Z'),
  { eval: "document.getElementById('tb-events').click(); await new Promise((r) => setTimeout(r, 150)); const m = document.getElementById('meteors'), n = m && m.querySelector('.mtrnote'), r = n && n.getBoundingClientRect(); [!!m, m && m.classList.contains('stay'), n && !!n.querySelector('svg') && n.textContent.trim(), n && Math.round(r.left + r.width / 2 - innerWidth / 2), n && Number(getComputedStyle(n).opacity) < 1]", label: 'Geminids in two days: a short burst, its note fading in where it stands', expect: (v) => (v[0] && !v[1] && v[2] === 'Geminids in 2 nights' && Math.abs(v[3]) <= 1 && v[4]) || v },
  { wait: '!document.getElementById("meteors")', ms: 4000 },
  // the burst lets everything through and, when it ends, leaves the focus where it is (it once pulled it back, closing the
  // keyboard of someone typing in the search field)
  { eval: "localStorage.removeItem('moonspots-meteors'); document.getElementById('tb-map').click(); await new Promise((r) => setTimeout(r, 100)); document.getElementById('tb-events').click(); await new Promise((r) => setTimeout(r, 150)); const on = !!document.getElementById('meteors'); document.getElementById('tb-map').click(); await new Promise((r) => setTimeout(r, 100)); document.getElementById('q').focus(); await new Promise((r) => setTimeout(r, 3800)); [on, !!document.getElementById('meteors'), document.activeElement && document.activeElement.id]", label: 'the burst ends: the focus stays in the search field', expect: (v) => (v[0] && !v[1] && v[2] === 'q') || v },
  { eval: "document.getElementById('tb-map').click(); await new Promise((r) => setTimeout(r, 100)); document.getElementById('tb-events').click(); await new Promise((r) => setTimeout(r, 150)); " + stars, label: 'not again the same day', expect: (v) => v === false },
  // on the day of the peak night itself, before it (the best hour is after midnight): "tonight", not "tomorrow night"
  ...at('2026-12-13T11:00:00Z'),
  { eval: "document.getElementById('tb-events').click(); await new Promise((r) => setTimeout(r, 150)); ((document.querySelector('#meteors .mtrnote') || {}).textContent || '').trim()", label: 'the peak night: tonight', expect: (v) => v === 'Geminids tonight' || v },
  { wait: '!document.getElementById("meteors")', ms: 4000 },
  // with "reduce motion" on as well (asked for)
  { eval: "localStorage.removeItem('moonspots-meteors'); 1" },
  { cdp: 'Emulation.setEmulatedMedia', params: { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] } },
  { eval: "document.getElementById('tb-map').click(); await new Promise((r) => setTimeout(r, 100)); document.getElementById('tb-events').click(); await new Promise((r) => setTimeout(r, 150)); " + stars, label: 'reduced motion: shooting stars all the same', expect: (v) => v === true },
  L.noErrors
];
