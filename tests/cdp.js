// Runs one browser test: drives headless Chrome over the DevTools protocol through a list of steps.
//   node tests/cdp.js <url> <outPrefix> <steps file, relative to tests/>
// Env: W, H, DPR (screen; default a Galaxy S25, 360 × 780 at 3×), PORT (DevTools port, so runs can share a machine),
// CHROME (browser path; found automatically on macOS and Linux), CI (adds --no-sandbox), LIVE (allow real services),
// TZ_OVERRIDE (the browser's time zone, e.g. UTC or America/New_York), FAKE_NOW (an ISO time: the page's clock starts
// there; a ?now=<ISO time> in the page address overrides it, so one test can look at several moments).
// Steps (all optional fields; several in one step run in this order):
//   { cdp: method, params }              a raw DevTools call
//   { eval: js, label, expect }          run js in the page (await allowed); print the value; expect(value) must return true
//   { wait: js, ms, label, optional }    wait until js is truthy (default 60 s); a timeout fails the test unless optional
//   { touch: [events], label }           Input.dispatchTouchEvent calls
//   { sleep: ms }
//   { requests: true, label, expect }    the URLs the page has requested so far, checked by expect(list)
//   { shot: name, clip | clipFrom: id, viewport }   a screenshot, written to <outPrefix>-<name>.png
// expect returns true to pass, or false / a message to fail. The run exits with 1 when an expect fails, a wait times
// out, a step's script throws, or the page throws an uncaught error; the last line says RESULT ok or RESULT FAIL.
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const url = process.argv[2], out = process.argv[3] || 'shot', stepsFile = process.argv[4];
const W = +(process.env.W || 360), H = +(process.env.H || 780), DPR = +(process.env.DPR || 3), PORT = +(process.env.PORT || 9333);
const CHROME = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p));
if (!CHROME) { console.error('Chrome not found: set CHROME'); process.exit(2); }
const PROF = fs.mkdtempSync(path.join(os.tmpdir(), 'moonspots-chrome-')); // a fresh browser profile for every run
const args = ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + PROF, '--window-size=' + W + ',' + H, '--no-first-run', '--no-default-browser-check'];
if (process.env.CI) args.push('--no-sandbox');
const chrome = spawn(CHROME, args.concat('about:blank'), { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [], fail = (what) => { fails.push(what); console.log('FAIL', what); };
function finish(code) { try { chrome.kill(); } catch (e) { /* gone */ } setTimeout(() => { fs.rmSync(PROF, { recursive: true, force: true }); process.exit(code); }, 300); }
(async () => {
  let tabs; for (let i = 0; i < 300; i++) { try { tabs = await (await fetch('http://127.0.0.1:' + PORT + '/json')).json(); break; } catch (e) { await sleep(200); } }
  if (!tabs) throw new Error('Chrome did not start');
  const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let id = 0; const pend = new Map(), logs = [], reqs = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
    else if (d.method === 'Runtime.consoleAPICalled') logs.push('console: ' + d.params.args.map((a) => a.value).join(' '));
    else if (d.method === 'Network.requestWillBeSent') reqs.push(d.params.request.url);
    else if (d.method === 'Runtime.exceptionThrown') { const x = d.params.exceptionDetails; fail('page error: ' + ((x.exception && x.exception.description) || x.text).split('\n')[0] + ' (line ' + x.lineNumber + ')'); }
  };
  const send = (method, params) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: '{' + expr + '}', replMode: true, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) { const x = r.result.exceptionDetails; throw new Error(((x.exception && x.exception.description) || x.text).split('\n')[0]); } return r.result.result.value; };
  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');
  // tests never reach real services: the test site serves its own district packs and cloud forecast
  // (LIVE=1, for the README screenshots, lets the real cloud forecast and data site through)
  await send('Network.setBlockedURLs', { urls: ['*overpass*', '*gdi.berlin.de*', '*google*', '*openstreetmap.org*', '*githubusercontent*'].concat(process.env.LIVE ? [] : ['*open-meteo*', '*github.io*']) });
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DPR, mobile: true, screenOrientation: { type: 'portraitPrimary', angle: 0 } });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  if (process.env.TZ_OVERRIDE) await send('Emulation.setTimezoneOverride', { timezoneId: process.env.TZ_OVERRIDE }); // the app must not depend on the phone's time zone
  await send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 15; SM-S931B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36', acceptLanguage: 'en-US' });
  if (process.env.FAKE_NOW) await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const q = new URLSearchParams(location.search).get('now'), T0 = Date.parse(q || ${JSON.stringify(process.env.FAKE_NOW)}), p0 = performance.now(); Date.now = () => T0 + (performance.now() - p0); })();` });
  await send('Page.navigate', { url });
  const check = (st, v) => { if (!st.expect) return; let r; try { r = st.expect(v); } catch (e) { r = e.message; } if (r !== true) fail((st.label || 'check') + ': ' + (typeof r === 'string' ? r : 'unexpected ' + JSON.stringify(v).slice(0, 300))); };
  const steps = require(path.resolve(__dirname, stepsFile));
  for (const st of steps) {
    const label = st.label || (st.eval || st.wait || '').slice(0, 60);
    try {
      if (st.cdp) await send(st.cdp, st.params || {});
      if (st.eval) { const v = await ev(st.eval); console.log('>', label, '=>', JSON.stringify(v)); check(st, v); }
      if (st.wait) {
        const t0 = Date.now(); let v = null;
        while (Date.now() - t0 < (st.ms || 60000)) { try { v = await ev(st.wait); } catch (e) { v = null; } if (v) break; await sleep(250); }
        console.log('wait', label, v ? 'ok' : 'TIMEOUT', (Date.now() - t0) + ' ms'); if (!v && !st.optional) fail('timed out: ' + label);
      }
      if (st.touch) { for (const t of st.touch) { await send('Input.dispatchTouchEvent', t); await sleep(16); } }
      if (st.sleep) await sleep(st.sleep);
      if (st.requests) { console.log('>', label, '=>', reqs.length + ' requests'); check(st, reqs.slice()); }
      if (st.shot) {
        let clip = st.clip;
        if (st.clipFrom) { const r = await ev("(()=>{const r=document.getElementById('" + st.clipFrom + "').getBoundingClientRect();return [r.left+scrollX,r.top+scrollY,r.width,r.height]})()"); clip = { x: r[0], y: r[1], width: r[2], height: r[3] }; }
        const r = await send('Page.captureScreenshot', { format: 'png', clip: clip ? Object.assign({ scale: 1 }, clip) : undefined, captureBeyondViewport: !st.viewport });
        fs.writeFileSync(out + (out.endsWith('/') ? '' : '-') + st.shot + '.png', Buffer.from(r.result.data, 'base64'));
      }
    } catch (e) { fail('step "' + label + '" threw: ' + e.message); }
  }
  if (logs.length) console.log(logs.join('\n'));
  console.log(fails.length ? 'RESULT FAIL (' + fails.length + ')' : 'RESULT ok');
  ws.close(); finish(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); console.log('RESULT FAIL (harness)'); finish(1); });
