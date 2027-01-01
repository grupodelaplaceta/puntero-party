import * as T from 'three';
import { scale } from './stage.ts';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

/** Todo el arte es procedural: geometría facetada con color por vértice, una sola llamada de dibujo por objeto. */
export const col = new T.Color();
export function paint(g: T.BufferGeometry, c: string, shade = 0) {
  const n = g.index ? g.toNonIndexed() : g;
  n.deleteAttribute('uv');
  const k = n.attributes.position.count, a = new Float32Array(k * 3);
  for (let i = 0; i < k; i += 3) {
    col.set(c).offsetHSL(0, 0, (((i * 7919) % 13) / 13 - 0.5) * shade);
    for (let j = 0; j < 3; j++) col.toArray(a, (i + j) * 3);
  }
  n.setAttribute('color', new T.BufferAttribute(a, 3));
  n.computeVertexNormals();
  return n;
}
export type P3 = [number, number, number];
export const at = (g: T.BufferGeometry, p: P3, r: P3 = [0, 0, 0], s: P3 = [1, 1, 1]) =>
  g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...s)));
export const box = (w: number, h: number, d: number, c: string, p: P3, r?: P3, sh = 0.04) => paint(at(new T.BoxGeometry(w, h, d), p, r), c, sh);
export const cyl = (a: number, b: number, h: number, c: string, p: P3, r?: P3, n = 7) => paint(at(new T.CylinderGeometry(a, b, h, n), p, r), c, 0.05);

export const ball = (r: number, c: string, p: P3, s: P3 = [1, 1, 1], d = 1, sh = 0.03) => paint(at(new T.IcosahedronGeometry(r, d), p, [0, 0, 0], s), c, sh);
export const cone = (r: number, h: number, c: string, p: P3, rot?: P3, n = 7, sh = 0.06) => paint(at(new T.ConeGeometry(r, h, n), p, rot), c, sh);
/** Une piezas pintadas. Las curvas quedan lisas y las esquinas, marcadas: aspecto de juguete. */
export const join = (l: T.BufferGeometry[]) => toCreasedNormals(mergeGeometries(l.map((p) => { p.deleteAttribute('normal'); return p; }))!, 0.95);

interface Part { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; s: number; grow: number; g: number; c: T.Color }
const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3();
/** Partículas facetadas en una sola llamada de dibujo. */
export class Sparks {
  private l: Part[] = []; mesh: T.InstancedMesh;
  constructor(private max = 260, private half = false) { this.mesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshLambertMaterial({ flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.15 }), max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.setColorAt(0, new T.Color('#fff')); }
  add(n: number, x: number, y: number, z: number, o: { c: string[]; v: number; up: number; s: number; life: number; g?: number; grow?: number; dz?: number }) {
    if (this.half) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) { if (this.l.length >= this.max) this.l.shift(); const a = Math.random() * 6.28, v = o.v * (0.3 + Math.random() * 0.7), t = o.life * (0.6 + Math.random() * 0.6); this.l.push({ x, y, z, vx: Math.cos(a) * v, vy: o.up * (0.3 + Math.random()), vz: Math.sin(a) * v + (o.dz ?? 0), life: t, max: t, s: o.s * (0.6 + Math.random() * 0.8), grow: o.grow ?? 0, g: o.g ?? 14, c: new T.Color(o.c[i % o.c.length]) }); }
  }
  update(dt: number) {
    for (let i = this.l.length - 1; i >= 0; i--) { const p = this.l[i]; if ((p.life -= dt) <= 0) { this.l.splice(i, 1); continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.s += p.grow * dt; }
    this.mesh.count = this.l.length; this.l.forEach((p, i) => { S.setScalar(p.s * Math.min(1, (p.life / p.max) * 2)); M.compose(V.set(p.x, p.y, p.z), Q.set(0, Math.sin(i), 0, Math.cos(i)), S); this.mesh.setMatrixAt(i, M); this.mesh.setColorAt(i, p.c); });
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true;
  }
}
/** Libera todo lo que cuelga de una escena. */
export function freeScene(s: T.Scene, ren: T.WebGLRenderer) {
  s.traverse((o) => { const m = o as T.Mesh; m.geometry?.dispose(); for (const x of m.material ? [m.material].flat() : []) { (x as T.MeshBasicMaterial).map?.dispose(); x.dispose(); } if (o instanceof T.InstancedMesh) o.dispose(); });
  ren.dispose(); ren.forceContextLoss(); ren.domElement.remove();
}
/** Baja la resolución si el móvil no llega a 38 imágenes por segundo. */
export class AutoQuality {
  ratio: number; private slow = 0.016; private t = 0;
  constructor(low: boolean) { this.ratio = Math.min(devicePixelRatio * scale(), low ? 1.25 : innerHeight > innerWidth ? 2.5 : 1.75 * Math.min(1.4, scale())); }
  check(dt: number) { this.t += dt; this.slow += (dt - this.slow) * 0.03; if (this.t > 3 && this.slow > 1 / 38 && this.ratio > 0.7) { this.ratio = Math.max(0.7, this.ratio * 0.85); this.slow = 0.016; return true; } return false; }
}
