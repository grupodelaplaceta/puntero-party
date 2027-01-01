/**
 * Prueba de extremo a extremo con 3 móviles emulados en Chromium. Cada uno recibe eventos reales de orientación.
 *   npm run build && npm run test:e2e        (CHROME=/ruta/a/chrome si Playwright no tiene navegador)
 */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createApp } from '../src/server/index.ts';
import { launch, Phone } from './phones.ts';

const out = process.env.SHOTS ?? 'test-results'; mkdirSync(out, { recursive: true });
async function main() {
  const app = await createApp(0), url = `http://localhost:${app.port}`, b = await launch(), ok = (m: string) => console.log('  ✓', m);
  const shot = (p: Phone, n: string) => p.page.screenshot({ path: `${out}/${n}.png` }), name = (p: Phone, n: string) => p.page.getByPlaceholder('Cómo te llaman').fill(n);
  const a = await Phone.open(b, url); await name(a, 'Lucía'); await a.tap('Crear sala'); await a.page.waitForSelector('.lobby');
  const room = [...app.rooms.values()][0], me = (n: string) => room.players.find((p) => p.name === n)!;
  const m = await Phone.open(b, `${url}/?sala=${room.code}`, { width: 375, height: 560 }, 70), n = await Phone.open(b, `${url}/?sala=${room.code}`, { width: 412, height: 840 }, 15);
  for (const [p, q] of [[m, 'Marcos'], [n, 'Nora']] as const) { await name(p, q); await p.tap('Entrar'); await p.page.waitForSelector('.lobby'); }
  ok('tres móviles en la sala (creación, enlace con código)');

  for (const p of [a, m, n]) await p.calibrate();
  // Cada uno sujeta el móvil con una inclinación distinta (40°, 70° y 15°): el mismo gesto debe dar el mismo puntero.
  for (const p of [a, m, n]) await p.sweep(12, -5); await a.page.waitForTimeout(600);
  for (const q of ['Lucía', 'Marcos', 'Nora']) { const i = me(q).input; assert.ok(Math.abs(i.x - 0.5) < 0.05 && Math.abs(i.y + 0.35) < 0.06, `${q}: ${i.x}, ${i.y}`); }
  ok('mismo gesto = mismo puntero, sea cual sea la postura'); await shot(a, 'calentamiento');
  await a.sweep(0, 0, 30); await a.page.waitForTimeout(500); assert.ok(Math.abs(me('Lucía').input.roll - 0.52) < 0.05 && Math.abs(me('Lucía').input.x) < 0.05); ok('girar como un volante no mueve el puntero');
  await a.point(0, 0); await a.page.waitForTimeout(300); const jit: number[] = []; for (let i = 0; i < 30; i++) { await a.point((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3); await a.page.waitForTimeout(16); jit.push(me('Lucía').input.x); } assert.ok(Math.max(...jit.map(Math.abs)) < 0.012, `temblor ${Math.max(...jit.map(Math.abs))}`); ok('el temblor de la mano se filtra');
  for (const p of [a, m, n]) await p.tap(p === a && (await p.page.getByText('Listo', { exact: true }).count()) ? 'Listo' : 'Saltar');
  await a.tap('Campeonato'); await a.tap('Añadir bot'); await a.page.waitForTimeout(300); await shot(a, 'sala'); await shot(m, 'sala-invitado');

  await a.tap('Empezar'); const seen = new Set<string>();
  for (let r = 0; r < 3; r++) {
    await a.page.waitForFunction(() => !!document.querySelector('.play canvas') && !document.querySelector('.intro, .count, .results'), null, { timeout: 60000 });
    const g = `${room.round!.gameId}-${room.round!.ruleset}`; seen.add(room.round!.gameId);
    await a.sweep(-8, 5); await a.page.waitForTimeout(1500); await a.page.locator('.pad.big').tap(); await a.page.waitForTimeout(700); await shot(a, `${r}-${g}-lucia`); await shot(m, `${r}-${g}-marcos`);
    if (r === 0) {
      await n.page.reload(); await n.page.waitForSelector('text=Recupera tu mando'); const t = n.tap('Activar y centrar'); for (let i = 0; i < 16; i++) { await n.point((i % 2) * 0.4, 0); await n.page.waitForTimeout(60); } await t;
      await n.page.waitForFunction(() => !document.body.textContent!.includes('Recupera tu mando')); assert.equal(room.players.length, 4); assert.equal(me('Nora').sensor, 'gyro'); ok('recargar en plena partida devuelve a la misma plaza');
      await a.page.setViewportSize({ width: 844, height: 390 }); await a.page.waitForTimeout(900); await shot(a, `${r}-${g}-horizontal`); await a.page.setViewportSize({ width: 390, height: 780 });
    }
    room.elapsed = 9999; await a.page.waitForSelector('.results', { timeout: 20000 }); await a.page.waitForTimeout(900); await shot(a, `${r}-resultado`);
    if (r === 1) { await a.tap('Ver general'); await a.page.waitForTimeout(700); await shot(a, 'general'); }
    await a.page.locator('.results .btn.hot').tap();
  }
  assert.equal(seen.size, 3); await a.page.waitForSelector('.podium'); await a.page.waitForTimeout(1800); await shot(a, 'podio'); ok('campeonato de 3 pruebas con tres juegos distintos, hasta el podio');
  await a.tap('Volver a la sala'); await a.page.waitForSelector('.lobby'); await a.page.getByLabel('Ajustes').tap(); await a.page.waitForTimeout(300); await shot(a, 'ajustes');
  for (const p of [a, m, n]) assert.deepEqual(p.errors, []); ok('ningún error en consola');
  await b.close(); await app.close();
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
