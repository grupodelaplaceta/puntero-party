/** Un ordenador de pantalla con su móvil de mando, y otra persona que juega solo con el móvil, en la misma sala. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import type { Page } from 'playwright';
import { createApp } from '../src/server/index.ts';
import { launch, OWNED, Phone } from './phones.ts';

const out = process.env.SHOTS ?? 'test-results'; mkdirSync(out, { recursive: true });
const ok = (m: string) => console.log('  ✓', m), wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function main() {
  const app = await createApp(0), url = `http://localhost:${app.port}`, b = await launch(), errs: string[] = [];
  const ctx = await b.newContext({ viewport: { width: 1440, height: 810 } }), pc = await ctx.newPage(); pc.on('pageerror', (e) => errs.push(String(e))); pc.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  const shot = (p: Page, n: string) => p.screenshot({ path: `${out}/pc-${n}.png` });
  await pc.addInitScript(OWNED); await pc.goto(url); await wait(500); await shot(pc, 'inicio'); await pc.getByPlaceholder('Cómo te llaman').fill('Lucía'); await pc.getByText('Crear sala').click(); await pc.waitForSelector('.pair-qr svg'); await wait(600); await shot(pc, 'enlazar');
  const room = [...app.rooms.values()][0], me = room.players[0]; assert.ok(me.screen && !me.pad);

  const pad = await Phone.open(b, `${url}/?sala=${room.code}&mando=${me.padKey}`); await pad.page.getByText('Lucía, este es tu mando').waitFor(); assert.equal(room.players.length, 1, 'el mando no es otro jugador');
  await pad.arm(); await pc.waitForFunction(() => !document.querySelector('.pair') && !!document.querySelector('.cursor')); ok('el móvil se enlaza como mando y el PC muestra la mira');
  const m = await Phone.open(b, `${url}/?sala=${room.code}`); await m.page.getByPlaceholder('Cómo te llaman').fill('Marcos'); await m.tap('Entrar'); await m.page.waitForSelector('.lobby'); await m.calibrate(); await m.tap('Saltar');
  await pc.getByText('2 de 8 jugadores').waitFor(); ok('otra persona entra con su móvil a la misma sala');

  /** Lleva la mira a un elemento girando el móvil, como haría una persona. */
  const aim = async (hand: Phone, screen: Page, text: string) => { for (let k = 0; k < 4; k++) { const r = (await screen.getByText(text, { exact: true }).first().boundingBox())!, v = screen.viewportSize()!; await hand.sweep((((r.x + r.width / 2) / v.width) * 2 - 1) * 24, (1 - ((r.y + r.height / 2) / v.height) * 2) * 14.4); await hand.page.waitForTimeout(350); if (await screen.evaluate((t) => document.querySelector('.hov')?.textContent?.includes(t), text)) return; } throw new Error(`no llego a ${text}`); };
  await aim(pad, pc, 'Todos contra todos'); await pad.tap('Pulsar'); await wait(300); assert.equal(room.settings.mode, 'ffa');
  await pc.getByText('Tren de Hojalata').first().scrollIntoViewIfNeeded(); await aim(pad, pc, 'Tren de Hojalata'); await pad.tap('Pulsar'); await pc.waitForSelector('.detail'); await wait(500); await shot(pc, 'ficha'); await aim(pad, pc, 'Jugar a este'); await pad.tap('Pulsar'); await wait(400); assert.equal(room.settings.gameId, 'hojalata'); await shot(pc, 'sala'); ok('se elige modo y juego apuntando al PC');
  await aim(m, m.page, 'Calentar'); await shot(m.page, 'movil-puntero'); await m.page.locator('.press').tap(); await m.page.getByText('Este es mi centro').tap(); await m.page.waitForSelector('.calib canvas'); await wait(500); await m.tap('Saltar'); ok('los menús del móvil también van con el puntero');

  await aim(pad, pc, 'Empezar'); await pad.tap('Pulsar'); await pc.waitForFunction(() => !!document.querySelector('.play canvas') && !document.querySelector('.intro, .count'), null, { timeout: 60000 });
  await pad.page.getByText('Dispara', { exact: true }).waitFor(); await pad.sweep(6, 3); await wait(700); const g = (room as any).game.guns[0]; assert.ok(g.dx > 0.1 && g.dy > 0.05, `la mira llega al servidor (${g.dx}, ${g.dy})`);
  await pad.tap('Dispara'); await wait(500); assert.ok(g.shots >= 1); await shot(pc, 'juego'); await shot(pad.page, 'mando'); await shot(m.page, 'movil-juego'); ok('el botón del móvil dispara en el PC');
  await m.tap('Menú'); await m.page.waitForSelector('.quit'); await m.page.waitForTimeout(300); await shot(m.page, 'menu'); await m.tap('Salir de la partida'); await m.tap('Toca otra vez para salir'); await m.page.getByText('Entrar', { exact: true }).waitFor(); await wait(300); assert.equal(room.players.length, 1); assert.equal(room.phase, 'playing'); ok('se puede salir de la partida y los demás siguen');
  await pad.tap('Menú'); await pc.waitForSelector('.quit'); await wait(300); await shot(pc, 'menu'); await pad.tap('Menú'); await pc.waitForFunction(() => !document.querySelector('.quit')); ok('el menú del PC se abre desde el móvil');
  await pad.page.close(); await pc.waitForSelector('.pair'); ok('si el mando se cae, el PC enseña otra vez el QR');
  const pad2 = await Phone.open(b, `${url}/?sala=${room.code}&mando=${me.padKey}`); await pad2.page.getByText('Lucía, este es tu mando').waitFor(); await pad2.arm(); await pc.waitForFunction(() => !document.querySelector('.pair')); assert.equal(room.phase, 'playing'); ok('y al volver a enlazarlo la partida sigue');
  const bad = await Phone.open(b, `${url}/?sala=${room.code}&mando=falsa`); await bad.page.getByText('Mando sin enlazar').waitFor(); ok('una clave falsa no enlaza');
  room.elapsed = 9999; await pc.waitForSelector('.results', { timeout: 20000 }); await wait(900); await shot(pc, 'resultado'); assert.deepEqual([...errs, ...m.errors, ...pad2.errors], []); ok('ningún error en consola');
  await b.close(); await app.close();
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
