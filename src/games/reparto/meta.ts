import type { GameMeta } from '../../shared/types.ts';
const meta: GameMeta = {
  id: 'reparto', name: 'Reparto Exprés', tagline: 'Lánzalo desde la furgo. Nadie lo verá',
  goal: { ffa: 'Entrega más paquetes que nadie. Desde más lejos, más propina.', teams: 'Dos empresas, un barrio. Suman las entregas de tu color.', coop: 'Que no caduque ningún pedido. A las seis quejas, despedidos.' },
  controls: [{ gesture: 'aim', text: 'La furgo va hacia donde apuntas' }, { gesture: 'button', text: 'Lanza el paquete al felpudo que señalas' }, { gesture: 'button', text: 'Claxon: espanta a los perros, que roban cajas' }],
  rulesets: ['ffa', 'teams', 'coop'], defaultRuleset: 'ffa', duration: 120, minPlayers: 1, price: 100, trailer: ['Carga', 'Corre', 'Lanza', '¡El perro!'],
  theme: { bg: '#ffb800', fg: '#3a2400', accent: '#2f6fff' },
};
export default meta;
