import { useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import './app.css';
import { unlockAudio } from './audio.ts';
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
  const inMatch = !!room && room.phase !== 'lobby', land = inMatch || calib;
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
      {!room ? <Home /> : inMatch ? <Match room={room} onSettings={() => setSheet(true)} /> : calib ? <Calibrate onDone={() => setCalib(false)} /> : <Lobby room={room} onCalibrate={() => setCalib(true)} />}
      {!land && <div className="corner"><IconBtn icon={Icon.gear} label="Ajustes" onClick={() => setSheet(true)} /></div>}
      {sheet && <SettingsSheet onClose={() => setSheet(false)} onRecalibrate={room && !inMatch ? () => { setSheet(false); setCalib(true); } : undefined} />}
      {net.notice && <div className="toast" role="status">{net.notice}</div>}
      {!net.online && <div className="offline" role="status">Sin conexión. Reintentando…</div>}
    </div>
  );
}
for (const e of ['pointerdown', 'touchend'] as const) window.addEventListener(e, unlockAudio, { passive: true });
document.addEventListener('gesturestart', (e) => e.preventDefault());
createRoot(document.getElementById('root')!).render(<App />);
