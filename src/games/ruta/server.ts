import type { GamePlayer } from '../../shared/types.ts';
import { any, Party, type Man } from '../../shared/party.ts';
import { clamp, round2 } from '../../shared/util.ts';
import { aimAt, bend, camOf, HALF } from './road.ts';
interface M extends Man { d: number; rx: number; v: number; crash: number; safe: number; cans: number; turbo: number; cd: number; blind: number; bonks: number; km: number; item: number; steer: number }
/** k: 0 turismo, 1 furgoneta, 2 camión, 3 moto */
interface Car { id: number; d: number; x: number; v: number; k: number; look: number; lane: number; cut: number; off: number; side: number }
interface Shot { id: number; by: number; car: number; man: number; d: number; x: number; t: number; T: number; k: number }
const W2 = [1, 1.15, 1.35, 0.5], L2 = [2.1, 2.5, 4.2, 1.2], LANES = [-3.4, 0, 3.4];
class Ruta extends Party<M> {
  protected title = { win: 'es quien manda en la ruta', good: ['Habéis llegado', 'Buen convoy', 'Carretera limpia'], bad: 'Siniestro total' };
  private cars: Car[] = []; private cans: { id: number; d: number; x: number }[] = []; private shots: Shot[] = []; private ids = 1; private far = 40;
  protected extra(_p: GamePlayer, i: number) { return { d: 6 - Math.floor(i / 3) * 6, rx: LANES[i % 3], v: 0, crash: 0, safe: 2, cans: 0, turbo: 0, cd: 0, blind: 0, bonks: 0, km: 0, item: i % 4, steer: 0 }; }
  protected setup() { this.hearts = 10; this.stars([190, 380, 560]); }
  protected tick(dt: number) {
    const lead = Math.max(...this.men.map((m) => m.d)), last = Math.min(...this.men.map((m) => m.d));
    while (this.far < lead + 170) { this.far += ([22, 17, 13][this.diff] - Math.min(4, this.time / 30)) * (0.7 + Math.random() * 0.8) / (0.9 + 0.06 * this.men.length); if (Math.random() < 0.17) this.cans.push({ id: this.ids++, d: this.far, x: any(LANES) }); else { const r = Math.random(), k = r < 0.12 ? 2 : r < 0.3 ? 1 : r < 0.45 ? 3 : 0, x = any(LANES); this.cars.push({ id: this.ids++, d: this.far, x, v: k === 2 ? 13 : 15 + Math.random() * 6, k, look: Math.floor(Math.random() * 6), lane: x, cut: Math.random() < [0.45, 0.6, 0.75][this.diff] ? -1 : -2, off: 0, side: 0 }); } }
    for (const m of this.men) {
      m.cd -= dt; m.safe -= dt; m.blind = Math.max(0, m.blind - dt); m.crash = Math.max(0, m.crash - dt); m.turbo = Math.max(0, m.turbo - dt); if (!m.p.bot) m.steer = m.here ? clamp(m.p.input.roll * 2.1, -1, 1) : 0;
      const top = m.crash > 0 ? 4 : (m.turbo > 0 ? 46 : 30 + Math.min(9, (lead - m.d) * 0.16)) * (Math.abs(m.rx) > HALF - 0.9 ? 0.72 : 1); m.v += clamp(top - m.v, -46 * dt, 17 * dt); m.d += m.v * dt; m.rx = clamp(m.rx + (m.steer * 7.6 * Math.min(1, m.v / 18) - bend(m.d) * m.v * m.v * 0.55) * dt, -HALF - 0.6, HALF + 0.6);
      const km = Math.floor(m.d / 60); if (km > m.km) { this.add(m, km - m.km); m.km = km; }
      for (const c of this.cans) if (Math.abs(c.d - m.d) < 2.4 && Math.abs(c.x - m.rx) < 1.7) { c.d = -999; m.cans = Math.min(3, m.cans + 1); this.add(m, 2); this.say('can', { id: m.p.id, n: m.cans }); }
      for (const c of this.cars) if (!c.off && Math.abs(c.d - m.d) < L2[c.k] + 1.8 && Math.abs(c.x - m.rx) < W2[c.k] + 0.85) { if (m.turbo > 0) { this.fling(c, m, 6, 'ram'); } else if (m.safe <= 0) { m.crash = 0.9; m.safe = 2.4; m.v = 4; this.add(m, -4); this.hearts -= 0.6 / Math.sqrt(this.men.length); c.off = 0.01; c.side = c.x > m.rx ? 1 : -1; this.say('crash', { id: m.p.id }); } }
    }
    for (const a of this.men) for (const b of this.men) if (b.i > a.i && Math.abs(a.d - b.d) < 4 && Math.abs(a.rx - b.rx) < 2.1) { const k = ((2.1 - Math.abs(a.rx - b.rx)) / 2) * Math.min(1, 9 * dt) * (a.rx > b.rx || (a.rx === b.rx && a.i % 2) ? 1 : -1); a.rx = clamp(a.rx + k, -HALF, HALF); b.rx = clamp(b.rx - k, -HALF, HALF); }
    for (const c of this.cars) {
      c.d += c.v * dt; if (c.off) { c.off += dt; c.v = Math.max(0, c.v - 8 * dt); c.x += c.side * 13 * dt; continue; }
      if (c.cut === -1) { const t = this.men.filter((m) => c.d - m.d > 9 && c.d - m.d < 34)[0]; if (t && Math.abs(t.rx - c.x) > 1.4) { c.cut = t.i; this.say('cut', { id: t.p.id, c: c.id }); } } if (c.cut >= 0) { const t = this.men[c.cut]; if (c.d > t.d + 3) c.lane = t.rx; } const g = clamp(c.lane, -3.9, 3.9) - c.x; c.x += clamp(g, -3.3 * dt, 3.3 * dt);
      for (const o of this.cars) if (o !== c && !o.off && o.d > c.d && o.d - c.d < L2[o.k] + L2[c.k] + 1.5 && Math.abs(o.x - c.x) < 2) c.v = Math.min(c.v, o.v);
    }
    for (const s of this.shots) { const c = s.car ? this.cars.find((q) => q.id === s.car) : null, o = s.man >= 0 ? this.men[s.man] : null, m = this.men[s.by]; if (c) { s.d = c.d; s.x = c.x; } else if (o) { s.d = o.d; s.x = o.rx; } if ((s.t += dt) >= s.T) { if (c && !c.off) { const near = c.d - m.d; this.fling(c, m, 4 + (c.cut === m.i ? 4 : 0) + (near < 13 ? 4 : 0), near < 13 ? 'close' : 'hit'); } else if (o && o.safe <= 0 && o.turbo <= 0) { o.blind = 1.6; o.v *= 0.6; o.safe = 1.2; this.add(m, 4); this.say('splat', { id: o.p.id, by: m.p.id, k: s.k }); } else this.say('plof', { k: s.k, d: round2(s.d), x: round2(s.x), by: m.p.id }); } }
    this.shots = this.shots.filter((s) => s.t < s.T); this.cars = this.cars.filter((c) => c.d > last - 16 && c.off < 1.6); this.cans = this.cans.filter((c) => c.d > last - 16);
  }
  private fling(c: Car, m: M, v: number, why: string) { c.off = 0.01; c.side = c.x > m.rx ? 1 : -1; m.bonks++; this.add(m, v); this.say('bonk', { id: m.p.id, v, why, c: c.id }); }
  protected act(m: M, type: string) {
    if (type === 'turbo' && m.cans >= 3) { m.cans = 0; m.turbo = 3; this.say('turbo', { id: m.p.id }); }
    if (type !== 'throw' || m.cd > 0 || m.crash > 0) return; m.cd = 0.42; const cam = camOf(m.rx); let best = 74, car = 0, man = -1, D = 45, X = m.rx;
    const look = (d: number, x: number, f: () => void) => { const dz = d - m.d; if (dz < 2 || dz > 110) return; const [a, b, s] = aimAt(dz, x, cam, m.d), q = Math.hypot(a - m.x, b - m.y) - s * 1.1; if (q < best && q < 46) { best = q; D = dz; X = x; f(); } };
    for (const c of this.cars) if (!c.off) look(c.d, c.x, () => { car = c.id; man = -1; }); for (const o of this.men) if (o !== m && !this.ally(o, m)) look(o.d, o.rx, () => { man = o.i; car = 0; });
    if (!car && man < 0) X = clamp(((m.x - 400) / 430) * 51 + cam - bend(m.d) * 2025, -12, 12); this.shots.push({ id: this.ids++, by: m.i, car, man, d: m.d + D, x: X, t: 0, T: 0.18 + D / 110, k: m.item }); this.say('throw', { id: m.p.id, k: m.item }); m.item = Math.floor(Math.random() * 4);
  }
  protected think(m: M) {
    const front = this.cars.filter((c) => !c.off && c.d - m.d > -2 && c.d - m.d < 42).sort((a, b) => a.d - b.d), hit = front.find((c) => Math.abs(c.x - m.rx) < 2.5), t = hit ?? front.find((c) => c.cut === m.i) ?? front[m.i % 2], can = this.cans.find((c) => c.d - m.d > 2 && c.d - m.d < 38);
    let want = can ? can.x : LANES[(m.i + Math.floor(this.time / 7)) % 3]; if (hit && hit.d - m.d < 24) { const o = LANES.filter((l) => !front.some((c) => c.d - m.d < 26 && Math.abs(c.x - l) < 2.2)); want = o.length ? o.sort((a, b) => Math.abs(a - m.rx) - Math.abs(b - m.rx))[0] : m.rx; } m.steer = clamp((want - m.rx) * 0.9 + (bend(m.d) * m.v * m.v * 0.55) / 7.6, -1, 1);
    if (t) { const [x, y] = aimAt(t.d - m.d, t.x, camOf(m.rx), m.d), e = [42, 24, 10][this.diff]; m.gx = x + Math.sin(this.time * 3 + m.i) * e; m.gy = y + Math.cos(this.time * 2.6) * e; if (m.wait < 0) { this.act(m, 'throw'); m.wait = [1.3, 0.9, 0.6][this.diff] * (0.6 + Math.random() * 0.8); } } if (m.cans >= 3 && Math.random() < 0.02) this.act(m, 'turbo');
  }
  protected row(m: M) { return [round2(m.d), round2(m.rx), round2(m.v), m.crash > 0 ? 1 : 0, m.turbo > 0 ? 1 : 0, m.blind > 0 ? 1 : 0, m.cans, m.item, round2(m.steer), m.safe > 0 && m.turbo <= 0 ? 1 : 0]; }
  protected world() { return { c: this.cars.map((c) => [c.id, round2(c.d), round2(c.x), c.k, c.look, c.off ? round2(c.off) : 0, c.side, c.cut]), b: this.cans.map((c) => [c.id, round2(c.d), c.x]), s: this.shots.map((s) => [s.id, s.by, round2(s.d), round2(s.x), round2(s.t / s.T), s.k]) }; }
  protected detail(m: M) { return `${(m.d / 1000).toFixed(1).replace('.', ',')} km, ${m.bonks} fuera`; }
}
export default () => new Ruta();
