import * as T from 'three';
import { ball, box, cone, cyl, join, paint, at } from '../../client/lowpoly.ts';
import roseta from '../../client/img/roseta.png';
import { HD, HW, NET } from './court.ts';

const PURPLE = '#6d28d9';
const canvas = (w: number, h: number, f: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };

/** La plaza: pista de arena con la roseta en el centro, casas con balcones, naranjos, bombillas y vecinos mirando. */
export function makePlaza(scene: T.Scene, low: boolean) {
  const lit = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  scene.background = canvas(4, 256, (g) => { const l = g.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, '#150640'); l.addColorStop(0.55, '#4a1f9e'); l.addColorStop(1, '#c25bb4'); g.fillStyle = l; g.fillRect(0, 0, 4, 256); });
  scene.add(new T.HemisphereLight('#ffe7c4', '#5a3a9a', 2.3)); const key = new T.DirectionalLight('#fff0cf', 2); key.position.set(5, 14, 3); scene.add(key);

  // suelo de baldosas con la roseta en cada cruce
  const tiles = canvas(256, 256, (g) => { g.fillStyle = '#7d5bb8'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#8a68c6'; g.fillRect(0, 0, 128, 128); g.fillRect(128, 128, 128, 128); });
  tiles.wrapS = tiles.wrapT = T.RepeatWrapping; tiles.repeat.set(20, 20);
  const floor = new T.Mesh(new T.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: tiles })); floor.position.y = -0.06; scene.add(floor);
  const sand = canvas(512, 1024, (g) => {
    g.fillStyle = '#f6cf86'; g.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? '#e9ba68' : '#ffe1a4'; g.fillRect(Math.random() * 512, Math.random() * 1024, 3, 2); }
    g.fillStyle = '#ff5a4a38'; g.fillRect(0, 512, 512, 512); g.fillStyle = '#10c3b638'; g.fillRect(0, 0, 512, 512);
  });
  const mx = HW + 1.6, mz = HD + 2, pit = new T.Mesh(new T.PlaneGeometry(mx * 2, mz * 2).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: sand })); scene.add(pit);
  const line = (w: number, d: number, x: number, z: number) => box(w, 0.03, d, '#ffffff', [x, 0.02, z], undefined, 0);
  scene.add(new T.Mesh(join([line(HW * 2 + 0.12, 0.12, 0, HD), line(HW * 2 + 0.12, 0.12, 0, -HD), line(0.12, HD * 2, HW, 0), line(0.12, HD * 2, -HW, 0), line(0.1, 0.6, 0, HD - 0.3), line(0.1, 0.6, 0, 0.3 - HD),
    ...[[mx + 0.15, 0], [-mx - 0.15, 0]].map(([x]) => box(0.3, 0.3, mz * 2 + 0.6, '#5a2f8f', [x, 0.1, 0])), ...[mz + 0.15, -mz - 0.15].map((z) => box(mx * 2, 0.3, 0.3, '#5a2f8f', [0, 0.1, z]))]), lit));
  const tex = new T.TextureLoader().load(roseta); tex.colorSpace = T.SRGBColorSpace;
  const badge = (size: number, x: number, z: number, c: string, o: number, y = 0.03) => { const m = new T.Mesh(new T.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tex, color: c, transparent: true, opacity: o, depthWrite: false })); m.position.set(x, y, z); scene.add(m); return m; };
  badge(6.4, 0, 0, PURPLE, 0.62); badge(4.6, 0, 0, '#c4b5fd', 0.55, 0.035); badge(2.6, 0, 0, PURPLE, 0.7, 0.04);
  for (let i = 0; i < 4; i++) badge(3, i % 2 ? 10.5 : -10.5, i < 2 ? -7 : 7, '#c4b5fd', 0.5, -0.03);

  // red
  const net = canvas(512, 64, (g) => { g.strokeStyle = '#ffffffc0'; g.lineWidth = 2; for (let x = 0; x <= 512; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke(); } for (let y = 0; y <= 64; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); } });
  const mesh = new T.Mesh(new T.PlaneGeometry(HW * 2 + 1, 1.05), new T.MeshBasicMaterial({ map: net, transparent: true, side: T.DoubleSide, depthWrite: false })); mesh.position.y = NET - 0.55; scene.add(mesh);
  scene.add(new T.Mesh(join([box(HW * 2 + 1, 0.1, 0.05, '#ffffff', [0, NET, 0], undefined, 0), cyl(0.09, 0.11, NET + 0.35, '#ffc247', [HW + 0.55, NET / 2 + 0.1, 0]), cyl(0.09, 0.11, NET + 0.35, '#ffc247', [-HW - 0.55, NET / 2 + 0.1, 0])]), lit));

  // casas alrededor
  const houses: T.BufferGeometry[] = [], glow: T.BufferGeometry[] = [], cols = ['#ff9f6e', '#ffd27a', '#f58ba0', '#8fd6c0', '#ffc0a0', '#b7a2f0'];
  const house = (x: number, z: number, ry: number, i: number) => {
    const h = 8 + ((i * 37) % 5), put = (g: T.BufferGeometry) => g.applyMatrix4(new T.Matrix4().makeRotationY(ry).setPosition(x, 0, z));
    houses.push(put(box(7.4, h, 5, cols[i % cols.length], [0, h / 2, 0])), put(box(7.8, 0.5, 5.4, '#b5533f', [0, h, 0])), put(box(1.7, 2.8, 0.2, '#5b2b6b', [-2, 1.4, 2.5])), put(box(3, 0.18, 1.3, i % 2 ? '#ff5a4a' : '#10c3b6', [1.3, 3, 3.1], [0.25, 0, 0])));
    glow.push(put(box(2.4, 1.7, 0.15, '#ffe08a', [1.3, 1.6, 2.5], undefined, 0)));
    for (let y = 4.6; y < h - 1; y += 2.7) for (const wx of [-2, 1.8]) {
      const on = ((i * 7 + y * 3 + wx * 5) | 0) % 3; (on ? glow : houses).push(put(box(1.2, 1.6, 0.12, on ? '#ffdf8a' : '#4a3a7a', [wx, y, 2.5], undefined, 0)));
      houses.push(put(box(1.8, 0.14, 0.8, '#fff0d8', [wx, y - 0.9, 2.9])), put(box(1.8, 0.1, 0.06, '#3a2a5a', [wx, y - 0.25, 3.25]))); for (let b = -0.8; b <= 0.8; b += 0.4) houses.push(put(box(0.05, 0.6, 0.05, '#3a2a5a', [wx + b, y - 0.55, 3.25])));
      if (on === 2) houses.push(put(ball(0.28, '#3fb060', [wx - 0.5, y - 0.6, 3.3], [1, 0.8, 1], 0)), put(ball(0.22, '#ff6fb5', [wx + 0.3, y - 0.6, 3.35], [1, 0.8, 1], 0)));
    }
  };
  for (let i = 0; i < 5; i++) { house((i - 2) * 7.9, -21, 0, i); house((i - 2) * 7.9, 21, Math.PI, i + 5); house(-20, (i - 2) * 7.9, Math.PI / 2, i + 2); house(20, (i - 2) * 7.9, -Math.PI / 2, i + 7); }
  // naranjos y barreras
  for (const x of [-10.5, 10.5]) for (const z of [-12, 0, 12]) { houses.push(box(1.7, 0.6, 1.7, '#e8d5f5', [x, 0.3, z]), cyl(0.16, 0.22, 2, '#8a5636', [x, 1.5, z]), ball(1.35, '#2f9e58', [x, 3.2, z], [1, 0.95, 1], 1, 0.1)); for (let k = 0; k < 7; k++) { const a = k * 2.4; glow.push(ball(0.15, '#ffa52e', [x + Math.cos(a) * 1.25, 3.1 + Math.sin(k * 1.7) * 0.7, z + Math.sin(a) * 1.25], [1, 1, 1], 0, 0)); } }
  scene.add(new T.Mesh(join(houses), lit), new T.Mesh(join(glow), new T.MeshBasicMaterial({ vertexColors: true })));

  // bombillas en guirnalda
  const bulbs: [number, number, number][] = [], wires: number[] = [];
  const string = (a: [number, number, number], b: [number, number, number]) => { let p: number[] | null = null; for (let i = 0; i <= 14; i++) { const u = i / 14, q: [number, number, number] = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * 1.7, a[2] + (b[2] - a[2]) * u]; if (i % 14) bulbs.push(q); if (p) wires.push(...p, ...q); p = [...q]; } };
  for (const z of [-13, -6.5, 6.5, 13]) { string([-17, 7, z], [0, 6.4, z * 0.8]); string([0, 6.4, z * 0.8], [17, 7, z]); }
  const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wires, 3)); scene.add(new T.LineSegments(wg, new T.LineBasicMaterial({ color: '#2a1650' })));
  const lamps = new T.InstancedMesh(new T.IcosahedronGeometry(0.17, 1), new T.MeshBasicMaterial(), bulbs.length), m4 = new T.Matrix4(), pal = ['#ffe9a0', '#ff8f6b', '#8ff0e0', '#ffe9a0', '#ff9fd0'].map((c) => new T.Color(c)); bulbs.forEach((p, i) => { lamps.setMatrixAt(i, m4.makeTranslation(...p)); lamps.setColorAt(i, pal[i % pal.length]); }); scene.add(lamps);

  // vecinos
  const n = low ? 44 : 78, seat = Array.from({ length: n }, (_, i) => { const s = i % 2 ? 1 : -1, row = Math.floor(i / 2) % 2, k = Math.floor(i / 4); return { x: s * (7.6 + row * 1.15), z: (k / (n / 4)) * 21 - 10.5 + row * 0.5 + Math.random() * 0.3, y: row * 0.35, r: s > 0 ? -Math.PI / 2 : Math.PI / 2, p: Math.random() * 6 }; });
  const person = join([cyl(0.25, 0.34, 1, '#ffffff', [0, 0.55, 0], undefined, 6), ball(0.27, '#f2b48c', [0, 1.28, 0], [1, 1, 1], 1, 0), ball(0.285, '#5a3326', [0, 1.36, -0.05], [1, 0.85, 1], 1, 0), cyl(0.07, 0.07, 0.6, '#f2b48c', [0.34, 1, 0.05], [0, 0, -0.5], 5), cyl(0.07, 0.07, 0.6, '#f2b48c', [-0.34, 1, 0.05], [0, 0, 0.5], 5)]);
  const fans = new T.InstancedMesh(person, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }), n); fans.frustumCulled = false; const fc = ['#ff8f7f', '#7fe0d6', '#ffd97f', '#c9b2ff', '#ffb0d5', '#ffffff'].map((c) => new T.Color(c)); seat.forEach((_, i) => fans.setColorAt(i, fc[i % fc.length])); scene.add(fans);
  const o = new T.Object3D();
  return { tex, update(t: number, joy: number) { seat.forEach((s, i) => { o.position.set(s.x, s.y + Math.abs(Math.sin(t * (joy > 0 ? 9 : 2.2) + s.p)) * (0.06 + joy * 0.55), s.z); o.rotation.set(0, s.r + Math.sin(t + s.p) * 0.2, 0); o.updateMatrix(); fans.setMatrixAt(i, o.matrix); }); fans.instanceMatrix.needsUpdate = true; } };
}

