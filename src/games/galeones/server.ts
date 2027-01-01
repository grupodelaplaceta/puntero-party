import type { GamePlayer, GameResult, ServerCtx, ServerGame } from '../../shared/types.ts';
import { clamp, dist, lerp, num, rank, round2, TAU, wrapAngle } from '../../shared/util.ts';
import { F, flight, HP, MAPS, R, RANGE, RELOAD, type Island, type ShipRow, type Snap } from './world.ts';

interface Ship {
  p: GamePlayer; here: boolean; x: number; z: number; h: number; v: number; kx: number; kz: number;
  hp: number; sail: boolean; gold: number; reload: number; power: number; boost: number; shield: number; triple: boolean;
  safe: number; dead: number; out: boolean; lives: number; outAt: number; sinks: number; dealt: number; lastHit: string;
  ax: number; az: number; ai: { t: number; gx: number; gz: number; fire: number };
}
interface Ball { x: number; z: number; t: number; by: Ship }
interface Item { id: number; x: number; z: number; v: number }
interface Barrel { id: number; x: number; z: number; by: Ship; arm: number }

class Galeones implements ServerGame {
  private c!: ServerCtx;
  private ships: Ship[] = [];
  private balls: Ball[] = [];
  private chests: Item[] = [];
  private crates: Item[] = [];
  private barrels: Barrel[] = [];
  private map = 0; private isles: Island[] = [];
  private time = 0; private ids = 1; private crateT = 4; private bigT = 28; private ring = 0;
  private get survival() { return this.c.ruleset === 'survival'; }

  init(c: ServerCtx) { this.c = c; this.map = Math.floor(Math.random() * MAPS.length); this.isles = MAPS[this.map]; }

  prepare() {
    const n = this.c.players.length;
    this.ships = this.c.players.map((p, i) => {
      // En equipos, cada flota sale por su lado.
      const a = this.c.ruleset === 'teams' ? (p.team ? Math.PI : 0) + (this.c.players.filter((q, j) => j < i && q.team === p.team).length - 1) * 0.32 : (i / n) * TAU;
      const s: Ship = {
        p, here: true, x: 0, z: 0, h: 0, v: 0, kx: 0, kz: 0, hp: HP, sail: true, gold: 0, reload: 0, power: -1, boost: 0, shield: 0, triple: false,
        safe: 2, dead: 0, out: false, lives: this.survival ? 2 : 0, outAt: 0, sinks: 0, dealt: 0, lastHit: '', ax: 0, az: 0, ai: { t: 0, gx: 0, gz: 0, fire: 2 + Math.random() * 2 },
      };
      this.place(s, Math.sin(a) * 92, Math.cos(a) * 92);
      return s;
    });
    for (let i = 0; i < 5 + n; i++) this.chest(10);
    if (this.survival) this.ring = R;
  }
  start() {}

  private place(s: Ship, x: number, z: number) { s.x = x; s.z = z; s.h = Math.atan2(-x, -z); s.v = 0; s.ax = x + Math.sin(s.h) * 30; s.az = z + Math.cos(s.h) * 30; }

