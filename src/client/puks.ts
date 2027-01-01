import { GAMES } from './kit.ts';
/**
 * Puks: la moneda del juego. DE PRUEBA: viven en este aparato y no valen dinero.
 * Antes de cobrar de verdad hay que pasarlos a cuentas en el servidor; `PAYMENTS` es el sitio donde enchufar cada forma de pago.
 */
const KEY = 'puntero-party-puks';
interface Wallet { puks: number; owned: string[]; day: string }
let w: Wallet = { puks: 30, owned: [], day: '' };
try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (s && Number.isFinite(s.puks) && Array.isArray(s.owned)) w = { ...w, ...s }; } catch { /* sin almacenamiento */ }
const subs = new Set<() => void>();
let v = 0;
const save = () => { v++; try { localStorage.setItem(KEY, JSON.stringify(w)); } catch { /* da igual */ } subs.forEach((f) => f()); };
export const wallet = { subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; }, version: () => v, get puks() { return w.puks; }, get owned() { return w.owned; }, has: (id: string) => !GAMES.find((g) => g.id === id)?.price || w.owned.includes(id) };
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
export const PACKS = [100, 300, 800];
export interface Payment { id: string; name: string; text: string; on: boolean }
export const PAYMENTS: Payment[] = [
  { id: 'prueba', name: 'Compra de prueba', text: 'No se cobra nada ni se piden datos.', on: true },
  { id: 'placetas', name: 'Pagar con Placetas', text: 'Usar tus Placetas para conseguir Puks.', on: false },
  { id: 'joven', name: 'Descuento Placeta Joven', text: 'Precio rebajado para socios de Placeta Joven.', on: false },
];
/** Única puerta de entrada de una compra. */
export function purchase(pack: number, by = 'prueba'): boolean { if (!PACKS.includes(pack) || !PAYMENTS.find((p) => p.id === by)?.on) return false; addPuks(pack); return true; }
