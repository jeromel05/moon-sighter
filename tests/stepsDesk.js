module.exports = [
  { wait: "document.getElementById('dataInfo').textContent.includes('Built in')", ms: 30000 }, { sleep: 800 },
  { eval: "document.getElementById('go').click(); 1" },
  { wait: "document.querySelector('#nights .it')", label: 'results', ms: 120000 }, { sleep: 700 },
  { eval: "window.scrollTo(0,0); 1" }, { shot: 'desk', viewport: true },
  { eval: "document.getElementById('err').textContent || 'no errors shown'", label: 'error box' }
];
