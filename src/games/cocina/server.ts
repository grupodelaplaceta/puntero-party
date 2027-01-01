import type { GamePlayer, GameResult, ServerCtx, ServerGame } from '../../shared/types.ts';
import { clamp, rank, round2 } from '../../shared/util.ts';
import { BURN, COOK, COOKABLE, CUTS, CUTTABLE, DOUSE, fits, HEARTS, intent, isPlate, plateItems, READY, RECIPES, sameDish, STATIONS, toWorld, under, type Act, type Board, type Pan, type Snap, type Station } from './kitchen.ts';

interface Cook { p: GamePlayer; x: number; y: number; hand: string; pts: number; served: number; here: boolean; bot: { goal: number; wait: number } }
interface Order { id: number; r: number; left: number; total: number }

class Cocina implements ServerGame {
  private c!: ServerCtx;
  private cooks: Cook[] = [];
  boards: Board[] = []; pans: Pan[] = []; plates: string[][] = []; orders: Order[] = [];
  private score = 0; private hearts = HEARTS; private served = 0; private ids = 1; private nextOrder = 0; private goals: [number, number, number] = [0, 0, 0]; private time = 0;

  init(c: ServerCtx) { this.c = c; }
  prepare() {
    this.boards = [0, 1, 2].map(() => ({ item: '', cut: 0 })); this.pans = [0, 1, 2].map(() => ({ item: '', t: 0, fire: 0 })); this.plates = [[], [], [], []];
    this.cooks = this.c.players.map((p, i) => ({ p, x: 200 + i * 60, y: 290, hand: '', pts: 0, served: 0, here: true, bot: { goal: -1, wait: 0.5 + i * 0.2 } }));
    const k = this.pace() * (this.c.duration / 180);
    this.goals = [Math.round((110 * k) / 10) * 10, Math.round((210 * k) / 10) * 10, Math.round((330 * k) / 10) * 10];
    this.order(); if (this.c.players.length > 1) this.order();
    this.nextOrder = 14 / this.pace();
  }
  start() {}
  /** Ritmo según cuánta gente cocina: 1 con una persona, ~2,2 con ocho. */
  private pace() { return 0.82 + 0.18 * this.c.players.length; }

  private order() {
    const last = this.orders[this.orders.length - 1]?.r, max = this.time < 30 ? 3 : RECIPES.length;
    let r = Math.floor(Math.random() * max); if (r === last) r = (r + 1) % max;
    const total = [85, 68, 54][this.c.difficulty - 1] + RECIPES[r].items.length * 5;
    this.orders.push({ id: this.ids++, r, left: total, total });
    this.c.emit('order', { r });
  }

  update(dt: number, elapsed: number) {
    this.time = elapsed;
    for (const k of this.cooks) if (k.p.bot) this.think(k, dt); else if (k.here) [k.x, k.y] = toWorld(k.p.input.x, k.p.input.y);
    this.pans.forEach((p, i) => {
      if (!p.item) return;
      const was = p.t; p.t += dt;
      if (was < COOK && p.t >= COOK) this.c.emit('ready', { i });
      if (p.t >= BURN) { p.item = ''; p.t = 0; p.fire = DOUSE; this.c.emit('fire', { i }); }
    });
    // Con fuego cerca, los pedidos pierden paciencia más deprisa.
    const rush = this.pans.some((p) => p.fire > 0) ? 1.5 : 1;
    for (const o of this.orders) o.left -= dt * rush;
    if (this.orders.some((o) => o.left <= 0)) {
      const lost = this.orders.filter((o) => o.left <= 0).length;
      this.orders = this.orders.filter((o) => o.left > 0); this.hearts = Math.max(0, this.hearts - lost);
      this.c.emit('lost', { n: lost });
    }
    if (((this.nextOrder -= dt) <= 0 || !this.orders.length) && this.orders.length < 4) { this.order(); this.nextOrder = ([21, 17, 13][this.c.difficulty - 1]) / this.pace(); }
  }

  action(id: string, type: string) {
    const k = this.cooks.find((o) => o.p.id === id);
    if (!k) return;
    [k.x, k.y] = toWorld(k.p.input.x, k.p.input.y);
    const s = STATIONS[under(k.x, k.y)];
    if (type === 'use') this.use(k, s);
    if (type === 'shake' && s) { const a = intent(this, s, k.hand).act; if (a === 'chop' || a === 'douse') this.use(k, s); }
  }

