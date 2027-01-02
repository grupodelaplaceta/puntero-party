import { GAMES } from './kit.ts';
import { MONTH_MAX, monthOf, PACKS, playId, type Pack } from '../shared/packs.ts';
export { MONTH_MAX, PACKS, type Pack };
/**
 * Puks: la moneda del juego. Viven en este aparato. Sin claves en el servidor, los pagos son simulados y no se cobra nada.
 * Con claves, cada compra la confirma el servidor (Banco de La Placeta o Google Play) y se suma una sola vez.
 */
const KEY = 'puntero-party-puks';
/** Justificante de una compra simulada. */
export interface Receipt { id: string; at: number; what: string; puks: number; how: PayId; total: string; base?: string; iva?: string }
interface Wallet { puks: number; owned: string[]; day: string; bills: Receipt[]; month: string; bought: number; mon: string; paid: string[]; wait: Wait | null }
/** Pago con Placetas a medias: se retoma aunque se cierre la página. */
export interface Wait { id: string; pack: string; codigo: string; expira: string; total: number; aviso: string | null }
const newId = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').slice(0, 22);
let w: Wallet = { puks: 30, owned: [], day: '', bills: [], month: '', bought: 0, mon: newId(), paid: [], wait: null };
try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (s && Number.isFinite(s.puks) && Array.isArray(s.owned)) w = { ...w, ...s, bills: Array.isArray(s.bills) ? s.bills : [], paid: Array.isArray(s.paid) ? s.paid : [] }; } catch { /* sin almacenamiento */ }
const subs = new Set<() => void>();
try { localStorage.setItem(KEY, JSON.stringify(w)); } catch { /* sin almacenamiento */ }
let v = 0;
const save = () => { v++; try { localStorage.setItem(KEY, JSON.stringify(w)); } catch { /* da igual */ } subs.forEach((f) => f()); };
export const wallet = { subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; }, version: () => v, get puks() { return w.puks; }, get owned() { return w.owned; }, get bills() { return w.bills; }, get wait() { return w.wait; }, has: (id: string) => !GAMES.find((g) => g.id === id)?.price || w.owned.includes(id) };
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

