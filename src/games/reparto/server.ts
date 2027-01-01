import type { GamePlayer } from '../../shared/types.ts';
import { any, near, Party, type Man } from '../../shared/party.ts';
import { wrapAngle } from '../../shared/util.ts';
interface M extends Man { px: number; py: number; a: number; v: number; load: number; fill: number; cd: number; horn: number; done: number; streak: number; spin: number }
interface Box { id: number; by: number; x: number; y: number; x0: number; y0: number; t: number; T: number }
interface Dog { x: number; y: number; to: number; run: number; box: number; hx: number; hy: number }
/** Felpudos: arriba, abajo y lados. */
export const MATS: [number, number][] = [[95, 92], [235, 92], [400, 92], [565, 92], [705, 92], [95, 362], [235, 362], [400, 362], [565, 362], [705, 362]];
export const DEPOT: [number, number] = [400, 227];
class Reparto extends Party<M> {
  protected title = { win: 'es la persona del mes', good: ['Casi a tiempo', 'Buen servicio', 'Cinco estrellas'], bad: 'Despedidos' };
  private want: { at: number; t: number; T: number }[] = []; private next = 0; private boxes: Box[] = []; private dogs: Dog[] = []; private ids = 1; private pum = -9;
  protected extra(_p: GamePlayer, i: number) { const n = this.c.players.length, a = (i / n) * 6.283; return { px: 400 + Math.cos(a) * 130, py: 227 + Math.sin(a) * 78, a, v: 0, load: 3, fill: 0, cd: 0, horn: 0, done: 0, streak: 0, spin: 0 }; }
  protected setup() { this.hearts = 6; this.stars([250, 480, 720]); this.dogs = Array.from({ length: Math.min(3, 1 + Math.floor(this.men.length / 3) + (this.diff > 1 ? 1 : 0)) }, (_, i) => ({ x: [60, 740, 400][i], y: [227, 227, 300][i], hx: [60, 740, 400][i], hy: [227, 227, 300][i], to: -1, run: 4 + i * 2, box: 0 })); }
  protected tick(dt: number) {
    const cap = Math.min(7, 2 + Math.ceil(this.men.length * 0.8)); if ((this.next -= dt) < 0 && this.want.length < cap) { const f = MATS.map((_, i) => i).filter((i) => !this.want.some((w) => w.at === i)); const T = [26, 20, 15][this.diff]; this.want.push({ at: any(f), t: T, T }); this.next = 2.6 / this.pace; this.say('order'); }
    for (const w of this.want) if ((w.t -= dt) < 0) { this.say('late', { at: w.at }); if (this.coop) this.hearts--; } this.want = this.want.filter((w) => w.t >= 0);
    for (const m of this.men) {
      m.cd -= dt; m.horn -= dt; m.spin = Math.max(0, m.spin - dt); const d = near(m.x, m.y, m.px, m.py), goal = m.spin > 0 ? 0 : d < 22 ? 0 : Math.min(215, 60 + d * 1.5); m.v += Math.max(-520 * dt, Math.min(330 * dt, goal - m.v)); if (m.spin > 0) m.a += 11 * dt; else if (d > 14) m.a = wrapAngle(m.a + Math.max(-6 * dt, Math.min(6 * dt, wrapAngle(Math.atan2(m.y - m.py, m.x - m.px) - m.a)))); m.px = Math.min(775, Math.max(25, m.px + Math.cos(m.a) * m.v * dt)); m.py = Math.min(330, Math.max(125, m.py + Math.sin(m.a) * m.v * dt));
      if (near(m.px, m.py, ...DEPOT) < 84 && m.load < 3) { if ((m.fill += dt) > 0.32) { m.fill = 0; m.load++; this.say('load', { id: m.p.id, n: m.load }); } } else m.fill = 0;
      for (const o of this.men) if (o.i > m.i) { const q = near(m.px, m.py, o.px, o.py); if (q < 36 && q > 0) { const ux = (m.px - o.px) / q, uy = (m.py - o.py) / q, k = (36 - q) / 2; m.px += ux * k; m.py += uy * k; o.px -= ux * k; o.py -= uy * k; if (m.v + o.v > 385 && m.spin <= 0 && o.spin <= 0 && this.time - this.pum > 1) { this.pum = this.time; const s = m.v < o.v ? m : o; s.spin = 0.5; this.say('bump', { x: Math.round(m.px), y: Math.round(m.py), id: s.p.id }); } } }
    }
    for (const b of this.boxes) if ((b.t += dt) >= b.T) {
      const m = this.men[b.by], w = this.want.find((q) => near(...MATS[q.at], b.x, b.y) < 46); if (w) { const far = near(b.x0, b.y0, b.x, b.y), v = 8 + Math.round((w.t / w.T) * 5) + (far > 170 ? 6 : far > 110 ? 3 : 0) + Math.min(6, m.streak * 2); m.streak++; m.done++; this.add(m, v); this.want = this.want.filter((q) => q !== w); this.say('deliver', { id: m.p.id, v, at: w.at, far: far > 170 ? 1 : 0 }); } else { m.streak = 0; this.add(m, -2); this.say('broke', { id: m.p.id, x: Math.round(b.x), y: Math.round(b.y) }); }
    } this.boxes = this.boxes.filter((b) => b.t < b.T);
    for (const g of this.dogs) { g.run -= dt; const t = g.to >= 0 ? this.men[g.to] : null; if (g.run < 0) { if (t || g.box) { g.to = -1; g.box = 0; g.run = 4 + Math.random() * 4; } else { const l = this.men.filter((m) => m.load > 0); if (l.length) { g.to = any(l).i; this.say('woof', { id: this.men[g.to].p.id, x: Math.round(g.x) }); } g.run = 7; } } const tx = t ? t.px : g.hx, ty = t ? t.py : g.hy, d = near(tx, ty, g.x, g.y), v = t ? [128, 150, 172][this.diff] : 120; if (d > 4) { g.x += ((tx - g.x) / d) * Math.min(d, v * dt); g.y += ((ty - g.y) / d) * Math.min(d, v * dt); } if (t && d < 27) { if (t.load > 0) { t.load--; g.box = 1; this.say('steal', { id: t.p.id }); } g.to = -1; g.run = 5; } }
  }
  protected act(m: M, type: string) {
    if (type === 'throw' && m.cd <= 0 && m.load > 0 && m.spin <= 0) { m.load--; m.cd = 0.3; let dx = m.x - m.px, dy = m.y - m.py; const d = Math.hypot(dx, dy), k = Math.min(1, 260 / (d || 1)); dx *= k; dy *= k; this.boxes.push({ id: this.ids++, by: m.i, x0: m.px, y0: m.py, x: m.px + dx, y: m.py + dy, t: 0, T: 0.3 + Math.hypot(dx, dy) / 620 }); this.say('throw', { id: m.p.id }); } else if (type === 'throw' && m.load <= 0) this.say('none', { id: m.p.id });
    if (type === 'horn' && m.horn <= 0) { m.horn = 2; this.say('horn', { id: m.p.id }); for (const g of this.dogs) if (near(g.x, g.y, m.px, m.py) < 130) { g.to = -1; g.run = 5; } }
  }
  protected think(m: M) {
    if (m.load === 0 || (m.load < 3 && near(m.px, m.py, ...DEPOT) < 84)) { m.gx = DEPOT[0] + Math.cos(m.i * 0.8) * 62; m.gy = DEPOT[1] + Math.sin(m.i * 0.8) * 50; } else { const l = [...this.want].filter((w) => !this.boxes.some((b) => near(...MATS[w.at], b.x, b.y) < 46)).sort((a, b) => near(...MATS[a.at], m.px, m.py) - near(...MATS[b.at], m.px, m.py)), w = l[Math.min(l.length - 1, m.i % 2)] ?? null; if (w) { const e = [26, 15, 7][this.diff], [x, y] = MATS[w.at]; m.gx = x + Math.sin(this.time * 2 + m.i) * e; m.gy = y + Math.cos(this.time * 2.3 + m.i) * e; if (near(m.px, m.py, x, y) < [95, 140, 190][this.diff] && near(m.x, m.y, x, y) < 40 && m.wait < 0) { this.act(m, 'throw'); m.wait = [0.8, 0.5, 0.35][this.diff] + Math.random() * 0.4; } } }
    if (this.dogs.some((g) => g.to === m.i && near(g.x, g.y, m.px, m.py) < 70) && Math.random() < [0.02, 0.05, 0.12][this.diff]) this.act(m, 'horn');
  }
  protected row(m: M) { return [Math.round(m.px), Math.round(m.py), Math.round(m.a * 100) / 100, m.load, Math.max(0, Math.round(m.horn * 10) / 10)]; }
  protected world() { return { w: this.want.map((w) => [w.at, Math.round((w.t / w.T) * 100) / 100]), b: this.boxes.map((b) => [b.id, Math.round(b.x0), Math.round(b.y0), Math.round(b.x), Math.round(b.y), Math.round((b.t / b.T) * 100) / 100]), d: this.dogs.map((g) => [Math.round(g.x), Math.round(g.y), g.to >= 0 ? 1 : 0, g.box]) }; }
  protected detail(m: M) { return `${m.done} ${m.done === 1 ? 'entrega' : 'entregas'}`; }
}
export default () => new Reparto();
