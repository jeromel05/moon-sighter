// A search works out each spot's skylines in Web Workers. The result must be exactly what the page itself works out
// (the way it goes without workers).
const L = require('./lib');
const go = { eval: "document.getElementById('go').click(); 1" };
const done = { wait: "!!(__S.vis && !__S.busy && __S.horBare)", label: 'search done', ms: 120000 };
// a fingerprint of both skylines of every spot (kept across a reload in sessionStorage)
const print = "(() => { let h = 0; for (const a of [__S.horBare, __S.horLeaf]) if (a) for (let i = 0; i < a.length; i++) h = (Math.imul(h, 31) + Math.round(a[i] * 1e4)) | 0; return __S.horBare.length + ':' + h; })()";
module.exports = [
  ...L.ready,
  go, done,
  { eval: "window.__w = [__S.horBare.slice(), __S.horLeaf && __S.horLeaf.slice(), __S.cand.n]; sessionStorage.setItem('print', " + print + "); [__ev.skw.used, (__ev.skw.pool || []).length, __S.cand.n]", label: 'search ran in workers', expect: (v) => (v[0] === 1 && v[1] >= 1 && v[2] > 500) || v },
  { eval: "__ev.skw.off = true; 1" }, go, done,
  { eval: "const [b, l, n] = window.__w, B = __S.horBare, Lf = __S.horLeaf; let d = 0; for (let i = 0; i < B.length; i++) if (B[i] !== b[i]) d++; if (l) for (let i = 0; i < Lf.length; i++) if (Lf[i] !== l[i]) d++; [__S.cand.n === n, B.length, d, __ev.skw.used]", label: 'the page alone: the same skylines, value for value', expect: (v) => (v[0] && v[1] > 0 && v[2] === 0 && v[3] === 1) || v },
  // workers that fail: the search still finishes, in the page, with the same skylines
  ...[['a worker that crashes', 'setTimeout(() => this.onerror && this.onerror(new Event("error")), 50);'], ['workers that never answer', '']].flatMap(([what, js]) => [
    { eval: `window.__old = 1; location.reload(); 1` }, { wait: '!window.__old && window.__S && __S.ready', label: 'reloaded' },
    { eval: `window.Worker = class { constructor() { ${js} } postMessage() {} terminate() {} }; __ev.skw.wait = 400; 1` }, go, done,
    { eval: "[" + print + " === sessionStorage.getItem('print'), __ev.skw.failed, __ev.skw.used, document.getElementById('status').textContent]", label: what + ': done in the page, same skylines', expect: (v) => (v[0] && v[1] === true && v[2] === 0 && v[3] === '') || v }
  ]),
  // workers that are silent while the app is in the background are waited for: no fallback until it is back on screen
  { eval: `window.__old = 1; location.reload(); 1` }, { wait: '!window.__old && window.__S && __S.ready', label: 'reloaded' },
  { eval: `window.Worker = class { postMessage() {} terminate() {} }; __ev.skw.wait = 300; Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.getElementById('go').click(); await new Promise((r) => setTimeout(r, 1500)); [__ev.skw.failed, __S.busy]`, label: 'in the background: still waiting', expect: (v) => (v[0] === false && v[1] === true) || v },
  { eval: `Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); await new Promise((r) => setTimeout(r, 150)); __ev.skw.failed`, label: 'back on screen: a moment to catch up first', expect: (v) => v === false },
  done,
  { eval: "[__ev.skw.failed, " + print + " === sessionStorage.getItem('print'), __ev.skw.used]", label: 'then the page does it, same skylines', expect: (v) => (v[0] === true && v[1] && v[2] === 0) || v },
  L.noErrors
];
