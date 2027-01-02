/**
 * Graba partidas de bots para las miniaturas y los tráilers. Todo va a cámara lenta (reloj dividido por S) y ffmpeg lo devuelve a su
 * velocidad: así sale fluido aunque el ordenador no llegue a tiempo real.
 *   npm run build && npx tsx tools/trailers.ts [juego…]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { T } from '../src/server/room.ts';
import { TAN } from '../src/games/hojalata/track.ts';

const S = Number(process.env.SLOW ?? 3), W = 640, H = 360, FF = process.env.FFMPEG ?? 'ffmpeg', OUT = 'public/media', TMP = process.env.TMPV ?? '/tmp/trailers';
const real = Date.now.bind(Date), zero = real(); Date.now = () => zero + (real() - zero) / S;
const { createApp } = await import('../src/server/index.ts');
Object.assign(T, { introMin: 200, introMax: 9000, countdown: 200 });
const clamp = (v: number) => Math.max(-1, Math.min(1, v)), wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const man = (g: any): [number, number, number] => [clamp(g.men[0].x / 400 - 1), clamp(1 - g.men[0].y / 225), 0];
const flat = (rules: string, bots: number, score: Record<string, number>, secs = 32, diff = 3) => ({ rules, bots, secs, from: 0, diff, score, aim: man });
/** Qué se busca en cada juego: reglas, bots, segundos, punto de partida y peso de cada momento. */
const PLAN: Record<string, { rules: string; bots: number; secs: number; from: number; diff: number; score: Record<string, number>; aim(g: any, t: number): [number, number, number] }> = {
  galeones: { rules: 'ffa', bots: 7, secs: 34, from: 0, diff: 3, score: { sink: 9, blast: 8, 'land.ship': 4, shot: 1 }, aim: (g, t) => { const s = g.ships[0], f = g.ships.slice(1).filter((o: any) => o.dead <= 0).sort((a: any, b: any) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0]; let d = Math.atan2(f.x - s.x, f.z - s.z) - s.h; d = Math.atan2(Math.sin(d), Math.cos(d)); return [clamp(-d * 0.45) * 0.8, -0.12 + Math.sin(t) * 0.08, 0]; } },
  voley: { rules: 'teams', bots: 5, secs: 34, from: 0, diff: 3, score: { 'hit.spike': 6, block: 9, point: 5, hit: 1 }, aim: (g) => { const m = g.men[0]; return [clamp(-m.x / 4.8), clamp((4.5 - Math.abs(m.z)) / 3.9), 0]; } },
  hojalata: { rules: 'coop', bots: 3, secs: 40, from: 74, diff: 3, score: { 'kill.4': 30, kill: 2, bomb: 9, dent: 1 }, aim: (g) => { const q = g.guns[0]; return [clamp(q.dx / (TAN * (W / H) * 0.97)), clamp(q.dy / (TAN * 0.94)), 0]; } },
  cocina: { rules: 'coop', bots: 4, secs: 44, from: 0, diff: 3, score: { served: 12, 'do.chop': 1.2, 'do.add': 2, 'do.lift': 3, 'do.plate': 3 }, aim: (g) => { const k = g.cooks[0]; return [(k.x / 800) * 2 - 1, 1 - (k.y / 450) * 2, 0]; } },
  croqueta: flat('ffa', 5, { boom: 12, toss: 2 }), foto: flat('ffa', 5, { flash: 9, push: 2 }), tio: flat('ffa', 4, { caga: 14, got: 1.5, hit: 0.8, look: 4 }, 36), mcdona: flat('ffa', 3, { serve: 10, ok: 1, push: 2 }, 36),
  monstruo: flat('ffa', 4, { burp: 20, eat: 3, bonk: 0.5 }, 40), hero: flat('ffa', 5, { star: 10, hit: 0.5 }, 40), trafico: flat('coop', 3, { crash: 14, 'pass.3': 8, pass: 1, halt: 3 }, 40), aviones: flat('ffa', 5, { down: 9, 'boom.3': 9, 'boom.2': 9, 'boom.1': 7, loop: 1 }),
  reparto: flat('ffa', 4, { deliver: 5, steal: 6, bump: 1 }), ruta: flat('ffa', 4, { bonk: 3, crash: 6, turbo: 9, splat: 9 }),
};

