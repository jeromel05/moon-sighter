// The map under the fingers and the page from the keyboard. A pinch zooms about the fingers (it once zoomed about the
// middle of the map, so the place you were pinching slid away), the mouse wheel about the pointer, and a two-finger tap
// does not move the pin. The timeline is a slider (arrows, Page Up / Down, Home / End) and the list rows are buttons.
const L = require('./lib');
// screen position (in the canvas) of a map point, and the map point under a screen position
const geo = "const mv = document.getElementById('map'), V = __S.view, W = mv.clientWidth, H = parseFloat(mv.style.height); const toScr = (x, y) => [(x - V.cx) * V.scale + W / 2, H / 2 - (y - V.cy) * V.scale], toMap = (sx, sy) => [V.cx + (sx - W / 2) / V.scale, V.cy - (sy - H / 2) / V.scale]; const r = mv.getBoundingClientRect(); const fire = (type, id, x, y) => mv.dispatchEvent(new PointerEvent(type, { clientX: r.left + x, clientY: r.top + y, pointerType: 'touch', pointerId: id, isPrimary: id === 1, bubbles: true }));";
module.exports = [
  ...L.ready,
  // pinch: fingers at 100 and 200 px, the second moves out to 250. The place under the fingers' middle (150 px) ends up
  // under their new middle (175 px), and the map is 1.5 times bigger
  { eval: geo + " const s0 = V.scale, p = toMap(150, 150); fire('pointerdown', 1, 100, 150); fire('pointerdown', 2, 200, 150); for (let x = 210; x <= 250; x += 10) fire('pointermove', 2, x, 150); fire('pointerup', 2, 250, 150); fire('pointerup', 1, 100, 150); const q = toScr(p[0], p[1]); [Math.round(q[0]), Math.round(q[1]), Math.round(V.scale / s0 * 100) / 100]", label: 'pinch zooms about the fingers', expect: (v) => (Math.abs(v[0] - 175) <= 1 && Math.abs(v[1] - 150) <= 1 && v[2] === 1.5) || v },
  // the mouse wheel: the place under the pointer stays under it
  { eval: geo + " const p = toMap(60, 80); mv.dispatchEvent(new WheelEvent('wheel', { clientX: r.left + 60, clientY: r.top + 80, deltaY: -200, bubbles: true, cancelable: true })); const q = toScr(p[0], p[1]); [Math.round(q[0]), Math.round(q[1])]", label: 'wheel zooms about the pointer', expect: (v) => (Math.abs(v[0] - 60) <= 1 && Math.abs(v[1] - 80) <= 1) || v },
  // two fingers down and up without moving: no tap, the pin stays
  { eval: geo + " const pin = document.getElementById('latlon').value; fire('pointerdown', 1, 120, 120); fire('pointerdown', 2, 180, 160); fire('pointerup', 1, 120, 120); fire('pointerup', 2, 180, 160); [pin, document.getElementById('latlon').value]", label: 'a two-finger tap leaves the pin', expect: (v) => v[0] === v[1] || v },
  // one finger tap still moves it
  { eval: geo + " const pin = document.getElementById('latlon').value; fire('pointerdown', 1, 120, 120); fire('pointerup', 1, 120, 120); [pin, document.getElementById('latlon').value]", label: 'a one-finger tap moves the pin', expect: (v) => v[0] !== v[1] || v },
  L.pin(52.4990, 13.4177), ...L.search,
  // the timeline from the keyboard: a slider that screen readers can read
  { eval: "const tl = document.getElementById('tl'); tl.focus(); const k0 = __S.tIdx, key = (k) => tl.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); key('ArrowRight'); const a = __S.tIdx - k0; key('PageDown'); const b = __S.tIdx - k0; key('End'); const c = __S.tIdx === __S.track.n - 1; [a, b, c, tl.getAttribute('role'), tl.getAttribute('aria-valuenow') === String(__S.tIdx), tl.getAttribute('aria-valuetext')]", label: 'timeline: arrows, Page Down, End', expect: (v) => (v[0] === 1 && v[1] === -11 && v[2] && v[3] === 'slider' && v[4] && /^08:00, moon/.test(v[5])) || v },
  // the spoken time: its two lines with a comma between them; a key with Alt (Back) or Ctrl is the browser's, not the slider's
  { eval: "const tl = document.getElementById('tl'), t1 = document.querySelector('#tNow .t1').textContent.trim(), t2 = document.querySelector('#tNow .t2').textContent.trim(); [tl.getAttribute('aria-valuetext'), t1.replace(/^(\\d\\d:\\d\\d) ?/, '$1, ') + (t2 ? ', ' + t2 : '')]", label: 'spoken time', expect: (v) => v[0].replace(/\s+/g, ' ') === v[1].replace(/\s+/g, ' ') || v },
  { eval: "const tl = document.getElementById('tl'), k0 = __S.tIdx; for (const m of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }]) tl.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: 'ArrowLeft', bubbles: true, cancelable: true }, m))); __S.tIdx - k0", label: 'Alt, Ctrl, Cmd + arrow: not the slider', expect: (v) => v === 0 || v },
  // a best spot from the keyboard: Enter on its row chooses it
  { eval: "const row = document.querySelector('#top .it'); row.focus(); row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 300)); [document.activeElement === row || document.querySelector('#top .it.on') !== null, __S.sel === +row.dataset.i, row.getAttribute('role'), row.tabIndex]", label: 'Enter on a best spot', expect: (v) => (v[0] && v[1] && v[2] === 'button' && v[3] === 0) || v },
  L.noErrors
];
