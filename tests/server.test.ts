import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { io, type Socket } from 'socket.io-client';
import { createApp } from '../src/server/index.ts';
import { T, type Room } from '../src/server/room.ts';
import type { RoomState } from '../src/shared/types.ts';
import cocina from '../src/games/cocina/server.ts';
import hojalata from '../src/games/hojalata/server.ts';
import { dirTo, pos } from '../src/games/hojalata/track.ts';
import voley from '../src/games/voley/server.ts';
import galeones from '../src/games/galeones/server.ts';
import { intent, STATIONS, H, W } from '../src/games/cocina/kitchen.ts';

Object.assign(T, { introMin: 20, introMax: 400, countdown: 80, outro: 60 });
let app: Awaited<ReturnType<typeof createApp>>; const open: Socket[] = [];
before(async () => { app = await createApp(0); });
after(async () => { open.forEach((s) => s.disconnect()); await app.close(); });

class Client {
  s: Socket; state!: RoomState; id = ''; snaps: any[] = []; events: [string, any][] = [];
  constructor(readonly token = Math.random().toString(36).slice(2).padEnd(12, 'x')) { this.s = io(`http://localhost:${app.port}`, { transports: ['websocket'], forceNew: true }); open.push(this.s); this.s.on('room', (r) => { this.state = r; }); this.s.on('s', (x) => this.snaps.push(x)); this.s.on('ev', (t, d) => this.events.push([t, d])); }
  async enter(d: object): Promise<any> { const r = await this.s.timeout(2000).emitWithAck('enter', { token: this.token, name: 'Ana', owned: ['voley', 'hojalata'], ...d }); if (r.id) { this.id = r.id; this.state = r.state; } return r; }
  async until(f: (r: RoomState) => unknown, ms = 4000) { const t = Date.now(); while (!(this.state && f(this.state))) { if (Date.now() - t > ms) throw new Error(`sin llegar: fase ${this.state?.phase}`); await new Promise((r) => setTimeout(r, 10)); } return this.state; }
}
const room = (c: Client) => app.rooms.get(c.state.code) as Room;
async function party(n: number) { const a = new Client(); await a.enter({ create: true, name: 'P0' }); const l = [a]; for (let i = 1; i < n; i++) { const c = new Client(); await c.enter({ code: a.state.code, name: `P${i}` }); l.push(c); } l.forEach((c) => { c.s.emit('sensor', 'gyro'); c.s.on('room', (r: RoomState) => r.phase === 'intro' && c.s.emit('loaded')); }); await a.until((r) => r.players.every((p) => p.sensor === 'gyro')); return l; }

test('entran 8, el noveno no; cada uno con un color distinto', async () => {
  const l = await party(8); assert.equal(new Set(l[0].state.players.map((p) => p.color)).size, 8);
  const x = new Client(); assert.match((await x.enter({ code: l[0].state.code })).error, /completa/);
  assert.match((await x.enter({ code: 'AAAA' })).error, /No hay/);
});

test('un bot cede su sitio a una persona', async () => {
  const [a] = await party(1); for (let i = 0; i < 9; i++) a.s.emit('bot', { add: true }); await a.until((r) => r.players.length === 8);
  const b = new Client(); assert.ok((await b.enter({ code: a.state.code })).id); await a.until((r) => r.players.filter((p) => !p.bot).length === 2); assert.equal(a.state.players.length, 8);
});

test('solo manda el anfitrión; al irse, pasa el testigo', async () => {
  const [a, b] = await party(2); b.s.emit('settings', { mode: 'teams' }); b.s.emit('start', {}); await new Promise((r) => setTimeout(r, 80)); assert.equal(a.state.phase, 'lobby'); assert.equal(a.state.settings.mode, 'quick');
  a.s.disconnect(); await b.until((r) => r.hostId === b.id);
});

test('no se empieza con mandos sin calibrar', async () => {
  const a = new Client(); await a.enter({ create: true }); let msg = ''; a.s.on('toast', (m) => { msg = m; }); a.s.emit('start', {}); await new Promise((r) => setTimeout(r, 80)); assert.match(msg, /calibrar/); assert.equal(a.state.phase, 'lobby');
});

