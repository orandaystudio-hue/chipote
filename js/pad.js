// Control táctil: palanca que aparece donde pones el pulgar y tres botones.
export const BTN = { punch: 1, grab: 2, jump: 4 };
export class Pad {
  constructor(el, onChange) {
    this.s = { x: 0, z: 0, b: 0, n: [0, 0, 0] }; this.onChange = onChange;
    el.innerHTML = `<div class="stickzone"><div class="stick"><i></i></div></div><div class="btns"><button type="button" class="b grab" data-b="grab"><b>Agarra</b><small>mantén</small></button><button type="button" class="b jump" data-b="jump"><b>Salta</b></button><button type="button" class="b punch" data-b="punch"><b>Pega</b><small>mantén: cabezazo</small></button></div>`;
    const z = el.querySelector('.stickzone'), st = el.querySelector('.stick'), nub = st.firstElementChild; let id = null, ox = 0, oy = 0;
    const move = e => { const R = st.offsetWidth * .38; let dx = (e.clientX - ox) / R, dy = (e.clientY - oy) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } nub.style.transform = `translate(${dx * R}px,${dy * R}px)`; const dead = l < .14; this.set(dead ? 0 : dx, dead ? 0 : dy); };
    z.addEventListener('pointerdown', e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; z.setPointerCapture(id); const r = z.getBoundingClientRect(), h = st.offsetWidth / 2; ox = Math.max(r.left + h, Math.min(r.right - h, e.clientX)); oy = Math.max(r.top + h, Math.min(r.bottom - h, e.clientY)); st.style.left = ox - r.left + 'px'; st.style.top = oy - r.top + 'px'; st.classList.add('on'); move(e); });
    z.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
    const end = e => { if (e.pointerId !== id) return; id = null; nub.style.transform = ''; st.style.left = st.style.top = ''; st.classList.remove('on'); this.set(0, 0); }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) z.addEventListener(t, end);
    el.querySelectorAll('.b').forEach(b => { const k = b.dataset.b, held = new Set(); b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); held.add(e.pointerId); b.classList.add('on'); this.btn(k, true); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, e => { if (!held.delete(e.pointerId) || held.size) return; b.classList.remove('on'); this.btn(k, false); }); });
    el.addEventListener('contextmenu', e => e.preventDefault()); el.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  }
  set(x, z) { this.s.x = x; this.s.z = z; this.onChange(this.s); }
  btn(k, down) { const m = BTN[k]; if (down) { this.s.b |= m; this.s.n[[1, 2, 4].indexOf(m)]++; navigator.vibrate?.(8); } else this.s.b &= ~m; this.onChange(this.s); }
  clear() { this.s.x = this.s.z = this.s.b = 0; this.onChange(this.s); }
}
