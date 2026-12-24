// Gráficos: escenarios, cámara, partículas. Solo lee la simulación.
import * as T from '../vendor/three.js';
import { Doll, flat, canvasTex } from './doll.js';
import { PART_NAMES } from './parts.js';
import { uiColor } from './looks.js';
const PAPEL = ['#ff2e7e', '#00b8a9', '#ffc02e', '#7b3ff2', '#ff6b2c', '#8bd450'];
const SKY = {
  lobby: ['#3a1050', '#ff5c8a', '#ffd9a0', 1.0], azotea: ['#372063', '#f2607d', '#ffc27a', 1.0], comal: ['#0e5a7a', '#1f8fa8', '#bfeadf', .95],
  brincolin: ['#1d7fd1', '#7fd3f7', '#fff0c9', 1.15],
  trajineras: ['#2b9fd9', '#9be3ee', '#fff3cf', 1.25], feria: ['#0d0b2e', '#35206b', '#b0428f', .6], pastel: ['#7b3ff2', '#ff7fb0', '#ffd6b0', .95],
};
const rnd = (a, b) => a + Math.random() * (b - a);
const tex = {
  tiles: (a, b, n = 8) => canvasTex(256, 256, x => { const s = 256 / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { x.fillStyle = (i + j) & 1 ? a : b; x.fillRect(i * s, j * s, s, s); x.strokeStyle = 'rgba(40,10,30,.22)'; x.strokeRect(i * s, j * s, s, s); } }),
  brick: (c, m) => canvasTex(256, 128, x => { x.fillStyle = m; x.fillRect(0, 0, 256, 128); x.fillStyle = c; for (let r = 0; r < 4; r++) for (let i = -1; i < 4; i++) x.fillRect(i * 64 + (r & 1 ? 32 : 0) + 2, r * 32 + 2, 60, 28); }),
  wood: c => canvasTex(256, 256, x => { x.fillStyle = c; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 8; i++) { x.fillStyle = `rgba(50,15,10,${.08 + (i % 3) * .06})`; x.fillRect(0, i * 32, 256, 32); x.fillStyle = 'rgba(40,10,10,.5)'; x.fillRect(0, i * 32, 256, 2); } }),
  windows: () => canvasTex(128, 128, x => { x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { x.fillStyle = Math.random() < .5 ? '#ffd36b' : '#4a3560'; x.fillRect(12 + i * 40, 12 + j * 40, 24, 26); } }),
  talavera: () => canvasTex(256, 256, x => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const X = i * 128, Y = j * 128; x.fillStyle = '#f6f3e6'; x.fillRect(X, Y, 128, 128); x.fillStyle = '#1d5fae'; for (let k = 0; k < 8; k++) { x.save(); x.translate(X + 64, Y + 64); x.rotate(k * Math.PI / 4); x.beginPath(); x.ellipse(0, 32, 10, 24, 0, 0, 7); x.fill(); x.restore(); } x.fillStyle = '#ffb52e'; x.beginPath(); x.arc(X + 64, Y + 64, 13, 0, 7); x.fill(); x.fillStyle = '#1d5fae'; for (const [a, b] of [[0, 0], [128, 0], [0, 128], [128, 128]]) { x.beginPath(); x.arc(X + a, Y + b, 22, 0, 7); x.fill(); } x.strokeStyle = '#b9c9d8'; x.strokeRect(X, Y, 128, 128); } }),
};
const M = (map, rough = .85, o = {}) => new T.MeshStandardMaterial({ map, roughness: rough, ...o });
const rep = (t, a, b) => { t.repeat.set(a, b); return t; };

