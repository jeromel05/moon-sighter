// ---------- the web app ----------
// On the website (not inside the Android app) the page is an installable web app: a service worker (sw.js, next to the
// page on the published site) keeps the app and the map tiles it has used for offline use. On an iPhone or iPad there is
// no App Store version: Safari's Share → "Add to Home Screen" installs it with its own icon, full screen like an app.
// A note says so once to visitors in Safari; browsers that can install by themselves (Chrome) get an Install button.
// Neither on a test server (localhost) unless ?sw=1, so the browser tests always run on fresh files and a plain page.
const WEB = { standalone: !!(window.navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)), prompt: null };
// an iPhone, or an iPad (whose Safari says it is a Mac, but a Mac has no touch screen; Chrome on a Mac with touch is not one)
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1 && !/Chrome|Android/.test(navigator.userAgent));
const WEB_ON = !NATIVE && (location.protocol === 'https:' || new URLSearchParams(location.search).get('sw') === '1'); // the published site (or a test asking for it)
if (WEB_ON && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* no offline copy, the app still works */ }); });
}
const INSTALL_SEEN = 'moonspots-install-seen';
function showInstall(how) {
  try { if (localStorage.getItem(INSTALL_SEEN)) return; } catch (e) { /* show it */ }
  const share = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1"/></svg>';
  $('installMsg').innerHTML = how === 'ios'
    ? TX('<b>Install Moon spots:</b> tap ' + share + ' Share in Safari, then <b>Add to Home Screen</b>. It then opens like an app, full screen, and works offline.', '<b>Moon spots installieren:</b> Tippe in Safari auf ' + share + ' Teilen und dann auf <b>Zum Home-Bildschirm</b>. Dann öffnet es sich wie eine App, im Vollbild, und funktioniert offline.')
    : TX('<b>Install Moon spots</b> as an app: its own icon, full screen, and it works offline.', '<b>Moon spots als App installieren:</b> mit eigenem Symbol, im Vollbild und offline nutzbar.');
  $('installYes').classList.toggle('hide', how === 'ios');
  $('installAsk').classList.remove('hide'); drawMap(); // the map makes room, so the chart stays in view
}
const installDone = () => { $('installAsk').classList.add('hide'); drawMap(); try { localStorage.setItem(INSTALL_SEEN, '1'); } catch (e) { /* asked again next time */ } };
$('installNo').onclick = installDone;
$('installYes').onclick = async () => { const p = WEB.prompt; WEB.prompt = null; installDone(); if (p) { p.prompt(); try { await p.userChoice; } catch (e) { /* closed */ } } };
window.addEventListener('beforeinstallprompt', (e) => { if (!WEB_ON || WEB.standalone || IOS) return; e.preventDefault(); WEB.prompt = e; showInstall('prompt'); });
window.addEventListener('appinstalled', installDone);
if (WEB_ON && !WEB.standalone && IOS) showInstall('ios');
