/** Datos que comparten servidor y cliente. Unidades ≈ metros. Proa = (sin h, cos h). */
export const R = 112;
export const RANGE = { min: 9, max: 62 };
export const HP = 100;
export const RELOAD = 1.7;
export const POWERS = ['Viento', 'Coraza', 'Andanada', 'Barril'] as const;
export type Kind = 'volcan' | 'palmeras' | 'roca' | 'faro';
export interface Island { x: number; z: number; r: number; k: Kind }
export const MAPS: Island[][] = [
  [{ x: 0, z: 0, r: 17, k: 'volcan' }, { x: 56, z: 30, r: 10, k: 'palmeras' }, { x: -52, z: 40, r: 11, k: 'palmeras' }, { x: -44, z: -50, r: 8, k: 'roca' }, { x: 46, z: -52, r: 9, k: 'faro' }, { x: 4, z: 76, r: 6, k: 'roca' }],
  [{ x: 34, z: 0, r: 12, k: 'faro' }, { x: -34, z: 0, r: 12, k: 'palmeras' }, { x: 0, z: 58, r: 9, k: 'roca' }, { x: 0, z: -58, r: 9, k: 'roca' }, { x: 72, z: 56, r: 8, k: 'palmeras' }, { x: -72, z: -56, r: 8, k: 'palmeras' }],
  [{ x: 20, z: 26, r: 9, k: 'roca' }, { x: -24, z: 20, r: 7, k: 'roca' }, { x: 2, z: -30, r: 9, k: 'palmeras' }, { x: 70, z: -18, r: 13, k: 'volcan' }, { x: -70, z: 10, r: 12, k: 'faro' }, { x: -24, z: -76, r: 8, k: 'palmeras' }, { x: 16, z: 78, r: 8, k: 'palmeras' }],
];
export const flight = (d: number) => 0.45 + d / 48;

/** Estado que viaja. Barco: [id, x, z, h, vel, hp, banderas, oro, recarga, botín, vidas, miraX, miraZ] */
export type ShipRow = [string, number, number, number, number, number, number, number, number, number, number, number, number];
export const F = { dead: 1, safe: 2, boost: 4, shield: 8, triple: 16, sail: 32, out: 64 };
export interface Snap {
  m: number;
  s: ShipRow[];
  /** cofres: [id, x, z, valor] */
  c: [number, number, number, number][];
  /** cajas de botín: [id, x, z] */
  k: [number, number, number][];
  /** barriles: [id, x, z, dueño] */
  b: [number, number, number, string][];
  /** radio de la tormenta (0 = no hay) */
  r: number;
}