  private use(k: Cook, s: Station | undefined): boolean {
    const { act } = intent(this, s, k.hand);
    if (!act || !s) { this.c.emit('no', { id: k.p.id }); return false; }
    const b = this.boards[s.i], p = this.pans[s.i], d = this.plates[s.i];
    const run: Record<Act, () => void> = {
      take: () => { k.hand = s.of!; },
      back: () => { k.hand = ''; },
      bin: () => { k.hand = ''; },
      place: () => { b.item = k.hand; b.cut = 0; k.hand = ''; },
      chop: () => { if (++b.cut >= CUTS) { b.item += 'c'; k.pts += 2; } },
      pick: () => { k.hand = b.item; b.item = ''; b.cut = 0; },
      fry: () => { p.item = k.hand; p.t = 0; k.hand = ''; },
      lift: () => { k.hand = p.item === 'C' ? 'Ck' : 'Fk'; p.item = ''; p.t = 0; k.pts += 2; },
      douse: () => { if ((p.fire = Math.max(0, p.fire - 1)) === 0) { k.pts += 3; this.c.emit('safe', { i: s.i }); } },
      add: () => { d.push(k.hand); k.hand = ''; k.pts += 2; },
      set: () => { this.plates[s.i] = plateItems(k.hand); k.hand = ''; },
      plate: () => { k.hand = `#${d.join(',')}`; this.plates[s.i] = []; },
      serve: () => {
        const o = this.orders.filter((q) => sameDish(plateItems(k.hand), RECIPES[q.r])).sort((x, y) => x.left - y.left)[0];
        const tip = Math.round((o.left / o.total) * 10), v = RECIPES[o.r].value + tip;
        this.orders = this.orders.filter((q) => q !== o); this.score += v; this.served++; k.served++; k.pts += 5; k.hand = '';
        this.c.emit('served', { id: k.p.id, v, tip, r: o.r });
      },
    };
    run[act]();
    if (act !== 'serve') this.c.emit('do', { id: k.p.id, a: act, k: s.k, i: s.i });
    return true;
  }

  presence(id: string, here: boolean) {
    const k = this.cooks.find((o) => o.p.id === id); if (!k) return;
    k.here = here;
    // Quien se va no se lleva la comida: el plato vuelve a un hueco.
    if (!here && k.hand) { const free = this.plates.findIndex((d) => !d.length); if (free >= 0) { if (isPlate(k.hand)) this.plates[free] = plateItems(k.hand); else if (READY.includes(k.hand)) this.plates[free] = [k.hand]; } k.hand = ''; }
  }

  /* ---------- pinches automáticos ---------- */

  private think(k: Cook, dt: number) {
    const b = k.bot;
    if ((b.wait -= dt) > 0 && b.goal < 0) return;
    if (b.goal < 0) { b.goal = this.plan(k); if (b.goal < 0) { b.wait = 0.4; return; } }
    const s = STATIONS[b.goal], tx = s.x + (this.cooks.indexOf(k) % 3 - 1) * 14, ty = s.y + 6, d = Math.hypot(tx - k.x, ty - k.y), v = 250 * dt;
    if (d > v) { k.x += ((tx - k.x) / d) * v; k.y += ((ty - k.y) / d) * v; return; }
    if (b.wait > 0) return;
    const { act } = intent(this, s, k.hand);
    if (act) this.use(k, s);
    b.wait = act === 'chop' || act === 'douse' ? 0.45 : 1 + Math.random() * 0.9;
    const again = intent(this, s, k.hand).act;
    if (!((act === 'chop' || act === 'douse') && again === act)) b.goal = -1;
  }

  /** Qué plato va con qué pedido y qué falta por conseguir. */
  private allot() {
    const free = new Set(this.plates.map((_, i) => i).filter((i) => this.plates[i].length));
    return this.orders.map((o) => {
      const r = RECIPES[o.r], best = [...free].filter((i) => fits(this.plates[i], r)).sort((a, c) => this.plates[c].length - this.plates[a].length)[0];
      if (best !== undefined) free.delete(best);
      return { r, plate: best, need: r.items.filter((i) => best === undefined || !this.plates[best].includes(i)) };
    });
  }

