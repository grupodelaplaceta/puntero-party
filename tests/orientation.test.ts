import test from 'node:test';
import assert from 'node:assert/strict';
import { fromEuler, OneEuro, relative, SlipAxis, toScreen, type M3 } from '../src/client/orientation.ts';

const D = Math.PI / 180;
const mul = (a: M3, b: M3): M3 => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));
const rotY = (d: number): M3 => [Math.cos(d * D), 0, Math.sin(d * D), 0, 1, 0, -Math.sin(d * D), 0, Math.cos(d * D)];
const rotX = (d: number): M3 => [1, 0, 0, 0, Math.cos(d * D), -Math.sin(d * D), 0, Math.sin(d * D), Math.cos(d * D)];
const rotZ = (d: number): M3 => [Math.cos(d * D), -Math.sin(d * D), 0, Math.sin(d * D), Math.cos(d * D), 0, 0, 0, 1];
const near = (a: number, b: number, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≉ ${b}`);

test('girar el móvil mueve el puntero en la dirección correcta desde cualquier postura', () => {
  for (const [a, b, g] of [[0, 90, 0], [123, 45, 10], [300, 5, -80], [40, 0, -90], [200, 30, 85]]) {
    const ref = toScreen(fromEuler(a, b, g), 90);
    const right = relative(ref, mul(ref, rotY(-10))), up = relative(ref, mul(ref, rotX(10))), wheel = relative(ref, mul(ref, rotZ(-25)));
    near(right.yaw, 10 * D); near(right.pitch, 0); near(right.roll, 0);
    near(up.pitch, 10 * D); near(up.yaw, 0);
    near(wheel.roll, 25 * D); near(wheel.yaw, 0); near(wheel.pitch, 0);
  }
});

test('en horizontal, el lado derecho de la pantalla es el que se ve a la derecha', () => {
  // Móvil vertical frente a la cara (beta=90). Girado a la izquierda 90°: la parte alta del aparato apunta a la izquierda.
  const portrait = fromEuler(0, 90, 0);              // arriba del aparato = arriba del mundo
  const device = mul(portrait, rotZ(90));            // giro antihorario visto de frente
  const s = toScreen(device, 90);
  near(s[6], 0); near(s[7], 1);                      // "arriba" de la pantalla mira al cielo
  near(s[0], portrait[0]);                           // "derecha" coincide con la derecha del mundo
});

test('atravesar el bloqueo de cardán no da saltos', () => {
  const ref = toScreen(fromEuler(0, 0, -89), 90), next = toScreen(fromEuler(180, 180, 89), 90); // mismo punto, dos escrituras casi iguales
  const r = relative(ref, next);
  assert.ok(Math.hypot(r.yaw, r.pitch) < 5 * D);
});

test('el filtro quita temblor y no se retrasa en gestos rápidos', () => {
  const f = new OneEuro(1.5), out: number[] = [];
  for (let i = 0; i < 240; i++) out.push(f.next((i % 2 ? 1 : -1) * 0.004, 1 / 60));
  assert.ok(Math.max(...out.slice(60).map(Math.abs)) < 0.0015);
  const g = new OneEuro(1.5); let v = 0; for (let i = 0; i < 30; i++) v = g.next(Math.min(0.4, i * 0.03), 1 / 60);
  assert.ok(v > 0.38, String(v));
});

test('pasarse del borde arrastra el centro: al volver responde enseguida', () => {
  const a = new SlipAxis();
  assert.equal(a.map(2, 0.4), 1);
  assert.ok(a.map(2 - 0.52, 0.4) < 0.05);
  for (let d = 0; d < 20; d += 0.1) { const v = a.map(d, 0.4); assert.ok(v >= -1 && v <= 1); } // varias vueltas
});
