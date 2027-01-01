import type { GameMeta } from '../../shared/types.ts';
const meta: GameMeta = {
  id: 'croqueta', name: 'Croqueta Caliente', tagline: 'Quema. Pásala. Ya',
  goal: { ffa: 'Suma puntos pasando la croqueta. Cuanto más quema, más puntos. Si te explota, pierdes 15.', survival: 'Dos vidas. Si la croqueta te explota en la cara, pierdes una. Gana quien quede.' },
  controls: [{ gesture: 'aim', text: 'Apunta a la cara de tu víctima' }, { gesture: 'button', text: '¡Toma! para tirársela. No vale devolvérsela a quien te la dio' }, { gesture: 'shake', text: 'Agita para soplar y ganar medio segundo, dos veces como mucho' }],
  rulesets: ['survival', 'ffa'], defaultRuleset: 'survival', duration: 100, minPlayers: 3, trailer: ['Una croqueta', 'Recién hecha', 'Pásala', '¡Que quema!'],
  theme: { bg: '#ff8a3d', fg: '#4a1410', accent: '#ffe45c' },
};
export default meta;
