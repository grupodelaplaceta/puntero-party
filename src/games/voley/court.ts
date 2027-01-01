/** Medidas y física compartidas. Red en z=0; equipo 0 en z<0, equipo 1 en z>0. */
export const HW = 4.2, HD = 8, NET = 2.2, G = 11, BR = 0.24, REACH = 1.75, GOAL = 15;
export const side = (team: number) => (team ? 1 : -1);
/** Derecha de la pantalla en coordenadas del mundo: cada equipo mira a la red desde su lado. */
export const right = (team: number) => (team ? 1 : -1);
export interface Fly { x: number; y: number; z: number; vx: number; vy: number; vz: number }
export const flyAt = (f: Fly, t: number): [number, number, number] => [f.x + f.vx * t, f.y + f.vy * t - (G * t * t) / 2, f.z + f.vz * t];
/** Segundos hasta tocar el suelo. */
export const landT = (f: Fly) => (f.vy + Math.sqrt(f.vy * f.vy + 2 * G * Math.max(0, f.y - BR))) / G;
/** Tiro de un punto a otro en T segundos; si tropieza con la red, se hace más alto. */
export function shoot(x: number, y: number, z: number, tx: number, tz: number, T: number): Fly {
  for (; ; T += 0.04) {
    const f = { x, y, z, vx: (tx - x) / T, vy: (BR - y + (G * T * T) / 2) / T, vz: (tz - z) / T };
    if (z * tz >= 0 || T > 2.6) return f;
    if (flyAt(f, -z / f.vz)[1] > NET + 0.3) return f;
  }
}
/** Del puntero (−1..1) a un punto del propio campo. */
export const spot = (team: number, px: number, py: number): [number, number] => [right(team) * px * (HW + 0.6), side(team) * (4.5 - py * 3.9)];
export interface Snap {
  p: [string, number, number, number][]; // id, x, z, gesto (0 nada, 1 preparado, 2 salto)
  s: [number, number]; st: 0 | 1 | 2; sv: string; r: [string, string]; t: number; tm: number;
  b: [number, number, number, number, number, number, number]; // x y z vx vy vz edad
}
