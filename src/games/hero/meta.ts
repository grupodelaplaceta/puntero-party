import type { GameMeta } from '../../shared/types.ts';
import { TUNES } from './chart.ts';
const meta: GameMeta = {
  id: 'hero', name: 'Puntero Hero', tagline: 'Clásicos de toda la vida, malinterpretados',
  goal: { ffa: 'Clava las notas. Si aciertas, el solo lo tocas tú. Gana quien más suene.', teams: 'Dos bandas, la misma canción. Suman los puntos de todos.' },
  controls: [{ gesture: 'shake', text: 'Si sois varios, a cada persona le toca un instrumento: voz, batería, guitarra o bajo' }, { gesture: 'aim', text: 'Apunta a uno de los cuatro carriles' }, { gesture: 'button', text: 'Pulsa cuando la nota llegue a la línea. En las largas, mantén' }, { gesture: 'tilt', text: 'Con la estrella llena, gira el móvil de lado: ocho segundos a doble' }],
  rulesets: ['ffa', 'teams'], defaultRuleset: 'ffa', duration: 90, minPlayers: 1, price: 150, trailer: ['Cuatro carriles', 'Un botón', 'Sin fallar', 'Estrella'],
  levels: ['Verbena', 'Orquesta', 'Gira mundial'],
  option: { label: 'Canción', values: TUNES.map((t, i) => ({ id: String(i), name: t.name, text: t.from })) },
  theme: { bg: '#3a1a8c', fg: '#ffffff', accent: '#ff3d9a' },
};
export default meta;
