import type { GamePlayer, GameResult } from '../../shared/types.ts';
import { near, Party, type Man } from '../../shared/party.ts';
import { rank, wrapAngle } from '../../shared/util.ts';
interface M extends Man { px: number; py: number; a: number; hp: number; fire: number; cd: number; loop: number; loopCd: number; dead: number; safe: number; arm: number; ammo: number; lives: number; downs: number; by: number; mood: number }
/** k: 0 bala, 1 gallina, 2 yunque, 3 sandía */
interface Shot { id: number; by: number; k: number; x: number; y: number; vx: number; vy: number; t: number }
interface Crate { id: number; x: number; y: number; k: number }
const AMMO = [0, 4, 3, 2];
class Aviones extends Party<M> {
  protected title = { win: 'domina el cielo', good: ['', '', ''], bad: '' }; private shots: Shot[] = []; private crates: Crate[] = []; private ids = 1; private drop = 4;
  private get surv() { return this.c.ruleset === 'survival'; }
  protected extra(_p: GamePlayer, i: number) { const n = this.c.players.length, L = i % 2 === 0; return { px: L ? 70 : 730, py: 80 + ((i >> 1) / Math.max(1, Math.ceil(n / 2) - 1 || 1)) * 230, a: L ? 0 : Math.PI, hp: 5, fire: 0, cd: 0, loop: 0, loopCd: 0, dead: 0, safe: 1.5, arm: 0, ammo: 0, lives: 3, downs: 0, by: -1, mood: Math.random() * 9 }; }
  protected tick(dt: number) {
    if ((this.drop -= dt) < 0) { this.drop = 5.5 - Math.min(2.5, this.men.length * 0.3); if (this.crates.length < 4) this.crates.push({ id: this.ids++, x: 80 + Math.random() * 640, y: -20, k: 1 + Math.floor(Math.random() * 3) }); }
    for (const c of this.crates) c.y += 42 * dt; this.crates = this.crates.filter((c) => c.y < 400);
    for (const m of this.men) {
      m.cd -= dt; m.loopCd -= dt; m.safe -= dt; m.loop = Math.max(0, m.loop - dt); if (this.surv && m.lives <= 0) continue;
      if (m.dead > 0) { if ((m.dead -= dt) <= 0) { m.dead = 0; m.hp = 5; m.px = Math.random() < 0.5 ? 30 : 770; m.a = m.px < 400 ? 0 : Math.PI; m.py = 70 + Math.random() * 200; m.safe = 2; } continue; }
      const d = wrapAngle(Math.atan2(m.y - m.py, m.x - m.px) - m.a), turn = 3.3 * dt, far = near(m.x, m.y, m.px, m.py); if (m.loop <= 0) { if (far > 24) m.a = wrapAngle(m.a + Math.max(-turn, Math.min(turn, d))); } else m.a = wrapAngle(m.a + (Math.PI / 0.55) * dt);
      const v = m.loop > 0 ? 215 : 150 + Math.min(70, far * 0.4); m.px += Math.cos(m.a) * v * dt; m.py += Math.sin(m.a) * v * dt; if (m.px < -24) m.px = 824; if (m.px > 824) m.px = -24; if (m.py < 24) m.py = 24; if (m.py > 396) { m.py = 394; m.a = -Math.abs(m.a) * 0.6 - 0.3; this.hit(m, 1, -1); }
      if (m.fire && m.cd <= 0 && m.loop <= 0) { m.cd = 0.17; const a = m.a + (Math.random() - 0.5) * 0.06; this.shots.push({ id: this.ids++, by: m.i, k: 0, x: m.px + Math.cos(a) * 26, y: m.py + Math.sin(a) * 26, vx: Math.cos(a) * 470, vy: Math.sin(a) * 470, t: 0.85 }); this.say('shot', { id: m.p.id, x: Math.round(m.px) }); }
      const c = this.crates.find((q) => near(q.x, q.y, m.px, m.py) < 36); if (c) { m.arm = c.k; m.ammo = AMMO[c.k]; c.y = 999; this.say('crate', { id: m.p.id, k: c.k }); }
    }
    for (const s of this.shots) {
      s.t -= dt; if (s.k === 1) { const o = this.foes(s.by).sort((a, b) => near(a.px, a.py, s.x, s.y) - near(b.px, b.py, s.x, s.y))[0]; if (o) { const a = Math.atan2(s.vy, s.vx), q = wrapAngle(Math.atan2(o.py - s.y, o.px - s.x) - a), n = a + Math.max(-2.7 * dt, Math.min(2.7 * dt, q)); s.vx = Math.cos(n) * 245; s.vy = Math.sin(n) * 245; } } else if (s.k > 1) s.vy += (s.k === 2 ? 640 : 300) * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; if (s.k === 3 && (s.t <= 0 || s.y > 395)) { s.t = 0; this.say('boom', { x: Math.round(s.x), y: Math.round(s.y), k: 3 }); for (const o of this.foes(s.by)) if (near(o.px, o.py, s.x, s.y) < 92) this.hit(o, 2, s.by); continue; }
      const o = this.foes(s.by).find((q) => near(q.px, q.py, s.x, s.y) < [23, 27, 32, 28][s.k]); if (o) { if (s.k === 3) { s.t = 0.0001; continue; } s.t = 0; this.say('boom', { x: Math.round(s.x), y: Math.round(s.y), k: s.k }); this.hit(o, [1, 1, 3][s.k], s.by); }
      if (s.y > 400) s.t = 0;
    }
    this.shots = this.shots.filter((s) => s.t > 0 && s.x > -40 && s.x < 840 && s.y > -120); this.crates = this.crates.filter((c) => c.y < 400);
  }
  private foes(by: number) { const b = this.men[by]; return this.men.filter((o) => o !== b && !this.ally(o, b) && o.dead <= 0 && o.safe <= 0 && o.loop <= 0 && !(this.surv && o.lives <= 0)); }
  private hit(m: M, n: number, by: number) {
    if (m.dead > 0 || (by >= 0 && (m.safe > 0 || m.loop > 0))) return; m.hp -= n; if (by >= 0) { m.by = by; this.add(this.men[by], 1); } this.say('hit', { id: m.p.id, by: by >= 0 ? this.men[by].p.id : '' });
    if (m.hp <= 0) { m.dead = 2.6; m.arm = 0; m.ammo = 0; m.lives--; const k = this.men[by >= 0 ? by : m.by]; if (k && k !== m) { k.downs++; this.add(k, 5); } this.say('down', { id: m.p.id, by: k && k !== m ? k.p.id : '', x: Math.round(m.px), y: Math.round(m.py), out: this.surv && m.lives <= 0 ? 1 : 0 }); m.by = -1; }
  }
  protected act(m: M, type: string, data?: unknown) {
    if (type === 'fire') { m.fire = data ? 1 : 0; return; } if (m.dead > 0) return;
    if (type === 'loop' && m.loopCd <= 0) { m.loop = 0.55; m.loopCd = 2.4; this.say('loop', { id: m.p.id }); }
    if (type === 'arm' && m.ammo > 0 && m.cd <= 0.05) { m.ammo--; m.cd = 0.25; const c = Math.cos(m.a), s = Math.sin(m.a), v = m.arm === 1 ? 245 : m.arm === 2 ? 60 : 270; this.shots.push({ id: this.ids++, by: m.i, k: m.arm, x: m.px + c * 10, y: m.py + 22, vx: c * v + (m.arm === 2 ? c * 90 : 0), vy: m.arm === 2 ? 40 : s * v - (m.arm === 3 ? 90 : 0), t: m.arm === 1 ? 4 : m.arm === 3 ? 1.3 : 5 }); this.say('arm', { id: m.p.id, k: m.arm }); }
  }
  protected think(m: M) {
    const o = this.foes(m.i).sort((a, b) => near(a.px, a.py, m.px, m.py) - near(b.px, b.py, m.px, m.py))[0], c = !m.ammo && this.crates.filter((q) => q.y > 20)[0], e = [70, 38, 16][this.diff]; if (m.wait < 0) { m.wait = 0.2; const w = Math.sin(this.time * 1.7 + m.mood); if (c && near(c.x, c.y, m.px, m.py) < 320) { m.gx = c.x; m.gy = c.y; } else if (o) { const q = near(o.px, o.py, m.px, m.py) / 470; m.gx = o.px + Math.cos(o.a) * 170 * q + w * e; m.gy = o.py + Math.sin(o.a) * 170 * q + w * e; } else { m.gx = 400 + w * 300; m.gy = 180 + w * 90; } if (m.py > 335) m.gy = 150; if (m.ammo && o && Math.random() < 0.22 && (m.arm !== 2 || (Math.abs(o.px - m.px) < 70 && o.py > m.py))) this.act(m, 'arm'); if (this.shots.some((s) => s.by !== m.i && !this.ally(this.men[s.by], m) && near(s.x, s.y, m.px, m.py) < 90) && Math.random() < [0.05, 0.12, 0.24][this.diff]) this.act(m, 'loop'); }
    m.x = m.gx; m.y = m.gy; m.fire = o && near(o.px, o.py, m.px, m.py) < 330 && Math.abs(wrapAngle(Math.atan2(o.py - m.py, o.px - m.px) - m.a)) < 0.22 ? 1 : 0;
  }
  protected row(m: M) { return [Math.round(m.px), Math.round(m.py), Math.round(m.a * 100) / 100, m.dead > 0 || (this.surv && m.lives <= 0) ? 0 : m.hp, m.loop > 0 ? 1 : 0, m.safe > 0 ? 1 : 0, m.arm, m.ammo, this.surv ? Math.max(0, m.lives) : -1, Math.max(0, Math.round(m.loopCd * 10) / 10)]; }
  protected world() { return { s: this.shots.map((s) => [s.id, s.k, Math.round(s.x), Math.round(s.y), s.by, Math.round(Math.atan2(s.vy, s.vx) * 100) / 100]), c: this.crates.map((c) => [c.id, Math.round(c.x), Math.round(c.y), c.k]) }; }
  isOver() { if (!this.surv) return false; return this.men.filter((m) => m.lives > 0).length <= 1; }
  protected detail(m: M) { return `${m.downs} ${m.downs === 1 ? 'derribo' : 'derribos'}`; }
  finish(): GameResult { if (!this.surv) return super.finish(); const rows = rank(this.men.map((m) => ({ id: m.p.id, score: Math.max(0, m.lives) * 1000 + m.score, detail: this.detail(m) }))); for (const r of rows) r.score = this.men.find((m) => m.p.id === r.id)!.score; return { headline: `${this.men.find((m) => m.p.id === rows[0].id)!.p.name} ${this.title.win}`, ranking: rows }; }
}
export default () => new Aviones();
