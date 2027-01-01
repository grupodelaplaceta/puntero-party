import type { GamePlayer } from '../../shared/types.ts';
import { any, Party, type Man } from '../../shared/party.ts';
/** 0 pan de abajo, 1 carne, 2 queso, 3 lechuga, 4 tomate, 5 huevo, 6 pan de arriba */
interface M extends Man { order: number[]; n: number; cd: number; done: number; streak: number; lean: number }
interface Drop { id: number; k: number; x: number; y: number; v: number }
export const FLOOR = 372, TH = 13;
class McDona extends Party<M> {
  protected title = { win: 'es la favorita de la Doña', good: ['Cocina abierta', 'La Doña sonríe', 'Empleados del mes'], bad: 'La Doña cierra' }; protected botSpeed = 330;
  private l: Drop[] = []; private ids = 1; private next = 0.2;
  protected extra(_p: GamePlayer, _i: number) { return { order: this.fresh(0), n: 0, cd: 0, done: 0, streak: 0, lean: 0 }; }
  protected setup() { this.hearts = 10; this.stars([170, 340, 520]); }
  private fresh(done: number) { const o = [0], n = Math.min(7, 2 + Math.floor(done / 2) + Math.floor(Math.random() * 2)); for (let i = 0; i < n; i++) o.push(1 + Math.floor(Math.random() * 5)); o.push(6); return o; }
  protected tick(dt: number) {
    for (const m of this.men) { m.cd -= dt; m.lean *= 1 - 2 * dt; }
    if ((this.next -= dt) < 0) { this.next = 0.52 / (0.55 + 0.28 * this.men.length); const w = any(this.men), k = Math.random() < 0.66 ? w.order[w.n] : Math.floor(Math.random() * 7); this.l.push({ id: this.ids++, k, x: 50 + Math.random() * 700, y: -20, v: [120, 145, 175][this.diff] + Math.random() * 50 + this.time * 0.4 }); }
    for (const d of this.l) {
      d.y += d.v * dt; const hit = this.men.filter((m) => (m.here || m.p.bot) && Math.abs(m.x - d.x) < 40 && d.y >= FLOOR - m.n * TH - 8 && d.y < FLOOR - m.n * TH + 22).sort((a, b) => +(b.order[b.n] === d.k) - +(a.order[a.n] === d.k) || Math.abs(a.x - d.x) - Math.abs(b.x - d.x))[0]; if (!hit) continue;
      const off = (d.x - hit.x) / 40; d.y = 999;
      if (hit.order[hit.n] === d.k) { hit.n++; hit.lean += off * 0.3; this.add(hit, 2); this.say('ok', { id: hit.p.id, k: d.k, n: hit.n }); if (hit.n >= hit.order.length) { hit.streak++; hit.done++; const v = 6 + hit.order.length * 4 + Math.min(10, hit.streak * 2); this.add(hit, v); this.say('serve', { id: hit.p.id, v, n: hit.order.length, x: Math.round(hit.x) }); hit.order = this.fresh(hit.done); hit.n = 0; hit.lean = 0; } }
      else if (hit.n > 0 || d.k !== 0) { hit.streak = 0; hit.lean += off * 0.9; this.add(hit, -2); if (this.coop) this.hearts -= 0.6 / this.men.length; this.say('bad', { id: hit.p.id, k: d.k, x: Math.round(d.x) }); }
    }
    this.l = this.l.filter((d) => d.y < 470);
  }
  protected act(m: M, type: string) {
    if (type !== 'push' || m.cd > 0) return; const o = this.men.filter((q) => q !== m && !this.ally(q, m) && Math.abs(q.x - m.x) < 120).sort((a, b) => Math.abs(a.x - m.x) - Math.abs(b.x - m.x))[0]; m.cd = 4; this.say('push', { id: m.p.id, to: o?.p.id ?? '' }); if (o && o.n > 0) { o.n--; o.lean += o.x > m.x ? 0.8 : -0.8; }
  }
  protected think(m: M) { const w = m.order[m.n], top = FLOOR - m.n * TH, t = this.l.filter((d) => d.k === w && d.y < top - 10).sort((a, b) => (top - a.y) / a.v + Math.abs(a.x - m.x) / 330 - (top - b.y) / b.v - Math.abs(b.x - m.x) / 330)[0], bad = this.l.find((d) => d.k !== w && Math.abs(d.x - m.x) < 46 && top - d.y > 0 && top - d.y < 60); if (bad && Math.random() < [0.5, 0.75, 0.95][this.diff]) m.gx = Math.min(760, Math.max(40, m.x + (bad.x > m.x ? -70 : 70))); else if (t) m.gx = t.x; m.gy = 380; if (!this.coop && m.cd < 0 && Math.random() < 0.004) this.act(m, 'push'); }
  protected row(m: M) { return [m.order.join(''), m.n, Math.round(m.lean * 100) / 100, Math.max(0, Math.round(m.cd * 10) / 10)]; }
  protected world() { return { l: this.l.map((d) => [d.id, d.k, Math.round(d.x), Math.round(d.y)]) }; }
  protected detail(m: M) { return `${m.done} ${m.done === 1 ? 'servida' : 'servidas'}`; }
}
export default () => new McDona();
