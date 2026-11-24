// minimal Chrome DevTools driver: node cdp.js <url> <outPrefix>
const { spawn } = require('child_process');
const url = process.argv[2], out = process.argv[3] || 'shot';
const PORT = +(process.env.PORT || 9333), PROF = __dirname + '/chrome-prof' + (process.env.PORT ? '-' + PORT : ''); // PORT lets several runs share the machine
require('fs').rmSync(PROF, { recursive: true, force: true }); // every run starts with a fresh browser profile
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + PROF, '--window-size='+(process.env.W||430)+','+(process.env.H||2400), '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  let tabs; for (let i = 0; i < 50; i++) { try { tabs = await (await fetch('http://127.0.0.1:' + PORT + '/json')).json(); break; } catch (e) { await sleep(200); } }
  const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => ws.onopen = r);
  let id = 0; const pend = new Map(); const logs = [];
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } else if (d.method === 'Runtime.consoleAPICalled') logs.push(d.params.args.map((a) => a.value).join(' ')); else if (d.method === 'Network.requestWillBeSent') logs.push('REQ ' + d.params.request.method + ' ' + d.params.request.url.slice(0, 300) + (d.params.request.postData ? ' BODY ' + d.params.request.postData.slice(0, 160) : '')); else if (d.method === 'Runtime.exceptionThrown') logs.push('EXC ' + JSON.stringify(d.params.exceptionDetails).slice(0, 400)); };
  const send = (method, params) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: '{' + expr + '}', replMode: true, awaitPromise: true, returnByValue: true }); return r.result.exceptionDetails ? 'EXC ' + JSON.stringify(r.result.exceptionDetails).slice(0, 300) : r.result.result.value; };
  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await send('Network.setBlockedURLs', { urls: ['*overpass*', '*gdi.berlin.de*', '*google*', '*openstreetmap.org*', '*kumi.systems*', '*private.coffee*'] });
  await send('Emulation.setDeviceMetricsOverride', { width: +(process.env.W||430), height: +(process.env.H||2400), deviceScaleFactor: +(process.env.DPR||2), mobile: true, screenOrientation: { type: 'portraitPrimary', angle: 0 } });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 15; SM-S931B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' });
  await send('Page.navigate', { url });
  const waitFor = async (expr, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = await ev(expr); if (v && !(typeof v === 'string' && v.startsWith('EXC'))) return v; await sleep(250); } return null; };
  const steps = require(__dirname + '/' + (process.argv[4] || 'steps.js'));
  for (const st of steps) {
    if (st.cdp) { await send(st.cdp, st.params || {}); console.log('cdp', st.cdp); }
    if (st.eval) console.log('>', st.label || st.eval.slice(0, 60), '=>', JSON.stringify(await ev(st.eval)));
    if (st.wait) { const t0 = Date.now(); const v = await waitFor(st.wait, st.ms || 60000); console.log('wait', st.label || '', v ? 'ok' : 'TIMEOUT', (Date.now() - t0) + ' ms'); }
    if (st.touch) { for (const t of st.touch) { await send('Input.dispatchTouchEvent', t); await sleep(16); } console.log('touch', st.label || ''); }
    if (st.sleep) await sleep(st.sleep);
    if (st.shot && st.clipFrom) { const r = await ev("(()=>{const r=document.getElementById('" + st.clipFrom + "').getBoundingClientRect();return [r.left+scrollX,r.top+scrollY,r.width,r.height]})()"); st.clip = { x: r[0], y: r[1], width: r[2], height: r[3] }; }
    if (st.screens) { const H = await ev('document.documentElement.scrollHeight'); const vh = +(process.env.H||780); let i = 0; for (let y = 0; y < H; y += vh - 60) { const r = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y, width: +(process.env.W||360), height: Math.min(vh, H - y), scale: 2/3 }, captureBeyondViewport: true }); require('fs').writeFileSync(out + '-' + st.screens + (i++) + '.png', Buffer.from(r.result.data, 'base64')); } console.log('screens', i); }
    if (st.shot) { const r = await send('Page.captureScreenshot', { format: 'png', clip: st.clip ? Object.assign({ scale: 1 }, st.clip) : undefined, captureBeyondViewport: !st.viewport }); require('fs').writeFileSync(out + '-' + st.shot + '.png', Buffer.from(r.result.data, 'base64')); console.log('shot', st.shot); }
  }
  console.log('console/exceptions:', logs.length ? logs.join('\n') : 'none');
  ws.close(); chrome.kill(); process.exit(0);
})().catch((e) => { console.error(e); chrome.kill(); process.exit(1); });
