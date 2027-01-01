export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const TAU = Math.PI * 2;
export const wrapAngle = (a: number) => {
  a = (a + Math.PI) % TAU;
  return (a < 0 ? a + TAU : a) - Math.PI;
};
export const lerpAngle = (a: number, b: number, t: number) => a + wrapAngle(b - a) * t;
export const dist = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);
export const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
export const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
export const round2 = (v: number) => Math.round(v * 100) / 100;

/** Ordena por puntuación y reparte puestos, con empates. */
export function rank<T extends { id: string; score: number; detail: string }>(rows: T[]) {
  const s = [...rows].sort((a, b) => b.score - a.score);
  let place = 0;
  return s.map((r, i) => {
    if (i === 0 || r.score !== s[i - 1].score) place = i + 1;
    return { id: r.id, score: r.score, detail: r.detail, place };
  });
}
