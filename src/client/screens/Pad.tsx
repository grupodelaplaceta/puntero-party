import { useEffect, useRef, useState } from 'react';
import { buzz, sfx } from '../audio.ts';
import { Face } from '../Face.tsx';
import { gyro, type GyroError } from '../gyro.ts';
import { socket } from '../net.ts';
import { PAD } from '../role.ts';
import { goFullscreen, keepAwake } from '../stage.ts';
import { Btn } from '../ui.tsx';
import { SensorHelp } from './SensorHelp.tsx';
import { SettingsSheet } from './SettingsSheet.tsx';

interface PadUi { bg: string; b: Record<string, { t: string; bg: string; fg: string; c: number; n: number }> }
const PLACE: Record<string, string> = { r1: 'big r1', l1: 'small l1', l2: 'small l2' };

/** El móvil como mando puro: la imagen está en el ordenador. */
export function Pad() {
  const [who, setWho] = useState<{ name: string; color: string; look: number } | null>(null), [fail, setFail] = useState(''), [err, setErr] = useState<GyroError | null>(null);
  const [step, setStep] = useState<'permiso' | 'postura' | 'mando'>('permiso'), [pad, setPad] = useState<PadUi>({ bg: '#1b2fe0', b: {} }), [sheet, setSheet] = useState(false), [online, setOnline] = useState(false), end = useRef(false);
  useEffect(() => {
    const pair = () => { if (end.current) return; socket.timeout(7000).emit('pair', PAD, (e: unknown, r: any) => { if (e) return setTimeout(pair, 1500); if (r.error) return setFail(r.error); setFail(''); setWho(r); setOnline(true); if (gyro.calibrated) socket.emit('sensor', gyro.state); }); };
    if (socket.connected) pair();
    socket.on('connect', pair); socket.on('disconnect', () => setOnline(false)); socket.on('padui', setPad); socket.on('buzz', buzz); socket.on('center', () => gyro.calibrate());
    socket.on('unpaired', () => { end.current = true; setFail('Este móvil ya no es el mando: se ha enlazado otro o se ha cerrado la sala.'); });
    const off = gyro.onShake(() => socket.emit('press', ['shake', 1]));
    let raf = 0, t0 = 0; const f = (t: number) => { raf = requestAnimationFrame(f); if (t - t0 < 15 || !gyro.calibrated) return; t0 = t; const o = gyro.out, q = (v: number) => Math.round(v * 1000) / 1000; socket.volatile.emit('in', [q(o.x), q(o.y), q(o.roll)]); }; raf = requestAnimationFrame(f);
    return () => { off(); cancelAnimationFrame(raf); };
  }, []);
  const allow = async () => { const e = await gyro.enable(); keepAwake(true); setErr(e); if (!e) setStep('postura'); };
  const centre = () => { gyro.calibrate(); sfx('lock'); buzz(30); };

  if (fail) return <div className="calib"><div className="calib-card"><i className="ros" style={{ fontSize: 110 }} /><div><h2>Mando sin enlazar</h2><p>{fail}</p></div></div></div>;
  if (step !== 'mando') return (
    <div className="calib"><div className="calib-card"><div className="phone" aria-hidden />{err ? <SensorHelp err={err} onRetry={allow} /> : step === 'permiso'
      ? <div><h2>{who ? `${who.name}, este es tu mando` : 'Enlazando…'}</h2><p>El juego se ve en el ordenador. Aquí solo tendrás los botones.</p><div className="row"><Btn cls="hot" disabled={!who} onClick={allow}>Activar giroscopio</Btn></div></div>
      : <div><h2>Apunta al ordenador</h2><p>Sujeta el móvil en vertical, apuntando al centro de la pantalla del ordenador, y pulsa. En iPhone, activa antes el bloqueo de giro.</p><div className="row"><Btn cls="hot" onClick={() => { goFullscreen(); centre(); socket.emit('sensor', gyro.state); setStep('mando'); }}>Este es mi centro</Btn></div></div>}
    </div></div>);
  return (
    <div className="remote" style={{ background: pad.bg }}>
      <div className="remote-top">{who && <Face look={who.look} color={who.color} size={104} mood="feliz" />}<strong>{who?.name}</strong><small>{online ? 'Mira el ordenador' : 'Reconectando…'}</small></div>
      <div className="deck">{Object.entries(pad.b).map(([k, b]) => (
        <button type="button" key={k} className={`pad ${PLACE[k]} ${b.n ? 'now' : ''}`} style={{ ['--pad' as string]: b.bg, ['--pad-ink' as string]: b.fg }} onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.classList.add('on'); socket.emit('press', [k, 1]); buzz(14); }}
          onPointerUp={(e) => { e.currentTarget.classList.remove('on'); socket.emit('press', [k, 0]); }} onPointerCancel={(e) => { e.currentTarget.classList.remove('on'); socket.emit('press', [k, 0]); }}>
          <span className="pad-label">{b.t}</span><i className="pad-ring" style={{ ['--c' as string]: b.c }} /></button>))}</div>
      <div className="recenter"><button type="button" onPointerDown={centre}>Centrar</button><button type="button" onClick={() => setSheet(true)}>Ajustes</button><button type="button" onClick={() => socket.emit('press', ['menu', 1])}>Menú</button></div>
      {sheet && <SettingsSheet onClose={() => setSheet(false)} />}
    </div>);
}