test('puntero, disparo, corte de red y vuelta a la misma plaza en plena batalla', async () => {
  const [a, b] = await party(2); a.s.emit('settings', { mode: 'ffa', gameId: 'galeones' }); a.s.emit('start', {}); await a.until((r) => r.phase === 'playing');
  const ship = (c: Client, id: string) => c.snaps.at(-1).s.find((r: any[]) => r[0] === id); await new Promise((r) => setTimeout(r, 150));
  const h0 = ship(a, a.id)[3]; const iv = setInterval(() => a.s.emit('in', [0.2, 0, 0.6, 10, 12]), 30); await new Promise((r) => setTimeout(r, 900));
  const turned = Math.atan2(Math.sin(ship(a, a.id)[3] - h0), Math.cos(ship(a, a.id)[3] - h0)); assert.ok(turned < -0.15, `volante a la derecha = estribor (${turned})`);
  assert.deepEqual(ship(b, a.id).slice(11), [10, 12], 'el otro móvil ve su mira');
  for (let i = 0; i < 10; i++) a.s.emit('act', 'fire', [10, 12]); await new Promise((r) => setTimeout(r, 200)); clearInterval(iv);
  assert.equal(b.events.filter(([t]) => t === 'shot').length, 1, 'la recarga la decide el servidor');
  a.s.emit('act', 'fire', 'basura'); a.s.emit('act', { x: 1 }); a.s.emit('in', [NaN, 'x', 1e99]); a.s.emit('act', 'nada', null);
  b.s.disconnect(); await a.until((r) => r.players.some((p) => p.id === b.id && !p.connected));
  const again = new Client(b.token); const r = await again.enter({ code: a.state.code, resume: true }); assert.equal(r.id, b.id); await a.until((s) => s.players.every((p) => p.connected)); assert.equal(a.state.phase, 'playing');
  const late = new Client(); assert.match((await late.enter({ code: a.state.code })).error, /en marcha/);
});

test('campeonato de 4 pruebas: alterna juegos, acumula puntos y llega al podio', async () => {
  const l = await party(3), a = l[0]; a.s.emit('settings', { mode: 'championship', rounds: 4 }); a.s.emit('start', {}); const seen: string[] = []; const sum = new Map<string, number>();
  for (let i = 0; i < 4; i++) {
    await a.until((r) => r.phase === 'playing' && r.round!.index === i); seen.push(`${a.state.round!.gameId}/${a.state.round!.ruleset}`); room(a).elapsed = 999;
    await a.until((r) => r.phase === 'results'); assert.equal(a.state.result!.ranking.length, 3);
    for (const s of a.state.standings) { sum.set(s.id, (sum.get(s.id) ?? 0) + s.gained); assert.equal(s.points, sum.get(s.id)); } a.s.emit('next');
  }
  await a.until((r) => r.phase === 'final'); assert.equal(new Set(seen.map((s) => s.split('/')[0])).size, 4, seen.join());
  a.s.emit('lobby'); await a.until((r) => r.phase === 'lobby');
});

test('salir a media partida: la partida sigue, el anfitrión cambia y se puede volver a entrar en la sala', async () => {
  const [a, b, c] = await party(3); a.s.emit('settings', { mode: 'ffa', gameId: 'hojalata' }); a.s.emit('start', {}); await b.until((r) => r.phase === 'playing');
  a.s.emit('leave'); await b.until((r) => r.players.length === 2 && r.hostId !== a.id); assert.equal(b.state.phase, 'playing'); const h = b.state.hostId === b.id ? b : c, o = h === b ? c : b;
  o.s.emit('lobby'); await new Promise((r) => setTimeout(r, 80)); assert.equal(b.state.phase, 'playing', 'solo el anfitrión la termina para todos'); h.s.emit('lobby'); await o.until((r) => r.phase === 'lobby');
  const again = new Client(a.token); assert.ok((await again.enter({ code: b.state.code })).id);
});

test('juegos de pago: basta con que los tenga el anfitrión', async () => {
  const a = new Client(), b = new Client(); await a.enter({ create: true, owned: [] }); await b.enter({ code: a.state.code }); assert.deepEqual(a.state.unlocked.sort(), ['cocina', 'croqueta', 'foto', 'galeones']);
  a.s.emit('settings', { gameId: 'voley' }); await new Promise((r) => setTimeout(r, 60)); assert.equal(a.state.settings.gameId, null);
  a.s.emit('owned', ['voley']); await a.until((r) => r.unlocked.includes('voley')); a.s.emit('settings', { gameId: 'voley' }); await b.until((r) => r.settings.gameId === 'voley');
  a.s.emit('owned', 'basura'); await b.until((r) => r.settings.gameId === null && !r.unlocked.includes('voley')); a.s.disconnect(); await b.until((r) => r.hostId === b.id && r.unlocked.length === 6);
});

