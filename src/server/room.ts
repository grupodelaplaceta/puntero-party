import { randomBytes } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import {
  COLORS, MAX_PLAYERS, type GameResult, type ModeId, type Phase, type PlayerInfo, type PointerInput,
  type RoomState, type RoundInfo, type Ruleset, type SensorState, type ServerGame, type Settings, type Standing,
} from '../shared/types.ts';
import { clamp, num, pick, round2 } from '../shared/util.ts';
import type { RegisteredGame } from './registry.ts';

const TICK = 1000 / 30;
const LOBBY_GRACE = 45_000;
const PLACE_POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
const BOT_NAMES = ['Tuerca', 'Chispa', 'Bujía', 'Pixel', 'Turbina', 'Muelle', 'Clavija'];
export const T = { introMin: 5000, introMax: 20000, countdown: 3200, outro: 2600, results: 25000 };

interface Player extends PlayerInfo {
  input: PointerInput;
  token: string;
  socket: Socket | null;
  /** Móvil que hace de mando de un jugador que juega en ordenador. */
  padSocket: Socket | null;
  padKey: string;
  /** Juegos de pago que dice tener. De prueba: sin cuentas no se puede comprobar. */
  owned: string[];
  loaded: boolean;
  goneAt: number;
}

export const cleanName = (v: unknown) =>
  (typeof v === 'string' ? v : '').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Jugador';

/** Una sala: jugadores, conexiones, fases, bucle y campeonato. No sabe nada de ningún minijuego concreto. */
export class Room {
  players: Player[] = [];
  hostId = '';
  phase: Phase = 'lobby';
  settings: Settings = { mode: 'quick', gameId: null, ruleset: 'ffa', duration: 120, rounds: 3, difficulty: 2, options: {} };
  round: RoundInfo | null = null;
  result: GameResult | null = null;
  standings: Standing[] = [];
  emptySince = Date.now();
  private plan: { gameId: string; ruleset: Ruleset }[] = [];
  private game: ServerGame | null = null;
  private phaseStart = Date.now();
  private phaseEnd = 0;
  /** Segundos jugados en la prueba (público para los tests). */
  elapsed = 0;
  private last = 0;
  private tickN = 0;
  private timer: NodeJS.Timeout;
  private nextId = 1;

  constructor(readonly code: string, private io: Server, private games: Map<string, RegisteredGame>) {
    this.timer = setInterval(() => this.tick(), TICK);
  }

  /* ---------- jugadores ---------- */

  add(socket: Socket, token: string, name: string, color: unknown, screen = false, look: unknown = 0, owned: unknown = []): Player | null {
    const back = this.players.find((p) => !p.bot && p.token === token);
    if (back) {
      if (back.socket && back.socket !== socket) { back.socket.emit('kicked', 'otra-pestana'); back.socket.disconnect(); }
      back.socket = socket; back.connected = true;
      // El giroscopio hay que volver a activarlo tras recargar: el cliente avisará. Un mando aparte sigue como estaba.
      if (!back.padSocket) back.sensor = 'none';
      this.game?.presence(back.id, true);
    } else {
      if (this.players.length >= MAX_PLAYERS) {
        const b = this.phase === 'lobby' ? this.players.findLast((p) => p.bot) : undefined;
        if (!b) return null;
        this.remove(b.id);
      }
      this.players.push(this.make(name, this.freeColor(color), false, token, socket));
    }
    const me = back ?? this.players[this.players.length - 1];
    me.owned = toOwned(owned); me.screen = screen; if (!back) me.look = toLook(look);
    if (!this.players.some((p) => p.id === this.hostId)) this.hostId = me.id;
    socket.join(this.code);
    this.broadcast();
    return me;
  }

  private make(name: string, color: string, bot: boolean, token: string, socket: Socket | null): Player {
    const t0 = this.players.filter((p) => p.team === 0).length;
    return {
      id: `p${this.nextId++}`, name, color, look: Math.floor(Math.random() * 9999), bot, token, socket, padSocket: null, owned: [], padKey: randomBytes(9).toString('base64url'), screen: false, pad: false, team: t0 * 2 <= this.players.length ? 0 : 1,
      connected: true, sensor: bot ? 'sim' : 'none', loaded: bot, goneAt: 0, input: { x: 0, y: 0, roll: 0, extra: [] },
    };
  }

