import type { ReactNode } from 'react';
import { sfx } from './audio.ts';

const P = (d: string) => <path d={d} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />;
export const Icon = {
  gear: <svg viewBox="0 0 24 24">{P('M4 7h9M17 7h3M4 17h3M11 17h9')}<circle cx="15" cy="7" r="2.3" fill="none" stroke="currentColor" strokeWidth="2.4" /><circle cx="9" cy="17" r="2.3" fill="none" stroke="currentColor" strokeWidth="2.4" /></svg>,
  exit: <svg viewBox="0 0 24 24">{P('M14 4H5v16h9M10 12h10M16 8l4 4-4 4')}</svg>,
  close: <svg viewBox="0 0 24 24">{P('M6 6l12 12M18 6L6 18')}</svg>,
  aim: <svg viewBox="0 0 36 36"><rect x="10" y="4" width="16" height="28" rx="4" fill="none" stroke="currentColor" strokeWidth="3" /><circle cx="18" cy="12" r="3.400" fill="currentColor" />{P('M5 14l-3 4 3 4M31 14l3 4-3 4')}</svg>,
  tilt: <svg viewBox="0 0 36 36"><rect x="11" y="5" width="14" height="26" rx="4" fill="none" stroke="currentColor" strokeWidth="3" transform="rotate(24 18 18)" />{P('M28.500 21c0 4-2 8-5 10M7.500 15c0-4 2-8 5-10M20 31.500l3.500-.3-.3-3.600M16 4.500l-3.500.3.3 3.600')}</svg>,
  shake: <svg viewBox="0 0 36 36"><rect x="11" y="5" width="14" height="26" rx="4" fill="none" stroke="currentColor" strokeWidth="3" />{P('M6 11v14M30 11v14M1.800 15v6M34.200 15v6')}</svg>,
  button: <svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="13" fill="none" stroke="currentColor" strokeWidth="3" /><circle cx="18" cy="18" r="6.500" fill="currentColor" /></svg>,
  star: <svg viewBox="0 0 24 24"><path d="M12 1.800l3.100 6.600 7.100.9-5.200 5 1.300 7.100L12 17.900l-6.300 3.500L7 14.300l-5.200-5 7.100-.9z" /></svg>,
};
/** Viñetas propias de cada juego; si no hay, una diana. */
export const Art: Record<string, ReactNode> = {
  galeones: <svg viewBox="0 0 100 100"><circle cx="66" cy="38" r="22" fill="#ffe08a" /><path d="M28 60h54l-9 17H37z" fill="#3b0f3f" /><path d="M54 58V16M54 20c17 4 20 20 12 34H54zM50 26c-12 5-15 16-15 28h15z" fill="#fff4d8" stroke="#3b0f3f" strokeWidth="2.500" /><path d="M14 78q8-7 16 0t16 0 16 0 16 0 16 0v26H14z" fill="#12a5a0" /></svg>,
  voley: <svg viewBox="0 0 100 100"><path d="M8 62h84" stroke="#3a1670" strokeWidth="4" /><path d="M8 62v22h84V62M22 62v22M36 62v22M50 62v22M64 62v22M78 62v22M8 73h84" fill="none" stroke="#fff" strokeWidth="2.500" /><circle cx="54" cy="36" r="21" fill="#fff" /><path d="M54 15c-10 12-10 30 0 42M33 36c12-8 30-8 42 0M40 20c12 6 24 18 27 32" fill="none" stroke="#6d28d9" strokeWidth="4" /></svg>,
  hojalata: <svg viewBox="0 0 100 100"><path d="M54 30V16M36 15h36" stroke="#16324f" strokeWidth="5" strokeLinecap="round" /><circle cx="54" cy="52" r="24" fill="#e8432f" /><path d="M30 54h48" stroke="#c3ced8" strokeWidth="6" /><circle cx="54" cy="49" r="11" fill="#16324f" /><circle cx="54" cy="49" r="7.500" fill="#ffe45c" /><circle cx="54" cy="49" r="3" fill="#16324f" /><path d="M40 73l-4 12M68 73l4 12" stroke="#16324f" strokeWidth="5" strokeLinecap="round" /></svg>,
  cocina: <svg viewBox="0 0 100 100"><circle cx="54" cy="52" r="30" fill="#fff" /><circle cx="54" cy="52" r="21" fill="#dff3e6" /><path d="M39 50q15-22 30 0z" fill="#f0a23c" /><path d="M37 52h34v5H37z" fill="#57b847" /><path d="M39 57h30v5H39z" fill="#7a3b25" /><path d="M39 63h30q-2 8-8 8H47q-6 0-8-8z" fill="#f0a23c" /></svg>,
};
export function Btn(p: { onClick(): void; children: ReactNode; cls?: string; disabled?: boolean; label?: string; quiet?: boolean }) {
  return <button type="button" className={`btn ${p.cls ?? ''}`} disabled={p.disabled} aria-label={p.label} onClick={() => { if (!p.quiet) sfx('tap'); p.onClick(); }}>{p.children}</button>;
}
export function IconBtn(p: { onClick(): void; icon: ReactNode; label: string }) {
  return <button type="button" className="icon" aria-label={p.label} onClick={() => { sfx('tap'); p.onClick(); }}>{p.icon}</button>;
}
export function Stepper<V>(p: { label: string; hint?: string; values: [V, string][]; value: V; onChange(v: V): void }) {
  const i = Math.max(0, p.values.findIndex(([v]) => v === p.value));
  const go = (d: number) => { sfx('toggle'); p.onChange(p.values[i + d][0]); };
  return (
    <div className="step"><span>{p.label}{p.hint && <small>{p.hint}</small>}</span>
      <div className="stepper"><button type="button" aria-label={`${p.label}: menos`} disabled={i === 0} onClick={() => go(-1)}>−</button><output>{p.values[i][1]}</output><button type="button" aria-label={`${p.label}: más`} disabled={i === p.values.length - 1} onClick={() => go(1)}>+</button></div>
    </div>
  );
}
