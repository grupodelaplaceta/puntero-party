import type { GamePlayer } from '../../shared/types.ts';
import { any, near, Party, type Man } from '../../shared/party.ts';
interface M extends Man { cd: number; halt: number; passed: number; saves: number; eye: number }
/** Un coche va recto por su calle. road 0-1 horizontales (y), 2-3 verticales (x). s avanza de 0 al final. */
interface Car { id: number; road: number; dir: 1 | -1; s: number; v: number; k: number; halt: number; waited: number; look: number; cross: number }
export const YS = [150, 320], XS = [250, 550], LANE = 17, HALF = 40;
const LEN = [800, 800, 450, 450], SPD = [92, 92, 78, 150], BODY = [21, 24, 34, 24];
const place = (c: Car): [number, number] => { const p = c.dir > 0 ? c.s : LEN[c.road] - c.s; return c.road < 2 ? [p, YS[c.road] + LANE * c.dir] : [XS[c.road - 2] - LANE * c.dir, p]; };
class Trafico extends Party<M> {
  protected title = { win: '', good: ['Se circula', 'Hora punta superada', 'Ciudad modelo'], bad: 'Colapso total' };
  private cars: Car[] = []; private lights = [0, 1, 1, 0].map((g) => ({ g, t: 0, by: 0 })); private ids = 1; private next = 0.3; private jam = [0, 0, 0, 0, 0, 0, 0, 0];
  protected extra(_p: GamePlayer, _i: number) { return { cd: 0, halt: 0, passed: 0, saves: 0, eye: 0 }; }
  protected setup() { this.hearts = 8; this.goals = [300, 500, 700].map((v) => Math.round((v * (0.75 + 0.08 * this.men.length) * this.c.duration) / 1200) * 10) as [number, number, number]; }
  /** Cruce número i*2+j: fila i, columna j. */
  private crossings(c: Car): [number, number][] { const l: [number, number][] = c.road < 2 ? XS.map((x, j) => [c.road * 2 + j, x]) : YS.map((y, i) => [i * 2 + c.road - 2, y]); return l.map(([n, p]) => [n, c.dir > 0 ? p : LEN[c.road] - p]); }
  protected tick(dt: number) {
    for (const m of this.men) { m.cd -= dt; m.halt -= dt; } for (const l of this.lights) l.t = Math.max(0, l.t - dt);
    if ((this.next -= dt) < 0) { this.next = ([1.75, 1.35, 1.05][this.diff] / (0.85 + 0.07 * this.men.length)) * (1 - Math.min(0.45, this.time / 260)) * (0.6 + Math.random() * 0.8); const road = Math.floor(Math.random() * 4), dir = Math.random() < 0.5 ? 1 : -1, q = road * 2 + (dir > 0 ? 1 : 0), r = Math.random(), k = r < 0.09 ? 3 : r < 0.22 ? 2 : r < 0.4 ? 1 : 0; if (this.cars.some((c) => c.road === road && c.dir === dir && c.s < 46)) { if (++this.jam[q] >= 3) { this.jam[q] = 0; this.hearts--; this.say('jam', { x: road < 2 ? (dir > 0 ? 40 : 760) : XS[road - 2], y: road < 2 ? YS[road] : dir > 0 ? 30 : 420 }); const f = this.cars.filter((c) => c.road === road && c.dir === dir).sort((a, b) => a.s - b.s); for (const c of f.slice(0, 2)) c.s = 9999; } } else { this.jam[q] = 0; this.cars.push({ id: this.ids++, road, dir: dir as 1 | -1, s: -20, v: SPD[k], k, halt: 0, waited: 0, look: Math.floor(Math.random() * 6), cross: -1 }); if (k === 3) this.say('siren', { x: road < 2 ? (dir > 0 ? 40 : 760) : XS[road - 2] }); } }
    for (const c of this.cars) {
      if (c.s > 5000) continue; c.halt -= dt; let max = SPD[c.k]; if (c.halt > 0) max = 0;
      const nose = c.s + BODY[c.k]; for (const [n, p] of this.crossings(c)) { const stop = p - HALF, l = this.lights[n], mine = c.road < 2 ? 0 : 1; if (nose <= stop + 7 && nose > stop - 34 && (l.g !== mine || l.t > 0)) max = Math.min(max, Math.max(0, (stop - nose) * 4)); if (c.s > p - HALF + 10 && c.s < p + HALF) c.cross = n; else if (c.cross === n && c.s >= p + HALF) { c.cross = -1; const m = this.men[l.by]; this.add(m, c.k === 3 ? 12 : c.k === 2 ? 5 : 3); m.passed++; this.say('pass', { id: m.p.id, v: c.k === 3 ? 12 : c.k === 2 ? 5 : 3, k: c.k, n }); } }
      for (const o of this.cars) if (o !== c && o.road === c.road && o.dir === c.dir && o.s > c.s && o.s - BODY[o.k] - nose < 26) max = Math.min(max, Math.max(0, (o.s - BODY[o.k] - nose - 7) * 5));
      c.v += Math.max(-420 * dt, Math.min(150 * dt, max - c.v)); if (max === 0 && c.halt > 0) c.v = 0; c.s += Math.max(0, c.v) * dt; c.waited = c.v < 6 ? c.waited + dt : Math.max(0, c.waited - dt);
      if (c.k === 3 && c.waited > 6) { c.waited = -8; this.hearts--; const [x, y] = place(c); this.say('late', { x: Math.round(x), y: Math.round(y) }); }
    }
    for (const a of this.cars) if (a.cross >= 0 && a.road < 2) for (const b of this.cars) if (b.cross === a.cross && b.road > 1 && a.s < 5000 && b.s < 5000) { const [ax, ay] = place(a), [bx, by] = place(b); if (Math.abs(ax - bx) < BODY[a.k] + 11 && Math.abs(ay - by) < BODY[b.k] + 11) { a.s = b.s = 9999; this.hearts--; this.say('crash', { x: Math.round((ax + bx) / 2), y: Math.round((ay + by) / 2), a: a.look, b: b.look }); } }
    this.cars = this.cars.filter((c) => c.s < LEN[c.road] + 40);
  }
  private at(x: number, y: number) { let n = 0, d = 1e9; YS.forEach((cy, i) => XS.forEach((cx, j) => { const q = near(x, y, cx, cy); if (q < d) { d = q; n = i * 2 + j; } })); return n; }
  protected act(m: M, type: string) {
    if (type === 'light' && m.cd <= 0) { m.cd = 0.25; const n = this.at(m.x, m.y), l = this.lights[n]; if (l.t > 0.35) return; l.g ^= 1; l.t = 0.55; l.by = m.i; this.say('light', { id: m.p.id, n }); }
    if (type === 'halt' && m.halt <= 0) { const c = this.cars.filter((o) => o.s < 5000).sort((a, b) => near(...place(a), m.x, m.y) - near(...place(b), m.x, m.y))[0]; if (!c || near(...place(c), m.x, m.y) > 90) return; c.halt = 1.5; m.halt = 3; const [x, y] = place(c); this.say('halt', { id: m.p.id, x: Math.round(x), y: Math.round(y) }); }
  }
  protected think(m: M) {
    if (Math.random() < 0.01) m.eye = Math.floor(Math.random() * 4); if (this.men.length > 1 && Math.random() < 0.02) m.eye = m.i % 4; m.gx = XS[m.eye % 2] + 12; m.gy = YS[m.eye >> 1] + 8; if (m.wait > 0) return; m.wait = [0.9, 0.55, 0.35][this.diff] * (0.7 + Math.random() * 0.6);
    const load = [0, 0], risk = [0, 0]; for (const c of this.cars) for (const [n, p] of this.crossings(c)) if (n === m.eye) { const k = c.road < 2 ? 0 : 1, d = p - c.s; if (d > 0 && d < 190) load[k] += (c.k === 3 ? 6 : 1) + c.waited * 0.5; if (c.cross === n) risk[k]++; } const l = this.lights[m.eye];
    if (load[l.g ^ 1] > load[l.g] + 0.8 && !risk[l.g] && near(m.x, m.y, m.gx, m.gy) < 40) { this.act(m, 'light'); m.wait += 0.8; } else if (load[l.g] + load[l.g ^ 1] < 1) m.eye = any([0, 1, 2, 3]);
  }
  protected row(m: M) { return [Math.max(0, Math.round(m.halt * 10) / 10)]; }
  protected world() { return { l: this.lights.map((l) => (l.t > 0 ? 2 : l.g)), c: this.cars.filter((c) => c.s < 5000).map((c) => { const [x, y] = place(c); return [c.id, Math.round(x), Math.round(y), c.road < 2 ? (c.dir > 0 ? 0 : 2) : c.dir > 0 ? 1 : 3, c.k, c.look, c.waited > 3 ? 1 : 0, c.halt > 0 ? 1 : 0]; }) }; }
  protected detail(m: M) { return `${m.passed} coches`; }
}
export default () => new Trafico();
