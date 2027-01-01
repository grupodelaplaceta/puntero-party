import type { GamePlayer, GameResult, ServerCtx, ServerGame } from '../../shared/types.ts';
import { clamp, num, rank, round2 } from '../../shared/util.ts';
import { bossOpen, CLIP, dirTo, hits, hurts, INFO, K, life, pos, RELOAD, TAN, type Snap } from './track.ts';

interface Foe { id: number; k: number; s: number; t0: number; hp: number; max: number }
interface Gun { p: GamePlayer; dx: number; dy: number; pts: number; ammo: number; load: number; cool: number; run: number; best: number; bombs: number; charge: number; stun: number; shots: number; good: number; kills: number; here: boolean; double: number; ai: { foe: number; wait: number; see: number } }
export const combo = (n: number) => (n >= 20 ? 4 : n >= 10 ? 3 : n >= 5 ? 2 : 1);

class Hojalata implements ServerGame {
  private c!: ServerCtx; guns: Gun[] = []; foes: Foe[] = []; time = 0; hp = 100;
  private ids = 1; private next = 0.5; private special = 9; private boss = false; private goals: [number, number, number] = [0, 0, 0];
  private get coop() { return this.c.ruleset === 'coop'; }
  init(c: ServerCtx) { this.c = c; }
  prepare() {
    this.guns = this.c.players.map((p) => ({ p, dx: 0, dy: 0, pts: 0, ammo: CLIP, load: 0, cool: 0, run: 0, best: 0, bombs: 1, charge: 0, stun: 0, shots: 0, good: 0, kills: 0, here: true, double: 0, ai: { foe: 0, wait: 1 + Math.random(), see: 0 } }));
    const k = (0.55 + 0.45 * this.c.players.length) * (this.c.duration / 120); this.goals = [450, 950, 1500].map((v) => Math.round((v * k) / 50) * 50) as [number, number, number];
  }
  start() {}
  private spawn(k: number) { const f = { id: this.ids++, k, s: Math.round(Math.random() * 9999) / 10, t0: this.time, hp: INFO[k].hp, max: INFO[k].hp }; if (k === K.boss) f.hp = f.max = Math.round(10 + 13 * this.guns.length); this.foes.push(f); return f; }

  update(dt: number, elapsed: number) {
    this.time = elapsed; const u = elapsed / this.c.duration, n = this.guns.length;
    if ((this.next -= dt) < 0 && this.foes.length < 8 + n * 2.5) {
      const r = Math.random(); this.spawn(u > 0.18 && r < 0.2 ? K.wheel : u > 0.08 && r < 0.42 ? K.keg : K.drone);
      this.next = ([1.9, 1.5, 1.15][this.c.difficulty - 1] * (1.15 - 0.5 * u)) / (0.3 + 0.38 * n);
    }
    if ((this.special -= dt) < 0) { const r = Math.random(); this.spawn(r < 0.4 ? K.gold : r < 0.75 ? K.crate : K.mail); this.special = 5 + Math.random() * 4; }
    if (!this.boss && this.c.duration - elapsed < 38) { this.boss = true; this.spawn(K.boss); this.c.emit('boss'); }
    for (const b of this.foes) if (b.k === K.boss && Math.random() < dt * 0.22 * (1 + n * 0.15)) this.spawn(K.keg);
    for (const g of this.guns) {
      for (const k of ['cool', 'stun', 'double'] as const) g[k] = Math.max(0, g[k] - dt);
      if (g.load > 0 && (g.load -= dt) <= 0) { g.load = 0; g.ammo = CLIP; }
      if (g.p.bot) this.think(g, dt); else if (g.p.input.extra.length >= 2) { g.dx = clamp(g.p.input.extra[0], -1.3, 1.3); g.dy = clamp(g.p.input.extra[1], -0.6, 0.6); }
    }
    for (const f of this.foes) if (elapsed - f.t0 > life(f.k, f.s)) { f.hp = -1; if (hurts(f.k)) this.crash(f); }
    this.foes = this.foes.filter((f) => f.hp > 0);
  }