const SKIN = ['#f2b48c', '#c98256', '#8a5236', '#f7c9a5'], HAIR = ['#3a2030', '#8a4a24', '#1f1a2c', '#e0a040'];
export interface Rig { g: T.Group; legs: T.Object3D[]; arms: T.Object3D[]; body: T.Object3D }
export function makePlayer(team: string, color: string, i: number): Rig {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }), skin = SKIN[i % 4], hair = HAIR[(i * 3) % 4], g = new T.Group(), body = new T.Group(); g.add(body);
  const limb = (geo: T.BufferGeometry, x: number, y: number, p: T.Object3D) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, 0); p.add(m); return m; };
  const parts = [cyl(0.3, 0.25, 0.68, team, [0, 1.12, 0], undefined, 8), cyl(0.27, 0.29, 0.3, '#2a1650', [0, 0.7, 0], undefined, 8), box(0.3, 0.22, 0.02, '#ffffff', [0, 1.18, -0.29], undefined, 0), cyl(0.09, 0.1, 0.14, skin, [0, 1.52, 0]), ball(0.29, skin, [0, 1.8, 0], [1, 1.05, 0.95], 1, 0), paint(at(new T.CylinderGeometry(0.3, 0.3, 0.1, 10), [0, 1.88, 0]), color),
    ball(0.045, '#201030', [-0.1, 1.79, 0.26], [1, 1.4, 0.6], 0, 0), ball(0.045, '#201030', [0.1, 1.79, 0.26], [1, 1.4, 0.6], 0, 0)];
  if (i % 3 === 0) parts.push(ball(0.3, hair, [0, 1.95, -0.05], [1, 0.62, 1], 1)); else if (i % 3 === 1) parts.push(ball(0.3, hair, [0, 1.94, -0.06], [1, 0.66, 1], 1), ball(0.17, hair, [0, 2, -0.34], [1, 1.5, 1], 0)); else for (let k = 0; k < 6; k++) parts.push(cone(0.11, 0.3, hair, [Math.cos(k * 1.05) * 0.17, 2.08, Math.sin(k * 1.05) * 0.15], [0, 0, 0], 4));
  body.add(new T.Mesh(join(parts), mat));
  const arm = () => join([cyl(0.09, 0.08, 0.3, team, [0, -0.12, 0], undefined, 6), cyl(0.07, 0.065, 0.42, skin, [0, -0.42, 0], undefined, 6), ball(0.095, skin, [0, -0.66, 0], [1, 1, 1], 0)]), leg = () => join([cyl(0.11, 0.08, 0.6, skin, [0, -0.28, 0], undefined, 6), box(0.16, 0.1, 0.3, color, [0, -0.57, 0.05])]);
  return { g, body, arms: [limb(arm(), -0.38, 1.4, body), limb(arm(), 0.38, 1.4, body)], legs: [limb(leg(), -0.14, 0.62, g), limb(leg(), 0.14, 0.62, g)] };
}
export const makeBall = () => new T.Mesh(join([ball(0.24, '#ffffff', [0, 0, 0], [1, 1, 1], 2, 0), paint(new T.TorusGeometry(0.235, 0.035, 5, 18), PURPLE), paint(at(new T.TorusGeometry(0.235, 0.035, 5, 18), [0, 0, 0], [Math.PI / 2, 0, 0]), '#ffc247')]), new T.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.25 }));