export class View {
  constructor(canvas) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFSoftShadowMap; this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.12;
    this.cam = new T.PerspectiveCamera(38, 1, .1, 220); this.look = new T.Vector3(); this.camPos = new T.Vector3(0, 9, 14); this.shake = 0; this.quality = Math.min(devicePixelRatio || 1, 1.75); this.slow = 0; this.frames = 0;
    addEventListener('resize', () => this.resize());
  }
  resize() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(this.quality); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  setSim(sim, looks) {
    this.scene?.traverse(o => { if (o.isMesh && o.userData.own) o.geometry.dispose(); });
    this.sim = sim; this.time = 0; this.meshes = new Map(); this.anim = []; this.puffs = [];
    const s = this.scene = new T.Scene(), [a, b, c, I] = SKY[sim.mapId]; s.fog = new T.Fog(b, 30, 95);
    const sky = new T.Mesh(new T.SphereGeometry(110, 24, 16), new T.MeshBasicMaterial({ side: T.BackSide, fog: false, map: canvasTex(4, 256, (x) => { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, a); g.addColorStop(.42, b); g.addColorStop(.56, c); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 4, 256); }) })); s.add(sky);
    s.add(new T.HemisphereLight(c, a, 1.5 * I));
    const sun = this.sun = new T.DirectionalLight(sim.mapId === 'feria' ? '#ffd6f2' : '#fff0d6', 2.7 * I + .5); sun.position.set(-7, 15, 8); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 }); sun.shadow.normalBias = .03; s.add(sun);
    this.dolls = sim.fighters.map((f, i) => { const d = new Doll(looks[i]); s.add(d.root); return d; });
    this.rings = sim.fighters.map((f, i) => { const m = new T.Mesh(this.rg ??= new T.RingGeometry(.42, .56, 28, 1, 0, 5.2), new T.MeshBasicMaterial({ color: uiColor(looks[i].c1), transparent: true, opacity: .9, side: T.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; s.add(m); return m; });
    this.confetti = new T.InstancedMesh(new T.PlaneGeometry(.13, .09), new T.MeshBasicMaterial({ side: T.DoubleSide }), 260); this.confetti.frustumCulled = false; this.bits = []; for (let i = 0; i < 260; i++) { this.confetti.setColorAt(i, new T.Color(PAPEL[i % 6])); this.bits.push({ life: 0, p: new T.Vector3(0, -99, 0), v: new T.Vector3() }); } this.bitI = 0; s.add(this.confetti);
    this['scene_' + sim.mapId]?.(s); this.resize(); this.first = true;
  }
  setLook(i, look) { const o = this.dolls[i]; if (!o) return; this.scene.remove(o.root); this.scene.add((this.dolls[i] = new Doll(look)).root); this.rings[i].material.color.set(uiColor(look.c1)); }
  add(geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], parent = this.scene, shadow = false) { const m = new T.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); m.castShadow = shadow; m.receiveShadow = true; m.userData.own = true; parent.add(m); return m; }
  papelPicado(a, b, n = 12) { // guirnalda propia de papel cortado
    const g = new T.Group(); this.scene.add(g); const A = new T.Vector3(...a), B = new T.Vector3(...b);
    for (let i = 0; i < n; i++) { const t = (i + .5) / n, p = A.clone().lerp(B, t); p.y -= Math.sin(t * Math.PI) * 1.1;
      this.pp ??= [0, 1, 2, 3, 4, 5].map(k => new T.MeshStandardMaterial({ side: T.DoubleSide, transparent: true, alphaTest: .5, roughness: 1, map: canvasTex(64, 64, x => { x.clearRect(0, 0, 64, 64); x.fillStyle = PAPEL[k]; x.fillRect(2, 0, 60, 50); for (let q = 0; q < 6; q++) { x.beginPath(); x.arc(7 + q * 10, 50, 5, 0, 7); x.fill(); } x.globalCompositeOperation = 'destination-out'; for (const [X, Y, r] of [[32, 24, 9], [14, 14, 4], [50, 14, 4], [14, 36, 4], [50, 36, 4]]) { x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); } }) }));
      const m = new T.Mesh(this.ppg ??= new T.PlaneGeometry(.8, .8), this.pp[i % 6]); m.position.copy(p); g.add(m); this.anim.push(t2 => m.rotation.x = Math.sin(t2 * 2 + i) * .25); }
  }
  water(c, y, amp = .12) { const g = new T.PlaneGeometry(120, 120, 48, 48); g.rotateX(-Math.PI / 2); const m = this.add(g, new T.MeshStandardMaterial({ color: c, roughness: .18, metalness: .1, flatShading: true }), [0, y, 0]); m.receiveShadow = false; const p = g.attributes.position; this.anim.push(t => { for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * .7 + t * 1.6) * amp + Math.cos(p.getZ(i) * .6 + t * 1.2) * amp); p.needsUpdate = true; }); return m; }
  scene_lobby() {
    for (let i = 0; i < 3; i++) this.papelPicado([-9, 5.4 - i * .5, -2.4 - i * 1.6], [9, 5.4 - i * .5, -2.4 - i * 1.6], 18);
    for (const x of [-6.2, 6.2]) { this.add(new T.CylinderGeometry(.16, .2, 7, 10), flat('#7a3b1d'), [x, 1.5, -2.2]); this.add(new T.SphereGeometry(.38, 14, 10), flat('#ffe08a', .4, 0, 1), [x, 5.1, -2.2]); }
    for (let i = 0; i < 26; i++) this.add(new T.BoxGeometry(rnd(3, 6), rnd(4, 13), 4), flat(['#5b2a6e', '#74306f', '#8d3b74'][i % 3]), [-45 + i * 3.6, -2, rnd(-34, -24)]);
  }
  scene_azotea() {
    const w = tex.windows(), cols = ['#e8745a', '#d95d86', '#f0a04b', '#8f5bb0', '#4fa3a5', '#c9574f'], mats = cols.map(c => M(w, .9, { color: c }));
    for (let i = 0; i < 70; i++) { const a = rnd(0, 6.28), d = rnd(17, 60), h = rnd(5, 15); this.add(new T.BoxGeometry(rnd(3.5, 7), h, rnd(3.5, 7)), mats[i % 6], [Math.cos(a) * d, -13 + h / 2 + (d > 35 ? 5 : 0), Math.sin(a) * d - 6]); }
    this.add(new T.PlaneGeometry(200, 200), flat('#4a2a55'), [0, -13, 0], [-Math.PI / 2, 0, 0]); this.papelPicado([-7, 5.4, -4.6], [7, 5.4, -4.6], 15); this.papelPicado([-9, 4.6, -6.5], [9, 6.2, -6.5], 18);
    for (const x of [-5.4, 5.4]) this.add(new T.CylinderGeometry(.05, .05, 3, 8), flat('#5a5f73'), [x, 1.5, -4], [0, 0, 0], this.scene, true);
    [['#fff', -3.8], ['#00b8a9', -2.9], ['#ffc02e', 4.1], ['#ff2e7e', 3.2]].forEach(([c, x], i) => { const m = this.add(new T.PlaneGeometry(.75, .95), new T.MeshStandardMaterial({ color: c, side: T.DoubleSide }), [x, 2.3, -4], [0, 0, 0], this.scene, true); this.anim.push(t => m.rotation.x = Math.sin(t * 1.7 + i) * .3); });
    this.add(new T.CylinderGeometry(.015, .015, 10.8, 6), flat('#fff'), [0, 2.8, -4], [0, 0, Math.PI / 2]); this.add(new T.SphereGeometry(7, 24, 16), new T.MeshBasicMaterial({ color: '#ffe0a3', fog: false }), [-24, 9, -85]);
  }
  scene_comal() {
    this.add(new T.PlaneGeometry(90, 50), M(rep(tex.talavera(), 13, 7), .35), [0, 8, -26]); this.water('#c7281e', -3.4, .16);
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28, m = this.add(new T.ConeGeometry(.45, 1.7, 8), flat(i & 1 ? '#ff8a1e' : '#ffd23e', .5, 0, 1.4), [Math.cos(a) * 3.6, -2.3, Math.sin(a) * 3.6]); this.anim.push(t => m.scale.set(1, 1 + Math.sin(t * 13 + i * 2) * .35, 1)); }
    for (const [x, z, c] of [[-11, -9, '#d62828'], [12, -8, '#3f9b3a'], [-13, 3, '#3f9b3a'], [14, 2, '#d62828']]) { const g = new T.Group(); g.position.set(x, -2.6, z); this.scene.add(g); for (let i = 0; i < 7; i++) this.add(new T.SphereGeometry(.95 - i * .11, 12, 10), flat(c, .25), [i * .85, Math.sin(i * .5) * .8, 0], [0, 0, 0], g); this.anim.push(t => { g.rotation.z = Math.sin(t + x) * .12; g.position.y = -2.7 + Math.sin(t * 1.2 + z) * .2; }); }
    this.add(new T.CylinderGeometry(3.6, 2.4, 3.6, 18), flat('#4b4752', .95), [-17, -1, -17]); this.add(new T.SphereGeometry(3.1, 18, 12), flat('#76b041', .6), [-17, .6, -17]); this.papelPicado([-15, 9.5, -12], [15, 9.5, -12], 20);
  }
  scene_trajineras() {
    this.water('#2f9c84', -.42, .07);
    for (let i = 0; i < 34; i++) { const s = i & 1 ? 1 : -1, z = -52 + i * 1.8, x = s * rnd(12, 17), h = rnd(5, 9); this.add(new T.BoxGeometry(5, .9, 3), flat('#4c7a34'), [x + s, -.3, z]); this.add(new T.CylinderGeometry(.16, .22, 3, 6), flat('#6b4a2e'), [x, 1, z]); this.add(new T.ConeGeometry(rnd(.8, 1.3), h, 8), flat(['#5da34a', '#77b84e', '#4a9050'][i % 3]), [x, 1.6 + h / 2, z]); }
    for (let i = 0; i < 26; i++) { const f = this.add(new T.SphereGeometry(.17, 8, 6), flat(PAPEL[i % 6]), [rnd(-9, 9), -.32, rnd(-16, 9)]); this.anim.push(t => f.position.y = -.33 + Math.sin(t * 1.5 + i) * .06); }
    for (const [x, z, c] of [[-7.5, -17, 0], [6, -22, 3], [-3, -30, 2]]) { const g = new T.Group(); g.position.set(x, 0, z); this.scene.add(g); this.boat(g, PAPEL[c], PAPEL[c + 1], true); this.anim.push(t => { g.rotation.z = Math.sin(t + x) * .04; }); }
  }
  boat(g, c1, c2, roof) {
    this.add(new T.BoxGeometry(3.3, .7, 8.6), M(rep(tex.wood('#d99a55'), 1, 3)), [0, 0, 0], [0, 0, 0], g, true); for (const s of [-1, 1]) this.add(new T.BoxGeometry(.1, .42, 8.6), flat(c1), [s * 1.67, .02, 0], [0, 0, 0], g);
    for (const s of [-1, 1]) { this.add(new T.BoxGeometry(.16, 1.9, .16), flat(c2), [s * 1.5, 1.25, -4.1], [0, 0, 0], g, true); if (roof) this.add(new T.BoxGeometry(.16, 2, .16), flat(c2), [s * 1.5, 1.25, 4], [0, 0, 0], g); }
    this.add(new T.BoxGeometry(3.3, .24, .2), flat(c1), [0, 2.25, -4.1], [0, 0, 0], g, true); for (let i = 0; i < 13; i++) { const a = i / 12 * Math.PI; this.add(new T.SphereGeometry(.2, 8, 6), flat(PAPEL[i % 6]), [Math.cos(a) * 1.5, 2.35 + Math.sin(a) * .75, -4.1], [0, 0, 0], g); }
    if (roof) this.add(new T.CylinderGeometry(1.9, 1.9, 8.4, 14, 1, true, 0, Math.PI), new T.MeshStandardMaterial({ color: c2, side: T.DoubleSide }), [0, 1.9, 0], [Math.PI / 2, -Math.PI / 2, 0], g);
  }
  scene_feria() {
    this.add(new T.PlaneGeometry(200, 200), flat('#241545'), [0, -5, 0], [-Math.PI / 2, 0, 0]); const w = new T.Group(); w.position.set(-13, 7, -30); this.scene.add(w); this.add(new T.TorusGeometry(10, .22, 8, 40), flat('#ff2e7e', .4, 0, .7), [0, 0, 0], [0, 0, 0], w);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; this.add(new T.BoxGeometry(.12, 20, .12), flat('#7b3ff2', .4, 0, .5), [0, 0, 0], [0, 0, a / 2], w); this.add(new T.SphereGeometry(.75, 10, 8), flat(PAPEL[i % 6], .4, 0, .8), [Math.cos(a) * 10, Math.sin(a) * 10, .3], [0, 0, 0], w); } this.anim.push(t => w.rotation.z = t * .12);
    for (let i = 0; i < 9; i++) { const x = -30 + i * 7.5, c = PAPEL[i % 6]; this.add(new T.CylinderGeometry(2.4, 2.4, 3, 8), flat('#f7f3ea'), [x, -3.5, -17 - (i % 3) * 4]); this.add(new T.ConeGeometry(3.2, 2.6, 8), flat(c), [x, -.7, -17 - (i % 3) * 4]); }
    const n = 420, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = rnd(-70, 70); p[i * 3 + 1] = rnd(6, 60); p[i * 3 + 2] = rnd(-80, -45); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); this.scene.add(new T.Points(g, new T.PointsMaterial({ color: '#ffe9b8', size: .35, fog: false })));
    this.chain = this.add(new T.CylinderGeometry(.09, .09, 1, 8), flat('#d8d8e8', .3, .8), [0, 0, 0], [0, 0, 0], this.scene, true);
  }
  scene_brincolin() {
    this.add(new T.PlaneGeometry(200, 200), flat('#6cab3c'), [0, -5, 0], [-Math.PI / 2, 0, 0]); this.papelPicado([-12, 7.5, -8], [12, 7.5, -8], 20);
    for (let i = 0; i < 15; i++) { const x = -32 + i * 4.6, z = -20 - (i % 3) * 5; this.add(new T.CylinderGeometry(.5, .7, 5, 8), flat('#8a5a34'), [x, -3, z]); this.add(new T.SphereGeometry(rnd(2.6, 3.8), 12, 9), flat(['#4f9a3a', '#66b144', '#3f8a45'][i % 3]), [x, 1.5, z]); }
    for (const [x, z, c] of [[-10, -4, 0], [10.5, -3, 2], [-9.5, 5, 3]]) { this.add(new T.CylinderGeometry(1.7, 1.7, .2, 20), flat('#fff'), [x, -3.4, z]); this.add(new T.CylinderGeometry(.2, .2, 1.6, 8), flat('#bbb'), [x, -4.2, z]); this.add(new T.SphereGeometry(.7, 14, 10), flat(PAPEL[c], .3), [x, -2.7, z]); }
    this.squares = [0, 1, 2, 3].map(i => { const m = this.add(new T.PlaneGeometry(5.1, 4.4), new T.MeshBasicMaterial({ color: '#ff2020', transparent: true, opacity: 0 }), [i & 1 ? 2.6 : -2.6, .03, i & 2 ? 2.25 : -2.25], [-Math.PI / 2, 0, 0]); m.receiveShadow = false; return m; });
  }
  scene_pastel() {
    this.add(new T.CylinderGeometry(30, 30, .6, 48), M(rep(tex.tiles('#19a7a0', '#128c8c', 8), 10, 10)), [0, -7, 0]); this.add(new T.CylinderGeometry(8, 8.6, .5, 40), flat('#fff6e2', .3), [0, -6.4, 0]);
    for (let i = 0; i < 16; i++) { const a = rnd(3.3, 6.1), d = rnd(16, 34), b = this.add(new T.SphereGeometry(rnd(1, 1.8), 18, 14), flat(PAPEL[i % 6], .25), [Math.cos(a) * d, 0, Math.sin(a) * d]); const y = rnd(0, 12); this.anim.push(t => b.position.y = y + Math.sin(t * .8 + i) * .7); }
    this.papelPicado([-13, 9, -9], [13, 9, -9], 20); for (const [x, z, c] of [[-12, -7, 0], [12, -9, 1], [14, 1, 3]]) { this.add(new T.BoxGeometry(4, 4, 4), flat(PAPEL[c]), [x, -4.7, z], [0, x, 0]); this.add(new T.BoxGeometry(4.1, 4.1, .7), flat('#fff'), [x, -4.7, z], [0, x, 0]); }
  }
  thing(t) { // convierte cada objeto físico en su dibujo
    const g = new T.Group(), S = t.size, A = (geo, mat, p, r) => this.add(geo, mat, p, r, g, true), base = () => t.shape === 'box' ? new T.BoxGeometry(...S) : t.shape === 'cyl' ? new T.CylinderGeometry(S[0], S[0], S[1], S[0] > 3 ? 56 : 20) : new T.SphereGeometry(S[0], 22, 16);
    const mk = {
      zona: () => { const m = A(new T.CylinderGeometry(1.45, 1.45, .7, 40, 1, true), new T.MeshBasicMaterial({ color: '#ffc02e', transparent: true, opacity: .6, side: T.DoubleSide, depthWrite: false }), [0, .35, 0]), d = A(new T.CircleGeometry(1.45, 40), new T.MeshBasicMaterial({ color: '#ff2e7e', transparent: true, opacity: .75, depthWrite: false }), [0, .02, 0], [-Math.PI / 2, 0, 0]); for (const x of [m, d]) { x.castShadow = x.receiveShadow = false; } this.anim.push(t => m.scale.y = 1 + Math.sin(t * 4) * .2); },
      inflable: () => { A(base(), flat('#2f80ed', .45)); for (let i = 0; i < 9; i++) { const c = A(new T.CylinderGeometry(.62, .62, 9.1, 16), flat(['#ffc02e', '#ff2e7e'][i % 2], .4), [-4.62 + i * 1.155, -.6, 0], [Math.PI / 2, 0, 0]); c.scale.set(1, 1, 1.03); c.castShadow = false; } },
      torre: () => { A(base(), flat('#00b8a9', .4)); A(new T.SphereGeometry(.52, 16, 12), flat('#ff2e7e', .35), [0, 1.1, 0]); },
      stage: () => { A(base(), M(rep(tex.wood('#c8643c'), 3, 1))); for (let i = 0; i < 18; i++) A(new T.SphereGeometry(.1, 8, 6), flat('#ffe08a', .4, 0, 1.2), [-4.6 + i * .54, 0, 2.02]); },
      roof: () => { A(base(), M(rep(tex.tiles('#d9694a', '#c95a40', 8), 3, 2))); A(new T.BoxGeometry(12.7, 1.2, 8.7), flat('#f0b35a'), [0, -.75, 0]); },
      room: () => { A(base(), flat('#1fa39a')); A(new T.BoxGeometry(.7, 1.1, .06), flat('#7a2d57'), [-.5, -.1, .86]); A(new T.BoxGeometry(.6, .5, .06), flat('#ffe08a', .5, 0, .8), [.55, .15, .86]); },
      brick: () => A(base(), M(tex.brick('#c9574f', '#e8c39a'))), tank: () => { A(base(), flat('#9aa7b8', .35, .5)); A(new T.CylinderGeometry(.14, .14, .16, 10), flat('#e5383b'), [0, .52, 0]); },
      crate: () => { A(base(), M(tex.wood('#d8a05c'))); for (const s of [-1, 1]) A(new T.BoxGeometry(S[0] * 1.05, .09, S[2] * 1.05), flat('#9c5a2c'), [0, s * S[1] * .42, 0]); },
      tinaco: () => { A(base(), flat('#2a2433', .5)); for (const y of [-.5, 0, .5]) A(new T.TorusGeometry(.73, .05, 8, 24), flat('#463c55'), [0, y, 0], [Math.PI / 2, 0, 0]); A(new T.CylinderGeometry(.3, .3, .12, 14), flat('#ff2e7e'), [0, .9, 0]); },
      post: () => A(base(), flat('#3a3340')), lime: () => { A(base(), flat('#9ccc3c', .4)); A(new T.SphereGeometry(.1, 8, 6), flat('#5d8a22'), [0, S[0], 0]); },
      comal: () => { A(base(), flat('#3b3440', .55, .35)); A(new T.TorusGeometry(5.35, .16, 10, 60), flat('#6a5f70', .4, .5), [0, .16, 0], [Math.PI / 2, 0, 0]); this.wedge = [0, 1, 2, 3, 4, 5].map(i => { const m = A(new T.CircleGeometry(5.1, 14, -((i + 1) * Math.PI / 3) + .04, Math.PI / 3 - .08), new T.MeshStandardMaterial({ color: '#4a414f', roughness: .6, emissive: '#ff3a12', emissiveIntensity: 0 }), [0, .215, 0], [-Math.PI / 2, 0, 0]); m.castShadow = false; return m; }); },
      boat: () => this.boat(g, t.hue < 0 ? '#ff2e7e' : '#7b3ff2', t.hue < 0 ? '#ffc02e' : '#00b8a9'),
      carousel: () => { A(base(), flat('#7b3ff2')); for (let i = 0; i < 12; i++) { const m = A(new T.CircleGeometry(5.5, 6, i * Math.PI / 6, Math.PI / 6), flat(['#ff2e7e', '#fff3da', '#00b8a9'][i % 3], .6), [0, .256, 0], [-Math.PI / 2, 0, 0]); m.castShadow = false; } for (let i = 0; i < 24; i++) A(new T.SphereGeometry(.11, 8, 6), flat('#ffe08a', .4, 0, 1.6), [Math.cos(i * .2618) * 5.62, .02, Math.sin(i * .2618) * 5.62]); },
      pole: () => { A(base(), flat('#ffc02e', .35, .3)); for (let i = 0; i < 5; i++) A(new T.TorusGeometry(.67, .07, 8, 20), flat('#ff2e7e'), [0, -1.2 + i * .6, 0], [Math.PI / 2 + .3, 0, 0]); },
      mazo: () => { A(base(), flat('#e5383b', .3, .2)); for (let i = 0; i < 14; i++) { const v = new T.Vector3().setFromSphericalCoords(.74, Math.acos(1 - 2 * (i + .5) / 14), i * 2.4), m = A(new T.ConeGeometry(.13, .34, 8), flat('#ffc02e', .3, .5), v.toArray()); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()); } },
      cake: () => { A(new T.BoxGeometry(S[0], .34, S[2]), flat(t.odd ? '#fff3e4' : '#ff9ec4', .6), [0, .43, 0]); A(new T.BoxGeometry(S[0] * .985, .86, S[2] * .985), M(this.sponge ??= canvasTex(64, 128, x => ['#f2c078', '#ff5d8f', '#f2c078', '#fff', '#f2c078'].forEach((c, i) => { x.fillStyle = c; x.fillRect(0, i * 26, 64, 26); }))), [0, -.17, 0]); },
      candle: () => { A(base(), flat('#4fc3f7', .5)); for (let i = 0; i < 4; i++) A(new T.TorusGeometry(.2, .04, 6, 14), flat('#fff'), [0, -.5 + i * .35, 0], [Math.PI / 2 + .4, 0, 0]); A(new T.SphereGeometry(.14, 10, 8), flat('#ffb52e', .5, 0, 2), [0, .92, 0]).scale.y = 1.7; },
      cherry: () => { A(base(), flat('#d3123f', .15)); A(new T.CylinderGeometry(.03, .03, .6, 6), flat('#3f7d2c'), [.08, .7, 0], [0, 0, -.25]); },
      bomb: () => { A(base(), flat('#ff2e7e')); for (let i = 0; i < 7; i++) { const v = new T.Vector3().setFromSphericalCoords(.5, Math.acos(1 - 2 * (i + .5) / 7), i * 2.4), m = A(new T.ConeGeometry(.16, .46, 8), flat(PAPEL[i % 6]), v.toArray()); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()); } },
    };
    (mk[t.look] || (() => A(base(), flat('#999'))))(); this.scene.add(g); return g;
  }
  burst(p, n, pow) { for (let i = 0; i < n; i++) { const b = this.bits[this.bitI = (this.bitI + 1) % this.bits.length]; b.life = rnd(.7, 1.5); b.p.set(p.x, p.y, p.z); b.v.set(rnd(-1, 1), rnd(.2, 1.5), rnd(-1, 1)).multiplyScalar(pow); b.r = rnd(0, 6); } }
  flash(p, c, s) { const m = new T.Mesh(this.fg ??= new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial({ color: c, transparent: true })); m.position.set(p.x, p.y, p.z); m.rotation.set(rnd(0, 3), rnd(0, 3), 0); m.life = 1; m.size = s; this.scene.add(m); this.puffs.push(m); }
  event(e) {
    if (e.t === 'hit') { this.burst(e.pos, Math.min(26, 4 + e.power * .5 | 0), 2 + e.power * .04); this.flash(e.pos, e.kind === 'burn' ? '#ff7a1a' : '#fff3b0', .18 + e.power * .009); this.shake = Math.max(this.shake, Math.min(.6, e.power * (e.kind === 'heavy' ? .02 : .009))); }
    if (e.t === 'boom') { this.burst(e.pos, 90, 7); this.flash(e.pos, '#ffc02e', 2.1); this.shake = .8; } if (e.t === 'ko') this.burst(e.pos, 30, 4); if (e.t === 'out') { this.burst({ ...e.pos, y: Math.max(e.pos.y, -1.5) }, 50, 6); this.shake = .4; } if (e.t === 'quake') this.shake = e.soft ? .3 : .9; if (e.t === 'crack') this.burst(e.pos, 10, 2);
  }
  project(p) { const v = new T.Vector3(p.x, p.y, p.z).project(this.cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, on: v.z < 1 }; }
  setPose(o, s, k) { if (!s.c) return; const p = s.p, c = s.c, far = Math.abs(p[0] - c[0]) + Math.abs(p[1] - c[1]) > 3; if (far) k = 1; o.position.set(p[0] + (c[0] - p[0]) * k, p[1] + (c[1] - p[1]) * k, p[2] + (c[2] - p[2]) * k); this.qa ??= new T.Quaternion(); this.qa.set(c[3], c[4], c[5], c[6]); o.quaternion.set(p[3], p[4], p[5], p[6]).slerp(this.qa, k); }
  render(dt, k) {
    const sim = this.sim, s = sim.state; this.time += dt;
    const seen = new Set(); for (const t of sim.things) { seen.add(t); let m = this.meshes.get(t); if (!m) this.meshes.set(t, m = this.thing(t)); this.setPose(m, t, k); if (t.shake > 0) m.position.x += Math.sin(this.time * 60) * .05; if (t.fuse !== undefined) m.scale.setScalar(1 + (t.fuse < 1.2 ? Math.abs(Math.sin(this.time * 16)) * .3 : 0)); }
    for (const [t, m] of this.meshes) if (!seen.has(t)) { this.scene.remove(m); this.meshes.delete(t); }
    sim.fighters.forEach((f, i) => { const d = this.dolls[i]; if (!f.alive) { d.root.visible = false; return; } for (const n of PART_NAMES) this.setPose(d.parts[n], f.pose[n], k); d.bump(f.bump, f.headR); d.tick(this.time, f.ko > 0); });
    if (this.wedge && sim.mapId === 'comal') this.wedge.forEach((w, i) => { const v = i === s.hot ? 1.5 : i === s.warm ? .5 + Math.sin(this.time * 18) * .4 : 0; w.material.emissiveIntensity += (v - w.material.emissiveIntensity) * .2; });
    if (sim.mapId === 'feria' && s.mazo?.pivot && s.mazo.c) { const a = new T.Vector3(s.mazo.pivot.x, s.mazo.pivot.y, s.mazo.pivot.z), b = new T.Vector3(...s.mazo.c.slice(0, 3)), d = a.clone().sub(b); this.chain.scale.y = d.length(); this.chain.position.copy(a).add(b).multiplyScalar(.5); this.chain.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); }
    if (sim.mapId === 'brincolin') this.squares.forEach((q, i) => q.material.opacity = i === s.warm ? .3 + Math.sin(this.time * 18) * .2 : 0);
    this.rings.forEach((r, i) => { const f = sim.fighters[i], c = f.pose.torso.c; if (!(r.visible = !!(f.human && f.alive && c))) return; r.position.set(c[0], Math.max(c[1] - .78, .04), c[2]); r.rotation.z = this.time; });
    this.anim.forEach(f => f(this.time));
    const o = this.tmp ??= new T.Object3D(); this.bits.forEach((b, i) => { if (b.life > 0) { b.life -= dt; b.v.y -= 9 * dt; b.v.multiplyScalar(1 - 1.4 * dt); b.p.addScaledVector(b.v, dt); if (b.life <= 0) b.p.y = -99; o.position.copy(b.p); o.rotation.set(b.r + this.time * 7, b.r, this.time * 5); o.updateMatrix(); this.confetti.setMatrixAt(i, o.matrix); } else if (this.first) { o.position.set(0, -99, 0); o.updateMatrix(); this.confetti.setMatrixAt(i, o.matrix); } }); this.confetti.instanceMatrix.needsUpdate = true;
    for (const p of [...this.puffs]) { p.life -= dt * 5; p.scale.setScalar(p.size * (1.6 - p.life * .8)); p.material.opacity = Math.max(p.life, 0); if (p.life <= 0) { this.scene.remove(p); p.material.dispose(); this.puffs.splice(this.puffs.indexOf(p), 1); } }
    this.camera(dt); this.r.render(this.scene, this.cam); this.first = false;
  }
  camera(dt) {
    const sim = this.sim, A = this.cam.aspect, tan = Math.tan(this.cam.fov * Math.PI / 360); let at, want;
    if (sim.mapId === 'lobby') { const wide = A > 1.2 && document.body.dataset.phase === 'sala', x = wide ? 1.75 : 0; at = new T.Vector3(x, wide ? .75 : A < 1 ? -1.2 : 1.35, 0); const d = Math.max((wide ? 6.1 : 4.8) / (tan * A), 3 / tan) + 1.6; want = new T.Vector3(x + Math.sin(this.time * .25) * .5, 3.1, d); }
    else {
      const ps = sim.fighters.filter(f => f.alive).map(f => { const p = f.pose.torso.c; return [p[0], Math.max(p[1], -1.5), p[2]]; }); if (!ps.length) ps.push([0, 1, 0]);
      const mm = i => [Math.min(...ps.map(p => p[i])), Math.max(...ps.map(p => p[i]))], [x0, x1] = mm(0), [y0, y1] = mm(1), [z0, z1] = mm(2);
      at = new T.Vector3((x0 + x1) / 2, Math.min((y0 + y1) / 2, 2.5) + .1, (z0 + z1) / 2); const d = Math.max(((x1 - x0) / 2 + 2.6) / (tan * A), ((z1 - z0) * .36 + (y1 - y0) / 2 + 2.3) / tan, 8.5); want = at.clone().add(new T.Vector3(0, d * .6, d * .82));
    }
    const k = this.first ? 1 : 1 - Math.exp(-dt * 3.2); this.camPos.lerp(want, k); this.look.lerp(at, k); this.shake *= Math.exp(-dt * 6);
    this.cam.position.copy(this.camPos).add(new T.Vector3(rnd(-1, 1), rnd(-1, 1), 0).multiplyScalar(this.shake * .35)); this.cam.lookAt(this.look);
  }
  adapt(ms) { // baja la calidad sola si la tele no alcanza
    this.slow = this.slow * .97 + ms * .03; if (++this.frames < 150) return; this.frames = 0;
    if (this.slow > 21 && this.quality > .6) { this.quality = Math.max(.6, this.quality * .8); this.resize(); if (this.quality < .8) this.sun.shadow.mapSize.set(768, 768), this.sun.shadow.map?.dispose(), this.sun.shadow.map = null; }
  }
}
