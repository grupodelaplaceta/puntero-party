import { io } from 'socket.io-client';
import type { RoomState } from '../shared/types.ts';
import { prefs, setPrefs } from './prefs.ts';
import { wallet } from './puks.ts';
import { PAD, SCREEN } from './role.ts';

export const socket = io({ autoConnect: true, transports: ['websocket', 'polling'], reconnectionDelay: 400, reconnectionDelayMax: 2500 });

interface Net { online: boolean; room: RoomState | null; me: string; notice: string; phaseEndsAt: number; padKey: string }
export const net: Net = { online: false, room: null, me: '', notice: '', phaseEndsAt: 0, padKey: '' };
const subs = new Set<() => void>();
let version = 0;
export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const getVersion = () => version;
const ping = () => { version++; subs.forEach((f) => f()); };

let toastT = 0;
export function toast(m: string) { net.notice = m; ping(); clearTimeout(toastT); toastT = window.setTimeout(() => { net.notice = ''; ping(); }, 3800); }

function take(s: RoomState) { net.room = s; net.phaseEndsAt = s.phaseLeft ? performance.now() + s.phaseLeft : 0; ping(); }

export function enter(d: { create?: boolean; code?: string; resume?: boolean }): Promise<string | null> {
  return new Promise((ok) => {
    socket.timeout(7000).emit('enter', { ...d, token: prefs.token, name: prefs.name, color: prefs.color, look: prefs.look, screen: SCREEN, owned: wallet.owned }, (err: unknown, r: any) => {
      if (err) return ok('El servidor no responde. Revisa la conexión.');
      if (r.error) { if (r.gone) setPrefs({ room: '' }); return ok(r.error); }
      net.me = r.id; net.padKey = r.padKey; take(r.state);
      setPrefs({ room: r.state.code });
      ok(null);
    });
  });
}
function reset() { net.room = null; net.me = ''; setPrefs({ room: '' }); ping(); }
export function leave() { socket.emit('leave'); reset(); socket.disconnect(); socket.connect(); }

socket.on('connect', async () => {
  net.online = true; ping();
  // Corte de red o recarga: volver a la misma plaza.
  if (prefs.room && !PAD) { const e = await enter({ code: prefs.room, resume: true }); if (e && net.room) { reset(); toast(e); } }
});
socket.on('disconnect', () => { net.online = false; ping(); });
// El primer estado puede llegar antes de saber quién soy: se ignora.
socket.on('room', (s: RoomState) => { if (s.players.some((p) => p.id === net.me)) take(s); });
socket.on('toast', toast);
let had = wallet.owned.length;
wallet.subscribe(() => { if (wallet.owned.length !== had) { had = wallet.owned.length; if (net.room) socket.emit('owned', wallet.owned); } });
socket.on('kicked', (why: string) => { reset(); toast(why === 'anfitrion' ? 'El anfitrión te ha sacado de la sala' : 'Has abierto la sala en otra pestaña'); setTimeout(() => socket.connect(), 300); });