test('el vídeo se sirve a trozos, como pide Safari', async () => {
  const u = `http://localhost:${app.port}/media/galeones.mp4`, r = await fetch(u, { headers: { range: 'bytes=0-1' } }); assert.equal(r.status, 206); assert.match(r.headers.get('content-range')!, /^bytes 0-1\/\d+$/); assert.equal((await r.arrayBuffer()).byteLength, 2); assert.equal((await fetch(u, { headers: { range: 'bytes=999999999-' } })).status, 416);
});

test('partida personalizada respeta reglas y duración', async () => {
  const [a] = await party(2); a.s.emit('settings', { mode: 'custom', gameId: 'galeones', ruleset: 'survival', duration: 97 }); a.s.emit('start', {}); await a.until((r) => r.phase === 'playing');
  assert.deepEqual([a.state.round!.ruleset, a.state.round!.duration], ['survival', 90]);
});

const fake = (n: number, bot = false) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `N${i}`, color: '', look: i, team: (i % 2) as 0 | 1, bot, connected: true, sensor: 'gyro' as const, screen: false, pad: false, input: { x: 0, y: 0, roll: 0, extra: [] as number[] } }));

test('galeones: los aliados no se hieren y la supervivencia acaba con uno a flote', () => {
  const ps = fake(2), ev: any[] = []; ps[1].team = 0; const g = galeones() as any; g.init({ players: ps, ruleset: 'teams', duration: 60, difficulty: 2, emit: (t: string, d: any) => ev.push([t, d]) }); g.prepare();
  Object.assign(g.ships[0], { x: 40, z: -20 }); Object.assign(g.ships[1], { x: 40, z: -5, safe: 0 }); g.ships.forEach((s: any) => { s.sail = false; }); g.isles = [];
  g.action('p0', 'fire', [40, -5]); for (let i = 1; i < 60; i++) g.update(1 / 30, i / 30); assert.equal(g.ships[1].hp, 100);
  g.ships[1].p.team = 1; Object.assign(g.ships[1], { x: 40, z: -5, v: 0 }); g.ships[0].reload = 0; Object.assign(g.ships[0], { x: 40, z: -20, v: 0 }); g.action('p0', 'fire', [40, -5]); for (let i = 1; i < 60; i++) g.update(1 / 30, i / 30); assert.ok(g.ships[1].hp < 100);
  const s = galeones() as any; s.init({ players: fake(5, true), ruleset: 'survival', duration: 150, difficulty: 2, emit() {} }); s.prepare(); let t = 0; while (t < 150 && !s.isOver()) s.update(1 / 30, (t += 1 / 30)); const r = s.finish(); assert.equal(r.ranking.filter((x: any) => x.place === 1).length, 1);
});

