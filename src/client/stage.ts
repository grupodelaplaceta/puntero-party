/**
 * Dos posturas:
 *  - Vertical (la principal): pantalla 16:9 arriba y mando con botones debajo.
 *  - Horizontal: el juego ocupa toda la pantalla y los botones flotan encima.
 */
export const isPortrait = () => innerHeight > innerWidth * 0.95;

/** Tamaño de la pantalla de juego (no del móvil). */
export function viewSize() {
  const w = innerWidth, h = innerHeight;
  if (!isPortrait()) return { w, h };
  // En tabletas casi cuadradas, dejar siempre sitio al mando.
  const vw = Math.min(w, Math.round(((h * 0.58) * 16) / 9));
  return { w: vw, h: Math.round((vw * 9) / 16) };
}
function apply() {
  const r = document.documentElement, { w, h } = viewSize();
  r.style.setProperty('--sw', `${innerWidth}px`); r.style.setProperty('--sh', `${innerHeight}px`);
  r.style.setProperty('--vw', `${w}px`); r.style.setProperty('--vh', `${h}px`);
  r.dataset.port = isPortrait() ? '1' : '0';
}
window.addEventListener('resize', () => { apply(); window.dispatchEvent(new Event('stage')); });
apply();

let lock: { release(): Promise<void> } | null = null;
export async function keepAwake(on: boolean) {
  try {
    if (on && !lock) { lock = await (navigator as any).wakeLock?.request('screen') ?? null; (lock as any)?.addEventListener('release', () => { lock = null; }); }
    if (!on) { await lock?.release(); lock = null; }
  } catch { /* opcional */ }
}
/** En Android: pantalla completa y sin que gire al usar el timón. En iPhone no se puede y se pide el bloqueo de giro. */
export async function goFullscreen() {
  try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await (screen.orientation as any)?.lock?.(isPortrait() ? 'portrait' : 'landscape'); } catch { /* opcional */ }
}
