import type { GameMeta } from '../../shared/types.ts';
const meta: GameMeta = {
  id: 'foto', name: 'Foto de Grupo', tagline: 'Siempre falta sitio para alguien',
  goal: { ffa: 'Mete la cara en un hueco antes del flash, con la misma inclinación. Siempre hay un hueco de menos.', teams: 'Dos familias, una foto. Suman los huecos que tape cada equipo.' },
  controls: [{ gesture: 'aim', text: 'Lleva tu cabeza hasta un hueco' }, { gesture: 'tilt', text: 'Gira el móvil para ponerla igual de torcida' }, { gesture: 'button', text: 'Codazo: aparta a quien tengas al lado' }],
  rulesets: ['ffa', 'teams'], defaultRuleset: 'ffa', duration: 90, minPlayers: 2, trailer: ['Poneos todos', 'Más juntos', 'Ese es mi sitio', '¡Patata!'],
  theme: { bg: '#3fc7c0', fg: '#06302e', accent: '#ff6a3d' },
};
export default meta;
