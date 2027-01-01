/** Dibujos vectoriales de la cocina. Cada ingrediente se pinta centrado en 0,0 con radio ~30. */
type G = CanvasRenderingContext2D;
export const INK = '#12324a';
const C = (g: G, x: number, y: number, r: number, f: string, ry = r) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); g.fill(); };
export const RR = (g: G, x: number, y: number, w: number, h: number, r: number, f: string) => { g.fillStyle = f; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const blob = (g: G, pts: number, r: number, k: number, f: string, rot = 0) => { g.fillStyle = f; g.beginPath(); for (let i = 0; i <= pts * 4; i++) { const a = (i / (pts * 4)) * 6.283 + rot, q = r * (1 + k * Math.sin(a * pts)); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); };

export function food(g: G, id: string) {
  switch (id) {
    case 'P': C(g, 0, 2, 29, '#c9762b', 25); C(g, 0, -2, 28, '#ef9f45', 23); for (const [x, y] of [[-12, -9], [0, -14], [12, -8], [-4, -3], [8, 1]]) C(g, x, y, 3, '#fff0c4', 2); break;
    case 'T': C(g, 0, 2, 26, '#c62a2a', 24); C(g, 0, 0, 25, '#f2463c', 23); C(g, -9, -8, 6, '#ff8a7d', 4); g.save(); g.translate(0, -8); blob(g, 5, 9, 0.45, '#3f9b3a'); g.restore(); break;
    case 'Tc': for (const [x, y] of [[-12, 7], [12, 6], [0, -9]]) { C(g, x, y, 15, '#d8322e'); C(g, x, y, 12, '#ff7263'); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.6; C(g, x + Math.cos(a) * 6, y + Math.sin(a) * 6, 3.4, '#ffd08a', 2.4); } } break;
    case 'L': blob(g, 9, 27, 0.09, '#3c9a3a'); blob(g, 8, 20, 0.1, '#66c34f', 0.4); blob(g, 6, 12, 0.14, '#a6e37c', 1); break;
    case 'Lc': for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * 0.79 + 0.2); g.translate(13, 0); g.rotate(i * 1.9); blob(g, 5, 11, 0.16, i % 2 ? '#66c34f' : '#94db6a'); g.restore(); } break;
    case 'Q': g.fillStyle = '#d99a13'; g.beginPath(); g.moveTo(-28, 16); g.lineTo(26, 20); g.lineTo(26, 2); g.lineTo(-28, 2); g.fill(); g.fillStyle = '#ffc62e'; g.beginPath(); g.moveTo(-28, 3); g.lineTo(22, -19); g.lineTo(26, 4); g.fill(); RR(g, -28, 2, 54, 15, 2, '#ffd75a'); C(g, -12, 10, 4, '#d99a13'); C(g, 9, 9, 5, '#d99a13'); C(g, 12, -6, 3.5, '#d99a13'); break;
    case 'Qc': for (const [x, y, r] of [[-7, 6, -0.3], [5, 1, 0.15], [0, -7, 0.5]]) { g.save(); g.translate(x, y); g.rotate(r); RR(g, -19, -15, 38, 30, 3, '#e0a51d'); RR(g, -18, -15, 36, 28, 3, '#ffd44d'); C(g, -7, -4, 3.5, '#eab32c'); C(g, 7, 4, 4.5, '#eab32c'); g.restore(); } break;
    case 'C': C(g, 0, 2, 27, '#b8364b', 23); C(g, 0, 0, 26, '#ec6277', 21); for (const [x, y] of [[-11, -6], [4, -10], [11, 3], [-4, 6]]) C(g, x, y, 4, '#ffb3bd', 2.6); break;
    case 'Ck': C(g, 0, 2, 27, '#4a2118', 23); C(g, 0, 0, 26, '#8b4526', 21); g.strokeStyle = '#4a2118'; g.lineWidth = 4; for (const x of [-11, 0, 11]) { g.beginPath(); g.moveTo(x - 5, -13); g.lineTo(x + 5, 13); g.stroke(); } break;
    case 'F': g.save(); g.rotate(-0.4); C(g, 0, 2, 28, '#a8743a', 20); C(g, 0, 0, 27, '#d9a05c', 18); for (const [x, y] of [[-12, -3], [4, -8], [12, 4], [-3, 7]]) C(g, x, y, 2.4, '#a8743a'); g.restore(); break;
    case 'Fc': case 'Fk': for (let i = 0; i < 7; i++) { g.save(); g.translate((i % 3 - 1) * 12 + (i > 5 ? 0 : 0), (Math.floor(i / 3) - 1) * 9 + 1); g.rotate(i * 1.3); RR(g, -14, -5, 28, 10, 2, id === 'Fk' ? '#c9711a' : '#d8bf7c'); RR(g, -14, -5, 28, 7, 2, id === 'Fk' ? '#ffb02e' : '#fbeeb4'); g.restore(); } break;
  }
}
export function dish(g: G, items: string[], r = 46) {
  C(g, 0, 5, r, '#12324a2e'); C(g, 0, 0, r, '#ffffff'); C(g, 0, 0, r * 0.74, '#e8eef2'); C(g, 0, -1, r * 0.7, '#f8fbfc');
  const n = items.length, s = n > 1 ? 0.66 : 0.86;
  items.forEach((it, i) => { const a = (i / n) * 6.283 - 1.57 + (n === 2 ? 1.57 : 0); g.save(); if (n > 1) g.translate(Math.cos(a) * r * 0.37, Math.sin(a) * r * 0.37); g.scale(s * r / 46, s * r / 46); food(g, it); g.restore(); });
}
export function board(g: G) { RR(g, -50, -33, 100, 74, 12, '#9a5c31'); RR(g, -50, -38, 100, 74, 12, '#e0a268'); g.strokeStyle = '#cb8a50'; g.lineWidth = 2.5; for (const y of [-20, 0, 18]) { g.beginPath(); g.moveTo(-38, y); g.bezierCurveTo(-10, y - 6, 12, y + 6, 38, y); g.stroke(); } C(g, 39, -27, 4.5, '#9a5c31'); }
export function pan(g: G, hot: boolean) { C(g, 0, 3, 50, hot ? '#ff7b2b' : '#1d4560'); C(g, 0, 3, 43, hot ? '#ffcf4a' : '#163850'); RR(g, 30, -6, 38, 13, 6, '#0c2334'); C(g, 0, 0, 39, '#0c2334'); C(g, 0, 0, 33, '#39566b'); C(g, -9, -9, 15, '#4c6b81', 9); }
export function crate(g: G, id: string) {
  RR(g, -54, -40, 108, 84, 10, '#8c5227'); RR(g, -54, -44, 108, 82, 10, '#c98444'); RR(g, -46, -36, 92, 66, 7, '#7a4420');
  for (const [x, y, s] of [[-25, -14, 0.72], [22, -16, 0.72], [-22, 13, 0.72], [25, 12, 0.72], [0, -2, 0.92]]) { g.save(); g.translate(x, y); g.scale(s, s); food(g, id); g.restore(); }
}
/** Guante del color de cada jugador. */
export function glove(g: G, color: string, grab: boolean, me: boolean) {
  g.lineJoin = 'round'; g.lineWidth = me ? 11 : 7; g.strokeStyle = me ? '#ffffff' : '#ffffffb0';
  const p = new Path2D(); const f = grab ? 9 : 17;
  p.roundRect(-16, -4, 33, 29, 10); for (let i = 0; i < 4; i++) p.roundRect(-16 + i * 8.4, -4 - f + (i === 0 || i === 3 ? 4 : 0), 8, f + 8, 4); p.roundRect(-27, 4, 16, 9, 4.5); p.roundRect(-13, 21, 27, 11, 3);
  g.stroke(p); g.fillStyle = color; g.fill(p); g.fillStyle = '#ffffff'; g.fillRect(-13, 22, 27, 4); g.strokeStyle = '#0000002e'; g.lineWidth = 2; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(-16.5 + i * 8.4, -3); g.lineTo(-16.5 + i * 8.4, 5); g.stroke(); }
}
export function background(g: G, W: number, H: number) {
  g.fillStyle = '#ffeec2'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#ffdf97'; for (let y = 0; y < 10; y++) for (let x = 0; x < 17; x++) if ((x + y) % 2) g.fillRect(x * 50 - 20, y * 50, 50, 50);
  // encimeras
  RR(g, -20, -20, W + 40, 142, 0, '#0c7f74'); RR(g, -20, -20, W + 40, 132, 0, '#19b3a1');
  for (const [x, w] of [[14, 388], [402, 386]]) { RR(g, x, 152, w, 124, 18, '#0c7f74'); RR(g, x, 146, w, 122, 18, x > 100 ? '#dfe8ee' : '#19b3a1'); }
  RR(g, -20, 304, W + 40, 170, 0, '#0c7f74'); RR(g, -20, 298, W + 40, 170, 0, '#19b3a1');
  for (let i = 0; i < 4; i++) { const x = 190 + i * 122; g.strokeStyle = '#ffffff70'; g.lineWidth = 3; g.setLineDash([9, 8]); g.beginPath(); g.arc(x, 368, 50, 0, 7); g.stroke(); g.setLineDash([]); }
  // ventanilla
  RR(g, 626, 306, 190, 160, 16, '#b3271f'); RR(g, 632, 312, 160, 122, 12, '#ff5a48'); for (let i = 0; i < 5; i++) RR(g, 638 + i * 30, 318, 15, 110, 4, '#ff8375');
  g.save(); g.translate(706, 376); C(g, 0, 13, 31, '#8f1c16', 8); C(g, 0, 8, 29, '#ffe45c', 22); RR(g, -32, 6, 64, 10, 4, '#e0a51d'); C(g, 0, -16, 5, '#e0a51d'); g.restore();
  // basura
  RR(g, 26, 326, 80, 92, 12, '#0c2334'); RR(g, 30, 322, 72, 20, 10, '#39566b'); RR(g, 52, 314, 28, 10, 5, '#39566b'); for (let i = 0; i < 3; i++) RR(g, 42 + i * 20, 352, 8, 52, 4, '#39566b');
}
