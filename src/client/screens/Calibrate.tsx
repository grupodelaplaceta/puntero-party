import { useEffect, useRef, useState } from 'react';
import { buzz, sfx } from '../audio.ts';
import { gyro, type GyroError } from '../gyro.ts';
import { net, socket } from '../net.ts';
import { goFullscreen, scale, viewSize } from '../stage.ts';
import { SCREEN } from '../role.ts';
import { Btn } from '../ui.tsx';

export const WHY: Record<GyroError, [string, string]> = {
  inseguro: ['Falta una conexión segura', 'El navegador solo da acceso al giroscopio en páginas HTTPS. Abre la dirección que empieza por https://.'],
  denegado: ['Permiso denegado', 'Sin movimiento no hay puntero. En iPhone: cierra esta pestaña, vuelve a abrirla y pulsa Permitir. En Android: candado de la barra de direcciones, Permisos, Sensores de movimiento.'],
  'sin-sensor': ['No llega señal del giroscopio', 'Este dispositivo no tiene giroscopio o el navegador lo bloquea. Prueba con Chrome o Safari, fuera del modo ahorro.'],
};
const GOALS = 6;

/** Permiso → postura → calentamiento con los punteros de toda la sala. */
export function Calibrate({ onDone }: { onDone(): void }) {
  const [step, setStep] = useState<'permiso' | 'postura' | 'dianas'>(gyro.state === 'none' ? 'permiso' : SCREEN ? 'dianas' : 'postura');
  const [err, setErr] = useState<GyroError | null>(null), [hits, setHits] = useState(0), cv = useRef<HTMLCanvasElement>(null);

  const allow = async () => { goFullscreen(); const e = await gyro.enable(); setErr(e); if (!e) setStep('postura'); };
  const centre = () => { gyro.calibrate(); sfx('lock'); buzz(30); socket.emit('sensor', gyro.state); setStep('dianas'); };

  useEffect(() => {
    if (step !== 'dianas') return;
    const el = cv.current!, g = el.getContext('2d')!, others = new Map<string, { x: number; y: number; tx: number; ty: number }>();
    let raf = 0, last = performance.now(), n = 0, hold = 0, goal = { x: 0.62, y: 0.35 }, rings: { x: number; y: number; t: number; c: string }[] = [];
    const onPtr = (l: [string, number, number][]) => { for (const [id, x, y] of l) if (id !== net.me) { const o = others.get(id); if (o) { o.tx = x; o.ty = y; } else others.set(id, { x, y, tx: x, ty: y }); } };
    socket.on('ptr', onPtr);
    const spots = [[0.62, 0.35], [-0.7, 0.1], [0.1, -0.55], [-0.45, 0.6], [0.78, -0.3], [0, 0.05]];
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (t - last) / 1000); last = t;
      const { w, h } = viewSize(), d = Math.min(2, devicePixelRatio * scale()); if (el.width !== Math.round(w * d)) { el.width = Math.round(w * d); el.height = Math.round(h * d); }
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
      const px = (x: number, y: number): [number, number] => [w / 2 + x * w * 0.47, h / 2 - y * h * 0.44], o = gyro.out, [x, y] = px(o.x, o.y), [gx, gy] = px(goal.x, goal.y);
      const on = Math.hypot(x - gx, y - gy) < 44; hold = on ? hold + dt : Math.max(0, hold - dt * 2);
      if (n < GOALS) { const s = 1 + Math.sin(t / 220) * 0.05; circle(gx, gy, 42 * s, '#ffffff'); circle(gx, gy, 29 * s, '#ff4b3e'); circle(gx, gy, 15 * s, '#ffffff'); if (hold > 0) { g.strokeStyle = '#e6ff3a'; g.lineWidth = 9; g.beginPath(); g.arc(gx, gy, 52, -1.57, -1.57 + Math.min(1, hold / 0.35) * 6.28); g.stroke(); } }
      if (hold > 0.35 && n < GOALS) { n++; hold = 0; rings.push({ x: gx, y: gy, t: 0, c: '#e6ff3a' }); sfx('target', { pan: goal.x, rate: 1 + n * 0.06 }); buzz(25); setHits(n); const q = spots[n % spots.length]; goal = { x: q[0], y: q[1] }; }
      rings = rings.filter((r) => (r.t += dt) < 0.6); for (const r of rings) { g.strokeStyle = r.c; g.lineWidth = 14 * (1 - r.t / 0.6); g.beginPath(); g.arc(r.x, r.y, 40 + r.t * 190, 0, 7); g.stroke(); }
      for (const [id, p] of others) { const q = net.room?.players.find((z) => z.id === id); if (!q) continue; p.x += (p.tx - p.x) * 0.35; p.y += (p.ty - p.y) * 0.35; const [a, b] = px(p.x, p.y); pointer(a, b, q.color, 0.75, 0, w, h); g.fillStyle = '#fff'; g.font = '650 13px "Bricolage Grotesque Variable"'; g.textAlign = 'center'; g.fillText(q.name, a, b + 32); }
      pointer(x, y, net.room?.players.find((z) => z.id === net.me)?.color ?? '#fff', 1, o.roll, w, h);
    };
    const circle = (x: number, y: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    const pointer = (x: number, y: number, c: string, s: number, roll: number, w: number, h: number) => {
      const a = Math.atan2(h * 1.15 - y, w / 2 - x); g.globalAlpha = 0.22 * s; g.fillStyle = c; g.beginPath(); g.moveTo(w / 2, h * 1.15); g.lineTo(x + Math.sin(a) * 18 * s, y - Math.cos(a) * 18 * s); g.lineTo(x - Math.sin(a) * 18 * s, y + Math.cos(a) * 18 * s); g.fill(); g.globalAlpha = 1;
      circle(x, y, 20 * s, '#fff'); circle(x, y, 16 * s, c); circle(x, y, 6 * s, '#fff');
      if (s === 1) { g.save(); g.translate(x, y); g.rotate(roll); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-7, -25); g.lineTo(7, -25); g.lineTo(0, -35); g.fill(); g.restore(); }
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); socket.off('ptr', onPtr); };
  }, [step]);

  if (step === 'dianas') return (
    <div className="calib"><canvas ref={cv} /><div className="calib-side"><h2>{hits >= GOALS ? 'Mando a punto' : 'Lleva el puntero a la diana'}</h2><p>{hits >= GOALS ? 'Si alguna vez se descoloca, pulsa Centrar.' : `${hits} de ${GOALS}. Mueve el móvil entero, no el dedo.`}</p>
      <div className="calib-bar"><Btn cls="line" onClick={() => { gyro.calibrate(); sfx('lock'); }}>Centrar aquí</Btn><Btn cls={hits >= GOALS ? 'hot' : ''} onClick={onDone}>{hits >= GOALS ? 'Listo' : 'Saltar'}</Btn></div></div></div>);
  const e = err && WHY[err];
  return (
    <div className="calib"><div className="calib-card"><div className="phone" aria-hidden />
      {step === 'permiso'
        ? <div><h2>{e ? e[0] : 'Tu móvil es el mando'}</h2><p>{e ? e[1] : 'Lo que apuntas con el móvil es lo que señalas en el juego. Necesitamos permiso para leer su movimiento.'}</p><div className="row"><Btn cls="hot" onClick={allow}>{e ? 'Reintentar' : 'Activar giroscopio'}</Btn><Btn cls="line" onClick={onDone}>Volver</Btn></div></div>
        : <div><h2>Busca tu postura</h2><p>Sujeta el móvil en vertical, como un mando a distancia, apuntando hacia delante. Esa posición será el centro. En iPhone, activa el bloqueo de giro para que la pantalla no dé la vuelta.</p><div className="row"><Btn cls="hot" quiet onClick={centre}>Este es mi centro</Btn></div></div>}
    </div></div>);
}
