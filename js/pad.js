// Control táctil: palanca que aparece donde pones el pulgar y tres botones.
export const BTN = { punch: 1, grab: 2, jump: 4 };
export class Pad {
  constructor(el, onChange) {
    this.s = { x: 0, z: 0, b: 0, n: [0, 0, 0] }; this.onChange = onChange;
    el.innerHTML = `<div class="stickzone"><div class="stick"><i></i></div></div><div class="btns"><button type="button" class="b grab" data-b="grab"><b>Agarra</b><small>mantén</small></button><button type="button" class="b jump" data-b="jump"><b>Salta</b></button><button type="button" class="b punch" data-b="punch"><b>Pega</b><small>mantén: cabezazo</small></button></div>`;
    const z = el.querySelector('.stickzone'), st = el.querySelector('.stick'), nub = st.firstElementChild; let id = null, ox = 0, oy = 0;
    const move = e => { const R = st.offsetWidth * .38; let dx = (e.clientX - ox) / R, dy = (e.clientY - oy) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } nub.style.transform = `translate(${dx * R}px,${dy * R}px)`; const m = Math.min(l, 1), g = m < .1 ? 0 : Math.min(1, (m - .1) / .55) / (m || 1); this.set(dx * g, dy * g); if (l > 1.5) { ox += (e.clientX - ox) * .25; oy += (e.clientY - oy) * .25; } };
    z.addEventListener('pointerdown', e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; z.setPointerCapture(id); const r = z.getBoundingClientRect(), h = st.offsetWidth / 2; ox = Math.max(r.left + h, Math.min(r.right - h, e.clientX)); oy = Math.max(r.top + h, Math.min(r.bottom - h, e.clientY)); st.style.left = ox - r.left + 'px'; st.style.top = oy - r.top + 'px'; st.classList.add('on'); move(e); });
    z.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
    const end = e => { if (e.pointerId !== id) return; id = null; nub.style.transform = ''; st.style.left = st.style.top = ''; st.classList.remove('on'); this.set(0, 0); }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) z.addEventListener(t, end);
    // toda la zona derecha cuenta: gana el botón más cercano al pulgar, y se puede deslizar entre botones
    const zone = el.querySelector('.btns'), bs = [...el.querySelectorAll('.b')], on = new Map();
    const near = e => { let best = null, d = 1e9; for (const b of bs) { const r = b.getBoundingClientRect(), q = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) - r.width / 2; if (q < d) { d = q; best = b; } } return d < 70 ? best : null; };
    const swap = (id, b) => { const old = on.get(id); if (old === b) return; if (b) on.set(id, b); else on.delete(id); if (old && ![...on.values()].includes(old)) { old.classList.remove('on'); this.btn(old.dataset.b, false); } if (b && !b.classList.contains('on')) { b.classList.add('on'); this.btn(b.dataset.b, true); } };
    zone.addEventListener('pointerdown', e => { const b = near(e); if (!b) return; e.preventDefault(); try { zone.setPointerCapture(e.pointerId); } catch { /* el toque ya terminó */ } swap(e.pointerId, b); });
    zone.addEventListener('pointermove', e => { const old = on.get(e.pointerId); if (!old) return; const r = old.getBoundingClientRect(); if (Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) < r.width * .75) return; const b = near(e); if (b) swap(e.pointerId, b); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(t, e => swap(e.pointerId, null));
    el.addEventListener('contextmenu', e => e.preventDefault()); el.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  }
  set(x, z) { this.s.x = x; this.s.z = z; this.onChange(this.s); }
  btn(k, down) { const m = BTN[k]; if (down) { this.s.b |= m; this.s.n[[1, 2, 4].indexOf(m)]++; navigator.vibrate?.(12); } else this.s.b &= ~m; this.onChange(this.s); }
  clear() { this.s.x = this.s.z = this.s.b = 0; this.onChange(this.s); }
}
