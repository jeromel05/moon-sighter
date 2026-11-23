module.exports = [
  { wait: "document.getElementById('dataInfo').textContent.includes('Built in')", ms: 30000 }, { sleep: 800 },
  { eval: "document.getElementById('go').click(); 1" },
  { wait: "document.querySelector('#nights .it')", label: 'results', ms: 120000 },
  { eval: "[...document.querySelectorAll('#top .it b')].map(b=>b.textContent).join(' | ')", label: 'best spots' },
  { eval: "document.querySelector('#top .it').click(); await new Promise(r=>setTimeout(r,900)); window.scrollY + ' scrolled; spot: ' + document.querySelector('.spotname').textContent", label: 'tap list entry' },
  { eval: "document.querySelector('.chip[data-mode=total]').click(); document.getElementById('legend').textContent", label: 'whole-night legend' },
  { eval: "document.querySelectorAll('#nights .it')[3].click(); await new Promise(r=>setTimeout(r,1500)); document.getElementById('dateLabel').textContent + ' | ' + document.getElementById('moonSum').textContent + ' | ' + document.getElementById('tNow').textContent", label: 'pick a night' },
  { eval: "document.getElementById('next').click(); document.getElementById('dateLabel').textContent", label: 'next night' },
  { eval: "document.getElementById('settings').open = true; document.getElementById('settings').scrollIntoView(); 1" }, { sleep: 300 },
  { shot: 'settings', clipFrom: 'settings' },
  { eval: "window.scrollTo(0,0); 1" }, { sleep: 600 }, { shot: 'top', viewport: true },
  { eval: "document.getElementById('err').textContent || 'no errors shown'", label: 'error box' }
];
