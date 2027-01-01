/** Reglas puras de la cocina: las usan el servidor (para decidir) y el móvil (para decir qué hará el botón). */
export const W = 800, H = 450;
export const CUTS = 5, COOK = 6.5, BURN = 15, DOUSE = 6, HEARTS = 5;

/** Ingrediente = letra + estado: '' crudo, 'c' cortado, 'k' cocinado. */
export const NAMES: Record<string, string> = { P: 'pan', T: 'tomate', L: 'lechuga', Q: 'queso', C: 'carne', F: 'patata' };
export const CUTTABLE = ['T', 'L', 'Q', 'F'], COOKABLE = ['C', 'Fc'], READY = ['P', 'Tc', 'Lc', 'Qc', 'Ck', 'Fk'];

export interface Recipe { name: string; items: string[]; value: number }
export const RECIPES: Recipe[] = [
  { name: 'Ensalada', items: ['Lc', 'Tc'], value: 20 },
  { name: 'Tosta de queso', items: ['P', 'Qc'], value: 16 },
  { name: 'Hamburguesa', items: ['Ck', 'Lc', 'P'], value: 30 },
  { name: 'Patatas bravas', items: ['Fk', 'Tc'], value: 28 },
  { name: 'La Completa', items: ['Ck', 'P', 'Qc', 'Tc'], value: 42 },
];

export type Kind = 'crate' | 'board' | 'pan' | 'plate' | 'pass' | 'trash';
export interface Station { k: Kind; i: number; x: number; y: number; w: number; h: number; of?: string }
const row = (k: Kind, n: number, x: number, dx: number, y: number, w: number, h: number, of?: string[]): Station[] => Array.from({ length: n }, (_, i) => ({ k, i, x: x + dx * i, y, w, h, of: of?.[i] }));
export const STATIONS: Station[] = [
  ...row('crate', 6, 75, 130, 62, 116, 92, ['P', 'T', 'L', 'Q', 'C', 'F']),
  ...row('board', 3, 78, 128, 208, 116, 92), ...row('pan', 3, 466, 128, 208, 116, 104),
  ...row('trash', 1, 66, 0, 368, 92, 112), ...row('plate', 4, 190, 122, 368, 112, 112), ...row('pass', 1, 706, 0, 368, 158, 122),
];
/** Estación bajo la mano, con un poco de imán. */
export function under(x: number, y: number): number {
  let best = -1, bd = 26;
  STATIONS.forEach((s, i) => { const d = Math.max(Math.abs(x - s.x) - s.w / 2, Math.abs(y - s.y) - s.h / 2, -Infinity); if (d < bd) { bd = d; best = i; } });
  return best;
}
export const toWorld = (px: number, py: number): [number, number] => [((px + 1) / 2) * W, ((1 - py) / 2) * H];

/** Mano: '' vacía, 'T' ingrediente, '#P,Ck' plato. */
export const isPlate = (h: string) => h[0] === '#';
export const plateItems = (h: string) => h.slice(1).split(',').filter(Boolean);
export const sameDish = (a: string[], r: Recipe) => a.length === r.items.length && r.items.every((i) => a.includes(i));
export const fits = (a: string[], r: Recipe) => a.every((i) => r.items.includes(i));

export interface Board { item: string; cut: number }
export interface Pan { item: string; t: number; fire: number }
export interface Kitchen { boards: Board[]; pans: Pan[]; plates: string[][]; orders: { r: number }[] }
export type Act = 'take' | 'back' | 'place' | 'chop' | 'pick' | 'fry' | 'lift' | 'douse' | 'add' | 'set' | 'plate' | 'serve' | 'bin';

/** Qué pasaría al pulsar. Si no se puede, explica por qué. */
export function intent(k: Kitchen, s: Station | undefined, hand: string): { act: Act | null; text: string } {
  const no = (text: string) => ({ act: null, text }), yes = (act: Act, text: string) => ({ act, text });
  if (!s) return no(hand ? 'Llévalo a algún sitio' : 'Apunta a algo');
  const plate = isPlate(hand);
  switch (s.k) {
    case 'crate':
      if (!hand) return yes('take', `Coger ${NAMES[s.of!]}`);
      return hand === s.of ? yes('back', 'Devolver') : no('Mano llena');
    case 'board': {
      const b = k.boards[s.i];
      if (!hand) return !b.item ? no('Tabla vacía') : b.item.length === 1 ? yes('chop', 'Cortar') : yes('pick', 'Coger');
      if (b.item) return no('Tabla ocupada');
      return CUTTABLE.includes(hand) ? yes('place', 'A la tabla') : no(plate ? 'Aquí no va el plato' : 'Eso no se corta');
    }
    case 'pan': {
      const p = k.pans[s.i];
      if (p.fire > 0) return yes('douse', 'Apagar');
      if (!hand) return !p.item ? no('Sartén vacía') : p.t >= COOK ? yes('lift', 'Sacar') : no('Aún no está');
      if (p.item) return no('Sartén ocupada');
      return COOKABLE.includes(hand) ? yes('fry', 'A la sartén') : no(hand === 'F' ? 'Córtala antes' : 'Eso no se fríe');
    }
    case 'plate': {
      const d = k.plates[s.i];
      if (!hand) return d.length ? yes('plate', 'Coger plato') : no('Plato vacío');
      if (plate) return d.length ? no('Hueco ocupado') : yes('set', 'Dejar plato');
      if (!READY.includes(hand)) return no(hand === 'C' ? 'Está cruda' : 'Hay que cortarlo');
      return d.includes(hand) ? no('Ya lleva') : d.length >= 4 ? no('Plato lleno') : yes('add', 'Emplatar');
    }
    case 'pass':
      if (!plate) return no('Trae un plato');
      return k.orders.some((o) => sameDish(plateItems(hand), RECIPES[o.r])) ? yes('serve', '¡Servir!') : no('Nadie ha pedido eso');
    case 'trash': return hand ? yes('bin', 'Tirar') : no('Basura');
  }
}
export interface Snap {
  h: [string, number, number, string][];
  b: [string, number][];
  p: [string, number, number][];
  d: string[][];
  /** pedidos: [id, receta, segundos que quedan, paciencia] */
  o: [number, number, number, number][];
  s: number; v: number; g: [number, number, number];
}
export const asKitchen = (s: Snap): Kitchen => ({ boards: s.b.map(([item, cut]) => ({ item, cut })), pans: s.p.map(([item, t, fire]) => ({ item, t, fire })), plates: s.d, orders: s.o.map((o) => ({ r: o[1] })) });
