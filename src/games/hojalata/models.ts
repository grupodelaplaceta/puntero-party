import * as T from 'three';
import { at, ball, box, cone, cyl, join, paint, Sparks } from '../../client/lowpoly.ts';
import { toon } from '../../client/avatar3d.ts';
import { K } from './track.ts';

const TIN = '#c3ced8', RED = '#e8432f', DARK = '#33415c', EYE = '#ffe45c', BRASS = '#e5a93a';
const eye = (x: number, y: number, z: number, r: number) => [cyl(r * 1.25, r * 1.25, 0.16, DARK, [x, y, z], [Math.PI / 2, 0, 0], 10), cyl(r, r, 0.2, EYE, [x, y, z + 0.02], [Math.PI / 2, 0, 0], 10), cyl(r * 0.42, r * 0.42, 0.24, '#1a1a2a', [x, y, z + 0.03], [Math.PI / 2, 0, 0], 8)];
const rivets = (r: number, y: number, n: number) => Array.from({ length: n }, (_, i) => ball(0.07, BRASS, [Math.cos((i / n) * 6.28) * r, y, Math.sin((i / n) * 6.28) * r], [1, 1, 1], 0, 0));

/** Cada robot: cuerpo fijo y una pieza que se mueve (hélice, rueda, alas, tapa). Miran hacia +z, al tren. */
export function foeParts(k: number): { body: T.BufferGeometry; part?: T.BufferGeometry; at?: [number, number, number] } {
  if (k === K.drone) return {
    body: join([ball(0.85, RED, [0, 0, 0], [1, 0.92, 1], 3, 0), cyl(0.87, 0.87, 0.2, TIN, [0, -0.05, 0], undefined, 12), ...rivets(0.9, -0.05, 9), ...eye(0, 0.12, 0.78, 0.34), cyl(0.07, 0.07, 0.6, DARK, [0, 1, 0]), box(0.2, 0.55, 0.2, TIN, [-0.6, -0.85, 0.15], [0, 0, 0.3]), box(0.2, 0.55, 0.2, TIN, [0.6, -0.85, 0.15], [0, 0, -0.3]), cone(0.16, 0.34, DARK, [-0.72, -1.2, 0.15], [Math.PI, 0, 0], 4), cone(0.16, 0.34, DARK, [0.72, -1.2, 0.15], [Math.PI, 0, 0], 4)]),
    part: join([box(2.3, 0.05, 0.3, '#f4f7fa', [0, 0, 0], [0.25, 0, 0]), box(0.3, 0.05, 2.3, '#f4f7fa', [0, 0, 0], [0, 0, 0.25]), ball(0.17, BRASS, [0, 0, 0], [1, 1, 1], 0)]), at: [0, 1.3, 0],
  };
  if (k === K.wheel) return {
    body: join([box(1.7, 1.25, 1.2, '#2f8f86', [0, 0.95, 0]), box(1.85, 0.2, 1.35, TIN, [0, 1.6, 0]), box(1.85, 0.2, 1.35, TIN, [0, 0.35, 0]), ...eye(-0.42, 1.05, 0.62, 0.24), ...eye(0.42, 1.05, 0.62, 0.24), box(0.9, 0.14, 0.1, DARK, [0, 0.58, 0.64]), cyl(0.2, 0.26, 0.7, DARK, [0.5, 2, -0.2]), box(0.18, 1.1, 0.18, TIN, [-0.62, -0.25, 0]), box(0.18, 1.1, 0.18, TIN, [0.62, -0.25, 0]), cyl(0.12, 0.12, 0.9, RED, [-1.15, 0.9, 0.4], [Math.PI / 2.4, 0, 0]), cyl(0.12, 0.12, 0.9, RED, [1.15, 0.9, 0.4], [Math.PI / 2.4, 0, 0])]),
    part: join([paint(at(new T.TorusGeometry(0.72, 0.24, 6, 14), [0, 0, 0], [0, Math.PI / 2, 0]), DARK, 0.1), ...[0, 1, 2].map((i) => box(0.12, 1.3, 0.12, BRASS, [0, 0, 0], [(i * Math.PI) / 3, 0, 0]))]), at: [0, -0.6, 0],
  };
  if (k === K.keg) return { body: join([cyl(0.68, 0.68, 1.5, '#f39a2b', [0, 0, 0], undefined, 10), cyl(0.74, 0.74, 0.2, DARK, [0, 0.5, 0], undefined, 10), cyl(0.74, 0.74, 0.2, DARK, [0, -0.5, 0], undefined, 10), box(0.16, 0.55, 0.06, '#1a1a2a', [0, 0.05, 0.69]), ball(0.1, '#1a1a2a', [0, -0.27, 0.68], [1, 1, 0.5], 0), cyl(0.05, 0.05, 0.5, '#fff', [0, 1, 0]), ball(0.22, '#ff4a2a', [0, 1.3, 0], [1, 1.4, 1], 0, 0), ball(0.12, '#fff2a8', [0, 1.28, 0.1], [1, 1.4, 1], 0, 0)]) };
  if (k === K.gold) return { body: join([ball(0.68, '#ffc21f', [0, 0, 0], [1, 0.9, 1.15], 3, 0), ...eye(0, 0.1, 0.72, 0.25), cone(0.22, 0.6, '#fff0a0', [0, 0.85, 0]), cone(0.3, 0.7, '#e09a10', [0, 0, -0.95], [-Math.PI / 2, 0, 0])]), part: join([-1, 1].map((s) => box(1.3, 0.07, 0.6, '#fff0a0', [s * 1.15, 0.25, -0.1], [0, 0, s * 0.3]))), at: [0, 0, 0] };
  if (k === K.boss) return {
    body: join([cyl(2.5, 2.9, 3.6, RED, [0, 0, 0], undefined, 24), cyl(2.65, 2.65, 0.35, TIN, [0, 1.6, 0], undefined, 12), cyl(3, 3, 0.35, TIN, [0, -1.6, 0], undefined, 12), ball(2.4, RED, [0, 1.9, 0], [1, 0.55, 1], 3, 0), cyl(0.6, 0.45, 1.5, DARK, [0, 3.6, 0]), cyl(0.8, 0.8, 0.25, BRASS, [0, 4.3, 0]), ...eye(-1.05, 2.1, 2, 0.5), ...eye(1.05, 2.1, 2, 0.5), box(1.1, 0.25, 0.3, DARK, [-1.05, 2.8, 2.2], [0, 0, -0.35]), box(1.1, 0.25, 0.3, DARK, [1.05, 2.8, 2.2], [0, 0, 0.35]), ...rivets(2.95, -1.6, 14),
      cyl(1.15, 1.15, 0.4, DARK, [0, -0.1, 2.6], [Math.PI / 2, 0, 0], 12), ball(0.82, '#fff27a', [0, -0.1, 2.65], [1, 1, 0.6], 1, 0), ball(0.5, '#ffffff', [0, -0.1, 2.9], [1, 1, 0.5], 1, 0),
      ...[-1, 1].flatMap((s) => [cyl(0.3, 0.3, 2.4, TIN, [s * 3.5, 0.2, 0.6], [0.5, 0, s * 0.9]), ball(0.62, DARK, [s * 4.4, -0.7, 1.2], [1, 1, 1], 0), cone(0.34, 1.4, BRASS, [s * 4.15, -1.6, 1.7], [Math.PI - 0.3, 0, s * 0.3], 4), cone(0.34, 1.4, BRASS, [s * 4.85, -1.6, 1.7], [Math.PI - 0.3, 0, -s * 0.3], 4)])]),
    part: join([cyl(1.2, 1.2, 0.3, TIN, [0, 0, 0], [Math.PI / 2, 0, 0], 12), cyl(0.75, 0.75, 0.36, RED, [0, 0, 0], [Math.PI / 2, 0, 0], 12), box(0.9, 0.16, 0.2, BRASS, [0, 0, 0.2])]), at: [0, -0.1, 2.95],
  };
  const mail = k === K.mail, c = mail ? '#ff7fb6' : '#39c6e6';
  return { body: join([ball(1.05, c, [0, 0.9, 0], [1, 1.12, 1], 3, 0), cone(0.16, 0.3, c, [0, -0.3, 0], undefined, 5), ...[-0.4, 0.4].map((x) => cyl(0.025, 0.025, 1, DARK, [x * 0.7, -0.65, 0], [0, 0, x * 0.5], 4)), ...(mail ? [box(1.15, 0.75, 0.16, '#ffffff', [0, -1.35, 0]), box(0.72, 0.07, 0.2, '#ff7fb6', [-0.25, -1.24, 0.01], [0, 0, -0.55]), box(0.72, 0.07, 0.2, '#ff7fb6', [0.25, -1.24, 0.01], [0, 0, 0.55]), ball(0.2, RED, [-0.12, 1.1, 1], [1, 1, 0.5], 0, 0), ball(0.2, RED, [0.12, 1.1, 1], [1, 1, 0.5], 0, 0), cone(0.27, 0.36, RED, [0, 0.88, 1], [Math.PI, 0, 0], 4, 0)] : [box(0.95, 0.8, 0.8, '#c98444', [0, -1.45, 0]), box(1.02, 0.16, 0.87, '#fff6df', [0, -1.45, 0])])]) };
}

