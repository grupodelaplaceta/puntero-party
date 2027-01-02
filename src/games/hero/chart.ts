/**
 * Canciones. Las conocidas son de dominio público (populares o de autor fallecido hace más de 80 años), con arreglo nuestro;
 * las tres primeras son propias. Nada de éxitos actuales: una versión retocada sigue siendo una versión y necesita licencia.
 * Servidor y móvil sacan la misma partitura: mismo número, mismas notas.
 */
export type Style = 'balada' | 'samba' | 'rumba' | 'rock' | 'disco' | 'galope' | 'misterio';
export interface Chord { root: number; third: number; minor: boolean }
export interface Tune { name: string; from: string; bpm: number; root: number; style: Style; minor?: boolean; mood?: 'rosa' | 'carnaval' | 'oro'; /** Compás donde entra el estribillo, parones con «¡eh!» y golpes de metales. */ chorus?: number; breaks?: number[]; brass?: string; lead: number[]; len: number[]; chords: Chord[] }
/** «semitono/semicorcheas», compases de 16 entre barras. 13 = tónica. Un compás mal contado se detecta al arrancar. */
const raw: (Omit<Tune, 'lead' | 'len' | 'chords'> & { m: string })[] = [
  { name: 'Ramo de Farolas', from: 'Original, pop rosa con estribillo', mood: 'rosa', style: 'balada', bpm: 110, root: 138.6, chorus: 8, breaks: [7], m: '8/2 12/2 13/4 -/2 15/2 13/4|12/2 10/2 8/4 10/8|10/2 13/2 15/4 -/2 17/2 15/4|13/4 12/4 15/8|8/2 12/2 13/4 -/2 17/2 15/4|13/2 12/2 10/4 13/8|10/2 12/2 13/2 15/2 17/4 18/4|20/8 -/8|25/6 24/2 20/4 17/4|22/6 20/2 18/8|18/2 20/2 22/4 25/4 22/4|20/12 17/2 18/2|20/6 25/2 24/4 20/4|22/4 18/4 17/2 15/2 13/4|15/2 17/2 18/4 20/4 15/4|13/16' },
  { name: 'Carnaval en la Rotonda', from: 'Original, latina con trompetas y confeti', mood: 'carnaval', style: 'samba', bpm: 154, root: 146.8, minor: true, chorus: 8, breaks: [7, 15], brass: 'X..X....X.X.....', m: '13/2 -/2 13/2 12/2 13/2 16/2 15/4|13/2 -/2 8/2 11/2 12/8|15/2 -/2 15/2 13/2 15/2 18/2 16/4|15/4 12/4 13/8|16/2 -/2 16/2 15/2 16/2 20/2 18/4|16/2 -/2 13/2 15/2 16/8|18/2 16/2 15/2 13/2 12/4 15/4|20/8 -/8|25/3 24/1 21/4 20/2 21/2 18/4|23/3 21/1 20/4 16/8|18/3 20/1 21/4 23/2 21/2 18/4|20/4 24/4 20/8|25/3 28/1 27/4 25/2 23/2 21/4|23/2 21/2 20/4 16/4 13/4|18/2 18/2 16/2 15/2 12/4 15/4|13/8 -/8' },
  { name: 'Rumbita del Cuñao', from: 'Original, rumba con guitarra y palmas', mood: 'oro', style: 'rumba', bpm: 118, root: 123.5, chorus: 8, breaks: [7, 15], m: '-/2 8/2 12/2 13/2 15/2 13/4 10/2|-/2 10/2 13/2 15/2 17/8|-/2 17/2 18/2 17/2 15/2 13/4 12/2|10/2 12/2 13/4 8/8|-/2 8/2 12/2 13/2 17/2 15/4 13/2|-/2 13/2 15/2 17/2 18/8|20/2 18/2 17/2 15/2 13/2 12/2 10/4|12/4 15/4 -/8|20/2 22/2 20/2 17/4 13/2 17/4|18/2 20/2 18/2 15/4 10/2 15/4|17/2 18/2 17/2 13/4 10/2 13/4|12/2 13/2 15/2 17/2 15/8|20/2 22/2 25/2 22/4 20/2 17/4|18/2 22/2 20/2 18/4 15/2 18/4|17/2 15/2 13/2 12/2 10/2 12/2 15/4|13/8 -/8' },
  { name: 'Himno a la Lejía', from: 'Himno a la alegría, de Beethoven', style: 'rock', bpm: 152, root: 146.8, m: '17/4 17/4 18/4 20/4|20/4 18/4 17/4 15/4|13/4 13/4 15/4 17/4|17/6 15/2 15/8|17/4 17/4 18/4 20/4|20/4 18/4 17/4 15/4|13/4 13/4 15/4 17/4|15/6 13/2 13/8|15/4 15/4 17/4 13/4|15/4 17/2 18/2 17/4 13/4|15/4 17/2 18/2 17/4 15/4|13/4 15/4 8/8|17/4 17/4 18/4 20/4|20/4 18/4 17/4 15/4|13/4 13/4 15/4 17/4|15/6 13/2 13/8' },
  { name: 'La Cucurucha', from: 'La cucaracha, popular', style: 'rumba', bpm: 132, root: 130.8, m: '-/10 8/2 8/2 8/2|13/6 17/4 8/2 8/2 8/2|13/6 17/10|13/4 13/2 12/2 12/2 10/2 10/2 8/2|8/10 8/2 8/2 8/2|12/6 15/4 8/2 8/2 8/2|12/6 15/10|20/4 22/2 20/2 18/2 17/2 15/4|13/16' },
  { name: 'Cascabollos', from: 'Jingle Bells, de J. Pierpont', style: 'disco', bpm: 172, root: 130.8, m: '17/4 17/4 17/8|17/4 17/4 17/8|17/4 20/4 13/6 15/2|17/16|18/4 18/4 18/6 18/2|18/4 17/4 17/4 17/2 17/2|17/4 15/4 15/4 17/4|15/8 20/8|17/4 17/4 17/8|17/4 17/4 17/8|17/4 20/4 13/6 15/2|17/16|18/4 18/4 18/6 18/2|18/4 17/4 17/4 17/2 17/2|20/4 20/4 18/4 15/4|13/16' },
  { name: 'Vendo Cajas, Razón Aquí', from: 'Korobéiniki, popular rusa', style: 'disco', minor: true, bpm: 144, root: 110, m: '20/4 15/2 16/2 18/4 16/2 15/2|13/4 13/2 16/2 20/4 18/2 16/2|15/6 16/2 18/4 20/4|16/4 13/4 13/8|-/2 18/4 21/2 25/4 23/2 21/2|20/6 16/2 20/4 18/2 16/2|15/4 15/2 16/2 18/4 20/4|16/4 13/4 13/8' },
  { name: 'El Cancán del Súper', from: 'Galop infernal, de Offenbach', style: 'galope', bpm: 132, root: 130.8, m: '15/2 18/2 17/2 15/2 20/4 20/4|20/2 22/2 17/2 18/2 15/4 15/4|15/2 18/2 17/2 15/2 13/2 25/2 24/2 22/2|20/2 18/2 17/2 15/2 13/8|15/2 18/2 17/2 15/2 20/4 20/4|20/2 22/2 17/2 18/2 15/4 15/4|15/2 18/2 17/2 15/2 13/2 20/2 15/2 17/2|13/16' },
  { name: 'En la Cueva del Montacargas', from: 'En la gruta del rey de la montaña, de Grieg', style: 'misterio', minor: true, bpm: 126, root: 123.5, m: '13/2 15/2 16/2 18/2 20/2 16/2 20/4|19/2 15/2 19/4 18/2 14/2 18/4|13/2 15/2 16/2 18/2 20/2 16/2 20/2 25/2|23/2 20/2 16/2 20/2 23/8|13/2 15/2 16/2 18/2 20/2 16/2 20/4|19/2 15/2 19/4 18/2 14/2 18/4|13/2 15/2 16/2 18/2 20/2 16/2 20/2 25/2|23/2 20/2 16/2 20/2 13/8' },
  { name: 'Guillermo Tal', from: 'Guillermo Tell, de Rossini', style: 'galope', bpm: 126, root: 130.8, m: '8/1 8/1 8/2 8/1 8/1 8/2 8/1 8/1 13/2 15/2 17/2|8/1 8/1 8/2 8/1 8/1 13/2 17/1 17/1 15/2 12/2 8/2|8/1 8/1 8/2 8/1 8/1 8/2 8/1 8/1 13/2 15/2 17/2|13/1 17/1 20/6 18/1 17/1 15/2 13/2 17/2|8/1 8/1 8/2 8/1 8/1 8/2 8/1 8/1 13/2 15/2 17/2|8/1 8/1 8/2 8/1 8/1 13/2 17/1 17/1 15/2 12/2 8/2|8/1 8/1 8/2 8/1 8/1 8/2 8/1 8/1 13/2 15/2 17/2|13/1 17/1 20/6 18/1 17/1 15/2 13/4' },
];
const TRIADS = { mayor: [[0, 4, 0], [5, 4, 0.2], [7, 4, 0.2], [9, 3, 1.4], [2, 3, 1.8]], menor: [[0, 3, 0], [7, 4, 0.2], [5, 3, 0.4], [8, 4, 1.2], [3, 4, 1.4], [10, 4, 1.4]] };
/** Acorde que mejor acompaña a cada medio compás. */
function harmony(lead: number[], len: number[], minor: boolean): Chord[] {
  const out: Chord[] = []; for (let b = 0; b < lead.length; b += 8) { let best: Chord = { root: 0, third: minor ? 3 : 4, minor }, top = -1e9; for (const [root, third, cost] of TRIADS[minor ? 'menor' : 'mayor']) { let s = -cost + (out.length && out[out.length - 1].root === root ? 1.3 : 0); for (let i = b; i < b + 8; i++) if (lead[i]) { const p = (((lead[i] - 13 - root) % 12) + 12) % 12, w = Math.min(len[i], b + 8 - i) * (i === b ? 1.4 : 1); s += p === 0 || p === third || p === 7 ? w : -w * 0.7; } if (b === 0) s += root ? 0 : 3; if (b >= lead.length - 8) s += root ? 0 : 6; if (s > top) { top = s; best = { root, third, minor: third === 3 }; } } out.push(best); } return out;
}
export const TUNES: Tune[] = raw.map(({ m, ...t }) => {
  const lead: number[] = [], len: number[] = []; for (const [k, bar] of m.split('|').entries()) { const at = lead.length; for (const w of bar.trim().split(/\s+/)) { const [a, d] = w.split('/'); lead.push(a === '-' ? 0 : Number(a), ...Array(Number(d) - 1).fill(0)); len.push(Number(d), ...Array(Number(d) - 1).fill(0)); } if (lead.length - at !== 16) throw new Error(`${t.name}: el compás ${k + 1} suma ${lead.length - at}`); }
  return { ...t, lead, len, chords: harmony(lead, len, !!t.minor) };
});
export const LEAD_IN = 2.4, stepLen = (t: Tune) => 60 / t.bpm / 4;
export interface Note { t: number; lane: number; len: number; semi: number }
export function chart(k: number, duration: number, diff: number): Note[] {
  const T = TUNES[k], s = stepLen(T), out: Note[] = [], L = T.lead, set = [...new Set(L.filter(Boolean))].sort((a, b) => a - b), gap = [0.5, 0.27, 0.12][diff]; let prev = -9, last = -1, rep = 0;
  for (let i = 0; LEAD_IN + i * s < duration - 1.2; i++) {
    const v = L[i % L.length]; if (!v || (i - prev) * s < gap - 0.005) continue;
    const g = T.len[i % L.length]; prev = i; let lane = Math.min(3, Math.floor((set.indexOf(v) / set.length) * 4)); rep = lane === last ? rep + 1 : 0; if (rep > 3) { lane += lane < 3 ? 1 : -1; rep = 0; } last = lane;
    out.push({ t: LEAD_IN + i * s, lane, len: g >= 8 ? (Math.min(g, 12) - 3) * s : 0, semi: v });
  }
  return out;
}
export const laneOf = (x: number) => Math.min(3, Math.max(0, Math.floor((x - 200) / 100)));
