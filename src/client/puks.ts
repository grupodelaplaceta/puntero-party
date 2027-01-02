import { GAMES } from './kit.ts';
/**
 * Puks: la moneda del juego. DE PRUEBA: viven en este aparato y no valen dinero. Todos los pagos están simulados: no se cobra ni se pide ningún dato.
 * Antes de cobrar de verdad hay que pasarlos a cuentas en el servidor, con cada pago confirmado allí.
 */
const KEY = 'puntero-party-puks';
/** Justificante de una compra simulada. */
export interface Receipt { id: string; at: number; what: string; puks: number; how: PayId; total: string; base?: string; iva?: string }
interface Wallet { puks: number; owned: string[]; day: string; bills: Receipt[]; month: string; bought: number }
let w: Wallet = { puks: 30, owned: [], day: '', bills: [], month: '', bought: 0 };
try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (s && Number.isFinite(s.puks) && Array.isArray(s.owned)) w = { ...w, ...s, bills: Array.isArray(s.bills) ? s.bills : [] }; } catch { /* sin almacenamiento */ }
const subs = new Set<() => void>();
let v = 0;
const save = () => { v++; try { localStorage.setItem(KEY, JSON.stringify(w)); } catch { /* da igual */ } subs.forEach((f) => f()); };
export const wallet = { subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; }, version: () => v, get puks() { return w.puks; }, get owned() { return w.owned; }, get bills() { return w.bills; }, has: (id: string) => !GAMES.find((g) => g.id === id)?.price || w.owned.includes(id) };
export function addPuks(n: number) { w = { ...w, puks: Math.max(0, Math.round(w.puks + n)) }; save(); }
export function buyGame(id: string): boolean { const g = GAMES.find((x) => x.id === id); if (!g?.price || wallet.has(id) || w.puks < g.price) return false; w = { ...w, puks: w.puks - g.price, owned: [...w.owned, id] }; save(); return true; }

export interface Gain { why: string; n: number }
export const RATES = { jugar: 3, ganar: 3, estrella: 1, vecino: 5, campeonato: 8, dia: 10 };
/** Lo que se gana por una prueba. Poco, para que comprar un juego cueste unas cuantas tardes. */
export function earn(won: boolean, stars: number): Gain[] {
  const l: Gain[] = [{ why: 'Por jugar', n: RATES.jugar }], today = new Date().toLocaleDateString('sv');
  if (won) l.push({ why: 'Por ganar', n: RATES.ganar }); if (stars) l.push({ why: 'Por estrellas', n: stars * RATES.estrella });
  if (w.day !== today) { w = { ...w, day: today }; l.push({ why: 'Primera del día', n: RATES.dia }); }
  addPuks(l.reduce((a, g) => a + g.n, 0)); return l;
}

/* ---------- Paquetes de juegos ---------- */
export interface Bundle { id: string; name: string; text: string; games: string[]; off: number; bg: string; fg: string }
export const BUNDLES: Bundle[] = [
  { id: 'ruedas', name: 'Sobre Ruedas', text: 'Tres maneras de perder el carné', games: ['ruta', 'reparto', 'trafico'], off: 0.25, bg: '#ff6a3d', fg: '#3a0d1e' },
  { id: 'comilona', name: 'La Comilona', text: 'Hamburguesas, turrón y un monstruo', games: ['mcdona', 'monstruo', 'tio'], off: 0.25, bg: '#ff6fa8', fg: '#4a1030' },
  { id: 'punteria', name: 'A Tiro Limpio', text: 'Gallinas, robots y remates', games: ['aviones', 'hojalata', 'voley'], off: 0.25, bg: '#35b6ff', fg: '#06264a' },
  { id: 'todo', name: 'Todo el Barrio', text: 'Todos los juegos de pago', games: GAMES.filter((g) => g.price).map((g) => g.id), off: 0.4, bg: '#ffc21f', fg: '#3a1470' },
];
/** Solo se cobran los juegos que faltan, con el descuento del paquete. */
export function quote(b: Bundle) { const left = b.games.filter((id) => !wallet.has(id)), full = left.reduce((a, id) => a + (GAMES.find((g) => g.id === id)?.price ?? 0), 0); return { left, full, price: Math.round((full * (1 - b.off)) / 5) * 5 }; }
export function buyBundle(id: string): boolean { const b = BUNDLES.find((x) => x.id === id); if (!b) return false; const q = quote(b); if (!q.left.length || w.puks < q.price) return false; w = { ...w, puks: w.puks - q.price, owned: [...w.owned, ...q.left] }; save(); return true; }

/* ---------- Comprar Puks: TODO SIMULADO ---------- */
export type PayId = 'euros' | 'tap' | 'banco';
/** Precio en euros (céntimos, IVA incluido) y precio aparte en Placetas. Son dos precios sueltos, no un cambio de moneda. */
export interface Pack { id: string; name: string; puks: number; cents: number; pz: number; tag?: string }
export const PACKS: Pack[] = [
  { id: 'p1', name: 'Puñado', puks: 100, cents: 99, pz: 12 }, { id: 'p2', name: 'Bolsillo lleno', puks: 300, cents: 249, pz: 30 },
  { id: 'p3', name: 'Hucha', puks: 700, cents: 499, pz: 60 }, { id: 'p4', name: 'Cofre', puks: 1600, cents: 999, pz: 120, tag: 'Más Puks por euro' },
];
export const IVA = 0.21;
export const split = (cents: number) => { const base = Math.round(cents / (1 + IVA)); return { base, iva: cents - base }; };
export const eur = (c: number) => `${(c / 100).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
export const pz = (n: number) => `${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Pz`;
export const PAYMENTS: { id: PayId; name: string; text: string }[] = [
  { id: 'euros', name: 'Euros', text: 'Tarjeta, con IVA incluido' }, { id: 'tap', name: 'Placeta Tap', text: 'Acercas tu tarjeta al móvil por NFC' }, { id: 'banco', name: 'Banco de La Placeta', text: 'Cargo en tu cuenta con PlacetaID' },
];
/** En iPhone y iPad ningún navegador deja usar el NFC: allí las Placetas se pagan con el Banco. */
export const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** Tope de Puks al mes pagando con Placetas: es una ventaja para la gente de La Placeta, no una compra sin límite. En euros no hay tope. Cuando sea de verdad, el servidor lo lleva por cuenta. */
export const MONTH_MAX = 5000;
const thisMonth = () => new Date().toLocaleDateString('sv').slice(0, 7);
export const monthUsed = () => (w.month === thisMonth() ? w.bought : 0);
export const monthLeft = () => Math.max(0, MONTH_MAX - monthUsed());
/** Única puerta de entrada de una compra. Aquí se enchufaría el cobro de verdad, ya confirmado por el servidor. */
export function purchase(id: string, how: PayId): Receipt | null {
  const p = PACKS.find((x) => x.id === id); if (!p || !PAYMENTS.some((x) => x.id === how)) return null; const coins = how !== 'euros'; if (how === 'tap' && IOS) return null; if (coins && p.puks > monthLeft()) return null;
  const { base, iva } = split(p.cents), r: Receipt = { id: `PRUEBA-${Date.now().toString(36).slice(-6).toUpperCase()}`, at: Date.now(), what: p.name, puks: p.puks, how, total: coins ? pz(p.pz) : eur(p.cents), ...(coins ? {} : { base: eur(base), iva: eur(iva) }) };
  w = { ...w, puks: w.puks + p.puks, bills: [r, ...w.bills].slice(0, 12), ...(coins ? { month: thisMonth(), bought: monthUsed() + p.puks } : {}) }; save(); return r;
}
