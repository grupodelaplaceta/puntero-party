import * as T from 'three';
import { clamp, dist, lerp, lerpAngle, wrapAngle } from '../../shared/util.ts';
import { TEAM_COLORS } from '../../shared/types.ts';
import { h, mmss, padButton, SnapBuffer, type ClientCtx, type ClientGame } from '../../client/kit.ts';
import { inkGeometry, inkMaterial, makeDoll, type Doll } from '../../client/avatar3d.ts';
import { AutoQuality } from '../../client/lowpoly.ts';
import { barrelGeometry, chestGeometry, crateGeometry, flagGeometry, islandGeometry, sailGeometry, shipGeometry } from './models.ts';
import { makeSea, makeSky, SKY, SUN, wave } from './sea.ts';
import { F, flight, HP, MAPS, POWERS, R, RANGE, RELOAD, type ShipRow, type Snap } from './world.ts';
import './style.css';

interface View { cap: Doll; id: string; g: T.Group; sails: T.Mesh; flag: T.Mesh; shield: T.Mesh; label: HTMLElement; hp: HTMLElement; wake: T.Mesh; trail: number[]; trailT: number; x: number; z: number; h: number; v: number; sink: number; hit: number; cheer: number; smoke: number; flags: number; roll: number }
interface Part { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; s: number; grow: number; g: number; c: T.Color }
interface Ball { x0: number; z0: number; x1: number; z1: number; t: number; T: number }

const TRAIL = 22, PARTS = 320, M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), O = new T.Object3D();

