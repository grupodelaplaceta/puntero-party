import { useEffect, useReducer, useState } from 'react';
import { leave, socket } from '../net.ts';
import { onPrefs, prefs, setPrefs } from '../prefs.ts';
import { SCREEN } from '../role.ts';
import { Btn, Stepper } from '../ui.tsx';

const YES: [boolean, string][] = [[false, 'No'], [true, 'Sí']], VOL: [number, string][] = [[0, 'Nada'], [0.25, 'Bajo'], [0.5, 'Medio'], [0.8, 'Alto'], [1, 'Tope']];
/** Acción que corta la partida: pide un segundo toque. */
function Sure({ text, again, onClick }: { text: string; again: string; onClick(): void }) {
  const [ask, setAsk] = useState(false);
  useEffect(() => { if (!ask) return; const t = setTimeout(() => setAsk(false), 4000); return () => clearTimeout(t); }, [ask]);
  return <Btn cls={ask ? 'danger' : 'line'} onClick={() => (ask ? onClick() : setAsk(true))}>{ask ? again : text}</Btn>;
}

export function SettingsSheet({ onClose, onRecalibrate, match }: { match?: { host: boolean }; onClose(): void; onRecalibrate?: () => void }) {
  const [, up] = useReducer((x: number) => x + 1, 0);
  useEffect(() => onPrefs(up), []);
  return (
    <div className="sheet" role="dialog" aria-label="Ajustes"><div>
      <div className="row between"><h2>{match ? 'Menú' : 'Ajustes'}</h2><Btn cls={match ? 'hot' : 'sm'} onClick={onClose}>{match ? 'Seguir' : 'Hecho'}</Btn></div>
      {match && <div className="quit">
        {match.host && <Sure text="Terminar para todos" again="Toca otra vez: todos a la sala" onClick={() => { socket.emit('lobby'); onClose(); }} />}
        <Sure text="Salir de la partida" again={match.host ? 'Toca otra vez: sales y manda otro' : 'Toca otra vez para salir'} onClick={() => { onClose(); leave(); }} />
        <p className="code-sub">La partida no se para mientras miras esto.</p></div>}
      <div className="opts" style={{ columnGap: 34 }}>
        {SCREEN ? <p className="code-sub">La sensibilidad, el suavizado y los ejes se ajustan en el móvil que usas de mando.</p> : <>
        <Stepper label="Sensibilidad" hint="Más alta: menos giro de muñeca" values={[0.6, 0.8, 1, 1.25, 1.5, 1.9].map((v) => [v, `${Math.round(v * 100)} %`])} value={prefs.sensitivity} onChange={(sensitivity) => setPrefs({ sensitivity })} />
        <Stepper label="Suavizado" hint="Más alto: menos temblor" values={[[0, 'Poco'], [1, 'Medio'], [2, 'Mucho']]} value={prefs.smooth} onChange={(smooth) => setPrefs({ smooth })} />
        <Stepper label="Invertir horizontal" values={YES} value={prefs.invertX} onChange={(invertX) => setPrefs({ invertX })} />
        <Stepper label="Invertir vertical" values={YES} value={prefs.invertY} onChange={(invertY) => setPrefs({ invertY })} />
        </>}
        <Stepper label="Efectos" values={VOL} value={prefs.sound} onChange={(sound) => setPrefs({ sound })} />
        <Stepper label="Música" values={VOL} value={prefs.music} onChange={(music) => setPrefs({ music })} />
        <Stepper label="Vibración" hint="Solo en Android" values={YES} value={prefs.buzz} onChange={(buzz) => setPrefs({ buzz })} />
        <Stepper<typeof prefs.quality> label="Gráficos" values={[['baja', 'Ligeros'], ['auto', 'Auto'], ['alta', 'Altos']]} value={prefs.quality} onChange={(quality) => setPrefs({ quality })} />
      </div>
      {onRecalibrate && !SCREEN && <div className="row"><Btn onClick={onRecalibrate}>Calibrar el mando</Btn></div>}
      <nav className="legal" aria-label="Textos legales"><a href="/legal/aviso.html" target="_blank" rel="noopener">Aviso legal</a><a href="/legal/privacidad.html" target="_blank" rel="noopener">Privacidad</a><a href="/legal/condiciones.html" target="_blank" rel="noopener">Condiciones</a></nav>
    </div></div>);
}
