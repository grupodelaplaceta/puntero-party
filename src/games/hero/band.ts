import { drum, guitar, playMusic, sfx, voice, type Drum } from '../../client/audio.ts';
import { BASS, stepLen, TUNES, type Note, type Part, type Style, type Tune } from './chart.ts';
/** La banda de fondo: batería, percusión, bajo, guitarra y colchón según el estilo, con redobles y partes que van creciendo. */
type Row = [Drum, string, number];
const on = (s: string, i: number) => { const c = s[i % s.length]; return c === 'X' ? 1 : c === 'x' ? 0.62 : c === 'o' ? 0.34 : 0; };
interface Groove { gtr?: 'acustica' | 'espanola' | 'electrica'; base: Row[]; full: Row[]; strum: string; arp?: boolean; pad: number; fill: Drum }
/** Bajo: r fundamental, q quinta, o octava. Guitarra: X fuerte, x normal, o apagada. */
const G: Record<Style, Groove> = {
  // Pop de radio: acústica rasgueada, piano y batería que entra tarde.
  poprosa: { gtr: 'acustica', base: [['shaker', 'x.o.x.o.x.o.x.o.', 0.7]], full: [['bombo', 'X.....x.X.x.....', 1], ['caja', '....X.......X...', 1], ['plato', 'X.x.X.x.X.x.X.x.', 0.8], ['pandero', '....x.......x...', 0.9]], strum: 'X...x.xxo.xxX.xx', pad: 0.5, fill: 'tom' },
  // Latino eléctrico: guitarra con trémolo, batería rápida, timbales y metales.
  latino: { gtr: 'electrica', base: [['bombo', 'X...X...X...X...', 1], ['caja', '..o.X..o..o.X..o', 0.95], ['pandero', 'x.x.X.x.x.x.X.x.', 0.9]], full: [['timbal', 'X..X..X.x.X.X...', 0.6], ['cencerro', 'X.x.X.x.X.x.X.x.', 0.42], ['abierto', '..x...x...x...x.', 0.5]], strum: '', pad: 0, fill: 'timbal' },
  // Rumba pop: ventilador de española, cajón, palmas y coros.
  rumbapop: { gtr: 'espanola', base: [['cajon', 'X.....x...X.....', 1], ['cajonAgudo', '....X..o....X.xo', 0.9], ['palma', '..o...X...o.X...', 0.7]], full: [['palma', 'X.xX..X.X.xX..X.', 0.6], ['shaker', 'xoxoxoxoxoxoxoxo', 0.6], ['bombo', 'X.......X.......', 0.5]], strum: 'X.xoXoxXo.xoX.xX', pad: 0.2, fill: 'conga' },
  balada: { base: [['bombo', 'X.....x.X.......', 0.9], ['plato', 'x.o.x.o.x.o.x.o.', 0.8], ['aro', '....X.......X...', 1]], full: [['caja', '....X.......X...', 0.9], ['shaker', 'oxoxoxoxoxoxoxox', 0.7], ['palma', '....x.......x...', 0.5]], strum: '', arp: true, pad: 1, fill: 'tom' },
  samba: { base: [['surdo', 'x...X...x...X..x', 1], ['shaker', 'XoxoXoxoXoxoXoxo', 1], ['tamborim', 'X.X..X.X.X.X..X.', 0.8], ['caja', 'XooxoXooXooxoXox', 0.42]], full: [['cencerro', 'X.x.XX.x.X.x.XX.', 0.7], ['bombo', 'X..xX..xX..xX..x', 0.8], ['palma', '....X.......X...', 0.8], ['pito', 'X.XX............', 0.5]], strum: '..x..X..x..X..x.', pad: 0.5, fill: 'caja' },
  rumba: { base: [['bombo', 'X.....x...X.....', 1], ['palma', 'o..X..X.o.X.X...', 0.85], ['shaker', 'x.o.x.o.x.o.x.o.', 0.8], ['conga', 'o.x.o.xXo.x.o.xX', 0.8]], full: [['palma', 'X.x.X.x.X.x.X.xX', 0.6], ['cencerro', 'X...x...X...x...', 0.35], ['caja', '....X.......X..o', 0.55]], strum: 'X.xxoxX.oxX.xxox', pad: 0.3, fill: 'conga' },
  rock: { base: [['bombo', 'X.....x.X.x.....', 1], ['caja', '....X.......X...', 1], ['plato', 'X.x.X.x.X.x.X.x.', 0.9]], full: [['abierto', '..............X.', 0.8], ['palma', '....X.......X...', 0.8], ['pandero', '..x...x...x...x.', 0.7]], strum: 'X.oxX.x.X.oxX.x.', pad: 0.5, fill: 'tom' },
  disco: { base: [['bombo', 'X...X...X...X...', 1], ['palma', '....X.......X...', 1], ['abierto', '..X...X...X...X.', 0.75], ['plato', 'x.o.x.o.x.o.x.o.', 0.6]], full: [['shaker', 'xoxoxoxoxoxoxoxo', 0.7], ['cencerro', '..x..x....x..x..', 0.45], ['caja', '....x.......x..o', 0.6]], strum: '..X...X...X..xX.', pad: 0.8, fill: 'caja' },
  galope: { base: [['bombo', 'X.......X.......', 1], ['caja', '..xxX.xx..xxX.xx', 0.6], ['pandero', 'x.x.x.x.x.x.x.x.', 0.7]], full: [['palma', '....X.......X...', 0.9], ['plato', 'X.x.X.x.X.x.X.x.', 0.7], ['bombo', '....X.......X...', 0.9]], strum: '..X...X...X...X.', pad: 0.3, fill: 'caja' },
  misterio: { base: [['bombo', 'X.......X.......', 1], ['tamborim', 'x.x.x.x.x.x.x.x.', 0.5], ['aro', '....X.......X...', 0.9]], full: [['caja', '....X.......X..x', 0.9], ['plato', 'X.xxX.xxX.xxX.xx', 0.8], ['bombo', '......x...x.....', 1], ['palma', '....X.......X...', 0.7]], strum: '..x...x...x...x.', pad: 0.9, fill: 'tom' },
};
/** Toca un paso (semicorchea). `guide` es lo fuerte que suena la melodía por su cuenta. */
export function playStep(T: Tune, i: number, at: number, guide: number, light = false, mine?: Part) {
  const s = stepLen(T), b = Math.floor(i / 16), p = i % 16, g = G[T.style], bar = b % (T.lead.length / 16), cho = T.chorus !== undefined && bar >= T.chorus, full = T.chorus === undefined ? b >= 2 : cho || bar >= (T.style === 'poprosa' ? 4 : 2), big = T.chorus === undefined ? b >= 8 : cho, chord = T.chords[Math.floor((i % T.lead.length) / 8)], fill = b % 4 === 3 && p >= 12, r = chord.root > 6 ? chord.root - 12 : chord.root, tri = [r + 13, r + 13 + chord.third, r + 20];
  if (T.gag && bar % 4 === 3 && p === 8) setTimeout(() => sfx(T.gag!, { vol: 0.8 }), Math.max(0, at * 1000));
  // Parón: calla la banda y queda la gente.
  if (p >= 8 && T.breaks?.includes(bar)) { if (p === 8 || p === 12) { drum('eh', at, 1); drum('palma', at, 1); drum('bombo', at, 1); } if (p === 14 || p === 15) drum('caja', at, 0.7); if (p === 8) tri.forEach((q) => voice('metal', q + 12, T.root, s, at, 1)); return; }
  const less = (q: Part) => (mine === q ? 0.35 : 1), db = less('bateria'), dg = less('guitarra');
  for (const [d, row, v] of g.base) { const k = on(row, p); if (k && !(fill && (d === 'caja' || d === 'palma'))) drum(d, at, k * v * db); }
  if (full) for (const [d, row, v] of g.full) { const k = on(row, p); if (k && !(light && d === 'shaker') && (d !== 'pito' || b % 4 === 0)) drum(d, at, k * v * db); }
  // Estribillo: entra todo.
  if (cho) { if (T.style === 'balada') { if (p % 4 === 0) drum('bombo', at, 0.8); if (p % 4 === 2) drum('abierto', at, 0.6); if (p % 2 === 0) tri.forEach((q, j) => voice('guitarra', q + (p % 4 ? 12 : 0), T.root, s * 1.8, at + j * 0.008, 0.6)); } if (T.style === 'rumba' && p % 2 === 1 && p > 4) voice('guitarra', [tri[2], r + 25, tri[1] + 12, tri[2] + 12][(p >> 1) % 4], T.root, s * 1.5, at, 0.9); if (T.brass && !g.gtr && on(T.brass, p)) tri.forEach((q) => voice('metal', q + 12, T.root, s * 1.6, at, 1.1)); if (p === 0 && bar % 4 === 0) drum('eh', at, 0.8); }
  if (fill) { drum(g.fill, at, 0.55 + (p - 12) * 0.14, 1 - (p - 12) * 0.13); drum(g.fill, at + s / 2, 0.45, 0.95 - (p - 12) * 0.13); } if (p === 0 && b % 4 === 0) drum('crash', at, b ? 0.9 : 0.6);
  const n = BASS[T.style][p]; if (n !== '.') voice('bajo', r + 1 + (n === 'q' ? 7 : n === 'o' ? 12 : 0), T.root, s * 1.7, at, less('bajo'));
  const six = [r + 1, r + 8, r + 13, r + 13 + chord.third, r + 20, r + 25];
  if (g.gtr) {
    const k = on(g.strum || '.', p), up = p % 4 === 2 || p % 4 === 3; if (k) { const l = up ? six.slice(2).reverse() : six; l.forEach((q, j) => guitar(g.gtr!, q, T.root, k < 0.5 ? s * 0.5 : s * 3.2, at + j * (T.style === 'rumbapop' ? 0.006 : 0.011), k * (up ? 0.42 : 0.5) * dg, k < 0.5)); }
    if (T.style === 'latino') { if (p % 2 === 0) guitar('electrica', [six[2], six[2], six[4], six[2], six[5], six[4], six[3], six[4]][p / 2], T.root, s * 1.8, at, (p % 4 ? 0.6 : 0.85) * dg); if (cho && (p === 4 || p === 12)) six.slice(2).forEach((q, j) => guitar('electrica', q, T.root, s * 1.2, at + j * 0.005, 0.4)); if (T.brass && (cho ? on(T.brass, p) : bar % 2 === 1 && (p === 10 || p === 12 || p === 13))) { const L = cho && p === 8 ? s * 2.4 : s * 1.3; for (const q of [six[3], six[4], six[5]]) voice('trompeta', q + 12, T.root, L, at, 0.8); } }
    if (T.style === 'poprosa') { if (bar < 4 && p % 2 === 0) guitar('acustica', six[[0, 2, 3, 4, 5, 4, 3, 2][p / 2]], T.root, s * 5, at, 0.75); if (full && p % 8 === 0) six.slice(2).forEach((q) => voice('piano', q + 12, T.root, s * 7, at, 0.6)); if (cho && p % 4 === 2) voice('piano', six[5] + 12, T.root, s * 3, at, 0.5); }
    if (T.style === 'rumbapop' && !T.lead[i % T.lead.length] && bar % 2 === 1 && p >= 9) guitar('espanola', [six[5], six[4], six[5] + 2, six[5] + (chord.minor ? 3 : 4), six[5], six[4], six[3]][p - 9], T.root, s * 1.6, at, 0.85);
  }
  const k = on((!g.gtr && g.strum) || '.', p); if (k) tri.forEach((q, j) => voice('guitarra', q, T.root, k < 0.5 ? s * 0.4 : s * 1.9, at + j * 0.009, k)); if (g.arp && p % 2 === 0) voice('guitarra', [...tri, r + 25][[0, 1, 2, 3, 2, 1, 2, 1][(p / 2) % 8]], T.root, s * 3.6, at, 0.95);
  if (p % 8 === 0 && g.pad && !light) tri.forEach((q) => voice('colchon', q, T.root, s * 8, at, g.pad)); if (big && p === 0) tri.forEach((q) => voice('metal', q + 12, T.root, s * 2, at, 0.8)); if (big && p === 6) tri.forEach((q) => voice('metal', q + 12, T.root, s * 1.4, at, 0.55));
  const m = T.lead[i % T.lead.length]; if (m && guide && cho && g.gtr && chord) { const t3 = [...tri, ...tri.map((q) => q + 12)].filter((q) => q < m && m - q > 2).pop(); if (t3) voice('coro', t3, T.root, Math.max(0.14, T.len[i % T.lead.length] * s * 0.9), at, guide); }
  if (m && guide) voice(g.gtr ? 'voz' : 'guia', m, T.root, Math.max(0.14, T.len[i % T.lead.length] * s * 0.92), at, guide);
}
/** Lo que suena cuando aciertas, según tu instrumento. */
export function playHit(T: Tune, n: Note, part: Part) {
  const s = stepLen(T), c = T.chords[Math.floor((n.step % T.lead.length) / 8)], r = c.root > 6 ? c.root - 12 : c.root, k = G[T.style].gtr;
  if (part === 'voz') voice(k ? 'voz' : 'solo', n.semi, T.root, Math.max(0.28, n.len), 0, k ? 1.5 : 1); else if (part === 'bajo') { const q = BASS[T.style][n.step % 16]; voice('bajo', r + 1 + (q === 'q' ? 7 : q === 'o' ? 12 : 0), T.root, s * 2.2, 0, 1.5); }
  else if (part === 'guitarra') [r + 1, r + 8, r + 13, r + 13 + c.third, r + 20, r + 25].forEach((q, j) => guitar(k ?? 'acustica', q, T.root, s * 4, j * 0.01, 0.85)); else drum((['bombo', 'caja', 'plato', T.style === 'latino' || T.style === 'samba' ? 'timbal' : 'crash'] as const)[n.lane], 0, n.lane === 2 ? 2 : 1.35);
}
/** Escucha previa desde la sala. Devuelve cómo pararla. */
export function preview(id: string): () => void {
  const T = TUNES[Number(id)]; if (!T) return () => {}; playMusic(null); const t0 = performance.now() / 1000 + 0.12, s = stepLen(T); let i = T.lead[0] ? 0 : 0;
  const go = () => { const now = performance.now() / 1000 - t0; if (i * s < now - 0.3) i = Math.ceil(now / s); while (i * s < now + 0.2) { playStep(T, i, i * s - now, 1.25); i++; } }; go(); const h = window.setInterval(go, 50); return () => clearInterval(h);
}
