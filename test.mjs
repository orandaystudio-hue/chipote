// Prueba sin gráficos: estabilidad del muñeco, golpes, y peleas completas en cada mapa y nivel.
import { Sim, R } from './js/sim.js'; import { ARENAS } from './js/maps.js';
const warn = console.warn; console.warn = () => {}; await R.init(); console.warn = warn;
let seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
{ const s = new Sim({ map: 'lobby', fighters: [{ name: 'A' }], rng }); for (let i = 0; i < 300; i++) s.step(); const f = s.fighters[0], q = f.bodies.torso.rotation();
  console.log('de pie: y', s.pos(f).y.toFixed(2), 'arriba', (1 - 2 * (q.x * q.x + q.z * q.z)).toFixed(2), 'cabeza', f.bodies.head.translation().y.toFixed(2), 'deriva', Math.hypot(s.pos(f).x, s.pos(f).z).toFixed(2)); }
for (const lvl of (process.argv[2] || 'tranqui,picante,infierno').split(',')) for (const map of (process.argv[4] ? process.argv[4].split(',') : ARENAS)) {
  const mode = process.argv[3] || 'pie', N = 4; let T = 0, bad = 0, ev = {}, ms = 0, st = 0, solo = 0;
  for (let k = 0; k < N; k++) {
    const s = new Sim({ map, mode, rng, fighters: [0, 1, 2, 3, 4, 5].map(i => ({ name: 'c' + i, cpu: lvl })) }); for (let i = 0; i < 180; i++) s.step(false); if (s.fighters.some(f => !f.alive || s.pos(f).y < .4)) bad += 1000; const t0 = performance.now();
    while (!s.over && s.time < 150) { s.step(); st++; for (const e of s.events) { ev[e.t] = (ev[e.t] || 0) + 1; if (e.t === 'out' && e.by < 0) solo++; } s.events.length = 0; for (const f of s.fighters) { const p = s.pos(f); if (!isFinite(p.x) || p.y > 14) bad++; } }
    ms += performance.now() - t0; T += s.time; s.free();
  }
  console.log(lvl.padEnd(9), map.padEnd(11), 'dur', (T / N).toFixed(0) + 's', 'ms/paso', (ms / st).toFixed(2), 'raros', bad, 'solos', solo, JSON.stringify(ev));
}
