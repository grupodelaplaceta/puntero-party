/**
 * Canciones de siempre, todas de autor fallecido hace más de 80 años o populares (obra de dominio público), tocadas a nuestra manera:
 * otro compás, otro tempo y notas cambiadas. Nada de éxitos actuales: una versión retocada sigue siendo una versión y necesita licencia.
 * Servidor y móvil sacan la misma partitura: mismo número, mismas notas.
 */
export interface Tune { name: string; from: string; bpm: number; root: number; lead: number[]; bass: number[]; chords: number[][]; kick: number[]; snare: number[]; hat: number[]; mood?: 'rosa' | 'carnaval' | 'oro' }
const n = (s: string) => s.trim().split(/\s+/).map((w) => (w === '.' ? 0 : Number(w)));
/** Negras a semicorcheas: «nota/duración» en semicorcheas. */
const m = (s: string) => s.trim().split(/\s+/).flatMap((w) => { const [a, d = '2'] = w.split('/'); return [a === '-' ? 0 : Number(a), ...Array(Number(d) - 1).fill(0)]; });
const ROCK = { kick: [1, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0], hat: [0, 0, 1, 0] }, FUNK = { kick: [1, 0, 0, 1, 0, 0, 1, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0], hat: [1, 0, 1, 1] };
export const TUNES: Tune[] = [
  // Tres canciones propias, compuestas para el juego, cada una con su decorado.
  { name: 'Ramo de Farolas', from: 'Original de Puntero Party', mood: 'rosa', bpm: 104, root: 138.6, kick: [1, 0, 0, 0, 0, 0, 1, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0], hat: [1, 0, 1, 0], bass: n('1 . . . 8 . 1 . 10 . . . 5 . 10 .'), chords: [[5, 8, 13], [5, 10, 13], [6, 10, 13], [3, 8, 12]],
    lead: m('8/2 13/2 17/4 15/2 13/2 10/4 8/2 10/2 13/2 15/2 20/8 18/2 17/2 15/2 10/2 13/4 15/4 12/2 15/2 20/2 17/2 15/8 22/2 20/2 17/4 20/2 17/2 13/4 15/2 17/2 18/2 22/2 20/8 18/4 15/2 18/2 17/4 13/2 10/2 12/2 13/2 15/2 12/2 13/8') },
  { name: 'Carnaval en la Rotonda', from: 'Original de Puntero Party', mood: 'carnaval', bpm: 168, root: 146.8, kick: [1, 0, 0, 1, 1, 0, 0, 0], snare: [0, 0, 1, 0, 0, 1, 1, 0], hat: [1, 1, 1, 1], bass: n('1 . . 1 . . 8 . 4 . . 4 . . 11 .'), chords: [[1, 4, 8], [4, 8, 11], [6, 9, 13], [8, 12, 15]],
    lead: m('20/1 20/1 18/2 16/2 20/4 13/2 16/2 18/2 21/1 21/1 20/2 18/2 21/4 16/2 18/4 20/2 23/2 20/2 16/2 18/2 15/2 16/4 13/2 16/1 18/1 20/2 25/4 24/2 20/4 25/2 25/2 23/2 21/2 20/4 18/2 21/2 20/1 18/1 16/2 15/2 18/2 20/4 12/2 15/2 13/2 13/2 16/2 20/2 25/8') },
  { name: 'Rumbita del Cuñao', from: 'Original de Puntero Party', mood: 'oro', bpm: 122, root: 123.5, kick: [1, 0, 0, 1, 0, 0, 1, 0], snare: [0, 0, 0, 1, 0, 0, 1, 0], hat: [1, 0, 1, 1], bass: n('1 . . 5 . . 8 . 6 . . 10 . . 8 .'), chords: [[5, 8, 13], [6, 10, 13], [3, 8, 12], [5, 8, 13]],
    lead: m('13/2 17/1 20/3 17/2 22/2 20/4 17/2 18/2 15/1 18/3 22/2 20/2 18/2 17/4 15/2 20/1 15/3 12/2 15/2 18/4 17/2 17/2 13/1 17/3 20/2 25/8 25/2 22/1 25/3 22/2 20/2 17/4 20/2 22/2 18/1 22/3 18/2 17/2 15/4 13/2 12/2 15/1 18/3 20/2 18/2 15/2 17/2 13/2 8/2 12/2 13/10') },
  { name: 'Himno a la Lejía', from: 'Himno a la alegría, Beethoven', bpm: 138, root: 146.8, ...ROCK, bass: n('1 . 1 8 . 1 . 8 8 . 8 15 . 8 . 15'), chords: [[5, 8, 13], [3, 8, 12], [5, 8, 13], [3, 8, 12]],
    lead: m('17/3 17/1 18/2 20/2 20/2 18/2 17/2 15/2 13/3 13/1 15/2 17/2 17/3 15/3 15/2 17/2 17/2 18/2 20/4 18/2 17/2 15/2 13/2 25/2 15/2 17/2 15/3 13/1 13/8 15/2 15/2 17/2 13/2 15/2 17/1 18/1 17/2 13/2 15/2 17/1 18/1 17/2 15/2 13/2 15/2 8/4 17/2 17/2 18/2 20/3 20/1 18/2 17/2 15/2 13/2 13/2 15/2 17/2 15/2 13/2 13/8') },
  { name: 'La Cucurucha', from: 'La cucaracha, popular', bpm: 126, root: 130.8, ...FUNK, bass: n('1 . . 8 . . 1 . 1 . . 8 . . 5 .'), chords: [[5, 8, 13], [5, 8, 13], [3, 8, 12], [5, 8, 13]],
    lead: m('8/1 8/1 8/1 13/3 17/2 8/1 8/1 8/1 13/3 17/4 13/2 13/2 12/2 12/2 10/2 10/2 8/8 8/1 8/1 8/1 12/3 15/2 8/1 8/1 8/1 12/3 15/4 20/2 22/2 20/2 18/2 17/2 15/2 13/8 20/2 20/1 20/1 22/2 20/4 17/2 20/2 25/4 22/2 20/2 18/2 18/8 18/2 17/2 15/2 20/2 15/2 12/2 13/6') },
  { name: 'Cascabollos', from: 'Jingle Bells, J. Pierpont', bpm: 148, root: 130.8, ...ROCK, bass: n('1 . 8 . 1 . 8 . 6 . 13 . 8 . 15 .'), chords: [[5, 8, 13], [5, 8, 13], [6, 10, 13], [3, 8, 12]],
    lead: m('17/2 17/2 17/4 17/2 17/2 17/4 17/2 20/2 13/3 15/1 17/8 18/2 18/2 18/3 18/1 18/2 17/2 17/2 17/1 17/1 17/2 15/2 15/2 17/2 15/4 20/4 17/2 17/1 17/1 17/4 17/2 20/2 25/4 20/2 20/2 13/3 15/1 17/8 18/2 22/2 18/3 18/1 18/2 17/2 17/2 17/1 17/1 20/2 20/2 18/2 15/2 13/8') },
  { name: 'Para Él Pisa', from: 'Para Elisa, Beethoven', bpm: 116, root: 110, ...FUNK, bass: n('1 . . 8 . . 13 . 1 . . 8 . . 11 .'), chords: [[4, 8, 13], [4, 8, 13], [5, 8, 12], [4, 8, 13]],
    lead: m('20/1 19/1 20/2 19/1 20/2 15/2 18/1 16/2 13/5 4/1 8/1 13/2 15/5 8/1 12/1 15/2 16/5 8/1 20/1 19/1 20/2 19/1 20/2 15/2 18/1 16/2 13/5 4/1 8/1 13/2 15/5 8/1 16/2 15/2 13/8 15/1 16/1 18/2 20/5 11/1 21/2 20/2 18/5 9/1 20/2 18/2 16/5 8/1 18/2 16/2 15/8') },
  { name: 'El Cancán del Súper', from: 'Galop infernal, Offenbach', bpm: 160, root: 130.8, ...ROCK, bass: n('1 . 8 . 1 . 8 . 3 . 8 . 3 . 8 .'), chords: [[5, 8, 13], [3, 8, 12], [3, 8, 12], [5, 8, 13]],
    lead: m('13/4 15/2 18/1 17/1 15/2 20/2 20/4 20/1 22/1 17/1 18/1 15/4 15/4 15/2 18/1 17/1 15/2 13/2 25/2 24/1 22/1 20/2 18/1 17/1 15/2 13/2 13/4 15/2 18/1 17/1 15/2 20/2 20/4 20/1 22/1 17/1 18/1 15/4 15/4 15/2 18/1 17/1 15/2 13/2 20/2 15/2 17/2 13/10') },
  { name: 'En la Cueva del Rey del Montacargas', from: 'Peer Gynt, Grieg', bpm: 136, root: 110, ...FUNK, bass: n('1 . 8 . 1 . 8 . 1 . 8 . 1 1 8 8'), chords: [[1, 8, 13], [1, 8, 13], [4, 11, 16], [1, 8, 13]],
    lead: m('13/2 15/2 16/2 18/2 20/2 16/2 20/4 19/2 15/2 19/4 18/2 14/2 18/4 13/2 15/2 16/2 18/2 20/2 16/2 20/2 25/2 23/2 20/2 16/2 20/2 23/8 25/2 23/1 23/1 20/2 16/2 20/2 16/2 20/4 19/2 15/2 19/4 18/2 14/2 18/4 13/2 15/2 16/2 18/2 20/2 16/2 20/2 25/2 20/2 16/2 13/2 13/6') },
];
// Cada melodía ocupa compases enteros: se rellena con silencio.
for (const t of TUNES) while (t.lead.length % 16) t.lead.push(0);
export const LEAD_IN = 2.4, stepLen = (t: Tune) => 60 / t.bpm / 4;
export interface Note { t: number; lane: number; len: number; semi: number }
export function chart(k: number, duration: number, diff: number): Note[] {
  const T = TUNES[k], s = stepLen(T), out: Note[] = [], L = T.lead, set = [...new Set(L.filter(Boolean))].sort((a, b) => a - b); let prev = -9, last = -1, rep = 0;
  for (let i = 0; LEAD_IN + i * s < duration - 1.2; i++) {
    const v = L[i % L.length]; if (!v) continue; if (i - prev < (diff === 0 ? 4 : diff === 1 ? 2 : 1)) continue;
    let g = 1; while (g < 12 && !L[(i + g) % L.length]) g++; prev = i; let lane = Math.min(3, Math.floor((set.indexOf(v) / set.length) * 4)); rep = lane === last ? rep + 1 : 0; if (rep > 2) { lane += lane < 3 ? 1 : -1; rep = 0; } last = lane;
    out.push({ t: LEAD_IN + i * s, lane, len: g >= 8 ? (g - 3) * s : 0, semi: v });
  }
  return out;
}
export const laneOf = (x: number) => Math.min(3, Math.max(0, Math.floor((x - 200) / 100)));
