// ---------- sharing a spot ----------
// The Share button on the spot card opens a box with the message, a picture of the spot's skyline with the moon (or sun) in
// it, and buttons to send either through the phone's own share sheet. The link opens the web app at the same spot, date
// and time: <web app>#meet=<lat>_<lon>_<moon|sun>_<time, UTC, yyyymmddhhmm>. Browsers never send what follows the # to a
// website, so not even the app's own site learns the place. The link holds numbers only, no text: whatever else somebody
// puts into one is ignored (meetFrom), and names are worked out by the app that opens it.
const APP_URL = 'https://jeromel05.github.io/moon-sighter/';
const shareBase = () => (!NATIVE && /^https?:$/.test(location.protocol) ? location.origin + location.pathname.replace(/index\.html$/, '') : APP_URL);
const mapsLink = (lat, lon) => 'https://www.google.com/maps/search/?api=1&query=' + lat.toFixed(6) + ',' + lon.toFixed(6);
const SHR = { on: false, k: 0 };
function meetHash(m) { return '#meet=' + m.lat.toFixed(5) + '_' + m.lon.toFixed(5) + '_' + m.body + '_' + new Date(m.t).toISOString().slice(0, 16).replace(/\D/g, ''); }
function meetFrom(hash) { // the meeting point in a link, or null
  const m = /^#meet=(-?\d{1,2}(?:\.\d{1,8})?)_(-?\d{1,3}(?:\.\d{1,8})?)_(moon|sun)_(20\d\d)(\d\d)(\d\d)(\d\d)(\d\d)(?!\d)/.exec(hash || ''); if (!m) return null; // (what a message or an app puts behind it, a full stop say, does not matter)
  const lat = +m[1], lon = +m[2], t = Date.UTC(+m[4], +m[5] - 1, +m[6], +m[7], +m[8]), r = { lat, lon, body: m[3], t };
  return Math.abs(lat) <= 89 && Math.abs(lon) <= 180 && meetHash(r).slice(-12) === m.slice(4, 9).join('') ? r : null; // (no 31 February)
}
const MEET0 = meetFrom(location.hash); // (16-tabs.js clears the address)
// Opening one: the pin, the body, the night and the time. Nothing of it is remembered: the next start is as before.
function openMeet(m) {
  showTab('map'); if (S.body !== m.body) setBody(m.body, true);
  S.meet = null; setCenter(m.lat, m.lon, { boot: true }); S.meet = m; S.atMe = false; // (the place's time zone holds from here on)
  const p = Core.localParts(m.t), day = p.y + '-' + two(p.m) + '-' + two(p.d); $('preset').value = ''; $('mapHint').classList.add('gone');
  S.tIdx = -1; setDate(m.body === 'moon' && p.h < 12 ? addDays(day, -1) : day); meetTime(); // (a night runs from noon to noon at most)
  const [x, y] = MP.toXY(m.lat, m.lon); flyTo(x, y, dataHere() ? fitScale() : 0.05); updateGo();
}
function meetTime() { const tr = S.track; if (S.meet.t < tr.t[0] - 12e5 || S.meet.t > tr.t[tr.n - 1] + 12e5) return; /* another day was chosen since */ S.tIdx = Math.max(0, Math.min(tr.n - 1, Math.round((S.meet.t - tr.t[0]) / (tr.stepMin * 60000)))); renderTime(); }
// The spots of a search depend on where its circle is, and the friend's is around the meeting point: the nearest one may be
// across the street, in the shade. So the point itself is measured too, named like its nearest neighbour.
function meetCand(sc, C) {
  if (!S.meet || !C.n) return C; const [x, y] = sc.proj.toXY(S.meet.lat, S.meet.lon); let j = 0, bd = Infinity; for (let i = 0; i < C.n; i++) { const d = Math.hypot(C.x[i] - x, C.y[i] - y); if (d < bd) { bd = d; j = i; } }
  if (bd < 1.5 || bd > 60 || Core.inBuilding(sc, x, y)) return C; const n = C.n, more = (a, v) => { const b = new a.constructor(n + 1); b.set(a); b[n] = v; return b; }, near = bd < 10;
  return Object.assign({}, C, { n: n + 1, x: more(C.x, x), y: more(C.y, y), type: more(C.type, C.type[j]), name: C.name.concat(C.name[j]), side: more(C.side, near ? C.side[j] : NaN), off: more(C.off, C.off[j]), dir: more(C.dir, C.dir[j]) });
}
// after a search around a meeting point: its spot (or the nearest within 25 m) opens, at the agreed time
function meetSpot() {
  const [x, y] = S.scene.proj.toXY(S.meet.lat, S.meet.lon), C = S.cand; let best = -1, bd = 25; for (let i = 0; i < C.n; i++) { const d = Math.hypot(C.x[i] - x, C.y[i] - y); if (d < bd) { bd = d; best = i; } }
  if (best >= 0) select(best); meetTime();
}
function meetText() {
  const m = S.meet, p = Astro[m.body + 'Pos'](m.t, m.lat, m.lon), past = m.t < Date.now() - 2 * 3600000, w = cloudAt(m.t), nm = m.body === 'sun' ? TX('Sun', 'Sonne') : TX('Moon', 'Mond');
  return { l1: (past ? TX('Met ', 'Treffpunkt war ') : TX('Meet at ', 'Treffpunkt ')) + Core.fmtHM(m.t) + ', ' + fmtDate(calDay(m.t)), // (the time first: a narrow phone cuts the end off)
    l2: (p.alt > 0 ? nm + ' ' + Math.round(p.alt) + TX('° high in the ', '° hoch im ') + compass(p.az) : nm + TX(' below the horizon', ' unter dem Horizont')) + (w ? ' · ' + cloudWord(w) : ''),
    act: () => { const [x, y] = MP.toXY(m.lat, m.lon); if (S.date !== S.track.ds || m.t < S.track.t[0] || m.t > S.track.t[S.track.n - 1]) openMeet(m); else { meetTime(); flyTo(x, y, Math.max(S.view.scale, dataHere() ? 0.5 : 0.01)); } } };
}
window.addEventListener('hashchange', () => { const m = meetFrom(location.hash); if (!m) return; history.replaceState(history.state, '', location.pathname + location.search); openMeet(m); firstSearch(true); }); // a link opened while the app is open

