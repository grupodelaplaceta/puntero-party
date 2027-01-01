import type { GameMeta } from '../../shared/types.ts';
const meta: GameMeta = {
  id: 'cocina',
  name: 'Cocina en Caos',
  tagline: 'Una cocina, muchas manos',
  goal: { coop: 'Servid los pedidos entre todos antes de que se enfríe la paciencia. Cinco clientes perdidos y se cierra el local.' },
  controls: [
    { gesture: 'aim', text: 'El puntero es tu mano: ponla sobre lo que quieras usar' },
    { gesture: 'button', text: 'Pulsa para coger, soltar, cortar o servir' },
    { gesture: 'shake', text: 'Agita el móvil para picar más rápido y apagar fuegos' },
  ],
  rulesets: ['coop'],
  defaultRuleset: 'coop',
  duration: 180,
  minPlayers: 1,
  trailer: ['Corta', 'Cocina', 'Sirve', 'Y que no arda nada'],
  theme: { bg: '#4fd6a2', fg: '#12324a', accent: '#ffe45c' },
};
export default meta;
