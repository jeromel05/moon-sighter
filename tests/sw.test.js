// The service worker (web/sw.js) in Node, with stand-ins for the browser's caches and network: what it keeps, and what it
// answers when the server fails. (The browser test webapp runs the real one, offline too.)
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const CODE = fs.readFileSync(path.join(__dirname, '..', 'web', 'sw.js'), 'utf8'), SITE = 'https://example.org/app/';
class Req { constructor(u, o = {}) { const r = u instanceof Req ? u : null; this.url = r ? r.url : new URL(u, SITE).href; this.method = 'GET'; this.cache = o.cache || (r && r.cache) || 'default'; } }
const res = (status, body) => ({ ok: status >= 200 && status < 300, status, body, clone() { return res(status, body); } });
// net(request) answers for the network
function worker(net) {
  const on = {}, store = new Map(), asked = [], url = (r) => (r instanceof Req ? r.url : new URL(r, SITE).href);
  const fetch = async (r) => { const q = r instanceof Req ? r : new Req(r); asked.push(q); return net(q); };
  const open = async (n) => { if (!store.has(n)) store.set(n, new Map()); const m = store.get(n);
    return { match: async (r) => m.get(url(r)), put: async (r, v) => { m.set(url(r), v); }, addAll: async (l) => { for (const r of l) { const v = await fetch(r); if (!v.ok) throw new TypeError('addAll'); m.set(url(r), v); } } }; };
  const self = { location: new URL('sw.js', SITE), addEventListener: (t, f) => { on[t] = f; }, skipWaiting: async () => {}, clients: { claim: async () => {} } };
  vm.runInNewContext(CODE, { self, caches: { open, keys: async () => [...store.keys()], delete: async (k) => store.delete(k) }, fetch, Request: Req, URL, Promise, setTimeout: (f) => setTimeout(f, 20), Error });
  return { asked, store, install: async () => { let p; on.install({ waitUntil: (x) => { p = x; } }); await p; },
    get: async (u, o) => { let p = null; on.fetch({ request: new Req(u, o), respondWith: (x) => { p = x; } }); return p && await p; } };
}
const TILE = 'tiles/t_18_21.json';

test('service worker: a tile is checked with the server before it is kept, whatever the page asked for', async () => {
  const w = worker(() => res(200, 'new'));
  assert.equal((await w.get(TILE, { cache: 'force-cache' })).body, 'new');
  assert.equal(w.asked[0].cache, 'no-cache'); // the browser's own copy may be from before this version of the map data
  assert.equal((await w.get(TILE)).body, 'new'); assert.equal(w.asked.length, 1, 'kept: not asked for again');
  await w.get('tiles/cafes.json'); await w.get('tiles/cafes.json'); assert.equal(w.asked.length, 2, 'the cafés are kept the same way');
});
test('service worker: the app’s files are checked with the server when a new version is installed', async () => {
  const w = worker(() => res(200, 'x')); await w.install();
  assert.ok(w.asked.length > 5 && w.asked.every((r) => r.cache === 'no-cache'));
});
test('service worker: a server error, no connection or a slow server is answered with the kept copy', async () => {
  let net = () => res(200, 'app'); const w = worker((r) => net(r)); await w.install();
  net = () => res(503, 'down'); assert.equal((await w.get('./')).body, 'app');
  net = () => { throw new TypeError('offline'); }; assert.equal((await w.get('tiles/index.json')).body, 'app');
  net = () => new Promise(() => {}); assert.equal((await w.get('./')).body, 'app');
  net = () => res(200, 'newer'); assert.equal((await w.get('./')).body, 'newer', 'the network first');
  net = () => res(503, 'down'); assert.equal((await w.get('./')).body, 'newer', 'and its answer kept');
});
test('service worker: with nothing kept, the server’s own answer', async () => {
  const w = worker(() => res(503, 'down')); assert.equal((await w.get('./')).status, 503); assert.equal((await w.get(TILE)).status, 503);
  assert.equal(await w.get('https://elsewhere.org/x'), null, 'other sites are not its business');
});
