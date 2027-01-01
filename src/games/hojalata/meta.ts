import type { GameMeta } from '../../shared/types.ts';
const meta: GameMeta = {
  id: 'hojalata', name: 'Tren de Hojalata', tagline: 'Disparos desde el último vagón',
  goal: {
    ffa: 'Derriba más chatarra que nadie. Encadena aciertos para multiplicar y no dejes que te alcancen.',
    teams: 'Sumad más que el otro equipo. Cada robot derribado cuenta para los vuestros.',
    coop: 'Defended el tren entre todos hasta la estación. Si la caldera llega a cero, se acabó.',
  },
  controls: [
    { gesture: 'aim', text: 'Apunta con el móvil. La mira eres tú' },
    { gesture: 'button', text: 'Toca para disparar o mantén para ráfaga. La bomba limpia lo que rodea tu mira' },
    { gesture: 'shake', text: 'Sacude para recargar' },
  ],
  rulesets: ['ffa', 'teams', 'coop'], defaultRuleset: 'ffa', duration: 120, minPlayers: 1,
  price: 160,
  trailer: ['Último vagón', 'Chatarra a la vista', 'Apunta y dispara', 'Que no llegue al tren'],
  theme: { bg: '#9fe3f5', fg: '#16324f', accent: '#ff5a3c' },
};
export default meta;
