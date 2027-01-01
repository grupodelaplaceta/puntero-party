/** Los vecinos de la Placeta: cabezones, redondos y con cara de dibujo animado. Todo sale de un número, `look`. */
type G = CanvasRenderingContext2D;
export type Mood = 'bien' | 'feliz' | 'fuerza' | 'susto' | 'triste' | 'enfado' | 'guiño';
const SKIN = ['#ffd9b8', '#f7bf94', '#e0a070', '#b97748', '#8a5433', '#ffe6d2'], HAIR = ['#3b2430', '#6b3a22', '#a85a26', '#f0b43c', '#e2583e', '#241c38', '#8a5bd8', '#f5e3c8'], IRIS = ['#5a3a20', '#2f7fc4', '#2e9460', '#7a4fc0', '#33334a'];
export const INK = '#2a1450';
const pick = (seed: number, salt: number, n: number) => { const v = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453; return Math.floor((v - Math.floor(v)) * n); };
export interface Look { skin: string; hair: string; style: number; iris: string; eye: number; mouth: number; extra: number; brow: number }
export const STYLES = 9;
export const lookOf = (s: number): Look => ({ skin: SKIN[pick(s, 1, 6)], hair: HAIR[pick(s, 2, 8)], style: pick(s, 3, STYLES), iris: IRIS[pick(s, 4, 5)], eye: pick(s, 5, 3), mouth: pick(s, 6, 3), extra: pick(s, 7, 6), brow: pick(s, 8, 3) });
const C = (g: G, x: number, y: number, rx: number, f: string, ry = rx) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
const L = (g: G, w: number, col: string, f: () => void) => { g.lineWidth = w; g.strokeStyle = col; g.lineCap = g.lineJoin = 'round'; g.beginPath(); f(); g.stroke(); };

/** Solo los rasgos, centrados en 0,0 dentro de ±100. Sirve de textura en 3D y de cara en 2D. */
export function drawFace(g: G, l: Look, m: Mood, shut = false) {
  const ex = 37, ey = -4, hair = l.hair === '#f5e3c8' ? '#c9ab80' : l.hair;
  for (const s of [-1, 1]) {
    const x = s * ex;
    C(g, s * 62, 34, 17, '#ff6f7c70', 12);
    if (shut || m === 'feliz' || (m === 'guiño' && s > 0)) L(g, 8.5, INK, () => (m === 'feliz' || m === 'guiño' ? g.arc(x, ey + 8, 15, Math.PI * 1.1, Math.PI * 1.9) : g.arc(x, ey - 6, 15, Math.PI * 0.12, Math.PI * 0.88)));
    else if (m === 'fuerza') L(g, 8.5, INK, () => { g.moveTo(x - s * -13, ey - 11); g.lineTo(x - s * 10, ey); g.lineTo(x - s * -13, ey + 11); });
    else {
      const ry = (m === 'susto' ? 27 : [22, 25, 20][l.eye]), rx = [16, 15, 18][l.eye];
      C(g, x, ey, rx + 4, INK, ry + 4); C(g, x, ey, rx, '#ffffff', ry); const k = m === 'susto' ? 0.55 : 0.82; C(g, x - s * 1.5, ey + 2, rx * k, l.iris, ry * k); C(g, x - s * 1.5, ey + 3, rx * k * 0.6, '#1a1030', ry * k * 0.62); C(g, x - 5, ey - 7, 5.5, '#ffffff'); C(g, x + 5, ey + 9, 2.8, '#ffffff');
      if (m === 'enfado' || m === 'triste') { g.fillStyle = l.skin; g.beginPath(); const a = m === 'enfado' ? 1 : -1; g.moveTo(x - 25, ey - 34); g.lineTo(x + 25, ey - 34); g.lineTo(x + 25, ey - 11 - s * a * 9); g.lineTo(x - 25, ey - 11 + s * a * 9); g.fill(); L(g, 6, INK, () => { g.moveTo(x - 19, ey - 11 + s * a * 7); g.lineTo(x + 19, ey - 11 - s * a * 7); }); }
    }
    const t = m === 'enfado' || m === 'fuerza' ? 9 : m === 'triste' || m === 'susto' ? -8 : 0, by = ey - 40 - (m === 'susto' || m === 'feliz' ? 8 : 0);
    L(g, [8, 11, 6][l.brow], hair, () => { g.moveTo(x - s * 15, by + t); g.quadraticCurveTo(x, by - 8, x + s * 15, by - t * 0.4 + 2); });
  }
  const y = 42; // boca
  if (m === 'feliz' || m === 'guiño') { g.fillStyle = '#7c1f3a'; g.beginPath(); g.moveTo(-25, y - 7); g.quadraticCurveTo(0, y - 1, 25, y - 7); g.quadraticCurveTo(20, y + 25, 0, y + 25); g.quadraticCurveTo(-20, y + 25, -25, y - 7); g.fill(); g.save(); g.clip(); C(g, 0, y + 25, 15, '#ff7d8c', 10); g.fillStyle = '#fff'; g.fillRect(-20, y - 10, 40, 11); g.restore(); L(g, 6, INK, () => { g.moveTo(-25, y - 7); g.quadraticCurveTo(0, y - 1, 25, y - 7); g.quadraticCurveTo(20, y + 25, 0, y + 25); g.quadraticCurveTo(-20, y + 25, -25, y - 7); }); }
  else if (m === 'susto') { C(g, 0, y + 7, 14, INK, 17); C(g, 0, y + 10, 9, '#d8475e', 11); }
  else if (m === 'fuerza') { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-20, y - 4, 40, 17, 7); g.fill(); L(g, 6, INK, () => { g.roundRect(-20, y - 4, 40, 17, 7); g.moveTo(0, y - 4); g.lineTo(0, y + 13); }); }
  else if (m === 'triste' || m === 'enfado') L(g, 7.5, INK, () => g.arc(0, y + 19, 17, Math.PI * 1.17, Math.PI * 1.83));
  else if (l.mouth === 0) L(g, 7.5, INK, () => g.arc(0, y - 10, 19, 0.45, Math.PI - 0.45));
  else if (l.mouth === 1) L(g, 7, INK, () => { g.arc(-9, y - 1, 9, 0.1, Math.PI - 0.1); g.moveTo(18, y - 1); g.arc(9, y - 1, 9, 0.1, Math.PI - 0.1); });
  else { L(g, 7.5, INK, () => g.arc(0, y - 14, 21, 0.4, Math.PI - 0.4)); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-7, y + 5, 14, 10, 3); g.fill(); }
  C(g, 0, 18, 8.5, '#d8705a66', 6.5);
  if (l.extra === 0) for (const s of [-1, 1]) L(g, 6.5, '#e0453a', () => g.arc(s * ex, ey, 30, 0, 7));
  if (l.extra === 0) L(g, 6.5, '#e0453a', () => { g.moveTo(-8, ey - 2); g.quadraticCurveTo(0, ey - 8, 8, ey - 2); });
  if (l.extra === 1) for (const [x, q] of [[-58, 16], [-47, 23], [-68, 24], [58, 16], [47, 23], [68, 24]]) C(g, x, q, 3, '#b4603e');
  if (m === 'susto' || m === 'fuerza') { g.fillStyle = '#8fdcff'; g.beginPath(); g.moveTo(80, -50); g.quadraticCurveTo(96, -26, 80, -22); g.quadraticCurveTo(66, -26, 80, -50); g.fill(); }
}

