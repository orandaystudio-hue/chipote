// Muñeco de papel: 10 piezas sueltas que siguen a los 10 cuerpos de la física.
import * as T from '../vendor/three.js';
import { PARTS, PART_NAMES } from './parts.js';
import { COLORS } from './looks.js';
const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
export const flat = (c, rough = .75, metal = 0, em = 0) => memo('m' + c + rough + metal + em, () => new T.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, emissive: em ? c : 0, emissiveIntensity: em }));
export function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t;
}
const star = (x, cx, cy, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .45 : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.fill(); };
function paper(c1, c2, pat) {
  return memo(['p', c1, c2, pat].join(), () => new T.MeshStandardMaterial({ roughness: .9, map: canvasTex(256, 256, x => {
    const A = COLORS[c1], B = COLORS[c2], rows = 8, h = 256 / rows, w = 16, sar = [A, B, '#ffc02e', A, '#f7f3ea', B, A, B];
    for (let r = rows; r >= -1; r--) { // tiras de papel con flecos, de abajo hacia arriba
      x.fillStyle = pat === 0 ? (r & 1 ? B : A) : pat === 3 ? sar[(r + 8) % 8] : A;
      x.shadowColor = 'rgba(20,0,30,.35)'; x.shadowBlur = 4; x.shadowOffsetY = 3; x.beginPath(); x.moveTo(0, r * h);
      for (let i = 0; i <= 256 / w; i++) { x.lineTo(i * w, (r + 1) * h + 5); x.lineTo(i * w + w * .45, (r + 1) * h + 9); x.lineTo(i * w + w * .5, (r + .45) * h); x.lineTo(i * w + w * .56, (r + 1) * h + 8); }
      x.lineTo(256, r * h); x.fill();
    }
    x.shadowColor = 'transparent'; x.fillStyle = B;
    if (pat === 1) for (let i = 0; i < 4; i++) x.fillRect(i * 64, 0, 30, 256);
    if (pat === 2) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.beginPath(); x.arc(i * 64 + (j & 1 ? 48 : 16), j * 64 + 32, 17, 0, 7); x.fill(); }
    if (pat === 4) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) star(x, i * 85 + (j & 1 ? 64 : 24), j * 85 + 42, 25);
    if (pat === 5) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const X = i * 64 + 32, Y = j * 64 + 32; x.beginPath(); x.moveTo(X, Y - 30); x.lineTo(X + 24, Y); x.lineTo(X, Y + 30); x.lineTo(X - 24, Y); x.fill(); }
    if (pat === 6) for (const [X, Y, a, b] of [[50, 60, 40, 26], [170, 40, 30, 34], [215, 140, 32, 24], [90, 170, 46, 30], [180, 225, 34, 20]]) { x.beginPath(); x.ellipse(X, Y, a, b, X, 0, 7); x.fill(); }
  }) }));
}
const G = {
  ball: memo('gb', () => new T.SphereGeometry(1, 24, 18)), box: memo('gx', () => new T.BoxGeometry(1, 1, 1)),
  cyl: memo('gc', () => new T.CylinderGeometry(1, 1, 1, 20)), cone: memo('gk', () => new T.ConeGeometry(1, 1, 16)),
  tor: memo('gt', () => new T.TorusGeometry(1, .22, 10, 24)), dome: memo('gd', () => new T.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
  arc: memo('ga', () => new T.TorusGeometry(1, .16, 8, 14, Math.PI)),
  head: memo('gh', () => { const g = new T.SphereGeometry(1, 28, 22), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = v => Math.sign(v) * Math.abs(v) ** .78; p.setXYZ(i, f(p.getX(i)) * 1.03, f(p.getY(i)) * .98, f(p.getZ(i)) * .96); } g.computeVertexNormals(); return g; }),
};
const put = (parent, geo, mat, pos = [0, 0, 0], s = [1, 1, 1], rot = [0, 0, 0]) => { const m = new T.Mesh(geo, mat); m.position.set(...pos); m.scale.set(...(Array.isArray(s) ? s : [s, s, s])); m.rotation.set(...rot); m.castShadow = true; parent.add(m); return m; };
const INK = '#241530', BONE = '#fff6e2';