  private free(margin: number, rMax = this.survival ? this.ring * 0.85 : R * 0.9): [number, number] {
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * rMax, x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (this.isles.every((o) => dist(x, z, o.x, o.z) > o.r + margin)) return [x, z];
    }
    return [0, rMax * 0.5];
  }
  private chest(v: number, at?: [number, number]) { const [x, z] = at ?? this.free(5); this.chests.push({ id: this.ids++, x, z, v }); }

  update(dt: number, elapsed: number) {
    this.time = elapsed;
    if (this.survival) this.ring = lerp(R, 24, clamp((elapsed - 12) / (this.c.duration * 0.72), 0, 1));
    for (const s of this.ships) this.moveShip(s, dt);
    this.collide();
    this.flyBalls(dt);
    this.items(dt);
  }

  private moveShip(s: Ship, dt: number) {
    if (s.out) return;
    if (s.dead > 0) { s.dead -= dt; if (s.dead <= 0) this.respawn(s); return; }
    let steer = 0;
    if (s.p.bot) steer = this.think(s, dt);
    else if (s.here) {
      const r = s.p.input.roll, d = Math.max(0, Math.abs(r) - 0.07);
      steer = Math.sign(r) * clamp(d / 0.45, 0, 1);
      const e = s.p.input.extra;
      if (e.length >= 2) { s.ax = e[0]; s.az = e[1]; }
    }
    for (const k of ['reload', 'boost', 'shield', 'safe'] as const) s[k] = Math.max(0, s[k] - dt);
    const top = (s.sail && (s.here || s.p.bot) ? 13 : 2.5) * (s.boost ? 1.75 : 1);
    s.v += clamp(top - s.v, -9 * dt, (s.boost ? 16 : 6) * dt);
    s.h = wrapAngle(s.h - steer * (0.35 + 0.65 * clamp(s.v / 13, 0, 1)) * 1.25 * dt); // estribor = −h
    s.x += (Math.sin(s.h) * s.v + s.kx) * dt; s.z += (Math.cos(s.h) * s.v + s.kz) * dt;
    s.kx *= 1 - 2.5 * dt; s.kz *= 1 - 2.5 * dt;
    const r = Math.hypot(s.x, s.z);
    if (this.survival && r > this.ring) this.hurt(s, 7 * dt, null);
    if (r > R) { s.x *= R / r; s.z *= R / r; }
  }

  private collide() {
    const live = this.ships.filter((s) => !s.out && s.dead <= 0);
    for (const s of live) for (const o of this.isles) {
      const d = dist(s.x, s.z, o.x, o.z), min = o.r + 3.4;
      if (d < min && d > 0.01) {
        const nx = (s.x - o.x) / d, nz = (s.z - o.z) / d, vn = Math.sin(s.h) * s.v * nx + Math.cos(s.h) * s.v * nz;
        s.x = o.x + nx * min; s.z = o.z + nz * min;
        if (vn < -5) { this.hurt(s, 5, null); this.c.emit('bump', { id: s.p.id, x: s.x, z: s.z }); s.kx = nx * 9; s.kz = nz * 9; s.v *= 0.25; }
      }
    }
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j], d = dist(a.x, a.z, b.x, b.z);
      if (d > 6.4 || d < 0.01) continue;
      const nx = (b.x - a.x) / d, nz = (b.z - a.z) / d, push = (6.4 - d) / 2;
      a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
      const va = Math.sin(a.h) * a.v * nx + Math.cos(a.h) * a.v * nz, vb = -(Math.sin(b.h) * b.v * nx + Math.cos(b.h) * b.v * nz);
      if (va + vb > 6) {
        // El que embiste hace más daño del que recibe.
        a.kx = -nx * 11; a.kz = -nz * 11; b.kx = nx * 11; b.kz = nz * 11;
        if (va > 3) this.hurt(b, va * 1.5, a); if (vb > 3) this.hurt(a, vb * 1.5, b);
        this.c.emit('bump', { id: a.p.id, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
      }
    }
  }

  private flyBalls(dt: number) {
    for (const b of this.balls) {
      b.t -= dt;
      if (b.t > 0) continue;
      let kind = 'sea';
      if (this.isles.some((o) => dist(b.x, b.z, o.x, o.z) < o.r)) kind = 'land';
      for (const s of this.ships) {
        if (s === b.by || s.out || s.dead > 0) continue;
        const d = dist(b.x, b.z, s.x, s.z);
        if (d < 5.2 && !this.ally(s, b.by)) { kind = 'ship'; this.hurt(s, 13, b.by); }
      }
      this.c.emit('land', { x: round2(b.x), z: round2(b.z), k: kind, by: b.by.p.id });
    }
    this.balls = this.balls.filter((b) => b.t > 0);
  }

  private items(dt: number) {
    const live = this.ships.filter((s) => !s.out && s.dead <= 0);
    for (const s of live) {
      this.chests = this.chests.filter((c) => {
        if (dist(s.x, s.z, c.x, c.z) > 5.5) return true;
        s.gold += c.v; this.c.emit('gold', { id: s.p.id, v: c.v, x: c.x, z: c.z }); return false;
      });
      this.crates = this.crates.filter((c) => {
        if (s.power >= 0 || dist(s.x, s.z, c.x, c.z) > 5.5) return true;
        s.power = Math.floor(Math.random() * 4); this.c.emit('crate', { id: s.p.id, p: s.power }); return false;
      });
    }
    for (const b of this.barrels) {
      b.arm -= dt;
      const v = b.arm > 0 ? null : live.find((s) => (s !== b.by || b.arm < -4) && !this.ally(s, b.by) && dist(s.x, s.z, b.x, b.z) < 5.5);
      if (v) { b.id = 0; this.hurt(v, 42, b.by); this.c.emit('blast', { x: b.x, z: b.z }); }
    }
    this.barrels = this.barrels.filter((b) => b.id && b.arm > -45);
    while (this.chests.length < 4 + this.ships.length) this.chest(10);
    if ((this.crateT -= dt) < 0) { this.crateT = 5; if (this.crates.length < 5) { const [x, z] = this.free(5); this.crates.push({ id: this.ids++, x, z, v: 0 }); } }
    if (!this.survival && (this.bigT -= dt) < 0) { this.bigT = 32; this.chest(40); this.c.emit('big'); }
    if (this.survival) { const ok = (i: Item) => Math.hypot(i.x, i.z) < this.ring + 4; this.chests = this.chests.filter(ok); this.crates = this.crates.filter(ok); }
  }

  private ally(a: Ship, b: Ship) { return a !== b && this.c.ruleset === 'teams' && a.p.team === b.p.team; }

  private hurt(s: Ship, d: number, by: Ship | null) {
    if (s.safe > 0 || s.dead > 0 || s.out) return;
    if (s.shield > 0 && by) d *= 0.25;
    s.hp -= d;
    if (by && by !== s) { by.dealt += d; s.lastHit = by.p.id; }
    if (s.hp > 0) return;
    s.hp = 0;
    const k = this.ships.find((o) => o.p.id === s.lastHit && o !== s);
    if (k) { k.sinks++; if (!this.survival) k.gold += 15; }
    const lost = Math.floor((s.gold * 0.4) / 10) * 10;
    s.gold -= lost;
    for (let i = 0; i < Math.min(6, lost / 10 + 1); i++) {
      const a = (i / 6) * TAU, v = i === 0 ? 10 + Math.max(0, lost - 50) : 10;
      this.chest(v, [s.x + Math.sin(a) * (i ? 6 : 0), s.z + Math.cos(a) * (i ? 6 : 0)]);
    }
    this.c.emit('sink', { id: s.p.id, by: k?.p.id ?? '', x: round2(s.x), z: round2(s.z) });
    s.lastHit = ''; s.power = -1;
    if (this.survival && --s.lives <= 0) { s.out = true; s.outAt = this.time; } else s.dead = 4;
  }

  private respawn(s: Ship) {
    let best: [number, number] = this.free(8), far = -1;
    for (let i = 0; i < 12; i++) {
      const c = this.free(8), d = Math.min(...this.ships.filter((o) => o !== s && !o.out && o.dead <= 0).map((o) => dist(o.x, o.z, c[0], c[1])), 999);
      if (d > far) { far = d; best = c; }
    }
    this.place(s, ...best);
    s.hp = HP; s.dead = 0; s.safe = 3; s.sail = true; s.boost = s.shield = 0; s.triple = false; s.reload = 0;
  }

  /* ---------- acciones ---------- */

  action(id: string, type: string, data: unknown) {
    const s = this.ships.find((o) => o.p.id === id);
    if (!s || s.out || s.dead > 0) return;
    if (type === 'fire') { const d = data as number[]; if (Array.isArray(d)) { s.ax = num(d[0], s.ax); s.az = num(d[1], s.az); } this.fire(s); }
    if (type === 'sail') s.sail = !s.sail;
    if (type === 'power') this.use(s);
  }

  private fire(s: Ship) {
    if (s.reload > 0) return;
    s.reload = RELOAD; s.safe = 0;
    const a = Math.atan2(s.ax - s.x, s.az - s.z), d = clamp(dist(s.ax, s.az, s.x, s.z), RANGE.min, RANGE.max);
    const n = s.triple ? 7 : 3; s.triple = false;
    const shots: number[][] = [];
    for (let i = 0; i < n; i++) {
      const side = (i - (n - 1) / 2) * 3, dd = d + (Math.random() - 0.5) * 3;
      const x = s.x + Math.sin(a) * dd + Math.cos(a) * side, z = s.z + Math.cos(a) * dd - Math.sin(a) * side, t = flight(dd);
      this.balls.push({ x, z, t, by: s }); shots.push([round2(x), round2(z), round2(t)]);
    }
    this.c.emit('shot', { id: s.p.id, x: round2(s.x), z: round2(s.z), a: round2(a), s: shots });
  }

  private use(s: Ship) {
    if (s.power < 0) return;
    const p = s.power; s.power = -1;
    if (p === 0) s.boost = 5;
    if (p === 1) s.shield = 7;
    if (p === 2) { s.triple = true; s.reload = 0; }
    if (p === 3) this.barrels.push({ id: this.ids++, x: round2(s.x - Math.sin(s.h) * 7), z: round2(s.z - Math.cos(s.h) * 7), by: s, arm: 0.6 });
    this.c.emit('power', { id: s.p.id, p });
  }

  presence(id: string, here: boolean) { const s = this.ships.find((o) => o.p.id === id); if (s) s.here = here; }

  /* ---------- bots ---------- */

  private think(s: Ship, dt: number): number {
    const ai = s.ai, foes = this.ships.filter((o) => o !== s && !o.out && o.dead <= 0 && !this.ally(o, s));
    const near = foes.sort((a, b) => dist(a.x, a.z, s.x, s.z) - dist(b.x, b.z, s.x, s.z))[0];
    if ((ai.t -= dt) < 0) {
      ai.t = 0.7 + Math.random() * 0.6;
      const loot = [...this.chests, ...(s.power < 0 ? this.crates : [])].sort((a, b) => dist(a.x, a.z, s.x, s.z) - a.v - (dist(b.x, b.z, s.x, s.z) - b.v))[0];
      if (loot && !(this.survival && near)) { ai.gx = loot.x; ai.gz = loot.z; }
      else if (near) { const a = Math.atan2(s.x - near.x, s.z - near.z) + 0.7; ai.gx = near.x + Math.sin(a) * 28; ai.gz = near.z + Math.cos(a) * 28; }
      if (this.survival && Math.hypot(s.x, s.z) > this.ring - 16) { ai.gx = 0; ai.gz = this.ring * 0.3; }
      if (s.power === 1 ? s.hp < 60 : s.power === 3 ? near && dist(near.x, near.z, s.x, s.z) < 22 : s.power >= 0) this.use(s);
    }
    if ((ai.fire -= dt) < 0 && near) {
      const d = dist(near.x, near.z, s.x, s.z);
      if (d < 52 && this.time > 4) {
        const t = flight(d), e = [9, 6, 3.2][this.c.difficulty - 1];
        s.ax = near.x + Math.sin(near.h) * near.v * t + (Math.random() - 0.5) * 2 * e; s.az = near.z + Math.cos(near.h) * near.v * t + (Math.random() - 0.5) * 2 * e;
        this.fire(s); ai.fire = [3.6, 2.7, 2][this.c.difficulty - 1] + Math.random() * 1.4;
      } else ai.fire = 0.5;
    }
    let want = Math.atan2(ai.gx - s.x, ai.gz - s.z);
    // Rodear islas: si la proa va a dar con una, virar por el lado más corto.
    for (const o of this.isles) {
      const d = dist(o.x, o.z, s.x, s.z), to = Math.atan2(o.x - s.x, o.z - s.z), wide = Math.asin(clamp((o.r + 7) / d, 0, 1));
      const off = wrapAngle(want - to);
      if (d < o.r + 26 && Math.abs(off) < wide) want = to + (off >= 0 ? 1 : -1) * (wide + 0.1);
    }
    return clamp(-wrapAngle(want - s.h) * 1.8, -1, 1);
  }

  /* ---------- salida ---------- */

  snapshot(): Snap {
    return {
      m: this.map, r: this.survival ? round2(this.ring) : 0,
      s: this.ships.map((s): ShipRow => [
        s.p.id, round2(s.x), round2(s.z), round2(s.h), round2(s.v), Math.ceil(s.hp),
        (s.dead > 0 ? F.dead : 0) | (s.safe > 0 ? F.safe : 0) | (s.boost > 0 ? F.boost : 0) | (s.shield > 0 ? F.shield : 0) | (s.triple ? F.triple : 0) | (s.sail ? F.sail : 0) | (s.out ? F.out : 0),
        s.gold, round2(s.reload), s.power, s.lives, round2(s.ax), round2(s.az),
      ]),
      c: this.chests.map((c) => [c.id, round2(c.x), round2(c.z), c.v]),
      k: this.crates.map((c) => [c.id, round2(c.x), round2(c.z)]),
      b: this.barrels.map((b) => [b.id, b.x, b.z, b.by.p.id]),
    };
  }

  isOver() {
    if (!this.survival) return false;
    const live = this.ships.filter((s) => !s.out);
    return this.c.players.length > 1 && live.length <= 1;
  }

  finish(): GameResult {
    const hund = (s: Ship) => `${s.sinks} ${s.sinks === 1 ? 'hundido' : 'hundidos'}`;
    const name = (r: GameResult['ranking']) => r.filter((x) => x.place === 1).map((x) => this.c.players.find((p) => p.id === x.id)!.name).join(' y ');
    if (this.survival) {
      const rows = rank(this.ships.map((s) => ({ id: s.p.id, score: s.out ? Math.round(s.outAt) : 1000 + s.lives * 100 + Math.ceil(s.hp), detail: `${s.out ? `${Math.round(s.outAt)} s a flote` : 'A flote'} · ${hund(s)}` })));
      for (const r of rows) { const s = this.ships.find((o) => o.p.id === r.id)!; r.score = Math.round(s.out ? s.outAt : this.time); }
      return { headline: `${name(rows)} sigue a flote`, ranking: rows };
    }
    const rows = rank(this.ships.map((s) => ({ id: s.p.id, score: s.gold, detail: hund(s) })));
    if (this.c.ruleset === 'teams') {
      const t = [0, 1].map((k) => this.ships.filter((s) => s.p.team === k).reduce((a, s) => a + s.gold, 0)) as [number, number];
      for (const r of rows) { const k = this.ships.find((s) => s.p.id === r.id)!.p.team; r.place = t[k] >= t[1 - k] ? 1 : 2; }
      rows.sort((a, b) => a.place - b.place || b.score - a.score);
      return { headline: t[0] === t[1] ? 'Empate en alta mar' : `Gana la flota ${t[0] > t[1] ? 'Coral' : 'Turquesa'}`, teamScores: t, ranking: rows };
    }
    const w = rows.filter((r) => r.place === 1);
    return { headline: w.length > 1 ? 'Empate en lo más alto' : `${name(rows)} se queda el tesoro`, ranking: rows };
  }

  dispose() { this.ships = []; this.balls = []; this.chests = []; this.crates = []; this.barrels = []; }
}
export default () => new Galeones();