export default function create(): ClientGame {
  let c: ClientCtx, ren: T.WebGLRenderer, scene: T.Scene, cam: T.PerspectiveCamera;
  let sea: ReturnType<typeof makeSea> | null = null, sky: ReturnType<typeof makeSky>;
  const buf = new SnapBuffer<Snap>(), ships = new Map<string, View>(), parts: Part[] = [], balls: Ball[] = [];
  let pm: T.InstancedMesh, bm: T.InstancedMesh, chests: T.InstancedMesh, crates: T.InstancedMesh, barrels: T.InstancedMesh, beams: T.InstancedMesh;
  let target: T.Group, arc: T.InstancedMesh, wood: T.MeshLambertMaterial, cloth: T.MeshLambertMaterial;
  let camA = 0, shake = 0, ratio = 1, slow = 0, now = 0, playing = false, lastGold = 0, deadT = 0, started = false;
  const aim = { x: 0, z: 0 };
  const ui: Record<string, HTMLElement> = {};
  let fire: ReturnType<typeof padButton>, sail: ReturnType<typeof padButton>, power: ReturnType<typeof padButton>, map: CanvasRenderingContext2D;
  const junk: { dispose(): void }[] = [];
  const keep = <X extends { dispose(): void }>(x: X) => { junk.push(x); return x; };

  const spark = (n: number, x: number, y: number, z: number, o: { c: string[]; v: number; up: number; s: number; life: number; g?: number; grow?: number }) => {
    if (c.lowQuality) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      if (parts.length >= PARTS) parts.shift();
      const a = Math.random() * 6.28, v = o.v * (0.3 + Math.random() * 0.7), l = o.life * (0.6 + Math.random() * 0.6);
      parts.push({ x, y, z, vx: Math.cos(a) * v, vy: o.up * (0.4 + Math.random() * 0.8), vz: Math.sin(a) * v, life: l, max: l, s: o.s * (0.6 + Math.random() * 0.8), grow: o.grow ?? 0, g: o.g ?? 14, c: new T.Color(o.c[i % o.c.length]) });
    }
  };
  /** Sonido situado: a la izquierda o derecha de la cámara y más flojo cuanto más lejos. */
  const hear = (n: Parameters<ClientCtx['sfx']>[0], x: number, z: number, far = 95) => { const me = ships.get(c.meId); if (!me) return; const a = wrapAngle(Math.atan2(x - me.x, z - me.z) - camA), d = dist(me.x, me.z, x, z); c.sfx(n, { pan: d < 4 ? 0 : -Math.sin(a) * 0.85, vol: clamp(1.1 - d / far, 0, 1) }); };
  const near = (x: number, z: number) => { const me = ships.get(c.meId); return me ? dist(me.x, me.z, x, z) : 99; };

  const inst = (g: T.BufferGeometry, m: T.Material, n: number) => { const i = new T.InstancedMesh(keep(g), keep(m), n); i.count = 0; i.frustumCulled = false; scene.add(i); return i; };

  function view(id: string): View {
    const old = ships.get(id); if (old) return old;
    const p = c.player(id), color = p?.color ?? '#fff', g = new T.Group();
    const hullC = c.round.ruleset === 'teams' && p ? TEAM_COLORS[p.team] : color;
    const hg = keep(shipGeometry(hullC)); g.add(new T.Mesh(hg, wood)); if (!c.lowQuality || id === c.meId) g.add(new T.Mesh(keep(inkGeometry(hg)), line));
    const sails = new T.Mesh(keep(sailGeometry(hullC)), cloth), flag = new T.Mesh(keep(flagGeometry(color)), cloth); g.add(sails, flag);
    const cap = makeDoll(p?.look ?? 0, color, color, !c.lowQuality); cap.g.position.set(0, 2.55, -3.3); cap.g.scale.setScalar(1.5); g.add(cap.g); junk.push(cap); cap.arms.forEach((a, i) => { a.rotation.x = -1.2; a.rotation.z = i ? -0.15 : 0.15; });
    const shield = new T.Mesh(keep(new T.IcosahedronGeometry(6.6, 1)), keep(new T.MeshBasicMaterial({ color: '#8ff5ff', transparent: true, opacity: 0.2, depthWrite: false, wireframe: false })));
    shield.add(new T.Mesh(shield.geometry, keep(new T.MeshBasicMaterial({ color: '#d5fcff', wireframe: true, transparent: true, opacity: 0.35 })))); shield.position.y = 2; shield.scale.y = 0.8; g.add(shield);
    scene.add(g);
    const wg = keep(new T.BufferGeometry()); wg.setAttribute('position', new T.BufferAttribute(new Float32Array(TRAIL * 6), 3)); wg.setAttribute('a', new T.BufferAttribute(new Float32Array(TRAIL * 2), 1));
    const ix: number[] = []; for (let i = 0; i < TRAIL - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); wg.setIndex(ix);
    const wake = new T.Mesh(wg, keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'attribute float a; varying float k; void main(){ k=a; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float k; void main(){ gl_FragColor=vec4(1.,.98,.92,k*.5); }' })));
    wake.frustumCulled = false; scene.add(wake);
    const label = h('div', 'gl-tag', '', ui.tags); h('b', '', p?.name ?? '', label).style.background = hullC; const bar = h('i', '', '', label), hp = h('u', '', '', bar);
    if (id === c.meId) label.style.display = 'none';
    const v: View = { cap, id, g, sails, flag, shield, label, hp, wake, trail: [], trailT: 0, x: 0, z: 0, h: 0, v: 0, sink: 0, hit: 0, cheer: 0, smoke: 0, flags: 0, roll: 0 };
    ships.set(id, v); return v;
  }

  function land(m: number) {
    sea = makeSea(MAPS[m], c.lowQuality); keep(sea.mesh.geometry); keep(sea.mesh.material as T.Material); scene.add(sea.mesh);
    MAPS[m].forEach((o, i) => { const g = new T.Mesh(keep(islandGeometry(o, i * 17 + m * 5 + 1)), wood); g.position.set(o.x, 0, o.z); g.userData = o; scene.add(g); });
  }

  function say(t: string, cls = '') { const e = h('p', cls, t, ui.feed); setTimeout(() => e.remove(), 2800); while (ui.feed.children.length > 3) ui.feed.firstChild!.remove(); }
  function pop(t: string, cls: string) { const e = h('span', cls, t, ui.pops); setTimeout(() => e.remove(), 1100); }

  function drawMap(s: Snap) {
    const W = 148, k = W / 2 / (R + 6), g = map, p = (x: number, z: number): [number, number] => [W / 2 - x * k, W / 2 - z * k];
    g.clearRect(0, 0, W, W); g.fillStyle = 'rgba(10,70,92,.78)'; g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 2, 0, 7); g.fill();
    if (s.r) { g.fillStyle = 'rgba(120,40,160,.7)'; g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 2, 0, 7); g.arc(W / 2, W / 2, s.r * k, 0, 7, true); g.fill(); }
    g.fillStyle = '#ffe2a6'; for (const o of MAPS[s.m]) { g.beginPath(); g.arc(...p(o.x, o.z), o.r * k, 0, 7); g.fill(); }
    g.fillStyle = '#ffd23e'; for (const [, x, z, v] of s.c) { const [a, b] = p(x, z), q = v > 20 ? 5 : 2.5; g.fillRect(a - q, b - q, q * 2, q * 2); }
    g.fillStyle = '#7ff5e8'; for (const [, x, z] of s.k) { const [a, b] = p(x, z); g.fillRect(a - 2.5, b - 2.5, 5, 5); }
    for (const v of ships.values()) {
      if (v.flags & (F.dead | F.out)) continue;
      const me = v.id === c.meId, q = me ? 8 : 6; g.save(); g.translate(...p(v.x, v.z)); g.rotate(-v.h);
      g.fillStyle = c.player(v.id)?.color ?? '#fff'; g.strokeStyle = me ? '#fff' : 'rgba(0,0,0,.45)'; g.lineWidth = me ? 2.5 : 1.5;
      g.beginPath(); g.moveTo(0, -q); g.lineTo(q * 0.7, q * 0.8); g.lineTo(-q * 0.7, q * 0.8); g.closePath(); g.fill(); g.stroke(); g.restore();
    }
  }

  function hud(s: Snap, me: ShipRow | undefined) {
    ui.time.textContent = mmss(c.timeLeft()); ui.time.classList.toggle('hot', c.timeLeft() < 15);
    const teams = c.round.ruleset === 'teams', surv = c.round.ruleset === 'survival';
    const rows = [...s.s].sort((a, b) => (surv ? b[10] * 200 + b[5] - a[10] * 200 - a[5] : b[7] - a[7]));
    const top = rows.slice(0, 4); if (me && !top.includes(me)) top[3] = me;
    const line = (r: ShipRow) => `${r[0]}:${surv ? r[10] : r[7]}:${r[6] & F.out}`;
    const key = top.map(line).join() + (teams ? s.s.map((r) => r[7]).join() : '');
    if (ui.rank.dataset.k !== key) {
      ui.rank.dataset.k = key; ui.rank.replaceChildren();
      if (teams) { const t = h('div', 'gl-teams', '', ui.rank); [0, 1].forEach((k) => { h('b', '', String(s.s.filter((r) => c.player(r[0])?.team === k).reduce((a, r) => a + r[7], 0)), t).style.background = TEAM_COLORS[k]; }); }
      for (const r of teams ? top.slice(0, 0) : top) {
        const p = c.player(r[0]), e = h('div', `gl-row${r[0] === c.meId ? ' me' : ''}${r[6] & F.out ? ' out' : ''}`, '', ui.rank);
        h('i', '', '', e).style.background = p?.color ?? '#fff'; h('span', '', p?.name ?? '', e); h('b', '', surv ? (r[6] & F.out ? 'fuera' : '♥'.repeat(r[10])) : String(r[7]), e);
      }
    }
    if (!me) return;
    (ui.hull.firstChild as HTMLElement).style.width = `${(me[5] / HP) * 100}%`; ui.hull.classList.toggle('low', me[5] < 35);
    fire.cool(me[8] / RELOAD); fire.label(me[6] & F.triple ? 'Andanada' : 'Fuego');
    sail.label(me[6] & F.sail ? 'Arriar vela' : 'Izar vela');
    power.label(me[9] >= 0 ? POWERS[me[9]] : 'Sin botín'); power.el.classList.toggle('off', me[9] < 0);
    const out = me[6] & F.out, dead = me[6] & F.dead;
    ui.big.textContent = out ? 'Eliminado: mira cómo acaba' : dead ? `Hundido. Vuelves en ${Math.max(1, Math.ceil(4 - (now - deadT)))}` : s.r && Math.hypot(me[1], me[2]) > s.r ? '¡Sal de la tormenta!' : '';
    for (const e of [c.hud, c.deck]) e.classList.toggle('gl-dead', !!(out || dead));
    if (me[7] > lastGold) pop(`+${me[7] - lastGold}`, 'gold'); else if (me[7] < lastGold) pop(`−${lastGold - me[7]}`, 'bad');
    lastGold = me[7];
  }

  let stormT = 0, impact = -1; const line = keep(inkMaterial(0.055));
  return {
    ambience: 'mar',
    music: { bpm: 138, root: 146.8, snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0], bass: [1, 0, 0, 8, 0, 0, 1, 0, 0, 8, 0, 0, 11, 0, 0, 6, 0, 0, 11, 0, 0, 6, 0, 0], lead: [13, 0, 13, 15, 0, 16, 18, 0, 0, 16, 0, 0, 15, 0, 11, 15, 0, 18, 16, 0, 15, 0, 0, 0], kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], hat: [0, 0, 0, 1, 0, 1], wave: 'triangle' },

    init(ctx) {
      c = ctx; ren = new T.WebGLRenderer({ antialias: !c.lowQuality, powerPreference: 'high-performance' });
      ratio = new AutoQuality(c.lowQuality).ratio; c.view.append(ren.domElement);
      scene = new T.Scene(); scene.fog = new T.Fog(SKY.fog, 70, 165); cam = new T.PerspectiveCamera(56, 2, 0.5, 400);
      scene.add(new T.HemisphereLight('#ffe3d0', '#3c5c8c', 2.1)); const sun = new T.DirectionalLight('#ffd2a0', 2.6); sun.position.copy(SUN).setY(0.55); scene.add(sun);
      sky = makeSky(); keep(sky.mesh.geometry); keep(sky.mesh.material as T.Material); scene.add(sky.mesh);
      wood = keep(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })); cloth = keep(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide, emissive: '#5a2a1a', emissiveIntensity: 0.35 }));
      const toy = () => new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#402010', emissiveIntensity: 0.4 });
      chests = inst(chestGeometry(), toy(), 40); crates = inst(crateGeometry(), toy(), 10); barrels = inst(barrelGeometry(), toy(), 24);
      beams = inst(new T.CylinderGeometry(0.28, 0.9, 16, 6, 1, true).translate(0, 8, 0), new T.MeshBasicMaterial({ color: '#fff0a0', transparent: true, opacity: 0.3, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }), 50);
      bm = inst(new T.IcosahedronGeometry(0.5, 1), new T.MeshLambertMaterial({ color: '#2b1c33' }), 80);
      pm = inst(new T.IcosahedronGeometry(1, 0), new T.MeshLambertMaterial({ flatShading: true, emissive: '#fff', emissiveIntensity: 0.12 }), PARTS);
      pm.setColorAt(0, new T.Color('#fff'));
      target = new T.Group();
      const mk = (a: number, b: number, n: number) => { const r = new T.Mesh(keep(new T.RingGeometry(a, b, n).rotateX(-Math.PI / 2)), keep(new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.95, depthTest: false }))); r.renderOrder = 5; target.add(r); };
      mk(4.3, 4.9, 36); mk(0, 0.55, 12); mk(2.3, 2.55, 4); scene.add(target);
      arc = inst(new T.IcosahedronGeometry(0.2, 0), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.75 }), 16);

      c.hud.classList.add('gl'); c.deck.classList.add('gl');
      ui.tags = h('div', 'gl-tags', '', c.hud); ui.rank = h('div', 'gl-rank', '', c.deck);
      const mid = h('div', 'gl-top', '', c.hud); ui.time = h('div', 'gl-time', '', mid); ui.hull = h('div', 'gl-hull', '', c.deck); h('i', '', '', ui.hull); h('span', '', 'Casco', ui.hull);
      const cv = h('canvas', 'gl-map', '', c.deck); cv.width = cv.height = 444; map = cv.getContext('2d')!; map.scale(3, 3);
      ui.feed = h('div', 'gl-feed', '', c.hud); ui.big = h('div', 'gl-big', '', c.hud); ui.pops = h('div', 'gl-pops', '', c.hud); ui.cur = h('div', 'gl-cur', '', c.hud); ui.hurt = h('div', 'gl-hurt', '', c.hud);
      sail = padButton(c.deck, 'l1 small', 'Arriar vela', () => { c.act('sail'); c.sfx('sail'); }); power = padButton(c.deck, 'l2 small', 'Sin botín', () => c.act('power'));
      fire = padButton(c.deck, 'r1 big', 'Fuego', () => c.act('fire', [aim.x, aim.z]));
      const { w, h: H } = c.size(); this.resize(w, H);
    },
    resize(w, H) { ren.setPixelRatio(ratio); ren.setSize(w, H); cam.aspect = w / H; cam.updateProjectionMatrix(); },

    snapshot(s: Snap) { if (!sea) land(s.m); buf.push(s); },
    start() { playing = true; },

    event(type, d) {
      const me = c.meId;
      if (type === 'shot') {
        for (const [x, z, t] of d.s) balls.push({ x0: d.x, z0: d.z, x1: x, z1: z, t: 0, T: t });
        const ax = d.x + Math.sin(d.a) * 3, az = d.z + Math.cos(d.a) * 3;
        spark(9, ax, 2.2, az, { c: ['#fff3e0', '#ffcf9a', '#e9d2d8'], v: 4, up: 2.5, s: 0.8, life: 0.8, g: -1, grow: 1.4 }); spark(4, ax, 2, az, { c: ['#ffb02e', '#ffe98a'], v: 8, up: 3, s: 0.45, life: 0.25 });
        hear('cannon', d.x, d.z); if (d.id === me) { shake = Math.max(shake, 0.35); c.buzz(45); }
      } else if (type === 'land') {
        if (d.k === 'sea') { spark(8, d.x, 0.2, d.z, { c: ['#fffaf0', '#bff3ea'], v: 3, up: 11, s: 0.5, life: 0.9, g: 22 }); hear('splash', d.x, d.z, 50); }
        else if (d.k === 'land') spark(8, d.x, 2.5, d.z, { c: ['#ffe2a6', '#b87a5a'], v: 6, up: 8, s: 0.55, life: 0.8 });
        else {
          spark(10, d.x, 2, d.z, { c: ['#a8613c', '#5b2b2f', '#ffdf9a'], v: 9, up: 10, s: 0.42, life: 1 }); spark(7, d.x, 2, d.z, { c: ['#ffb02e', '#ff6b3d', '#ffe98a'], v: 5, up: 4, s: 1, life: 0.45, grow: 2, g: 0 });
          hear('wood', d.x, d.z);
          for (const v of ships.values()) if (dist(v.x, v.z, d.x, d.z) < 7) { v.hit = 1; if (v.id === me) { shake = 1; c.buzz(90); ui.hurt.animate([{ opacity: 0.9 }, { opacity: 0 }], 500); } else if (d.by === me && now - impact > 0.5) { impact = now; pop('¡Impacto!', 'hit'); c.buzz(25); } }
        }
      } else if (type === 'sink') {
        const v = ships.get(d.id), n = (i: string) => (i === me ? 'Tú' : c.player(i)?.name ?? '');
        if (v) v.sink = 0.001; const w = ships.get(d.by); if (w) w.cheer = 1.8;
        spark(26, d.x, 2, d.z, { c: ['#ffb02e', '#ff6b3d', '#ffe98a', '#5b2b2f'], v: 13, up: 14, s: 0.9, life: 1.2 }); spark(12, d.x, 3, d.z, { c: ['#6b4358', '#8a5a66'], v: 4, up: 4, s: 1.6, life: 1.8, g: -2, grow: 1.5 });
        hear('boom', d.x, d.z, 120); if (d.id === me) { deadT = now; c.sfx('lose'); c.buzz([120, 60, 200]); }
        say(d.by ? d.by === me ? `Hundes a ${n(d.id)}` : d.id === me ? `${n(d.by)} te hunde` : `${n(d.by)} hunde a ${n(d.id)}` : d.id === me ? 'Te hundes' : `${n(d.id)} se hunde`, d.by === me ? 'good' : d.id === me ? 'bad' : '');
      } else if (type === 'gold') { const g = ships.get(d.id); if (g) g.cheer = 0.9; spark(8, d.x, 1.5, d.z, { c: ['#ffd23e', '#fff0a8'], v: 4, up: 9, s: 0.3, life: 0.7 }); if (d.id === me) { c.sfx('coin'); c.buzz(20); } }
      else if (type === 'crate' && d.id === me) { c.sfx('power'); pop(POWERS[d.p as number], 'hit'); }
      else if (type === 'power' && d.id === me) { c.sfx('power'); c.buzz(40); }
      else if (type === 'blast') { spark(24, d.x, 1, d.z, { c: ['#ffb02e', '#ff6b3d', '#fffaf0'], v: 12, up: 15, s: 1, life: 1 }); hear('boom', d.x, d.z, 120); if (near(d.x, d.z) < 9) { shake = 1.4; c.buzz(160); } }
      else if (type === 'bump' && near(d.x, d.z) < 12) { hear('wood', d.x, d.z); shake = Math.max(shake, 0.5); c.buzz(60); }
      else if (type === 'big') { say('Ha emergido un gran tesoro', 'good'); c.sfx('bell'); }
    },

    update(dt, t) {
      now = t; const q = buf.sample(); if (!q || !sea) return;
      const s = buf.latest!, mine = s.s.find((r) => r[0] === c.meId);
      sea.u.t.value = sky.u.t.value = t; sea.u.ring.value = s.r ? lerp(q.a.r, q.b.r, q.k) : 0;

      for (const b of q.b.s) {
        const a = q.a.s.find((r) => r[0] === b[0]) ?? b, v = view(b[0]), jump = dist(a[1], a[2], b[1], b[2]) > 12, k = jump ? 1 : q.k;
        v.x = lerp(a[1], b[1], k); v.z = lerp(a[2], b[2], k); const nh = jump ? b[3] : lerpAngle(a[3], b[3], k);
        v.roll = lerp(v.roll, clamp(wrapAngle(nh - v.h) / Math.max(dt, 0.008), -1.3, 1.3) * 0.16, Math.min(1, dt * 4)); v.h = nh; v.v = b[4]; v.flags = b[6];
        const gone = !!(b[6] & (F.dead | F.out)); if (!gone) v.sink = 0; else v.sink += dt;
        v.hit = Math.max(0, v.hit - dt * 3); v.cheer = Math.max(0, v.cheer - dt); v.cap.mood(gone ? 'susto' : v.hit > 0 ? 'susto' : v.cheer > 0 ? 'feliz' : b[5] < 35 ? 'triste' : 'bien'); v.cap.update(dt); v.cap.g.rotation.y = v.id === c.meId ? 0 : Math.sin(t * 0.7 + v.x) * 0.3; v.cap.head.rotation.z = -v.roll * 1.6; v.cap.arms[1].rotation.x = v.cheer > 0 ? -2.9 + Math.sin(t * 15) * 0.3 : -1.2; v.cap.g.position.y = 2.55 + (v.cheer > 0 ? Math.abs(Math.sin(t * 11)) * 0.5 : 0);
        const y = wave(v.x, v.z, t), f = wave(v.x + Math.sin(v.h) * 4, v.z + Math.cos(v.h) * 4, t), r = wave(v.x + Math.cos(v.h) * 2, v.z - Math.sin(v.h) * 2, t);
        v.g.visible = !gone || v.sink < 2.6; v.g.position.set(v.x, y * 0.8 - v.sink * 2.6, v.z); v.g.rotation.set((y - f) * 0.22 - v.sink * 0.45, v.h, (r - y) * 0.3 + v.roll + v.hit * Math.sin(t * 40) * 0.08 + v.sink * 0.3, 'YXZ');
        const up = b[6] & F.sail && !gone ? 1 : 0.22; v.sails.scale.y = lerp(v.sails.scale.y, up, Math.min(1, dt * 5)); v.sails.position.y = (1 - v.sails.scale.y) * 7.2;
        v.flag.position.z = 0.1; v.flag.rotation.y = Math.sin(t * 5 + v.x) * 0.25;
        v.shield.visible = !gone && !!(b[6] & (F.shield | F.safe)); if (b[6] & F.safe && !(b[6] & F.shield)) v.shield.visible = Math.sin(t * 14) > 0;
        if (!gone && b[5] < 45 && (v.smoke -= dt) < 0) { v.smoke = 0.16; spark(1, v.x, 4, v.z, { c: ['#5a3a55', '#7d5668'], v: 0.8, up: 4, s: 0.7, life: 1.5, g: -1, grow: 1.1 }); }
        if (b[6] & F.boost && Math.random() < dt * 30) spark(1, v.x - Math.sin(v.h) * 5, 1, v.z - Math.cos(v.h) * 5, { c: ['#fff', '#bff3ea'], v: 2, up: 5, s: 0.5, life: 0.5 });
        // estela
        if ((v.trailT -= dt) < 0) { v.trailT = 0.1; v.trail.unshift(v.x - Math.sin(v.h) * 3.6, v.z - Math.cos(v.h) * 3.6, Math.cos(v.h), -Math.sin(v.h), gone ? 0 : clamp(v.v / 13, 0, 1)); v.trail.length = Math.min(v.trail.length, TRAIL * 5); }
        const pa = v.wake.geometry.attributes.position as T.BufferAttribute, aa = v.wake.geometry.attributes.a as T.BufferAttribute, n = v.trail.length / 5;
        for (let i = 0; i < TRAIL; i++) { const j = Math.min(i, n - 1) * 5, w = 0.7 + i * 0.17, [x, z, nx, nz, al] = [v.trail[j], v.trail[j + 1], v.trail[j + 2], v.trail[j + 3], v.trail[j + 4]]; for (const sd of [0, 1]) { const e = sd ? w : -w, X = x + nx * e, Z = z + nz * e; pa.setXYZ(i * 2 + sd, X, wave(X, Z, t) + 0.1, Z); aa.setX(i * 2 + sd, al * (1 - i / TRAIL)); } }
        pa.needsUpdate = aa.needsUpdate = true;
      }
      for (const [id, v] of ships) if (!q.b.s.some((r) => r[0] === id)) { v.g.visible = false; v.label.style.display = 'none'; }

      // Cámara: sigue la popa; llevar la mira a un lado la hace girar hacia allí.
      const P = c.pointer, dead = mine && mine[6] & F.out, eye = (dead ? [...ships.values()].find((v) => !(v.flags & (F.out | F.dead))) : null) ?? ships.get(c.meId) ?? ships.values().next().value!;
      const look = Math.sign(P.x) * Math.max(0, Math.abs(P.x) - 0.28) / 0.72 * 1.75, want = eye.h - (dead ? 0 : look);
      if (!started) { camA = want + 1.4; started = true; }
      camA = lerpAngle(camA, want, 1 - Math.exp(-dt * (playing ? 5.5 : 1.3)));
      shake = Math.max(0, shake - dt * 2.4); const sh = shake * shake * 0.9, sx = Math.sin(camA), sz = Math.cos(camA);
      cam.position.set(eye.x - sx * 17 + (Math.random() - 0.5) * sh, 9.5 + wave(eye.x, eye.z, t) * 0.3 + (Math.random() - 0.5) * sh, eye.z - sz * 17);
      cam.lookAt(eye.x + sx * 16, 1.5 + P.y * 2.5, eye.z + sz * 16); cam.rotateZ(-eye.roll * 0.3); cam.updateMatrixWorld();

      // Mira: del puntero en pantalla al punto del mar, dentro del alcance.
      const { w, h: H } = c.size(); V.set(P.x * 0.97, P.y * 0.94, 0.5).unproject(cam).sub(cam.position).normalize();
      const k = V.y < -0.004 ? Math.min(-cam.position.y / V.y, 400) : 400, gx = cam.position.x + V.x * k - eye.x, gz = cam.position.z + V.z * k - eye.z, gd = Math.hypot(gx, gz), cd = clamp(gd, RANGE.min, RANGE.max);
      aim.x = eye.x + (gx / gd) * cd; aim.z = eye.z + (gz / gd) * cd; c.setExtra([Math.round(aim.x * 10) / 10, Math.round(aim.z * 10) / 10]);
      const alive = mine && !(mine[6] & (F.dead | F.out)), ready = alive && mine[8] <= 0.05, foe = [...ships.values()].some((v) => v.id !== c.meId && !(v.flags & (F.dead | F.out)) && dist(v.x, v.z, aim.x, aim.z) < 5.5 && !(c.round.ruleset === 'teams' && c.player(v.id)?.team === c.player(c.meId)?.team));
      target.visible = !!alive; target.position.set(aim.x, wave(aim.x, aim.z, t) + 0.25, aim.z); target.children[2].rotation.y = t * 1.5; target.children[0].scale.setScalar(ready ? 1 : 0.8 + 0.05 * Math.sin(t * 20));
      target.children.forEach((m) => ((m as T.Mesh).material as T.MeshBasicMaterial).color.set(foe ? '#ff3b3b' : ready ? '#ffffff' : '#ffd0a8'));
      arc.count = alive ? 16 : 0; const ft = flight(cd);
      for (let i = 0; i < arc.count; i++) { const u = ((i + (t * 1.6) % 1) / 16); M.makeTranslation(lerp(eye.x, aim.x, u), 2.4 * (1 - u) + 4 * u * (1 - u) * (2.5 + ft * 4.5), lerp(eye.z, aim.z, u)); arc.setMatrixAt(i, M); } arc.instanceMatrix.needsUpdate = true;
      ui.cur.style.transform = `translate(${((P.x * 0.97 + 1) / 2) * w}px,${((1 - P.y * 0.94) / 2) * H}px)`; ui.cur.classList.toggle('foe', foe);

      // objetos flotantes
      const float = (m: T.InstancedMesh, l: (readonly (number | string)[])[], sc: (v: number) => number) => { m.count = Math.min(l.length, m.instanceMatrix.count); for (let i = 0; i < m.count; i++) { const [id, x, z, v] = l[i] as number[]; O.position.set(x, wave(x, z, t) * 0.8 - 0.2 + Math.sin(t * 2 + id) * 0.12, z); O.rotation.set(Math.sin(t * 1.3 + id) * 0.12, t * 0.6 + id, Math.sin(t * 1.7 + id) * 0.14); O.scale.setScalar(sc(v)); O.updateMatrix(); m.setMatrixAt(i, O.matrix); } m.instanceMatrix.needsUpdate = true; };
      float(chests, s.c, (v) => (v > 20 ? 2 : 1.15)); float(crates, s.k, () => 1.2); float(barrels, s.b, () => 1.15);
      const lights = [...s.c, ...s.k]; beams.count = Math.min(50, lights.length); for (let i = 0; i < beams.count; i++) { const l = lights[i]; O.position.set(l[1], 0, l[2]); O.rotation.set(0, 0, 0); O.scale.setScalar((l[3] ?? 0) > 20 ? 2.2 : 0.8); O.updateMatrix(); beams.setMatrixAt(i, O.matrix); } beams.instanceMatrix.needsUpdate = true;
      for (let i = balls.length - 1; i >= 0; i--) if ((balls[i].t += dt) > balls[i].T) balls.splice(i, 1);
      bm.count = Math.min(80, balls.length); for (let i = 0; i < bm.count; i++) { const b = balls[i], u = b.t / b.T; M.makeTranslation(lerp(b.x0, b.x1, u), 2.4 * (1 - u) + 4 * u * (1 - u) * (2.5 + b.T * 4.5), lerp(b.z0, b.z1, u)); bm.setMatrixAt(i, M); } bm.instanceMatrix.needsUpdate = true;
      for (const o of scene.children) if ((o.userData as any).k === 'volcan' && Math.random() < dt * 5) spark(1, o.position.x, 15.5, o.position.z, { c: ['#7d5668', '#a8788a'], v: 1, up: 4, s: 1.3, life: 3, g: -0.5, grow: 0.9 });
      for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; if ((p.life -= dt) <= 0) { parts.splice(i, 1); continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.s += p.grow * dt; }
      pm.count = parts.length; parts.forEach((p, i) => { S.setScalar(p.s * Math.min(1, (p.life / p.max) * 2)); M.compose(V.set(p.x, p.y, p.z), Q.set(0, Math.sin(i), 0, Math.cos(i)), S); pm.setMatrixAt(i, M); pm.setColorAt(i, p.c); }); pm.instanceMatrix.needsUpdate = true; pm.instanceColor!.needsUpdate = true;

      ren.render(scene, cam);
      for (const v of ships.values()) {
        if (v.id === c.meId) continue;
        V.set(v.x, 10.5, v.z).project(cam); const show = V.z < 1 && Math.abs(V.x) < 1.05 && Math.abs(V.y) < 1.1 && !(v.flags & (F.dead | F.out));
        v.label.style.display = show ? '' : 'none'; if (!show) continue;
        v.label.style.transform = `translate(-50%,-100%) translate(${((V.x + 1) / 2) * w}px,${((1 - V.y) / 2) * H}px)`; v.hp.style.width = `${s.s.find((r) => r[0] === v.id)?.[5] ?? 0}%`;
      }
      if (s.r && mine && !(mine[6] & (F.dead | F.out)) && Math.hypot(mine[1], mine[2]) > s.r && t > stormT) { stormT = t + 1.3; c.sfx('storm'); c.buzz(60); }
      hud(s, mine); drawMap(s);
      // Calidad automática: si el móvil no llega, baja la resolución.
      slow = lerp(slow, dt, 0.03); if (t > 3 && slow > 1 / 38 && ratio > 0.7) { ratio = Math.max(0.7, ratio * 0.85); slow = 0.016; this.resize(w, H); }
    },
    finish() { playing = false; },
    dispose() { scene.traverse((o) => { if (o instanceof T.InstancedMesh) o.dispose(); }); junk.forEach((j) => j.dispose()); ren.dispose(); ren.forceContextLoss(); ren.domElement.remove(); ships.clear(); },
  };
}
