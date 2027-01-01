import type { GameMeta } from '../../shared/types.ts';
const meta: GameMeta = {
  id: 'hero', name: 'Puntero Hero', tagline: 'Clásicos de toda la vida, malinterpretados',
  goal: { ffa: 'Clava las notas. Si fallas, la melodía se calla. Gana quien más suene.', teams: 'Dos bandas, la misma canción. Suman los puntos de todos.' },
  controls: [{ gesture: 'aim', text: 'Apunta a uno de los cuatro carriles' }, { gesture: 'button', text: 'Pulsa cuando la nota llegue a la línea. En las largas, mantén' }, { gesture: 'tilt', text: 'Con la estrella llena, gira el móvil de lado: ocho segundos a doble' }],
  rulesets: ['ffa', 'teams'], defaultRuleset: 'ffa', duration: 90, minPlayers: 1, price: 150, trailer: ['Cuatro carriles', 'Un botón', 'Sin fallar', 'Estrella'],
  theme: { bg: '#3a1a8c', fg: '#ffffff', accent: '#ff3d9a' },
};
export default meta;