  private plan(k: Cook): number {
    const at = (kind: string, i: number) => STATIONS.findIndex((s) => s.k === kind && s.i === i), find = (kind: string, f: (i: number) => boolean) => { for (let i = 0; i < STATIONS.length; i++) if (STATIONS[i].k === kind && f(STATIONS[i].i) && !busy.has(i)) return i; return -1; };
    const busy = new Set(this.cooks.filter((o) => o !== k && o.p.bot && o.bot.goal >= 0 && STATIONS[o.bot.goal].k !== 'pass' && STATIONS[o.bot.goal].k !== 'crate').map((o) => o.bot.goal));
    const jobs = this.allot(), hand = k.hand;
    if (isPlate(hand)) return this.orders.some((o) => sameDish(plateItems(hand), RECIPES[o.r])) ? at('pass', 0) : at('trash', 0);
    if (hand) {
      if (CUTTABLE.includes(hand)) { const i = find('board', (n) => !this.boards[n].item); return i; }
      if (COOKABLE.includes(hand)) { const i = find('pan', (n) => !this.pans[n].item && !this.pans[n].fire); return i; }
      const j = jobs.find((q) => q.need.includes(hand) && q.plate !== undefined) ?? jobs.find((q) => q.need.includes(hand));
      if (!j) return at('trash', 0);
      if (j.plate !== undefined) return at('plate', j.plate);
      return find('plate', (n) => !this.plates[n].length);
    }
    let i = find('pan', (n) => this.pans[n].fire > 0); if (i >= 0) return i;
    const done = jobs.find((q) => q.plate !== undefined && !q.need.length && !busy.has(at('plate', q.plate!))); if (done) return at('plate', done.plate!);
    i = find('pan', (n) => !!this.pans[n].item && this.pans[n].t >= COOK); if (i >= 0) return i;
    i = find('board', (n) => this.boards[n].item.length === 1); if (i >= 0) return i;
    i = find('board', (n) => this.boards[n].item.length === 2); if (i >= 0) return i;
    // Lo que ya está en marcha cuenta; el resto hay que ir a buscarlo.
    const pool = [...this.boards.map((x) => x.item), ...this.pans.map((x) => x.item), ...this.cooks.filter((o) => o !== k && !isPlate(o.hand)).map((o) => o.hand), ...this.cooks.filter((o) => o !== k && o.bot.goal >= 0 && STATIONS[o.bot.goal].k === 'crate').map((o) => STATIONS[o.bot.goal].of!)].filter(Boolean).map((x) => x[0]);
    for (const j of jobs) for (const n of j.need) { const q = pool.indexOf(n[0]); if (q >= 0) { pool.splice(q, 1); continue; } return STATIONS.findIndex((s) => s.of === n[0]); }
    const junk = this.plates.findIndex((d, n) => d.length && !jobs.some((j) => j.plate === n)); // plato que ya no quiere nadie
    return junk >= 0 && !this.plates.some((d) => !d.length) && !busy.has(at('plate', junk)) ? at('plate', junk) : -1;
  }

  snapshot(): Snap {
    return {
      h: this.cooks.filter((k) => k.here || k.p.bot).map((k) => [k.p.id, Math.round(k.x), Math.round(k.y), k.hand]),
      b: this.boards.map((b) => [b.item, b.cut]), p: this.pans.map((p) => [p.item, round2(p.t), p.fire]), d: this.plates,
      o: this.orders.map((o) => [o.id, o.r, round2(o.left), o.total]), s: this.score, v: this.hearts, g: this.goals,
    };
  }
  isOver() { return this.hearts <= 0; }
  finish(): GameResult {
    const stars = (this.hearts <= 0 ? 0 : this.goals.filter((g) => this.score >= g).length) as 0 | 1 | 2 | 3, missing = this.goals[0] - this.score;
    return {
      won: stars > 0, stars,
      headline: this.hearts <= 0 ? 'El local echa el cierre' : stars === 3 ? 'Servicio perfecto' : stars === 2 ? 'Gran servicio' : stars ? 'Servicio salvado' : `Faltaron ${clamp(missing, 1, 999)} monedas`,
      ranking: rank(this.cooks.map((k) => ({ id: k.p.id, score: k.pts, detail: `${k.served} ${k.served === 1 ? 'plato servido' : 'platos servidos'}` }))),
    };
  }
  dispose() { this.cooks = []; this.orders = []; }
}
export default () => new Cocina();
