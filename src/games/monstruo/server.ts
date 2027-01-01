import type { GamePlayer } from '../../shared/types.ts';
import { near, Party, type Man } from '../../shared/party.ts';
interface M extends Man { food: number; cd: number; fed: number; combo: number }
interface Shot { id: number; by: number; k: number; x: number; y: number; x0: number; t: number }
const FOODS = 5;
class Monstruo extends Party<M> {
  protected title = { win: 'es su persona favorita', good: ['Sobrevive', 'Está contento', 'Os adora'], bad: 'Se ha ido a comer a otro sitio' };
  private want = 0; private wantT = 6; private open = 1; private openT = 2; private belly = 0; private shots: Shot[] = []; private ids = 1; private big = 1; private mad = 0; private hunger = 1;
  private get mouth(): [number, number] { return [400 + Math.sin(this.time * (0.8 + this.diff * 0.25)) * 130 * Math.min(1, 0.5 + this.time / 40), 232 + Math.sin(this.time * 1.7) * 14]; }
  protected extra(_p: GamePlayer, i: number) { return { food: i % FOODS, cd: 0, fed: 0, combo: 0 }; }
  protected setup() { this.hearts = 5; this.stars([140, 290, 450]); }
  protected tick(dt: number) {
    for (const m of this.men) m.cd -= dt; this.mad = Math.max(0, this.mad - dt);
    if ((this.wantT -= dt) < 0) { this.want = (this.want + 1 + Math.floor(Math.random() * (FOODS - 1))) % FOODS; this.wantT = 5 + Math.random() * 3; this.say('want', { k: this.want }); }
    if ((this.openT -= dt) < 0) { this.open = this.open ? 0 : 1; this.openT = this.open ? 1.7 + Math.random() * 1.4 : 0.6 + Math.random() * 0.8; }
    if (this.coop && (this.hunger -= dt * 0.045 * (0.6 + 0.2 * this.men.length)) <= 0) { this.hunger = 0.6; this.hearts--; this.say('hungry'); }
    const [mx, my] = this.mouth;
    for (const s of this.shots) if ((s.t += dt / 0.55) >= 1) {
      const m = this.men[s.by], d = near(s.x, s.y, mx, my);
      if (d < 54 * this.big && this.open && !this.mad) {
        const good = s.k === this.want; m.combo = good ? m.combo + 1 : 0; const v = good ? 8 + Math.min(8, m.combo * 2) : 2; this.add(m, v); m.fed++; this.belly += (good ? 9 : 4) / (0.5 + 0.25 * this.men.length); this.hunger = Math.min(1, this.hunger + (good ? 0.2 : 0.07)); this.say('eat', { id: m.p.id, k: s.k, good: good ? 1 : 0, v, c: m.combo });
        if (this.belly >= 100) { this.belly = 0; this.big = Math.min(1.45, this.big + 0.08); this.mad = 1.6; this.add(m, 25); this.say('burp', { id: m.p.id }); }
      } else { m.combo = 0; this.say(d < 120 ? 'bonk' : 'miss', { id: m.p.id, k: s.k, x: Math.round(s.x), y: Math.round(s.y) }); }
    }
    this.shots = this.shots.filter((s) => s.t < 1);
  }
  protected act(m: M, type: string) {
    if (m.cd > 0) return;
    if (type === 'swap') { m.food = (m.food + 1) % FOODS; m.cd = 0.16; this.say('swap', { id: m.p.id }); }
    if (type === 'throw') { m.cd = 0.34; this.shots.push({ id: this.ids++, by: m.i, k: m.food, x: m.x, y: Math.min(400, m.y), x0: this.spot(m), t: 0 }); m.food = Math.floor(Math.random() * FOODS); this.say('throw', { id: m.p.id }); }
  }
  private spot(m: M) { const n = this.men.length; return n === 1 ? 400 : 90 + (m.i / (n - 1)) * 620; }
  protected think(m: M) { const [x, y] = this.mouth, e = [44, 27, 15][this.diff]; if (Math.random() < 0.15) { m.gx = x + (Math.random() - 0.5) * 2 * e; m.gy = y + (Math.random() - 0.5) * 2 * e; } if (m.wait < 0 && !this.mad) { if (m.food !== this.want && Math.random() < 0.9) { this.act(m, 'swap'); m.wait = 0.28; } else if (this.open || Math.random() < 0.1) { this.act(m, 'throw'); m.wait = [1.5, 1.1, 0.8][this.diff] * (0.6 + Math.random() * 0.8); } } }
  protected row(m: M) { return [Math.round(this.spot(m)), m.food]; }
  protected world() { const [x, y] = this.mouth; return { m: [Math.round(x), Math.round(y)], w: this.want, o: this.open && !this.mad ? 1 : 0, b: Math.round(this.belly), z: Math.round(this.big * 100) / 100, d: this.mad > 0 ? 1 : 0, u: Math.round(this.hunger * 100) / 100, s: this.shots.map((s) => [s.id, s.by, s.k, s.x0, Math.round(s.x), Math.round(s.y), Math.round(s.t * 100) / 100]) }; }
  protected detail(m: M) { return `${m.fed} bocados`; }
}
export default () => new Monstruo();
