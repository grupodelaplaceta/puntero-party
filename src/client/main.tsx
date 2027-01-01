import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import './app.css';
import { Bloom, useBloom } from './Bloom.tsx';
import { MENU, playMusic, unlockAudio } from './audio.ts';
import { gyro } from './gyro.ts';
import { getVersion, net, socket, subscribe } from './net.ts';
import './stage.ts';
import { Icon, IconBtn } from './ui.tsx';
import { Calibrate } from './screens/Calibrate.tsx';
import { Home } from './screens/Home.tsx';
import { Lobby } from './screens/Lobby.tsx';
import { Match } from './screens/Match.tsx';
import { SettingsSheet } from './screens/SettingsSheet.tsx';

function App() {
  useSyncExternalStore(subscribe, getVersion);
  const room = net.room, [calib, setCalib] = useState(false), [sheet, setSheet] = useState(false);
  const inMatch = !!room && room.phase !== 'lobby';
  const now = !room ? 'inicio' : !inMatch ? (calib ? 'calibrar' : 'sala') : room.phase === 'results' ? `resultado${room.round?.index}` : room.phase === 'final' ? 'podio' : `juego${room.round?.index}`;
  const { scene, data, cover } = useBloom(now, room), game = scene.startsWith('juego'), bare = game || scene === 'calibrar' || scene.startsWith('res') || scene === 'podio';
  // Una sola canción de menú, sin cortes entre pantallas; cada juego trae la suya.
  const menu = useRef(false);
  useEffect(() => { if (game) menu.current = false; else if (!menu.current) { menu.current = true; playMusic(MENU); } }, [game]);
  useEffect(() => { if (inMatch || !room) setCalib(false); setSheet(false); }, [inMatch, !room]);
  // El mando sigue activo tras una reconexión: avisar al servidor.
  const mine = room?.players.find((p) => p.id === net.me);
  useEffect(() => { if (mine && mine.sensor === 'none' && gyro.calibrated && gyro.state !== 'none') socket.emit('sensor', gyro.state); }, [mine?.sensor, net.online]);
  // En la sala también se envía el puntero, para que los demás lo vean.
  useEffect(() => {
    if (!room || inMatch) return;
    const i = setInterval(() => { if (gyro.calibrated) { const o = gyro.out; socket.volatile.emit('in', [+o.x.toFixed(3), +o.y.toFixed(3), +o.roll.toFixed(3)]); } }, 60);
    return () => clearInterval(i);
  }, [!room, inMatch]);

  return (
    <div className="stage">
      <div className="sky" />
      {!data ? <Home /> : scene === 'sala' ? <Lobby room={data} onCalibrate={() => setCalib(true)} /> : scene === 'calibrar' ? <Calibrate onDone={() => setCalib(false)} /> : <Match room={data} onSettings={() => setSheet(true)} />}
      {!bare && <div className="corner"><IconBtn icon={Icon.gear} label="Ajustes" onClick={() => setSheet(true)} /></div>}
      {sheet && <SettingsSheet onClose={() => setSheet(false)} onRecalibrate={room && !inMatch ? () => { setSheet(false); setCalib(true); } : undefined} />}
      <Bloom cover={cover} />
      {net.notice && <div className="toast" role="status">{net.notice}</div>}
      {!net.online && <div className="offline" role="status">Sin conexión. Reintentando…</div>}
    </div>
  );
}
for (const e of ['pointerdown', 'touchend'] as const) window.addEventListener(e, unlockAudio, { passive: true });
document.addEventListener('gesturestart', (e) => e.preventDefault());
createRoot(document.getElementById('root')!).render(<App />);
