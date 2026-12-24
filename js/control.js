// El celular: vestidor y control.
import * as T from '../vendor/three.js';
import { joinRoom } from './net.js';
import { Pad } from './pad.js';
import { Doll } from './doll.js';
import { SLOTS, COLOR_SLOTS, COLORS, uiColor, randomLook, cleanLook, cleanName } from './looks.js';
const $ = s => document.querySelector(s), store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* modo privado */ } } };
const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
let uid = store.get('chipote-uid'); if (!uid) store.set('chipote-uid', uid = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''));
let look; try { look = cleanLook(JSON.parse(store.get('chipote-look')) || randomLook()); } catch { look = randomLook(); }
let net = null, S = null, tab = 'c1', seq = 0, editing = true; $('#name').value = store.get('chipote-name') || '';
const code = () => location.hash.slice(1).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

// muñeco de muestra
let R3, scene, cam, doll, spin = .4, vis = true;
try { R3 = new T.WebGLRenderer({ canvas: $('#prev'), antialias: true, alpha: true }); R3.toneMapping = T.ACESFilmicToneMapping; scene = new T.Scene(); scene.add(new T.HemisphereLight('#fff3dd', '#6a2f78', 2.3)); const l = new T.DirectionalLight('#fff', 2.6); l.position.set(-3, 5, 6); scene.add(l); cam = new T.PerspectiveCamera(30, 1, .1, 30); } catch { $('#prev').hidden = true; }
function dress() { store.set('chipote-look', JSON.stringify(look)); if (R3) { if (doll) scene.remove(doll.root); doll = new Doll(look); scene.add(doll.root); } net?.send({ t: 'look', look }); }
let lastT = 0; function loop(t) { requestAnimationFrame(loop); if (!R3 || !doll || !vis || t - lastT < 30) return; lastT = t; const c = $('#prev'), w = c.clientWidth, h = c.clientHeight; if (!w) return; const pr = Math.min(devicePixelRatio, 2); if (c.width !== (w * pr | 0) || c.height !== (h * pr | 0)) { R3.setPixelRatio(pr); R3.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } if (!drag) spin += .012; doll.root.rotation.y = Math.sin(spin) * .75 + turn; doll.tick(t / 1000, false); cam.position.set(0, 1.35, Math.max(5, 3.4 / cam.aspect)); cam.lookAt(0, 1.02, 0); R3.render(scene, cam); }
let drag = null, turn = 0; $('#prev').addEventListener('pointerdown', e => { drag = e.clientX; e.target.setPointerCapture(e.pointerId); }); $('#prev').addEventListener('pointermove', e => { if (drag !== null) { turn += (e.clientX - drag) * .012; drag = e.clientX; } }); for (const t of ['pointerup', 'pointercancel']) $('#prev').addEventListener(t, () => drag = null);

function wardrobe() {
  const all = { ...COLOR_SLOTS, ...Object.fromEntries(Object.entries(SLOTS).map(([k, v]) => [k, v.name])) };
  $('#tabs').replaceChildren(...Object.entries(all).map(([k, n]) => { const b = mk('button', k === tab ? 'sel' : '', n); b.type = 'button'; b.onclick = () => { tab = k; wardrobe(); }; return b; }));
  const col = tab in COLOR_SLOTS, items = col ? COLORS : SLOTS[tab].items; $('#items').className = col ? 'colors' : '';
  $('#items').replaceChildren(...items.map((v, i) => { const b = mk('button', look[tab] === i ? 'sel' : '', col ? undefined : v); b.type = 'button'; if (col) { b.style.background = v; b.setAttribute('aria-label', 'Color ' + (i + 1)); } b.setAttribute('aria-pressed', look[tab] === i); b.onclick = () => { look[tab] = i; dress(); wardrobe(); }; return b; }));
}
$('#dice').onclick = () => { look = randomLook(); dress(); wardrobe(); };

