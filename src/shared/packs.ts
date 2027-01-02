/** Paquetes de Puks. Los usan la tienda y el servidor: el precio lo manda siempre el servidor. Son dos precios sueltos, no un cambio de moneda. */
export interface Pack { id: string; name: string; puks: number; cents: number; pz: number }
export const PACKS: Pack[] = [
  { id: 'p1', name: 'Puñado', puks: 100, cents: 99, pz: 12 }, { id: 'p2', name: 'Bolsillo lleno', puks: 300, cents: 249, pz: 30 },
  { id: 'p3', name: 'Hucha', puks: 700, cents: 499, pz: 60 }, { id: 'p4', name: 'Cofre', puks: 1600, cents: 999, pz: 120 },
];
/** Producto de Google Play de cada paquete: puks_100, puks_300, puks_700 y puks_1600. */
export const playId = (p: Pack) => `puks_${p.puks}`;
/** Tope de Puks al mes pagando con Placetas: es una ventaja para la gente de La Placeta, no una compra sin límite. En euros no hay tope. */
export const MONTH_MAX = 5000;
/** Meses contados en hora de España. */
export const monthOf = (d: number | string | Date) => new Date(d).toLocaleDateString('sv', { timeZone: 'Europe/Madrid' }).slice(0, 7);
