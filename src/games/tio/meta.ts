import type { GameMeta } from '../../shared/types.ts';
const meta: GameMeta = {
  id: 'tio', name: 'Caga, Tió', tagline: 'Palos, prisas y turrón',
  goal: { ffa: 'Dale palos hasta que cague y caza más regalos que nadie. Si te pilla mirando, castigo.', coop: 'Entre todos, que cague lo más grande. Si os pilla seis veces, se enfada y se va.' },
  controls: [{ gesture: 'shake', text: 'Da un palazo con el móvil (o pulsa). Al ritmo del anillo vale triple' }, { gesture: 'aim', text: 'Cuando cague, mueve la cesta y caza los regalos. El carbón resta' }, { gesture: 'button', text: 'Si abre los ojos, ¡quieto! Como en el escondite inglés' }],
  rulesets: ['ffa', 'coop'], defaultRuleset: 'ffa', duration: 110, minPlayers: 1, price: 80, trailer: ['Dale', 'Dale más', '¡Que mira! Quieto', 'Y caga turrón'],
  theme: { bg: '#d8342c', fg: '#ffffff', accent: '#2a1450' },
};
export default meta;
