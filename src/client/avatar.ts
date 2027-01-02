/** Los vecinos de la Placeta: una cabeza redonda, dos ojos y mucha energía. Pocas líneas y que se lea la expresión de lejos. Todo sale de un número, `look`. */
type G = CanvasRenderingContext2D;
export type Mood = 'bien' | 'feliz' | 'fuerza' | 'susto' | 'triste' | 'enfado' | 'guiño';
export const SKIN = ['#ffd9b8', '#f7bf94', '#e0a070', '#b97748', '#8a5433', '#ffe6d2', '#c9b3ff', '#a8e6a1', '#9bd8ff'], HAIR = ['#3b2430', '#6b3a22', '#a85a26', '#f0b43c', '#e2583e', '#241c38', '#8a5bd8', '#f5e3c8', '#ff6fb5', '#2fd6c8'];
export const INK = '#2a1450';
const pick = (seed: number, salt: number, n: number) => { const v = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453; return Math.floor((v - Math.floor(v)) * n); };
/** Piezas de un muñeco, en el orden en que se guardan. */
export interface Parts { style: number; hair: number; skin: number; eye: number; mouth: number; extra: number }
export const PIECES: { key: keyof Parts; label: string; n: number }[] = [{ key: 'style', label: 'Pelo', n: 9 }, { key: 'hair', label: 'Color de pelo', n: 10 }, { key: 'skin', label: 'Piel', n: 9 }, { key: 'eye', label: 'Ojos', n: 4 }, { key: 'mouth', label: 'Boca', n: 4 }, { key: 'extra', label: 'Detalle', n: 6 }];
const OWN = 10000;
/** Por debajo de 10000, cara al azar; por encima, hecha a mano pieza a pieza. */
export const partsOf = (s: number): Parts => { if (s < OWN) return { skin: pick(s, 1, 6), hair: pick(s, 2, 8), style: pick(s, 3, 9), eye: pick(s, 5, 4), mouth: pick(s, 6, 4), extra: pick(s, 7, 9) % 9 > 5 ? 5 : pick(s, 7, 9) }; let v = s - OWN; const o = {} as Parts; for (const p of PIECES) { o[p.key] = v % p.n; v = Math.floor(v / p.n); } return o; };
export const packLook = (o: Parts) => { let v = 0, k = 1; for (const p of PIECES) { v += o[p.key] * k; k *= p.n; } return OWN + v; };
export const LOOK_MAX = OWN + PIECES.reduce((a, p) => a * p.n, 1);
export interface Look { skin: string; hair: string; style: number; eye: number; mouth: number; extra: number }
export const lookOf = (s: number): Look => { const p = partsOf(s); return { ...p, skin: SKIN[p.skin], hair: HAIR[p.hair] }; };
const C = (g: G, x: number, y: number, rx: number, f: string, ry = rx) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
const L = (g: G, w: number, col: string, f: () => void) => { g.lineWidth = w; g.strokeStyle = col; g.lineCap = g.lineJoin = 'round'; g.beginPath(); f(); g.stroke(); };

