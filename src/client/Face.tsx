import { useEffect, useRef } from 'react';
import { drawHead, lookOf, type Mood } from './avatar.ts';
export function Face({ look, color, mood = 'bien', size, cls = '' }: { look: number; color: string; mood?: Mood; size: number; cls?: string }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const c = cv.current!, d = Math.min(3, devicePixelRatio * 1.5); c.width = c.height = Math.round(size * d); const g = c.getContext('2d')!; g.scale((size * d) / 310, (size * d) / 310); g.translate(155, 168); drawHead(g, lookOf(look), color, mood); }, [look, color, mood, size]);
  return <canvas ref={cv} className={`face ${cls}`} style={{ width: size, height: size }} aria-hidden />;
}
