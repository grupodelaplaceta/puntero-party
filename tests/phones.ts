import { readdirSync } from 'node:fs';
import { chromium, type Browser, type CDPSession, type Page } from 'playwright';

/** Móviles emulados con sensores de verdad para el navegador (eventos deviceorientation vía CDP, no llamadas internas). */
export async function launch(): Promise<Browser> {
  return chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
}
/** Cartera con todos los juegos, para no depender de la tienda en las pruebas. */
export const OWNED = `if (!localStorage.getItem('puntero-party-puks')) localStorage.setItem('puntero-party-puks', JSON.stringify({ puks: 200, owned: ${JSON.stringify(readdirSync(new URL('../src/games', import.meta.url)))}, day: '' }))`;
export class Phone {
  errors: string[] = [];
  /** Giro físico actual en grados: derecha, arriba, volante. */
  yaw = 0; pitch = 0; roll = 0;
  private constructor(readonly page: Page, private cdp: CDPSession, private base: number) {}
  static async open(b: Browser, url: string, vp = { width: 390, height: 780 }, base = 40, o: { init?: string; userAgent?: string } = {}) {
    const ctx = await b.newContext({ ...(o.userAgent ? { userAgent: o.userAgent } : {}), viewport: vp, hasTouch: true, isMobile: true, deviceScaleFactor: 2, permissions: ['accelerometer', 'gyroscope'] });
    const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page), ph = new Phone(page, cdp, base);
    page.on('pageerror', (e) => ph.errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') ph.errors.push(m.text()); });
    await page.addInitScript(OWNED);
    if (o.init) await page.addInitScript(o.init);
    await page.goto(url); return ph;
  }
  /** Coloca el móvil girado respecto a la postura base (vertical, inclinado `base`°). */
  async point(yaw: number, pitch: number, roll = 0) {
    Object.assign(this, { yaw, pitch, roll });
    const R = mul(mul(mul(euler(0, this.base, 0), rot(1, -yaw)), rot(0, pitch)), rot(2, -roll));
    const D = 180 / Math.PI, beta = Math.asin(Math.max(-1, Math.min(1, R[7]))) * D;
    let alpha = Math.atan2(-R[1], R[4]) * D, gamma = Math.atan2(-R[6], R[8]) * D; if (alpha < 0) alpha += 360;
    await this.cdp.send('DeviceOrientation.setDeviceOrientationOverride', { alpha, beta, gamma });
  }
  async sweep(yaw: number, pitch: number, roll = 0, n = 8) { const a = [this.yaw, this.pitch, this.roll]; for (let i = 1; i <= n; i++) { const k = i / n; await this.point(a[0] + (yaw - a[0]) * k, a[1] + (pitch - a[1]) * k, a[2] + (roll - a[2]) * k); await this.page.waitForTimeout(16); } }
  tap(t: string) { return this.page.getByText(t, { exact: true }).first().tap(); }
  /** Permiso + centro, moviendo el móvil para que haya señal. */
  async calibrate() {
    await this.tap('Preparar mi mando'); await this.page.waitForFunction(() => !!document.querySelector('.calib') && !document.querySelector('.bloom')); await this.arm();
  }
  /** Activa el giroscopio y fija el centro. */
  async arm() {
    const p = this.tap('Activar giroscopio');
    for (let i = 0; i < 14; i++) { await this.point((i % 2) * 0.4, 0); await this.page.waitForTimeout(50); } await p;
    await this.point(0, 0); await this.page.getByText('Este es mi centro').tap();
  }
}
type M = number[];
const d = Math.PI / 180;
const mul = (a: M, b: M): M => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));
const rot = (ax: number, g: number): M => { const c = Math.cos(g * d), s = Math.sin(g * d); return ax === 0 ? [1, 0, 0, 0, c, -s, 0, s, c] : ax === 1 ? [c, 0, s, 0, 1, 0, -s, 0, c] : [c, -s, 0, s, c, 0, 0, 0, 1]; };
const euler = (a: number, b: number, g: number) => mul(mul(rot(2, a), rot(0, b)), rot(1, g));
