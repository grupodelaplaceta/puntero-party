import type { GameMeta } from '../../shared/types.ts';
const meta: GameMeta = {
  id: 'galeones',
  name: 'Batalla de Galeones',
  tagline: 'Combate naval al atardecer',
  goal: {
    ffa: 'Acaba con más oro que nadie. Pesca cofres y hunde barcos para que suelten el suyo.',
    teams: 'Sumad más oro que la otra flota. Vuestros cañones no dañan a los aliados.',
    survival: 'Dos vidas y una tormenta que se cierra. Gana el último barco a flote.',
  },
  controls: [
    { gesture: 'tilt', text: 'Gira el móvil como un timón para virar' },
    { gesture: 'aim', text: 'Apunta al mar: las balas caen donde está la mira' },
    { gesture: 'button', text: 'Fuego para disparar. A los lados, la vela y el botín que pesques' },
  ],
  rulesets: ['ffa', 'teams', 'survival'],
  defaultRuleset: 'ffa',
  duration: 150,
  minPlayers: 2,
  trailer: ['Gira el móvil. Vira.', 'Apunta. Fuego.', 'Húndelos a todos', 'Y quédate su oro'],
  theme: { bg: '#ff8f6b', fg: '#3b0f3f', accent: '#ffe08a' },
};
export default meta;
