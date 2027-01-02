import type { GamePlayer } from '../../shared/types.ts';
import { Party, type Man } from '../../shared/party.ts';
import { chart, laneOf, PARTS, PART_TAG, TUNES, type Note, type Part } from './chart.ts';
interface M extends Man { st: Uint8Array; next: number; combo: number; best: number; nails: number; hits: number; star: number; on: number; hold: number; held: number; bot: number; part: Part; notes: Note[]; w: number }
const OK = 0.17, NAIL = 0.065, LATE = 0.42;
class Hero extends Party<M> {
  protected title = { win: 'revienta la verbena', good: ['', '', ''], bad: '' }; private k = 0; protected botSpeed = 2400;
  protected extra(_p: GamePlayer, _i: number) { return { st: new Uint8Array(0), next: 0, combo: 0, best: 0, nails: 0, hits: 0, star: 0, on: 0, hold: -1, held: 0, bot: -1, part: 'voz' as Part, notes: [] as Note[], w: 1 }; }
  protected setup() { this.k = this.c.option !== undefined && TUNES[Number(this.c.option)] ? Number(this.c.option) : Math.floor(Math.random() * TUNES.length); const roles = PARTS.slice(0, Math.min(4, this.men.length)).sort(() => Math.random() - 0.5), top = chart(this.k, this.c.duration, this.diff).length;
    // Cada instrumento tiene sus notas; el peso iguala lo que se puede puntuar.
    for (const m of this.men) { m.part = roles[m.i % roles.length]; m.notes = chart(this.k, this.c.duration, this.diff, m.part); m.st = new Uint8Array(m.notes.length); m.w = Math.min(2, Math.max(0.4, top / Math.max(1, m.notes.length))); } }
  private mult(m: M) { return Math.min(4, 1 + Math.floor(m.combo / 10)) * (m.on > 0 ? 2 : 1); }
  protected tick(dt: number) {
    for (const m of this.men) {
      m.on = Math.max(0, m.on - dt); if (!m.p.bot && m.star >= 1 && Math.abs(m.p.input.roll) > 0.6) this.act(m, 'star');
      while (m.next < m.notes.length && m.notes[m.next].t < this.time - LATE) { if (!m.st[m.next]) this.miss(m); m.next++; }
      if (m.hold >= 0) { const n = m.notes[m.hold]; if (this.time > n.t + n.len || laneOf(m.x) !== n.lane) { m.hold = -1; } else if ((m.held += dt) > 0.12) { m.held = 0; this.add(m, this.mult(m)); } }
    }
  }
  private miss(m: M) { if (m.combo >= 10) this.say('drop', { id: m.p.id, c: m.combo }); m.combo = 0; }
  protected act(m: M, type: string, data?: unknown) {
    if (type === 'star') { if (m.star >= 1 && m.on <= 0) { m.star = 0; m.on = 8; this.say('star', { id: m.p.id }); } return; }
    if (type !== 'play') return; if (data === 0) { m.hold = -1; return; }
    const d = data as { t?: number } | null, t = d && typeof d.t === 'number' && Math.abs(d.t - this.time) < 0.4 ? d.t : this.time, lane = laneOf(m.x); let best = -1;
    for (let i = m.next; i < m.notes.length && m.notes[i].t < t + OK; i++) if (!m.st[i] && m.notes[i].lane === lane && Math.abs(m.notes[i].t - t) < OK && (best < 0 || Math.abs(m.notes[i].t - t) < Math.abs(m.notes[best].t - t))) best = i;
    if (best < 0) { this.miss(m); this.say('clunk', { id: m.p.id }); return; }
    const nail = Math.abs(m.notes[best].t - t) < NAIL; m.st[best] = 1; m.combo++; m.best = Math.max(m.best, m.combo); m.hits++; if (nail) m.nails++; if (m.on <= 0) m.star = Math.min(1, m.star + (nail ? 0.035 : 0.018)); const v = Math.round((nail ? 10 : 6) * m.w) * this.mult(m); this.add(m, v); if (m.notes[best].len) { m.hold = best; m.held = 0; }
    this.say('hit', { id: m.p.id, i: best, nail: nail ? 1 : 0, v, c: m.combo });
  }
  protected think(m: M) {
    const i = Math.max(m.bot + 1, m.next), n = m.notes[i]; if (!n) return; if (m.hold < 0) { m.gx = 250 + n.lane * 100; m.gy = 320; } if (this.time >= n.t - 0.02) { m.bot = i; m.x = 250 + n.lane * 100; if (Math.random() < [0.7, 0.85, 0.94][this.diff] - (m.i % 3) * 0.04) this.act(m, 'play', { t: n.t + (Math.random() - 0.5) * 0.2 }); } if (m.star >= 1) this.act(m, 'star');
  }
  protected row(m: M) { return [m.combo, this.mult(m), Math.round(m.star * 100) / 100, m.on > 0 ? 1 : 0, m.hold, PARTS.indexOf(m.part)]; }
  protected world() { return { k: this.k, d: this.diff }; }
  protected detail(m: M) { const n = m.next || 1; return `${PART_TAG[m.part]}, ${Math.round((m.hits / Math.max(n, m.hits)) * 100)} % de notas y racha de ${m.best}`; }
}
export default () => new Hero();
