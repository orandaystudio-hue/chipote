// Mapas: geometría física, peligros y reglas para que los rivales no se avienten solos.
const ring = (r, y = 0) => [0, 3, 1, 4, 2, 5].map(i => [Math.cos(i * Math.PI / 3) * r, y, Math.sin(i * Math.PI / 3) * r]);
import { qaxis, qrot, V, DT, R } from './sim.js';
const center = () => ({ x: 0, y: 0, z: 0 });
export const MAPS = {
  lobby: {
    name: 'Sala', sandbox: true, killY: -5, spawns: [-3.6, -2.15, -.7, .7, 2.15, 3.6].map(x => [x, 0, .3]), safe: center,
    build(s) { s.add({ shape: 'box', size: [9.6, .6, 4], pos: [0, -.3, 0], look: 'stage' }); s.add({ shape: 'ball', size: [.42], pos: [0, 1, -1], type: 'dyn', mass: 2.5, look: 'lime', bounce: .6, damp: .3 }); },
  },
  azotea: {
    name: 'La azotea', tip: 'Cuidado con el tinaco rodante.', killY: -5, safe: center,
    spawns: [[-3.5, 0, -2], [3.5, 0, 2], [-3.5, 0, 2.2], [3.2, 0, -1.6], [0, 0, 3], [0, 0, -1.2]],
    build(s) {
      s.add({ shape: 'box', size: [12.5, 1, 8.5], pos: [0, -.5, 0], look: 'roof' });
      s.add({ shape: 'box', size: [2.4, 1.3, 1.7], pos: [0, .65, -3.3], look: 'room' });
      for (const [x, z] of [[-5.9, -3.2], [-5.9, 3.2], [5.9, -3.2], [5.9, 3.2]]) s.add({ shape: 'box', size: [.5, .5, 1.9], pos: [x, .25, z], look: 'brick' });
      s.add({ shape: 'cyl', size: [.42, .9], pos: [-1.9, .5, -3.4], type: 'dyn', mass: 9, look: 'tank' });
      s.add({ shape: 'box', size: [.7, .7, .7], pos: [2.2, .4, -3.2], type: 'dyn', mass: 5, look: 'crate' });
      s.add({ shape: 'box', size: [.7, .7, .7], pos: [2.3, 1.12, -3.2], type: 'dyn', mass: 5, look: 'crate' });
      s.state.next = 9;
    },
    step(s) {
      const S = s.state;
      if (s.time > S.next) { S.next = s.time + 11; S.side = s.rng() < .5 ? -1 : 1; S.z = -1.2 + s.rng() * 4; S.go = s.time + 1.3; s.emit('warn', { pos: { x: S.side * 5, y: .5, z: S.z }, text: '¡Ahí va el tinaco!' }); }
      if (S.go && s.time > S.go) {
        S.go = 0; const t = s.add({ shape: 'cyl', size: [.72, 1.7], pos: [S.side * 8.5, 1.8, S.z], rot: qaxis(1, 0, 0, Math.PI / 2), type: 'dyn', mass: 26, look: 'tinaco', danger: 34, damp: 0 });
        t.body.setLinvel({ x: -S.side * 8.5, y: 0, z: 0 }, true); t.body.setAngvel({ x: 0, y: 0, z: S.side * 11 }, true);
      }
    },
  },
  comal: {
    name: 'El comal', tip: 'Se ladea con tu peso. Lo rojo quema.', killY: -3.2, safe: center,
    spawns: ring(3.2, .1),
    build(s) {
      const post = s.add({ shape: 'cyl', size: [.5, 3], pos: [0, -2.2, 0], look: 'post' });
      const c = s.add({ shape: 'cyl', size: [5.4, .4], pos: [0, -.2, 0], type: 'dyn', group: 'world', mass: 420, look: 'comal', platform: true, damp: .5 });
      const j = s.world.createImpulseJoint(R.JointData.spherical({ x: 0, y: 2, z: 0 }, { x: 0, y: 0, z: 0 }), post.body, c.body, true); j.setContactsEnabled(false);
      for (const a of [.8, 3.9]) s.add({ shape: 'ball', size: [.42], pos: [Math.cos(a) * 2.4, .5, Math.sin(a) * 2.4], type: 'dyn', mass: 4, look: 'lime', damp: .6 });
      Object.assign(s.state, { c, hot: -1, warm: -1, next: 6 });
    },
    sector(s, p) { const o = qrot({ ...s.state.c.body.rotation(), w: -s.state.c.body.rotation().w }, { x: p.x, y: 0, z: p.z }); return Math.floor(((Math.atan2(o.z, o.x) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 3)) % 6; },
    step(s) {
      const S = s.state, b = S.c.body, up = qrot(b.rotation(), { x: 0, y: 1, z: 0 }), w = b.angvel(), ax = V.cross(up, { x: 0, y: 1, z: 0 }), sin = V.len(ax), k = 5200 * (1 + 14 * sin * sin);
      b.applyTorqueImpulse({ x: (ax.x * k - w.x * 1500) * DT, y: -w.y * 3000 * DT, z: (ax.z * k - w.z * 1500) * DT }, true);
      if (s.time > S.next) {
        if (S.warm < 0) { S.hot = -1; S.warm = Math.floor(s.rng() * 6); S.next = s.time + 1.6; s.emit('sizzle', {}); }
        else { S.hot = S.warm; S.warm = -1; S.next = s.time + 3; }
      }
      if (S.hot >= 0) for (const f of s.fighters) if (f.alive && !f.hazardCd) {
        const p = s.pos(f); if (p.y > 1.4 || p.y < -1 || Math.hypot(p.x, p.z) < .8 || this.sector(s, p) !== S.hot || (!f.ground && !f.ko)) continue;
        f.hazardCd = 1; const n = V.norm({ x: p.x, y: 0, z: p.z }); s.hit(f, 'torso', n, 15, null, 'burn'); s.kick(f, { x: n.x, y: 6, z: n.z }); f.noHover = .3;
      }
    },
    avoid(s, p) { const S = s.state, h = S.warm >= 0 ? S.warm : S.hot; if (h < 0 || this.sector(s, p) !== h) return null; const n = V.norm({ x: -p.z, y: 0, z: p.x }); return n; },
  },
  trajineras: {
    name: 'Las trajineras', tip: 'Flotan de verdad y se separan. No caigas al agua.', killY: -1.5,
    spawns: [[-2.1, .3, -2.6], [2.1, .3, 2.6], [-2.1, .3, 2.6], [2.1, .3, -2.6], [-2.1, .3, 0], [2.1, .3, 0]],
    safe(s, p) { const S = s.state; return S.boats.map(b => b.body.translation()).sort((a, b) => Math.hypot(a.x - p.x, (a.z - p.z) * .4) - Math.hypot(b.x - p.x, (b.z - p.z) * .4))[0]; },
    build(s) {
      s.state.boats = [-1, 1].map(k => {
        const b = s.add({ shape: 'box', size: [3.3, .7, 8.6], pos: [k * 2.1, -.05, 0], type: 'dyn', group: 'world', mass: 330, look: 'boat', platform: true, damp: .4, hue: k });
        // arco de flores: postes y travesaño con colisión real
        for (const [x, y, w, h] of [[-1.5, 1.25, .16, 1.9], [1.5, 1.25, .16, 1.9], [0, 2.25, 3.2, .22]]) {
          const c = s.world.createCollider(R.ColliderDesc.cuboid(w / 2, h / 2, .08).setTranslation(x, y, -4.1).setMass(1).setCollisionGroups(((1 << 9) << 16 | 0xffff) >>> 0), b.body); s.owner.set(c.handle, { thing: b });
        }
        b.home = k; return b;
      });
      for (const [x, z] of [[-2, 1], [2, -1]]) s.add({ shape: 'box', size: [.6, .5, .6], pos: [x, .7, z], type: 'dyn', mass: 4, look: 'crate' });
      s.state.wave = 12;
    },
    step(s) {
      const S = s.state, gap = 2.15 + .55 * (1 - Math.cos(s.time * .32)) * .8;
      for (const b of S.boats) {
        const B = b.body, t = B.translation(), v = B.linvel(), w = B.angvel(), q = B.rotation();
        for (const [x, z] of [[-1.4, -3.8], [1.4, -3.8], [-1.4, 3.8], [1.4, 3.8]]) {
          const o = qrot(q, { x, y: -.35, z }), at = V.add(t, o), water = -.42 + Math.sin(s.time * 1.5 + at.z * .5 + at.x) * .07, pv = v.y + w.z * o.x - w.x * o.z;
          B.applyImpulseAtPoint({ x: 0, y: Math.max(0, (water - at.y) * 5000 + 1485 * (s.g / 18) * .2 - pv * 420) * DT, z: 0 }, at, true);
        }
        const yaw = 2 * Math.atan2(q.y, q.w);
        B.applyImpulse({ x: ((b.home * gap - t.x) * 700 - v.x * 420) * DT, y: 0, z: (-t.z * 700 - v.z * 420) * DT }, true);
        B.applyTorqueImpulse({ x: 0, y: (-yaw * 6000 - w.y * 3000) * DT, z: 0 }, true);
      }
      if (s.time > S.wave) { S.wave = s.time + 12; s.emit('warn', { pos: { x: 0, y: 0, z: 3 }, text: '¡Viene ola!' }); S.hitAt = s.time + 1.2; }
      if (S.hitAt && s.time > S.hitAt) { S.hitAt = 0; const d = s.rng() < .5 ? -1 : 1; S.boats.forEach(b => b.body.applyTorqueImpulse({ x: 0, y: 0, z: d * 900 }, true)); s.emit('quake', { soft: true }); s.fighters.forEach(f => { if (f.alive && f.ground) s.kick(f, { x: -d * 2, y: 1, z: 0 }); }); }
    },
  },
  feria: {
    name: 'La feria', tip: 'El piso gira y el mazo no perdona.', killY: -4,
    spawns: ring(3.6),
    safe(s, p) { const l = Math.hypot(p.x, p.z) || 1; return { x: p.x / l * 2.4, y: 0, z: p.z / l * 2.4 }; },
    build(s) {
      const S = s.state; S.disc = s.add({ shape: 'cyl', size: [5.6, .5], pos: [0, -.25, 0], type: 'spin', look: 'carousel' });
      s.add({ shape: 'cyl', size: [.65, 3], pos: [0, 1.5, 0], look: 'pole' });
      S.mazo = s.add({ shape: 'ball', size: [.72], pos: [0, 9, 0], type: 'kin', look: 'mazo', danger: 38, noGrab: true, group: 'prop' }); S.spin = .2;
    },
    step(s) {
      const S = s.state, t = s.time, dir = Math.floor(t / 13) % 2 ? -1 : 1, want = dir * Math.min(.25 + t * .009, 1);
      S.spin += (want - S.spin) * .02; S.disc.body.setAngvel({ x: 0, y: S.spin, z: 0 }, true);
      const a = Math.sin(t * 1.5) * 1.25 * Math.min(1, .75 + t / 40), turn = t * .13, L = 7, r = Math.sin(a) * L, off = 2.9;
      const n = { x: Math.cos(turn) * r - Math.sin(turn) * off, y: 7.85 - Math.cos(a) * L + Math.max(0, 6 - t) * 1.2, z: Math.sin(turn) * r + Math.cos(turn) * off };
      const o = S.mazo.body.translation(); S.mazo.vel = V.mul(V.sub(n, o), 60); if (V.len(S.mazo.vel) > 40) S.mazo.vel = { x: 0, y: 0, z: 0 };
      S.mazo.body.setNextKinematicTranslation(n); S.mazo.pivot = { x: -Math.sin(turn) * off, y: 7.85, z: Math.cos(turn) * off };
    },
    avoid(s, p) { const m = s.state.mazo, b = m.body.translation(), v = m.vel; if (!v || b.y > 3.2) return null; const dx = p.x - b.x, dz = p.z - b.z; if (Math.hypot(dx, dz) > 2.6 || dx * v.x + dz * v.z < 0) return null; const l = Math.hypot(v.x, v.z) || 1, k = dx * -v.z + dz * v.x > 0 ? 1 : -1; return { x: -v.z / l * k, y: 0, z: v.x / l * k }; },
  },
  pastel: {
    name: 'El pastel', tip: 'Se desmorona por rebanadas. No te quedes en la orilla.', killY: -5, safe: center,
    spawns: [[-2.6, 0, -2.6], [2.6, 0, 2.6], [-2.6, 0, 2.6], [2.6, 0, -2.6], [.4, 0, 3], [-.4, 0, -3]],
    build(s) {
      const S = s.state; S.tiles = []; const n = 1.75;
      for (let i = -3; i < 3; i++) for (let j = -3; j < 3; j++) {
        const x = (i + .5) * n, z = (j + .5) * n, d = Math.hypot(x, z); if (d > 5.7) continue;
        S.tiles.push(Object.assign(s.add({ shape: 'box', size: [n, 1.2, n], pos: [x, -.6, z], look: 'cake', odd: (i + j) & 1 }), { d: d + s.rng() * 1.2, x, z }));
      }
      S.tiles.sort((a, b) => b.d - a.d); S.next = 7; S.shaking = [];
      for (const [x, z] of [[-1, 3.4], [1.2, -3.5]]) s.add({ shape: 'cyl', size: [.2, 1.5], pos: [x, .76, z], type: 'dyn', mass: 3, look: 'candle' });
      s.add({ shape: 'ball', size: [.48], pos: [0, .6, 0], type: 'dyn', mass: 5, look: 'cherry', damp: .5 });
    },
    step(s) {
      const S = s.state;
      if (s.time > S.next && S.tiles.length > 4) { const t = S.tiles.shift(); t.shake = 1.7; S.shaking.push(t); S.next = s.time + Math.max(1.2, 2.9 - s.time * .03); s.emit('crack', { pos: { x: t.x, y: 0, z: t.z } }); }
      for (const t of [...S.shaking]) if ((t.shake -= DT) <= 0) { S.shaking.splice(S.shaking.indexOf(t), 1); t.type = 'dyn'; t.body.setBodyType(R.RigidBodyType.Dynamic, true); t.col.setMass(60); t.body.setLinvel({ x: 0, y: -2, z: 0 }, true); t.body.setAngvel({ x: s.rng() - .5, y: 0, z: s.rng() - .5 }, true); }
    },
    avoid(s, p) { const t = s.state.shaking.find(t => Math.abs(t.x - p.x) < 1.2 && Math.abs(t.z - p.z) < 1.2); return t ? V.norm({ x: -p.x, y: 0, z: -p.z }) : null; },
  },
  brincolin: {
    name: 'El brincolín', tip: 'Brincas altísimo. Si se infla una esquina, quítate.', killY: -5, safe: center, spawns: ring(3.1),
    build(s) {
      s.add({ shape: 'box', size: [10.4, 1.2, 9], pos: [0, -.6, 0], look: 'inflable', bounce: .85, bouncy: true });
      for (const x of [-4.8, 4.8]) for (const z of [-4.1, 4.1]) s.add({ shape: 'cyl', size: [.42, 1.9], pos: [x, .95, z], look: 'torre', bounce: .9 });
      for (const [x, z] of [[-1.5, 0], [1.6, .6]]) s.add({ shape: 'ball', size: [.5], pos: [x, 1, z], type: 'dyn', mass: 2, look: 'lime', bounce: .9, damp: .2 });
      Object.assign(s.state, { hot: -1, warm: -1, next: 8 });
    },
    corner: p => (p.x > 0 ? 1 : 0) + (p.z > 0 ? 2 : 0),
    step(s) {
      const S = s.state; if (s.time < S.next) return;
      if (S.warm < 0) { S.warm = Math.floor(s.rng() * 4); S.next = s.time + 1.7; s.emit('warn', { pos: { x: S.warm & 1 ? 2.5 : -2.5, y: 0, z: S.warm & 2 ? 2.2 : -2.2 }, text: '¡Se infla esa esquina!' }); return; }
      for (const f of s.fighters) { const p = s.pos(f); if (f.alive && p.y > 0 && p.y < 1.6 && this.corner(p) === S.warm) { s.kick(f, { x: Math.sign(p.x) * 2.6, y: 9, z: Math.sign(p.z) * 2.2 }); f.noHover = .3; f.stagger = .35; } }
      s.emit('quake', { soft: true }); S.warm = -1; S.next = s.time + 7;
    },
    avoid(s, p) { return s.state.warm >= 0 && this.corner(p) === s.state.warm ? V.norm({ x: -p.x, y: 0, z: -p.z }) : null; },
  },
};
export const ARENAS = ['brincolin', 'azotea', 'comal', 'trajineras', 'feria', 'pastel'];
