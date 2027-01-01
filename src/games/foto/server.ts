import type { GamePlayer } from '../../shared/types.ts';
import { near, Party, type Man } from '../../shared/party.ts';
import { clamp, round2 } from '../../shared/util.ts';
interface M extends Man { hx: number; hy: number; vx: number; vy: number; r: number; cd: number; push: number; shots: number; ok: number; slot: number }
interface Slot { x: number; y: number; r: number; gold: number; who: number }
export const SCENES = 6;
class Foto extends Party<M> {
  protected title = { win: 'sale en todas', good: ['', '', ''], bad: '' }; private slots: Slot[] = []; private t = 0; private T = 1; private show = 0; private scene = -1; private round = 0;
  protected extra(_p: GamePlayer, i: number) { const n = this.c.players.length; return { hx: 100 + (i / Math.max(1, n - 1)) * 600, hy: 380, vx: 0, vy: 0, r: 0, cd: 0, push: 0, shots: 0, ok: 0, slot: -1 }; }
  protected setup() { this.pose(); }
  private pose() {
    const n = Math.max(1, this.men.length - 1 - (this.men.length > 5 && this.round % 3 === 2 ? 1 : 0)), g: Slot[] = []; this.scene = (this.scene + 1 + Math.floor(Math.random() * (SCENES - 1))) % SCENES; this.round++;
    for (let k = 0, tries = 0; k < n && tries < 900; tries++) { const x = 150 + Math.random() * 500, y = 120 + Math.random() * 190; if (g.every((s) => near(s.x, s.y, x, y) > (tries > 500 ? 74 : 92))) { g.push({ x, y, r: (Math.random() - 0.5) * (this.round < 2 ? 0.5 : 1.5), gold: 0, who: -1 }); k++; } }
    if (this.round > 1) g[0].gold = 1; this.slots = g; this.T = this.t = Math.max([3.6, 2.9, 2.3][this.diff], 5.4 - this.round * 0.25); this.show = 0; for (const m of this.men) m.slot = -1; this.say('pose', { s: this.scene });
  }
  private fit(m: M, s: Slot) { return near(m.hx, m.hy, s.x, s.y) < 40 && Math.abs(m.r - s.r) < 0.42; }
  protected tick(dt: number) {
    if (this.show > 0) { if ((this.show -= dt) <= 0) this.pose(); return; }
    for (const m of this.men) { m.cd -= dt; m.push = Math.max(0, m.push - dt); const k = m.push > 0 ? 2 : 11; if (!m.p.bot) m.r = m.here ? clamp(m.p.input.roll, -1.2, 1.2) : 0; m.vx += ((m.x - m.hx) * k - m.vx) * Math.min(1, 14 * dt); m.vy += ((m.y - m.hy) * k - m.vy) * Math.min(1, 14 * dt); const v = Math.hypot(m.vx, m.vy), q = v > 760 ? 760 / v : 1; m.hx = clamp(m.hx + m.vx * q * dt, 36, 764); m.hy = clamp(m.hy + m.vy * q * dt, 50, 405); }
    for (const a of this.men) for (const b of this.men) if (b.i > a.i) { const d = near(a.hx, a.hy, b.hx, b.hy) || 1; if (d < 54) { const k = (54 - d) / 2 / d; const ux = (a.hx - b.hx) * k, uy = (a.hy - b.hy) * k; a.hx += ux; a.hy += uy; b.hx -= ux; b.hy -= uy; } }
    const was = Math.ceil(this.t); this.t -= dt; if (this.t > 0 && this.t < 3 && Math.ceil(this.t) !== was) this.say('tick', { n: Math.ceil(this.t) });
    if (this.t <= 0) { const won: string[] = []; for (const s of this.slots) { const m = this.men.filter((o) => this.fit(o, s) && o.slot < 0 && (o.here || o.p.bot)).sort((a, b) => near(a.hx, a.hy, s.x, s.y) - near(b.hx, b.hy, s.x, s.y))[0]; if (!m) continue; s.who = m.i; m.slot = 1; m.ok++; const v = (10 + Math.round(5 * (1 - near(m.hx, m.hy, s.x, s.y) / 40)) + Math.round(5 * (1 - Math.abs(m.r - s.r) / 0.42))) * (s.gold ? 2 : 1); this.add(m, v); won.push(m.p.id); this.say('in', { id: m.p.id, v, x: Math.round(s.x), y: Math.round(s.y), g: s.gold }); } for (const m of this.men) m.shots++; this.show = 2.5; this.say('flash', { s: this.scene, ok: won }); }
  }
  protected act(m: M, type: string) { if (type !== 'push' || m.cd > 0 || this.show > 0) return; m.cd = 2.2; const l = this.men.filter((o) => o !== m && !this.ally(o, m) && near(o.hx, o.hy, m.hx, m.hy) < 105); this.say('push', { id: m.p.id, n: l.length }); for (const o of l) { const d = near(o.hx, o.hy, m.hx, m.hy) || 1; o.vx = ((o.hx - m.hx) / d) * 760; o.vy = ((o.hy - m.hy) / d) * 760; o.push = 0.55; } }
  protected think(m: M) { if (this.show > 0) return; if (m.wait < 0) { m.wait = [0.7, 0.45, 0.28][this.diff]; const s = [...this.slots].sort((a, b) => { const k = (q: Slot) => near(q.x, q.y, m.hx, m.hy) - q.gold * 90 + (this.men.some((o) => o !== m && near(o.hx, o.hy, q.x, q.y) < 34) ? 260 : 0) + ((m.i * 53 + this.round * 31 + Math.round(q.x)) % 80); return k(a) - k(b); })[0], e = [19, 11, 6][this.diff]; m.gx = s.x + (Math.random() - 0.5) * 2 * e; m.gy = s.y + (Math.random() - 0.5) * 2 * e; m.r += clamp(s.r + (Math.random() - 0.5) * [0.6, 0.35, 0.2][this.diff] - m.r, -0.5, 0.5); if (this.t < 1.6 && this.men.some((o) => o !== m && near(o.hx, o.hy, m.hx, m.hy) < 85) && Math.random() < 0.4) this.act(m, 'push'); } }
  protected row(m: M) { return [Math.round(m.hx), Math.round(m.hy), round2(m.r), Math.max(0, round2(m.cd)), m.slot > 0 ? 1 : 0]; }
  protected world() { return { s: this.slots.map((s) => [Math.round(s.x), Math.round(s.y), round2(s.r), s.gold, s.who]), k: this.scene, f: this.show > 0 ? 1 : 0, u: round2(Math.max(0, this.t / this.T)) }; }
  protected detail(m: M) { return `Sale en ${m.ok} de ${m.shots} fotos`; }
}
export default () => new Foto();
