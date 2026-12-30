// ---------- 3D view ----------
// Two hand-rolled 3D scenes on a 2D canvas (no library): the sky dome over the observer, and Earth with the moon's orbit.
// The view has its own clock (V3.t) spanning 30 days from the selected night, driven by play/pause, speed, a scrubber and day steps.
const cv3 = $('v3');
const V3D = { get sky() { return [south() ? 0 : Math.PI, 0.42]; }, orbit: [-0.6, 0.38] }; // default [yaw, pitch]: the sky looks toward the equator (south, or north in the southern hemisphere) from a little above
const DAY = 86400000, SPAN_D = 30, SLIDE_MS = 600000; // scrubber step: 10 min
const V3 = { view: 'sky', ang: { sky: V3D.sky.slice(), orbit: V3D.orbit.slice() }, zoom: { sky: 1, orbit: 1 }, t: 0, t0: 0, t1: 0, playing: false, passes: new Map(), orbKey: '', orb: null, capAt: 0, capKey: '', stars: false, w: 0, h: 0, dpr: 0, queued: false, easeId: 0 };
function range3() { const [y, m, d] = S.date.split('-').map(Number); V3.t0 = Core.localToUTC(y, m, d, 12, 0); V3.t1 = V3.t0 + SPAN_D * DAY; }
function cur3Time() {
  if (S.track && S.track.n) return S.track.t[Math.max(0, Math.min(S.track.n - 1, S.tIdx))];
  const [y, m, d] = S.date.split('-').map(Number); return Core.localToUTC(y, m, d, 22, 0);
}
function setT3(t) { range3(); V3.t = Math.max(V3.t0, Math.min(V3.t1, t)); $('v3slider').value = Math.round((V3.t - V3.t0) / SLIDE_MS); }
// follows the page's date and timeline, except while playing
function sync3D() { if (!S.date) return; if (V3.playing) range3(); else setT3(cur3Time()); draw3D(); }
function queue3D() { if (V3.queued || V3.playing) return; V3.queued = true; requestAnimationFrame(() => { V3.queued = false; draw3D(); }); }
// the night a moment belongs to: before noon counts as the previous evening's night
// calendar date (in the place's time zone) of an instant, for labels; nightOf() files a daytime or after-midnight pass under the evening before
function calDay(t) { const p = Core.localParts(t); return p.y + '-' + two(p.m) + '-' + two(p.d); }
function nightOf(t) { const p = Core.localParts(t), ds = p.y + '-' + two(p.m) + '-' + two(p.d); return p.h < 12 ? addDays(ds, -1) : ds; }
// (the formatters are kept, as making one is slow: with and without the weekday)
const DAYF = [{}, { weekday: 'short' }].map((o) => new Intl.DateTimeFormat(LOCALE, Object.assign({ day: 'numeric', month: 'short', timeZone: 'UTC' }, o)));
const fmtDay = (ds, wd) => DAYF[wd ? 1 : 0].format(new Date(ds + 'T12:00:00Z'));
// perspective projection: yaw around the vertical axis, then tilt the camera down by pitch
function camera() {
  const [yaw, p] = V3.ang[V3.view], cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(p), sp = Math.sin(p);
  return { cy, sy, cp, sp, right: [cy, -sy, 0], up: [sy * sp, cy * sp, cp], toCam: [-sy * cp, -cy * cp, sp] };
}
function makeProj(cx, cyy, scale) {
  const k0 = camera(), D = 4.5;
  return (x, y, z) => { const x1 = x * k0.cy - y * k0.sy, y1 = x * k0.sy + y * k0.cy, u = y1 * k0.sp + z * k0.cp, dep = y1 * k0.cp - z * k0.sp, k = D / (D + dep); return [cx + x1 * k * scale, cyy - u * k * scale, dep, k]; };
}
const RADc = Math.PI / 180;
const dome = (alt, az) => [Math.cos(alt * RADc) * Math.sin(az * RADc), Math.cos(alt * RADc) * Math.cos(az * RADc), Math.sin(alt * RADc)];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// text with a dark halo so it stays readable over arcs and walls
function label(c, txt, x, y, col, size, align) {
  c.font = (size || 11) + 'px system-ui'; c.textAlign = align || 'center'; c.lineJoin = 'round';
  const w = c.measureText(txt).width, Wc = V3.w || 9999; x = (align === 'left') ? Math.max(4, Math.min(x, Wc - w - 4)) : Math.max(w / 2 + 4, Math.min(x, Wc - w / 2 - 4));
  c.lineWidth = 3.5; c.strokeStyle = 'rgba(6,10,24,.85)'; c.strokeText(txt, x, y); c.fillStyle = col; c.fillText(txt, x, y);
}
// queued labels, placed most important first; a label that would overlap one already placed (or a box in `keep`,
// e.g. the moon and sun discs) tries its fallback offsets `dys`, then is dropped. Keeps a small canvas readable.
function placeLabels(c, labs, keep) {
  const boxes = keep.slice(), Wc = V3.w || 9999;
  labs.sort((a, b) => b.pri - a.pri);
  for (const L of labs) {
    c.font = L.size + 'px system-ui'; const w = c.measureText(L.txt).width, x = Math.max(w / 2 + 4, Math.min(L.x, Wc - w / 2 - 4));
    for (const dy of L.dys || [0]) {
      const y = L.y + dy, b = [x - w / 2 - 2, y - L.size * 0.8 - 1, x + w / 2 + 2, y + 3];
      if (b[1] < 2 || b[3] > (V3.h || 9999) - 2 || boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue;
      boxes.push(b); label(c, L.txt, x, y, L.col, L.size); break;
    }
  }
}
