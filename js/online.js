// Pantalla de quien juega desde otra casa: dibuja lo que manda la compu anfitriona y le regresa los botones.
import { View } from './view.js';
import { joinRoom } from './net.js';
import { Mirror } from './snap.js';
import { Pad } from './pad.js';
import { dressPanel } from './ropa.js';
import { uiColor, cleanLook, cleanName, randomLook } from './looks.js';
import * as snd from './audio.js';
const $ = s => document.querySelector(s), mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, read = k => { try { return localStorage.getItem(k); } catch { return null; } };
const uid = 'w' + Array.from(crypto.getRandomValues(new Uint8Array(10)), b => b.toString(16).padStart(2, '0')).join('');
const code = () => location.hash.slice(1).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
let net, view, sim, U = null, me = null, touch = false, seq = 0, off = null, evs = [], tagEls = [], gone = 0, lastSnap = 0, delay = 70, prevAt = 0;
const joined = () => !!me && !!U?.list.some(p => p.uid === uid);

function notice(t, why, form) { $('#aviso').hidden = false; $('#aviso h2').textContent = t; $('#porque').textContent = why || ''; $('#otra').hidden = !form; }
function connect(c) {
  net?.stop(); U = null; notice('Entrando a la sala…', ''); clearTimeout(gone); gone = setTimeout(() => { if (!U) notice('Está tardando', 'Pídele a tu amigo que deje abierta la ventana del juego. Si sigue igual, prueba con otra red.', true); }, 13000);
  $('#sala2').value = c; const url = new URL('control.html', location.href); url.search = ''; url.hash = c; const q = window.qrcode(0, 'M'); q.addData(url.href); q.make(); $('#qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); $('#code').textContent = c; $('#url').textContent = url.href.replace(/^https?:\/\//, '').replace(/#.*/, '');
  net = joinRoom(c, uid, { onOpen() { if (me) net.send({ t: 'hi', name: me.name, look: me.look }); }, onData: data, onSnap: b => { if (!(b instanceof ArrayBuffer)) return; const at = new DataView(b).getFloat64(0, true), now = performance.now(), o = now - at; off = off === null ? o : Math.min(o, off + .02); delay += (Math.max(50, Math.min(220, (o - off) * 1.6 + 45)) - delay) * (o - off > delay ? .3 : .01); lastSnap = now; sim?.push(b); },
    onDown(why) { if (why === 'peer-unavailable') { net.stop(); clearTimeout(gone); notice('No encuentro esa sala', 'Puede que tu amigo la haya cerrado. Pídele su código actual.', true); } else if (U) notice('Se cortó la conexión', 'Reconectando…'); off = null; } });
}
function data(m) {
  if (m.t === 'pong') { $('#ms').textContent = Math.round(performance.now() - m.at) + ' ms'; return; }
  if (m.t === 'esc') { sim = new Mirror(m); evs = []; view.setSim(sim, sim.fighters.map(f => f.cfg.look)); $('#tags').replaceChildren(...sim.fighters.map(f => { const e = mk('div', 'tag'); e.style.setProperty('--c', uiColor(f.cfg.look.c1)); e.append(mk('b', '', f.name), mk('i')); return e; })); tagEls = [...$('#tags').children]; return; }
  if (m.t === 'cosa') { if (sim && m.esc === sim.id) sim.addThing(m.d); return; }
  if (m.t === 'ropa') { const f = sim?.fighters[m.i]; if (f) { f.cfg.look = cleanLook(m.look); view.setLook(m.i, f.cfg.look); tagEls[m.i].style.setProperty('--c', uiColor(f.cfg.look.c1)); } return; }
  if (m.t === 'ev') { evs.push(m); return; } if (m.t === 'son') return snd.sfx(m.k); if (m.t === 'lleno') { me = null; $('#here').hidden = false; $('#yo').hidden = true; return say('La sala está llena', '#ffc02e'); }
  if (m.t === 'di') return say(m.x, m.c); if (m.t === 'ui') { U = m; clearTimeout(gone); $('#aviso').hidden = true; ui(); }
}
let sayT; function say(t, c) { const e = $('#say'); e.textContent = t; e.style.setProperty('--c', c); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); clearTimeout(sayT); sayT = setTimeout(() => e.classList.remove('pop'), 2000); }
function board(el) { el.replaceChildren(...[...U.board].sort((a, b) => b.wins - a.wins).map(p => { const r = mk('li'), d = mk('span', 'pts'); r.style.setProperty('--c', uiColor(p.c)); for (let i = 0; i < U.cfg.goal; i++) d.append(mk('i', i < p.wins ? 'si' : '')); r.append(mk('b', '', p.name), d); return r; })); }
function ui() {
  document.body.dataset.phase = U.phase; snd.setMood(['cuenta', 'pelea', 'fin'].includes(U.phase) ? 1 : 0); const inside = joined(), lead = U.lead === uid; $('#quit').hidden = true; if (!['sala', 'final'].includes(U.phase)) $('#yo').hidden = true;
  $('#slots').replaceChildren(...Array.from({ length: 6 }, (_, i) => { const p = U.list[i], e = mk('li', p ? '' : 'vacio', p ? p.name : 'Libre'); if (p) e.style.setProperty('--c', uiColor(p.c)); return e; })); $('#fill').textContent = inside ? 'Ya estás dentro. Cualquiera puede empezar.' : 'Escanea el QR con tu cel, o juega con este aparato.';
  document.querySelectorAll('#opts button').forEach(b => { const o = U.opts[b.dataset.k].find(o => o[0] === U.cfg[b.dataset.k]); b.querySelector('b').textContent = o?.[1] ?? ''; b.disabled = !lead; b.style.opacity = lead ? 1 : .6; });
  $('#go').hidden = !U.list.length; $('#again').hidden = !inside; $('#mapname').textContent = U.map[0]; $('#maptip').textContent = U.map[1]; $('#cursed').textContent = U.map[2]; $('#champ').textContent = U.champ; $('#pad').hidden = !(touch && inside && ['sala', 'cuenta', 'pelea'].includes(U.phase));
  if (U.pick) { $('#who').textContent = `${U.pick.name} cayó primero y escoge el castigo`; $('#cards').replaceChildren(...U.pick.opts.map(c => { const b = mk('button', c.k === U.pick.sel ? 'sel' : ''); b.append(mk('b', '', c.name), mk('span', '', c.desc)); b.onclick = () => { if (U.pick.uid === uid) net.send({ t: 'curse', v: c.k }); }; return b; })); board($('#score')); } if (U.phase === 'final') board($('#podium'));
}
document.querySelectorAll('#opts button').forEach(b => b.onclick = () => { const k = b.dataset.k, o = U.opts[k], i = o.findIndex(v => v[0] === U.cfg[k]); net.send({ t: 'set', k, v: o[(i + 1) % o.length][0] }); });
// controles
const st = { x: 0, z: 0, b: 0, n: [0, 0, 0] }, send = () => { if (me) net?.fast([++seq, Math.round(st.x * 100), Math.round(st.z * 100), st.b, ...st.n]); }, KEY = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', KeyJ: 1, KeyK: 2, KeyL: 4, Space: 4 }, held = {};
const keys = () => { st.x = (held.r || 0) - (held.l || 0); st.z = (held.d || 0) - (held.u || 0); st.b = (held[1] ? 1 : 0) | (held[2] ? 2 : 0) | (held[4] ? 4 : 0); send(); };
addEventListener('keydown', e => { snd.wake(); const k = KEY[e.code]; if (!k || !me || touch || e.target.closest?.('input')) return; e.preventDefault(); if (e.target.closest?.('button')) e.target.blur(); if (held[k]) return; held[k] = 1; if (typeof k === 'number') st.n[[1, 2, 4].indexOf(k)]++; keys(); });
addEventListener('keyup', e => { const k = KEY[e.code]; if (k && me && !touch) { held[k] = 0; keys(); } }); addEventListener('blur', () => { for (const k in held) held[k] = 0; if (me && !touch) keys(); }); addEventListener('pointerdown', () => snd.wake());
$('#here').onclick = () => { touch = matchMedia('(pointer:coarse)').matches; let l; try { l = JSON.parse(read('chipote-look')); } catch { l = null; } me = { name: cleanName(read('chipote-name') || 'Invitado'), look: l ? cleanLook(l) : randomLook() }; $('#here').hidden = true; $('#keys').hidden = true; if (touch) new Pad($('#pad'), s => { Object.assign(st, s); send(); }); net.send({ t: 'hi', ...me }); dressPanel($('#yo'), me, k => { me.look = k; net.send({ t: 'look', look: k }); }, n => { me.name = cleanName(n); net.send({ t: 'name', name: me.name }); }); };
$('#go').onclick = $('#again').onclick = () => { if (!me && !U.list.length) return; net.send({ t: 'go' }); }; $('#mute').onclick = e => { snd.wake(); e.target.textContent = snd.toggle() ? 'Sonido: sí' : 'Sonido: no'; }; $('#full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {});
$('#otra').onsubmit = e => { e.preventDefault(); const c = $('#sala2').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length === 6) { history.replaceState(null, '', '#' + c); connect(c); } else $('#porque').textContent = 'El código tiene 6 letras o números.'; };
addEventListener('hashchange', () => { if (code().length === 6) connect(code()); }); setInterval(send, 50); setInterval(() => net?.fast({ t: 'ping', at: performance.now() }), 1000);
let last = 0; function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min((now - last) / 1000 || 0, .1); last = now; if (!sim || off === null) return; let at = performance.now() - off - delay; at = prevAt = at < prevAt && prevAt - at < 300 ? prevAt : at;
  const k = sim.sample(at); while (evs.length && evs[0].at <= at) for (const e of evs.shift().l) { if (e.pos) view.event(e); else if (e.t === 'quake') view.event(e); snd.sfx(e.t === 'hit' ? (e.kind === 'butt' ? 'butt' : e.kind === 'burn' ? 'burn' : 'hit') : e.t === 'sudden' ? 'warn' : e.t, e.power); } if (k === null) return; view.render(dt, k); view.adapt(dt * 1000);
  sim.fighters.forEach((f, i) => { const e = tagEls[i], c = f.pose.head.c; if (!f.alive || !c) { e.style.opacity = 0; return; } const s = view.project({ x: c[0], y: c[1] + .62 + f.bump * .45, z: c[2] }); e.style.opacity = s.on ? 1 : 0; e.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,-100%)`; const n = U?.phase === 'sala' && U.list[i]?.name; if (n && e.firstChild.textContent !== n) e.firstChild.textContent = n; e.lastChild.style.setProperty('--v', f.ko ? 1 : f.dmg / 100); e.classList.toggle('ko', !!f.ko); });
}
try { view = new View($('#c')); document.body.classList.add('listo'); requestAnimationFrame(frame); if (code().length === 6) connect(code()); else notice('Escribe el código de tu amigo', 'Son las 6 letras que salen debajo de su QR.', true); window.__online = { get sim() { return sim; }, get U() { return U; }, get delay() { return delay; }, get uid() { return uid; }, view }; } catch (e) { $('#load').textContent = 'No se pudo iniciar: ' + e.message; }
