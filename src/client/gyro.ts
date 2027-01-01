import type { PointerInput, SensorState } from '../shared/types.ts';
import { clamp } from '../shared/util.ts';
import { fromEuler, fromQuat, OneEuro, relative, SlipAxis, toScreen, type M3 } from './orientation.ts';
import { viewSize } from './stage.ts';
import { prefs } from './prefs.ts';

export type GyroError = 'inseguro' | 'denegado' | 'bloqueado' | 'sin-sensor';
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isBrave = () => !!(navigator as any).brave;
/** ¿El navegador tiene los sensores cerrados para esta página? */
async function blocked() {
  for (const name of ['gyroscope', 'accelerometer']) try { if ((await navigator.permissions.query({ name: name as PermissionName })).state === 'denied') return true; } catch { /* no lo sabe decir */ }
  return false;
}
const SIM = new URLSearchParams(location.search).has('sim');

/** Lee los sensores del móvil y los convierte en puntero. Único dueño de los listeners. */
class Gyro {
  state: SensorState = 'none';
  /** 'fusion' = RelativeOrientationSensor (giroscopio+acelerómetro, sin brújula); 'evento' = deviceorientation. */
  source: 'fusion' | 'evento' | 'sim' | 'remoto' | '' = '';
  readonly out: PointerInput = { x: 0, y: 0, roll: 0, extra: [] };
  calibrated = false;
  private cur: M3 | null = null;
  private ref: M3 | null = null;
  private refAngle = 0;
  private lastT = 0;
  private got = 0;
  private fx = new OneEuro(); private fy = new OneEuro(); private fr = new OneEuro(1.5, 1.2);
  private ax = new SlipAxis(); private ay = new SlipAxis();
  private shakes = new Set<(power: number) => void>();
  private lastShake = 0;
  private fusionN = 0;
  /** La fuente se elige al activar y no cambia a media partida: cada sensor tiene su propio norte y mezclarlos descentraría el puntero. */
  private useFusion = false;
  private locked = false;
  private listening = false;
  /** El sensor de fusión ha respondido que no tiene permiso. */
  private refused = false;
  private fusing = false;
  private absolute = false;

  get alive() { return this.got > 0; }

  /** Debe llamarse desde un toque: iOS solo muestra el permiso así. */
  async enable(): Promise<GyroError | null> {
    if (SIM) { this.startSim(); return null; }
    if (this.source === 'remoto') return null;
    if (this.state === 'gyro') return null;
    if (!window.isSecureContext) return 'inseguro';
    const DOE = window.DeviceOrientationEvent as any, DME = window.DeviceMotionEvent as any;
    if (!DOE) return 'sin-sensor';
    // Las dos peticiones salen del mismo toque, antes de cualquier espera y de pedir pantalla completa: esa también gasta el toque.
    const ask = (E: any): Promise<string> => { try { return Promise.resolve(E?.requestPermission?.() ?? 'granted').catch(() => 'error'); } catch { return Promise.resolve('error'); } };
    const asked = [ask(DOE), ask(DME)];
    if (!this.listening) {
      this.listening = true;
      window.addEventListener('deviceorientation', this.onEvent);
      window.addEventListener('deviceorientationabsolute' as any, this.onAbsolute);
      window.addEventListener('devicemotion', this.onMotion);
      requestAnimationFrame(this.step);
    }
    const [answer] = await Promise.all(asked);
    // Solo en iPhone un «no» es definitivo. En Android manda lo que llegue de verdad, diga lo que diga el permiso.
    if (answer !== 'granted' && IOS) return 'denegado';
    this.startFusion();
    // Basta una lectura: con el móvil quieto en la mesa, Chrome no repite.
    for (let i = 0; i < 50 && !this.got; i++) { if (i > 15 && this.refused) break; await new Promise((r) => setTimeout(r, 60)); }
    if (!this.got) return answer === 'denied' || this.refused || (await blocked()) || isBrave() ? 'bloqueado' : 'sin-sensor';
    this.state = 'gyro';
    return null;
  }

  /** Ordenador: el puntero llega del móvil enlazado. Se acerca al último dato en cada fotograma para que no vaya a saltos. */
  private goal = [0, 0, 0];
  private chasing = false;
  askCentre: () => void = () => {};
  remote(on: boolean) { this.state = on ? 'gyro' : 'none'; this.calibrated = on; this.source = 'remoto'; if (on && !this.chasing) { this.chasing = true; let l = performance.now(); const f = (t: number) => { const k = 1 - Math.exp(-(t - l) / 22); l = t; this.out.x += (this.goal[0] - this.out.x) * k; this.out.y += (this.goal[1] - this.out.y) * k; this.out.roll += (this.goal[2] - this.out.roll) * k; requestAnimationFrame(f); }; requestAnimationFrame(f); } }
  take(d: number[]) { this.goal = d; }
  shake() { this.shakes.forEach((f) => f(20)); }

