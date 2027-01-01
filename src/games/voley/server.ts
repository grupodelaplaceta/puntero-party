import type { GamePlayer, GameResult, ServerCtx, ServerGame } from '../../shared/types.ts';
import { clamp, round2 } from '../../shared/util.ts';
import { BR, flyAt, GOAL, HD, HW, landT, NET, REACH, right, shoot, side, spot, type Fly, type Snap } from './court.ts';

interface Man { p: GamePlayer; x: number; z: number; hx: number; hz: number; swing: number; kind: 'hit' | 'set'; jump: number; here: boolean; pts: number; kills: number; lag: number; fail: boolean }

class Voley implements ServerGame {
  private c!: ServerCtx;
  men: Man[] = []; score: [number, number] = [0, 0];
  st: 0 | 1 | 2 = 0; // saque, jugada, punto
  fly: Fly = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }; age = 0;
  private wait = 0; private serving: 0 | 1 = 0; private turn: [number, number] = [0, 0]; private server!: Man;
  private touches = 0; private tside: 0 | 1 = 0; private last: Man | null = null; private passer: Man | null = null; private lx = 0; private lz = 0;

  init(c: ServerCtx) { this.c = c; }
  prepare() {
    this.men = this.c.players.map((p) => ({ p, x: 0, z: 0, hx: 0, hz: 0, swing: 0, kind: 'hit', jump: 0, here: true, pts: 0, kills: 0, lag: 0, fail: false }));
    for (const t of [0, 1]) {
      const l = this.team(t), spots = [[[0, 4.6]], [[-2, 5], [2, 4]], [[0, 2.4], [-2.2, 5.6], [2.2, 5.6]], [[-2, 2.4], [2, 2.4], [-2.1, 6], [2.1, 6]]][Math.min(l.length, 4) - 1] ?? [];
      l.forEach((m, i) => { const q = spots[i % Math.max(1, spots.length)] ?? [0, 5]; m.hx = m.x = q[0] + (i > 3 ? 1 : 0); m.hz = m.z = side(t) * q[1]; });
    }
    this.serving = Math.random() < 0.5 ? 0 : 1; this.toServe();
  }
  start() { this.c.emit('whistle'); }
  private team(t: number) { return this.men.filter((m) => m.p.team === t); }

  private toServe() {
    const l = this.team(this.serving); this.st = 0; this.wait = 6; this.touches = 0; this.last = null; this.passer = null;
    this.server = l[this.turn[this.serving]++ % l.length];
    for (const m of this.men) { m.swing = m.jump = 0; }
    this.server.x = this.server.hx * 0.4; this.server.z = side(this.serving) * (HD + 0.5); this.server.lag = 1 + Math.random();
  }

  update(dt: number) {
    for (const m of this.men) { m.swing = Math.max(0, m.swing - dt); m.jump = Math.max(0, m.jump - dt); this.move(m, dt); }
    if (this.st === 0) {
      this.fly = { x: this.server.x + 0.3, y: 1.5, z: this.server.z - side(this.serving) * 0.3, vx: 0, vy: 0, vz: 0 }; this.age = 0;
      this.wait -= dt;
      const auto = this.server.p.bot ? (this.server.lag -= dt) < 0 : this.wait < 0 || !this.server.here;
      if (this.server.swing > 0 || auto) this.serve();
      return;
    }
    if (this.st === 2) { this.age += dt; if ((this.wait -= dt) < 0) this.toServe(); return; }
    const [, , z0] = flyAt(this.fly, this.age); this.age += dt;
    const [x, y, z] = flyAt(this.fly, this.age);
    if (z0 * z < 0) {
      this.touches = 0; this.tside = z > 0 ? 1 : 0;
      // Bloqueo: saltar pegado a la red, en el sitio y a tiempo.
      const b = this.men.find((m) => m.p.team === this.tside && m.jump > 0 && Math.abs(m.z) < 1.8 && Math.abs(m.x - x) < 1.05);
      if (b && y < NET + 1.2 && Math.abs(this.fly.vz) > 6) {
        this.tside = b.p.team ? 0 : 1; this.last = b; this.passer = null; b.pts += 1;
        this.launch(x, y, side(this.tside) * 0.15, clamp(x + (Math.random() - 0.5) * 3, -HW, HW), side(this.tside) * (2 + Math.random() * 3), 0.75);
        this.c.emit('block', { id: b.p.id, x, z: 0 }); return;
      }
    }
    for (const m of this.men) {
      if (m.p.bot) this.botSwing(m, x, y, z);
      if (m.swing <= 0 || !this.may(m) || Math.hypot(m.x - x, m.z - z) > REACH || y > 3.3) continue;
      this.touch(m, x, y, z); return;
    }
    if (y <= BR) this.ground(x, z);
  }

  private may(m: Man) { return m.p.team === this.tside && this.touches < 3 && (m !== this.last || this.touches === 0 || this.team(m.p.team).length === 1); }

  private launch(x: number, y: number, z: number, tx: number, tz: number, T: number) {
    this.fly = shoot(x, y, z, tx, tz, T); this.age = 0; const t = landT(this.fly); [this.lx, , this.lz] = flyAt(this.fly, t);
    const fast = T < 0.95;
    for (const m of this.men) { m.lag = [0.5, 0.34, 0.2][this.c.difficulty - 1] * (0.7 + Math.random() * 0.6); m.fail = Math.random() < (fast ? [0.5, 0.36, 0.2] : [0.1, 0.05, 0.02])[this.c.difficulty - 1]; }
  }

  private serve() {
    const m = this.server, t = m.p.team, a = this.aim(m); this.st = 1; this.tside = t ? 0 : 1; this.touches = 0; this.last = m; m.swing = 0;
    this.launch(this.fly.x, 2.3, this.fly.z, a * 3.5, -side(t) * (4 + Math.random() * 3), 1.45);
    this.c.emit('hit', { id: m.p.id, k: 'serve', x: this.fly.x, z: this.fly.z });
  }
  /** Lado al que va el remate, en x del mundo (−1..1). */
  private aim(m: Man) { return m.p.bot ? Math.random() * 2 - 1 : right(m.p.team) * clamp(m.p.input.roll / 0.45, -1, 1); }

  private touch(m: Man, x: number, y: number, z: number) {
    const t = m.p.team, s = side(t), d = Math.hypot(m.x - x, m.z - z), err = (d / REACH) ** 2;
    const receiving = this.touches === 0 && Math.hypot(this.fly.vx, this.fly.vz) > 7;
    this.touches++; m.swing = 0; let kind = m.kind as string;
    if (receiving) m.pts += 1;
    if (this.touches === 3 && kind === 'set') kind = 'drop';
    if (kind === 'set') {
      // Colocar: bola alta cerca de la red, hacia quien mejor pueda rematar.
      const mates = this.team(t).filter((o) => o !== m), to = mates.sort((a, b) => Math.abs(a.z) - Math.abs(b.z))[0] ?? m, e = (receiving ? 1.3 : 0.5) * err + 0.15;
      this.launch(x, Math.max(y, 0.9), z, clamp(to.x * 0.8 + (Math.random() - 0.5) * 2 * e, -HW + 0.4, HW - 0.4), s * clamp(1.7 + Math.random() * 1.2 + e * 0.6, 0.9, 5), 1.55);
      this.passer = m;
    } else {
      const spike = kind !== 'drop' && y > 1.95 && Math.abs(z) < 4.4, a = this.aim(m), off = err * (spike ? 1.5 : 0.9);
      const tx = kind === 'drop' ? x * 0.5 + a * 2.4 : a * 3.5 + (Math.random() - 0.5) * 2 * off, tz = -s * (kind === 'drop' ? 1.7 : spike ? 3.6 + Math.random() * 3.6 : 4.6 + Math.random() * 2.6) + (Math.random() - 0.5) * 2 * off;
      if (spike) { m.jump = Math.max(m.jump, 0.45); kind = 'spike'; }
      this.launch(x, spike ? Math.max(y, 2.75) : Math.max(y, 0.9), z, tx, tz, spike ? 0.72 : kind === 'drop' ? 1.05 : 1.45);
      if (kind === 'hit') kind = 'bump';
    }
    this.last = m; this.c.emit('hit', { id: m.p.id, k: kind, x: round2(x), z: round2(z) });
  }

  private ground(x: number, z: number) {
    const inside = Math.abs(x) <= HW + BR && Math.abs(z) <= HD + BR, t = z > 0 ? 1 : 0;
    const win = (inside ? 1 - t : this.last ? 1 - this.last.p.team : 1 - t) as 0 | 1;
    this.score[win]++; this.st = 2; this.wait = 2.3;
    const k = this.last && this.last.p.team === win ? this.last : null;
    if (k && inside) { k.pts += 3; k.kills++; if (this.passer && this.passer !== k && this.passer.p.team === win) this.passer.pts += 2; }
    this.serving = win; this.fly = { x, y: BR, z, vx: 0, vy: 0, vz: 0 }; this.age = 0;
    this.c.emit('point', { w: win, in: inside, id: k && inside ? k.p.id : '', x: round2(x), z: round2(z), s: this.score });
  }

  /** Quién debería ir a por ella en cada equipo. */
  private owner(t: number): Man | null {
    if (this.st !== 1 || (this.lz > 0 ? 1 : 0) !== t) return null;
    return this.team(t).filter((m) => (m.here || m.p.bot) && !(m === this.last && this.team(t).length > 1)).sort((a, b) => Math.hypot(a.x - this.lx, a.z - this.lz) - Math.hypot(b.x - this.lx, b.z - this.lz))[0] ?? null;
  }

  private move(m: Man, dt: number) {
    const t = m.p.team, s = side(t); let tx = m.hx, tz = m.hz;
    if (this.st === 0 && m === this.server) return;
    if (!m.p.bot && m.here) {
      [tx, tz] = spot(t, m.p.input.x, m.p.input.y);
      // Ayuda: si apuntas cerca de donde va a caer y te toca, los pies afinan el último paso.
      if (this.st === 1 && this.owner(t) === m) { const d = Math.hypot(tx - this.lx, tz - this.lz); if (d < 2.4) { const k = 0.75 * (1 - d / 2.4) + 0.2; tx += (this.lx - tx) * k; tz += (this.lz - tz) * k; } }
    } else if (this.st === 1) {
      const human = this.owner(t) && !this.owner(t)!.p.bot, mine = this.owner(t) === m || (human && Math.hypot(m.x - this.lx, m.z - this.lz) < 1.2);
      if ((m.lag -= dt) > 0) return;
      if (mine) { tx = this.lx; tz = this.lz + s * 0.25; }
      else if (this.tside !== t && this.touches === 2 && Math.abs(m.hz) < 3) { tx = this.lx * 0.9; tz = s * 0.9; }
    }
    const dx = tx - m.x, dz = clamp(tz, s > 0 ? 0.5 : -HD - 1, s > 0 ? HD + 1 : -0.5) - m.z, d = Math.hypot(dx, dz), v = (m.p.bot ? 5.2 : 7.2) * dt;
    if (d <= v) { m.x += dx; m.z += dz; } else { m.x += (dx / d) * v; m.z += (dz / d) * v; }
  }

  private botSwing(m: Man, x: number, y: number, z: number) {
    if (!this.may(m) || m.fail || this.owner(m.p.team) !== m || Math.hypot(m.x - x, m.z - z) > REACH * 0.85) {
      if (this.tside !== m.p.team && Math.abs(this.fly.vz) > 6 && Math.abs(m.z) < 1.8 && Math.abs(z) < 1 && Math.random() < 0.06) m.jump = 0.45;
      return;
    }
    const falling = this.fly.vy - 11 * this.age < 0, near = Math.abs(z) < 4, solo = this.team(m.p.team).length === 1;
    const over = this.touches === 2 || (this.touches === 1 && near && Math.random() < 0.5);
    if (over && near && falling ? y < 2.9 : y < 1.6) { m.kind = over || (solo && this.touches === 1) ? 'hit' : 'set'; m.swing = 0.1; }
  }

  action(id: string, type: string) {
    const m = this.men.find((o) => o.p.id === id); if (!m) return;
    if (type === 'hit' || type === 'set') { m.kind = type; m.swing = 0.3; }
    if (type === 'jump' && m.jump <= 0) m.jump = 0.5;
  }
  presence(id: string, here: boolean) { const m = this.men.find((o) => o.p.id === id); if (m) m.here = here; }
  snapshot(): Snap {
    const f = this.fly, id = (t: number) => this.owner(t)?.p.id ?? '';
    return { p: this.men.map((m) => [m.p.id, round2(m.x), round2(m.z), m.jump > 0 ? 2 : m.swing > 0 ? 1 : 0]), s: this.score, st: this.st, sv: this.server.p.id, r: [id(0), id(1)], t: this.touches, tm: this.tside, b: [f.x, f.y, f.z, f.vx, f.vy, f.vz, this.age].map((v) => Math.round(v * 1000) / 1000) as Snap['b'] };
  }
  isOver() { return Math.max(...this.score) >= GOAL; }
  finish(): GameResult {
    const [a, b] = this.score;
    return {
      headline: a === b ? 'Empate en la Placeta' : `Gana ${a > b ? 'Coral' : 'Turquesa'} en la Placeta`, teamScores: this.score,
      ranking: this.men.map((m) => ({ id: m.p.id, score: m.pts, place: this.score[m.p.team] >= this.score[1 - m.p.team] ? 1 : 2, detail: `${m.kills} ${m.kills === 1 ? 'punto directo' : 'puntos directos'}` })).sort((x, y) => x.place - y.place || y.score - x.score),
    };
  }
  dispose() { this.men = []; }
}
export default () => new Voley();
