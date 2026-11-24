// Awkward dates: the nights when the clocks change, a leap day, midsummer, and far ahead (2049).
const L = require('./lib');
const day = (d, expect) => ({ label: d, expect, eval: "const d=document.getElementById('date'); d.value='" + d + "'; d.onchange(); const tr=__S.track, f=(t)=>new Date(t).toLocaleString('en-GB',{timeZone:'Europe/Berlin',day:'2-digit',hour:'2-digit',minute:'2-digit'}); document.getElementById('dateLabel').textContent+' | '+f(tr.t[0])+' → '+f(tr.t[tr.n-1])+' n='+tr.n+' | '+document.getElementById('moonSum').textContent" });
module.exports = [
  ...L.ready, ...L.search,
  // the night the clocks go back is an hour longer (17 h of 5-minute steps), the night they go forward an hour shorter
  day('2026-10-24', (v) => / n=205 /.test(v) || v), day('2026-10-25', (v) => / n=193 /.test(v) || v),
  day('2027-03-27', (v) => / n=181 /.test(v) || v), day('2027-03-28', (v) => / n=193 /.test(v) || v),
  day('2028-02-28', (v) => /28, 16:00 → 29, 08:00/.test(v) || v), day('2028-02-29', (v) => /^Tue 29 Feb \| 29, 16:00 → 01, 08:00/.test(v) || v),
  day('2026-06-21', (v) => /First quarter/.test(v) || v), day('2049-12-31', (v) => /^Fri 31 Dec .* n=193 \| .+ · /.test(v) || v),
  L.tapTimeline(0.5, 'midnight', (v) => v.startsWith('00:00') || v),
  { wait: "!/Calculating/.test(document.getElementById('nights').textContent) && document.querySelector('#nights .it')", label: 'coming nights for 2049', ms: 60000 },
  { eval: "document.querySelector('#nights .it b').textContent", label: 'first coming night', expect: (v) => v === 'Fri 31 Dec' || v },
  L.noErrors
];