// conexión
const status = (t, bad) => { $('#net').textContent = t; $('#net').classList.toggle('mal', !!bad); };
function hello() { const name = cleanName($('#name').value); store.set('chipote-name', name); net.send({ t: 'hi', name, look }); }
function enter() {
  const c = code() || $('#room').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 6) { $('#err').textContent = 'Escribe el código de 6 letras que sale en la tele.'; $('#roombox').hidden = false; return; }
  $('#err').textContent = ''; $('#in').disabled = true; $('#in').textContent = 'Entrando…'; screenOn();
  if (!net) net = joinRoom(c, uid, { onOpen: hello, onData: data, onDown: why => { status(why === 'peer-unavailable' ? 'No encuentro la sala' : 'Reconectando…', true); if (!S) { $('#err').textContent = why === 'peer-unavailable' ? 'No encuentro esa sala. ¿Sigue abierta en la tele?' : 'Conectando… revisa que el cel y la tele tengan internet.'; } } });
  else hello();
}
function screenOn() { navigator.wakeLock?.request('screen').catch(() => {}); if (/Android/.test(navigator.userAgent)) document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); }
$('#join').addEventListener('submit', e => { e.preventDefault(); enter(); }); $('#name').addEventListener('change', () => { if (S) { store.set('chipote-name', cleanName($('#name').value)); net.send({ t: 'name', name: $('#name').value }); } });
function data(m) {
  if (m.t === 'pong') { const ms = Math.round(performance.now() - m.at); status(ms + ' ms', ms > 120); return; }
  if (m.t === 'lleno') { $('#err').textContent = 'La sala ya está llena: caben 6.'; $('#in').disabled = false; $('#in').textContent = 'Reintentar'; return; }
  if (m.t === 'fx') { const v = { hit: Math.min(90, 15 + (m.p || 0) * 2), out: [120, 60, 220], win: [60, 40, 60, 40, 200] }[m.k]; if (v) navigator.vibrate?.(v); document.body.dataset.fx = ''; void document.body.offsetWidth; document.body.dataset.fx = m.k; return; }
  if (m.t === 's') { const first = !S, was = S?.phase; S = m; if (first) { editing = false; } if (was !== m.phase && m.phase === 'cuenta') editing = false; draw(); }
}
function draw() {
  const me = S.list[S.i]; document.body.style.setProperty('--me', uiColor(look.c1)); const fighting = !editing && !S.curse; document.body.dataset.view = editing ? 'ropa' : S.curse ? 'castigo' : 'control'; vis = editing;
  $('#in').disabled = false; $('#in').textContent = 'Listo, al control'; $('#roombox').hidden = true; $('#mename').textContent = me?.name || ''; $('#wins').textContent = me ? `${me.wins} ganadas` : ''; $('#dress').hidden = S.phase !== 'sala' && S.phase !== 'final'; $('#lead').hidden = !S.lead || (S.phase !== 'sala' && S.phase !== 'final'); document.body.classList.toggle('lead', !$('#lead').hidden);
  if (S.lead) { $('#start').textContent = S.phase === 'final' ? 'Volver a la sala' : '¡Empezar!'; $('#sets').replaceChildren(...(S.phase === 'final' ? [] : Object.entries(S.opts).map(([k, os]) => { const s = mk('select'); s.id = 'set-' + k; s.setAttribute('aria-label', { map: 'Mapa', goal: 'Rondas para ganar', level: 'Nivel de la máquina', total: 'Peleadores' }[k]); for (const [v, n] of os) { const o = mk('option', '', n); o.value = v; o.selected = v === S.cfg[k]; s.append(o); } s.onchange = () => net.send({ t: 'set', k, v: os[s.selectedIndex][0] }); return s; }))); }
  if (S.curse) $('#curses').replaceChildren(...S.curse.map(c => { const b = mk('button'); b.type = 'button'; b.append(mk('b', '', c.name), mk('span', '', c.desc)); b.onclick = () => { net.send({ t: 'curse', v: c.k }); S.curse = null; draw(); }; return b; })); if (!fighting) pad.clear();
}
$('#dress').onclick = () => { editing = true; draw(); }; $('#start').onclick = () => net.send({ t: 'go' }); $('#in').addEventListener('click', e => { if (S) { e.preventDefault(); net.send({ t: 'name', name: cleanName($('#name').value) }); editing = false; screenOn(); draw(); } });
const send = () => { const s = pad.s; net?.fast([++seq, Math.round(s.x * 100), Math.round(s.z * 100), s.b, ...s.n]); };
const pad = new Pad($('#pad'), () => { if (net) send(); }); setInterval(() => { if (S && !editing) send(); }, 50); setInterval(() => net?.fast({ t: 'ping', at: performance.now() }), 1000);
document.addEventListener('visibilitychange', () => { if (document.hidden) pad.clear(); else if (S) { net.retry(); navigator.wakeLock?.request('screen').catch(() => {}); } });
if (!code()) $('#roombox').hidden = false; wardrobe(); dress(); requestAnimationFrame(loop);
