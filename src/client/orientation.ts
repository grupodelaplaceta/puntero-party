import { wrapAngle } from '../shared/util.ts';

/** Matemática pura del puntero. Sin DOM, para poder probarla. Matrices 3×3 por filas. */
export type M3 = number[];
const D = Math.PI / 180;

/** Matriz dispositivo→mundo a partir de los ángulos W3C (Z-X'-Y''). */
export function fromEuler(alpha: number, beta: number, gamma: number): M3 {
  const cA = Math.cos(alpha * D), sA = Math.sin(alpha * D), cB = Math.cos(beta * D), sB = Math.sin(beta * D), cG = Math.cos(gamma * D), sG = Math.sin(gamma * D);
  return [
    cA * cG - sA * sB * sG, -sA * cB, cA * sG + sA * sB * cG,
    sA * cG + cA * sB * sG, cA * cB, sA * sG - cA * sB * cG,
    -cB * sG, sB, cB * cG,
  ];
}

export function fromQuat(x: number, y: number, z: number, w: number): M3 {
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
    2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
    2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y),
  ];
}

/** Pasa de ejes del aparato a ejes de la pantalla tal como se está viendo (ángulo en grados). */
export function toScreen(m: M3, angle: number): M3 {
  const c = Math.cos(angle * D), s = Math.sin(angle * D);
  // columnas: derecha = (c,-s,0), arriba = (s,c,0)
  const o = new Array(9);
  for (let r = 0; r < 3; r++) {
    o[r * 3] = m[r * 3] * c - m[r * 3 + 1] * s;
    o[r * 3 + 1] = m[r * 3] * s + m[r * 3 + 1] * c;
    o[r * 3 + 2] = m[r * 3 + 2];
  }
  return o;
}

/** Giro relativo a la postura de calibración. Ángulos en radianes: derecha, arriba y volante a la derecha positivos. */
export function relative(ref: M3, cur: M3) {
  const d = (i: number, j: number) => ref[i] * cur[j] + ref[3 + i] * cur[3 + j] + ref[6 + i] * cur[6 + j]; // refᵀ·cur
  const fx = -d(0, 2), fy = -d(1, 2), fz = -d(2, 2);
  return { yaw: Math.atan2(fx, -fz), pitch: Math.asin(Math.max(-1, Math.min(1, fy))), roll: -Math.atan2(d(1, 0), d(0, 0)) };
}

/** Filtro One Euro: firme cuando apuntas quieto, sin retraso cuando mueves rápido. */
export class OneEuro {
  private x = NaN; private dx = 0;
  constructor(private minCut = 1.2, private beta = 2.2, private dCut = 1) {}
  reset() { this.x = NaN; this.dx = 0; }
  next(v: number, dt: number) {
    if (Number.isNaN(this.x)) return (this.x = v);
    const a = (cut: number) => { const r = 2 * Math.PI * cut * dt; return r / (r + 1); };
    this.dx += a(this.dCut) * ((v - this.x) / dt - this.dx);
    this.x += a(this.minCut + this.beta * Math.abs(this.dx) * 6) * (v - this.x);
    return this.x;
  }
  setSmooth(level: number) { this.minCut = [3.5, 1.5, 0.7][level] ?? 1.5; }
}

/**
 * Un eje del puntero con referencia deslizante: si te pasas del borde más de un margen, el centro te sigue.
 * Así la deriva del giroscopio y los giros del cuerpo no dejan el puntero pegado a un lado.
 */
export class SlipAxis {
  private zero = 0;
  reset() { this.zero = 0; }
  map(angle: number, range: number, margin = 1.3) {
    const rel = wrapAngle(angle - this.zero), lim = range * margin;
    if (rel > lim) this.zero += rel - lim; else if (rel < -lim) this.zero += rel + lim;
    return Math.max(-1, Math.min(1, rel / range));
  }
}
