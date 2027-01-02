import { drum, playMusic, sfx, voice, type Drum } from '../../client/audio.ts';
import { stepLen, TUNES, type Style, type Tune } from './chart.ts';
/** La banda de fondo: batería, percusión, bajo, guitarra y colchón según el estilo, con redobles y partes que van creciendo. */
type Row = [Drum, string, number];
const on = (s: string, i: number) => { const c = s[i % s.length]; return c === 'X' ? 1 : c === 'x' ? 0.62 : c === 'o' ? 0.34 : 0; };
interface Groove { base: Row[]; full: Row[]; bass: string; strum: string; arp?: boolean; pad: number; fill: Drum }
/** Bajo: r fundamental, q quinta, o octava. Guitarra: X fuerte, x normal, o apagada. */
const G: Record<Style, Groove> = {
  balada: { base: [['bombo', 'X.....x.X.......', 0.9], ['plato', 'x.o.x.o.x.o.x.o.', 0.8], ['aro', '....X.......X...', 1]], full: [['caja', '....X.......X...', 0.9], ['shaker', 'oxoxoxoxoxoxoxox', 0.7], ['palma', '....x.......x...', 0.5]], bass: 'r.....r.r...q...', strum: '', arp: true, pad: 1, fill: 'tom' },
  samba: { base: [['surdo', 'x...X...x...X..x', 1], ['shaker', 'XoxoXoxoXoxoXoxo', 1], ['tamborim', 'X.X..X.X.X.X..X.', 0.8], ['caja', 'XooxoXooXooxoXox', 0.42]], full: [['cencerro', 'X.x.XX.x.X.x.XX.', 0.7], ['bombo', 'X..xX..xX..xX..x', 0.8], ['palma', '....X.......X...', 0.8], ['pito', 'X.XX............', 0.5]], bass: 'r..rq..qr..ro..q', strum: '..x..X..x..X..x.', pad: 0.5, fill: 'caja' },
  rumba: { base: [['bombo', 'X.....x...X.....', 1], ['palma', 'o..X..X.o.X.X...', 0.85], ['shaker', 'x.o.x.o.x.o.x.o.', 0.8], ['conga', 'o.x.o.xXo.x.o.xX', 0.8]], full: [['palma', 'X.x.X.x.X.x.X.xX', 0.6], ['cencerro', 'X...x...X...x...', 0.35], ['caja', '....X.......X..o', 0.55]], bass: 'r.....q.o...q...', strum: 'X.xxoxX.oxX.xxox', pad: 0.3, fill: 'conga' },
  rock: { base: [['bombo', 'X.....x.X.x.....', 1], ['caja', '....X.......X...', 1], ['plato', 'X.x.X.x.X.x.X.x.', 0.9]], full: [['abierto', '..............X.', 0.8], ['palma', '....X.......X...', 0.8], ['pandero', '..x...x...x...x.', 0.7]], bass: 'r.r.r.r.r.r.q.o.', strum: 'X.oxX.x.X.oxX.x.', pad: 0.5, fill: 'tom' },
  disco: { base: [['bombo', 'X...X...X...X...', 1], ['palma', '....X.......X...', 1], ['abierto', '..X...X...X...X.', 0.75], ['plato', 'x.o.x.o.x.o.x.o.', 0.6]], full: [['shaker', 'xoxoxoxoxoxoxoxo', 0.7], ['cencerro', '..x..x....x..x..', 0.45], ['caja', '....x.......x..o', 0.6]], bass: 'r.o.r.o.r.o.r.o.', strum: '..X...X...X..xX.', pad: 0.8, fill: 'caja' },
  galope: { base: [['bombo', 'X.......X.......', 1], ['caja', '..xxX.xx..xxX.xx', 0.6], ['pandero', 'x.x.x.x.x.x.x.x.', 0.7]], full: [['palma', '....X.......X...', 0.9], ['plato', 'X.x.X.x.X.x.X.x.', 0.7], ['bombo', '....X.......X...', 0.9]], bass: 'r...q...r...q...', strum: '..X...X...X...X.', pad: 0.3, fill: 'caja' },
  misterio: { base: [['bombo', 'X.......X.......', 1], ['tamborim', 'x.x.x.x.x.x.x.x.', 0.5], ['aro', '....X.......X...', 0.9]], full: [['caja', '....X.......X..x', 0.9], ['plato', 'X.xxX.xxX.xxX.xx', 0.8], ['bombo', '......x...x.....', 1], ['palma', '....X.......X...', 0.7]], bass: 'r...o...r...o.q.', strum: '..x...x...x...x.', pad: 0.9, fill: 'tom' },
};
/** Toca un paso (semicorchea). `guide` es lo fuerte que suena la melodía por su cuenta. */
export function playStep(T: Tune, i: number, at: number, guide: number, light = false) {
  const s = stepLen(T), b = Math.floor(i / 16), p = i % 16, g = G[T.style], bar = b % (T.lead.length / 16), cho = T.chorus !== undefined && bar >= T.chorus, full = T.chorus === undefined ? b >= 2 : cho || bar >= 2, big = T.chorus === undefined ? b >= 8 : cho, chord = T.chords[Math.floor((i % T.lead.length) / 8)], fill = b % 4 === 3 && p >= 12, r = chord.root > 6 ? chord.root - 12 : chord.root, tri = [r + 13, r + 13 + chord.third, r + 20];
  if (T.gag && bar % 4 === 3 && p === 8) setTimeout(() => sfx(T.gag!, { vol: 0.8 }), Math.max(0, at * 1000));
  // Parón: calla la banda y queda la gente.
  if (p >= 8 && T.breaks?.includes(bar)) { if (p === 8 || p === 12) { drum('eh', at, 1); drum('palma', at, 1); drum('bombo', at, 1); } if (p === 14 || p === 15) drum('caja', at, 0.7); if (p === 8) tri.forEach((q) => voice('metal', q + 12, T.root, s, at, 1)); return; }
  for (const [d, row, v] of g.base) { const k = on(row, p); if (k && !(fill && (d === 'caja' || d === 'palma'))) drum(d, at, k * v); }
  if (full) for (const [d, row, v] of g.full) { const k = on(row, p); if (k && !(light && d === 'shaker') && (d !== 'pito' || b % 4 === 0)) drum(d, at, k * v); }
  // Estribillo: entra todo.
  if (cho) { if (T.style === 'balada') { if (p % 4 === 0) drum('bombo', at, 0.8); if (p % 4 === 2) drum('abierto', at, 0.6); if (p % 2 === 0) tri.forEach((q, j) => voice('guitarra', q + (p % 4 ? 12 : 0), T.root, s * 1.8, at + j * 0.008, 0.6)); } if (T.style === 'rumba' && p % 2 === 1 && p > 4) voice('guitarra', [tri[2], r + 25, tri[1] + 12, tri[2] + 12][(p >> 1) % 4], T.root, s * 1.5, at, 0.9); if (T.brass && on(T.brass, p)) tri.forEach((q) => voice('metal', q + 12, T.root, s * 1.6, at, 1.1)); if (p === 0 && bar % 4 === 0) drum('eh', at, 0.8); }
  if (fill) { drum(g.fill, at, 0.55 + (p - 12) * 0.14, 1 - (p - 12) * 0.13); drum(g.fill, at + s / 2, 0.45, 0.95 - (p - 12) * 0.13); } if (p === 0 && b % 4 === 0) drum('crash', at, b ? 0.9 : 0.6);
  const n = g.bass[p]; if (n !== '.') voice('bajo', r + 1 + (n === 'q' ? 7 : n === 'o' ? 12 : 0), T.root, s * 1.7, at, 1);
  const k = on(g.strum || '.', p); if (k) tri.forEach((q, j) => voice('guitarra', q, T.root, k < 0.5 ? s * 0.4 : s * 1.9, at + j * 0.009, k)); if (g.arp && p % 2 === 0) voice('guitarra', [...tri, r + 25][[0, 1, 2, 3, 2, 1, 2, 1][(p / 2) % 8]], T.root, s * 3.6, at, 0.95);
  if (p % 8 === 0 && g.pad && !light) tri.forEach((q) => voice('colchon', q, T.root, s * 8, at, g.pad)); if (big && p === 0) tri.forEach((q) => voice('metal', q + 12, T.root, s * 2, at, 0.8)); if (big && p === 6) tri.forEach((q) => voice('metal', q + 12, T.root, s * 1.4, at, 0.55));
  const m = T.lead[i % T.lead.length]; if (m && guide) voice('guia', m, T.root, Math.max(0.14, T.len[i % T.lead.length] * s * 0.92), at, guide);
}
/** Escucha previa desde la sala. Devuelve cómo pararla. */
export function preview(id: string): () => void {
  const T = TUNES[Number(id)]; if (!T) return () => {}; playMusic(null); const t0 = performance.now() / 1000 + 0.12, s = stepLen(T); let i = T.lead[0] ? 0 : 0;
  const go = () => { const now = performance.now() / 1000 - t0; if (i * s < now - 0.3) i = Math.ceil(now / s); while (i * s < now + 0.2) { playStep(T, i, i * s - now, 1.25); i++; } }; go(); const h = window.setInterval(go, 50); return () => clearInterval(h);
}
