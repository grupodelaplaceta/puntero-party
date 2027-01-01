/** Navegadores que ponen pegas a los sensores. Se imita su comportamiento antes de cargar la página. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createApp } from '../src/server/index.ts';
import { launch, Phone } from './phones.ts';
const out = process.env.SHOTS ?? 'test-results'; mkdirSync(out, { recursive: true });
const ok = (m: string) => console.log('  ✓', m), ANDROID = 'Mozilla/5.0 (Linux; Android 15; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
async function main() {
  const app = await createApp(0), b = await launch(), url = `http://localhost:${app.port}`;
  const open = async (init: string, ua = ANDROID) => { const p = await Phone.open(b, url, undefined, 40, { init, userAgent: ua }); await p.page.getByPlaceholder('Cómo te llaman').fill('Ana'); await p.tap('Crear sala'); await p.page.waitForSelector('.lobby'); await p.tap('Preparar mi mando'); await p.page.waitForFunction(() => !!document.querySelector('.calib') && !document.querySelector('.bloom')); return p; };
  const QUIET = `delete window.RelativeOrientationSensor;`;

  let p = await open(QUIET + `window.orden = []; DeviceOrientationEvent.requestPermission = async () => { orden.push('permiso'); if (!navigator.userActivation.isActive) throw new DOMException('', 'NotAllowedError'); return 'granted'; }; const f = Element.prototype.requestFullscreen; Element.prototype.requestFullscreen = function (o) { orden.push('completa'); return f.call(this, o); };`);
  await p.arm(); assert.deepEqual(await p.page.evaluate(() => (window as any).orden), ['permiso', 'completa']); ok('el permiso se pide antes que la pantalla completa');

  p = await open(QUIET + `DeviceOrientationEvent.requestPermission = async () => { throw new DOMException('', 'NotAllowedError'); };`);
  await p.arm(); ok('si Android rechaza la petición pero el sensor funciona, se juega igual');

  p = await open(QUIET); const t = p.tap('Activar giroscopio'); await p.page.waitForTimeout(200); await p.point(1, 1); await t; await p.page.getByText('Busca tu postura').waitFor(); ok('con el móvil quieto basta una lectura');

  const shut = QUIET + `for (const n of ['deviceorientation', 'deviceorientationabsolute', 'devicemotion']) window.addEventListener(n, (e) => e.stopImmediatePropagation(), true);`;
  p = await open(shut + `navigator.brave = { isBrave: async () => true };`); await p.tap('Activar giroscopio'); await p.page.getByText('Brave bloquea el movimiento').waitFor(); await p.page.screenshot({ path: `${out}/brave.png` }); await p.page.getByText('Abrir en Chrome').waitFor(); ok('Brave: explica el ajuste exacto y ofrece Chrome');
  await p.tap('Ya está'); await p.page.waitForSelector('.lobby'); ok('al volver del ajuste se recarga en la misma sala');
  p = await open(shut, ANDROID.replace('; K)', '; K; wv)') + ' Instagram 400.0'); await p.tap('Activar giroscopio'); await p.page.getByText('Ábrelo en tu navegador').waitFor(); await p.page.screenshot({ path: `${out}/instagram.png` }); ok('dentro de Instagram: manda al navegador');
  p = await open(shut + `DeviceOrientationEvent.requestPermission = async () => 'denied';`, 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1'); await p.tap('Activar giroscopio'); await p.page.getByText('Permiso denegado').waitFor(); ok('iPhone: un «no» se explica aparte');
  await b.close(); await app.close();
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