/** Valle nevado que se aleja: el tren avanza y todo pasa hacia el fondo. */
export function makeValley(scene: T.Scene, low: boolean) {
  const lit = toon(), sky = document.createElement('canvas'); sky.width = 4; sky.height = 256; const g = sky.getContext('2d')!, l = g.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, '#2f9fd6'); l.addColorStop(0.5, '#aee6f6'); l.addColorStop(0.62, '#f2fbff'); g.fillStyle = l; g.fillRect(0, 0, 4, 256);
  const bg = new T.CanvasTexture(sky); bg.colorSpace = T.SRGBColorSpace; scene.background = bg; scene.fog = new T.Fog('#dcf3fb', 45, 125);
  scene.add(new T.HemisphereLight('#ffffff', '#8fb9d8', 2.3)); const sun = new T.DirectionalLight('#fff2d0', 2.4); sun.position.set(-8, 12, 9); scene.add(sun);
  const snow = new T.Mesh(new T.PlaneGeometry(300, 190, 40, 26).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: '#f3faff', flatShading: true })), p = snow.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = Math.abs(p.getX(i)); p.setY(i, x < 9 ? -0.25 : Math.sin(x * 0.2 + p.getZ(i) * 0.1) * 0.9 + (x - 9) * 0.09); } snow.position.z = -80; scene.add(snow);
  // montañas quietas al fondo
  const hills: T.BufferGeometry[] = []; for (let i = 0; i < 15; i++) { const x = (i - 7) * 17 + Math.sin(i * 9) * 6, h = 20 + ((i * 13) % 17), z = -112 - ((i * 7) % 14); hills.push(cone(15, h, i % 2 ? '#8fb6d0' : '#7ba6c6', [x, h / 2 - 3, z], [0, i, 0], 6, 0.05), cone(15 * 0.42, h * 0.42, '#ffffff', [x, h - 3 - h * 0.2, z + 0.25], [0, i, 0], 6, 0.02)); }
  scene.add(new T.Mesh(join(hills), new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false })));
  // vía
  scene.add(new T.Mesh(join([box(0.16, 0.2, 150, '#6b7f95', [-1.15, 0.05, -76]), box(0.16, 0.2, 150, '#6b7f95', [1.15, 0.05, -76]), box(4.6, 0.2, 150, '#d3dfe8', [0, -0.17, -76])]), lit));
  const LEN = 132, inst = (geo: T.BufferGeometry, n: number) => { const m = new T.InstancedMesh(geo, lit, n); m.frustumCulled = false; scene.add(m); return m; }, o = new T.Object3D();
  const ties = inst(box(3.4, 0.14, 0.5, '#7a5240', [0, 0, 0]), 66), N = low ? 60 : 110;
  const pine = join([cyl(0.25, 0.32, 1.4, '#6a4634', [0, 0.6, 0], undefined, 5), cone(1.9, 2.5, '#2b8a66', [0, 2.1, 0], undefined, 12, 0.02), cone(1.5, 2.2, '#36a077', [0, 3.5, 0], undefined, 12, 0.02), cone(1, 1.9, '#46b78a', [0, 4.8, 0], undefined, 12, 0.02), cone(0.62, 0.95, '#ffffff', [0, 5.45, 0], undefined, 12, 0), cone(1.12, 0.62, '#ffffff', [0, 4.4, 0], undefined, 12, 0), cone(1.6, 0.6, '#ffffff', [0, 3.05, 0], undefined, 12, 0)]);
  const trees = inst(pine, N), seed = Array.from({ length: N }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (8 + Math.random() ** 1.5 * 46), z: Math.random() * LEN, s: 0.8 + Math.random() * 0.9, r: Math.random() * 6 }));
  const poles = inst(join([cyl(0.13, 0.17, 7, '#6a4634', [0, 3.5, 0]), box(2.2, 0.16, 0.16, '#6a4634', [0, 6.4, 0]), ball(0.14, '#39c6e6', [-0.9, 6.6, 0], [1, 1, 1], 0), ball(0.14, '#39c6e6', [0.9, 6.6, 0], [1, 1, 1], 0)]), 6);
  const flakes = low ? 120 : 260, fg = new T.BufferGeometry(), fp = new Float32Array(flakes * 3); for (let i = 0; i < flakes; i++) { fp[i * 3] = (Math.random() - 0.5) * 34; fp[i * 3 + 1] = Math.random() * 15; fp[i * 3 + 2] = -Math.random() * 45; } fg.setAttribute('position', new T.BufferAttribute(fp, 3)); const fall = new T.Points(fg, new T.PointsMaterial({ color: '#ffffff', size: 0.16 })); fall.frustumCulled = false; scene.add(fall);
  // barandilla del vagón, en primer plano
  const rail: T.BufferGeometry[] = [box(9, 0.14, 0.16, BRASS, [0, 2.28, -2.1]), box(9, 0.1, 0.1, BRASS, [0, 2.17, -2.1]), box(9, 0.4, 1.4, '#8f2f2a', [0, 0.9, -1.8])]; for (let x = -4; x <= 4; x += 0.8) rail.push(cyl(0.045, 0.045, 1, BRASS, [x, 1.75, -2.1], undefined, 6)); scene.add(new T.Mesh(join(rail), lit));
  let run = 0;
  return { update(dt: number, t: number, sparks: Sparks) {
    const v = 23 * dt; run += v;
    for (let i = 0; i < 66; i++) { o.position.set(0, -0.02, -((i * 2 + run) % LEN) - 1); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); ties.setMatrixAt(i, o.matrix); } ties.instanceMatrix.needsUpdate = true;
    seed.forEach((q, i) => { q.z += v; if (q.z > LEN) { q.z -= LEN; q.x = (i % 2 ? 1 : -1) * (8 + Math.random() ** 1.5 * 46); } o.position.set(q.x, (Math.abs(q.x) - 9) * 0.07 - 0.3, -q.z); o.rotation.set(0, q.r, 0); o.scale.setScalar(q.s); o.updateMatrix(); trees.setMatrixAt(i, o.matrix); }); trees.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 6; i++) { o.position.set(6.2, -0.3, -((i * 22 + run) % LEN)); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); poles.setMatrixAt(i, o.matrix); } poles.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < flakes; i++) { fp[i * 3 + 1] -= dt * 2.4; fp[i * 3 + 2] -= v * 0.8; fp[i * 3] += Math.sin(t + i) * dt; if (fp[i * 3 + 1] < -0.5 || fp[i * 3 + 2] < -46) { fp[i * 3] = (Math.random() - 0.5) * 34; fp[i * 3 + 1] = 2 + Math.random() * 13; fp[i * 3 + 2] = -Math.random() * 20; } } fg.attributes.position.needsUpdate = true;
    if (Math.random() < dt * 7) sparks.add(1, -2 + Math.random() * 4, 10.5, -14, { c: ['#ffffff', '#e4eef5'], v: 0.5, up: 0.6, s: 0.8, life: 2, g: 0, grow: 1, dz: -14 });
  } };
}
