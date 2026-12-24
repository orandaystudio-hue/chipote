// Fotos compactas de la pelea para verla en otra pantalla: ~1 KB, unas 30 por segundo.
import { PART_NAMES } from './parts.js';
import { cleanLook, cleanName } from './looks.js';
const P = 250, Q = 32767, HEAD = 40, FB = 4 + PART_NAMES.length * 14, TB = 18, lim = v => Math.max(-32767, Math.min(32767, Math.round(v)));
const wPose = (d, o, c) => { for (let i = 0; i < 7; i++) d.setInt16(o + i * 2, lim(c[i] * (i < 3 ? P : Q)), true); }, rPose = (d, o) => Array.from({ length: 7 }, (_, i) => d.getInt16(o + i * 2, true) / (i < 3 ? P : Q));
const desc = (t, id) => ({ id, shape: t.shape, size: t.size, look: t.look, hue: t.hue, odd: t.odd, c: t.c, moves: moves(t) });
const moves = t => t.type !== 'fixed' || t.shake > 0;
export function packer(cast) {
  let scene = 0, next = 1, ids = new Map(), cur = null;
  const known = t => { let id = ids.get(t); if (!id) ids.set(t, id = next++ & 0xffff); return id; };
  return {
    scene(sim) { if (sim !== cur) { cur = sim; scene = scene + 1 & 0xffff; ids = new Map(); next = 1; } return { t: 'esc', id: scene, map: sim.mapId, f: sim.fighters.map(f => ({ name: f.name, look: f.cfg.look, h: !f.cpu })), things: sim.things.map(t => desc(t, known(t))) }; },
    snap(sim, at) {
      const mov = []; for (const t of sim.things) { if (!ids.has(t)) cast({ t: 'cosa', esc: scene, d: desc(t, known(t)) }); if (moves(t)) mov.push(t); }
      const n = sim.fighters.length, b = new ArrayBuffer(HEAD + n * FB + mov.length * TB), d = new DataView(b), s = sim.state, m = s.mazo?.pivot;
      d.setFloat64(0, at, true); d.setUint16(8, scene, true); d.setUint8(10, n); d.setUint8(11, mov.length); d.setInt8(12, s.hot ?? -1); d.setInt8(13, s.warm ?? -1); d.setUint8(14, m ? 1 : 0); if (m) { d.setFloat32(16, m.x, true); d.setFloat32(20, m.y, true); d.setFloat32(24, m.z, true); }
      let o = HEAD; for (const f of sim.fighters) { d.setUint8(o, (f.alive ? 1 : 0) | (f.ko > 0 ? 2 : 0)); d.setUint8(o + 1, Math.min(100, f.dmg)); d.setUint8(o + 2, f.bump * 255); d.setUint8(o + 3, Math.min(99, f.pts)); PART_NAMES.forEach((k, i) => { if (f.pose[k].c) wPose(d, o + 4 + i * 14, f.pose[k].c); }); o += FB; }
      for (const t of mov) { d.setUint16(o, known(t), true); d.setUint16(o + 2, (t.shake > 0 ? 1 : 0) | (t.fuse !== undefined && t.fuse < 1.2 ? 2 : 0), true); wPose(d, o + 4, t.c); o += TB; } return b;
    },
  };
}
export class Mirror { // imita lo que la vista lee de la simulación, a partir de las fotos
  constructor(m) { this.id = m.id; this.mapId = m.map; this.state = { hot: -1, warm: -1 }; this.things = []; this.byId = new Map(); this.buf = []; this.fighters = m.f.map(f => ({ name: cleanName(f.name), cfg: { look: cleanLook(f.look) }, human: !!f.h, pts: 0, alive: false, ko: 0, dmg: 0, bump: 0, headR: .27, pose: Object.fromEntries(PART_NAMES.map(n => [n, { p: null, c: null }])) })); m.things.forEach(d => this.addThing(d)); }
  addThing(d) { if (this.byId.has(d.id)) return; const t = { ...d, p: d.c, c: d.c }; this.byId.set(d.id, t); this.things.push(t); if (t.look === 'mazo') this.state.mazo = t; }
  push(b) { const d = new DataView(b); if (b.byteLength < HEAD || d.getUint16(8, true) !== this.id || d.getUint8(10) !== this.fighters.length) return; const at = d.getFloat64(0, true), l = this.buf; let i = l.length; while (i && l[i - 1].at > at) i--; l.splice(i, 0, { at, d }); if (l.length > 40) l.shift(); }
  sample(at) { // devuelve qué tan avanzado va el dibujo entre dos fotos
    const l = this.buf; if (!l.length) return null; while (l.length > 2 && l[1].at <= at) l.shift(); const a = l[0], b = l[1] || a, k = b === a ? 1 : Math.max(0, Math.min(1, (at - a.at) / (b.at - a.at || 1))); this.apply(a.d, 'p'); this.apply(b.d, 'c'); return k;
  }
  apply(d, w) {
    let o = HEAD; const s = this.state; s.hot = d.getInt8(12); s.warm = d.getInt8(13);
    for (const f of this.fighters) { const g = d.getUint8(o); f.alive = !!(g & 1); f.ko = g & 2 ? 1 : 0; f.dmg = d.getUint8(o + 1); f.bump = d.getUint8(o + 2) / 255; f.pts = d.getUint8(o + 3); f.headR = .27 + f.bump * .2; PART_NAMES.forEach((n, i) => { f.pose[n][w] = rPose(d, o + 4 + i * 14); }); o += FB; }
    const seen = new Set(); for (let i = d.getUint8(11); i--; o += TB) { const t = this.byId.get(d.getUint16(o, true)); if (!t) continue; seen.add(t); t.moves = true; t[w] = rPose(d, o + 4); const g = d.getUint16(o + 2, true); t.shake = g & 1; t.fuse = g & 2 ? 1 : undefined; }
    if (w === 'c') this.things = [...this.byId.values()].filter(t => !t.moves || seen.has(t)); if (d.getUint8(14) && s.mazo) s.mazo.pivot = { x: d.getFloat32(16, true), y: d.getFloat32(20, true), z: d.getFloat32(24, true) };
  }
}