  private freeColor(want: unknown) {
    const used = new Set(this.players.map((p) => p.color));
    if (typeof want === 'string' && COLORS.includes(want) && !used.has(want)) return want;
    return COLORS.find((c) => !used.has(c)) ?? COLORS[0];
  }

  private remove(id: string) {
    this.game?.presence(id, false);
    const o = this.players.find((p) => p.id === id); o?.padSocket?.emit('unpaired'); o?.padSocket?.disconnect();
    this.players = this.players.filter((p) => p.id !== id);
    if (this.hostId === id) this.passHost();
  }

  /** Los gratis y los que tenga quien manda en la sala. */
  get unlocked() { const own = this.players.find((p) => p.id === this.hostId)?.owned ?? []; return [...this.games.values()].filter((g) => !g.meta.price || own.includes(g.meta.id)).map((g) => g.meta.id); }
  private checkGame() { if (this.settings.gameId && !this.unlocked.includes(this.settings.gameId)) this.settings.gameId = null; }

  private passHost() {
    const h = this.players.find((p) => !p.bot && p.connected);
    if (h) this.hostId = h.id;
    this.checkGame();
  }

  disconnect(p: Player, socket: Socket) {
    if (p.socket !== socket) return;
    p.socket = null; p.connected = false; p.goneAt = Date.now();
    p.input.x = p.input.y = p.input.roll = 0;
    this.game?.presence(p.id, false);
    if (this.hostId === p.id) this.passHost();
    this.broadcast();
  }

  get humans() { return this.players.filter((p) => !p.bot); }
  get active() { return this.humans.filter((p) => p.connected); }

  /* ---------- mensajes de un jugador ---------- */

  bind(socket: Socket, p: Player) {
    const host = (fn: (d: any) => void) => (d: unknown) => { if (p.id === this.hostId) fn(d ?? {}); };
    let budget = 60, stamp = Date.now();
    socket.on('in', (d: unknown) => {
      if (!Array.isArray(d)) return;
      const i: PointerInput = p.input;
      i.extra = d.slice(3, 9).map((v) => clamp(num(v), -1e4, 1e4));
      if (p.screen) return; // su puntero llega por el mando
      i.x = clamp(num(d[0]), -1, 1); i.y = clamp(num(d[1]), -1, 1); i.roll = clamp(num(d[2]), -1.6, 1.6);
    });
    socket.on('act', (type: unknown, data: unknown) => {
      const now = Date.now();
      budget = Math.min(60, budget + (now - stamp) * 0.03); stamp = now;
      if (budget < 1 || typeof type !== 'string' || this.phase !== 'playing') return;
      budget--;
      this.game?.action(p.id, type, data);
    });
    socket.on('sensor', (s: SensorState) => {
      if (p.screen || !['none', 'gyro', 'sim'].includes(s) || p.sensor === s) return;
      p.sensor = s; this.broadcast();
    });
    // Ordenador → mando: qué botones pintar, vibraciones y «centrar».
    socket.on('padui', (d: unknown) => { if (p.padSocket && JSON.stringify(d ?? null).length < 1500) p.padSocket.emit('padui', d); });
    socket.on('buzz', (d: unknown) => { if (typeof d === 'number' || (Array.isArray(d) && d.length < 12)) p.padSocket?.volatile.emit('buzz', d); });
    socket.on('center', () => p.padSocket?.emit('center'));
    socket.on('owned', (l: unknown) => { p.owned = toOwned(l); this.checkGame(); this.broadcast(); });
    socket.on('loaded', () => { p.loaded = true; });
    socket.on('profile', (d: any) => {
      if (this.phase !== 'lobby' || !d) return;
      if (d.name !== undefined) p.name = cleanName(d.name);
      if (COLORS.includes(d.color) && !this.players.some((o) => o !== p && o.color === d.color)) p.color = d.color;
      if (d.look !== undefined) p.look = toLook(d.look);
      if (d.team === 0 || d.team === 1) p.team = d.team;
      this.broadcast();
    });
    socket.on('settings', host((d) => { if (this.phase === 'lobby') { this.applySettings(d); this.broadcast(); } }));
    socket.on('bot', host((d) => {
      if (this.phase !== 'lobby') return;
      if (d.add && this.players.length < MAX_PLAYERS) {
        const used = new Set(this.players.map((o) => o.name));
        this.players.push(this.make(BOT_NAMES.find((n) => !used.has(n)) ?? 'Bot', this.freeColor(null), true, '', null));
      } else if (d.remove) { const b = this.players.findLast((o) => o.bot); if (b) this.remove(b.id); }
      this.broadcast();
    }));
    socket.on('kick', host((d) => {
      const o = this.players.find((q) => q.id === d.id && q !== p);
      if (!o || this.phase !== 'lobby') return;
      o.socket?.emit('kicked', 'anfitrion'); o.socket?.leave(this.code); o.socket?.disconnect();
      this.remove(o.id); this.broadcast();
    }));
    socket.on('start', host((d) => { if (this.phase === 'lobby') this.startMatch(!!d.force); }));
    socket.on('next', host(() => { if (this.phase === 'results') this.advance(); }));
    socket.on('lobby', host(() => this.toLobby()));
    socket.on('leave', () => { this.remove(p.id); p.socket = null; socket.leave(this.code); this.broadcast(); });
    socket.on('disconnect', () => this.disconnect(p, socket));
  }

