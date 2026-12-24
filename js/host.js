// La tele: sala con QR, rondas, castigos y marcador.
import { Sim, R, DT, LEVELS, CURSES, MODES } from './sim.js';
import { MAPS, ARENAS } from './maps.js';
import { View } from './view.js';
import { hostRoom } from './net.js';
import { Pad } from './pad.js';
import { uiColor, cleanLook, cleanName, randomLook } from './looks.js';
import * as snd from './audio.js';
import { packer } from './snap.js';
import { dressPanel } from './ropa.js';
const $ = s => document.querySelector(s), MAX = 6, BOTS = ['Tía Chela', 'El Compa', 'Doña Pelos', 'Chuy', 'La Flaca', 'Beto'];
const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const cfg = { mode: 'mix', map: 'azar', goal: 3, level: 'picante', total: 4 };
const OPTS = { mode: ['mix', ...Object.keys(MODES)], map: ['azar', ...ARENAS], goal: [1, 2, 3, 5], level: Object.keys(LEVELS), total: [2, 3, 4, 5, 6] };
const label = (k, v) => k === 'mode' ? (v === 'mix' ? 'Todos los modos' : MODES[v].name) : k === 'map' ? (v === 'azar' ? 'Todos, revueltos' : MAPS[v].name) : k === 'level' ? LEVELS[v].name : k === 'goal' ? (v === 1 ? '1 ronda' : v + ' rondas') : v + ' peleadores';
const screens = new Map(); // pantallas de otras casas: uid -> { ver, snap }
const cast = m => { for (const s of screens.values()) if (s.ver?.open) s.ver.send(m); };
const pack = packer(cast);
let players = [], bots = [], phase = 'carga', sim, view, roster = [], code = '', round = 0, curse = null, pick = null, timer = 0, scale = 1, bag = [], lastMap = null, count = 0;
const online = () => players.filter(p => p.on), leader = () => online()[0];

// --- jugadores ---
function addPlayer(uid, name, look, extra = {}) {
  let p = players.find(q => q.uid === uid);
  if (!p) { players = players.filter(q => q.on || phase !== 'sala'); if (players.length >= MAX) { const i = players.findIndex(q => !q.on); if (i < 0) return null; players.splice(i, 1); } p = { uid, wins: 0, in: { x: 0, z: 0, b: 0 }, n: null, latch: 0, seq: -1 }; players.push(p); }
  Object.assign(p, { name: cleanName(name), look: cleanLook(look), on: true }, extra); p.seq = -1; p.n = null; const f = sim?.fighters.find(f => f.cfg.uid === uid); if (f) f.cpu = null;
  cast({ t: 'son', k: 'join' }); snd.sfx('join'); if (phase === 'sala' && !f) lobbySim(); sync(); return p;
}
function drop(p) { if (!p?.on) return; p.on = false; p.in = { x: 0, z: 0, b: 0 }; if (phase === 'sala') { players = players.filter(q => q !== p); lobbySim(); } else { const f = sim.fighters.find(f => f.cfg.uid === p.uid); if (f) f.cpu = cfg.level; if (pick?.p === p) choose(null); } sync(); }
function feed(p, x, z, b, n) { // un toque muy rápido nunca se pierde: queda guardado hasta el siguiente paso
  const c = v => Math.max(-1, Math.min(1, Number(v) || 0)); p.in = { x: c(x), z: c(z), b: b & 7 }; if (Array.isArray(n)) { if (p.n) n.forEach((v, i) => { if (v !== p.n[i]) p.latch |= 1 << i; }); p.n = n.slice(0, 3); }
}
function look(p, l) { p.look = cleanLook(l); const i = sim.fighters.findIndex(f => f.cfg.uid === p.uid); if (i >= 0) { view.setLook(i, p.look); sim.fighters[i].cfg.look = p.look; cast({ t: 'ropa', i, look: p.look }); } sync(); }