/* ---------- Comprar Puks ---------- */
export type PayId = 'euros' | 'tap' | 'banco';
export const IVA = 0.21;
export const split = (cents: number) => { const base = Math.round(cents / (1 + IVA)); return { base, iva: cents - base }; };
export const eur = (c: number) => `${(c / 100).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
export const pz = (n: number) => `${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Pz`;
export const PAYMENTS: { id: PayId; name: string; text: string }[] = [
  { id: 'euros', name: 'Euros', text: 'Tarjeta, con IVA incluido' }, { id: 'tap', name: 'Placeta Tap', text: 'Acercas tu tarjeta al móvil por NFC' }, { id: 'banco', name: 'Banco de La Placeta', text: 'Cargo en tu cuenta con PlacetaID' },
];
/** En iPhone y iPad ningún navegador deja usar el NFC: allí las Placetas se pagan con el Banco. */
export const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const thisMonth = () => monthOf(Date.now());
export const monthUsed = () => (w.month === thisMonth() ? w.bought : 0);
export const monthLeft = () => Math.max(0, MONTH_MAX - monthUsed());
/** Compra simulada. Solo existe mientras no hay ningún cobro de verdad en marcha. */
export function purchase(id: string, how: PayId): Receipt | null {
  if (shop.mode !== 'prueba') return null;
  const p = PACKS.find((x) => x.id === id); if (!p || !PAYMENTS.some((x) => x.id === how)) return null; const coins = how !== 'euros'; if (how === 'tap' && IOS) return null; if (coins && p.puks > monthLeft()) return null;
  const { base, iva } = split(p.cents), r: Receipt = { id: `PRUEBA-${Date.now().toString(36).slice(-6).toUpperCase()}`, at: Date.now(), what: p.name, puks: p.puks, how, total: coins ? pz(p.pz) : eur(p.cents), ...(coins ? {} : { base: eur(base), iva: eur(iva) }) };
  w = { ...w, puks: w.puks + p.puks, bills: [r, ...w.bills].slice(0, 12), ...(coins ? { month: thisMonth(), bought: monthUsed() + p.puks } : {}) }; save(); return r;
}

/* ---------- Cobros de verdad ---------- */
/** App de Android: la de Google Play cobra en euros; la que se instala a mano, en Placetas. */
interface Bridge { postMessage(s: string): void; onmessage: ((e: { data: string }) => void) | null }
const bridge = (window as any).PunteroApp as Bridge | undefined;
export type Mode = 'mirando' | 'prueba' | 'real';
let mode: Mode = 'mirando', bank = false, play = false, channel = '', prices: Record<string, string> = {};
export const shop = {
  get mode() { return mode; }, get channel() { return channel; },
  /** Google exige que lo que se compra en una app de su tienda pase por su caja: allí no salen las Placetas. */
  get bank() { return mode === 'real' && bank && channel !== 'play'; }, get play() { return mode === 'real' && play && channel === 'play' && Object.keys(prices).length > 0; },
  /** Precio que cobra Google, con sus impuestos y en la moneda de cada cual. */
  price: (p: Pack) => prices[playId(p)] ?? eur(p.cents),
};
const ping = () => { v++; subs.forEach((f) => f()); };
async function api<T>(path: string, body?: unknown): Promise<T> {
  let r: Response; try { r = await fetch(`/api/pagos${path}`, { method: body ? 'POST' : 'GET', headers: { 'x-monedero': w.mon, ...(body ? { 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }); } catch { throw new Error('No hay conexión'); }
  const d = await r.json().catch(() => null); if (!r.ok || !d) throw new Error(d?.error ?? 'Algo ha fallado. Prueba otra vez.'); return d;
}
interface Buy { id: string; pack: string; fecha: string | null; prueba?: boolean }
/** Suma una compra confirmada. Cada una cuenta una sola vez, venga por donde venga. */
function credit(c: Buy, how: PayId, total: string): Receipt | null {
  const p = PACKS.find((x) => x.id === c.pack); if (!p || w.paid.includes(c.id)) return null;
  const at = c.fecha ? Date.parse(c.fecha) : Date.now(), now = monthOf(at) === thisMonth() && how === 'banco', r: Receipt = { id: `${c.prueba ? 'PRUEBA-' : 'PP-'}${c.id.replace(/^gp-/, '').slice(0, 8).toUpperCase()}`, at, what: p.name, puks: p.puks, how, total };
  w = { ...w, puks: w.puks + p.puks, paid: [c.id, ...w.paid].slice(0, 400), bills: [r, ...w.bills].slice(0, 12), ...(w.wait?.id === c.id ? { wait: null } : {}), ...(now ? { month: thisMonth(), bought: monthUsed() + p.puks } : {}) }; save(); return r;
}
/** Mira qué se puede cobrar aquí y recoge lo pagado que aún no se había sumado. */
export async function openShop() {
  try { const c = await api<{ banco: boolean; play: boolean; pendiente: boolean }>('/config'); bank = c.banco; play = c.play; mode = c.banco || c.play || c.pendiente || channel ? 'real' : 'prueba'; } catch { if (mode === 'mirando') mode = channel ? 'real' : 'prueba'; }
  ping(); if (shop.bank) await recover().catch(() => 0);
}
export async function recover(): Promise<number> {
  const { compras } = await api<{ compras: Buy[] }>('/banco'); let n = 0; for (const c of compras) if (credit(c, 'banco', pz(PACKS.find((p) => p.id === c.pack)!.pz))) n++; return n;
}
export async function bankStart(pack: Pack, dip: string, medio: string): Promise<Wait> {
  const r = await api<Omit<Wait, 'pack'>>('/banco', { pack: pack.id, dip, medio }); w = { ...w, wait: { ...r, pack: pack.id } }; save(); return w.wait!;
}
/** Pregunta cómo va el pago a medias. Devuelve el justificante cuando se ha cobrado. */
export async function bankCheck(): Promise<{ state: string; bill?: Receipt | null }> {
  const q = w.wait; if (!q) return { state: 'nada' };
  const r = await api<{ estado: string; compra: Buy | null }>(`/banco/${q.id}`);
  if (r.compra) return { state: 'pagado', bill: credit(r.compra, 'banco', pz(q.total)) ?? w.bills[0] };
  if (r.estado !== 'pendiente') { w = { ...w, wait: null }; save(); } return { state: r.estado };
}
export const bankDrop = () => { w = { ...w, wait: null }; save(); };

let done: ((r: { bill?: Receipt | null; why?: string }) => void) | null = null;
async function google(d: { producto: string; token: string; precio?: string }) {
  try {
    const r = await api<{ estado: string; compra?: Buy }>('/play', { producto: d.producto, token: d.token });
    if (r.estado === 'pendiente') return done?.({ why: 'El pago está pendiente. Los Puks llegarán cuando se confirme.' });
    if (!r.compra || r.estado === 'rechazado') return done?.({ why: 'Google no ha confirmado el pago.' });
    const k = PACKS.find((p) => p.id === r.compra!.pack)!, bill = r.estado === 'gastada' ? null : credit(r.compra, 'euros', shop.price(k));
    bridge!.postMessage(JSON.stringify({ t: 'consumir', token: d.token })); done?.({ bill: bill ?? w.bills[0] });
  } catch (e) { done?.({ why: (e as Error).message }); }
}
/** Abre la caja de Google Play. El servidor comprueba la compra antes de sumar los Puks. */
export function playBuy(p: Pack): Promise<{ bill?: Receipt | null; why?: string }> {
  return new Promise(async (ok) => { done = (r) => { done = null; ok(r); }; const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(w.mon)), f = btoa(String.fromCharCode(...new Uint8Array(h))).replace(/\+/g, '-').replace(/\//g, '_').slice(0, 22); bridge!.postMessage(JSON.stringify({ t: 'comprar', producto: playId(p), monedero: f })); });
}
if (bridge) {
  bridge.onmessage = (e) => { let d: any; try { d = JSON.parse(e.data); } catch { return; }
    if (d.t === 'app') { channel = d.canal; prices = d.precios ?? {}; if (mode === 'prueba') mode = 'real'; ping(); } else if (d.t === 'compra') void google(d); else if (d.t === 'error') done?.({ why: d.motivo }); };
  bridge.postMessage(JSON.stringify({ t: 'hola' }));
}
/** Lo que cuesta algo en euros, al precio por Puk del paquete más caro. Así se ve el dinero real detrás de los Puks. */
export const inEuros = (n: number) => eur(Math.ceil((n * PACKS[0].cents) / PACKS[0].puks));
