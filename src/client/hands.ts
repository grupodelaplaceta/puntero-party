import { INK } from './avatar.ts';
/**
 * Las manos de colores: un guante por persona. Salen en menús y juegos.
 * `punta` señala (el origen es la yema), `abre` palma abierta, `puño` agarra, `uve` para las fotos.
 */
export type HandPose = 'punta' | 'abre' | 'puño' | 'uve';
type G = CanvasRenderingContext2D;
type F = [number, number, number, number, number];
const SHAPE: Record<HandPose, F[]> = {
  punta: [[0, 12, 1, 14, 35], [-6, 4, -7, -17, 15], [6, 1, 6, 0, 14], [14, 7, 14, 5, 12], [-14, 14, -20, 7, 12]],
  abre: [[0, 10, 0, 13, 35], [-12, 2, -15, -13, 13.5], [0, 0, 0, -19, 14], [12, 2, 15, -13, 13.5], [-15, 14, -26, 5, 12.5]],
  puño: [[0, 7, 0, 10, 37], [-11, -6, -11, -7, 14], [1, -9, 1, -10, 15], [12, -5, 12, -6, 13], [-14, 9, -5, 5, 12]],
  uve: [[0, 10, 0, 13, 35], [-7, 1, -13, -19, 14], [6, 1, 12, -19, 14], [14, 9, 13, 7, 11], [-12, 13, 0, 9, 12]],
};
/** Guante gordito: borde blanco para que se vea sobre todo, contorno fino y un brillo. */
export function drawHand(g: G, color: string, pose: HandPose, x: number, y: number, s = 1, rot = 0, flip = false) {
  const l = SHAPE[pose]; g.save(); g.translate(x, y); g.rotate(rot); g.scale(flip ? -s : s, s); if (pose === 'punta') g.translate(7, 24); g.lineCap = g.lineJoin = 'round';
  const run = (c: string, more: number) => { g.strokeStyle = c; for (const [a, b, u, v, w] of l) { g.lineWidth = w + more; g.beginPath(); g.moveTo(a, b); g.lineTo(u, v === b && u === a ? v + 0.01 : v); g.stroke(); } };
  run('#ffffff', 11); run(INK, 5.5); run(color, 0);
  g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(1, 27, 13, 4.6, 0, 0, 7); g.fill(); g.globalAlpha *= 0.55; const [a, b, u, v] = l[pose === 'abre' ? 2 : 1]; g.strokeStyle = '#ffffff'; g.lineWidth = 3.6; g.beginPath(); g.moveTo(u - 3.2, v + 1); g.lineTo(u + (a - u) * 0.5 - 3.2, v + (b - v) * 0.5 + 1.5); g.stroke(); g.restore();
}
const urls = new Map<string, string>();
/** La misma mano como imagen, para los menús. */
export function handUrl(color: string, pose: HandPose) { const k = color + pose; let u = urls.get(k); if (!u) { const c = document.createElement('canvas'); c.width = 132; c.height = 156; const g = c.getContext('2d')!; g.scale(2, 2); drawHand(g, color, pose, 33, pose === 'punta' ? 7 : 36); urls.set(k, (u = c.toDataURL())); } return u; }
