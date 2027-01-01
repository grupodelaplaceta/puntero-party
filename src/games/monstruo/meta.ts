import type { GameMeta } from '../../shared/types.ts';
const meta: GameMeta = {
  id: 'monstruo', name: 'Ñam', tagline: 'Dale de comer antes de que elija por ti',
  goal: { ffa: 'Mete en la boca lo que le apetece. Quien lo haga eructar se lleva el premio gordo.', coop: 'Que no pase hambre. Si la barriga se vacía cinco veces, buscaos otro trabajo.' },
  controls: [{ gesture: 'aim', text: 'Apunta a la boca. Se mueve y solo cuenta si está abierta' }, { gesture: 'button', text: 'Lanza la comida. Con Cambiar sacas otra' }, { gesture: 'tilt', text: 'Mira el bocadillo: dice qué le apetece ahora' }],
  rulesets: ['ffa', 'coop'], defaultRuleset: 'ffa', duration: 100, minPlayers: 1, price: 70, trailer: ['Tiene hambre', 'Mucha hambre', 'Eso no le gusta', '¡BUUURP!'],
  theme: { bg: '#7fe06a', fg: '#123a1e', accent: '#ff6fb5' },
};
export default meta;
