// draws the app icon layers in headless Chrome and saves them as PNGs: node icon.js <outDir>
const { spawn } = require('child_process'); const fs = require('fs');
const out = process.argv[2];
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=9334', '--user-data-dir=' + __dirname + '/chrome-prof2', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const draw = `(() => {
  const N = 1024, mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return [c, c.getContext('2d')]; };
  const bg = (c) => { const g = c.createRadialGradient(N * 0.66, N * 0.36, 40, N * 0.5, N * 0.5, N * 0.75); g.addColorStop(0, '#26315a'); g.addColorStop(0.55, '#121a33'); g.addColorStop(1, '#0a0f1e'); c.fillStyle = g; c.fillRect(0, 0, N, N);
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 70; i++) { const x = r() * N, y = r() * N * 0.62, b = r(); c.fillStyle = 'rgba(225,232,255,' + (0.25 + 0.6 * b * b) + ')'; c.beginPath(); c.arc(x, y, 1.5 + 3 * b * b, 0, 7); c.fill(); } };
  // moon + skyline, kept inside the adaptive-icon safe zone (central 66%)
  const fg = (c) => {
    const mx = N * 0.6, my = N * 0.4, mr = N * 0.155;
    const glow = c.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 2.3); glow.addColorStop(0, 'rgba(245,211,107,.35)'); glow.addColorStop(1, 'rgba(245,211,107,0)'); c.fillStyle = glow; c.beginPath(); c.arc(mx, my, mr * 2.3, 0, 7); c.fill();
    const mg = c.createRadialGradient(mx - mr * 0.35, my - mr * 0.35, mr * 0.1, mx, my, mr); mg.addColorStop(0, '#fff6d6'); mg.addColorStop(1, '#f2cf62'); c.fillStyle = mg; c.beginPath(); c.arc(mx, my, mr, 0, 7); c.fill();
    c.fillStyle = 'rgba(200,160,60,.35)'; for (const [dx, dy, rr] of [[-0.35, 0.15, 0.2], [0.25, -0.3, 0.13], [0.3, 0.35, 0.16]]) { c.beginPath(); c.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, 7); c.fill(); }
    // skyline: Berlin-ish blocks with the TV tower
    const base = N * 0.83, L = N * 0.17, R = N * 0.83; c.fillStyle = '#05070f';
    const blocks = [[0, 0.13, 0.2], [0.11, 0.19, 0.27], [0.18, 0.3, 0.17], [0.28, 0.36, 0.23], [0.44, 0.55, 0.19], [0.53, 0.66, 0.25], [0.64, 0.73, 0.15], [0.71, 0.86, 0.21], [0.84, 1, 0.17]];
    for (const [a, b, h] of blocks) c.fillRect(L + a * (R - L), base - h * N * 0.5, (b - a) * (R - L) + 1, h * N * 0.5 + 1);
    const tx = L + 0.4 * (R - L); c.fillRect(tx - 9, base - N * 0.43, 18, N * 0.43); c.beginPath(); c.arc(tx, base - N * 0.34, 30, 0, 7); c.fill(); c.fillRect(tx - 4, base - N * 0.52, 8, N * 0.1);
    c.fillRect(L, base, R - L, N * 0.02);
    c.fillStyle = 'rgba(245,211,107,.85)'; for (const [x, y] of [[0.15, 0.12], [0.32, 0.1], [0.58, 0.14], [0.6, 0.07], [0.77, 0.11], [0.9, 0.09]]) c.fillRect(L + x * (R - L), base - y * N * 0.5, 12, 14);
  };
  const [a, ca] = mk(); bg(ca); fg(ca);            // full icon
  const [b, cb] = mk(); fg(cb);                    // foreground only (transparent)
  const [d, cd] = mk(); bg(cd);                    // background only
  return [a.toDataURL(), b.toDataURL(), d.toDataURL()];
})()`;
(async () => {
  let tabs; for (let i = 0; i < 50; i++) { try { tabs = await (await fetch('http://127.0.0.1:9334/json')).json(); break; } catch (e) { await sleep(200); } }
  const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => ws.onopen = r);
  const r = await new Promise((res) => { ws.onmessage = (m) => res(JSON.parse(m.data)); ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: draw, returnByValue: true } })); });
  const [full, fgd, bgd] = r.result.result.value; fs.mkdirSync(out, { recursive: true });
  for (const [n, u] of [['icon-only.png', full], ['icon-foreground.png', fgd], ['icon-background.png', bgd]]) fs.writeFileSync(out + '/' + n, Buffer.from(u.split(',')[1], 'base64'));
  console.log('ok'); ws.close(); chrome.kill(); process.exit(0);
})().catch((e) => { console.error(e); chrome.kill(); process.exit(1); });
