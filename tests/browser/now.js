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
  // the Now button: hidden while the time line is at the current time, one tap brings back the current night and time
  { eval: "document.getElementById('next').click(); document.getElementById('next').click(); const b = document.getElementById('nowBtn'); [b.classList.contains('hide'), document.getElementById('dateLabel').textContent !== 'Tonight']", label: 'Now is shown away from now', expect: (v) => (v[0] === false && v[1]) || v },
  { eval: "document.getElementById('nowBtn').click(); await new Promise((r) => setTimeout(r, 300)); [document.getElementById('nowBtn').classList.contains('hide'), document.getElementById('date').value]", label: 'Now: back to tonight, at the current time', expect: (v) => (v[0] && v[1] === '2026-11-24') || v },
  { eval: tnow, label: 'at 07:30 again', expect: (v) => /^Tonight \| 07:30 /.test(v) || v },
  { eval: "const tl = document.getElementById('tl'), r = tl.getBoundingClientRect(); for (const t of ['pointerdown', 'pointerup']) tl.dispatchEvent(new PointerEvent(t, { clientX: r.left + 80, clientY: r.top + 50, pointerType: 'mouse', bubbles: true, pointerId: 1 })); [document.getElementById('nowBtn').classList.contains('hide'), document.getElementById('tNow').textContent.slice(0, 5)]", label: 'moving the time brings the button back', expect: (v) => (v[0] === false && v[1] !== '07:30') || v },
  { eval: "document.getElementById('nowBtn').click(); await new Promise((r) => setTimeout(r, 300)); [document.getElementById('nowBtn').classList.contains('hide'), document.getElementById('tNow').textContent.slice(0, 5), document.getElementById('v3t').textContent.includes('07:30')]", label: 'Now on the same night: only the time moves', expect: (v) => (v[0] && v[1] === '07:30' && v[2]) || v },
  { eval: "const tl = document.getElementById('tl'); document.getElementById('next').click(); let cut = 0, n = 0; for (let k = 0; k < __S.track.n; k += 9) { __S.tIdx = k; tl.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); const e = document.querySelector('#tNow .t1'), a = document.getElementById('nowBtn').getBoundingClientRect(); n++; if (e.scrollWidth > e.clientWidth || !a.width || e.getBoundingClientRect().right > a.left) cut++; } document.getElementById('nowBtn').click(); [n > 10, cut]", label: 'the time line whole beside the Now button', expect: (v) => (v[0] && v[1] === 0) || v },
  { eval: "localStorage.setItem('moonspots-lang', 'de'); location.reload(); 1" }, { sleep: 800 }, ...L.ready,
  { eval: "const tl = document.getElementById('tl'); document.getElementById('next').click(); let cut = 0, n = 0; for (let k = 0; k < __S.track.n; k += 9) { __S.tIdx = k; tl.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); const e = document.querySelector('#tNow .t1'), a = document.getElementById('nowBtn').getBoundingClientRect(); n++; if (e.scrollWidth > e.clientWidth || !a.width || e.getBoundingClientRect().right > a.left) cut++; } document.getElementById('nowBtn').click(); [n > 10, cut]", label: 'the time line whole beside the Now button', expect: (v) => (v[0] && v[1] === 0) || v },
  { eval: "document.getElementById('nowBtn').textContent", label: 'German: Jetzt', expect: (v) => v === 'Jetzt' || v },
  L.noErrors
];
