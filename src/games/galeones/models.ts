import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Island } from './world.ts';

/** Todo el arte es procedural: geometría facetada con color por vértice, una sola llamada de dibujo por objeto. */
const col = new T.Color();
function paint(g: T.BufferGeometry, c: string, shade = 0) {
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
type P3 = [number, number, number];
const at = (g: T.BufferGeometry, p: P3, r: P3 = [0, 0, 0], s: P3 = [1, 1, 1]) =>
  g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...s)));
const box = (w: number, h: number, d: number, c: string, p: P3, r?: P3, sh = 0.04) => paint(at(new T.BoxGeometry(w, h, d), p, r), c, sh);
const cyl = (a: number, b: number, h: number, c: string, p: P3, r?: P3, n = 7) => paint(at(new T.CylinderGeometry(a, b, h, n), p, r), c, 0.05);

/** Casco por secciones: [z, semiancho, altura de la borda]. */
function hull(color: string) {
  const st: [number, number, number][] = [[-4.6, 1.15, 2.7], [-3.4, 1.55, 2.25], [-1.2, 1.8, 1.7], [1.2, 1.75, 1.65], [3, 1.25, 1.95], [4.3, 0.5, 2.4], [5, 0.04, 2.7]];
  const rows = [[0.12, -0.9], [0.72, -0.35], [1, 0.62], [1.06, 0.95], [1, 1]]; // [fracción de ancho, altura; las dos últimas siguen la borda]
  const strip = (r0: number, r1: number, c: string) => {
    const v: number[] = [];
    const pt = (i: number, r: number, s: number): P3 => { const [z, w, h] = st[i]; return [w * rows[r][0] * s, r < 3 ? rows[r][1] : r === 3 ? h * 0.72 : h, z]; };
    for (let i = 0; i < st.length - 1; i++) for (const s of [1, -1]) {
      const a = pt(i, r0, s), b = pt(i + 1, r0, s), d = pt(i, r1, s), e = pt(i + 1, r1, s);
      v.push(...(s > 0 ? [a, d, b, b, d, e] : [a, b, d, b, e, d]).flat());
    }
    const a = pt(0, r0, 1), b = pt(0, r0, -1), d = pt(0, r1, 1), e = pt(0, r1, -1);
    v.push(...[a, b, d, b, e, d].flat());
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Array((v.length / 3) * 2).fill(0), 2));
    return paint(g, c, 0.05);
  };
  return [strip(0, 1, '#4a2030'), strip(1, 2, '#8a4630'), strip(2, 3, color), strip(3, 4, '#ffdf9a')];
}