/** Cabeza entera en 2D, para la sala, los resultados y los clientes de la cocina. Cabe en ±150. */
export function drawHead(g: G, l: Look, color: string, m: Mood) {
  const H = l.hair, S = l.style, cap = S === 6, out = (f: () => void, fill: string, w = 9) => { g.beginPath(); f(); g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); g.fillStyle = fill; g.fill(); }, O = (x: number, y: number, r: number, f: string, ry = r) => out(() => g.ellipse(x, y, r, ry, 0, 0, 7), f);
  if (S === 1) for (let i = 0; i < 11; i++) { const a = Math.PI * (0.94 + i * 0.112); O(Math.cos(a) * 98, Math.sin(a) * 92, 33, H); }
  if (S === 2) for (const s of [-1, 1]) O(s * 117, 22, 32, H, 42);
  if (S === 3) O(0, -117, 36, H);
  if (S === 5) out(() => g.roundRect(-116, -62, 232, 172, 66), H);
  if (S === 8) O(0, -42, 134, H, 112);
  for (const s of [-1, 1]) O(s * 102, 14, 18, l.skin, 21);
  O(0, 0, 102, l.skin, 95);
  g.save(); g.beginPath(); g.ellipse(0, 0, 100, 93, 0, 0, 7); g.clip(); C(g, 0, 116, 120, '#00000014', 52); g.restore();
  // flequillo, gorra o mechón
  if (S === 7) out(() => { g.moveTo(-7, -93); g.quadraticCurveTo(-30, -130, 2, -128); g.quadraticCurveTo(-4, -112, 10, -94); }, H);
  else {
    const f = cap ? color : H;
    out(() => { g.moveTo(-103, -12); g.bezierCurveTo(-112, -132, 112, -132, 103, -12); if (cap) g.quadraticCurveTo(0, -58, -103, -12); else if (S === 4) { g.lineTo(70, -48); g.lineTo(40, -38); g.lineTo(16, -56); g.lineTo(-18, -40); g.lineTo(-46, -56); g.lineTo(-76, -40); } else if (S === 3 || S === 2) g.bezierCurveTo(66, -70, -66, -70, -103, -12); else { g.bezierCurveTo(84, -44, 46, -48, 26, -62); g.bezierCurveTo(-10, -36, -66, -38, -103, -12); } g.closePath(); }, f);
    if (S === 4) out(() => { g.moveTo(-60, -92); g.lineTo(-44, -140); g.lineTo(-16, -106); g.lineTo(12, -148); g.lineTo(30, -106); g.lineTo(66, -132); g.lineTo(70, -82); }, H);
    if (cap) { out(() => { g.moveTo(-72, -40); g.quadraticCurveTo(0, -80, 72, -40); g.quadraticCurveTo(0, -24, -72, -40); }, '#ffffff'); O(0, -107, 11, '#ffffff'); }
    else out(() => { g.moveTo(-101, -32); g.quadraticCurveTo(0, -102, 101, -32); g.lineTo(99, -52); g.quadraticCurveTo(0, -124, -99, -52); g.closePath(); }, color, 7);
  }
  g.save(); g.translate(0, 14); g.scale(0.94, 0.94); drawFace(g, l, m); g.restore();
}
