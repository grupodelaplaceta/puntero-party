import type { GameMeta } from '../../shared/types.ts';
const meta: GameMeta = {
  id: 'voley', name: 'Vóley en la Placeta', tagline: 'Verbena, red y dos equipos',
  goal: { teams: 'Que la pelota caiga en el campo contrario. Tres toques por jugada. Gana quien llegue a 15 o vaya delante al acabar.' },
  controls: [
    { gesture: 'aim', text: 'Apunta al suelo de tu campo: corres hacia ahí' },
    { gesture: 'button', text: 'Coloca alto y remata cuando la tengas encima' },
    { gesture: 'tilt', text: 'Inclina el móvil para mandar el remate a un lado. Un latigazo también remata' },
  ],
  rulesets: ['teams'], defaultRuleset: 'teams', duration: 180, minPlayers: 2,
  price: 120,
  trailer: ['Una plaza', 'Dos equipos', 'Tres toques', '¡Y remate!'],
  theme: { bg: '#ffc247', fg: '#3a1670', accent: '#ffffff' },
};
export default meta;
