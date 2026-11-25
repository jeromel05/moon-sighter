// ---------- compass ----------
// "Compass" on the spot card: an arrow that turns with the phone towards the moon (or sun) at the chosen time.
// It reads the phone's compass (no permission needed on Android; the readings never leave the page). Phone compasses
// are magnetic and easily 10–20° off near buildings, cars and tram lines, so the panel says how to calibrate.
const CMP = { on: false, got: false, x: 0, y: 0, up: null, frame: 0, timer: 0, since: 0, perm: '' };
const DECL = 5; // magnetic declination in Berlin, 2026: compass north is about 5° east of true north, so true = magnetic + 5°
const CMP_EV = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
// heading (degrees from true north) of the way the phone points, and how far up it points (only when held upright)
function phoneHeading(e) {
  if (e.webkitCompassHeading != null) return { h: e.webkitCompassHeading + DECL, up: null }; // iOS: a heading of the top of the phone
  if (e.alpha == null || !(e.absolute || e.type === 'deviceorientationabsolute')) return null; // relative readings say nothing about north
  const r = Math.PI / 180, ca = Math.cos(e.alpha * r), sa = Math.sin(e.alpha * r), cb = Math.cos((e.beta || 0) * r), sb = Math.sin((e.beta || 0) * r), cg = Math.cos((e.gamma || 0) * r), sg = Math.sin((e.gamma || 0) * r);
  // the phone's axes in east-north-up coordinates: x to the right edge, y to the top edge, and the back (where the camera looks)
  const X = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg], Y = [-sa * cb, ca * cb, sb], B = [-ca * sg - sa * sb * cg, -sa * sg + ca * sb * cg, -cb * cg];
  const th = ((screen.orientation && screen.orientation.angle) || 0) * r, top = [0, 1, 2].map((q) => Math.sin(th) * X[q] + Math.cos(th) * Y[q]); // the top of the screen, also in landscape
  const flat = B[2] < -0.7, v = flat ? top : B; // lying flat (the camera looks down): the top points the way; upright or tilted up at the sky: the camera does
  // how far up the camera points, only when the phone is held up like one (not at a reading angle, where tilt advice would nag)
  return { h: Math.atan2(v[0], v[1]) / r + DECL, up: flat || v[2] < -0.5 ? null : Math.asin(Math.min(1, v[2])) / r };
}
function onOrient(e) {
  const p = phoneHeading(e); if (!p) return;
  const r = Math.PI / 180, f = CMP.got ? 0.25 : 1; // smoothed as a direction, so 359° and 1° average to 0°
  CMP.x += (Math.sin(p.h * r) - CMP.x) * f; CMP.y += (Math.cos(p.h * r) - CMP.y) * f; CMP.up = p.up == null ? null : CMP.up == null ? p.up : CMP.up + (p.up - CMP.up) * 0.25; CMP.got = true;
  if (!CMP.frame) CMP.frame = requestAnimationFrame(() => { CMP.frame = 0; renderCompass(); });
}
async function compassStart() {
  CMP.on = true; CMP.got = false; CMP.up = null; CMP.since = Date.now(); CMP.perm = ''; window.addEventListener(CMP_EV, onOrient); // listening first: readings may come at once
  $('pointMe').classList.remove('hide'); const b = $('cmpBtn'); if (b) { b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); }
  clearTimeout(CMP.timer); CMP.timer = setTimeout(renderCompass, 3000); // no reading by then: say so
  renderCompass(); $('pointMe').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') { // iOS (and some browsers) ask first, from this tap
    try { CMP.perm = await DeviceOrientationEvent.requestPermission(); } catch (e) { CMP.perm = 'denied'; }
    renderCompass();
  }
}
function compassStop() {
  if (!CMP.on) return; CMP.on = false; window.removeEventListener(CMP_EV, onOrient); clearTimeout(CMP.timer);
  $('pointMe').classList.add('hide'); const b = $('cmpBtn'); if (b) { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); }
}
// the dial: a compass card that turns with the phone (ticks every 10°, N E S W upright), the moon (or sun) on its rim, an
// arc from "ahead" (the notch at the top) to it, and the turn in the middle. Beside it, a quarter circle shows how high
// it stands, and how far up the phone points when it is held up like a camera.
(function () {
  let t = ''; for (let a = 0; a < 360; a += 10) { const L = a % 90 === 0 ? 0 : a % 30 === 0 ? 6 : 3.5, r = Math.PI / 180 * a; if (!L) continue;
    t += '<line x1="' + (57 * Math.sin(r)).toFixed(1) + '" y1="' + (-57 * Math.cos(r)).toFixed(1) + '" x2="' + ((57 - L) * Math.sin(r)).toFixed(1) + '" y2="' + (-(57 - L) * Math.cos(r)).toFixed(1) + '" stroke="' + (L > 4 ? '#5b6894' : '#3a4670') + '" stroke-width="' + (L > 4 ? 1.6 : 1) + '"/>'; }
  $('cmpTicks').innerHTML = t;
})();
function renderCompass() {
  if (!CMP.on || !S.track || S.sel < 0) return;
  const tr = S.track, k = S.tIdx, az = tr.az[k], alt = tr.alt[k], sun = isSun(), at = Core.fmtHM(tr.t[k]), to = sun ? TX('the sun', 'zur Sonne') : TX('the moon', 'zum Mond');
  const head = CMP.got ? (Math.atan2(CMP.x, CMP.y) * 180 / Math.PI + 360) % 360 : 0, rel = ((az - head + 540) % 360) - 180; // + : turn right
  const ok = S.vis && S.vis.clr[S.sel * tr.n + k] > 0, upNow = alt > Bd().disc, ahead = CMP.got && upNow && Math.abs(rel) <= 10, col = ahead ? '#4ade80' : Bd().col, rad = Math.PI / 180;
  // the dial
  $('cmpRose').setAttribute('transform', 'rotate(' + (-head).toFixed(1) + ')'); $('cmpBodyG').setAttribute('transform', 'rotate(' + az.toFixed(1) + ')');
  $('cmpBodyG').style.display = upNow ? '' : 'none'; $('cmpBody').style.fill = col; $('cmpGlow').style.fill = col;
  const L = GER ? ['N', 'O', 'S', 'W'] : ['N', 'E', 'S', 'W'];
  $('cmpLetters').querySelectorAll('text').forEach((el, q) => { const a = (+el.dataset.a - head) * rad; el.textContent = L[q]; el.setAttribute('x', (41 * Math.sin(a)).toFixed(1)); el.setAttribute('y', (-41 * Math.cos(a)).toFixed(1)); });
  $('cmpRing').style.stroke = ahead ? '#4ade80' : '#2c375c';
  const ex = 47 * Math.sin(rel * rad), ey = -47 * Math.cos(rel * rad); // inside the rim, from ahead to the moon
  $('cmpTurn').setAttribute('d', CMP.got && upNow && !ahead ? 'M0 -47 A47 47 0 0 ' + (rel > 0 ? 1 : 0) + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1) : ''); $('cmpTurn').style.stroke = Bd().col;
  $('cmpMid').textContent = !CMP.got || !upNow ? '' : ahead ? '✓' : Math.round(Math.abs(rel)) + '°'; $('cmpMid').style.fill = ahead ? '#4ade80' : '#e8ebf7';
  $('cmpMid2').textContent = !CMP.got || !upNow || ahead ? '' : rel > 0 ? TX('to the right', 'nach rechts') : TX('to the left', 'nach links');
  $('cmpDial').style.opacity = CMP.got ? 1 : 0.45;
  // how high
  const pt = (deg, r) => [8 + r * Math.cos(deg * rad), 112 - r * Math.sin(deg * rad)], [mx, my] = pt(Math.max(0, alt), 62);
  $('cmpAltDot').setAttribute('cx', mx.toFixed(1)); $('cmpAltDot').setAttribute('cy', my.toFixed(1)); $('cmpAltDot').style.fill = col;
  $('cmpAltLine').setAttribute('x2', mx.toFixed(1)); $('cmpAltLine').setAttribute('y2', my.toFixed(1)); $('cmpAltLine').style.stroke = Bd().col;
  $('cmpAlt').style.visibility = upNow ? '' : 'hidden'; $('cmpAltTx').textContent = Math.round(alt) + TX('° up', '° hoch');
  const tilt = CMP.up != null && !sun; if (tilt) { const [tx, ty] = pt(Math.max(-5, Math.min(90, CMP.up)), 52); $('cmpTilt').setAttribute('x2', tx.toFixed(1)); $('cmpTilt').setAttribute('y2', ty.toFixed(1)); } $('cmpTilt').style.display = tilt ? '' : 'none';
  // the words: what to do, then where it is
  let go, more = '';
  if (!upNow) go = (sun ? TX('The sun', 'Die Sonne') : TX('The moon', 'Der Mond')) + TX(' is below the horizon at ', ' ist um ') + at + TX('.', ' unter dem Horizont.');
  else if (!CMP.got && CMP.perm && CMP.perm !== 'granted') go = TX('Compass access was refused. You can allow motion and orientation access in the browser’s settings.', 'Der Zugriff auf den Kompass wurde abgelehnt. Du kannst Bewegung und Ausrichtung in den Browser-Einstellungen erlauben.');
  else if (!CMP.got) go = Date.now() - CMP.since < 2900 ? TX('Waiting for the compass …', 'Warte auf den Kompass …') : TX('No compass reading. This phone may not have a compass, or this browser does not share it.', 'Kein Kompasswert. Dieses Handy hat vielleicht keinen Kompass, oder der Browser gibt ihn nicht weiter.');
  else if (ahead) {
    go = '<span class="okc">✓ ' + TX('You are facing ', 'Du schaust ') + to + '</span>';
    more = sun ? TX('Don’t look straight at it.', 'Schau nicht direkt hinein.') : TX('Look up ', 'Schau ') + Math.round(alt) + TX('°: ', '° nach oben: ') + fists(alt) + '.';
    if (tilt) { const dv = alt - CMP.up; more += ' ' + (Math.abs(dv) <= 8 ? TX('The phone points right at it.', 'Das Handy zeigt genau darauf.') : dv > 0 ? TX('Tilt the phone up a little.', 'Neige das Handy etwas nach oben.') : TX('Tilt the phone down a little.', 'Neige das Handy etwas nach unten.')); }
  } else go = (rel > 0 ? TX('Turn right ', 'Dreh dich ') : TX('Turn left ', 'Dreh dich ')) + Math.round(Math.abs(rel)) + (rel > 0 ? TX('°', '° nach rechts') : TX('°', '° nach links'));
  const where = upNow ? (sun ? TX('Sun at ', 'Sonne um ') : TX('Moon at ', 'Mond um ')) + at + ': ' + dirWord(az) + ' (' + Math.round(az) + '°), ' + Math.round(alt) + TX('° up', '° hoch') : '';
  const hid = upNow && !ok ? '<div class="badc">' + TX('From this spot it is hidden at ', 'Von diesem Platz aus ist ') + (GER ? (sun ? 'sie um ' : 'er um ') : '') + at + TX('.', ' verdeckt.') + '</div>' : '';
  $('cmpTxt').innerHTML = '<div class="go">' + go + '</div>' + (more ? '<div>' + more + '</div>' : '') + (where ? '<div class="muted">' + where + '</div>' : '') + (CMP.got ? hid : '');
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') compassStop(); });
$('cmpStop').onclick = compassStop;