  /** La postura actual pasa a ser el centro. */
  calibrate() {
    if (this.source === 'remoto') { this.askCentre(); return; }
    this.calibrated = this.locked = true;
    if (this.source === 'sim') return;
    this.ref = this.cur && [...this.cur]; this.refAngle = this.angle();
    for (const f of [this.fx, this.fy, this.fr, this.ax, this.ay]) f.reset();
    this.out.x = this.out.y = this.out.roll = 0;
  }

  onShake(fn: (power: number) => void) { this.shakes.add(fn); return () => { this.shakes.delete(fn); }; }

  private angle() {
    const a = screen.orientation?.angle ?? (window as any).orientation ?? 0;
    return (a % 360 + 360) % 360;
  }

  private startFusion() {
    const S = (window as any).RelativeOrientationSensor;
    if (!S || this.fusing) return;
    this.fusing = true;
    try {
      const s = new S({ frequency: 60 });
      s.addEventListener('reading', () => {
        const q = s.quaternion; if (!q) return;
        this.fusionN++;
        if (this.locked && !this.useFusion) return;
        if (!this.locked && this.fusionN < 3) return;
        this.useFusion = true; this.source = 'fusion';
        this.feed(fromQuat(q[0], q[1], q[2], q[3]));
      });
      s.addEventListener('error', (e: any) => { this.fusing = false; if (e.error?.name === 'NotAllowedError') this.refused = true; if (this.useFusion) { this.useFusion = false; this.ref = null; } });
      s.start();
    } catch (e) { this.fusing = false; if ((e as Error).name === 'SecurityError') this.refused = true; /* quedan los eventos */ }
  }

  private onEvent = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    if (this.useFusion || (this.absolute && this.locked)) return;
    this.absolute = false;
    this.source = 'evento';
    this.feed(fromEuler(e.alpha ?? 0, e.beta, e.gamma));
  };

  /** Móviles sin giroscopio: brújula y acelerómetro. Tiembla más, pero apunta. Solo si no llega nada mejor. */
  private onAbsolute = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null || this.useFusion || (this.got && !this.absolute)) return;
    this.absolute = true; this.source = 'evento'; this.feed(fromEuler(e.alpha ?? 0, e.beta, e.gamma));
  };

  private feed(device: M3) {
    this.got++;
    const ang = this.angle();
    this.cur = toScreen(device, ang);
    if (!this.calibrated) return;
    // Si giras la pantalla o cambia el sensor, el centro anterior ya no vale.
    if (!this.ref || ang !== this.refAngle) this.calibrate();
  }

  /**
   * El filtro corre a su propio ritmo, no al de los eventos: Chrome calla los cambios menores de 0,1°
   * y, filtrando solo al recibirlos, el puntero se quedaría corto al frenar.
   */
  private step = () => {
    requestAnimationFrame(this.step);
    if (!this.calibrated || !this.ref || !this.cur) return;
    const t = performance.now(), dt = clamp((t - this.lastT) / 1000, 0.004, 0.1);
    this.lastT = t;
    const r = relative(this.ref, this.cur);
    const range = (24 * Math.PI) / 180 / prefs.sensitivity;
    for (const f of [this.fx, this.fy]) f.setSmooth(prefs.smooth);
    const x = this.ax.map(this.fx.next(r.yaw, dt), range), y = this.ay.map(this.fy.next(r.pitch, dt), range * 0.6);
    this.out.x = prefs.invertX ? -x : x;
    this.out.y = prefs.invertY ? -y : y;
    this.out.roll = clamp(this.fr.next(r.roll, dt), -1.5, 1.5);
  }

  private onMotion = (e: DeviceMotionEvent) => {
    const a = e.acceleration;
    if (!a || a.x === null) return;
    const g = Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0), t = performance.now();
    if (g > 13 && t - this.lastShake > 170) { this.lastShake = t; this.shakes.forEach((f) => f(g)); }
  };

  /** Solo desarrollo (?sim=1): ratón = puntero, rueda o A/D = volante, S = sacudida. */
  private startSim() {
    if (this.state === 'sim') return;
    this.state = 'sim'; this.source = 'sim'; this.calibrated = true;
    window.addEventListener('mousemove', (e) => {
      const { w, h } = viewSize();
      this.out.x = clamp(((e.clientX - (innerWidth - w) / 2) / w) * 2 - 1, -1, 1);
      this.out.y = clamp(1 - (e.clientY / h) * 2, -1, 1);
    });
    window.addEventListener('wheel', (e) => { this.out.roll = clamp(this.out.roll + e.deltaY * 0.001, -1, 1); });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'a') this.out.roll = -0.6; if (e.key === 'd') this.out.roll = 0.6; if (e.key === 's') this.shakes.forEach((f) => f(20));
    });
    window.addEventListener('keyup', (e) => { if (e.key === 'a' || e.key === 'd') this.out.roll = 0; });
  }
}
export const gyro = new Gyro();
export const isSim = SIM;
