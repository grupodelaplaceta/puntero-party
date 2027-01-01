import * as T from 'three';
import { clamp, lerp } from '../../shared/util.ts';
import { TEAM_COLORS } from '../../shared/types.ts';
import { h, mmss, padButton, SnapBuffer, type ClientCtx, type ClientGame } from '../../client/kit.ts';
import { AutoQuality, freeScene, Sparks } from '../../client/lowpoly.ts';
import { bossOpen, CAM_Y, CLIP, dirTo, hits, INFO, K, life, pos, RELOAD, TAN, type Snap } from './track.ts';
import { Blobs, inkGeometry, inkMaterial, Pop, toon } from '../../client/avatar3d.ts';
import { foeParts, makeValley } from './models.ts';
import './style.css';

interface Foe { g: T.Group; part?: T.Mesh; hit: number; k: number; s: number; t0: number }
const mult = (n: number) => (n >= 20 ? 4 : n >= 10 ? 3 : n >= 5 ? 2 : 1);

export default function create(): ClientGame {
  let c: ClientCtx, ren: T.WebGLRenderer, scene: T.Scene, cam: T.PerspectiveCamera, sp: Sparks, q: AutoQuality, valley: ReturnType<typeof makeValley>, clock = -1, lastSnap = 0, shake = 0, aspect = 16 / 9, auto = 0, ammo = CLIP, localAmmo = CLIP, reloadAt = -9, flash = 0, playing = false, score = 0, beat = 0;
  const buf = new SnapBuffer<Snap>(), foes = new Map<number, Foe>(), parts = new Map<number, ReturnType<typeof foeParts> & { edge: T.BufferGeometry; edge2?: T.BufferGeometry }>(), ui: Record<string, HTMLElement> = {}, rets = new Map<string, HTMLElement>(), beams: { m: T.Mesh; t: number }[] = [], aim = { x: 0, y: 0 };
  let lit: T.MeshToonMaterial, line: T.MeshBasicMaterial, pop: Pop, blobs: Blobs, muzzle: T.Mesh, fire: ReturnType<typeof padButton>, load: ReturnType<typeof padButton>, bomb: ReturnType<typeof padButton>;
  const V = new T.Vector3(), W = new T.Vector3();
  const say = (t: string, cls = '') => { const e = h('p', cls, t, ui.feed); setTimeout(() => e.remove(), 2200); while (ui.feed.children.length > 2) ui.feed.firstChild!.remove(); };
  /** Mirilla (tangentes) → píxeles de la pantalla de juego. */
  const px = (dx: number, dy: number): [number, number] => { const { w, h: H } = c.size(); return [((dx / (TAN * aspect) + 1) / 2) * w, ((1 - dy / TAN) / 2) * H]; };
  const mark = (x: number, y: number, t: string, cls = '') => { const e = h('span', cls, t, ui.pops), [a, b] = px(x, y); e.style.left = `${a}px`; e.style.top = `${b}px`; setTimeout(() => e.remove(), 900); };
  const muz = (id: string): [number, number] => { const l = c.players(), i = l.findIndex((p) => p.id === id); return id === c.meId ? [0.55, 1.75] : [((i + 0.5) / l.length - 0.5) * 6.5, 1.9]; };

  function beam(id: string, dx: number, dy: number, far: number) {
    const [x, y] = muz(id), a = V.set(x, y, -2.3), b = W.set(dx * far, CAM_Y + dy * far, -far), L = a.distanceTo(b), m = new T.Mesh(new T.CylinderGeometry(0.03, 0.06, L, 4), new T.MeshBasicMaterial({ color: c.player(id)?.color ?? '#fff', transparent: true })); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()); scene.add(m); beams.push({ m, t: 0.09 });
  }
  const stun = () => (buf.latest?.p.find((p) => p[0] === c.meId)?.[7] ?? 0) > 0;
  function shoot() {
    if (!playing || stun() || performance.now() / 1000 - reloadAt < RELOAD) return;
    if (localAmmo <= 0) { c.sfx('empty'); return reload(); }
    localAmmo--; c.act('fire', [aim.x, aim.y, Math.round(clock * 1000) / 1000]); c.sfx('shot', { pan: clamp(aim.x * 0.8, -0.7, 0.7) }); c.buzz(22); flash = 0.06; shake = Math.max(shake, 0.16); beam(c.meId, aim.x, aim.y, 45);
    ui.me.animate([{ scale: 1.35 }, { scale: 1 }], 110); if (!localAmmo) reload();
  }
  function reload() { const t = performance.now() / 1000; if (t - reloadAt < RELOAD || localAmmo === CLIP) return; reloadAt = t; c.act('load'); c.sfx('reload'); c.buzz([20, 300, 20]); }

  function foe(e: Snap['e'][number]): Foe {
    const [id, k, s, t0] = e, o = foes.get(id); if (o) return o;
    if (!parts.has(k)) { const f = foeParts(k); parts.set(k, { ...f, edge: inkGeometry(f.body), edge2: f.part && inkGeometry(f.part) }); } const p = parts.get(k)!, g = new T.Group(); g.add(new T.Mesh(p.body, lit), new T.Mesh(p.edge, line)); let part; if (p.part) { part = new T.Mesh(p.part, lit); if (p.edge2) part.add(new T.Mesh(p.edge2, line)); part.position.set(...p.at!); g.add(part); }
    scene.add(g); const f = { g, part, hit: 0, k, s, t0 }; foes.set(id, f); if (k === K.gold) c.sfx('gold', { vol: 0.5 }); return f;
  }

  return {
    ambience: 'tren',
    music: { bpm: 148, root: 110, wave: 'sawtooth', bass: [1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 4, 0, 6, 0], chords: [[1, 8, 13], [1, 8, 13], [4, 11, 16], [6, 13, 18]], lead: [13, 0, 0, 13, 0, 0, 16, 0, 18, 0, 0, 16, 0, 0, 13, 0, 11, 0, 0, 11, 0, 0, 13, 0, 0, 0, 0, 0, 0, 0, 0, 0], kick: [1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0], hat: [1, 0, 1, 1] },
    init(ctx) {
      c = ctx; q = new AutoQuality(c.lowQuality); ren = new T.WebGLRenderer({ antialias: !c.lowQuality, powerPreference: 'high-performance' }); c.view.append(ren.domElement); scene = new T.Scene(); cam = new T.PerspectiveCamera(50, 2, 0.3, 220); cam.position.y = CAM_Y; lit = toon(); line = inkMaterial(0.06); pop = new Pop(); blobs = new Blobs(40, '#4a7a9a', 0.4); scene.add(blobs.mesh); scene.add(pop.group);
      valley = makeValley(scene, c.lowQuality); sp = new Sparks(280, c.lowQuality); scene.add(sp.mesh); muzzle = new T.Mesh(new T.IcosahedronGeometry(0.28, 0), new T.MeshBasicMaterial({ color: '#fff2a0' })); scene.add(muzzle);
      c.hud.classList.add('ho'); c.deck.classList.add('ho');
      ui.pops = h('div', 'ho-pops', '', c.hud); ui.rets = h('div', 'ho-rets', '', c.hud); ui.me = h('div', 'ho-me', '', ui.rets); ui.me.style.color = c.player(c.meId)?.color ?? '#fff'; for (let i = 0; i < 4; i++) h('i', '', '', ui.me); ui.combo = h('b', '', '', ui.me);
      ui.boss = h('div', 'ho-boss', '', c.hud); h('i', '', '', ui.boss); ui.feed = h('div', 'ho-feed', '', c.hud); ui.stun = h('div', 'ho-stun', '¡Alcanzado!', c.hud);
      const d = h('div', 'ho-top', '', c.deck); ui.score = h('b', '', '0', d); ui.time = h('span', '', '', d); ui.rank = h('div', 'ho-rank', '', c.deck); ui.hp = h('div', 'ho-hp', '', c.deck); h('i', '', '', ui.hp); h('span', '', 'Caldera', ui.hp); if (c.round.ruleset !== 'coop') ui.hp.style.display = 'none';
      ui.ammo = h('div', 'ho-ammo', '', c.deck); for (let i = 0; i < CLIP; i++) h('i', '', '', ui.ammo);
      fire = padButton(c.deck, 'r1 big', 'Dispara', () => { shoot(); auto = 0.24; }, () => { auto = 0; }); load = padButton(c.deck, 'l1 small', 'Recargar', reload); bomb = padButton(c.deck, 'l2 small', 'Bomba', () => c.act('bomb', [aim.x, aim.y, clock])); c.onShake(reload);
      const z = c.size(); this.resize(z.w, z.h);
    },
    resize(w, H) { ren.setPixelRatio(q.ratio); ren.setSize(w, H); aspect = w / H; cam.aspect = aspect; cam.updateProjectionMatrix(); },
    start() { playing = true; c.sfx('horn'); }, finish() { playing = false; auto = 0; c.sfx('horn'); },
    snapshot(s: Snap) { buf.push(s); lastSnap = performance.now(); clock = clock < 0 || Math.abs(clock - s.t) > 0.4 ? s.t : clock + (s.t - clock) * 0.08; const me = s.p.find((p) => p[0] === c.meId); if (me) { const a = me[4]; if (a !== ammo) { ammo = a; if (a >= 0 && performance.now() / 1000 - reloadAt > RELOAD - 0.15) localAmmo = Math.min(localAmmo || a, a) || a; if (a === CLIP) localAmmo = CLIP; if (a < 0 && performance.now() / 1000 - reloadAt > RELOAD) { reloadAt = performance.now() / 1000; c.sfx('reload'); } } } },
    event(type, d) {
      const me = d?.id === c.meId, o = d?.z ? { pan: clamp((d.x / d.z) * 1.3, -0.9, 0.9), vol: clamp(1.25 - d.z / 70, 0.3, 1) * (me ? 1 : 0.6) } : {};
      const at: [number, number] = d?.z ? dirTo([d.x, d.y, d.z]) : [0, 0];
      if (type === 'shot' && !me) { const f = foes.get(d.f); beam(d.id, d.x, d.y, f ? pos(f.k, f.s, clock - f.t0)[2] : 60); c.sfx('farshot', { pan: clamp(muz(d.id)[0] / 4, -0.8, 0.8) }); }
      else if (type === 'dent' || type === 'clank') { c.sfx(type, o); sp.add(6, d.x, d.y, -d.z, { c: ['#ffe45c', '#ffffff'], v: 6, up: 5, s: 0.14, life: 0.35 }); for (const f of foes.values()) if (f.k === d.k && Math.hypot(...pos(f.k, f.s, clock - f.t0).map((v, i) => v - [d.x, d.y, d.z][i])) < 3) f.hit = 1; if (me && type === 'clank') mark(...at, 'Blindado', 'bad'); }
      else if (type === 'kill') {
        const big = d.k === K.boss; c.sfx(d.k === K.gold ? 'gold' : d.k === K.crate ? 'power' : d.k === K.keg ? 'boom' : 'scrap', o); if (big) { c.sfx('bomb'); c.sfx('cheer'); shake = 1.3; say('¡Cae el gran robot!', 'good'); }
        sp.add(big ? 60 : 14, d.x, d.y, -d.z, { c: d.k === K.gold ? ['#ffe45c', '#fff3b0'] : ['#c3ced8', '#e8432f', '#33415c', '#ffe45c'], v: big ? 14 : 7, up: big ? 12 : 7, s: big ? 0.55 : 0.28, life: 1.1 }); sp.add(5, d.x, d.y, -d.z, { c: ['#ffb02e', '#ffffff'], v: 2, up: 2, s: 0.8, life: 0.4, grow: 2, g: 0 });
        pop.ring(d.x, d.y, -d.z, '#ffffff', big ? 9 : 3.2); pop.stars(big ? 40 : 7, d.x, d.y, -d.z, undefined, big ? 1 : 0.5); if (me) { mark(...at, `+${d.v}`, 'good'); c.buzz(35); if (d.gift) say(d.gift, 'good'); }
      } else if (type === 'oops') { c.sfx('error'); sp.add(12, d.x, d.y, -d.z, { c: ['#ff7fb6', '#ffffff'], v: 4, up: 4, s: 0.25, life: 0.9 }); if (me) { mark(...at, '−20', 'bad'); say('¡Era el correo!', 'bad'); } }
      else if (type === 'bomb') { c.sfx('bomb', { vol: me ? 1 : 0.6 }); shake = Math.max(shake, 0.9); c.buzz([80, 30, 60]); sp.add(34, d.x * 24, CAM_Y + d.y * 24, -24, { c: ['#ffffff', '#ffe45c', '#ff8a3c'], v: 15, up: 9, s: 0.9, life: 0.7, grow: 1.5, g: 2 }); }
      else if (type === 'crash') { c.sfx('crash', { vol: !d.id || me ? 1 : 0.55 }); sp.add(16, d.x, d.y, -3, { c: ['#ffb02e', '#e8432f', '#c3ced8'], v: 6, up: 6, s: 0.25, life: 0.8 }); if (!d.id || me) { shake = 1.2; c.buzz(150); } else say(`Alcanzan a ${c.player(d.id)?.name ?? ''}`); }
      else if (type === 'load' && !me) c.sfx('empty', { vol: 0.2 }); else if (type === 'boss') { c.sfx('boss'); say('¡Viene el gran robot! Dale al núcleo', 'bad'); c.buzz([200, 80, 200]); }
    },
    update(dt, t) {
      const u = buf.sample(70), s = buf.latest; if (!u || !s) return; if (playing && performance.now() - lastSnap < 600) clock += dt;
      const P = c.pointer; aim.x = clamp(P.x * 0.97 * TAN * aspect, -1.3, 1.3); aim.y = P.y * 0.94 * TAN; c.setExtra([Math.round(aim.x * 1000) / 1000, Math.round(aim.y * 1000) / 1000]);
      if (auto > 0 && (auto -= dt) <= 0) { shoot(); auto = 0.19; }
      let over = false; const live = new Set<number>();
      for (const e of s.e) {
        const [id, k, sd, t0] = e, f = foe(e), a = clock - t0; live.add(id); if (a > life(k, sd)) { f.g.visible = false; continue; }
        const p = pos(k, sd, a); f.hit = Math.max(0, f.hit - dt * 6); f.g.visible = a >= 0; f.g.position.set(p[0], p[1], -p[2]); f.g.scale.setScalar(1 + f.hit * 0.14);
        const n = pos(k, sd, a + 0.05); f.g.rotation.set(0, Math.atan2(-p[0], p[2]) * 0.8, k === K.boss ? Math.sin(t) * 0.06 : clamp((p[0] - n[0]) * 1.1, -0.5, 0.5));
        if (k === K.keg) f.g.rotation.x = a * 5; if (k === K.wheel) f.g.rotation.y = Math.sin(t * 6) * 0.1;
        if (f.part) { if (k === K.drone) f.part.rotation.y = t * 28; if (k === K.wheel) f.part.rotation.x = t * 14; if (k === K.gold) f.part.rotation.x = Math.sin(t * 30) * 0.5; if (k === K.boss) { const v = bossOpen(a) ? 1 : 0; f.part.position.x = lerp(f.part.position.x, v * 2.3, dt * 8); f.part.rotation.z = f.part.position.x; } }
        if (k === K.boss && Math.random() < dt * 9) sp.add(1, p[0], p[1] + 4.6, -p[2], { c: ['#5a667c', '#8b97a8'], v: 0.6, up: 2.5, s: 0.6, life: 1.4, g: -1, grow: 1 });
        if (k !== K.mail && hits(aim.x, aim.y, p, INFO[k].r)) over = true;
      }
      for (const [id, f] of foes) if (!live.has(id)) { scene.remove(f.g); foes.delete(id); }
      for (let i = beams.length - 1; i >= 0; i--) { const b = beams[i]; if ((b.t -= dt) <= 0) { scene.remove(b.m); b.m.geometry.dispose(); (b.m.material as T.Material).dispose(); beams.splice(i, 1); } else (b.m.material as T.MeshBasicMaterial).opacity = b.t / 0.09; }
      flash -= dt; muzzle.visible = flash > 0; muzzle.position.set(0.55, 1.75, -2.3); muzzle.rotation.z = t * 50;
      valley.update(dt, t, sp); for (const e of s.e) { const a = clock - e[3], p = pos(e[1], e[2], a); blobs.set(s.e.indexOf(e) % 40, p[0], 0.06, -p[2], a > 0 && a < life(e[1], e[2]) ? INFO[e[1]].r * 2.6 * clamp(1.3 - p[1] * 0.07, 0.3, 1) : 0); } blobs.mesh.count = Math.min(40, s.e.length); sp.update(dt); pop.update(dt, cam); shake = Math.max(0, shake - dt * 2.6); const k = shake * shake * 0.22; cam.position.set((Math.random() - 0.5) * k, CAM_Y + Math.sin(t * 19) * 0.006 + (Math.random() - 0.5) * k, 0); ren.render(scene, cam);

      const { w, h: H } = c.size(), [mx, my] = px(aim.x, aim.y); ui.me.style.transform = `translate(${mx}px,${my}px)`; ui.me.classList.toggle('over', over);
      for (const b of u.b.p) { if (b[0] === c.meId) continue; let e = rets.get(b[0]); if (!e) { const p = c.player(b[0]); e = h('div', 'ho-ret', '', ui.rets); e.style.color = p?.color ?? '#fff'; h('small', '', p?.name ?? '', e); rets.set(b[0], e); } const a = u.a.p.find((z) => z[0] === b[0]) ?? b, [x, y] = px(lerp(a[1], b[1], u.k), lerp(a[2], b[2], u.k)); e.style.transform = `translate(${x}px,${y}px)`; }
      const me = s.p.find((p) => p[0] === c.meId), boss = s.e.find((e) => e[1] === K.boss), coop = c.round.ruleset === 'coop', teams = c.round.ruleset === 'teams';
      ui.boss.style.display = boss ? '' : 'none'; if (boss) { (ui.boss.firstChild as HTMLElement).style.width = `${boss[4] * 100}%`; ui.boss.classList.toggle('open', bossOpen(clock - boss[3])); }
      ui.time.textContent = mmss(c.timeLeft()); (ui.hp.firstChild as HTMLElement).style.width = `${s.hp}%`; ui.hp.classList.toggle('low', s.hp < 30); if (coop && s.hp < 30 && t > beat) { beat = t + 0.9; c.sfx('hurry', { rate: 0.6, vol: 0.7 }); }
      if (me) { const m = mult(me[5]); ui.combo.textContent = m > 1 ? `×${m}` : ''; if (score !== me[3]) { score = me[3]; ui.score.textContent = String(score); } ui.stun.classList.toggle('on', !!me[7]); bomb.label(me[6] ? `Bomba ×${me[6]}` : 'Sin bomba'); bomb.el.classList.toggle('off', !me[6]); }
      const since = performance.now() / 1000 - reloadAt, rl = since < RELOAD; if (!rl && !localAmmo) localAmmo = CLIP; [...ui.ammo.children].forEach((e, i) => e.classList.toggle('on', rl ? i < (since / RELOAD) * CLIP : i < localAmmo)); ui.ammo.classList.toggle('load', rl); fire.label(rl ? 'Recargando' : 'Dispara'); fire.cool(rl ? 1 - since / RELOAD : 0); load.el.classList.toggle('off', localAmmo === CLIP || rl);
      const rows = teams ? [0, 1].map((i) => ({ n: i ? 'Turquesa' : 'Coral', col: TEAM_COLORS[i], v: s.p.filter((p) => c.player(p[0])?.team === i).reduce((a, p) => a + p[3], 0), me: c.player(c.meId)?.team === i })) : [...s.p].sort((a, b) => b[3] - a[3]).slice(0, 4).map((p) => ({ n: c.player(p[0])?.name ?? '', col: c.player(p[0])?.color ?? '#fff', v: p[3], me: p[0] === c.meId }));
      const key = rows.map((r) => r.n + r.v).join(); if (ui.rank.dataset.k !== key) { ui.rank.dataset.k = key; ui.rank.replaceChildren(...rows.map((r) => { const e = h('div', r.me ? 'me' : ''); h('i', '', '', e).style.background = r.col; h('span', '', r.n, e); h('b', '', String(r.v), e); return e; })); }
      if (q.check(dt)) this.resize(w, H);
    },
    dispose() { for (const p of parts.values()) { p.body.dispose(); p.part?.dispose(); p.edge.dispose(); p.edge2?.dispose(); } freeScene(scene, ren); foes.clear(); },
  };
}
