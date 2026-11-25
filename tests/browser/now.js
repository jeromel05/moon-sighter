// The app opens at the current date and time (run.sh fixes the clock at 24 Nov 2026, 21:00 Berlin time; ?now= moves it),
// and shows them again when it comes back after a while in the background.
const L = require('./lib');
const tnow = "document.getElementById('dateLabel').textContent + ' | ' + document.getElementById('tNow').textContent";
const at = (iso) => [{ eval: `location.href = location.href.replace(/&now=[^&]*/, '') + '&now=${iso}'; 1` }, { sleep: 800 }, { wait: `window.__S && __S.ready && location.search.includes('${iso}')`, label: 'reopened at ' + iso, ms: 30000 }];
const sun = (on) => ({ eval: `document.querySelector('#bodySeg [data-b=${on ? 'sun' : 'moon'}]').click(); 1` });
module.exports = [
  ...L.ready,
  { eval: tnow, label: 'at 21:00: tonight, now', expect: (v) => /^Tonight \| 21:00 moon \d+° high/.test(v) || v },
  { eval: "document.getElementById('v3t').textContent", label: 'the 3D clock too', expect: (v) => /^\w+ 24 Nov 21:00/.test(v) || v },
  sun(true), { eval: tnow, label: 'sun mode after sunset: the end of today', expect: (v) => /^Today \| 17:00 sun below the horizon/.test(v) || v }, sun(false),
  // in the afternoon the night has not begun: its timeline starts at the beginning; in sun mode it is now
  ...at('2026-11-24T13:00:00Z'),
  { eval: tnow, label: 'at 14:00: tonight from 16:00', expect: (v) => /^Tonight \| 16:00 /.test(v) || v },
  sun(true), { eval: tnow, label: 'sun mode at 14:00', expect: (v) => /^Today \| 14:00 sun \d+° high/.test(v) || v }, sun(false),
  // early next morning it is still last night
  ...at('2026-11-25T06:30:00Z'),
  { eval: tnow, label: 'at 07:30: last night, now', expect: (v) => /^Tonight \| 07:30 /.test(v) || v },
  { eval: "document.getElementById('date').value", label: 'which is the night of the 24th', expect: (v) => v === '2026-11-24' || v },
  // another night chosen, then the app goes to the background and comes back: the current date and time again
  { eval: "document.getElementById('next').click(); document.getElementById('next').click(); document.getElementById('dateLabel').textContent", label: 'two nights ahead', expect: (v) => v !== 'Tonight' },
  { eval: "__S.resumeAfter = 0; const vis = (v) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }; vis('hidden'); vis('visible'); await new Promise((r) => setTimeout(r, 300)); " + tnow, label: 'back in the app', expect: (v) => /^Tonight \| 07:30 /.test(v) || v },
  L.noErrors
];
