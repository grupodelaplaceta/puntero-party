import * as T from 'three';
import { clamp, lerp, lerpAngle } from '../../shared/util.ts';
import { TEAM_COLORS, TEAM_NAMES } from '../../shared/types.ts';
import { h, mmss, padButton, SnapBuffer, type ClientCtx, type ClientGame } from '../../client/kit.ts';
import { AutoQuality, freeScene, Sparks } from '../../client/lowpoly.ts';
import { BR, flyAt, HD, landT, REACH, right, side, spot, type Fly, type Snap } from './court.ts';
import { Blobs, makeDoll, Pop, type Doll } from '../../client/avatar3d.ts';
import { makeBall, makePlaza } from './scene.ts';
import './style.css';

interface View extends Doll { sq: number; air: boolean; x: number; z: number; sp: number; face: number; run: number; hit: number; kind: string; jump: number; tag: HTMLElement }

export default function create(): ClientGame {
  let c: ClientCtx, ren: T.WebGLRenderer, scene: T.Scene, cam: T.PerspectiveCamera, sp: Sparks, pop: Pop, blobs: Blobs, q: AutoQuality, plaza: ReturnType<typeof makePlaza>;
  let ball: T.Mesh, shade: T.Mesh, mark: T.Mesh, drop: T.Mesh, aim: T.Mesh, team = 0, age = 0, key = '', joy = 0, shake = 0, lookX = 0, playing = false, stepT = 0;
  let won = -1; let fly: Fly = { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0 }; const buf = new SnapBuffer<Snap>(), men = new Map<string, View>(), ui: Record<string, HTMLElement> = {}, V = new T.Vector3();
  let hit: ReturnType<typeof padButton>, set: ReturnType<typeof padButton>;
  const pan = (x: number) => clamp((x * right(team)) / 6, -0.9, 0.9);
  const say = (t: string, cls = '') => { const e = h('p', cls, t, ui.feed); setTimeout(() => e.remove(), 2100); while (ui.feed.children.length > 2) ui.feed.firstChild!.remove(); };
  const flat = (geo: T.BufferGeometry, col: string, o = 0.9) => { const m = new T.Mesh(geo.rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: o, depthWrite: false })); m.position.y = 0.06; m.renderOrder = 2; scene.add(m); return m; };
  const comic = (t: string, x: number, y: number, z: number) => { const { w, h: H } = c.size(); V.set(x, y, z).project(cam); const e = h('em', 'vo-comic', t, ui.tags); e.style.left = `${clamp((V.x + 1) / 2, 0.14, 0.86) * w}px`; e.style.top = `${clamp((1 - V.y) / 2, 0.2, 0.8) * H}px`; e.style.setProperty('--r', `${Math.random() * 20 - 10}deg`); setTimeout(() => e.remove(), 620); };
  const act = (k: string) => { c.act(k); const v = men.get(c.meId); if (v) { v.hit = 0.35; v.kind = k === 'hit' ? 'ready' : k; if (k === 'jump') v.jump = 0.55; } c.buzz(18); };

  function man(id: string): View {
    const o = men.get(id); if (o) return o;
    const p = c.player(id), r = makeDoll(p?.look ?? 0, TEAM_COLORS[p?.team ?? 0], p?.color ?? '#fff', !c.lowQuality || id === c.meId); scene.add(r.g);
    const tag = h('b', 'vo-tag', id === c.meId ? '' : p?.name ?? '', ui.tags); tag.style.background = p?.color ?? '#fff';
    const v: View = { ...r, sq: 0, air: false, x: 0, z: 0, sp: 0, face: p?.team ? Math.PI : 0, run: 0, hit: 0, kind: '', jump: 0, tag }; men.set(id, v); return v;
  }

  return {
    ambience: 'plaza',
    music: { bpm: 120, root: 146.8, wave: 'square', bass: [1, 0, 0, 8, 1, 0, 8, 0, 6, 0, 0, 13, 6, 0, 8, 0], chords: [[5, 8, 13], [6, 10, 13], [3, 8, 12], [5, 8, 13]], lead: [13, 0, 0, 17, 0, 0, 20, 0, 18, 0, 17, 0, 15, 0, 0, 0, 15, 0, 0, 18, 0, 0, 22, 0, 20, 0, 18, 0, 17, 0, 0, 0], kick: [1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 1], hat: [0, 0, 1, 0, 0, 1, 1, 0] },
    init(ctx) {
      c = ctx; team = c.player(c.meId)?.team ?? 0; q = new AutoQuality(c.lowQuality); ren = new T.WebGLRenderer({ antialias: !c.lowQuality, powerPreference: 'high-performance' }); c.view.append(ren.domElement);
      scene = new T.Scene(); scene.fog = new T.Fog('#4a1f9e', 26, 60); cam = new T.PerspectiveCamera(41, 2, 0.3, 120); plaza = makePlaza(scene, c.lowQuality); sp = new Sparks(200, c.lowQuality); scene.add(sp.mesh); pop = new Pop(); scene.add(pop.group); blobs = new Blobs(8); scene.add(blobs.mesh);
      ball = makeBall(); scene.add(ball); shade = flat(new T.CircleGeometry(0.3, 16), '#2a1040', 0.5);
      // Las marcas del suelo son rosetas: la tuya, donde va a caer y adónde mandas el remate.
      const ros = (size: number, col: string, o: number) => { const m = flat(new T.PlaneGeometry(size, size), col, o); (m.material as T.MeshBasicMaterial).map = plaza.tex; return m; };
      mark = ros(1.15, c.player(c.meId)?.color ?? '#fff', 0.95); const inner = ros(0.55, '#ffffff', 1); scene.remove(inner); inner.position.y = 0.01; mark.add(inner); drop = ros(1.5, '#ffffff', 0.8); aim = ros(1.3, '#ffe45c', 0.55);
      c.hud.classList.add('vo'); c.deck.classList.add('vo');
      ui.tags = h('div', 'vo-tags', '', c.hud); ui.feed = h('div', 'vo-feed', '', c.hud); ui.big = h('div', 'vo-big', '', c.hud);
      const b = h('div', 'vo-board', '', c.deck); ui.s0 = h('b', '', '0', b); const m = h('div', '', '', b); ui.time = h('span', 'vo-time', '', m); ui.touch = h('span', 'vo-touch', '', m); for (let i = 0; i < 3; i++) h('i', '', '', ui.touch); ui.s1 = h('b', '', '0', b); ui.s0.style.background = TEAM_COLORS[0]; ui.s1.style.background = TEAM_COLORS[1];
      ui.tilt = h('div', 'vo-tilt', '', c.deck); h('span', '', 'Inclina para dirigir el remate', ui.tilt); ui.dot = h('i', '', '', ui.tilt);
      hit = padButton(c.deck, 'r1 big', 'Remate', () => act('hit')); set = padButton(c.deck, 'l1 small', 'Colocar', () => act('set')); padButton(c.deck, 'l2 small', 'Bloqueo', () => act('jump'));
      c.onShake(() => act('hit')); const z = c.size(); this.resize(z.w, z.h);
    },
    resize(w, H) { ren.setPixelRatio(q.ratio); ren.setSize(w, H); cam.aspect = w / H; cam.updateProjectionMatrix(); },
    start() { playing = true; }, finish() { playing = false; joy = 2; c.sfx('cheer'); },
    snapshot(s: Snap) {
      buf.push(s); const k = s.b.slice(0, 6).join(), a = s.b[6];
      if (k !== key) { key = k; const [x, y, z, vx, vy, vz] = s.b; fly = { x, y, z, vx, vy, vz }; age = a; } else age += clamp(a - age, -0.05, 0.05) * 0.3;
    },
    event(type, d) {
      const n = (id: string) => (id === c.meId ? 'Tú' : c.player(id)?.name ?? '');
      if (type === 'hit') {
        const v = men.get(d.id), o = { pan: pan(d.x), vol: d.id === c.meId ? 1 : 0.75 }; if (v) { v.hit = 0.4; v.kind = d.k; if (d.k === 'spike') v.jump = 0.55; }
        c.sfx(d.k === 'spike' || d.k === 'serve' ? 'spike' : d.k === 'set' ? 'set' : 'bump', o); if (d.id === c.meId) c.buzz(d.k === 'spike' ? 90 : 40);
        if (d.k === 'spike') { shake = 0.5; sp.add(9, d.x, 2.7, d.z, { c: ['#ffffff', '#ffe45c'], v: 5, up: 3, s: 0.09, life: 0.4 }); pop.stars(12, d.x, 2.7, d.z); pop.ring(d.x, 2.7, d.z, '#ffe45c', 2); comic(['¡PAM!', '¡ZAS!', '¡TOMA!'][Math.floor(Math.random() * 3)], d.x, 3, d.z); } else sp.add(4, d.x, 1.2, d.z, { c: ['#ffffff'], v: 2, up: 2, s: 0.06, life: 0.3 }); if (d.k !== 'spike') pop.ring(d.x, d.k === 'set' ? 2 : 1.2, d.z, '#ffffff', 0.9);
      } else if (type === 'block') { const v = men.get(d.id); if (v) v.jump = 0.5; c.sfx('block', { pan: pan(d.x) }); c.sfx('ooh'); comic('¡MURO!', d.x, 2.6, 0); pop.stars(10, d.x, 2.5, 0, ['#8ff0e0', '#ffffff']); pop.ring(d.x, 2.5, 0, '#8ff0e0', 2); say(`Bloqueo de ${d.id === c.meId ? 'los tuyos: tú' : n(d.id)}`, 'good'); c.buzz(80); }
      else if (type === 'point') {
        won = d.w; joy = 1.8; pop.ring(d.x, 0.08, d.z, '#ffffff', 2.4, true); { const w = TEAM_COLORS[d.w], zz = side(d.w); for (const q of [-3, 3]) pop.confetti(26, q, 1.2, zz * 4, [w, '#ffffff', '#ffe45c', '#c4b5fd']); } c.sfx('sand', { pan: pan(d.x) }); c.sfx('whistle', { vol: 0.5 }); c.sfx(d.w === team ? 'cheer' : 'ooh'); if (d.in) sp.add(22, d.x, 0.2, d.z, { c: ['#ffe1a4', '#e9ba68', '#fff3d0'], v: 4, up: 6, s: 0.13, life: 0.8 });
        say(d.id ? `Punto de ${d.id === c.meId ? 'los tuyos: tú' : n(d.id)}` : d.in ? `Punto ${TEAM_NAMES[d.w]}` : `Fuera. Punto ${TEAM_NAMES[d.w]}`, d.w === team ? 'good' : 'bad'); c.buzz(d.w === team ? [40, 40, 80] : 60);
      } else if (type === 'whistle') c.sfx('whistle');
    },
    update(dt, t) {
      const u = buf.sample(), s = buf.latest; if (!u || !s) return; if (playing && s.st !== 0) age += dt;
      const mine = s.r[team] === c.meId, serve = s.st === 0 && s.sv === c.meId, [bx, by, bz] = s.st === 2 ? [fly.x, BR, fly.z] : flyAt(fly, Math.min(age, landT(fly) + 0.02)), P = c.pointer, [mx, mz] = spot(team, P.x, P.y), ax = right(team) * clamp(P.roll / 0.45, -1, 1);
      for (const b of u.b.p) {
        const a = u.a.p.find((x) => x[0] === b[0]) ?? b, v = man(b[0]), me = b[0] === c.meId, x = lerp(a[1], b[1], u.k), z = lerp(a[2], b[2], u.k), sx = (x - v.x) / Math.max(dt, 0.008), sz = (z - v.z) / Math.max(dt, 0.008), sv = Math.min(9, Math.hypot(sx, sz)); v.x = x; v.z = z; v.sp = lerp(v.sp, sv, Math.min(1, dt * 10)); v.run += v.sp * dt * 2.7;
        if (b[3] === 2 && v.jump <= 0) v.jump = 0.5; v.jump = Math.max(0, v.jump - dt); v.hit = Math.max(0, v.hit - dt);
        const tm = c.player(b[0])?.team ?? 0; v.face = lerpAngle(v.face, v.sp > 2.5 ? Math.atan2(sx, sz) : Math.atan2(bx - x, bz - z + (tm ? -0.5 : 0.5)), Math.min(1, dt * 9));
        const j = v.jump > 0 ? Math.sin((1 - v.jump / 0.55) * Math.PI) * 0.85 : 0, r = Math.sin(v.run) * clamp(v.sp / 6, 0, 1); v.g.position.set(x, j + Math.abs(Math.cos(v.run)) * 0.06 * clamp(v.sp / 6, 0, 1), z); v.g.rotation.y = v.face; if (v.air && j <= 0.01) { v.sq = 1; sp.add(5, x, 0.1, z, { c: ['#ffe1a4', '#fff3d0'], v: 2, up: 1.4, s: 0.12, life: 0.4 }); } v.air = j > 0.1; v.sq = Math.max(0, v.sq - dt * 5);
        // Estirar al saltar, aplastar al caer.
        const el = 1 + j * 0.16 - Math.sin(v.sq * Math.PI) * 0.2 + Math.sin(t * 4 + x * 2) * 0.012; v.g.scale.set(1.2 / Math.sqrt(el), 1.2 * el, 1.2 / Math.sqrt(el));
        v.mood(s.st === 2 && joy > 0 ? (won === tm ? 'feliz' : 'triste') : v.hit > 0.05 ? 'fuerza' : s.st === 1 && s.r[tm] === b[0] && s.tm === tm && Math.hypot(fly.vx, fly.vz) > 9 ? 'susto' : 'bien'); v.update(dt); blobs.set(u.b.p.indexOf(b), x, 0.05, z, 1.35 - j * 0.5);
        v.head.rotation.x = clamp((by - 1.6) * -0.13, -0.5, 0.15); v.head.rotation.z = Math.sin(t * 3 + x) * 0.05 + (s.st === 2 && won === tm ? Math.sin(t * 13 + x) * 0.16 : 0);
        v.legs[0].rotation.x = j ? 0.5 : r * 0.95; v.legs[1].rotation.x = j ? -0.2 : -r * 0.95; v.body.rotation.x = clamp(v.sp / 9, 0, 1) * 0.22 + (v.kind === 'bump' && v.hit > 0 ? 0.35 : 0); v.body.position.y = v.sp < 1 && s.st === 1 ? -0.04 + Math.sin(t * 5 + x) * 0.015 : 0;
        const h1 = v.hit > 0 ? Math.sin((v.hit / 0.4) * Math.PI) : 0, over = v.kind === 'spike' || v.kind === 'serve' || v.kind === 'ready', up = b[3] === 2 || v.kind === 'set' || v.kind === 'jump' ? 1 : 0, cheer = s.st === 2 && joy > 0 && won === tm ? -2.5 + Math.sin(t * 13 + x) * 0.35 : 0;
        v.arms[0].rotation.x = h1 ? (over ? -1.2 * h1 : up ? -2.9 * h1 : -1.5 * h1) : -r * 0.9 - 0.25 + cheer; v.arms[1].rotation.x = h1 ? (over ? -3.3 * h1 : up ? -2.9 * h1 : -1.5 * h1) : r * 0.9 - 0.25 + cheer; v.arms[0].rotation.z = -0.15; v.arms[1].rotation.z = 0.15;
        if (me && v.sp > 3 && (stepT -= dt) < 0) { stepT = 0.17; c.sfx('steps', { rate: 0.9 + Math.random() * 0.3 }); sp.add(1, x, 0.1, z, { c: ['#ffe1a4'], v: 1, up: 1.6, s: 0.08, life: 0.35 }); }
      }
      ball.position.set(bx, by, bz); { const sv = clamp(Math.hypot(fly.vx, fly.vz) / 30, 0, 0.35) * (s.st === 1 ? 1 : 0); ball.scale.set(1.25 * (1 - sv * 0.3), 1.25 * (1 - sv * 0.3), 1.25 * (1 + sv)); } ball.rotation.x += fly.vz * dt * 1.5; ball.rotation.z -= fly.vx * dt * 1.5; shade.position.set(bx, 0.055, bz); shade.scale.setScalar(clamp(1.5 - by * 0.12, 0.6, 1.4));
      if (s.st === 1 && Math.hypot(fly.vx, fly.vz) > 9) sp.add(1, bx, by, bz, { c: ['#ffffff', '#c4b5fd'], v: 0.2, up: 0.1, s: 0.12, life: 0.28, g: 0 });
      mark.position.set(mx, 0.065, mz); mark.rotation.y = t * 0.9;
      const [lx, , lz] = flyAt(fly, landT(fly)), own = (lz > 0 ? 1 : 0) === team; drop.visible = s.st === 1; drop.position.set(lx, 0.06, lz); drop.scale.setScalar(0.8 + 0.5 * clamp(landT(fly) - age, 0, 1.3)); drop.rotation.y = -t * 1.4; (drop.material as T.MeshBasicMaterial).color.set(!own ? '#c4b5fd' : mine ? '#ffe45c' : '#ffffff');
      aim.visible = serve || (mine && own && s.st === 1); aim.position.set(ax * 3.5, 0.06, -side(team) * 5.4); aim.rotation.y = t;
      // Cámara detrás de tu equipo; en el punto, se acerca un poco.
      shake = Math.max(0, shake - dt * 2); joy = Math.max(0, joy - dt); lookX = lerp(lookX, bx * 0.28, 1 - Math.exp(-dt * 2.5)); const sd = side(team), k = shake * shake * 0.25;
      cam.position.set(lookX * 0.7 + (Math.random() - 0.5) * k, 6.1 + (Math.random() - 0.5) * k, sd * (HD + 6.9)); cam.lookAt(lookX, 0.6 + clamp(by - 3, 0, 3) * 0.16, sd * 0.7); cam.updateMatrixWorld();
      plaza.update(t, Math.min(1, joy)); sp.update(dt); pop.update(dt, cam); ren.render(scene, cam);

      const { w, h: H } = c.size(); for (const [id, v] of men) { const gone = !s.p.some((p) => p[0] === id); v.g.visible = !gone; V.set(v.x, 2.6 + v.g.position.y, v.z).project(cam); v.tag.style.display = gone || id === c.meId || Math.abs(V.x) > 1 ? 'none' : ''; v.tag.style.transform = `translate(-50%,-100%) translate(${((V.x + 1) / 2) * w}px,${((1 - V.y) / 2) * H}px)`; }
      const me = men.get(c.meId), now = serve || (!!me && s.st === 1 && s.tm === team && mine && by < 3.3 && Math.hypot(me.x - bx, me.z - bz) < REACH + 0.3);
      hit.label(serve ? 'Sacar' : s.t === 2 || now ? '¡Remata!' : 'Remate'); hit.el.classList.toggle('now', now); set.label(s.t === 2 ? 'Dejada' : 'Colocar'); set.el.classList.toggle('now', now && !serve && s.t < 2);
      ui.s0.textContent = String(s.s[0]); ui.s1.textContent = String(s.s[1]); ui.time.textContent = mmss(c.timeLeft()); [...ui.touch.children].forEach((e, i) => e.classList.toggle('on', i < s.t)); ui.touch.style.color = TEAM_COLORS[s.tm];
      ui.dot.style.left = `${50 + clamp(P.roll / 0.45, -1, 1) * 44}%`; ui.big.textContent = serve ? 'Sacas tú' : s.st === 1 && mine && own && s.tm === team && age < 0.9 ? '¡Tuya!' : '';
      if (q.check(dt)) this.resize(w, H);
    },
    dispose() { men.forEach((v) => v.dispose()); freeScene(scene, ren); men.clear(); },
  };
}
