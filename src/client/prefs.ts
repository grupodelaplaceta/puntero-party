import { COLORS } from '../shared/types.ts';
import { pick } from '../shared/util.ts';

const KEY = 'puntero-party';
const base = { name: '', color: pick(COLORS), look: Math.floor(Math.random() * 9999), sensitivity: 1, smooth: 1, invertX: false, invertY: false, sound: 0.8, music: 0.5, buzz: true, quality: 'auto' as 'auto' | 'alta' | 'baja', token: '', room: '' };
export type Prefs = typeof base;

let saved: Partial<Prefs> = {};
try { saved = JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { /* sin almacenamiento */ }
export const prefs: Prefs = { ...base, ...saved };

const subs = new Set<() => void>();
export function setPrefs(p: Partial<Prefs>) {
  Object.assign(prefs, p);
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* da igual */ }
  subs.forEach((f) => f());
}
export const onPrefs = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

if (!prefs.token) setPrefs({ token: Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('') });