  /** Enlaza un móvil como mando del jugador que tiene esa clave. */
  pair(socket: Socket, key: string) {
    const p = this.humans.find((o) => o.screen && o.padKey === key);
    if (!p) return null;
    if (p.padSocket && p.padSocket !== socket) { p.padSocket.emit('unpaired'); p.padSocket.disconnect(); }
    p.padSocket = socket; p.pad = true; p.sensor = 'none';
    socket.on('in', (d: unknown) => {
      if (!Array.isArray(d) || p.padSocket !== socket) return;
      const i = p.input; i.x = clamp(num(d[0]), -1, 1); i.y = clamp(num(d[1]), -1, 1); i.roll = clamp(num(d[2]), -1.6, 1.6);
      p.socket?.volatile.emit('pin', [i.x, i.y, i.roll]);
    });
    socket.on('press', (d: unknown) => { if (Array.isArray(d) && ['r1', 'l1', 'l2', 'shake', 'menu'].includes(d[0])) p.socket?.emit('press', [d[0], d[1] ? 1 : 0]); });
    socket.on('sensor', (s: unknown) => { if ((s === 'gyro' || s === 'none' || s === 'sim') && p.padSocket === socket) { p.sensor = s; this.broadcast(); } });
    socket.on('disconnect', () => { if (p.padSocket !== socket) return; p.padSocket = null; p.pad = false; p.sensor = 'none'; p.input.x = p.input.y = p.input.roll = 0; this.broadcast(); });
    this.broadcast();
    return p;
  }

  private applySettings(d: any) {
    const s = this.settings;
    const modes: ModeId[] = ['quick', 'championship', 'ffa', 'teams', 'coop', 'survival', 'custom'];
    if (modes.includes(d.mode)) s.mode = d.mode;
    if (d.gameId === null || this.unlocked.includes(d.gameId)) s.gameId = d.gameId;
    if (d.options && typeof d.options === 'object') for (const [id, v] of Object.entries(d.options).slice(0, 20)) { const o = this.games.get(id)?.meta.option; if (!o) continue; if (v === null) { const { [id]: _, ...rest } = s.options; s.options = rest; } else if (o.values.some((x) => x.id === v)) s.options = { ...s.options, [id]: v as string }; }
    if (['ffa', 'teams', 'coop', 'survival'].includes(d.ruleset)) s.ruleset = d.ruleset;
    if (d.duration !== undefined) s.duration = clamp(Math.round(num(d.duration, 120) / 30) * 30, 60, 300);
    if (d.rounds !== undefined) s.rounds = clamp(Math.round(num(d.rounds, 3)), 2, 8);
    if ([1, 2, 3].includes(d.difficulty)) s.difficulty = d.difficulty;
    // Mantener siempre una combinación posible.
    const g = s.gameId ? this.games.get(s.gameId)!.meta : null;
    if (s.mode === 'custom' && g && !g.rulesets.includes(s.ruleset)) s.ruleset = g.defaultRuleset;
    if (g && isRuleset(s.mode) && !g.rulesets.includes(s.mode)) s.gameId = null;
  }

