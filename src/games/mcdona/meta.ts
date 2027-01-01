import type { GameMeta } from '../../shared/types.ts';
const meta: GameMeta = {
  id: 'mcdona', name: 'McDoña', tagline: 'Hamburguesas de la Doña, a la torre',
  goal: { ffa: 'Apila tu pedido en orden. Torres más altas dan más puntos.', teams: 'Cada torre servida suma para tu equipo. Empujad al rival.', coop: 'La Doña tiene cola. Servid todo lo que podáis sin tirar comida.' },
  controls: [{ gesture: 'aim', text: 'Mueve la bandeja a los lados y pilla lo que pide tu bocadillo' }, { gesture: 'button', text: 'Empujón: la persona más cercana pierde lo de arriba' }, { gesture: 'tilt', text: 'Si pillas lo que no toca, la torre se descoloca y pierdes puntos' }],
  rulesets: ['ffa', 'teams', 'coop'], defaultRuleset: 'ffa', duration: 110, minPlayers: 1, price: 90, trailer: ['Pan', 'Carne', 'Más carne', '¡Marchando!'],
  theme: { bg: '#ff6fa8', fg: '#4a1030', accent: '#fff3c4' },
};
export default meta;