function face(h, k, L) { // la cabeza mide 1; el frente es +z
  const eye = (x, y, r, white = BONE, brow = 0) => {
    put(h, G.cyl, flat(white, .35), [x, y, .9], [r, .1, r], [Math.PI / 2, 0, 0]); put(h, G.cyl, flat(INK, .2), [x, y, .96], [r * .56, .06, r * .56], [Math.PI / 2, 0, 0]);
    put(h, G.ball, flat('#ffffff', .2), [x + r * .2, y + r * .22, 1], r * .16); if (brow) put(h, G.box, flat(INK), [x, y + r * 1.05, 1], [r * 2.1, r * .42, .12], [0, 0, brow * Math.sign(x)]);
  };
  const mouth = (y = -.36, s = .24, up = false) => put(h, G.arc, flat(INK), [0, y, .93], [s, s * .8, .3], [0, 0, up ? 0 : Math.PI]);
  if (k === 6) { // máscara de luchador: óvalos de color alrededor de ojos y boca
    const m = flat(COLORS[L.c3], .4); for (const x of [-.4, .4]) put(h, G.ball, m, [x, .1, .78], [.4, .34, .2], [0, 0, -x]); put(h, G.ball, m, [0, -.42, .76], [.4, .24, .2]);
    put(h, G.box, m, [0, .55, .74], [.16, .75, .3], [-.35, 0, 0]);
  }
  if (k === 8) { eye(0, .1, .42); mouth(-.5); return; }
  if (k === 3) { eye(-.38, .16, .36); eye(.4, .06, .2); mouth(-.45, .2, true); return; }
  if (k === 4) { for (const x of [-.4, .4]) put(h, G.box, flat('#17101f', .1, .3), [x, .12, .95], [.62, .4, .14]); put(h, G.box, flat('#17101f', .2), [0, .22, .97], [.3, .08, .1]); mouth(); return; }
  eye(-.38, .1, .25, BONE, k === 1 ? .45 : 0);
  if (k === 7) { put(h, G.cyl, flat(INK), [.38, .1, .95], [.3, .1, .3], [Math.PI / 2, 0, 0]); put(h, G.tor, flat(INK), [0, .28, 0], [1.02, 1.02, .25], [Math.PI / 2, .22, 0]); } else eye(.38, .1, .25, BONE, k === 1 ? .45 : 0);
  if (k === 2) for (const x of [-.38, .38]) put(h, G.box, flat(COLORS[L.c1]), [x, .24, 1], [.56, .26, .16]);
  if (k === 5) for (const s of [-1, 1]) put(h, G.ball, flat('#2b1a14'), [s * .27, -.3, .95], [.34, .13, .13], [0, 0, s * -.35]); else mouth(-.36, .24, k === 1);
  if (k === 9) for (const x of [-.66, .66]) put(h, G.ball, flat('#ff7d9c'), [x, -.2, .74], [.17, .13, .1]);
}
function hat(h, k, L) {
  const A = flat(COLORS[L.c3]), B = flat(COLORS[L.c2]), gold = flat('#ffc02e', .3, .6);
  const g = new T.Group(); g.position.y = .8; h.add(g);
  if (k === 0) for (const s of [-1, 1]) { put(g, G.cyl, B, [s * .5, .18, 0], [.06, .5, .06], [0, 0, -s * .5]); for (let i = 0; i < 5; i++) put(g, G.cone, i & 1 ? A : B, [s * .68 + Math.cos(i * 1.26) * .1, .34, Math.sin(i * 1.26) * .1], [.08, .42, .08], [Math.sin(i * 1.26) * .5, 0, -Math.cos(i * 1.26) * .5]); }
  if (k === 1) { put(g, G.cyl, A, [0, .02, 0], [1.75, .1, 1.75]); put(g, G.tor, B, [0, .08, 0], [1.68, 1.68, .5], [Math.PI / 2, 0, 0]); put(g, G.cone, A, [0, .62, 0], [.78, 1.2, .78]); put(g, G.tor, B, [0, .2, 0], [.68, .68, .5], [Math.PI / 2, 0, 0]); }
  if (k === 2) { put(g, G.dome, A, [0, -.2, 0], [1.03, .75, 1.03]); put(g, G.cyl, B, [0, -.14, .85], [.75, .08, .7]); put(g, G.ball, B, [0, .55, 0], .1); }
  if (k === 3) { put(g, G.tor, gold, [0, 0, 0], [.72, .72, .8], [Math.PI / 2, 0, 0]); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; put(g, G.cone, gold, [Math.cos(a) * .72, .32, Math.sin(a) * .72], [.2, .6, .2]); put(g, G.ball, flat('#ff2e7e', .2), [Math.cos(a) * .72, .64, Math.sin(a) * .72], .09); } }
  if (k === 4) { put(g, G.dome, A, [0, -.2, 0], [1.04, .85, 1.04]); put(g, G.tor, B, [0, -.18, 0], [1, 1, .9], [Math.PI / 2, 0, 0]); put(g, G.ball, B, [0, .72, 0], .24); }
  if (k === 5) { const y = flat('#ffb300', .3); put(g, G.dome, y, [0, -.2, 0], [1.08, .85, 1.08]); put(g, G.cyl, y, [0, -.18, .12], [1.2, .08, 1.28]); put(g, G.box, y, [0, .55, 0], [.22, .2, 1.3]); }
  if (k === 6) for (const s of [-1, 1]) put(g, G.cone, flat('#e5383b', .3), [s * .5, .22, .1], [.2, .7, .2], [0, 0, -s * .45]);
  if (k === 7) { const n = flat('#4caf50'); put(g, G.ball, n, [0, .35, 0], [.38, .62, .16]); put(g, G.ball, n, [.42, .75, 0], [.26, .36, .13], [0, 0, -.6]); put(g, G.ball, n, [-.38, .68, 0], [.22, .32, .13], [0, 0, .7]); put(g, G.ball, flat('#ff2e7e'), [.55, 1.1, 0], .12); put(g, G.ball, flat('#ff2e7e'), [0, .98, 0], .13); }
  if (k === 8) { const w = flat('#ffffff'); put(g, G.cyl, w, [0, .15, 0], [.72, .6, .72]); for (let i = 0; i < 6; i++) put(g, G.ball, w, [Math.cos(i * 1.05) * .5, .62, Math.sin(i * 1.05) * .5], .42); }
  if (k === 9) { for (const s of [-1, 1]) put(g, G.cone, A, [s * .38, .2, 0], [.36, .7, .22], [0, 0, s * Math.PI / 2]); put(g, G.ball, B, [0, .2, 0], .17); }
  if (k === 10) for (let i = 0; i < 6; i++) put(g, G.cone, i & 1 ? A : B, [0, .28 - Math.abs(i - 2) * .06, .6 - i * .28], [.18, .85, .2], [.5 - i * .25, 0, 0]);
  if (k === 11) { put(g, G.dome, A, [0, -.2, 0], [1.03, .75, 1.03]); put(g, G.cyl, gold, [0, .65, 0], [.05, .4, .05]); const p = new T.Group(); p.position.y = .86; g.add(p); put(p, G.box, B, [0, 0, 0], [1.3, .05, .24]); put(p, G.box, A, [0, 0, 0], [.24, .05, 1.3]); g.spin = p; }
  return g.spin;
}
function top(b, k, L) {
  const A = flat(COLORS[L.c3]), B = flat(COLORS[L.c2]), cap = (m, r, len, y) => put(b, memo('cap' + r + len, () => new T.CapsuleGeometry(r, len, 6, 20)), m, [0, y, 0]);
  if (k === 1) { cap(memo('jer' + L.c3 + L.c2, () => new T.MeshStandardMaterial({ roughness: .7, map: canvasTex(256, 128, x => { x.fillStyle = COLORS[L.c3]; x.fillRect(0, 0, 256, 128); x.fillStyle = COLORS[L.c2]; x.fillRect(0, 0, 256, 22); x.font = '900 56px sans-serif'; x.textAlign = 'center'; for (const X of [64, 192]) x.fillText('10', X, 92); }) })), .275, .2, .04); }
  if (k === 2) { const c = put(b, memo('cape', () => new T.CylinderGeometry(.3, .5, .85, 14, 1, true, Math.PI * .62, Math.PI * .76)), new T.MeshStandardMaterial({ color: COLORS[L.c3], side: T.DoubleSide, roughness: .6 }), [0, -.08, -.02]); put(b, G.tor, B, [0, .3, 0], [.2, .2, .2], [Math.PI / 2, 0, 0]); return c; }
  if (k === 3) { const m = memo('sar' + L.c3 + L.c2, () => new T.MeshStandardMaterial({ roughness: .95, side: T.DoubleSide, map: canvasTex(64, 256, x => ['c3', 'c2', 'c3', 'c1', 'c2', 'c3', 'c2', 'c3'].forEach((c, i) => { x.fillStyle = COLORS[L[c]]; x.fillRect(0, i * 32, 64, 32); })) })); put(b, memo('sarg', () => new T.CylinderGeometry(.24, .43, .52, 4, 1, true)), m, [0, .1, 0], [1.1, 1, .95], [0, 0, 0]); }
  if (k === 4) { for (const s of [-1, 1]) put(b, G.ball, A, [s * .15, .02, .02], [.17, .33, .29]); for (let i = 0; i < 3; i++) put(b, G.ball, flat('#ffc02e', .3, .5), [0, .14 - i * .13, .27], .032); }
  if (k === 5) for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; put(b, G.cone, i & 1 ? A : B, [Math.cos(a) * .31, -.2, Math.sin(a) * .31], [.11, .3, .05], [Math.sin(a) * 1.1, -a, -Math.cos(a) * 1.1]); }
  if (k === 6) { cap(A, .272, .04, -.13); for (const s of [-1, 1]) { put(b, G.box, A, [s * .13, .16, .235], [.07, .36, .05], [-.15, 0, 0]); put(b, G.ball, flat('#ffc02e', .3, .5), [s * .13, .02, .275], .035); } }
  if (k === 7) { put(b, G.ball, A, [0, .24, .25], [.06, .05, .04]); put(b, G.cone, A, [0, .04, .27], [.085, .36, .03]); put(b, G.tor, flat('#ffffff'), [0, .3, 0], [.18, .18, .2], [Math.PI / 2, 0, 0]); }
  if (k === 8) { put(b, G.box, A, [0, .03, -.31], [.36, .44, .2]); put(b, G.box, B, [0, -.05, -.42], [.26, .18, .06]); for (const s of [-1, 1]) put(b, G.tor, A, [s * .16, .1, 0], [.09, .25, .12], [0, Math.PI / 2, 0]); }
  if (k === 9) { put(b, G.tor, flat('#ffffff'), [0, -.08, 0], [.33, .33, .45], [Math.PI / 2, 0, 0]); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78; put(b, G.ball, A, [Math.cos(a) * .33, -.08, Math.sin(a) * .33], .095); } }
}
export class Doll {
  constructor(look) {
    this.look = look; this.root = new T.Group(); this.parts = {};
    const skin = paper(look.c1, look.c2, look.pat), mitt = flat(COLORS[look.c2]), shoe = flat(COLORS[look.c3], .45), sleeve = [1].includes(look.top) ? flat(COLORS[look.c3]) : skin;
    for (const n of PART_NAMES) {
      const p = PARTS[n], g = new T.Group(); this.parts[n] = g; this.root.add(g);
      if (n === 'head') { this.head = new T.Group(); this.head.scale.setScalar(p.ball); g.add(this.head); put(this.head, G.head, skin); continue; }
      const leg = look.top === 6 && n.startsWith('leg') ? flat(COLORS[look.c3]) : skin;
      put(g, memo('c' + p.r + p.hh, () => new T.CapsuleGeometry(p.r, p.hh * 2, 6, 18)), n.startsWith('arm') ? sleeve : leg);
      if (p.tip) { put(g, G.ball, mitt, [0, -.16, 0], [.125, .135, .13]); put(g, G.ball, mitt, [n === 'handL' ? -.09 : .09, -.13, .05], .055); }
      if (n.startsWith('foot')) put(g, G.ball, shoe, [0, -.1, .05], [.115, .075, .17]);
    }
    face(this.head, look.face, look); this.spin = hat(this.head, look.hat, look); this.cape = top(this.parts.torso, look.top, look);
    this.lump = put(this.head, G.ball, flat('#ff5d73', .3), [.32, .82, .3], .01); this.lumpTop = put(this.head, G.ball, flat('#ffd0d0', .3), [.36, 1, .4], .01);
    this.stars = new T.Group(); for (let i = 0; i < 4; i++) put(this.stars, G.ball, flat('#ffe14d', .3, 0, .8), [Math.cos(i * 1.57) * .42, 0, Math.sin(i * 1.57) * .42], .06); this.stars.visible = false; this.root.add(this.stars);
    this.rest();
  }
  rest() { for (const n of PART_NAMES) { this.parts[n].position.set(...PARTS[n].pos); this.parts[n].quaternion.identity(); } }
  bump(v, headR = .27 + v * .2) { this.head.scale.setScalar(headR); const s = .02 + v * .42; this.lump.scale.setScalar(s); this.lumpTop.scale.setScalar(s * .45); this.lumpTop.position.set(.32 + s * .25, .82 + s * .75, .3 + s * .35); }
  tick(t, ko) { if (this.spin) this.spin.rotation.y = t * 9; if (this.cape) this.cape.rotation.x = .12 + Math.sin(t * 5) * .06; this.stars.visible = ko; if (ko) { this.stars.position.copy(this.parts.head.position); this.stars.position.y += .45; this.stars.rotation.y = t * 5; } }
}