async function shoot(id: string) {
  const p = PLAN[id], app = await createApp(0), dir = `${TMP}/${id}`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: W, height: id === 'cocina' ? 760 : H } }), born = real(), page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  await page.addInitScript(`{ const S=${S}, n=performance.now.bind(performance), t=window.setTimeout.bind(window), r=window.requestAnimationFrame.bind(window); performance.now=()=>n()/S; window.setTimeout=(f,ms,...a)=>t(f,(ms||0)*S,...a); window.requestAnimationFrame=(f)=>r((x)=>f(x/S));
    localStorage.setItem('puntero-party-puks', JSON.stringify({puks:0,owned:${JSON.stringify(Object.keys(PLAN))},day:''}));
    if(!localStorage.getItem('puntero-party')) localStorage.setItem('puntero-party', JSON.stringify({name:'Lola',color:'#ff6fb5',look:57,quality:'alta',sound:0,music:0})); }`);
  await page.goto(`http://localhost:${app.port}/?sim=1`); await page.getByText('Crear sala').click(); await page.waitForSelector('.lobby', { timeout: 60000 });
  await page.addStyleTag({ content: '.deck,.recenter,.corner,.toast,.newvec,.fl-feed,.fl-big,.gl-hurt,.vo-big,.gl-feed,.gl-big,.gl-pops,.vo-feed,.ho-feed,.ck-feed,.ho-stun{display:none!important} .play>.hud .gl-top,.gl-cur{display:none!important}' });
  await cdp.send('Animation.enable'); await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 / S });
  const room = [...app.rooms.values()][0] as any; await page.getByText('Preparar mi mando').click(); await page.getByText('Activar giroscopio').click({ timeout: 60000 }); await page.getByText('Este es mi centro').click({ timeout: 60000 }); await page.waitForSelector('.calib canvas'); await page.getByText('Saltar').click(); await page.waitForSelector('.lobby', { timeout: 60000 });
  const me = room.players[0]; me.owned = Object.keys(PLAN); for (let i = 0; i < p.bots; i++) room.players.push(room.make(['Tuerca', 'Chispa', 'Bujía', 'Pixel', 'Turbina', 'Muelle', 'Clavija'][i], room.freeColor(null), true, '', null));
  room.applySettings({ mode: 'custom', gameId: id, ruleset: p.rules, duration: id === 'hojalata' ? 120 : 180, difficulty: p.diff, options: { hero: '1' } });
  const ev: { t: number; w: number; k: string }[] = [], to = room.io.to.bind(room.io); room.io.to = (c: string) => { const o = to(c); return new Proxy(o, { get: (x, k) => (k === 'emit' ? (n: string, type: string, d: any) => { if (n === 'ev') { const sub = type === 'do' ? d.a : d?.k, full = `${type}.${sub}`, w = p.score[full] ?? p.score[type]; if (w) ev.push({ t: (real() - born) / 1000, w: d?.id === me.id ? w * 1.6 : w, k: full }); } return o.emit(n, type, d); } : Reflect.get(x, k).bind?.(x) ?? Reflect.get(x, k)) }); };
  room.startMatch(true);
  while (!room.game || !['countdown', 'playing'].includes(room.phase)) await wait(50);
  const shots: { f: string; t: number }[] = []; cdp.on('Page.screencastFrame', (e) => { const f = `${dir}/${shots.length}.jpg`; shots.push({ f, t: e.metadata.timestamp! - born / 1000 }); writeFileSync(f, Buffer.from(e.data, 'base64')); cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}); }); await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92 });
  const list = room.game.ships ?? room.game.men ?? room.game.guns ?? room.game.cooks; list[0].p = new Proxy(me, { get: (x, k) => (k === 'bot' ? true : Reflect.get(x, k)) });
  while (room.phase !== 'playing') await wait(50);
  if (p.from) { const g = room.game; for (let t = 0; t < p.from; t += 1 / 30) g.update(1 / 30, t); room.elapsed = p.from; }
  await page.waitForFunction(() => !document.querySelector('.intro, .count, .bloom'), null, { timeout: 90000 }); await wait(1500);
  const start = (real() - born) / 1000, end = real() + p.secs * S * 1000;
  while (real() < end && room.phase === 'playing') { const [x, y] = p.aim(room.game, Date.now() / 1000); await page.mouse.move(((x + 1) / 2) * W, ((1 - y) / 2) * H); await wait(45); }
  const stop = (real() - born) / 1000; await ctx.close(); await b.close(); await app.close();

  // Los cuatro tramos de 3 s con más acción, sin pisarse y en orden.
  const LEN = 3 * S, cuts: number[] = [], all: { t: number; v: number }[] = []; for (let t = start; t < stop - LEN; t += 1) all.push({ t, v: ev.filter((e) => e.t >= t + LEN * 0.15 && e.t < t + LEN * 0.85).reduce((a, e) => a + e.w, 0) });
  for (const c of all.sort((a, b2) => b2.v - a.v)) { if (cuts.every((x) => Math.abs(x - c.t) >= LEN)) cuts.push(c.t); if (cuts.length === 4) break; } cuts.sort((a, b2) => a - b2);
  // Cada fotograma dura lo que tardó en llegar el siguiente, dividido por la cámara lenta.
  let txt = ''; for (const c of cuts) { const l = shots.filter((q) => q.t >= c && q.t < c + LEN); l.forEach((q, k) => { txt += `file '${q.f}'\nduration ${(((l[k + 1]?.t ?? c + LEN) - q.t) / S).toFixed(5)}\n`; }); }
  writeFileSync(`${dir}/lista.txt`, txt);
  execFileSync(FF, ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', `${dir}/lista.txt`, '-vf', `fps=30,${id === 'cocina' ? 'crop=640:360:0:0' : 'scale=640:360'}`, '-c:v', 'libx264', '-profile:v', 'main', '-pix_fmt', 'yuv420p', '-crf', '31', '-maxrate', '900k', '-bufsize', '1800k', '-preset', 'slow', '-movflags', '+faststart', '-an', `${OUT}/${id}.mp4`]);
  console.log('fotogramas', shots.length, 'por segundo de juego', (shots.length / ((stop - start) / S)).toFixed(1));
  console.log(id, 'tramos', cuts.map((c) => ((c - start) / S).toFixed(1)).join(' '), 'momentos', ev.length);
}
for (const id of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PLAN)) await shoot(id);
process.exit();