  /* ---------- partida ---------- */

  private options(rs?: Ruleset) {
    const out: { gameId: string; ruleset: Ruleset }[] = [];
    const open = this.unlocked;
    for (const { meta } of this.games.values()) if (open.includes(meta.id))
      for (const r of meta.rulesets) if ((!rs || r === rs) && this.players.length >= this.need(meta.minPlayers, r)) out.push({ gameId: meta.id, ruleset: r });
    return out;
  }
  private need(min: number, r: Ruleset) { return r === 'coop' ? min : Math.max(min, 2); }

  private startMatch(force: boolean) {
    const fail = (m: string) => this.sockets((s) => s.id === this.socketOf(this.hostId)?.id && s.emit('toast', m));
    if (!force && this.active.some((p) => p.sensor === 'none')) return fail('Falta gente por calibrar su mando');
    const s = this.settings;
    // Quien se fue del todo no ocupa plaza en la partida nueva.
    for (const p of this.humans) if (!p.connected) this.remove(p.id);
    const wanted = isRuleset(s.mode) ? s.mode : s.mode === 'custom' ? s.ruleset : undefined;
    let pool = this.options(wanted);
    if (s.gameId && s.mode !== 'championship') pool = pool.filter((o) => o.gameId === s.gameId);
    if (!pool.length) return fail('Hacen falta al menos 2 jugadores. Invita a alguien o añade un bot.');
    if (s.mode === 'championship') {
      // Alterna minijuegos y, dentro de cada uno, sus reglas.
      const by = new Map<string, typeof pool>();
      for (const o of shuffle(pool)) by.set(o.gameId, [...(by.get(o.gameId) ?? []), o]);
      const ids = shuffle([...by.keys()]);
      this.plan = Array.from({ length: s.rounds }, (_, i) => {
        const l = by.get(ids[i % ids.length])!;
        return l[Math.floor(i / ids.length) % l.length];
      });
    } else {
      const def = pool.filter((o) => this.games.get(o.gameId)!.meta.defaultRuleset === o.ruleset);
      this.plan = [pick(!wanted && def.length ? def : pool)];
    }
    if (pool.some((o) => o.ruleset === 'teams')) this.balanceTeams();
    this.standings = this.players.map((p) => ({ id: p.id, points: 0, gained: 0, wins: 0 }));
    this.beginRound(0);
  }

  private balanceTeams() {
    for (;;) {
      const a = this.players.filter((p) => p.team === 0), b = this.players.filter((p) => p.team === 1);
      if (Math.abs(a.length - b.length) < 2) return;
      const big = a.length > b.length ? a : b;
      const m = big.findLast((p) => p.bot) ?? big[big.length - 1];
      m.team = m.team === 0 ? 1 : 0;
    }
  }

  private beginRound(i: number) {
    this.dropGame();
    const { gameId, ruleset } = this.plan[i];
    const g = this.games.get(gameId)!;
    const duration = this.settings.mode === 'custom' ? this.settings.duration : g.meta.duration;
    this.round = { index: i, total: this.plan.length, gameId, ruleset, duration };
    this.result = null; this.elapsed = 0;
    for (const p of this.players) p.loaded = p.bot;
    this.game = g.create();
    this.game.init({
      players: [...this.players], ruleset, duration, difficulty: this.settings.difficulty, option: this.settings.options[gameId],
      emit: (type, data) => this.io.to(this.code).emit('ev', type, data),
    });
    this.game.prepare();
    for (const p of this.players) if (!p.connected) this.game.presence(p.id, false);
    this.setPhase('intro', T.introMax);
  }

  private setPhase(p: Phase, ms = 0) {
    this.phase = p; this.phaseStart = Date.now(); this.phaseEnd = ms ? Date.now() + ms : 0; this.last = Date.now();
    this.broadcast();
  }

