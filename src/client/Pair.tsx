import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { sendBuzz, unlockAudio } from './audio.ts';
import { gyro } from './gyro.ts';
import { PADS } from './kit.ts';
import { net, socket } from './net.ts';
import { ui } from './PointerUI.tsx';
import { SCREEN } from './role.ts';
import { Btn } from './ui.tsx';

/** Lado ordenador: recibe puntero y botones del móvil, y le dice qué botones enseñar. */
export function startScreenLink() {
  if (!SCREEN) return;
  sendBuzz((p) => socket.emit('buzz', p)); gyro.askCentre = () => socket.emit('center');
  socket.on('pin', (d: number[]) => gyro.take(d));
  socket.on('press', ([slot, down]: [string, number]) => {
    unlockAudio();
    if (slot === 'menu') { window.dispatchEvent(new Event('menu')); return; }
    if (slot === 'shake') { if (!ui.on) gyro.shake(); return; }
    if (ui.on) { if (down && slot === 'r1') ui.press(); return; }
    const b = PADS.get(slot); if (b?.el.isConnected) b.press(!!down);
  });
  let last = '', at = 0;
  setInterval(() => {
    const live = [...PADS].filter(([, b]) => b.el.isConnected), menu = ui.on || !live.length, deck = live[0]?.[1].el.parentElement;
    const d = menu ? { bg: '#1b2fe0', b: { r1: { t: 'Pulsar', bg: '#e6ff3a', fg: '#0d1670', c: 0, n: 0 } } } : {
      bg: getComputedStyle(deck!).getPropertyValue('--deck') || '#10122e',
      b: Object.fromEntries(live.map(([k, { el, label, cool }]) => { const s = getComputedStyle(el); return [k, { t: label, bg: s.backgroundColor, fg: s.color, c: Math.round(cool * 10) / 10, n: el.classList.contains('now') ? 1 : 0 }]; })),
    };
    const j = JSON.stringify(d); if (j !== last || Date.now() - at > 2000) { last = j; at = Date.now(); socket.emit('padui', d); }
  }, 90);
}

/** Pantalla «enlaza tu móvil» del ordenador. */
export function Pair({ paired, onSkip }: { paired: boolean; onSkip?: () => void }) {
  const [qr, setQr] = useState(''), url = `${location.origin}/?sala=${net.room?.code}&mando=${net.padKey}`;
  useEffect(() => { QRCode.toString(url, { type: 'svg', margin: 0, color: { dark: '#250e62', light: '#ffffff' } }).then(setQr); }, [url]);
  return (
    <div className="pair"><div className="pair-in">
      <div className="pair-qr"><i className="ros" /><div dangerouslySetInnerHTML={{ __html: qr }} /></div>
      <div><h2>{paired ? 'Sigue en el móvil' : 'Tu móvil es el mando'}</h2>
        <p>{paired ? 'Activa el giroscopio y busca tu postura mirando a esta pantalla.' : 'Escanea este código con la cámara del móvil. Es solo para ti: a los demás los invitas después, desde la sala.'}</p>
        {onSkip && <Btn cls="line" onClick={onSkip}>Seguir con el ratón</Btn>}</div>
    </div></div>);
}
