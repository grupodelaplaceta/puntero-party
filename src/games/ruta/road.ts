/** La carretera y la cámara, iguales en servidor y móvil: así se acierta a lo que se ve. */
export const HALF = 5.2, HZ = 158, CAM = 6, UP = 3.1, F = 430;
export const bend = (d: number) => Math.sin(d / 170) * 0.0016 + Math.sin(d / 67) * 0.0009;
export const hill = (d: number) => Math.sin(d / 120) * 0.00045;
/** dz: metros por delante de quien mira; x: metros desde el centro. Devuelve x, y del suelo y píxeles por metro. */
export function project(dz: number, x: number, camX: number, d: number): [number, number, number] { const s = F / Math.max(1, dz + CAM), q = Math.max(0, dz); return [400 + (x - camX + bend(d) * q * q) * s, HZ + (UP - hill(d) * q * q) * s, s]; }
export const camOf = (x: number) => x * 0.8;
/** Dónde queda en pantalla el centro de un coche. */
export const aimAt = (dz: number, x: number, camX: number, d: number): [number, number, number] => { const [a, b, s] = project(dz, x, camX, d); return [a, b - 0.8 * s, s]; };
