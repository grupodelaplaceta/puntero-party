import * as T from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { drawFace, INK, lookOf, type Look, type Mood } from './avatar.ts';
import roseta from './img/roseta.png';

/* ---------- acabado de dibujo animado ---------- */
let ramp: T.DataTexture | null = null;
/** Sombreado en tres tonos. */
export function toon(o: T.MeshToonMaterialParameters = {}) {
  if (!ramp) { ramp = new T.DataTexture(new Uint8Array([150, 212, 255, 255]), 4, 1, T.RedFormat); ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true; }
  return new T.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, ...o });
}
/** Contorno: la misma forma, un poco más gorda y vista por dentro. */
export function inkMaterial(w: number) {
  const m = new T.MeshBasicMaterial({ color: INK, side: T.BackSide });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${w.toFixed(3)};`); };
  m.customProgramCacheKey = () => `ink${w}`;
  return m;
}
/** Geometría de contorno con normales suavizadas, para que no se abran las esquinas. */
export function inkGeometry(g: T.BufferGeometry) { const c = new T.BufferGeometry(); c.setAttribute('position', g.attributes.position.clone()); if (g.index) c.setIndex(g.index.clone()); const m = mergeVertices(c, 0.002); m.computeVertexNormals(); return m; }

const tint = new T.Color();
const part = (g: T.BufferGeometry, c: string, p: [number, number, number] = [0, 0, 0], s: [number, number, number] = [1, 1, 1], r: [number, number, number] = [0, 0, 0]) => {
  g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...s)));
  const n = g.index ? g.toNonIndexed() : g, k = n.attributes.position.count, a = new Float32Array(k * 3); tint.set(c); for (let i = 0; i < k; i++) tint.toArray(a, i * 3); n.setAttribute('color', new T.BufferAttribute(a, 3)); n.deleteAttribute('uv'); return n;
};
const orb = (r: number, c: string, p?: [number, number, number], s?: [number, number, number], d = 16) => part(new T.SphereGeometry(r, d, Math.ceil(d * 0.7)), c, p, s);
const pill = (r: number, h: number, c: string, p?: [number, number, number], s?: [number, number, number], rot?: [number, number, number]) => part(new T.CapsuleGeometry(r, h, 5, 12), c, p, s, rot);
const fuse = (l: T.BufferGeometry[]) => mergeGeometries(l)!;

const R = 0.47;
function hairParts(l: Look, color: string): T.BufferGeometry[] {
  const H = l.hair, out: T.BufferGeometry[] = [], shell = (c: string, open = 1.3, tilt = -0.5) => part(new T.SphereGeometry(R * 1.07, 22, 12, 0, 6.2832, 0, open), c, [0, 0.015, 0], [1.09, 1, 1.03], [tilt, 0, 0]);
  if (l.style !== 7) out.push(shell(l.style === 6 ? color : H));
  if (l.style === 0) out.push(orb(0.17, H, [0.15, 0.34, 0.29], [1.5, 0.75, 0.9], 12), orb(0.15, H, [-0.2, 0.32, 0.27], [1.3, 0.8, 0.9], 12));
  if (l.style === 1) for (let i = 0; i < 13; i++) { const a = i * 2.4, v = i / 13, y = 0.52 - v * 0.52, q = Math.sqrt(Math.max(0.05, 1 - (y / 0.56) ** 2)) * 0.45; const z = Math.sin(a) * q; out.push(orb(0.16, H, [Math.cos(a) * q, y + 0.03, z > 0.2 ? 0.2 : z - 0.05], [1, 1, 1], 10)); }
  if (l.style === 2) for (const s of [-1, 1]) out.push(orb(0.19, H, [s * 0.62, 0.02, -0.1], [0.85, 1.25, 0.9], 12), orb(0.075, color, [s * 0.52, 0.14, -0.08], [1, 1, 1], 8));
  if (l.style === 3) out.push(orb(0.2, H, [0, 0.6, -0.08], [1, 0.95, 1], 14), part(new T.TorusGeometry(0.13, 0.04, 6, 14), color, [0, 0.47, -0.06], [1, 1, 1], [Math.PI / 2, 0, 0]));
  if (l.style === 4) for (let i = 0; i < 5; i++) out.push(part(new T.ConeGeometry(0.13, 0.36, 10), H, [(i - 2) * 0.16, 0.52 - Math.abs(i - 2) * 0.05, 0.1], [1, 1, 1], [0.35, 0, -(i - 2) * 0.24]));
  if (l.style === 5) out.push(pill(0.3, 0.42, H, [0, -0.2, -0.28], [1.55, 1, 0.75]), orb(0.16, H, [0.2, 0.33, 0.28], [1.4, 0.7, 0.9], 12));
  if (l.style === 6) out.push(part(new T.CylinderGeometry(0.34, 0.34, 0.05, 18), '#ffffff', [0, 0.25, 0.36], [1.08, 1, 1], [0.28, 0, 0]), orb(0.06, '#ffffff', [0, 0.47, -0.24], [1, 1, 1], 8), orb(0.3, H, [0, -0.05, -0.27], [1.35, 0.9, 0.8], 12));
  if (l.style === 7) out.push(pill(0.035, 0.16, H, [0, 0.53, 0], [1, 1, 1], [0, 0, 0.5]), pill(0.035, 0.12, H, [0.06, 0.51, 0], [1, 1, 1], [0, 0, -0.5]));
  if (l.style === 8) out.push(orb(0.58, H, [0, 0.2, -0.14], [1.08, 0.95, 0.95], 18));
  if (l.style !== 6) out.push(part(new T.TorusGeometry(R * 1.05, 0.042, 7, 26), color, [0, 0.15, 0.01], [1.08, 1.02, 1], [Math.PI / 2 - 0.36, 0, 0]));
  return out;
}
const headParts = (l: Look) => [orb(R, l.skin, [0, 0, 0], [1.07, 0.98, 1], 24), orb(0.095, l.skin, [-0.5, -0.05, 0], [0.7, 1, 1], 10), orb(0.095, l.skin, [0.5, -0.05, 0], [0.7, 1, 1], 10), orb(0.062, l.skin, [0, -0.06, 0.475], [1.15, 0.9, 1], 10)];
/** Trozo de esfera justo delante de la cara. */
const faceGeometry = () => { const g = new T.SphereGeometry(R * 1.012, 20, 16, Math.PI / 2 - 0.98, 1.96, 0.66, 1.84); g.scale(1.07, 0.98, 1); return g; };
function faceTexture(l: Look, m: Mood, shut = false) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.translate(128, 128); g.scale(1.14, 1.14); drawFace(g, l, m, shut); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }

export interface Doll { g: T.Group; body: T.Group; head: T.Group; arms: T.Object3D[]; legs: T.Object3D[]; mood(m: Mood): void; update(dt: number): void; dispose(): void }
/** Muñeco articulado. Mide unas 1,9 unidades; mira hacia +z. */
export function makeDoll(look: number, shirt: string, color: string, ink = true): Doll {
  const l = lookOf(look), mat = toon(), line = inkMaterial(0.028), g = new T.Group(), body = new T.Group(), head = new T.Group(), trash: { dispose(): void }[] = [mat, line];
  const add = (l2: T.BufferGeometry[], to: T.Object3D, p: [number, number, number] = [0, 0, 0]) => { const geo = fuse(l2), o = new T.Group(); o.position.set(...p); o.add(new T.Mesh(geo, mat)); trash.push(geo); if (ink) { const e = inkGeometry(geo); trash.push(e); o.add(new T.Mesh(e, line)); } to.add(o); return o; };
  g.add(body); body.add(head); head.position.y = 1.42;
  add([pill(0.245, 0.2, shirt, [0, 0.83, 0], [1.05, 1, 0.9]), orb(0.268, '#3c2a78', [0, 0.6, 0], [1.03, 0.66, 0.92], 16), part(new T.TorusGeometry(0.13, 0.035, 6, 16), '#ffffff', [0, 1.05, 0.02], [1, 1, 1], [Math.PI / 2, 0, 0])], body);
  add([...headParts(l), ...hairParts(l, color)], head);
  const ros = new T.TextureLoader().load(roseta), badge = new T.MeshBasicMaterial({ map: ros, color: '#ffffff', transparent: true }), bg = new T.SphereGeometry(0.262, 12, 10, Math.PI / 2 - 0.5, 1, 1.1, 0.85); trash.push(ros, badge, bg);
  for (const r of [0, Math.PI]) { const b = new T.Mesh(bg, badge); b.scale.set(1.05, 1, 0.93); b.position.y = 0.83; b.rotation.y = r; body.add(b); }
  const arm = (s: number) => add([pill(0.085, 0.1, shirt, [0, -0.07, 0]), pill(0.07, 0.14, l.skin, [0, -0.2, 0]), orb(0.115, l.skin, [0, -0.37, 0.01], [1, 0.95, 1], 12), orb(0.05, l.skin, [-s * 0.07, -0.33, 0.08], [1, 1, 1], 8)], body, [s * 0.27, 0.99, 0]);
  const leg = (s: number) => add([pill(0.1, 0.1, '#3c2a78', [0, -0.04, 0]), pill(0.078, 0.14, l.skin, [0, -0.2, 0]), pill(0.082, 0.02, '#ffffff', [0, -0.33, 0]), orb(0.135, color, [0, -0.43, 0.055], [0.92, 0.66, 1.4], 12)], g, [s * 0.135, 0.52, 0]);
  const arms = [arm(-1), arm(1)], legs = [leg(-1), leg(1)];
  const tex = new Map<string, T.Texture>(), fm = new T.MeshToonMaterial({ gradientMap: mat.gradientMap, transparent: true, map: null, depthWrite: false }), fg = faceGeometry(), face = new T.Mesh(fg, fm); trash.push(fm, fg); head.add(face);
  const get = (m: Mood, s = false) => { const k = m + s; let t = tex.get(k); if (!t) tex.set(k, (t = faceTexture(l, m, s))); return t; };
  let now: Mood = 'bien', blink = Math.random() * 3; fm.map = get('bien');
  return {
    g, body, head, arms, legs,
    mood(m) { if (m !== now) { now = m; fm.map = get(m); } },
    update(dt) { blink -= dt; if (now === 'bien' || now === 'triste') fm.map = get(now, blink < 0); if (blink < -0.12) blink = 1.5 + Math.random() * 3; },
    dispose() { trash.forEach((t) => t.dispose()); tex.forEach((t) => t.dispose()); },
  };
}

/** Público: muchos muñecos en pocas llamadas de dibujo. Cada uno salta, se gira y levanta los brazos. */
export function makeCrowd(seats: { x: number; y: number; z: number; r: number; p: number }[], colors: string[], ink: boolean) {
  const n = seats.length, mat = toon(), line = inkMaterial(0.032), group = new T.Group(), o = new T.Object3D(), k = new T.Matrix4(), col = new T.Color(), looks = Array.from({ length: 7 }, (_, i) => lookOf(i * 37 + 11));
  const inst = (g: T.BufferGeometry, count: number, m: T.Material = mat, edge = ink) => { const a = [new T.InstancedMesh(g, m, count)]; if (edge) a.push(new T.InstancedMesh(inkGeometry(g), line, count)); a.forEach((x) => { x.frustumCulled = false; group.add(x); }); return a; };
  const torso = inst(fuse([pill(0.27, 0.34, '#ffffff', [0, 0.42, 0], [1, 1, 0.9])]), n), arms = [-1, 1].map((s) => inst(fuse([pill(0.085, 0.2, '#ffffff', [0, -0.13, 0]), orb(0.115, '#ffe0c4', [0, -0.34, 0], [1, 1, 1], 10)]).applyMatrix4(k.makeTranslation(s * 0.01, 0, 0)), n, mat, false));
  const kinds = looks.map((l, i) => { const mine = seats.map((_, j) => j).filter((j) => j % looks.length === i); return { mine, head: inst(fuse([...headParts(l), ...hairParts(l, colors[i % colors.length])]), mine.length), calm: inst(faceGeometry(), mine.length, new T.MeshBasicMaterial({ map: faceTexture(l, 'bien'), transparent: true, depthWrite: false }), false)[0], glad: inst(faceGeometry(), mine.length, new T.MeshBasicMaterial({ map: faceTexture(l, 'feliz'), transparent: true, depthWrite: false }), false)[0] }; });
  for (let i = 0; i < n; i++) { col.set(colors[(i * 5 + 2) % colors.length]); torso[0].setColorAt(i, col); arms.forEach((a) => a[0].setColorAt(i, col)); }
  return { group, update(t: number, joy: number) {
    const at = (i: number) => { const s = seats[i], j = Math.abs(Math.sin(t * (joy > 0 ? 9 : 2.1) + s.p)); return { s, y: s.y + j * (0.05 + joy * 0.5), lean: Math.sin(t * 1.6 + s.p) * 0.1, sq: 1 + (j - 0.5) * (0.05 + joy * 0.12) }; };
    for (let i = 0; i < n; i++) {
      const { s, y, lean, sq } = at(i); o.position.set(s.x, y, s.z); o.rotation.set(0, s.r, lean); o.scale.set(1 / sq, sq, 1 / sq); o.updateMatrix(); torso.forEach((m) => m.setMatrixAt(i, o.matrix)); const base = o.matrix.clone();
      arms.forEach((a, q) => { const sd = q ? 1 : -1; o.position.set(sd * 0.27, 0.68, 0); o.rotation.set(0, 0, sd * (0.35 + joy * 2.3 + Math.sin(t * 11 + s.p + q) * (0.08 + joy * 0.3))); o.scale.setScalar(1); o.updateMatrix(); a[0].setMatrixAt(i, k.multiplyMatrices(base, o.matrix)); });
    }
    for (const q of kinds) { q.calm.visible = joy <= 0.05; q.glad.visible = joy > 0.05; q.mine.forEach((i, j) => { const { s, y, lean, sq } = at(i); o.position.set(s.x, y + 1.13 * sq, s.z); o.rotation.set(0, s.r, lean * 1.7); o.scale.setScalar(1); o.updateMatrix(); for (const m of [...q.head, q.calm, q.glad]) m.setMatrixAt(j, o.matrix); }); for (const m of [...q.head, q.calm, q.glad]) m.instanceMatrix.needsUpdate = true; }
    for (const m of [...torso, ...arms.flat()]) m.instanceMatrix.needsUpdate = true;
  } };
}

/* ---------- luz y suelo ---------- */
const soft = (inner: string, outer: string) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, inner); r.addColorStop(0.35, inner); r.addColorStop(1, outer); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); };
/** Resplandor alrededor de bombillas, ventanas y núcleos. */
export function halos(at: number[][], color: string, size: number, o = 0.55) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(at.flat(), 3)); const p = new T.Points(g, new T.PointsMaterial({ map: soft('rgba(255,255,255,.55)', 'rgba(255,255,255,0)'), color, size, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending, fog: false })); p.frustumCulled = false; return p; }
/** Sombra blanda de contacto para muchos muñecos a la vez. */
export class Blobs { mesh: T.InstancedMesh; private o = new T.Object3D(); constructor(n: number, color = '#2a1040', k = 0.42) { this.mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: soft('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), color, transparent: true, opacity: k, depthWrite: false }), n); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; } set(i: number, x: number, y: number, z: number, s: number) { this.o.position.set(x, y, z); this.o.scale.setScalar(s); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix); this.mesh.instanceMatrix.needsUpdate = true; } }

/* ---------- efectos ---------- */
const starShape = (r: number, k: number, n: number) => { const s = new T.Shape(); for (let i = 0; i < n * 2; i++) { const a = (i / n) * Math.PI + Math.PI / 2, q = i % 2 ? r * k : r; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q); } return s; };
/** Estrellas, confeti y ondas de impacto, siempre de cara a la cámara. */
export class Pop {
  group = new T.Group(); private l: { m: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; T: number; s: number; g: number; r: number; w: number }[][] = [[], []]; private mesh: T.InstancedMesh[]; private rings: { m: T.Mesh; t: number; T: number; s: number }[] = []; private o = new T.Object3D(); private c = new T.Color(); private cols: string[][] = [[], []];
  constructor() { const mk = (g: T.BufferGeometry) => { const m = new T.InstancedMesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide }), 160); m.frustumCulled = false; m.count = 0; m.setColorAt(0, this.c); this.group.add(m); return m; }; this.mesh = [mk(new T.ShapeGeometry(starShape(1, 0.45, 5))), mk(new T.PlaneGeometry(1, 0.6))]; }
  private put(k: number, n: number, x: number, y: number, z: number, c: string[], v: number, up: number, s: number, T0: number, g: number) { for (let i = 0; i < n; i++) { if (this.l[k].length >= 160) { this.l[k].shift(); this.cols[k].shift(); } const a = Math.random() * 6.28, q = v * (0.4 + Math.random() * 0.6), t = T0 * (0.7 + Math.random() * 0.5); this.l[k].push({ m: k, x, y, z, vx: Math.cos(a) * q, vy: up * (0.3 + Math.random()), vz: Math.sin(a) * q, t: 0, T: t, s: s * (0.6 + Math.random() * 0.8), g, r: Math.random() * 6, w: (Math.random() - 0.5) * 14 }); this.cols[k].push(c[i % c.length]); } }
  stars(n: number, x: number, y: number, z: number, c = ['#ffe45c', '#ffffff', '#ffb02e'], s = 0.2) { this.put(0, n, x, y, z, c, 4.5, 4, s, 0.6, 7); }
  confetti(n: number, x: number, y: number, z: number, c: string[]) { this.put(1, n, x, y, z, c, 6, 8, 0.19, 2.4, 5); }
  ring(x: number, y: number, z: number, c: string, s = 1.6, flat = false) { const m = new T.Mesh(new T.RingGeometry(0.72, 1, 28), new T.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, side: T.DoubleSide })); m.position.set(x, y, z); if (flat) m.rotation.x = -Math.PI / 2; m.userData.flat = flat; m.renderOrder = 4; this.group.add(m); this.rings.push({ m, t: 0, T: 0.34, s }); }
  update(dt: number, cam: T.Camera) {
    this.l.forEach((l, k) => { for (let i = l.length - 1; i >= 0; i--) { const p = l[i]; if ((p.t += dt) > p.T) { l.splice(i, 1); this.cols[k].splice(i, 1); continue; } p.vy -= p.g * dt; if (k) { const d = 1 - 1.6 * dt; p.vx *= d; p.vz *= d; p.vy = Math.max(p.vy, -2.4); } p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += p.vz * dt; p.r += p.w * dt; } const m = this.mesh[k]; m.count = l.length; l.forEach((p, i) => { this.o.position.set(p.x, p.y, p.z); this.o.quaternion.copy(cam.quaternion); this.o.rotateZ(p.r); if (k) this.o.rotateX(p.r * 1.7); this.o.scale.setScalar(p.s * Math.min(1, (1 - p.t / p.T) * 3)); this.o.updateMatrix(); m.setMatrixAt(i, this.o.matrix); m.setColorAt(i, this.c.set(this.cols[k][i])); }); m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; });
    for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i], u = (r.t += dt) / r.T; if (u >= 1) { this.group.remove(r.m); r.m.geometry.dispose(); (r.m.material as T.Material).dispose(); this.rings.splice(i, 1); continue; } r.m.scale.setScalar(r.s * (0.2 + 0.8 * (1 - (1 - u) ** 3))); (r.m.material as T.MeshBasicMaterial).opacity = 1 - u * u; if (!r.m.userData.flat) r.m.quaternion.copy(cam.quaternion); }
  }
}
