import type { GamePlayer, GameResult } from '../../shared/types.ts';
import { any, near, Party, type Man } from '../../shared/party.ts';
import { rank } from '../../shared/util.ts';
interface M extends Man { sx: number; sy: number; lives: number; out: number; blow: number; got: number; passes: number }
interface Croq { at: number; from: number; to: number; fly: number; fuse: number; max: number }
class Croqueta extends Party<M> {
  protected title = { win: 'sale sin quemarse', good: ['', '', ''], bad: '' }; private q: Croq[] = []; private gap = 1;
  private get surv() { return this.c.ruleset === 'survival'; }
  protected extra(_p: GamePlayer, i: number) { const n = this.c.players.length, a = (i / n) * 6.283 + Math.PI / 2; return { sx: 400 + Math.cos(a) * 290, sy: 222 + Math.sin(a) * 138, lives: this.surv ? 2 : 0, out: -1, blow: 0, got: 0, passes: 0 }; }
  private live() { return this.men.filter((m) => m.out < 0 && (m.here || m.p.bot)); }
  private serve() { const l = this.live().filter((m) => !this.q.some((c) => c.at === m.i || c.to === m.i)); if (!l.length) return; const m = any(l), f = 6 + Math.random() * 5.5 - Math.min(2, this.time / 40); this.q.push({ at: m.i, from: -1, to: -1, fly: 0, fuse: f, max: f }); m.got = this.time; m.blow = 0; m.wait = 0.6 + Math.random(); this.say('serve', { id: m.p.id }); }
  protected tick(dt: number) {
    const l = this.live(); if (l.length > 1 && this.q.length < (l.length > 5 ? 2 : 1) && (this.gap -= dt) < 0) { this.serve(); this.gap = 1.3; }
    for (const c of this.q) {
      c.fuse -= dt;
      if (c.to >= 0) { if ((c.fly += dt / 0.42) >= 1) { c.at = c.to; c.to = -1; const m = this.men[c.at]; m.got = this.time; m.blow = 0; m.wait = [1.5, 1, 0.65][this.diff] * (0.4 + Math.random()); this.say('catch', { id: m.p.id }); } continue; }
      const m = this.men[c.at]; if (!m.here && !m.p.bot) this.toss(m, c);
      if (c.fuse <= 0) { c.max = 0; this.gap = 1.6; if (this.surv) { if (--m.lives <= 0) m.out = this.time; } else this.add(m, -15); this.say('boom', { id: m.p.id, out: m.out >= 0 ? 1 : 0 }); }
    }
    this.q = this.q.filter((c) => c.max > 0);
  }
  private toss(m: M, c: Croq) {
    const all = this.live().filter((o) => o !== m && !this.q.some((k) => k !== c && (k.at === o.i || k.to === o.i))), l = all.length > 1 ? all.filter((o) => o.i !== c.from) : all; if (!l.length) return;
    const t = m.p.bot || !m.here ? any(l) : l.sort((a, b) => near(a.sx, a.sy, m.x, m.y) - near(b.sx, b.sy, m.x, m.y))[0], heat = 1 - c.fuse / c.max, v = heat > 0.75 ? 6 : heat > 0.45 ? 3 : 1;
    c.from = m.i; c.to = t.i; c.fly = 0; c.fuse = Math.max(c.fuse, 0.55); m.passes++; this.add(m, v); this.say('toss', { id: m.p.id, to: t.p.id, v });
  }
  protected act(m: M, type: string) {
    const c = this.q.find((k) => k.at === m.i && k.to < 0); if (!c) return;
    if (type === 'toss' && this.time - m.got > 0.18) this.toss(m, c);
    if (type === 'blow' && m.blow < 2) { m.blow++; c.fuse += 0.5; this.say('blow', { id: m.p.id }); }
  }
  protected think(m: M) { const c = this.q.find((k) => k.at === m.i && k.to < 0), v = any(this.men); if (Math.random() < 0.02) { m.gx = v.sx; m.gy = v.sy; } if (c && m.wait < 0) this.toss(m, c); }
  protected row(m: M) { return [Math.round(m.sx), Math.round(m.sy), m.lives, m.out >= 0 ? 1 : 0]; }
  protected world() { return { q: this.q.map((c) => [c.at, c.to, c.from, Math.round(c.fly * 100) / 100, Math.round((1 - c.fuse / c.max) * 100) / 100]) }; }
  isOver() { return this.surv && this.live().length <= 1; }
  protected detail(m: M) { return `${m.passes} ${m.passes === 1 ? 'pase' : 'pases'}`; }
  finish(): GameResult {
    if (!this.surv) { this.title.win = 'pasa que da gusto'; return super.finish(); }
    const rows = rank(this.men.map((m) => ({ id: m.p.id, score: m.out < 0 ? 1000 + m.lives * 100 + m.score / 1000 : m.out, detail: m.out < 0 ? 'Sin quemarse' : `Frito a los ${Math.round(m.out)} s` }))); for (const r of rows) r.score = this.men.find((m) => m.p.id === r.id)!.score;
    return { headline: `${this.men.find((m) => m.p.id === rows[0].id)!.p.name} ${this.title.win}`, ranking: rows };
  }
}
export default () => new Croqueta();
