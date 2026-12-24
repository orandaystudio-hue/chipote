// CHIPOTE: simulación física. No sabe nada de gráficos, así que también corre en Node para pruebas.
import RAPIER from '../vendor/rapier.js';
import { MAPS } from './maps.js';
import { PARTS, PART_NAMES } from './parts.js';
export { PART_NAMES };
export const R = RAPIER;
export const DT = 1 / 60;
export const G = 18;

export const V = {
  add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }),
  sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }),
  mul: (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s }),
  len: a => Math.hypot(a.x, a.y, a.z),
  norm: a => { const l = Math.hypot(a.x, a.y, a.z) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; },
  cross: (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }),
};
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const qmul = (a, b) => ({
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z });
const qconj = q => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
export const qaxis = (x, y, z, a) => { const s = Math.sin(a / 2); return { x: x * s, y: y * s, z: z * s, w: Math.cos(a / 2) }; };
export const qrot = (q, v) => { const r = qmul(qmul(q, { ...v, w: 0 }), qconj(q)); return { x: r.x, y: r.y, z: r.z }; };
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export const B_WORLD = 1 << 9, B_PROP = 1 << 8, ALL = 0xffff;
export const groups = (member, filter) => ((member << 16) | filter) >>> 0;

const MASS = Object.values(PARTS).reduce((s, p) => s + p.m, 0);
const STAND = .82, TIP = { x: 0, y: -.17, z: 0 };

export const LEVELS = {
  tranqui:  { name: 'Tranqui', react: .5, aggro: .4, speed: .78, power: .7, grab: .25, tough: .85 },
  picante:  { name: 'Picante', react: .24, aggro: .7, speed: .93, power: .92, grab: .6, tough: 1 },
  infierno: { name: 'Infierno', react: .09, aggro: .96, speed: 1.06, power: 1.12, grab: .95, tough: 1.3 },
};
export const CURSES = {
  luna:    { name: 'Gravedad de luna', desc: 'Todos flotan. Un empujón y adiós.' },
  jabon:   { name: 'Piso enjabonado', desc: 'Nadie frena. Cuidado con la orilla.' },
  cabezon: { name: 'Cabezones', desc: 'Todos empiezan con el chipote al máximo.' },
  temblor: { name: 'Temblor', desc: 'El suelo sacude a todos cada rato.' },
  lluvia:  { name: 'Lluvia de cuetes', desc: 'Caen piñatas que explotan desde el inicio.' },
  turbo:   { name: 'Turbo madrazo', desc: 'Cada golpe empuja al doble.' },
};

export class Sim {
  constructor({ map, fighters, curse = null, rng = Math.random }) {
    this.rng = rng; this.curse = curse; this.time = 0; this.events = []; this.things = []; this.fighters = [];
    this.owner = new Map(); this.dangers = []; this.bombs = []; this.fallen = []; this.over = false; this.winner = null;
    this.g = curse === 'luna' ? 7 : G;
    this.world = new R.World({ x: 0, y: -this.g, z: 0 });
    this.world.timestep = DT;
    this.map = MAPS[map]; this.mapId = map; this.state = {};
    this.map.build(this);
    fighters.forEach((f, i) => this.spawn(f, i));
    this.world.step(); this.snap(); this.snap();
    this.nextBomb = curse === 'lluvia' ? 4 : 75; this.nextQuake = 5;
  }
  free() { this.world.free(); }
  emit(t, d) { this.events.push({ t, ...d }); }

