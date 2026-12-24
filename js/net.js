// Conexión directa entre celular y tele (WebRTC). El servidor de PeerJS solo los presenta.
const PREFIX = 'chipote-juego-', { Peer } = window;
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), n => ABC[n % ABC.length]).join('');
export function hostRoom({ onReady, onOpen, onData, onClose, onError }) {
  let code, peer, tries = 0, dead = false; try { code = sessionStorage.getItem('chipote-sala'); } catch { /* sin almacenamiento */ } code ||= newCode();
  const start = () => {
    peer = new Peer(PREFIX + code, { debug: 0 });
    peer.on('open', () => { tries = 0; try { sessionStorage.setItem('chipote-sala', code); } catch { /* igual funciona */ } onReady(code); });
    peer.on('connection', c => { c.on('open', () => onOpen(c)); c.on('data', d => onData(c, d)); c.on('close', () => onClose(c)); c.on('error', () => onClose(c)); });
    peer.on('disconnected', () => { if (!dead) setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 1500); });
    peer.on('error', e => { if (e.type === 'unavailable-id') { peer.destroy(); code = newCode(); start(); } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) { onError(e.type); if (peer.destroyed) setTimeout(start, Math.min(8000, 1000 * 2 ** tries++)); } });
  };
  start(); addEventListener('pagehide', () => { dead = true; peer.destroy(); });
}
export function joinRoom(code, uid, { onOpen, onData, onDown, onSnap }) {
  let peer, ctl, pad, snap, timer, stopped = false, up = false;
  const down = why => { if (stopped) return; up = false; onDown(why); clearTimeout(timer); timer = setTimeout(connect, 1500); };
  function connect() {
    clearTimeout(timer); const old = peer; peer = null; old?.destroy(); const me = peer = new Peer({ debug: 0 }), mine = f => (...a) => { if (peer === me && !stopped) f(...a); };
    timer = setTimeout(mine(() => down('lento')), 14000);
    me.on('open', mine(() => {
      ctl = me.connect(PREFIX + code, { reliable: true, serialization: 'json', metadata: { uid, ch: onSnap ? 'ver' : 'ctl' } }); pad = me.connect(PREFIX + code, { reliable: false, serialization: 'json', metadata: { uid, ch: 'pad' } });
      if (onSnap) { snap = me.connect(PREFIX + code, { reliable: false, serialization: 'raw', metadata: { uid, ch: 'snap' } }); snap.on('data', mine(onSnap)); }
      ctl.on('open', mine(() => { clearTimeout(timer); up = true; onOpen(); })); ctl.on('data', mine(onData)); pad.on('data', mine(onData)); ctl.on('close', mine(() => down('cerrado')));
    }));
    me.on('error', mine(e => down(e.type)));
  }
  connect();
  return { stop: () => { stopped = true; clearTimeout(timer); peer?.destroy(); }, send: m => { if (ctl?.open) ctl.send(m); }, fast: m => { const c = pad?.open ? pad : ctl; if (c?.open && (c.dataChannel?.bufferedAmount || 0) < 4096) c.send(m); }, retry: () => { if (!up || !ctl?.open) connect(); } };
}