export function shipGeometry(color: string) {
  const wood = '#a8613c', dark = '#5b2b2f', gold = '#ffd257';
  const parts = [
    ...hull(color),
    box(2.9, 0.12, 6.4, '#d99a5e', [0, 1.12, -0.2]), box(1.7, 0.12, 2, '#d99a5e', [0, 1.3, 3]),
    box(2.5, 1.1, 2, wood, [0, 1.9, -3.5]), box(2.8, 0.16, 2.3, dark, [0, 2.5, -3.5]),
    box(0.5, 0.45, 0.06, gold, [-0.65, 1.75, -4.72]), box(0.5, 0.45, 0.06, gold, [0.65, 1.75, -4.72]),
    cyl(0.13, 0.17, 8.2, dark, [0, 5, 0.9]), cyl(0.11, 0.15, 6.6, dark, [0, 4.6, -2.1]), cyl(0.06, 0.13, 3.4, dark, [0, 3.1, 5.5], [1.12, 0, 0]),
    cyl(0.07, 0.07, 4.6, dark, [0, 7.5, 0.95], [0, 0, Math.PI / 2]), cyl(0.07, 0.07, 3.6, dark, [0, 6.6, -2.05], [0, 0, Math.PI / 2]),
    cyl(0.42, 0.34, 0.5, wood, [0, 8.1, 0.9]), cyl(0.16, 0.16, 0.34, gold, [-1, 3.2, -4.4]), cyl(0.16, 0.16, 0.34, gold, [1, 3.2, -4.4]),
    paint(at(new T.TorusGeometry(0.42, 0.07, 4, 8), [0, 3.05, -2.8]), dark),
  ];
  for (const s of [-1, 1]) for (const z of [-1.4, 0, 1.5]) parts.push(cyl(0.16, 0.22, 1.3, '#2b1c33', [s * 1.75, 1.32, z], [0, 0, Math.PI / 2]));
  return mergeGeometries(parts.map((p) => p.deleteAttribute('normal') && p))!;
}
/** Velas hinchadas con franja del color del jugador. */
export function sailGeometry(color: string) {
  const sail = (w: number, h: number, y: number, z: number) => {
    const g = new T.PlaneGeometry(w, h, 6, 4), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w * 2, v = p.getY(i) / h * 2; p.setX(i, p.getX(i) * (1 - 0.12 * (v + 1) / 2)); p.setZ(i, (1 - u * u) * (1 - v * v * 0.7) * 1.05); }
    const n = paint(at(g, [0, y, z]), '#fff3d6', 0.03), a = n.attributes.color, q = n.attributes.position;
    for (let i = 0; i < q.count; i += 3) { const m = (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3 - y; if (Math.abs(m) < h * 0.2) for (let j = 0; j < 3; j++) col.set(color).toArray(a.array as Float32Array, (i + j) * 3); }
    return n;
  };
  const jib = new T.BufferGeometry(); jib.setAttribute('position', new T.Float32BufferAttribute([0, 7, 1.3, 0, 2.6, 2, 0.25, 3.6, 6.6], 3)); jib.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 2));
  return mergeGeometries([sail(4.3, 3.9, 5.4, 1.05), sail(3.3, 3, 5, -1.95), paint(jib, '#fff3d6')].map((p) => p.deleteAttribute('normal') && p))!;
}
export function flagGeometry(color: string) { return paint(at(new T.PlaneGeometry(1.7, 0.85, 4, 1), [0, 9.1, 0], [0, Math.PI / 2, 0]), color); }

export function chestGeometry() {
  return mergeGeometries([
    box(2, 1, 1.3, '#a4522f', [0, 0.5, 0]), paint(at(new T.CylinderGeometry(0.65, 0.65, 2, 8, 1, false, 0, Math.PI), [0, 1, 0], [0, 0, Math.PI / 2]), '#c46a3a', 0.05),
    box(0.22, 1.5, 1.42, '#ffd257', [-0.7, 0.75, 0]), box(0.22, 1.5, 1.42, '#ffd257', [0.7, 0.75, 0]), box(0.4, 0.5, 0.2, '#fff0a8', [0, 0.95, 0.68]),
  ].map((p) => p.deleteAttribute('normal') && p))!;
}
export function crateGeometry() {
  return mergeGeometries([box(1.5, 1.5, 1.5, '#3ad1c4', [0, 0.7, 0]), box(1.62, 0.28, 1.62, '#fff6df', [0, 0.7, 0]), box(0.28, 1.62, 1.62, '#fff6df', [0, 0.7, 0])].map((p) => p.deleteAttribute('normal') && p))!;
}
export function barrelGeometry() {
  return mergeGeometries([cyl(0.75, 0.75, 1.7, '#7a2a3d', [0, 0.6, 0], [0, 0, Math.PI / 2], 9), cyl(0.82, 0.82, 0.2, '#2b1c33', [-0.5, 0.6, 0], [0, 0, Math.PI / 2], 9), cyl(0.82, 0.82, 0.2, '#2b1c33', [0.5, 0.6, 0], [0, 0, Math.PI / 2], 9), cyl(0.06, 0.06, 0.7, '#ffe08a', [0, 1.6, 0])].map((p) => p.deleteAttribute('normal') && p))!;
}

