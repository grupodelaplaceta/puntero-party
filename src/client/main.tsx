import { useLayoutEffect, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import './app.css';
import { Bloom, useBloom } from './Bloom.tsx';
import { buzz, MENU, playMusic, sfx, unlockAudio } from './audio.ts';
import { onUnlock, type Vecino } from './album.ts';
import { Face } from './Face.tsx';
import { setPrefs } from './prefs.ts';
import { PukPill, Shop } from './screens/Shop.tsx';
import { Album } from './screens/Album.tsx';
import { gyro } from './gyro.ts';
import { getVersion, net, socket, subscribe } from './net.ts';
import './stage.ts';
import { Icon, IconBtn } from './ui.tsx';
import { Pair, startScreenLink } from './Pair.tsx';
import { PointerUI } from './PointerUI.tsx';
import { menuScale } from './stage.ts';
import { PAD, SCREEN } from './role.ts';
import { Calibrate } from './screens/Calibrate.tsx';
import { Home } from './screens/Home.tsx';
import { Lobby } from './screens/Lobby.tsx';
import { Match } from './screens/Match.tsx';
import { Pad } from './screens/Pad.tsx';
import { SettingsSheet } from './screens/SettingsSheet.tsx';

function App() {
  useSyncExternalStore(subscribe, getVersion);
  const room = net.room, [calib, setCalib] = useState(false), [sheet, setSheet] = useState(false), [mouse, setMouse] = useState(false), [book, setBook] = useState(false), [shop, setShop] = useState(false), [fresh, setFresh] = useState<Vecino[]>([]);
  useEffect(() => onUnlock((v) => { setFresh((l) => [...l, v]); sfx('star'); buzz([30, 40, 60]); }), []);
  useEffect(() => { if (!fresh.length) return; const t = setTimeout(() => setFresh((l) => l.slice(1)), 3200); return () => clearTimeout(t); }, [fresh]);
  const inMatch = !!room && room.phase !== 'lobby';
  const now = !room ? 'inicio' : !inMatch ? (calib ? 'calibrar' : 'sala') : room.phase === 'results' ? `resultado${room.round?.index}` : room.phase === 'final' ? 'podio' : `juego${room.round?.index}`;
  const { scene, data, cover } = useBloom(now, room), game = scene.startsWith('juego');
  useLayoutEffect(() => menuScale(!data || scene === 'sala' || scene === 'inicio'), [scene, !data]);
  // Una sola canción de menú, sin cortes entre pantallas; cada juego trae la suya.
  const menu = useRef(false);
  useEffect(() => { if (game) menu.current = false; else if (!menu.current) { menu.current = true; playMusic(MENU); } }, [game]);
  useEffect(() => { if (inMatch || !room) setCalib(false); setSheet(false); }, [inMatch, !room]);
  // El mando sigue activo tras una reconexión: avisar al servidor.
  const mine = room?.players.find((p) => p.id === net.me);
  // Menú desde el mando del PC o con Esc.
  useEffect(() => { const open = () => setSheet((v) => !v), esc = (e: KeyboardEvent) => { if (e.key !== 'Escape') return; const d = [...document.querySelectorAll<HTMLElement>('.sheet[role=dialog], .trailer')].pop(), b = d?.querySelector<HTMLElement>('[aria-label=Cerrar], .btn.hot, .btn.line'); if (b) b.click(); else open(); }; window.addEventListener('menu', open); window.addEventListener('keydown', esc); return () => { window.removeEventListener('menu', open); window.removeEventListener('keydown', esc); }; }, []);
  const armed = !!mine && mine.sensor !== 'none';
  if (SCREEN && (gyro.state !== 'none') !== armed) gyro.remote(armed);
  useEffect(() => { if (armed) setMouse(false); }, [armed]);
  useEffect(() => { if (!SCREEN && mine && mine.sensor === 'none' && gyro.calibrated && gyro.state !== 'none') socket.emit('sensor', gyro.state); }, [mine?.sensor, net.online]);
  // En la sala también se envía el puntero, para que los demás lo vean.
  useEffect(() => {
    if (!room || inMatch) return;
    const i = setInterval(() => { if (gyro.calibrated && !SCREEN) { const o = gyro.out; socket.volatile.emit('in', [+o.x.toFixed(3), +o.y.toFixed(3), +o.roll.toFixed(3)]); } }, 60);
    return () => clearInterval(i);
  }, [!room, inMatch]);

  return (
    <div className="stage">
      <div className="sky" />
      {!data ? <Home /> : scene === 'sala' ? <Lobby room={data} onSettings={() => setSheet(true)} onAlbum={() => setBook(true)} onShop={() => setShop(true)} onCalibrate={() => (SCREEN && !armed ? setMouse(false) : setCalib(true))} /> : scene === 'calibrar' ? <Calibrate onDone={() => setCalib(false)} /> : <Match room={data} onSettings={() => setSheet(true)} />}
      {!data && <div className="corner"><PukPill onClick={() => setShop(true)} /><IconBtn icon={Icon.gear} label="Ajustes" onClick={() => setSheet(true)} /></div>}
      {sheet && <SettingsSheet match={inMatch ? { host: room!.hostId === net.me } : undefined} onClose={() => setSheet(false)} onRecalibrate={room && !inMatch ? () => { setSheet(false); setCalib(true); } : undefined} />}
      {SCREEN && data && !armed && !(mouse && scene === 'sala') && <Pair paired={!!mine?.pad} onSkip={scene === 'sala' ? () => setMouse(true) : undefined} />}
      {data && armed && gyro.calibrated && (!game || sheet) && scene !== 'calibrar' && <PointerUI color={mine.color} />}
      {shop && !inMatch && <Shop onClose={() => setShop(false)} />}
      {book && !inMatch && <Album onClose={() => setBook(false)} onUse={(look) => { setPrefs({ look }); socket.emit('profile', { look }); sfx('lock'); }} />}
      {fresh[0] && <div className="newvec" role="status" key={fresh[0].id}><i className="ros" /><Face look={fresh[0].look} color="#ffb800" size={54} mood="feliz" /><div><small>Nuevo vecino</small><strong>{fresh[0].name}</strong></div></div>}
      <Bloom cover={cover} />
      {net.notice && <div className="toast" role="status">{net.notice}</div>}
      {!net.online && <div className="offline" role="status">Sin conexión. Reintentando…</div>}
    </div>
  );
}
for (const e of ['pointerdown', 'touchend'] as const) window.addEventListener(e, unlockAudio, { passive: true });
document.addEventListener('gesturestart', (e) => e.preventDefault());
startScreenLink();
createRoot(document.getElementById('root')!).render(PAD ? <div className="stage"><div className="sky" /><Pad /></div> : <App />);