  // --- objetos del mundo ---
  add({ shape, size, pos, rot, type = 'fixed', mass, look, friction = .8, bounce = 0, danger = 0, group, damp = .1, ...extra }) {
    const bd = ({ fixed: R.RigidBodyDesc.fixed, dyn: R.RigidBodyDesc.dynamic, spin: R.RigidBodyDesc.kinematicVelocityBased, kin: R.RigidBodyDesc.kinematicPositionBased })[type]();
    bd.setTranslation(...pos).setLinearDamping(damp).setAngularDamping(damp * 2);
    if (rot) bd.setRotation(rot);
    const body = this.world.createRigidBody(bd);
    const cd = shape === 'box' ? R.ColliderDesc.cuboid(size[0] / 2, size[1] / 2, size[2] / 2)
      : shape === 'cyl' ? R.ColliderDesc.cylinder(size[1] / 2, size[0]) : R.ColliderDesc.ball(size[0]);
    const prop = group === 'prop' || (type === 'dyn' && group !== 'world');
    cd.setFriction(friction).setRestitution(bounce).setCollisionGroups(groups(prop ? B_PROP : B_WORLD, ALL));
    if (mass) cd.setMass(mass);
    const thing = { shape, size, look, body, danger, type, ...extra, p: null, c: null };
    thing.col = this.world.createCollider(cd, body);
    this.things.push(thing); this.owner.set(thing.col.handle, { thing });
    if (danger) this.dangers.push(thing);
    return thing;
  }
  remove(thing) {
    if (thing.gone) return;
    this.fighters.forEach(f => f.hands.forEach(h => { if (h.joint && h.body === thing.body) this.letGo(f, h); }));
    thing.gone = true; this.owner.delete(thing.col.handle);
    this.world.removeRigidBody(thing.body);
    this.things = this.things.filter(t => t !== thing); this.dangers = this.dangers.filter(t => t !== thing);
  }