/** Solo los rasgos, centrados en 0,0 dentro de ±100. Sirve de textura en 3D y de cara en 2D. */
export function drawFace(g: G, l: Look, m: Mood, shut = false) {
  const ex = [36, 33, 44, 32][l.eye], ey = 0;
  for (const s of [-1, 1]) {
    const x = s * ex; C(g, s * (ex + 29), 30, 15, '#ff5f7a66', 10.5);
    if (shut) L(g, 9, INK, () => { g.moveTo(x - 12, ey + 2); g.lineTo(x + 12, ey + 2); });
    else if (m === 'feliz' || (m === 'guiño' && s > 0)) L(g, 10, INK, () => g.arc(x, ey + 9, 14, Math.PI * 1.06, Math.PI * 1.94));
    else if (m === 'fuerza') L(g, 10, INK, () => { g.moveTo(x - s * -12, ey - 11); g.lineTo(x - s * 10, ey); g.lineTo(x - s * -12, ey + 11); });
    else if (m === 'susto' || l.eye === 3) { const q = m === 'susto' ? 26 : s > 0 ? 24 : 20; C(g, x, ey, q + 5, INK); C(g, x, ey, q, '#ffffff'); C(g, x + (m === 'susto' ? 0 : s * 3), ey + (m === 'susto' ? 0 : 3), m === 'susto' ? 7 : 11, INK); }
    else { const [a, b] = [[12, 18], [17, 20], [10, 12], [12, 18]][l.eye]; C(g, x, ey, a, INK, b); C(g, x - a * 0.28, ey - b * 0.38, a * 0.4, '#ffffff'); }
    if (m === 'enfado' || m === 'triste') L(g, 9, INK, () => { const t = m === 'enfado' ? 9 : -9; g.moveTo(x - s * 15, ey - 29 + t); g.lineTo(x + s * 13, ey - 31 - t); });
  }
  const y = 36;
  const wide = (w: number, h: number) => { g.fillStyle = INK; g.beginPath(); g.moveTo(-w, y - 6); g.quadraticCurveTo(0, y - 2, w, y - 6); g.quadraticCurveTo(w * 0.8, y + h, 0, y + h); g.quadraticCurveTo(-w * 0.8, y + h, -w, y - 6); g.fill(); g.save(); g.clip(); C(g, 0, y + h + 2, w * 0.62, '#ff6b7f', h * 0.5); g.restore(); L(g, 6, INK, () => { g.moveTo(-w, y - 6); g.quadraticCurveTo(0, y - 2, w, y - 6); }); };
  if (m === 'feliz' || m === 'guiño') wide(25, 27); else if (m === 'susto') C(g, 0, y + 11, 13, INK, 17); else if (m === 'fuerza') L(g, 9, INK, () => { g.moveTo(-19, y + 8); g.lineTo(-9, y + 1); g.lineTo(0, y + 8); g.lineTo(9, y + 1); g.lineTo(19, y + 8); }); else if (m === 'triste' || m === 'enfado') L(g, 9, INK, () => g.arc(0, y + 20, 15, Math.PI * 1.15, Math.PI * 1.85));
  else if (l.mouth === 0) L(g, 9, INK, () => g.arc(0, y - 10, 16, 0.5, Math.PI - 0.5)); else if (l.mouth === 1) L(g, 8, INK, () => { g.arc(-8, y, 8, 0.1, Math.PI - 0.1); g.moveTo(16, y); g.arc(8, y, 8, 0.1, Math.PI - 0.1); }); else if (l.mouth === 2) wide(15, 17); else { L(g, 9, INK, () => { g.moveTo(-14, y + 3); g.lineTo(14, y + 3); }); C(g, 7, y + 10, 8, '#ff6b7f', 9); }
  if (l.extra === 0) { for (const s of [-1, 1]) L(g, 7, '#e0453a', () => g.arc(s * ex, ey, 29, 0, 7)); L(g, 7, '#e0453a', () => { g.moveTo(-ex + 29, ey); g.lineTo(ex - 29, ey); }); }
  if (l.extra === 1) for (const [x, q] of [[-9, 17], [0, 23], [9, 17]]) C(g, x, q, 3.6, '#b4603e');
  if (l.extra === 2) { g.fillStyle = l.hair; g.beginPath(); g.moveTo(0, 20); g.quadraticCurveTo(16, 12, 31, 26); g.quadraticCurveTo(15, 35, 0, 27); g.quadraticCurveTo(-15, 35, -31, 26); g.quadraticCurveTo(-16, 12, 0, 20); g.fill(); }
  if (l.extra === 3) { g.save(); g.translate(0, 17); g.rotate(-0.15); g.fillStyle = '#ffcf9e'; g.beginPath(); g.roundRect(-17, -7, 34, 14, 7); g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#c98350'; g.stroke(); g.restore(); }
}

/** Cabeza entera en 2D, para la sala, los resultados y los clientes de la cocina. Cabe en ±150. */
export function drawHead(g: G, l: Look, color: string, m: Mood) {
  const H = l.hair, S = l.style, cap = S === 6, out = (f: () => void, fill: string, w = 8) => { g.beginPath(); f(); g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); g.fillStyle = fill; g.fill(); }, O = (x: number, y: number, r: number, f: string, ry = r) => out(() => g.ellipse(x, y, r, ry, 0, 0, 7), f);
  if (S === 1) for (let i = 0; i < 11; i++) { const a = Math.PI * (0.94 + i * 0.112); O(Math.cos(a) * 98, Math.sin(a) * 92, 33, H); }
  if (S === 2) for (const s of [-1, 1]) O(s * 117, 22, 32, H, 42);
  if (S === 3) O(0, -117, 36, H);
  if (S === 5) out(() => g.roundRect(-116, -62, 232, 172, 66), H);
  if (S === 8) O(0, -42, 134, H, 112);
  O(0, 2, 106, l.skin, 97);
  g.save(); g.beginPath(); g.ellipse(0, 2, 102, 93, 0, 0, 7); g.clip(); C(g, 0, 116, 120, '#00000014', 52); g.restore();
  // flequillo, gorra o mechón
  if (S === 7) out(() => { g.moveTo(-7, -93); g.quadraticCurveTo(-30, -130, 2, -128); g.quadraticCurveTo(-4, -112, 10, -94); }, H);
  else {
    const f = cap ? color : H;
    out(() => { g.moveTo(-103, -12); g.bezierCurveTo(-112, -132, 112, -132, 103, -12); if (cap) g.quadraticCurveTo(0, -58, -103, -12); else if (S === 4) { g.lineTo(70, -48); g.lineTo(40, -38); g.lineTo(16, -56); g.lineTo(-18, -40); g.lineTo(-46, -56); g.lineTo(-76, -40); } else if (S === 3 || S === 2) g.bezierCurveTo(66, -70, -66, -70, -103, -12); else { g.bezierCurveTo(84, -44, 46, -48, 26, -62); g.bezierCurveTo(-10, -36, -66, -38, -103, -12); } g.closePath(); }, f);
    if (S === 4) out(() => { g.moveTo(-60, -92); g.lineTo(-44, -140); g.lineTo(-16, -106); g.lineTo(12, -148); g.lineTo(30, -106); g.lineTo(66, -132); g.lineTo(70, -82); }, H);
    if (cap) { out(() => { g.moveTo(-72, -40); g.quadraticCurveTo(0, -80, 72, -40); g.quadraticCurveTo(0, -24, -72, -40); }, '#ffffff'); O(0, -107, 11, '#ffffff'); }
    else if (l.extra === 4) out(() => { g.moveTo(-101, -32); g.quadraticCurveTo(0, -102, 101, -32); g.lineTo(99, -52); g.quadraticCurveTo(0, -124, -99, -52); g.closePath(); }, color, 7);
  }
  g.save(); g.translate(0, 20); drawFace(g, l, m); g.restore();
}