const rnd = (s: number) => { const v = Math.sin(s * 127.1) * 43758.5453; return v - Math.floor(v); };
/** Montículo irregular de r a r·top, de y0 a y1. */
function mound(r: number, top: number, y0: number, y1: number, c: string, seed: number, n = 11) {
  const g = new T.CylinderGeometry(r * top, r, y1 - y0, n, 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.round(Math.atan2(p.getZ(i), p.getX(i)) * 20), k = 1 + (rnd(a + seed) - 0.5) * 0.22;
    p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
  }
  return paint(at(g, [0, (y0 + y1) / 2, 0]), c, 0.07);
}
function palm(x: number, z: number, y: number, s: number) {
  const out: T.BufferGeometry[] = [], lean = (s - 0.5) * 0.7, H = 4.2 + s * 1.6;
  for (let i = 0; i < 4; i++) out.push(cyl(0.16, 0.24, H / 4 + 0.1, i % 2 ? '#9a5a3a' : '#b06c44', [x + lean * (i / 3) ** 2 * 2, y + (H * (i + 0.5)) / 4, z], [0, 0, -lean * 0.25 * i], 5));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2, g = new T.ConeGeometry(0.5, 2.9, 3);
    out.push(paint(at(at(g, [0, 1.3, 0], [0, 0, 0], [1, 1, 0.25]), [x + lean * 2, y + H + 0.1, z], [Math.cos(a) * 1.95, 0, -Math.sin(a) * 1.95]), i % 2 ? '#1f9a5f' : '#2fbf6b', 0.06));
  }
  return out;
}
export function islandGeometry(o: Island, seed: number) {
  const r = o.r, g: T.BufferGeometry[] = [mound(r, 0.84, -1.6, 0.9, '#ffe2a6', seed), mound(r * 0.78, 0.7, 0.8, 2.2, o.k === 'roca' ? '#c98a6b' : '#4fc46a', seed + 3)];
  if (o.k === 'volcan') g.push(mound(r * 0.56, 0.62, 2, 8, '#8f4a58', seed + 5), mound(r * 0.35, 0.55, 7.8, 15, '#6d3550', seed + 9), cyl(r * 0.17, r * 0.19, 0.6, '#ff7a2f', [0, 14.9, 0], undefined, 9));
  if (o.k === 'faro') {
    for (let i = 0; i < 5; i++) g.push(cyl(1.5 - i * 0.14, 1.64 - i * 0.14, 2, i % 2 ? '#fff6e5' : '#ff5a4a', [0, 3 + i * 2, 0], undefined, 10));
    g.push(cyl(1.5, 1.5, 0.3, '#4a2030', [0, 12.1, 0], undefined, 10), cyl(0.7, 0.7, 1.3, '#ffe98a', [0, 12.9, 0], undefined, 8), paint(at(new T.ConeGeometry(1.3, 1.3, 10), [0, 14.2, 0]), '#ff5a4a'), box(2.4, 1.7, 2.2, '#fff0d0', [3, 2.9, 1]), box(2.8, 0.4, 2.6, '#d0473f', [3, 3.9, 1]));
  }
  if (o.k === 'roca') for (let i = 0; i < 5; i++) { const a = i * 1.3 + seed, d = r * 0.34 * (i ? 1 : 0), s = r * (0.45 - i * 0.045); g.push(paint(at(new T.DodecahedronGeometry(s), [Math.cos(a) * d, 2 + s * 0.6, Math.sin(a) * d], [a, a * 2, 0], [0.8, 1.35, 0.8]), i % 2 ? '#a8607a' : '#bd7468', 0.08)); }
  const n = o.k === 'palmeras' ? 7 : o.k === 'volcan' ? 6 : 2;
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + rnd(i + seed), d = r * (o.k === 'palmeras' && i < 2 ? 0.2 : 0.62); g.push(...palm(Math.cos(a) * d, Math.sin(a) * d, 1.6, rnd(i * 3 + seed))); }
  return mergeGeometries(g.map((p) => p.deleteAttribute('normal') && p))!;
}