  // --- peleadores ---
  spawn(cfg, i) {
    const [sx, sy, sz] = this.map.spawns[i % this.map.spawns.length];
    const f = {
      i, cfg, name: cfg.name, cpu: cfg.cpu || null, alive: true, yaw: this.map.sandbox ? 0 : Math.atan2(-sx, -sz), dmg: 0, bump: this.curse === 'cabezon' ? 1 : .0,
      ko: 0, kos: 0, stagger: 0, phase: 0, ground: false, noHover: 0, jumpCd: 0, punchT: [9, 9], punchHit: [true, true], side: 0, punchCd: 0,
      charge: 0, buttT: 9, buttHit: true, struggle: 0, held: null, holding: null, holdT: 0, grip: 4, ghost: 0, sinceHit: 9, lastBy: null, lastByT: 9,
      input: { x: 0, z: 0, punch: false, grab: false, jump: false }, was: {}, bodies: {}, cols: {}, hazardCd: 0, stats: { hits: 0, kos: 0, outs: 0 },
      hands: [{ part: 'handL', joint: null, cd: 0 }, { part: 'handR', joint: null, cd: 0 }],
      ai: { t: this.rng() * .4, target: null, mode: 'fight', x: 0, z: 0, punch: 0, strafe: this.rng() < .5 ? -1 : 1 },
    };
    const q = qaxis(0, 1, 0, f.yaw);
    for (const [n, p] of Object.entries(PARTS)) {
      const o = qrot(q, { x: p.pos[0], y: p.pos[1], z: p.pos[2] });
      const body = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(sx + o.x, sy + o.y, sz + o.z).setRotation(q)
        .setLinearDamping(.05).setAngularDamping(1.2).setCanSleep(false).setCcdEnabled(n === 'torso'));
      const cds = [p.ball ? R.ColliderDesc.ball(p.ball) : R.ColliderDesc.capsule(p.hh, p.r)];
      if (p.tip) cds.push(R.ColliderDesc.ball(.12).setTranslation(0, -.16, 0));
      f.bodies[n] = body; f.cols[n] = [];
      cds.forEach((cd, k) => {
        cd.setMass(k ? .15 : p.m).setFriction(n.startsWith('foot') ? .25 : .5).setRestitution(.1).setCollisionGroups(groups(1 << i, ALL & ~(1 << i)));
        const c = this.world.createCollider(cd, body); f.cols[n].push(c); this.owner.set(c.handle, { f, part: n });
      });
      if (p.parent) this.world.createImpulseJoint(R.JointData.spherical({ x: p.a[0], y: p.a[1], z: p.a[2] }, { x: p.b[0], y: p.b[1], z: p.b[2] }), f.bodies[p.parent], body, true);
    }
    f.pose = Object.fromEntries(PART_NAMES.map(n => [n, { p: null, c: null }]));
    this.fighters.push(f); this.setHead(f);
  }
  setHead(f) {
    f.headR = .27 + f.bump * .2;
    const c = f.cols.head[0]; c.setRadius(f.headR); c.setMass(1.4 + f.bump * 3.2);
  }
  pos(f) { return f.bodies.torso.translation(); }
  fwd(f) { return { x: Math.sin(f.yaw), y: 0, z: Math.cos(f.yaw) }; }
  tip(f, part) { const b = f.bodies[part]; return V.add(b.translation(), qrot(b.rotation(), TIP)); }
  kick(f, v) { for (const b of Object.values(f.bodies)) b.applyImpulse(V.mul(v, b.mass()), true); }
  drive(body, target, gain, stiff) {
    let e = qmul(target, qconj(body.rotation()));
    if (e.w < 0) e = { x: -e.x, y: -e.y, z: -e.z, w: -e.w };
    const s = Math.hypot(e.x, e.y, e.z), a = 2 * Math.atan2(s, e.w), k = s > 1e-5 ? a / s * gain : 0, w = body.angvel();
    body.setAngvel({ x: w.x + (e.x * k - w.x) * stiff, y: w.y + (e.y * k - w.y) * stiff, z: w.z + (e.z * k - w.z) * stiff }, true);
  }
  groundAt(x, y, z, len = 3) {
    return this.world.castRay(new R.Ray({ x, y, z }, { x: 0, y: -1, z: 0 }), len, true, undefined, groups(ALL, B_WORLD));
  }

  hit(v, part, dir, power, by, kind = 'punch') {
    if (!v.alive) return;
    const head = part === 'head', p = power * .72 / (v.cpu ? LEVELS[v.cpu].tough : 1);
    v.dmg += head ? p * 1.45 : p; v.sinceHit = 0;
    v.stagger = Math.max(v.stagger, clamp(power / 55, .12, .8));
    if (head) { v.bump = clamp(v.bump + power / 110, 0, 1); this.setHead(v); }
    if (by && by !== v) { v.lastBy = by; v.lastByT = 0; by.stats.hits++; }
    const push = (this.curse === 'turbo' ? 2 : 1) * power;
    v.bodies[part].applyImpulse(V.mul(dir, push * .16), true);
    this.kick(v, { x: dir.x * push * .085, y: push * .035, z: dir.z * push * .085 });
    this.emit('hit', { pos: v.bodies[part].translation(), power, kind, f: v.i, by: by ? by.i : -1 });
    if (v.dmg >= 100 && !v.ko) {
      v.kos++; v.ko = Math.min(2.4 + v.kos * .5, 5); v.dmg = 100; this.dropAll(v);
      if (by && by !== v) by.stats.kos++;
      this.emit('ko', { pos: v.bodies.head.translation(), f: v.i });
    }
  }
  letGo(f, h) { if (h.joint) { this.world.removeImpulseJoint(h.joint, true); h.joint = null; h.body = null; h.f = null; h.fixed = false; h.cd = .35; } }
  solid(v, skip) { // choques del cargado contra quien lo carga: apagados mientras va arriba
    const mask = ALL & ~(1 << v.i) & ~(skip ? 1 << skip.i : 0);
    for (const cs of Object.values(v.cols)) cs.forEach(c => c.setCollisionGroups(groups(1 << v.i, mask)));
  }
  dropAll(f, toss = false) {
    const v = f.holding;
    f.hands.forEach(h => this.letGo(f, h));
    if (v) {
      const d = this.fwd(f), lift = this.pos(v).y - this.pos(f).y > .35, s = toss ? (lift ? 7.5 : 4) : 0;
      if (s) { this.kick(v, { x: d.x * s, y: lift ? 3.2 : 1.6, z: d.z * s }); v.lastBy = f; v.lastByT = 0; this.emit('throw', { pos: this.pos(v), f: v.i }); }
      v.held = null; v.ghost = .3; f.holding = null; f.holdT = 0;
    }
  }
  tryGrab(f, h) {
    const tip = this.tip(f, h.part);
    const near = this.world.projectPoint(tip, true, undefined, groups(ALL, ALL & ~(1 << f.i)));
    if (!near) return;
    const d = V.len(V.sub(near.point, tip)), o = this.owner.get(near.collider.handle);
    if (!o || d > .24 || (o.f && (!o.f.alive || (f.holding && f.holding !== o.f) || (o.f.held && o.f.held !== f)))) return;
    if (o.thing && o.thing.noGrab) return;
    if (o.thing && o.thing.type !== 'dyn' && f.ground) return; // de la orilla solo te cuelgas cayendo
    const body = near.collider.parent(), local = qrot(qconj(body.rotation()), V.sub(near.point, body.translation()));
    h.joint = this.world.createImpulseJoint(R.JointData.spherical(TIP, local), f.bodies[h.part], body, true);
    h.body = body; h.f = o.f || null; h.fixed = !!(o.thing && !(o.thing.type === 'dyn' && !o.thing.platform));
    if (o.f && !f.holding) { f.holding = o.f; o.f.held = f; o.f.struggle = 0; f.holdT = 0; }
    this.emit('grab', { pos: tip, f: f.i });
  }

  stepFighter(f) {
    const I = f.input, W = f.was, B = f.bodies, T = B.torso, p = T.translation(), vel = T.linvel();
    const lvl = f.cpu ? LEVELS[f.cpu] : { speed: 1, power: 1 };
    const press = k => I[k] && !W[k];
    for (const k of ['jumpCd', 'noHover', 'punchCd', 'stagger', 'hazardCd']) f[k] = Math.max(0, f[k] - DT);
    f.sinceHit += DT; f.lastByT += DT; f.buttT += DT; f.punchT[0] += DT; f.punchT[1] += DT;
    f.hands.forEach(h => h.cd = Math.max(0, h.cd - DT));
    if (f.ghost > 0 && (f.ghost -= DT) <= 0 && !f.held) this.solid(f, null);
    if (f.sinceHit > 2.2 && !f.ko) f.dmg = Math.max(0, f.dmg - 7 * DT);
    const mash = press('punch') || press('jump') || press('grab');
    if (f.ko > 0) {
      f.ko -= DT + (mash ? .13 : 0);
      if (f.ko <= 0) { f.ko = 0; f.dmg = 45; f.stagger = .35; this.emit('wake', { pos: p, f: f.i }); }
      f.charge = 0; f.muscle = 0; f.ground = false; Object.assign(W, I); return;
    }
    if (f.held && mash) { f.struggle += 1; if (f.struggle >= 6) { const h = f.held; this.dropAll(h); h.stagger = .5; this.kick(f, { x: 0, y: 2, z: 0 }); this.emit('free', { pos: p, f: f.i }); } }
    const lifted = f.held && p.y - this.pos(f.held).y > .4;
    const muscle = f.muscle = clamp(1 - f.stagger * 1.1, .12, 1) * (lifted ? .35 : 1);

    // suelo: un rayo mide la distancia y las piernas empujan como resorte (con reacción sobre el piso)
    const hit = this.world.castRay(new R.Ray(p, { x: 0, y: -1, z: 0 }), 1.12, true, undefined, groups(ALL, B_WORLD | B_PROP));
    f.ground = !!hit && !f.noHover && !lifted;
    let gv = { x: 0, y: 0, z: 0 }, gb = null, gp = null;
    if (f.ground) {
      gb = hit.collider.parent(); gp = { x: p.x, y: p.y - hit.timeOfImpact, z: p.z };
      const w = gb.angvel(); gv = V.add(gb.linvel(), V.cross(w, V.sub(gp, gb.translation())));
      const a = clamp(this.g + 130 * (STAND - hit.timeOfImpact) - 15 * (vel.y - gv.y), 0, 55) * (.45 + .55 * muscle);
      const j = a * MASS * DT; T.applyImpulse({ x: 0, y: j, z: 0 }, true);
      if (gb.isDynamic()) gb.applyImpulseAtPoint({ x: 0, y: -Math.min(j, MASS * 30 * DT), z: 0 }, gp, true);
      f.grip = 4; f.floor = this.owner.get(hit.collider.handle)?.thing;
    } else f.floor = null;

    // caminar
    let mx = I.x, mz = I.z; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    const slip = this.curse === 'jabon', speed = 4.3 * lvl.speed * (f.holding ? .66 : 1) * (f.charge > .3 ? .6 : 1) * muscle;
    const max = f.ground ? (slip ? 6 : 34) : 9, dx = gv.x + mx * speed - vel.x, dz = gv.z + mz * speed - vel.z, dl = Math.hypot(dx, dz) || 1;
    if (f.ground || ml > .1) {
      const a = Math.min(dl * 11, max) * muscle; T.applyImpulse({ x: dx / dl * a * MASS * DT, y: 0, z: dz / dl * a * MASS * DT }, true);
    }
    if (ml > .15) f.yaw += clamp(angDiff(Math.atan2(mx, mz), f.yaw), -.2, .2);
    f.phase += Math.min(ml, 1) * speed * DT * 3.4;

    // brincar o treparse
    const hanging = f.hands.some(h => h.fixed);
    if (press('jump') && !f.jumpCd) {
      if (hanging) { this.dropAll(f); const d = this.fwd(f); this.kick(f, { x: d.x * 2.2, y: 7.6 - Math.min(vel.y, 0), z: d.z * 2.2 }); f.jumpCd = .5; f.noHover = .3; this.emit('jump', { pos: p, f: f.i }); }
      else if (f.ground) { this.kick(f, { x: 0, y: this.curse === 'luna' ? 4.6 : 6.4, z: 0 }); f.jumpCd = .45; f.noHover = .22; this.emit('jump', { pos: p, f: f.i }); }
    }
    if (hanging && (f.grip -= DT) <= 0) this.dropAll(f);

    // golpe: el puño sale al tocar; si se mantiene, carga un cabezazo que sale al soltar
    const d = this.fwd(f);
    if (press('punch') && !f.punchCd) {
      const k = f.side = 1 - f.side; f.punchT[k] = 0; f.punchHit[k] = false; f.punchCd = .23; this.emit('swing', { pos: p, f: f.i });
    }
    if (I.punch) f.charge = Math.min(f.charge + DT, 1.2);
    else {
      if (f.charge > .32 && f.buttT > .7) {
        f.buttT = 0; f.buttHit = false; f.buttPow = f.charge; const s = 2.6 + f.charge * 2.4;
        this.kick(f, { x: d.x * s, y: 1.1, z: d.z * s }); B.head.applyImpulse(V.mul(d, 5), true); this.emit('swing', { pos: p, f: f.i, big: true });
      }
      f.charge = 0;
    }
    for (let k = 0; k < 2; k++) {
      const t = f.punchT[k], hand = f.hands[k];
      if (t > .06 && t < .1) B[hand.part].applyImpulse(V.mul({ x: d.x, y: .08, z: d.z }, 3.2), true);
      if (t > .06 && t < .26 && !f.punchHit[k]) this.strike(f, this.tip(f, hand.part), .16, B[hand.part].linvel(), (v, part, dir, sp) => {
        f.punchHit[k] = true; this.hit(v, part, dir, (5 + Math.min(sp, 12) * .55) * lvl.power, f);
      });
    }
    if (f.buttT < .34 && !f.buttHit) this.strike(f, B.head.translation(), f.headR + .06, B.head.linvel(), (v, part, dir, sp) => {
      f.buttHit = true; this.hit(v, part, dir, (12 + f.buttPow * 9 + f.bump * 24 + Math.min(sp, 10) * .7) * lvl.power, f, 'butt'); f.stagger = .12;
    });

    // agarrar, cargar, aventar
    if (I.grab) f.hands.forEach(h => { if (!h.joint && !h.cd) this.tryGrab(f, h); });
    else if (W.grab) this.dropAll(f, true);
    const v = f.holding;
    if (v) {
      f.holdT += DT;
      if (!v.alive || (!v.ko && f.holdT > 5)) this.dropAll(f);
      else {
        const vt = v.bodies.torso, at = vt.translation(), up = v.ko > 0 || v.dmg > 70, wv = vt.linvel();
        if (up) {
          if (f.holdT > .12) this.solid(v, f);
          const e = V.sub({ x: p.x + d.x * .12, y: p.y + 1.12, z: p.z + d.z * .12 }, at);
          let a = { x: e.x * 70 - (wv.x - vel.x) * 11, y: e.y * 70 - (wv.y - vel.y) * 11 + this.g, z: e.z * 70 - (wv.z - vel.z) * 11 };
          const l = V.len(a), m = v.ko ? 48 : 34; if (l > m) a = V.mul(a, m / l);
          vt.applyImpulse(V.mul(a, MASS * DT), true);
          T.applyImpulse({ x: 0, y: -a.y * MASS * DT * .45, z: 0 }, true);
        }
      }
    }

    // postura: cada articulación persigue una pose, con fuerza según qué tan entero estás
    const q = qaxis(0, 1, 0, f.yaw), pose = (x, z = 0) => qmul(q, qmul(qaxis(0, 0, 1, z), qaxis(1, 0, 0, x)));
    const butt = f.buttT < .3, chg = f.charge > .32, lean = butt ? .95 : chg ? -.4 : .13 * Math.min(ml, 1), wob = f.bump * .13 * Math.sin(this.time * 3.1 + f.i * 2);
    this.drive(T, pose(lean, wob), 13, (.36 - f.bump * .13) * muscle);
    this.drive(B.head, pose(butt ? 1 : chg ? -.5 : 0, wob * 1.6), 12, .25 * muscle);
    const s = Math.sin(f.phase) * Math.min(ml, 1), air = f.ground ? 0 : 1, carry = v && (v.ko || v.dmg > 70);
    for (let k = 0; k < 2; k++) {
      const n = k ? 'R' : 'L', sg = k ? -1 : 1, t = f.punchT[k];
      let ua = [-.35 - s * sg * .5, .3 * sg], la = [-1.5, .12 * sg], st = .3;
      if (air) { ua = [-1.2, 1.1 * sg]; la = [-1.6, .9 * sg]; }
      if (I.grab) { ua = [-1.5, -.06 * sg]; la = [-1.55, -.12 * sg]; st = .4; }
      if (carry) { ua = [-2.9, .1 * sg]; la = [-3, 0]; }
      if (hanging) { ua = [-2.4, 0]; la = [-2.4, 0]; }
      if (t < .06) { ua = [.7, .3 * sg]; la = [-1.3, 0]; st = .6; } else if (t < .24) { ua = [-1.55, -.1 * sg]; la = [-1.55, -.1 * sg]; st = .75; }
      this.drive(B['arm' + n], pose(...ua), 20, st * muscle); this.drive(B['hand' + n], pose(...la), 20, st * muscle);
      const leg = air ? -.5 + .3 * sg : s * sg * .75;
      this.drive(B['leg' + n], pose(leg, .06 * sg), 16, .4 * muscle);
      this.drive(B['foot' + n], pose(air ? .7 : Math.max(0, leg) * 1.1 + leg * .4, 0), 16, .4 * muscle);
    }
    Object.assign(W, I);
  }
  strike(f, at, rad, vel, cb) {
    let best = null, bd = 1e9;
    for (const v of this.fighters) {
      if (v === f || !v.alive) continue;
      for (const part of PART_NAMES) {
        const r = part === 'head' ? v.headR : part === 'torso' ? .34 : .13, d = V.len(V.sub(v.bodies[part].translation(), at)) - r - rad;
        if (d < .05 && d < bd) { bd = d; best = [v, part]; }
      }
    }
    if (!best) return;
    const [v, part] = best, fw = this.fwd(f), rel = V.len(V.sub(vel, v.bodies[part].linvel()));
    cb(v, part, V.norm({ x: fw.x, y: .12, z: fw.z }), rel);
  }

  // --- rivales controlados por el juego ---
  think(f) {
    const L = LEVELS[f.cpu], A = f.ai, I = f.input, p = this.pos(f), safe = this.map.safe(this, p);
    A.t -= DT; A.punch -= DT;
    if (f.ko || f.held) { I.punch = this.rng() < .04 + L.aggro * .1 ? !I.punch : I.punch; I.grab = false; I.x = I.z = 0; return; }
    const under = this.groundAt(p.x, p.y, p.z, 3);
    if (!f.ground && !under) { // se está cayendo: buscar la orilla
      const d = V.norm({ x: safe.x - p.x, y: 0, z: safe.z - p.z }); I.x = d.x; I.z = d.z; I.punch = false;
      const hang = f.hands.some(h => h.fixed); I.grab = L.grab > .3; I.jump = hang && this.rng() < .05 + L.aggro * .1; return;
    }
    if (A.t <= 0) {
      A.t = L.react * (.6 + this.rng() * .8);
      let best = null, bs = 1e9;
      for (const o of this.fighters) if (o !== f && o.alive) {
        const op = this.pos(o); let s = Math.hypot(op.x - p.x, op.z - p.z) + (o === A.target ? -.8 : 0) + (o.ko ? -1.5 : 0) + (o.held ? 3 : 0) + this.rng();
        if (op.y < -1) s += 30; if (s < bs) { bs = s; best = o; }
      }
      if (best !== A.target || this.rng() < .02) A.brave = this.rng() * 1.1;
      A.target = best; if (this.rng() < .15) A.strafe *= -1;
      A.jump = this.rng() < .05 * L.aggro; A.dodge = this.map.avoid ? this.map.avoid(this, p) : null;
    }
    const t = A.target; if (!t) { I.x = I.z = 0; I.punch = I.grab = I.jump = false; return; }
    const tp = this.pos(t); let dx = tp.x - p.x, dz = tp.z - p.z; const dist = Math.hypot(dx, dz) || 1; dx /= dist; dz /= dist;
    let mx = dx, mz = dz; I.jump = false;
    if (f.holding) { // llevarlo a la orilla y aventarlo
      const o = f.holding; let ox = p.x - safe.x, oz = p.z - safe.z, ol = Math.hypot(ox, oz);
      if (ol < .3) { ox = Math.sin(f.yaw); oz = Math.cos(f.yaw); ol = 1; }
      mx = ox / ol; mz = oz / ol; I.grab = true; I.punch = false;
      const edge = !this.groundAt(p.x + mx * 1.5, p.y + .3, p.z + mz * 1.5, 3);
      if ((edge && Math.abs(angDiff(Math.atan2(mx, mz), f.yaw)) < .5) || (!o.ko && o.dmg < 60 && f.holdT > 1.2)) I.grab = false;
      if (edge) { mx *= .15; mz *= .15; }
    } else {
      const wantGrab = t.ko > .6 && A.brave < L.grab && !t.held;
      I.grab = wantGrab && dist < 1.25;
      if (wantGrab) { I.punch = false; }
      else {
        if (dist < .95 && !t.ko) { mx = dx * .25 - dz * A.strafe * .5; mz = dz * .25 + dx * A.strafe * .5; f.yaw += clamp(angDiff(Math.atan2(dx, dz), f.yaw), -.16, .16); }
        if (A.big > 0) { A.big -= DT; I.punch = A.big > 0; }
        else if (A.punch <= 0 && dist < 1.35) {
          if (I.punch) { I.punch = false; A.punch = L.react * (.5 + this.rng()) + .1; }
          else if (this.rng() < L.aggro) { I.punch = true; if (this.rng() < .16 + f.bump * .35) A.big = .4 + this.rng() * .35; else A.punch = DT * 2; } else A.punch = .3;
        } else if (dist >= 1.35) I.punch = false;
      }
      if (A.jump) { I.jump = true; A.jump = false; }
      if (A.dodge) { mx = A.dodge.x; mz = A.dodge.z; }
    }
    // no caminar al vacío
    if (!f.holding && f.ground) {
      const ml = Math.hypot(mx, mz) || 1, look = .75 + L.aggro * .3;
      if (!this.groundAt(p.x + mx / ml * look, p.y + .3, p.z + mz / ml * look, 3)) {
        const far = this.groundAt(p.x + mx / ml * 2.3, p.y + .3, p.z + mz / ml * 2.3, 3);
        if (far && dist > 1.8 && t.ground) I.jump = true;
        else { const s = V.norm({ x: safe.x - p.x, y: 0, z: safe.z - p.z }); mx = s.x; mz = s.z; }
      }
    }
    I.x = mx; I.z = mz;
  }

  // --- peligros ---
  bomb(x, z) {
    const b = this.add({ shape: 'ball', size: [.36], pos: [x, 9, z], type: 'dyn', mass: 3, look: 'bomb', bounce: .3 }); b.fuse = 3; this.bombs.push(b);
  }
  explode(b) {
    const at = b.body.translation(); this.remove(b); this.bombs = this.bombs.filter(o => o !== b); this.emit('boom', { pos: at });
    for (const f of this.fighters) if (f.alive) {
      const d = V.sub(this.pos(f), at), l = V.len(d);
      if (l < 2.9) { const k = 1 - l / 2.9, n = V.norm({ x: d.x, y: 0, z: d.z }); this.hit(f, 'torso', n, 25 + 50 * k, null, 'boom'); this.kick(f, { x: n.x * 5 * k, y: 4.5 * k, z: n.z * 5 * k }); }
    }
    for (const t of this.things) if (t.type === 'dyn' && !t.platform) { const d = V.sub(t.body.translation(), at), l = V.len(d); if (l < 3) t.body.applyImpulse(V.mul(V.norm(d), t.body.mass() * 5 * (1 - l / 3)), true); }
  }
  eliminate(f) {
    f.alive = false; f.ko = 0; if (f.held) this.dropAll(f.held); this.dropAll(f);
    const by = f.lastByT < 6 ? f.lastBy : null; if (by) by.stats.outs++;
    this.fallen.push(f); this.emit('out', { pos: this.pos(f), f: f.i, by: by ? by.i : -1 });
    for (const b of Object.values(f.bodies)) b.setEnabled(false);
  }
  snap() {
    const get = (o, b) => { const t = b.translation(), r = b.rotation(); o.p = o.c || [t.x, t.y, t.z, r.x, r.y, r.z, r.w]; o.c = [t.x, t.y, t.z, r.x, r.y, r.z, r.w]; };
    for (const t of this.things) get(t, t.body);
    for (const f of this.fighters) if (f.alive) for (const n of PART_NAMES) get(f.pose[n], f.bodies[n]);
  }
  step(active = true) {
    this.time += DT;
    const live = this.fighters.filter(f => f.alive);
    for (const f of live) {
      if (!active) f.input = { x: 0, z: 0, punch: false, grab: false, jump: false }; else if (f.cpu) this.think(f);
      this.stepFighter(f);
    }
    this.map.step?.(this); // también en el conteo: si no, las trajineras se hunden
    if (active) {
      if (this.map.sandbox) {
        for (const f of live) if (this.pos(f).y < -4) { // en la sala nadie pierde: regresa por arriba
          this.dropAll(f); if (f.held) this.dropAll(f.held); const o = this.pos(f), [x, , z] = this.map.spawns[f.i], d = { x: x - o.x, y: 4 - o.y, z: z - o.z };
          for (const b of Object.values(f.bodies)) { b.setTranslation(V.add(b.translation(), d), true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); }
          f.dmg = f.ko = f.bump = 0; this.setHead(f); for (const n of PART_NAMES) f.pose[n].c = null;
        }
        this.world.step(); this.snap(); return;
      }
      if (this.time > this.nextBomb) {
        const late = Math.max(0, this.time - 75), gap = this.curse === 'lluvia' && !late ? 4 : Math.max(.7, 3 - late * .06);
        this.nextBomb = this.time + gap; const t = live[Math.floor(this.rng() * live.length)];
        if (t) { const p = this.pos(t); this.bomb(p.x + (this.rng() - .5) * 3, p.z + (this.rng() - .5) * 3); }
        if (late && !this.sudden) { this.sudden = true; this.emit('sudden', {}); }
      }
      if (this.curse === 'temblor' && this.time > this.nextQuake) {
        this.nextQuake = this.time + 5 + this.rng() * 3; const a = this.rng() * 6.28; this.emit('quake', {});
        live.forEach(f => { if (f.ground) { this.kick(f, { x: Math.cos(a) * 4.2, y: 2.4, z: Math.sin(a) * 4.2 }); f.stagger = .55; } });
      }
      for (const b of [...this.bombs]) if ((b.fuse -= DT) <= 0) this.explode(b);
    }
    this.world.step();
    for (const d of this.dangers) this.world.contactPairsWith(d.col, c => {
      const o = this.owner.get(c.handle); if (!o || !o.f || !o.f.alive || o.f.hazardCd) return;
      const b = d.body.translation(), pv = d.vel || d.body.linvel(), sp = V.len(pv); if (sp < 3) return;
      const n = V.norm({ x: pv.x, y: 0, z: pv.z }); o.f.hazardCd = .8; this.hit(o.f, o.part, n, d.danger, null, 'hazard'); this.kick(o.f, { x: n.x * 2.2, y: 2, z: n.z * 2.2 });
    });
    for (const f of live) { const p = this.pos(f); if (p.y < this.map.killY || Math.hypot(p.x, p.z) > 40) this.eliminate(f); }
    for (const t of [...this.things]) if (t.type === 'dyn' && !t.platform && t.body.translation().y < -14) { this.bombs = this.bombs.filter(o => o !== t); this.remove(t); }
    this.snap();
    const left = this.fighters.filter(f => f.alive);
    if (!this.over && active && this.fighters.length > 1) {
      if (left.length <= 1) { this.over = true; this.winner = left[0] || this.fallen.at(-1); }
      else if (this.time > 140) { this.over = true; this.winner = left.sort((a, b) => a.kos - b.kos || a.dmg - b.dmg)[0]; }
      if (this.over) this.emit('end', { f: this.winner.i });
    }
  }
}