// --- celulares ---
hostRoom({
  onReady(c) { code = c; const url = new URL('control.html', location.href); url.search = ''; url.hash = c; const q = window.qrcode(0, 'M'); q.addData(url.href); q.make(); $('#qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); $('#code').textContent = c; $('#url').textContent = url.href.replace(/^https?:\/\//, '').replace(/#.*/, ''); $('#join').classList.add('ok'); window.__url = url.href; const far = new URL('online.html', location.href); far.search = ''; far.hash = c; window.__online = far.href; $('#liga').textContent = far.href; },
  onOpen(c) { const { uid, ch } = c.metadata || {}; if (!uid || (ch !== 'ver' && ch !== 'snap')) return; const k = String(uid).slice(0, 40); if (!screens.has(k) && screens.size >= 5) return; const s = screens.get(k) || {}; s[ch] = c; screens.set(k, s); if (ch === 'ver') { c.send(pack.scene(sim)); c.send(uiState()); } }, onError() { $('#code').textContent = 'Reconectando…'; },
  onData(c, m) {
    const uid = String(c.metadata?.uid || '').slice(0, 40); if (!uid) return; const p = players.find(q => q.uid === uid);
    if (Array.isArray(m)) { if (p && m[0] > p.seq) { p.seq = m[0]; feed(p, m[1] / 100, m[2] / 100, m[3], m.slice(4, 7)); } return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'ping') return void c.send({ t: 'pong', at: m.at });
    if (m.t === 'hi') { const q = addPlayer(uid, m.name, m.look, { conn: c }); if (!q) c.send({ t: 'lleno' }); return; }
    if (!p) return; if (m.t === 'look') look(p, m.look); if (m.t === 'name') { p.name = cleanName(m.name); const f = sim.fighters.find(f => f.cfg.uid === uid); if (f) f.name = p.name; sync(); }
    if (m.t === 'curse' && pick?.p === p && pick.opts.includes(m.v)) choose(m.v);
    if (m.t === 'bye') return drop(p);
    if (m.t === 'go') return go(); if (p === leader()) { if (m.t === 'set' && OPTS[m.k]?.includes(m.v)) setCfg(m.k, m.v); }
  },
  onClose(c) { const k = String(c.metadata?.uid).slice(0, 40), sc = screens.get(k); if (sc && sc[c.metadata.ch] === c) { delete sc[c.metadata.ch]; if (c.metadata.ch === 'ver') screens.delete(k); } if (['ctl', 'ver'].includes(c.metadata?.ch)) { const p = players.find(q => q.conn === c); if (p) drop(p); } },
});
const uiState = () => ({ t: 'ui', rey: sim?.mode === 'rey', phase, cfg, code, opts: Object.fromEntries(Object.entries(OPTS).map(([k, v]) => [k, v.map(o => [o, label(k, o)])])), list: players.map(p => ({ uid: p.uid, name: p.name, c: p.look.c1 })), lead: leader()?.uid, map: [$('#mapname').textContent, $('#maptip').textContent, $('#cursed').textContent], pick: pick && { uid: pick.p.uid, name: pick.p.name, opts: pick.opts.map(k => ({ k, ...CURSES[k] })), sel: pick.done ? curse : null }, board: roster.map(p => ({ name: p.name, c: p.look.c1, wins: p.wins })), champ: $('#champ').textContent });
const tell = (p, m) => { if (p?.on && p.conn?.open) p.conn.send(m); };
function sync() {
  const list = players.map(p => ({ name: p.name, c: uiColor(p.look.c1), wins: p.wins, on: p.on }));
  players.forEach((p, i) => tell(p, { t: 's', phase, i, lead: p === leader(), cfg, opts: Object.fromEntries(Object.entries(OPTS).map(([k, v]) => [k, v.map(o => [o, label(k, o)])])), list, curse: pick?.p === p ? pick.opts.map(k => ({ k, ...CURSES[k] })) : null }));
  cast(uiState()); const L = $('#slots'); L.replaceChildren(...Array.from({ length: MAX }, (_, i) => { const p = players[i], e = mk('li', p ? '' : 'vacio', p ? p.name : 'Libre'); if (p) e.style.setProperty('--c', uiColor(p.look.c1)); return e; }));
  $('#go').textContent = players.length ? '¡A pelear!' : 'Ver pelear a la máquina'; const n = Math.max(cfg.total, players.length) - players.length; $('#fill').textContent = players.length ? (n ? `${players.length} en la sala. La máquina pone ${n} más.` : `${players.length} en la sala. Pura familia.`) : 'Escanea para entrar. Caben 6.';
}
function setCfg(k, v) { cfg[k] = v; document.querySelectorAll('#opts button').forEach(b => b.querySelector('b').textContent = label(b.dataset.k, cfg[b.dataset.k])); sync(); }
document.querySelectorAll('#opts button').forEach(b => b.onclick = () => { const o = OPTS[b.dataset.k]; setCfg(b.dataset.k, o[(o.indexOf(cfg[b.dataset.k]) + 1) % o.length]); });

// --- fases ---
function show(p) { phase = p; document.body.dataset.phase = p; $('#pad').hidden = !(players.some(q => q.touch) && ['sala', 'cuenta', 'pelea'].includes(p)); sync(); }
function useSim(o) { const old = sim; sim = new Sim(o); view.setSim(sim, o.fighters.map(f => f.look)); old?.free(); sim.fighters.forEach(f => f.human = !f.cpu); tags(); acc = 0; cast(pack.scene(sim)); }
function lobbySim() { useSim({ map: 'lobby', fighters: players.map(p => ({ uid: p.uid, name: p.name, look: p.look })) }); }
function lobby() { players = players.filter(p => p.on); players.forEach(p => p.wins = 0); bots = []; round = 0; curse = pick = null; scale = 1; snd.setMood(0); lobbySim(); show('sala'); }
function go() { if (phase !== 'sala' && phase !== 'final') return; if (phase === 'final') return lobby(); players.forEach(p => p.wins = 0); round = 0; curse = null; bag = []; bots = BOTS.map(name => ({ uid: 'bot-' + name, name, look: randomLook(), wins: 0, bot: true })); newRound(); }
function newRound() {
  round++; const n = Math.max(cfg.total, players.length, 2); roster = [...players, ...bots.slice(0, n - players.length)];
  let map = cfg.map; if (map === 'azar') { if (!bag.length) { bag = [...ARENAS].sort(() => Math.random() - .5); if (bag.at(-1) === lastMap) bag.reverse(); } map = bag.pop(); } lastMap = map; const ms = Object.keys(MODES), mode = cfg.mode === 'mix' ? ms[(round - 1) % ms.length] : cfg.mode;
  useSim({ map, mode, curse, fighters: roster.map(p => ({ uid: p.uid, name: p.name, look: p.look, cpu: p.bot || !p.on ? cfg.level : null })) });
  $('#mapname').textContent = MODES[mode].name + ' en ' + MAPS[map].name.replace(/^El /, 'el ').replace(/^La/, 'la'); $('#maptip').textContent = MODES[mode].tip + ' ' + MAPS[map].tip; $('#cursed').textContent = curse ? 'Castigo: ' + CURSES[curse].name : ''; pick = null; timer = 3.6; count = 4; scale = 1; snd.setMood(1); show('cuenta');
}
function endRound() {
  const w = roster[sim.winner.i]; w.wins++; scale = .3; timer = 2.4; say(`¡Gana ${w.name}!`, uiColor(w.look.c1)); cast({ t: 'son', k: 'win' }); snd.sfx('win'); view.burst({ ...sim.pos(sim.winner), y: 2 }, 120, 6); tell(w, { t: 'fx', k: 'win' }); show('fin');
}
function afterRound() {
  scale = 1; const champ = roster.find(p => p.wins >= cfg.goal); if (champ) return final(champ);
  const first = sim.fallen[0] ? roster[sim.fallen[0].i] : roster[0], keys = Object.keys(CURSES).filter(k => k !== curse).sort(() => Math.random() - .5).slice(0, 3); pick = { p: first, opts: keys }; timer = first.on && !first.bot ? 12 : 3;
  $('#who').textContent = `${first.name} cayó primero y escoge el castigo`; $('#cards').replaceChildren(...keys.map(k => { const b = mk('button'); b.dataset.k = k; b.append(mk('b', '', CURSES[k].name), mk('span', '', CURSES[k].desc)); b.onclick = () => { if (first.local || first.bot) choose(k); }; return b; })); board($('#score')); show('castigo');
}
function choose(k) { if (!pick || pick.done) return; k ||= pick.opts[Math.floor(Math.random() * 3)]; pick.done = true; curse = k; document.querySelectorAll('#cards button').forEach(b => b.classList.toggle('sel', b.dataset.k === k)); snd.sfx('go'); timer = 1.5; cast({ t: 'son', k: 'go' }); cast(uiState()); }
function board(el) { el.replaceChildren(...[...roster].sort((a, b) => b.wins - a.wins).map(p => { const r = mk('li'), d = mk('span', 'pts'); r.style.setProperty('--c', uiColor(p.look.c1)); for (let i = 0; i < cfg.goal; i++) d.append(mk('i', i < p.wins ? 'si' : '')); r.append(mk('b', '', p.name), d); return r; })); }
function final(w) { $('#champ').textContent = w.name; board($('#podium')); useSim({ map: 'lobby', fighters: [w, ...roster.filter(p => p !== w).sort((a, b) => b.wins - a.wins)].map(p => ({ uid: p.uid, name: p.name, look: p.look })) }); snd.setMood(0); snd.sfx('win'); cast({ t: 'son', k: 'win' }); timer = 0; show('final'); }

// --- letreros ---
let tagEls = [];
function tags() { $('#tags').replaceChildren(...sim.fighters.map((f, i) => { const e = mk('div', 'tag'); const p = roster.find(q => q.uid === f.cfg.uid) || f.cfg; e.style.setProperty('--c', uiColor(p.look.c1)); e.append(mk('b', '', f.name), mk('i')); return e; })); tagEls = [...$('#tags').children]; }
function drawTags() { sim.fighters.forEach((f, i) => { const e = tagEls[i], c = f.pose.head.c; if (!f.alive || !c) { e.style.opacity = 0; return; } const s = view.project({ x: c[0], y: c[1] + .62 + f.bump * .45, z: c[2] }); e.style.opacity = s.on ? 1 : 0; e.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,-100%)`; const nm = f.name + (sim.mode === 'rey' ? ' ' + Math.floor(f.pts) : ''); if (e.firstChild.textContent !== nm) e.firstChild.textContent = nm; e.lastChild.style.setProperty('--v', f.ko ? 1 : f.dmg / 100); e.classList.toggle('ko', f.ko > 0); }); }
let sayT = 0; function say(t, c = '#fff') { cast({ t: 'di', x: t, c }); const e = $('#say'); e.textContent = t; e.style.setProperty('--c', c); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); sayT = 2; }
function events() {
  if (sim.events.length) cast({ t: 'ev', at: performance.now(), l: sim.events.filter(e => e.t !== 'end').map(e => ({ t: e.t, pos: e.pos, power: e.power, kind: e.kind, soft: e.soft })) });
  for (const e of sim.events) {
    if (!document.hidden) view.event(e); const P = i => roster[i] ? players.find(p => p.uid === roster[i].uid) : null, fight = phase === 'pelea';
    if (e.t === 'hit') { snd.sfx(snd.hitKind(e.kind), e.power); stop = Math.max(stop, e.kind === 'heavy' || e.kind === 'butt' ? .075 : .022); const who = e.by >= 0 && players.find(p => p.uid === sim.fighters[e.by]?.cfg.uid); if (who) tell(who, { t: 'fx', k: 'di', p: Math.round(e.power), h: snd.hitKind(e.kind) }); const q = players.find(p => p.uid === sim.fighters[e.f]?.cfg.uid); tell(q, { t: 'fx', k: 'hit', p: Math.round(e.power), h: snd.hitKind(e.kind) }); } else if (e.t !== 'sizzle') snd.sfx(e.t === 'sudden' ? 'warn' : e.t);
    if (fight && e.t === 'out') { const by = e.by >= 0 ? roster[e.by].name : null; say(by ? `${by} tiró a ${roster[e.f].name}` : `${roster[e.f].name} se cayó solo`, uiColor(roster[e.f].look.c1)); tell(P(e.f), { t: 'fx', k: 'out' }); }
    if (e.t === 'papa' && fight) { say(`¡La trae ${sim.fighters[e.f].name}!`, '#ff8a3d'); tell(P(e.f), { t: 'fx', k: 'papa' }); } if (e.t === 'zona' && fight) say('¡Se movió el cerro!', '#ffe14d'); if (e.t === 'grab' || e.t === 'throw') tell(P(e.f), { t: 'fx', k: e.t }); if (e.t === 'warn') say(e.text, '#ffc02e'); if (e.t === 'sudden') say('¡Muerte súbita!', '#ff5d5d'); if (e.t === 'quake' && !e.soft) say('¡Está temblando!', '#ffc02e');
  } sim.events.length = 0;
}

// --- controles en la misma pantalla: teclado, táctil y mandos ---
const keys = {}, KEY = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', KeyJ: 1, KeyK: 2, KeyL: 4, Space: 4 };
let kb = null; const loadLook = () => { try { return JSON.parse(localStorage.getItem('chipote-look')) || randomLook(); } catch { return randomLook(); } };
$('#here').onclick = () => { const touch = matchMedia('(pointer:coarse)').matches; let name = 'Tú'; try { name = localStorage.getItem('chipote-name') || name; } catch { /* sin nombre guardado */ } kb = addPlayer('local', name, loadLook(), { local: true, touch }); if (!kb) return; $('#here').hidden = true; $('#keys').hidden = touch; if (touch) { const pad = new Pad($('#pad'), s => feed(kb, s.x, s.z, s.b, s.n)); $('#pad').hidden = false; } $('#here').blur(); dressPanel($('#yo'), kb, l => look(kb, l), n => { kb.name = cleanName(n); const f = sim.fighters.find(f => f.cfg.uid === 'local'); if (f) f.name = f.cfg.name = kb.name; sync(); }); };
$('#far').onclick = () => { $('#invita').hidden = !$('#invita').hidden; if (!$('#invita').hidden) navigator.clipboard?.writeText(window.__online || '').then(() => $('#copiado').textContent = 'Liga copiada. Mándasela a tu amigo:', () => $('#copiado').textContent = 'Mándale esta liga a tu amigo:'); };
const kfeed = () => { if (kb && !kb.touch) kb.in = { x: (keys.r ? 1 : 0) - (keys.l ? 1 : 0), z: (keys.d ? 1 : 0) - (keys.u ? 1 : 0), b: (keys[1] || 0) | (keys[2] || 0) | (keys[4] || 0) }; };
addEventListener('keydown', e => { snd.wake(); const k = KEY[e.code]; if (!k || !kb || kb.touch || e.target.closest?.('input')) return; if (e.target.closest?.('button')) e.target.blur(); e.preventDefault(); if (!keys[k] && +k) kb.latch |= +k; keys[k] = typeof k === 'number' ? k : 1; kfeed(); });
addEventListener('keyup', e => { const k = KEY[e.code]; if (k) { keys[k] = 0; kfeed(); } }); addEventListener('pointerdown', () => snd.wake()); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; kfeed(); });
function gamepads() { let l = []; try { l = navigator.getGamepads?.() || []; } catch { return; } for (const g of l) { if (!g) continue; const b = i => g.buttons[i]?.pressed, bits = (b(2) || b(5) || b(1) ? 1 : 0) | (b(6) || b(7) || b(3) ? 2 : 0) | (b(0) ? 4 : 0), uid = 'gp' + g.index; let p = players.find(q => q.uid === uid); if (!p?.on) { if (!bits) continue; p = addPlayer(uid, 'Mando ' + (g.index + 1), randomLook(), { local: true, gp: true }); if (!p) continue; } const d = v => Math.abs(v) < .18 ? 0 : v; p.in = { x: d(g.axes[0] || 0), z: d(g.axes[1] || 0), b: bits }; } }
$('#go').onclick = go; $('#again').onclick = lobby; $('#full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {}); $('#mute').onclick = e => { snd.wake(); e.target.textContent = snd.toggle() ? 'Sonido: sí' : 'Sonido: no'; }; $('#quit').onclick = lobby;

// --- ciclo principal ---
let last = 0, acc = 0, stop = 0;
function frame(now) { requestAnimationFrame(frame); tick(now, true); }
// si tapas o minimizas la ventana, un reloj aparte mantiene viva la pelea para los demás
try { new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)'], { type: 'text/javascript' }))).onmessage = () => { if (document.hidden && view) tick(performance.now(), false); }; } catch { /* solo se pierde el modo oculto */ }
let sent = 0; function broadcast(now) { if (!screens.size || now - sent < 30) return; sent = now; const d = pack.snap(sim, now); for (const s of screens.values()) { const ch = s.snap?.dataChannel; if (s.snap?.open && ch && ch.bufferedAmount < 12000) s.snap.send(d); } }
function tick(now, draw) {
  const real = Math.min((now - last) / 1000 || 0, .1); last = now; gamepads();
  if (timer > 0 && (timer -= real) <= 0) { if (phase === 'fin') afterRound(); else if (phase === 'castigo') { if (pick.done) newRound(); else choose(null); } }
  if (phase === 'cuenta') { const c = Math.ceil(timer - .6); if (c !== count && c >= 0) { count = c; if (c > 0) { say(String(c)); snd.sfx('tick'); cast({ t: 'son', k: 'tick' }); } else { say('¡Rómpanse!', '#ffc02e'); snd.sfx('go'); cast({ t: 'son', k: 'go' }); show('pelea'); timer = 0; } } }
  if (phase === 'castigo') $('#clock').style.setProperty('--v', pick?.done ? 0 : timer / 12);
  broadcast(now); if ((stop -= real) > 0) { if (draw) view.render(0, 1); return; } acc += real * scale; let n = 0;
  while (acc >= DT && n++ < 4) {
    acc -= DT; for (const f of sim.fighters) { const p = players.find(q => q.uid === f.cfg.uid); if (!p || f.cpu) continue; const b = p.in.b | p.latch; p.latch = 0; f.input = { x: p.in.x, z: p.in.z, punch: !!(b & 1), grab: !!(b & 2), jump: !!(b & 4) }; }
    sim.step(phase !== 'cuenta'); events(); if (sim.over && phase === 'pelea') { endRound(); break; }
  }
  if (n >= 4) acc = 0; if (!draw) return; view.render(real * scale, Math.min(acc / DT, 1)); view.adapt(real * 1000); drawTags(); if (sayT > 0 && (sayT -= real) <= 0) $('#say').classList.remove('pop');
}
(async () => { const w = console.warn; console.warn = () => {}; try { await R.init(); } finally { console.warn = w; } view = new View($('#c')); lobby(); setCfg('map', 'azar'); document.body.classList.add('listo'); navigator.wakeLock?.request('screen').catch(() => {}); requestAnimationFrame(frame); window.__chipote = { get sim() { return sim; }, get phase() { return phase; }, get players() { return players; }, get roster() { return roster; }, view, cfg, setCfg, go, choose }; })().catch(e => { $('#load').textContent = 'No se pudo iniciar: ' + e.message + '. Prueba con otro navegador.'; });