test('cocina: una hamburguesa completa de principio a fin, y el fuego', () => {
  const ps = fake(1), ev: [string, any][] = [], g = cocina() as any; g.init({ players: ps, ruleset: 'coop', duration: 180, difficulty: 1, emit: (t: string, d: any) => ev.push([t, d]) }); g.prepare(); g.orders = [{ id: 1, r: 2, left: 90, total: 95 }]; g.nextOrder = 999;
  const go = (k: string, i: number, n = 1) => { const s = STATIONS.find((q) => q.k === k && q.i === i)!; ps[0].input.x = (s.x / W) * 2 - 1; ps[0].input.y = 1 - (s.y / H) * 2; while (n--) g.action('p0', 'use'); }, wait = (s: number) => { for (let i = 0; i < s * 30; i++) g.update(1 / 30, 1); };
  go('crate', 4); go('plate', 0); assert.equal(ev.at(-1)![0], 'no', 'carne cruda no se emplata'); go('pan', 0); wait(3); go('pan', 0); assert.equal(g.cooks[0].hand, ''); wait(4); go('pan', 0); assert.equal(g.cooks[0].hand, 'Ck'); go('plate', 0);
  go('crate', 2); go('board', 1, 6); assert.equal(g.boards[1].item, 'Lc'); go('board', 1); go('plate', 0); go('crate', 0); go('plate', 0); go('plate', 0); assert.match(g.cooks[0].hand, /^#/); go('pass', 0);
  assert.ok(g.snapshot().s >= 30); assert.equal(ev.filter((e) => e[0] === 'served').length, 1);
  go('crate', 4); go('pan', 2); wait(16); assert.ok(g.pans[2].fire > 0); for (let i = 0; i < 6; i++) g.action('p0', 'shake'); assert.equal(g.pans[2].fire, 0);
  assert.equal(intent(g, undefined, '').act, null); wait(150); g.orders = [1, 2, 3, 4, 5].map((id) => ({ id, r: 0, left: 0.01, total: 60 })); g.update(0.1, 2); assert.ok(g.isOver()); assert.equal(g.finish().won, false);
});

test('vóley: apuntar mueve al jugador, el remate va adonde inclinas y el punto sube', () => {
  const ps = fake(2), ev: [string, any][] = [], g = voley() as any; g.init({ players: ps, ruleset: 'teams', duration: 180, difficulty: 2, emit: (t: string, d: any) => ev.push([t, structuredClone(d)]) }); g.prepare(); g.serving = 0; g.turn = [0, 0]; g.toServe();
  const run = (s: number) => { for (let i = 0; i < s * 30; i++) g.update(1 / 30); };
  run(1); assert.equal(g.st, 0, 'espera al saque'); ps[0].input.roll = 0.45; g.action('p0', 'hit'); run(0.1); assert.equal(g.st, 1); assert.ok(g.lx < -2, `a la derecha de quien saca (${g.lx})`); assert.ok(g.lz > 0);
  ps[1].input.x = 1; ps[1].input.y = -0.5; run(0.9); assert.ok(g.men[1].x > 2, `el equipo de enfrente mira al revés (${g.men[1].x})`);
  run(3); assert.deepEqual(g.score, [1, 0]); assert.equal(ev.filter((e) => e[0] === 'point').length, 1); g.score = [15, 3]; assert.ok(g.isOver()); assert.equal(g.finish().ranking[0].id, 'p0');
});

test('tren: solo cuenta lo que se ve en la mira, con cargador y cadencia del servidor', () => {
  const ps = fake(1), ev: [string, any][] = [], g = hojalata() as any; g.init({ players: ps, ruleset: 'coop', duration: 120, difficulty: 2, emit: (t: string, d: any) => ev.push([t, d]) }); g.prepare(); g.next = g.special = 999;
  const run = (s: number) => { for (let i = 0; i < Math.round(s * 30); i++) g.update(1 / 30, (now += 1 / 30)); }; let now = 0; const f = g.spawn(0); run(3);
  const at = () => dirTo(pos(f.k, f.s, now - f.t0)); const [x, y] = at(); g.action('p0', 'fire', [x + 0.5, y, now]); assert.equal(g.foes.length, 1); g.action('p0', 'fire', [x, y, now]); assert.equal(f.hp, 1, 'cadencia'); run(0.2); g.action('p0', 'fire', [...at(), now]); assert.equal(f.hp, 0); assert.equal(g.guns[0].pts, 10);
  for (let i = 0; i < 20; i++) { run(0.14); g.action('p0', 'fire', [0, 0.4, now]); } assert.ok(ev.filter((e) => e[0] === 'shot').length <= 15, 'hay que recargar'); g.action('p0', 'fire', ['x', null, Infinity]); g.action('p0', 'bomb', 7);
  g.spawn(1); run(11); assert.ok(g.hp < 100); g.hp = 0; assert.ok(g.isOver()); assert.equal(g.finish().stars, 0);
});

test('la canción la elige el anfitrión y llega al juego; lo inválido se ignora', async () => {
  const [a] = await party(2); a.s.emit('settings', { mode: 'ffa', options: { hero: '6', voley: 'x', nada: '1' } }); await a.until((r) => r.settings.options.hero === '6'); assert.deepEqual(a.state.settings.options, { hero: '6' });
  a.s.emit('settings', { options: { hero: '999' } }); a.s.emit('owned', ['hero']); await a.until((r) => r.unlocked.includes('hero')); a.s.emit('settings', { gameId: 'hero' }); a.s.emit('start', {}); await a.until((r) => r.phase === 'playing'); assert.equal((app.rooms.get(a.state.code) as any).game.k, 6);
  a.s.emit('leave'); 
});