  /** Un robot llega al tren. */
  private crash(f: Foe) {
    const dmg = f.k === K.wheel ? 12 : 7; let v = '';
    if (this.coop) this.hp = Math.max(0, this.hp - dmg * [0.7, 0.9, 1.15][this.c.difficulty - 1]);
    else { const l = this.guns.filter((g) => g.here || g.p.bot), g = l[f.id % l.length]; if (g) { g.stun = 1.3; g.pts = Math.max(0, g.pts - 15); g.run = 0; v = g.p.id; } }
    const p = pos(f.k, f.s, life(f.k, f.s)); this.c.emit('crash', { x: round2(p[0]), y: round2(p[1]), id: v });
  }

  action(id: string, type: string, data: unknown) {
    const g = this.guns.find((o) => o.p.id === id); if (!g) return;
    if (type === 'load') this.reload(g);
    if (!Array.isArray(data)) return;
    // El disparo se juzga con la escena que el jugador veía, con un margen máximo de 0,35 s.
    const dx = clamp(num(data[0]), -1.3, 1.3), dy = clamp(num(data[1]), -0.6, 0.6), t = clamp(num(data[2], this.time), this.time - 0.35, this.time + 0.05);
    if (type === 'fire') this.fire(g, dx, dy, t);
    if (type === 'bomb') this.bomb(g, dx, dy, t);
  }
  private reload(g: Gun) { if (!g.load && g.ammo < CLIP) { g.load = RELOAD; this.c.emit('load', { id: g.p.id }); } }

  private fire(g: Gun, dx: number, dy: number, t: number) {
    if (g.stun > 0 || g.load > 0 || g.cool > 0) return;
    if (g.ammo <= 0) return this.reload(g);
    g.ammo--; g.cool = 0.12; g.shots++; g.dx = dx; g.dy = dy;
    const f = this.foes.filter((o) => o.hp > 0 && hits(dx, dy, pos(o.k, o.s, t - o.t0), INFO[o.k].r)).sort((a, b) => pos(a.k, a.s, t - a.t0)[2] - pos(b.k, b.s, t - b.t0)[2])[0];
    this.c.emit('shot', { id: g.p.id, x: round2(dx * 100) / 100, y: round2(dy * 100) / 100, f: f?.id ?? 0 });
    if (!f) g.run = 0; else { g.good++; this.damage(g, f, 1, t); }
    if (!g.ammo) this.reload(g);
  }
  private bomb(g: Gun, dx: number, dy: number, t: number) {
    if (g.bombs <= 0 || g.stun > 0) return;
    g.bombs--; this.c.emit('bomb', { id: g.p.id, x: dx, y: dy });
    for (const f of this.foes) { const [x, y] = dirTo(pos(f.k, f.s, t - f.t0)); if (f.k !== K.mail && Math.hypot(x - dx, y - dy) < 0.3) this.damage(g, f, f.k === K.boss ? 6 : 9, t); }
    this.foes = this.foes.filter((f) => f.hp > 0);
  }
  private damage(g: Gun, f: Foe, d: number, t: number) {
    const p = pos(f.k, f.s, t - f.t0), at = { x: round2(p[0]), y: round2(p[1]), z: round2(p[2]), k: f.k, id: g.p.id };
    if (f.k === K.mail) { f.hp = 0; g.run = 0; g.pts = Math.max(0, g.pts - 20); this.c.emit('oops', at); return; }
    if (f.k === K.boss && !bossOpen(t - f.t0)) { this.c.emit('clank', at); return; }
    f.hp -= d; g.run++; g.best = Math.max(g.best, g.run); const m = combo(g.run) * (g.double > 0 ? 2 : 1);
    if (f.k === K.boss) g.pts += INFO[K.boss].pts * Math.min(d, 3) * m;
    if (f.hp > 0) { this.c.emit('dent', at); return; }
    const v = (f.k === K.boss ? 60 : INFO[f.k].pts) * m; g.pts += v; g.kills++;
    if (++g.charge >= 9) { g.charge = 0; g.bombs = Math.min(3, g.bombs + 1); }
    let gift = '';
    if (f.k === K.crate) { const r = Math.random(); if (r < 0.5) { g.bombs = Math.min(3, g.bombs + 1); gift = 'Bomba'; } else if (this.coop && r < 0.75) { this.hp = Math.min(100, this.hp + 15); gift = 'Caldera +15'; } else { g.double = 8; gift = 'Puntos dobles'; } }
    this.c.emit('kill', { ...at, v, gift });
  }

