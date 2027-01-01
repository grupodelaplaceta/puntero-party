import type { GamePlayer, GameResult, PointerInput, ServerCtx, ServerGame } from './types.ts';
import { clamp, rank, round2 } from './util.ts';

/** Escenario común de los juegos 2D: 800×450, y hacia abajo. */
export const W = 800, H = 450;
export const toWorld = (i: Pick<PointerInput, 'x' | 'y'>): [number, number] => [((i.x + 1) / 2) * W, ((1 - i.y) / 2) * H];

/** Lo que toda persona (o bot) tiene en un juego 2D. x,y = su mira en el escenario. */
export interface Man { p: GamePlayer; i: number; x: number; y: number; score: number; here: boolean; wait: number; gx: number; gy: number }
/** Fila de jugador: id, mira x, mira y, puntos y lo que añada cada juego. */
export type Row = [string, number, number, number, ...(number | string)[]];
export interface Snap { t: number; p: Row[]; g?: number[]; h?: number }

/** Base de los juegos 2D: jugadores, mira, equipos, corazones, estrellas y resultados. Cada juego pone sus reglas. */
export abstract class Party<M extends Man = Man> implements ServerGame {
  protected c!: ServerCtx; men: M[] = []; time = 0;
  /** Cooperativo: vidas del grupo y puntos para 1, 2 y 3 estrellas (se ajustan a cuánta gente juega y cuánto dura). */
  hearts = 0; protected goals: [number, number, number] = [0, 0, 0];
  protected get coop() { return this.c.ruleset === 'coop'; }
  protected get diff() { return this.c.difficulty - 1; }
  /** 1 con una persona, sube despacio con más. */
  protected get pace() { return 0.7 + 0.3 * this.c.players.length; }

  protected abstract extra(p: GamePlayer, i: number): Omit<M, keyof Man>;
  protected setup() {}
  protected abstract tick(dt: number): void;
  protected act(_m: M, _type: string, _data?: unknown) {}
  /** Un bot decide: mueve su meta (gx, gy) y actúa. */
  protected think(_m: M, _dt: number) {}
  protected row(_m: M): (number | string)[] { return []; }
  protected world(): object { return {}; }
  protected detail(_m: M) { return ''; }
  protected botSpeed = 420;
  protected stars(base: [number, number, number]) { const k = this.pace * (this.c.duration / 120); this.goals = base.map((v) => Math.round((v * k) / 10) * 10) as [number, number, number]; }

  init(c: ServerCtx) { this.c = c; }
  prepare() { this.men = this.c.players.map((p, i) => ({ p, i, x: W / 2, y: H / 2, score: 0, here: true, wait: 0.6 + Math.random(), gx: W / 2, gy: H / 2, ...this.extra(p, i) }) as M); this.setup(); }
  start() {}
  update(dt: number, t: number) {
    this.time = t;
    for (const m of this.men) if (m.p.bot) { m.wait -= dt; this.think(m, dt); const d = Math.hypot(m.gx - m.x, m.gy - m.y), v = this.botSpeed * dt; if (d <= v) { m.x = m.gx; m.y = m.gy; } else { m.x += ((m.gx - m.x) / d) * v; m.y += ((m.gy - m.y) / d) * v; } } else if (m.here) [m.x, m.y] = toWorld(m.p.input);
    this.tick(dt);
  }
  action(id: string, type: string, data: unknown) { const m = this.men.find((o) => o.p.id === id); if (!m) return; if (m.here) [m.x, m.y] = toWorld(m.p.input); this.act(m, type, data); }
  presence(id: string, here: boolean) { const m = this.men.find((o) => o.p.id === id); if (m) m.here = here; }
  protected ally(a: M, b: M) { return a !== b && (this.coop || (this.c.ruleset === 'teams' && a.p.team === b.p.team)); }
  protected add(m: M | undefined, n: number) { if (m) m.score = Math.max(0, m.score + n); }
  protected say(type: string, d: object = {}) { this.c.emit(type, d); }

  snapshot(): Snap { return { t: round2(this.time), p: this.men.map((m): Row => [m.p.id, Math.round(m.x), Math.round(m.y), m.score, ...this.row(m)]), ...(this.coop ? { g: this.goals, h: Math.ceil(this.hearts) } : {}), ...this.world() }; }
  isOver() { return this.coop && this.hearts <= 0; }
  protected get total() { return this.men.reduce((a, m) => a + m.score, 0); }
  protected title = { win: 'gana', good: ['Por los pelos', 'Muy bien', 'Perfecto'], bad: 'Se acabó' };
  finish(): GameResult {
    const rows = rank(this.men.map((m) => ({ id: m.p.id, score: m.score, detail: this.detail(m) }))), who = (id: string) => this.men.find((m) => m.p.id === id)!.p;
    if (this.coop) { const s = (this.hearts <= 0 ? 0 : this.goals.filter((g) => this.total >= g).length) as 0 | 1 | 2 | 3; return { won: s > 0, stars: s, headline: this.hearts <= 0 ? this.title.bad : s ? this.title.good[s - 1] : `Faltaron ${clamp(this.goals[0] - this.total, 1, 9999)} puntos`, ranking: rows }; }
    if (this.c.ruleset === 'teams') {
      const t = [0, 1].map((k) => this.men.filter((m) => m.p.team === k).reduce((a, m) => a + m.score, 0)) as [number, number];
      for (const r of rows) { const k = who(r.id).team; r.place = t[k] >= t[1 - k] ? 1 : 2; } rows.sort((a, b) => a.place - b.place || b.score - a.score);
      return { headline: t[0] === t[1] ? 'Empate entre equipos' : `Gana ${t[0] > t[1] ? 'Coral' : 'Turquesa'}`, teamScores: t, ranking: rows };
    }
    const top = rows.filter((r) => r.place === 1); return { headline: top.length > 1 ? 'Empate en lo más alto' : `${who(rows[0].id).name} ${this.title.win}`, ranking: rows };
  }
  dispose() { this.men = []; }
}
export const near = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
export const any = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];
