import { clamp, lerp } from '../../shared/util.ts';
/** Las trayectorias son funciones del tiempo: servidor y móviles calculan lo mismo y solo viaja el nacimiento de cada robot. */
export const CLIP = 12, RELOAD = 1.05, CAM_Y = 3.1;
/** x a la derecha, y arriba, z = distancia por detrás del tren. */
export type V3 = [number, number, number];
export const K = { drone: 0, wheel: 1, keg: 2, gold: 3, boss: 4, crate: 5, mail: 6 } as const;
export const INFO = [
  { r: 1.15, hp: 1, pts: 10 }, { r: 1.5, hp: 3, pts: 25 }, { r: 1, hp: 1, pts: 15 }, { r: 0.95, hp: 1, pts: 50 }, { r: 3.3, hp: 40, pts: 4 }, { r: 1.3, hp: 1, pts: 5 }, { r: 1.35, hp: 1, pts: -20 },
];
const rnd = (s: number, i: number) => { const v = Math.sin(s * 91.7 + i * 47.3) * 43758.5453; return v - Math.floor(v); };
const ease = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** Segundos que tarda en llegar al tren (o irse). */
export const life = (k: number, s: number) => (k === K.drone ? 7 + rnd(s, 1) * 3 : k === K.wheel ? 10 : k === K.keg ? 3.4 : k === K.gold ? 3.6 : k === K.boss ? 999 : 8);
export const hurts = (k: number) => k === K.drone || k === K.wheel || k === K.keg;

export function pos(k: number, s: number, a: number): V3 {
  const sx = rnd(s, 2) < 0.5 ? -1 : 1, L = life(k, s);
  if (k === K.drone) {
    const hx = (rnd(s, 3) * 2 - 1) * 9, hy = 2.5 + rnd(s, 4) * 6, hz = 17 + rnd(s, 5) * 15, e = ease(a / 1.8), w = 0.9 + rnd(s, 6);
    const x = lerp(sx * 34, hx, e) + Math.sin(a * w + s) * 3 * e, y = lerp(hy + 7, hy, e) + Math.sin(a * 1.7 + s * 2) * 1.1, z = lerp(60, hz, e), d = ease((a - L + 1.5) / 1.5) ** 1.6;
    return [lerp(x, (rnd(s, 7) * 2 - 1) * 2.5, d), lerp(y, 2.6, d), lerp(z, 2, d)];
  }
  if (k === K.wheel) return [Math.sin(a * 1.1 + s) * 3.2, 1.35 + Math.abs(Math.sin(a * 5)) * 0.35, lerp(70, 3, (a / L) ** 1.25)];
  if (k === K.keg) { const u = a / L; return [lerp(sx * (5 + rnd(s, 3) * 8), (rnd(s, 7) * 2 - 1) * 2, u), 1 + u * 1.6 + 4 * u * (1 - u) * (5 + rnd(s, 4) * 4), lerp(48, 2, u)]; }
  if (k === K.gold) { const u = a / L; return [lerp(-sx * 24, sx * 24, u), 5 + Math.sin(a * 4 + s) * 2.4, 22 + rnd(s, 5) * 9]; }
  if (k === K.boss) { const e = ease(a / 4); return [Math.sin(a * 0.55) * 7 * e, lerp(22, 5.2, e) + Math.sin(a * 1.3) * 1.2, lerp(70, 25, e)]; }
  const u = a / L; return [lerp(sx * 15, sx * -6, u), 1.5 + u * 9 + Math.sin(a * 2 + s) * 0.5, 20 + rnd(s, 5) * 8];
}
/** El jefe solo sufre con la tapa abierta. */
export const bossOpen = (a: number) => a > 4 && a % 5 < 3.2;
/** Dirección de mira (tangentes desde la cámara) hacia un punto. */
export const dirTo = (p: V3): [number, number] => [p[0] / p[2], (p[1] - CAM_Y) / p[2]];
/** ¿Acierta? Con un poco de ayuda para blancos lejanos. */
export const hits = (dx: number, dy: number, p: V3, r: number) => { const [x, y] = dirTo(p), a = r / p[2] + 0.014; return (dx - x) ** 2 + (dy - y) ** 2 < a * a; };
/** Campo de visión de referencia: 16:9. */
export const TAN = Math.tan((50 * Math.PI) / 360);
export interface Snap {
  t: number; hp: number; g: [number, number, number];
  e: [number, number, number, number, number][]; // id, tipo, semilla, nacimiento, vida
  p: [string, number, number, number, number, number, number, number][]; // id, dx, dy, puntos, balas, racha, bombas, aturdido
}