  private think(g: Gun, dt: number) {
    const a = g.ai, diff = this.c.difficulty - 1; let f = this.foes.find((o) => o.id === a.foe);
    if (!f || (f.k === K.boss && !bossOpen(this.time - f.t0))) { f = this.foes.filter((o) => o.k !== K.mail && this.time - o.t0 > 1 && !(o.k === K.boss && !bossOpen(this.time - o.t0))).sort(() => Math.random() - 0.5)[0]; a.foe = f?.id ?? 0; a.see = 0; }
    if (!f) return;
    a.see += dt; const [x, y] = dirTo(pos(f.k, f.s, this.time - f.t0)), e = [0.06, 0.042, 0.026][diff], w = Math.min(1, dt * [3, 4.2, 6][diff]);
    g.dx += (clamp(x, -1, 1) - g.dx) * w; g.dy += (clamp(y, -TAN, TAN) - g.dy) * w;
    if ((a.wait -= dt) < 0 && a.see > 0.5 && Math.hypot(x - g.dx, y - g.dy) < 0.1) { a.wait = [0.75, 0.55, 0.38][diff] * (0.7 + Math.random() * 0.8); this.fire(g, g.dx + (Math.random() - 0.5) * 2 * e, g.dy + (Math.random() - 0.5) * 2 * e, this.time); if (g.bombs && Math.random() < 0.02) this.bomb(g, g.dx, g.dy, this.time); }
  }
  presence(id: string, here: boolean) { const g = this.guns.find((o) => o.p.id === id); if (g) g.here = here; }
  snapshot(): Snap {
    return { t: round2(this.time), hp: Math.ceil(this.hp), g: this.goals, e: this.foes.map((f) => [f.id, f.k, f.s, Math.round(f.t0 * 1000) / 1000, round2(f.hp / f.max)]), p: this.guns.map((g) => [g.p.id, Math.round(g.dx * 1000) / 1000, Math.round(g.dy * 1000) / 1000, g.pts, g.load > 0 ? -1 : g.ammo, g.run, g.bombs, g.stun > 0 ? 1 : 0]) };
  }
  isOver() { return this.coop && this.hp <= 0; }
  finish(): GameResult {
    const rows = rank(this.guns.map((g) => ({ id: g.p.id, score: g.pts, detail: `${g.shots ? Math.round((g.good / g.shots) * 100) : 0} % de puntería, racha ${g.best}` }))), sum = (t: number) => this.guns.filter((g) => g.p.team === t).reduce((a, g) => a + g.pts, 0);
    const name = (id: string) => this.guns.find((g) => g.p.id === id)!.p.name;
    if (this.coop) { const total = this.guns.reduce((a, g) => a + g.pts, 0), stars = (this.hp <= 0 ? 0 : 1 + this.goals.slice(1).filter((v) => total >= v).length) as 0 | 1 | 2 | 3; return { won: stars > 0, stars, headline: this.hp <= 0 ? 'El tren no llega' : stars === 3 ? 'Ni un tornillo en pie' : 'El tren llega a la estación', ranking: rows }; }
    if (this.c.ruleset === 'teams') { const t: [number, number] = [sum(0), sum(1)]; for (const r of rows) { const k = this.guns.find((g) => g.p.id === r.id)!.p.team; r.place = t[k] >= t[1 - k] ? 1 : 2; } rows.sort((a, b) => a.place - b.place || b.score - a.score); return { headline: t[0] === t[1] ? 'Empate en las vías' : `Gana ${t[0] > t[1] ? 'Coral' : 'Turquesa'}`, teamScores: t, ranking: rows }; }
    return { headline: rows.filter((r) => r.place === 1).length > 1 ? 'Empate de gatillo' : `${name(rows[0].id)} tiene la mejor puntería`, ranking: rows };
  }
  dispose() { this.guns = []; this.foes = []; }
}
export default () => new Hojalata();
