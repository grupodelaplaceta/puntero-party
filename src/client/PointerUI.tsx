import { useEffect, useRef } from 'react';
import { buzz, sfx } from './audio.ts';
import { handUrl } from './hands.ts';
import { gyro } from './gyro.ts';
import { SCREEN } from './role.ts';

const HIT = 'button, a, input';
/** Los menús también se manejan apuntando. `ui.press` pulsa lo que haya bajo la mira; el dedo y el ratón siguen valiendo. */
export const ui = { on: false, press: () => {} };

export function PointerUI({ color }: { color: string }) {
  const cur = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0, last = performance.now(), hov: HTMLElement | null = null, keep: HTMLElement | null = null, lost = 0;
    const mark = (e: HTMLElement | null) => { if (e === hov) return; hov?.classList.remove('hov'); hov = e; if (e) { e.classList.add('hov'); keep = e; sfx('tick', { vol: 0.16, rate: 2.2 }); buzz(6); } cur.current?.classList.toggle('on', !!e); };
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (t - last) / 1000); last = t;
      const { x, y } = gyro.out, u = (x + 1) / 2, v = (1 - y) / 2, px = Math.min(innerWidth - 2, Math.max(1, u * innerWidth)), py = Math.min(innerHeight - 2, Math.max(1, v * innerHeight));
      if (cur.current) { cur.current.style.left = `${u * 100}%`; cur.current.style.top = `${v * 100}%`; }
      const el = document.elementFromPoint(px, py) as HTMLElement | null, b = el?.closest<HTMLElement>(HIT) ?? null, ok = b && !(b as HTMLButtonElement).disabled && !b.closest('.press') ? b : null;
      if (ok) lost = 0; else lost += dt;
      mark(ok);
      // Apuntar arriba o abajo del todo desplaza la lista; a los lados, las fichas.
      const chips = el?.closest<HTMLElement>('.chips'); if (chips && Math.abs(x) > 0.6) chips.scrollLeft += Math.sign(x) * (Math.abs(x) - 0.6) * 1500 * dt;
      const all = [...document.querySelectorAll<HTMLElement>('.sheet, .scroll, .det-txt')].filter((e) => e.scrollHeight > e.clientHeight + 4 && getComputedStyle(e).overflowY !== 'visible'), box = all[all.length - 1]; if (box && Math.abs(y) > 0.72) box.scrollTop -= Math.sign(y) * (Math.abs(y) - 0.72) * 2600 * dt;
    };
    raf = requestAnimationFrame(frame);
    ui.on = true;
    // Al pulsar se mueve un poco la mano: vale lo último que se señalaba hace menos de 0,2 s.
    ui.press = () => { const e = hov ?? (lost < 0.2 && keep?.isConnected ? keep : null); cur.current?.animate([{ scale: 0.7 }, { scale: 1 }], 160); if (!e) return sfx('back', { vol: 0.5 }); buzz(18); if (e instanceof HTMLInputElement) e.focus(); else e.click(); };
    return () => { cancelAnimationFrame(raf); ui.on = false; hov?.classList.remove('hov'); };
  }, []);
  return (<>
    <div className="cursor" ref={cur} aria-hidden><i className="ros" /><img src={handUrl(color, 'punta')} alt="" draggable={false} /></div>
    {!SCREEN && <button type="button" className="press" aria-label="Pulsar lo que señalas" onPointerDown={(e) => { e.preventDefault(); ui.press(); }}><i className="ros" /><span>Pulsar</span></button>}
  </>);
}