  private endRound() {
    const r = (this.result = this.game!.finish());
    const coop = this.round!.ruleset === 'coop';
    for (const s of this.standings) {
      const row = r.ranking.find((x) => x.id === s.id);
      s.gained = !row ? 0 : coop ? (r.stars ?? 0) * 3 + (row.place === 1 && row.score > 0 ? 1 : 0) : PLACE_POINTS[row.place - 1] ?? 1;
      s.points += s.gained;
      if (row?.place === 1 && !coop) s.wins++;
    }
    this.standings.sort((a, b) => b.points - a.points || b.wins - a.wins);
    this.setPhase('outro', T.outro);
  }

  private advance() {
    this.dropGame();
    const n = (this.round?.index ?? 0) + 1;
    if (n < this.plan.length) this.beginRound(n);
    else if (this.plan.length > 1) this.setPhase('final');
    else this.toLobby();
  }

  private toLobby() {
    this.dropGame();
    this.round = null; this.result = null;
    this.setPhase('lobby');
  }

  private dropGame() { this.game?.dispose(); this.game = null; }

  private tick() {
    const now = Date.now();
    this.tickN++;
    if (this.active.length) this.emptySince = 0; else if (!this.emptySince) this.emptySince = now;
    switch (this.phase) {
      case 'lobby': {
        const gone = this.humans.filter((p) => !p.connected && now - p.goneAt > LOBBY_GRACE);
        if (gone.length) { gone.forEach((p) => this.remove(p.id)); this.broadcast(); }
        if (this.tickN % 2 === 0) {
          const l = this.active.filter((p) => p.sensor !== 'none').map((p) => [p.id, round2(p.input.x), round2(p.input.y), round2(p.input.roll)]);
          if (l.length) this.io.to(this.code).volatile.emit('ptr', l);
        }
        break;
      }
      case 'intro':
        if (now > this.phaseEnd || (now - this.phaseStart > T.introMin && this.active.every((p) => p.loaded))) this.setPhase('countdown', T.countdown);
        break;
      case 'countdown':
        this.snap();
        if (now > this.phaseEnd) { this.game!.start(); this.setPhase('playing', this.round!.duration * 1000); }
        break;
      case 'playing': {
        // Si no queda nadie mirando, la partida espera.
        if (!this.active.length) { this.last = now; this.phaseEnd += TICK; break; }
        const dt = Math.min(0.1, (now - this.last) / 1000);
        this.last = now; this.elapsed += dt;
        this.game!.update(dt, this.elapsed);
        this.snap();
        if (this.elapsed >= this.round!.duration || this.game!.isOver()) this.endRound();
        break;
      }
      case 'outro':
        this.snap();
        if (now > this.phaseEnd) this.setPhase('results', T.results);
        break;
      case 'results':
        if (now > this.phaseEnd && this.active.length) this.advance();
        break;
    }
  }

  private snap() {
    if (this.tickN % 3 === 2) return; // 20 Hz
    this.io.to(this.code).volatile.emit('s', this.game!.snapshot(), Math.max(0, round2((this.round?.duration ?? 0) - this.elapsed)));
  }

  /* ---------- salida ---------- */

  private socketOf(id: string) { return this.players.find((p) => p.id === id)?.socket ?? null; }
  private sockets(fn: (s: Socket) => void) { for (const p of this.players) if (p.socket) fn(p.socket); }

  state(): RoomState {
    return {
      code: this.code, hostId: this.hostId, phase: this.phase, settings: this.settings, unlocked: this.unlocked, round: this.round, result: this.result,
      standings: this.standings, phaseLeft: this.phaseEnd ? Math.max(0, this.phaseEnd - Date.now()) : 0,
      players: this.players.map(({ id, name, color, look, team, bot, connected, sensor, screen, pad }) => ({ id, name, color, look, team, bot, connected, sensor, screen, pad })),
    };
  }
  broadcast() { this.io.to(this.code).emit('room', this.state()); }
  dispose() { clearInterval(this.timer); this.dropGame(); }
}

const toOwned = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 40).map((x) => x.slice(0, 30)) : []);
const toLook = (v: unknown) => Math.abs(Math.floor(num(v))) % 10000;
const isRuleset = (m: string): m is Ruleset => m === 'ffa' || m === 'teams' || m === 'coop' || m === 'survival';
function shuffle<T>(a: T[]) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
