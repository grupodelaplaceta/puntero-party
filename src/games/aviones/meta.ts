import type { GameMeta } from '../../shared/types.ts';
const meta: GameMeta = {
  id: 'aviones', name: 'Aviones a lo Bestia', tagline: 'Combate aéreo con gallinas',
  goal: { ffa: 'Derriba aviones. Cinco impactos y al suelo.', teams: 'Escuadrón contra escuadrón. Los derribos suman para todos.', survival: 'Tres aviones por cabeza. Gana quien siga volando.' },
  controls: [{ gesture: 'aim', text: 'El avión vuela hacia donde apuntas' }, { gesture: 'button', text: 'Mantén para disparar hacia delante' }, { gesture: 'button', text: 'Pirueta: das la vuelta en el aire y no te dan' }, { gesture: 'shake', text: 'Agita para soltar lo que lleves: gallinas, yunque o sandías' }],
  rulesets: ['ffa', 'teams', 'survival'], defaultRuleset: 'ffa', duration: 110, minPlayers: 2, price: 140, trailer: ['Despega', 'Dispara', 'Gallinas', '¡A lo bestia!'],
  theme: { bg: '#35b6ff', fg: '#06264a', accent: '#ffe45c' },
};
export default meta;
