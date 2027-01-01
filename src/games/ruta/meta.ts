import type { GameMeta } from '../../shared/types.ts';
const meta: GameMeta = {
  id: 'ruta', name: 'Ruta Atravesada', tagline: 'Se te cruzan. Tú tiras un váter',
  goal: { ffa: 'Llega lejos y quita de en medio a quien se te cruce. Cuanto más cerca, más puntos.', coop: 'Vais en convoy. Limpiad la carretera antes de que los golpes acaben con él.' },
  controls: [{ gesture: 'tilt', text: 'Gira el móvil como un volante para conducir' }, { gesture: 'aim', text: 'Apunta a un coche. También vale a otro jugador' }, { gesture: 'button', text: 'Tira lo que lleves: patos, tartas, sandías o un váter' }, { gesture: 'button', text: 'Turbo: con tres bidones, atraviesas lo que sea' }],
  rulesets: ['ffa', 'coop'], defaultRuleset: 'ffa', duration: 110, minPlayers: 1, price: 180, trailer: ['Carretera', 'Se cruzan', 'Tú tiras', '¡Un váter!'],
  theme: { bg: '#ff6a3d', fg: '#3a0d1e', accent: '#3fe0d0' },
};
export default meta;