// ---- the box ----
// The time that is shared: the chosen one if the spot sees the moon (or has sun) then, else the next time it does (or, late in
// the night, its first): nobody should be sent to a wall. -1 when it never does: the box then says so and shares nothing.
function shareStep() {
  const k = S.tIdx, w = spotWindows(S.sel); if (!w.length) return -1;
  if (w.some(([a, b]) => k >= a && k <= b)) return k; const nx = w.find(([a]) => a > k) || w[0]; return nx[0];
}
function shareData() {
  const tr = S.track, k = SHR.k, [lat, lon] = S.scene.proj.toLL(S.cand.x[S.sel], S.cand.y[S.sel]), name = spotLabel(S.sel, GER ? ['Straße', 'Park', 'Brücke', 'Weg'] : ['Street', 'Park', 'Bridge', 'Path']);
  const when = fmtDate(calDay(tr.t[k])) + ', ' + Core.fmtHM(tr.t[k]), run = spotWindows(S.sel).find(([a, b]) => k >= a && k <= b), sun = isSun();
  const text = sun ? TX('Sun at ', 'Sonne: ') + name + ', ' + when + (run ? TX(' (in the sun ', ' (in der Sonne ') + Core.fmtHM(tr.t[run[0]]) + '–' + endHM(tr, run[1]) + ')' : '') + '.'
    : TX('Moon from ', 'Mond: ') + name + ', ' + when + TX('. Look ', '. Blick nach ') + compass(tr.az[k]) + ', ' + Math.round(tr.alt[k]) + TX('° high.', '° hoch.');
  return { name, when, text, url: shareBase() + meetHash({ lat, lon, body: S.body, t: tr.t[k] }) };
}
function renderShare() {
  const box = $('shareBox'); if (S.sel < 0 || !S.vis) SHR.on = false; box.classList.toggle('hide', !SHR.on); const b = $('shareBtn'); if (b) { b.classList.toggle('on', SHR.on); b.setAttribute('aria-expanded', String(SHR.on)); }
  if (!SHR.on) return;
  SHR.k = shareStep(); const none = SHR.k < 0; ['shareCv', 'shareActs'].forEach((x) => $(x).classList.toggle('hide', none)); $('shareNote').textContent = '';
  if (none) { SHR.data = null; $('shareMsg').textContent = isSun() ? TX('No direct sun here this day. Pick another spot or day to share.', 'An diesem Tag hier keine direkte Sonne. Wähle zum Teilen einen anderen Platz oder Tag.') : TX('No clear view of the moon from here this night. Pick another spot or night to share.', 'In dieser Nacht von hier kein freier Blick auf den Mond. Wähle zum Teilen einen anderen Platz oder eine andere Nacht.'); return; }
  SHR.data = shareData(); $('shareMsg').textContent = SHR.data.text; if (onTab('map')) drawShare($('shareCv'), SHR.data);
}
// The picture, 1080 × 1080: the time and place, and the skyline over 120° around the moon (or sun), to scale, with its path
function drawShare(cv, d) {
  const N = 1080, c = sizeCanvas(cv, N, N), tr = S.track, i = S.sel, k = SHR.k, sun = isSun(), az0 = tr.az[k] - 60, PX = N / 120, base = 930, PY = Math.min(PX, 560 / Math.max(1, tr.alt[k])), /* (a very high moon or sun: lower, so it stays clear of the words) */ font = (w, s) => { c.font = w + ' ' + s + 'px system-ui, sans-serif'; };
  const g = c.createLinearGradient(0, 0, 0, base); (sun ? ['#1f4f93', '#a9cdec'] : ['#070b1a', '#26336a']).forEach((q, j) => g.addColorStop(j, q)); c.fillStyle = g; c.fillRect(0, 0, N, N);
  const rel = (az) => ((az - az0) % 360 + 360) % 360, X = (az) => { const r = rel(az); return (r > 240 ? r - 360 : r) * PX; }, Y = (a) => base - a * PY;
  // its path, a dot every ten minutes and the hours
  for (let q = 0; q < tr.n; q++) { const p = Core.localParts(tr.t[q]), x = X(tr.az[q]), y = Y(tr.alt[q]); if (tr.alt[q] < 0 || p.mi % 10 || x < 0 || x > N) continue; c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(x, y, p.mi ? 3 : 6, 0, 7); c.fill(); if (!p.mi && Math.abs(q - k) > 5 && y > 330) { font(500, 26); const up = q + 1 < tr.n && tr.alt[q + 1] > tr.alt[q]; if (up ? x < 90 : x > N - 90) continue; c.textAlign = up ? 'right' : 'left'; c.fillText(two(p.h) + ':00', x + (up ? -14 : 14), y - 12); } }
  const mx = X(tr.az[k]), my = Y(tr.alt[k]), col = sun ? '#ffd76a' : '#fdf3cf', gl = c.createRadialGradient(mx, my, 10, mx, my, 150); gl.addColorStop(0, sun ? 'rgba(255,220,120,.9)' : 'rgba(253,243,207,.55)'); gl.addColorStop(1, 'rgba(253,243,207,0)');
  c.fillStyle = gl; c.fillRect(mx - 150, my - 150, 300, 300); c.fillStyle = col; c.beginPath(); c.arc(mx, my, 34, 0, 7); c.fill();
  const sil = (hor, fill) => { c.fillStyle = fill; c.beginPath(); c.moveTo(0, N); for (let x = 0; x <= N; x += 2) { const b = Math.floor((((az0 + x / PX) % 360) + 360) % 360 / BIN) % NB; c.lineTo(x, Y(Math.max(0, hor[i * NB + b]))); } c.lineTo(N, N); c.closePath(); c.fill(); };
  if (S.horLeaf && S.leafNow) sil(S.horLeaf, sun ? '#2f6b45' : '#12301f'); sil(S.horBare, sun ? '#28324a' : '#04060f');
  // the words, over a shade so they stay readable whatever is behind them
  const sh = c.createLinearGradient(0, 0, 0, 330); sh.addColorStop(0, 'rgba(5,8,20,.72)'); sh.addColorStop(1, 'rgba(5,8,20,0)'); c.fillStyle = sh; c.fillRect(0, 0, N, 330);
  const line = (t, y, w, s, colr) => { font(w, s); while (c.measureText(t).width > N - 96 && s > 24) font(w, s -= 2); c.fillStyle = colr; c.fillText(t, 48, y); }; c.textAlign = 'left';
  line((sun ? '☀ ' : phaseNm(Astro.phase(tr.t[k])).glyph + ' ') + d.when, 100, 700, 68, '#fff'); line(d.name, 168, 600, 46, '#e8ebf7');
  line((sun ? TX('Sun in the ', 'Sonne im ') : TX('Look ', 'Blick nach ')) + compass(tr.az[k]) + ', ' + Math.round(tr.alt[k]) + TX('° high', '° hoch'), 226, 500, 38, '#d5dcf5');
  c.fillStyle = 'rgba(5,8,20,.6)'; c.fillRect(0, base + 20, N, N - base - 20); c.textAlign = 'center'; font(600, 32); c.fillStyle = '#c8cde3';
  for (let a = Math.ceil(az0 / 22.5) * 22.5; a < az0 + 120; a += 22.5) { const x = (a - az0) * PX; if (x > 40 && x < N - 40) c.fillText(compass(a), x, base + 64); }
  font(500, 28); c.fillStyle = '#97a0c0'; c.fillText('Moon spots · ' + APP_URL.replace(/^https:\/\/|\/$/g, ''), N / 2, base + 122);
}
const shareNote = (t) => { $('shareNote').textContent = t; };
async function copyLink() {
  const t = SHR.data.text + '\n' + SHR.data.url;
  try { await navigator.clipboard.writeText(t); shareNote(TX('Copied. Paste it into a message.', 'Kopiert. Füge es in eine Nachricht ein.')); } catch (e) { shareNote(SHR.data.url); } // (no access to the clipboard: the link to copy by hand)
}
const cancelled = (e) => e && (e.name === 'AbortError' || /cancel/i.test(e.message || '')); // closed without sending
async function sendLink() {
  const { text, url } = SHR.data;
  try {
    if (NATIVE) await window.Capacitor.nativePromise('ShareSheet', 'share', { text: text + '\n' + url });
    else if (navigator.share) await navigator.share({ text, url }); else await copyLink();
  } catch (e) { if (!cancelled(e)) await copyLink(); }
}
async function sendPicture() {
  const { text, url } = SHR.data, cv = $('shareCv'), all = text + '\n' + url, file = 'moon-spots.png';
  try {
    if (NATIVE) { await window.Capacitor.nativePromise('ShareSheet', 'share', { text: all, png: cv.toDataURL('image/png').split(',')[1] }); return; }
    const blob = await new Promise((r) => cv.toBlob(r, 'image/png')), f = new File([blob], file, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text: all }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); shareNote(TX('Picture saved.', 'Bild gespeichert.'));
  } catch (e) { if (!cancelled(e)) shareNote(TX('The picture could not be sent. The link still works.', 'Das Bild konnte nicht gesendet werden. Der Link funktioniert trotzdem.')); }
}
$('shareLink').onclick = sendLink; $('sharePic').onclick = sendPicture; $('shareCopy').onclick = copyLink; $('shareX').onclick = () => { SHR.on = false; renderShare(); };
