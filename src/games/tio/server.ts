import type { GamePlayer } from '../../shared/types.ts';
import { near, Party, type Man } from '../../shared/party.ts';
interface M extends Man { cd: number; stun: number; hits: number; got: number; seen: number }
interface Gift { id: number; x: number; y: number; vx: number; vy: number; k: number }
export const BEAT = 0.56;
const PTS = [5, 10, 30, -12];
class Tio extends Party<M> {
  protected title = { win: 'se lleva el turrón', good: ['Unas neules', 'Buen turrón', '¡Menuda cagada!'], bad: 'El Tió se ha enfadado' };
  private eye = 0; private eyeT = 3; private push = 0; private need = 10; private poop = 0; private left = 0; private gifts: Gift[] = []; private ids = 1; private round = 0; private spotted = false;
  protected extra(_p: GamePlayer, _i: number) { return { cd: 0, stun: 0, hits: 0, got: 0, seen: 0 }; }
  protected setup() { this.hearts = 6; this.stars([300, 560, 850]); this.need = 9 + 6 * this.men.length; }
  protected tick(dt: number) {
    for (const m of this.men) { m.cd -= dt; m.stun -= dt; }
    if (this.poop > 0) {
      this.poop -= dt; if (this.left > 0 && Math.random() < dt * 5 * Math.min(4, this.pace + 0.6)) { this.left--; const r = Math.random(), k = r < 0.07 ? 2 : r < 0.25 ? 3 : r < 0.6 ? 1 : 0, vy = -330 - Math.random() * 130; this.gifts.push({ id: this.ids++, x: 560, y: 285, vx: -430 + Math.random() * 620, vy, k }); this.say('plop', { k }); }
      if (this.poop <= 0 && !this.gifts.length) { this.round++; this.push = 0; this.need = (9 + 6 * this.men.length) * (1 + this.round * 0.14); this.eye = 0; this.eyeT = 2.2; this.say('again'); }
    } else if ((this.eyeT -= dt) < 0) { if (this.eye === 0) { this.eye = 1; this.eyeT = [0.75, 0.6, 0.46][this.diff]; this.say('warn'); } else if (this.eye === 1) { this.eye = 2; this.spotted = false; this.eyeT = 1 + Math.random() * 1.1; this.say('look'); } else { this.eye = 0; this.eyeT = 1.6 + Math.random() * 3.4; } }
    for (const g of this.gifts) { g.vy += 420 * dt; g.x += g.vx * dt; g.y += g.vy * dt; if (g.x < 20 || g.x > 780) g.vx *= -0.8; g.x = Math.min(780, Math.max(20, g.x)); if (g.vy > 0) for (const m of [...this.men].sort((a, b) => near(a.x, a.y, g.x, g.y) - near(b.x, b.y, g.x, g.y))) if (near(m.x, m.y, g.x, g.y) < 42 && (m.here || m.p.bot)) { this.add(m, PTS[g.k]); if (g.k < 3) m.got++; this.say('got', { id: m.p.id, k: g.k, v: PTS[g.k], x: Math.round(g.x), y: Math.round(g.y) }); g.y = 999; break; } }
    this.gifts = this.gifts.filter((g) => g.y < 470);
    if (this.poop === 0 && this.push >= this.need) { this.poop = 5.2; this.left = Math.round(9 + 4.5 * this.men.length + this.round * 2); this.eye = 3; this.say('caga'); }
    if (this.poop < 0) this.poop = this.gifts.length ? 0.05 : 0;
  }
  protected act(m: M, type: string) {
    if (type !== 'hit' || m.cd > 0 || m.stun > 0 || this.poop > 0) return; m.cd = 0.2;
    if (this.eye === 2) { m.stun = 1.3; m.seen++; this.add(m, -6); if (!this.spotted) { this.spotted = true; this.hearts--; } this.say('seen', { id: m.p.id }); return; }
    const b = (this.time % BEAT) / BEAT, on = b < 0.2 || b > 0.8; m.hits++; this.push += on ? 1.6 : 0.8; this.add(m, on ? 3 : 1); this.say('hit', { id: m.p.id, on: on ? 1 : 0 });
  }
  protected think(m: M) {
    if (this.poop > 0) { const g = this.gifts.filter((q) => q.k < 3 && (q.vy > -60)).sort((a, b) => near(a.x, a.y, m.x, m.y) - near(b.x, b.y, m.x, m.y))[m.i % 2]; if (g) { m.gx = g.x + g.vx * 0.12; m.gy = Math.min(400, g.y + 30); } return; }
    m.gx = 300 + ((m.i * 67) % 260); m.gy = 120; if (m.wait < 0 && (this.eye !== 2 || Math.random() < [0.05, 0.02, 0.006][this.diff])) { if (this.eye === 1 && Math.random() < 0.85) return; const b = (this.time % BEAT) / BEAT; if (b < 0.16 || Math.random() < 0.02) { this.act(m, 'hit'); m.wait = 0.3; } }
  }
  protected row(m: M) { return [m.stun > 0 ? 1 : 0]; }
  protected world() { return { e: this.eye, u: Math.min(1, Math.round((this.push / this.need) * 100) / 100), k: this.gifts.map((g) => [g.id, Math.round(g.x), Math.round(g.y), g.k]), c: this.poop > 0 ? 1 : 0 }; }
  protected detail(m: M) { return `${m.hits} palos, ${m.got} regalos`; }
}
export default () => new Tio();
