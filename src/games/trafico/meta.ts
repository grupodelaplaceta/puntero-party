import type { GameMeta } from '../../shared/types.ts';
const meta: GameMeta = {
  id: 'trafico', name: 'Rotonda Cero', tagline: 'Cuatro cruces, cero rotondas',
  goal: { coop: 'Abrid y cerrad semáforos para que pasen los coches. A los ocho golpes o atascos, dimitís.' },
  controls: [{ gesture: 'aim', text: 'Apunta a un cruce' }, { gesture: 'button', text: 'Cambia el semáforo. Hay medio segundo de ámbar: mira quién viene' }, { gesture: 'button', text: '¡Alto! frena en seco el coche que señalas' }],
  rulesets: ['coop'], defaultRuleset: 'coop', duration: 120, minPlayers: 1, price: 60, trailer: ['Verde', 'Rojo', 'Ambulancia', '¡ALTO!'],
  theme: { bg: '#2fb8a0', fg: '#08332c', accent: '#ffe45c' },
};
export default meta;
