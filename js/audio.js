// Todo el sonido se genera aquí: efectos y una base rítmica original.
let A = null, out, music, on = true, noise, timer, beat = 0, nextT = 0, mood = 0;
export const hitKind = k => ({ butt: 'butt', heavy: 'butt', burn: 'burn' })[k] || 'hit';
export function wake(solo = false) {
  if (A) { A.resume(); return; }
  try { A = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  out = A.createDynamicsCompressor(); out.connect(A.destination); music = A.createGain(); music.gain.value = .17; music.connect(out);
  noise = A.createBuffer(1, A.sampleRate, A.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  nextT = A.currentTime + .1; if (!solo) timer = setInterval(sched, 60);
}
export const isOn = () => on;
export function toggle() { on = !on; if (A) (on ? A.resume() : A.suspend()); return on; }
export const setMood = m => mood = m;
function tone(f0, f1, dur, vol, type = 'sine', t = A.currentTime, to = out) { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(to); o.start(t); o.stop(t + dur + .02); }
function hiss(freq, dur, vol, type = 'bandpass', t = A.currentTime, to = out) { const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(to); s.start(t, Math.random() * .5, dur + .02); }
const ROOT = [45, 45, 50, 52], hz = n => 440 * 2 ** ((n - 69) / 12), SC = [0, 3, 5, 7, 10, 12];
let seq = Array.from({ length: 16 }, (_, i) => [0, 2, 4, 3, 1, 4, 5, 2][(i * 5) % 8]);
function sched() {
  if (!A || A.state !== 'running') return; const step = 60 / (mood ? 112 : 96) / 4;
  while (nextT < A.currentTime + .15) {
    const i = beat % 16, bar = (beat >> 4) % 4, r = ROOT[bar], t = nextT;
    if (i % 4 === 0) tone(130, 45, .16, .9, 'sine', t, music); if (i % 4 === 2) { hiss(7000, .05, .35, 'highpass', t, music); hiss(5200, .09, .16, 'bandpass', t + step, music); }
    if (i === 4 || i === 12) hiss(1800, .13, .5, 'bandpass', t, music); if ([0, 6, 8, 14].includes(i)) tone(hz(r - 12), hz(r - 12), .22, .55, 'triangle', t, music);
    if ((i % 2 === 0 && (beat >> 6) % 2) || i % 4 === 2) tone(hz(r + 24 + SC[seq[(i + bar * 3) % 16]]), hz(r + 24 + SC[seq[(i + bar * 3) % 16]]), .14, .16, 'square', t, music);
    beat++; nextT += step;
  }
}
export function sfx(k, p = 10) {
  if (!A || !on || A.state !== 'running') return;
  ({
    swing: () => hiss(1100, .12, .3), papa: () => [0, .09].forEach(d => tone(980, 640, .09, .4, 'square', A.currentTime + d)), zona: () => tone(400, 900, .3, .3, 'triangle'), hit: () => { const r = .9 + Math.random() * .25; hiss(2600 * r, .035, 1.1, 'highpass'); hiss(700 * r, .11, 1.3); tone(210 * r, 48, .19, 1); tone(95 * r, 38, .16, .8, 'triangle'); }, butt: () => { hiss(3200, .05, 1.4, 'highpass'); hiss(420, .26, 1.7, 'lowpass'); tone(170, 30, .42, 1.3); tone(85, 28, .34, 1, 'triangle'); hiss(900, .16, .9, 'bandpass', A.currentTime + .03); },
    ko: () => [0, 1, 2, 3].forEach(i => tone(900 - i * 160, 700 - i * 150, .16, .3, 'triangle', A.currentTime + i * .1)), jump: () => tone(220, 520, .13, .16), grab: () => { hiss(1300, .07, .8); tone(300, 130, .1, .6, 'triangle'); }, throw: () => { hiss(700, .34, .9); tone(180, 620, .28, .4); },
    out: () => { tone(760, 90, .8, .45, 'sawtooth'); hiss(500, .4, .5, 'lowpass', A.currentTime + .6); }, boom: () => { tone(120, 28, .7, 1); hiss(500, .6, 1, 'lowpass'); }, quake: () => hiss(130, .9, 1, 'lowpass'), burn: () => hiss(5000, .4, .5, 'highpass'), warn: () => [0, .18].forEach(d => tone(700, 700, .12, .3, 'square', A.currentTime + d)), crack: () => hiss(350, .25, .7),
    tick: () => tone(520, 520, .12, .4, 'square'), go: () => { tone(780, 1040, .4, .45, 'square'); }, join: () => [0, 4, 7].forEach((n, i) => tone(hz(69 + n), hz(69 + n), .14, .3, 'triangle', A.currentTime + i * .07)), win: () => [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => tone(hz(64 + n), hz(64 + n), .22, .35, 'square', A.currentTime + i * .11)),
  })[k]?.();
}
