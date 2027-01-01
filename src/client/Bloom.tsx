import { useEffect, useRef, useState } from 'react';
import { buzz, sfx } from './audio.ts';

const IN = 430, OUT = 460;
/**
 * Transición de la casa: la roseta de La Placeta florece hasta cubrir la pantalla, se cambia la escena debajo y se recoge.
 * Devuelve la escena que toca pintar: mientras se abre, sigue siendo la anterior.
 */
export function useBloom<T>(scene: string, live: T): { scene: string; data: T; cover: 'in' | 'out' | '' } {
  const [shown, setShown] = useState({ scene, data: live }), [cover, setCover] = useState<'in' | 'out' | ''>(''), last = useRef({ scene, data: live });
  last.current = { scene, data: live };
  useEffect(() => {
    if (scene === shown.scene) return;
    setCover('in'); sfx('bloom'); buzz(12);
    const a = window.setTimeout(() => { setShown(last.current); setCover('out'); sfx('unbloom'); }, IN);
    return () => { clearTimeout(a); };
  }, [scene]);
  useEffect(() => { if (cover !== 'out') return; const t = setTimeout(() => setCover(''), OUT); return () => clearTimeout(t); }, [cover]);
  return { ...(scene === shown.scene ? { scene, data: live } : shown), cover };
}
export const Bloom = ({ cover }: { cover: string }) => (cover ? <div className={`bloom ${cover}`} aria-hidden><i /><i /><i /><b /></div> : null);
/** Lluvia de rosetas para el podio. */
export const Petals = () => <div className="petals" aria-hidden>{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ left: `${(i * 53) % 100}%`, width: 14 + ((i * 7) % 20), animationDelay: `${-((i * 1.37) % 6)}s`, animationDuration: `${4.5 + (i % 5) * 0.7}s`, background: ['#fff', '#c4b5fd', '#e6ff3a', '#ff4b3e', '#8b5cf6'][i % 5] }} />)}</div>;
