import type { GameMeta, PlayerInfo, PointerInput, RoundInfo } from '../shared/types.ts';
import type { Ambience, Sfx, Song } from './audio.ts';

/* ---------- Ciclo de vida de un minijuego en el MÓVIL (solo pinta) ---------- */

export interface ClientCtx {
  /** Capa para canvas o lo que el juego quiera. */
  view: HTMLElement;
  /** Capa sobre la pantalla 16:9: rótulos, puntero, avisos. */
  hud: HTMLElement;
  /** El mando: debajo de la pantalla en vertical, flotando encima en horizontal. Botones e información. */
  deck: HTMLElement;
  /** Tamaño de la pantalla de juego en píxeles CSS. */
  size(): { w: number; h: number };
  meId: string;
  players(): PlayerInfo[];
  player(id: string): PlayerInfo | undefined;
  round: RoundInfo;
  /** Puntero del giroscopio, actualizado en cada fotograma. */
  pointer: Readonly<PointerInput>;
  /** Segundos que quedan. */
  timeLeft(): number;
  act(type: string, data?: unknown): void;
  /** Valores propios que viajan con el puntero 30 veces por segundo (máx. 6). */
  setExtra(v: number[]): void;
  onShake(fn: () => void): void;
  /** Efecto con posición opcional: pan −1..1, vol 0..1. */
  sfx(n: Sfx, o?: { pan?: number; vol?: number; rate?: number }): void;
  buzz(p: number | number[]): void;
  lowQuality: boolean;
}
export interface ClientGame {
  music?: Song;
  /** Canción para el tráiler cuando el juego lleva la suya en directo. */
  theme?: Song;
  ambience?: Ambience;
  init(ctx: ClientCtx): void | Promise<void>;
  /** Recibe el estado del servidor (20 Hz). */
  snapshot(s: any): void;
  /** Evento puntual del servidor. */
  event(type: string, data: any): void;
  start(): void;
  update(dt: number, time: number): void;
  resize(w: number, h: number): void;
  finish(): void;
  dispose(): void;
}
export type ClientGameFactory = () => ClientGame;

const metas = import.meta.glob<{ default: GameMeta }>('../games/*/meta.ts', { eager: true });
const clients = import.meta.glob<{ default: ClientGameFactory; preview?(value: string): () => void }>('../games/*/client.ts');
export const GAMES: GameMeta[] = Object.values(metas).map((m) => m.default);
export const gameMeta = (id: string) => GAMES.find((g) => g.id === id)!;
export const loadClient = async (id: string) => (await clients[`../games/${id}/client.ts`]()).default;

/** Muestra de una opción (oír una canción). Devuelve cómo pararla. */
export const loadPreview = async (id: string) => (await clients[`../games/${id}/client.ts`]()).preview;

/* ---------- Ayudas para juegos ---------- */

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '', parent?: HTMLElement) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  parent?.append(e);
  return e;
}

/** Botones del juego en marcha, por sitio. Un mando remoto los pinta en el móvil y los pulsa desde allí. */
export const PADS = new Map<string, { el: HTMLElement; label: string; cool: number; press(down: boolean): void }>();

/** Botón de mando grande. Responde al tocar, no al soltar. */
export function padButton(parent: HTMLElement, cls: string, label: string, down: () => void, up?: () => void) {
  const b = h('button', `pad ${cls}`, '', parent);
  const t = h('span', 'pad-label', label, b), ring = h('i', 'pad-ring', '', b);
  b.type = 'button';
  const on = () => { b.classList.add('on'); down(); }, off = () => { if (b.classList.contains('on')) { b.classList.remove('on'); up?.(); } };
  const me = { el: b as HTMLElement, label, cool: 0, press: (d: boolean) => (d ? on() : off()) }; PADS.set(cls.split(' ')[0], me);
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); on(); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave'] as const) b.addEventListener(n, off);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  return {
    el: b,
    label(s: string) { me.label = s; if (t.textContent !== s) t.textContent = s; },
    /** 0..1: recarga pendiente */
    cool(v: number) { me.cool = v; ring.style.setProperty('--c', v.toFixed(2)); b.classList.toggle('wait', v > 0.02); },
  };
}

/** Guarda los últimos estados y da el par a interpolar ~100 ms por detrás. */
export class SnapBuffer<S> {
  private q: { t: number; s: S }[] = [];
  push(s: S) { this.q.push({ t: performance.now(), s }); if (this.q.length > 12) this.q.shift(); }
  get latest() { return this.q[this.q.length - 1]?.s; }
  sample(delay = 105): { a: S; b: S; k: number } | null {
    const n = this.q.length; if (!n) return null;
    const t = performance.now() - delay;
    let i = n - 1; while (i > 0 && this.q[i].t > t) i--;
    const a = this.q[i], b = this.q[Math.min(i + 1, n - 1)];
    return { a: a.s, b: b.s, k: b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 1 };
  }
}
export const mmss = (s: number) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
