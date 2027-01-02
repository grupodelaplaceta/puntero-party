import { useEffect, useRef, useState } from 'react';
import { drawHead, lookOf, packLook, partsOf, PIECES, type Mood } from './avatar.ts';
import { sfx } from './audio.ts';
const TICS: Mood[] = ['guiño', 'susto', 'feliz', 'fuerza', 'bien'];
export function Face({ look, color, mood = 'bien', size, cls = '' }: { look: number; color: string; mood?: Mood; size: number; cls?: string }) {
  const cv = useRef<HTMLCanvasElement>(null), [tic, setTic] = useState<Mood | null>(null), lively = size >= 50 && mood !== 'triste' && cls !== 'dark';
  // Gestos sueltos cada poco: nadie se está quieto.
  useEffect(() => { if (!lively || matchMedia('(prefers-reduced-motion: reduce)').matches) return; let a = 0; const go = () => { a = window.setTimeout(() => { setTic(TICS[Math.floor(Math.random() * TICS.length)]); a = window.setTimeout(() => { setTic(null); go(); }, 520); }, 900 + Math.random() * 2600); }; go(); return () => clearTimeout(a); }, [lively]);
  const m = tic && lively ? tic : mood;
  useEffect(() => { const c = cv.current!, d = Math.min(3, devicePixelRatio * 1.5); c.width = c.height = Math.round(size * d); const g = c.getContext('2d')!; g.scale((size * d) / 310, (size * d) / 310); g.translate(155, 168); drawHead(g, lookOf(look), color, m); }, [look, color, m, size]);
  return <canvas ref={cv} className={`face ${lively ? 'live' : ''} ${cls}`} style={{ width: size, height: size, animationDelay: `-${(look % 97) / 60}s` }} aria-hidden />;
}
/** Taller de muñecos: pieza a pieza o al azar. */
export function Maker({ look, color, onPick }: { look: number; color: string; onPick(n: number): void }) {
  const p = partsOf(look), set = (k: keyof typeof p, v: number) => { sfx('grab'); onPick(packLook({ ...p, [k]: v })); };
  return (<div className="maker"><div className="maker-top"><Face look={look} color={color} mood="feliz" size={132} /><button type="button" className="chip" onClick={() => { sfx('power'); const o = { ...p }; for (const q of PIECES) o[q.key] = Math.floor(Math.random() * q.n); onPick(packLook(o)); }}>Al azar</button></div>
    {PIECES.map((q) => <div key={q.key} className="piece"><span>{q.label}</span><div role="radiogroup" aria-label={q.label}>{Array.from({ length: q.n }, (_, i) => <button type="button" role="radio" key={i} aria-checked={p[q.key] === i} aria-label={`${q.label} ${i + 1}`} onClick={() => set(q.key, i)}><Face look={packLook({ ...p, [q.key]: i })} color={color} size={48} /></button>)}</div></div>)}</div>);
}
