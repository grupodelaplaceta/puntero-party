import { useEffect, useState } from 'react';
import { gyro, isBrave, type GyroError } from '../gyro.ts';
import { net, socket } from '../net.ts';
import { prefs } from '../prefs.ts';
import { PAD } from '../role.ts';
import { Btn } from '../ui.tsx';

const UA = navigator.userAgent, ANDROID = /Android/.test(UA);
/** Navegadores dentro de otra aplicación (Instagram, WhatsApp, TikTok…). */
const INSIDE = /; wv\)|FBAN|FBAV|Instagram|Line\/|musical_ly|TikTok/i.test(UA);
const MAKE = isBrave() ? 'brave' : INSIDE ? 'app' : /SamsungBrowser/.test(UA) ? 'samsung' : /Firefox/.test(UA) ? 'firefox' : /EdgA/.test(UA) ? 'edge' : /OPR\//.test(UA) ? 'opera' : 'chrome';

/** Abre esta misma sala en Chrome. Deja libre la plaza de aquí para no salir dos veces. */
function toChrome() {
  const q = new URLSearchParams(); if (PAD) { q.set('sala', PAD.code); q.set('mando', PAD.key); } else { if (net.room) q.set('sala', net.room.code); if (prefs.name) q.set('nombre', prefs.name); }
  const go = `${location.host}/?${q}`; if (!PAD) socket.emit('leave');
  location.href = `intent://${go}#Intent;scheme=${location.protocol.slice(0, -1)};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(`${location.protocol}//${go}`)};end`;
}

export function SensorHelp({ err, onRetry, onBack }: { err: GyroError; onRetry(): void; onBack?: () => void }) {
  const [, tick] = useState(0);
  // Si la señal aparece mientras lees esto, se sigue solo.
  useEffect(() => { const i = setInterval(() => { if (gyro.alive) { clearInterval(i); onRetry(); } else tick((n) => n + 1); }, 700); return () => clearInterval(i); }, []);
  const off = err === 'bloqueado' || (err === 'sin-sensor' && ANDROID);
  const title = err === 'inseguro' ? 'Falta una conexión segura' : err === 'denegado' ? 'Permiso denegado' : MAKE === 'brave' ? 'Brave bloquea el movimiento' : INSIDE ? 'Ábrelo en tu navegador' : err === 'bloqueado' ? 'El navegador bloquea el movimiento' : 'No llega señal del giroscopio';
  const text = err === 'inseguro' ? 'El navegador solo da acceso al giroscopio en páginas HTTPS. Abre la dirección que empieza por https://.'
    : err === 'denegado' ? 'Cierra esta pestaña del todo, vuelve a abrir el juego y pulsa Permitir cuando salga el aviso.'
      : MAKE === 'brave' ? 'Lo hace con todas las webs y no pregunta, por eso no sale en el candado. Se activa en los ajustes de Brave:'
        : INSIDE ? 'Estás dentro de otra aplicación y no deja usar el giroscopio.'
          : MAKE === 'firefox' || MAKE === 'samsung' ? 'Prueba a abrir la misma sala en Chrome.' : off ? 'Comprueba que los sensores de movimiento estén permitidos:' : 'Este dispositivo no tiene giroscopio o el navegador no lo comparte.';
  const steps = !off || INSIDE || MAKE === 'firefox' || MAKE === 'samsung' ? null : ['Abre el menú ⋮ del navegador', 'Configuración', 'Configuración de sitios', 'Sensores de movimiento: actívalo', 'Vuelve aquí y pulsa «Ya está»'];
  return (<div><h2>{title}</h2><p>{text}</p>
    {steps && <ol className="steps">{steps.map((s) => <li key={s}>{s}</li>)}</ol>}
    <div className="row">
      {steps && <Btn cls="hot" onClick={() => location.reload()}>Ya está</Btn>}
      {ANDROID && MAKE !== 'chrome' && err !== 'inseguro' && <Btn cls={steps ? '' : 'hot'} onClick={toChrome}>Abrir en Chrome</Btn>}
      {(!steps || MAKE === 'chrome') && <Btn cls={steps || (ANDROID && MAKE !== 'chrome') ? 'line' : 'hot'} onClick={onRetry}>Reintentar</Btn>}
      {onBack && <Btn cls="line" onClick={onBack}>Volver</Btn>}
    </div></div>);
}
