import { INK } from './avatar.ts';
/**
 * Las manos de colores: un guante por persona. Salen en menús y juegos.
 * `punta` señala (el origen es la yema), `abre` palma abierta, `puño` agarra, `uve` para las fotos.
 */
export type HandPose = 'punta' | 'abre' | 'puño' | 'uve';
type G = CanvasRenderingContext2D;
type F = [number, number, number, number, number];
const SHAPE: Record<HandPose, F[]> = {
  punta: [[0, 8, 0, 14, 27], [-5, 0, -6, -24, 11], [5, -3, 5, -7, 11], [13, 1, 13, -1, 10], [-12, 8, -17, 1, 10]],
  abre: [[0, 6, 0, 12, 28], [-11, 0, -14, -19, 10.5], [-1, -2, -1, -25, 11], [10, 0, 13, -19, 10.5], [-13, 10, -26, 1, 10]],
  puño: [[0, 2, 0, 11, 30], [-10, -7, -10, -9, 11], [0, -9, 0, -11, 12], [10, -7, 10, -9, 11], [-13, 6, -6, 2, 10]],
  uve: [[0, 7, 0, 13, 27], [-6, -2, -13, -24, 10.5], [5, -2, 10, -25, 10.5], [13, 3, 12, 1, 9], [-11, 9, 2, 5, 10]],
};
export function drawHand(g: G, color: string, pose: HandPose, x: number, y: number, s = 1, rot = 0, flip = false) {
  const l = SHAPE[pose]; g.save(); g.translate(x, y); g.rotate(rot); g.scale(flip ? -s : s, s); if (pose === 'punta') g.translate(6, 29); g.lineCap = g.lineJoin = 'round';
  const run = (c: string, more: number, dx = 0) => { g.strokeStyle = c; for (const [a, b, u, v, w] of l) { g.lineWidth = w + more; g.beginPath(); g.moveTo(a + dx, b); g.lineTo(u + dx, v); g.stroke(); } };
  g.fillStyle = INK; g.beginPath(); g.roundRect(-16, 18, 32, 20, 8); g.fill(); run(INK, 7.5); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-12.5, 21.5, 25, 13, 5); g.fill(); run(color, 0);
  // Brillo y nudillos.
  g.strokeStyle = '#ffffff80'; g.lineWidth = 3; for (const [a, b, u, v, w] of l.slice(1)) { const h = Math.hypot(u - a, v - b); if (h < 9) continue; g.beginPath(); g.moveTo(u - w * 0.2, v + 1); g.lineTo(u + (a - u) * 0.45 - w * 0.2, v + (b - v) * 0.45); g.stroke(); } g.strokeStyle = INK; g.globalAlpha *= 0.55; g.lineWidth = 2.6; g.beginPath(); for (const u of pose === 'puño' ? [-5, 5] : pose === 'punta' ? [0, 9.5] : pose === 'uve' ? [9] : [-6.5, 5]) { g.moveTo(u, pose === 'puño' ? -10 : -3); g.lineTo(u, pose === 'puño' ? -3 : 3); } g.stroke(); g.restore();
}
const urls = new Map<string, string>();
/** La misma mano como imagen, para los menús. */
export function handUrl(color: string, pose: HandPose) { const k = color + pose; let u = urls.get(k); if (!u) { const c = document.createElement('canvas'); c.width = 132; c.height = 156; const g = c.getContext('2d')!; g.scale(2, 2); drawHand(g, color, pose, 33, pose === 'punta' ? 7 : 36); urls.set(k, (u = c.toDataURL())); } return u; }
