import { TEAM_COLORS } from '../shared/types.ts';
import { H, toWorld, W, type Row, type Snap } from '../shared/party.ts';
import { clamp, lerp } from '../shared/util.ts';
import type { Ambience, Sfx, Song } from './audio.ts';
import { drawHead, INK, lookOf, type Mood } from './avatar.ts';
import { h, mmss, padButton, SnapBuffer, type ClientCtx, type ClientGame } from './kit.ts';
import { scale } from './stage.ts';
import { drawHand, type HandPose } from './hands.ts';
import rosetaUrl from './img/roseta.png';
import './flat.css';

type G = CanvasRenderingContext2D;
interface Bit { x: number; y: number; vx: number; vy: number; t: number; T: number; r: number; c: string; g: number; k: number; a: number }
export interface FlatSpec<S extends Snap> {
  music?: Song; theme?: Song; ambience?: Ambience;
  /** Colores del mando: fondo, botón grande y su tinta. */
  look: { deck: string; pad: string; ink: string; out?: string };
  /** Botones: sitio, texto y acción. `hold` avisa también al soltar. */
  buttons: { at: 'r1' | 'l1' | 'l2'; text: string; act: string; hold?: boolean; data?(a: Api<S>): unknown; sfx?: Sfx }[];
  shake?: string;
  /** Fondo fijo, se pinta una vez. */
  bg(g: G): void;
  draw(a: Api<S>, s: S, dt: number, t: number): void;
  event(a: Api<S>, type: string, d: any): void;
  /** Miras de los demás y la propia. `none` si el juego ya las pinta a su manera. */
  cursors?: 'all' | 'mine' | 'none';
  snapDelay?: number;
}
export class Api<S extends Snap> {
  g!: G; c!: ClientCtx; mx = W / 2; my = H / 2; clock = 0; shakeK = 0; bits: Bit[] = []; buf = new SnapBuffer<S>(); pads = new Map<string, ReturnType<typeof padButton>>(); ui: Record<string, HTMLElement> = {}; store: Record<string, any> = {};
  private faces = new Map<string, HTMLCanvasElement>(); k = 1; ox = 0; oy = 0; ros = new Image();
  get me(): Row | undefined { return this.buf.latest?.p.find((r) => r[0] === this.c.meId); }
  color(id: string) { return this.c.player(id)?.color ?? '#fff'; }
  name(id: string) { return this.c.player(id)?.name ?? ''; }
  isMe(id: string) { return id === this.c.meId; }
  /** Posición suavizada de la mira de alguien; la mía, sin retraso. */
  at(id: string): [number, number] { if (this.isMe(id)) return [this.mx, this.my]; return this.mid((s) => s.p.find((r) => r[0] === id)?.slice(1, 3) as number[] | undefined) as [number, number] ?? [W / 2, H / 2]; }
  /** Interpola entre los dos últimos estados unos números sacados de cada uno. */
  mid(f: (s: S) => number[] | undefined, jump = 220): number[] | null { const q = this.buf.sample(85); if (!q) return null; const a = f(q.a), b = f(q.b); if (!b) return null; if (!a) return b; return b.map((v, i) => (Math.abs(v - a[i]) > jump ? v : lerp(a[i], v, q.k))); }
  circle(x: number, y: number, r: number, c: string, ry = r) { this.g.fillStyle = c; this.g.beginPath(); this.g.ellipse(x, y, r, ry, 0, 0, 7); this.g.fill(); }
  box(x: number, y: number, w: number, hh: number, r: number, c: string, line = 0) { this.g.fillStyle = c; this.g.beginPath(); this.g.roundRect(x, y, w, hh, r); this.g.fill(); if (line) { this.g.lineWidth = line; this.g.strokeStyle = INK; this.g.stroke(); } }
  /** Forma con contorno de cómic. */
  ink(f: (g: G) => void, c: string, w = 5) { const g = this.g; g.beginPath(); f(g); g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); g.fillStyle = c; g.fill(); }
  text(s: string, x: number, y: number, size: number, c = '#fff', line: string | null = INK, font = '"Dela Gothic One"') { const g = this.g; g.font = `${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (line) { g.lineWidth = size * 0.28; g.strokeStyle = line; g.lineJoin = 'round'; g.strokeText(s, x, y); } g.fillStyle = c; g.fillText(s, x, y); }
  tag(s: string, x: number, y: number, c: string) { const g = this.g; g.font = '750 15px "Bricolage Grotesque Variable"'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(s).width + 14; this.box(x - w / 2, y - 11, w, 22, 7, c); g.fillStyle = INK; g.fillText(s, x, y + 1); }
  /** Cabeza de muñeco, en caché. r = radio aproximado. */
  face(look: number, color: string, mood: Mood, x: number, y: number, r: number, rot = 0, sx = 1, sy = 1) { const T = performance.now() / 1000, w = Math.sin(T * (mood === 'bien' ? 7 : 11) + look) * (mood === 'triste' ? 0.015 : 0.05); sx *= 1 + w; sy *= 1 - w; rot += Math.sin(T * 5.3 + look * 1.7) * 0.05; if (mood === 'bien' && (T * 0.37 + look * 0.13) % 1 < 0.12) mood = 'feliz'; const key = `${look}${color}${mood}`; let c = this.faces.get(key); if (!c) { c = document.createElement('canvas'); c.width = c.height = 200; const q = c.getContext('2d')!; q.scale(200 / 310, 200 / 310); q.translate(155, 168); drawHead(q, lookOf(look), color, mood); this.faces.set(key, c); } const g = this.g, s = r * 3.1; g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale(sx, sy); g.drawImage(c, -s / 2, -s * 0.54, s, s); g.restore(); }
  playerFace(id: string, mood: Mood, x: number, y: number, r: number, rot = 0, sx = 1, sy = 1) { this.face(this.c.player(id)?.look ?? 0, this.color(id), mood, x, y, r, rot, sx, sy); }
  /** Mano de color de alguien. */
  hand(id: string, pose: HandPose, x: number, y: number, s = 1, rot = 0, flip = false) { drawHand(this.g, this.color(id), pose, x, y, s, rot, flip); }
  press = 0;
  roseta(x: number, y: number, r: number, c: string, rot = 0) { const g = this.g; g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 60; i++) { const a = (i / 60) * 6.283 + rot, q = r * (0.93 + 0.07 * Math.cos(a * 10 - rot * 10)); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }
  ring(x: number, y: number, r: number, f: number, c: string, w = 8) { const g = this.g; g.lineCap = 'round'; g.lineWidth = w + 4; g.strokeStyle = INK; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.arc(x, y, r, -1.57, -1.57 + 6.283 * clamp(f, 0.001, 1)); g.stroke(); }
  /** Partículas. k: 0 círculo, 1 confeti, 2 estrella. */
  burst(n: number, x: number, y: number, c: string[], v = 180, r = 6, T = 0.7, g = 420, k = 0, up = 0) { if (this.c.lowQuality) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, q = v * (0.3 + Math.random()); this.bits.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - up, t: 0, T: T * (0.6 + Math.random() * 0.7), r: r * (0.5 + Math.random()), c: c[i % c.length], g, k, a: a * 3 }); } if (this.bits.length > 320) this.bits.splice(0, this.bits.length - 320); }
  /** Onda de impacto. */
  wave(x: number, y: number, c = '#fff', r = 70) { this.bits.push({ x, y, vx: 0, vy: 0, t: 0, T: 0.38, r, c, g: 0, k: 9, a: 0 }); }
  /** Cartel de cómic o puntos sobre el escenario. */
  pop(s: string, x: number, y: number, c = '#ffe45c', size = 26) { this.store.pops = [...(this.store.pops ?? []).filter((p: any) => p.s !== s || p.t > 0.5 || Math.hypot(p.x - x, p.y - y) > 60).slice(-14), { s, x: clamp(x, 60, W - 60), y, c, size, t: 0, r: (Math.random() - 0.5) * 0.24 }]; }
  say(t: string, cls = '') { const e = h('p', cls, t, this.ui.feed); setTimeout(() => e.remove(), 2000); while (this.ui.feed.children.length > 2) this.ui.feed.firstChild!.remove(); }
  big(t: string) { if (this.ui.big.textContent !== t) this.ui.big.textContent = t; }
  sfx(n: Sfx, x = W / 2, vol = 1, rate = 1) { this.c.sfx(n, { pan: clamp((x / W) * 1.7 - 0.85, -0.85, 0.85), vol, rate }); }
  shake(k: number) { this.shakeK = Math.max(this.shakeK, k); }
  label(at: string, s: string, off = false, now = false) { const p = this.pads.get(at); if (!p) return; p.label(s); p.el.classList.toggle('off', off); p.el.classList.toggle('now', now); }
  cool(at: string, v: number) { this.pads.get(at)?.cool(v); }
  act(type: string, data?: unknown) { this.c.act(type, data); }
}

/** Hace un juego 2D completo a partir de cómo se pinta: cámara, mando, marcador, miras, partículas y carteles van incluidos. */
export function flat<S extends Snap>(make: () => FlatSpec<S>): () => ClientGame {
  return () => {
    const spec = make(), a = new Api<S>(), bg = document.createElement('canvas'); let cv: HTMLCanvasElement, c: ClientCtx, dpr = 2;
    const hud = (s: S) => {
      const left = c.timeLeft(); a.ui.time.textContent = mmss(left); a.ui.time.classList.toggle('hot', left < 15);
      const coop = c.round.ruleset === 'coop', teams = c.round.ruleset === 'teams', sum = (k: number) => s.p.filter((r) => c.player(r[0])?.team === k).reduce((q, r) => q + r[3], 0);
      if (coop && s.g) { const tot = s.p.reduce((q, r) => q + r[3], 0), key = `${tot}|${s.h}`; if (a.ui.rank.dataset.k !== key) { a.ui.rank.dataset.k = key; a.ui.coins.textContent = String(tot); a.ui.fill.style.width = `${Math.min(100, (tot / s.g[2]) * 100)}%`; [...a.ui.marks.children].forEach((m, i) => { (m as HTMLElement).style.left = `${(s.g![i] / s.g![2]) * 100}%`; m.classList.toggle('on', tot >= s.g![i]); }); a.ui.hearts.textContent = '♥'.repeat(Math.max(0, Math.min(12, s.h ?? 0))); } return; }
      const rows = teams ? [0, 1].map((k) => ({ n: k ? 'Turquesa' : 'Coral', col: TEAM_COLORS[k], v: sum(k), me: c.player(c.meId)?.team === k, id: '' })) : [...s.p].sort((x, y) => y[3] - x[3]).map((r, i) => ({ n: a.name(r[0]), col: a.color(r[0]), v: r[3], me: a.isMe(r[0]), id: r[0], i })).filter((r, i, l) => i < 4 - (l.findIndex((q) => q.me) > 3 ? 1 : 0) || r.me);
      const key = rows.map((r) => r.n + r.v).join(); if (a.ui.rank.dataset.k !== key) { a.ui.rank.dataset.k = key; a.ui.rank.replaceChildren(...rows.map((r) => { const e = h('div', r.me ? 'me' : ''); h('i', '', '', e).style.background = r.col; h('span', '', r.n, e); h('b', '', String(r.v), e); return e; })); }
    };
    return {
      music: spec.music, theme: spec.theme, ambience: spec.ambience,
      init(ctx) {
        c = a.c = ctx; cv = h('canvas', '', '', c.view); a.g = cv.getContext('2d')!; a.ros.src = rosetaUrl;
        for (const e of [c.hud, c.deck]) { e.classList.add('fl'); e.style.setProperty('--deck', spec.look.deck); e.style.setProperty('--hot', spec.look.pad); e.style.setProperty('--hotink', spec.look.ink); }
        a.ui.feed = h('div', 'fl-feed', '', c.hud); a.ui.big = h('div', 'fl-big', '', c.hud);
        a.ui.time = h('div', 'fl-time', '', c.deck); a.ui.rank = h('div', 'fl-rank', '', c.deck);
        if (c.round.ruleset === 'coop') { a.ui.rank.classList.add('coop'); a.ui.coins = h('b', '', '0', a.ui.rank); const b = h('div', 'fl-bar', '', a.ui.rank); a.ui.fill = h('i', '', '', b); a.ui.marks = h('span', '', '', b); for (let i = 0; i < 3; i++) h('s', '', '★', a.ui.marks); a.ui.hearts = h('em', '', '', a.ui.rank); }
        a.ui.info = h('div', 'fl-info', '', c.deck);
        for (const b of spec.buttons) a.pads.set(b.at, padButton(c.deck, `${b.at} ${b.at === 'r1' ? 'big' : 'small'}`, b.text, () => { a.press = 1; c.act(b.act, b.data ? b.data(a) : b.hold ? 1 : undefined); if (b.sfx) c.sfx(b.sfx); c.buzz(15); }, b.hold ? () => c.act(b.act, 0) : undefined));
        if (spec.shake) c.onShake(() => c.act(spec.shake!));
        const z = c.size(); this.resize(z.w, z.h);
      },
      resize(w, q) {
        dpr = Math.min(devicePixelRatio * scale(), c.lowQuality ? 1.5 : 2.5); cv.width = Math.round(w * dpr); cv.height = Math.round(q * dpr); a.k = Math.min(cv.width / W, cv.height / H); a.ox = (cv.width - W * a.k) / 2; a.oy = (cv.height - H * a.k) / 2;
        bg.width = cv.width; bg.height = cv.height; const b = bg.getContext('2d')!; b.fillStyle = spec.look.out ?? spec.look.deck; b.fillRect(0, 0, bg.width, bg.height); b.setTransform(a.k, 0, 0, a.k, a.ox, a.oy); b.beginPath(); b.rect(0, 0, W, H); b.clip(); const keep = a.g; a.g = b; spec.bg(b); a.g = keep;
      },
      snapshot(s: S) { a.buf.push(s); a.clock = !a.clock || Math.abs(a.clock - s.t) > 0.5 ? s.t : a.clock + (s.t - a.clock) * 0.1; },
      event(type, d) { spec.event(a, type, d ?? {}); },
      start() {}, finish() {},
      update(dt, t) {
        const s = a.buf.latest; if (!s) return; if (c.timeLeft() < c.round.duration) a.clock += dt; [a.mx, a.my] = toWorld(c.pointer); const g = a.g;
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(bg, 0, 0); a.shakeK = Math.max(0, a.shakeK - dt * 2.6); const sh = a.shakeK * a.shakeK * 9 * a.k; g.setTransform(a.k, 0, 0, a.k, a.ox + (Math.random() - 0.5) * sh, a.oy + (Math.random() - 0.5) * sh); g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
        spec.draw(a, s, dt, t);
        for (let i = a.bits.length - 1; i >= 0; i--) { const b = a.bits[i]; if ((b.t += dt) > b.T) { a.bits.splice(i, 1); continue; } const u = b.t / b.T; g.globalAlpha = 1 - u * u; if (b.k === 9) { g.lineWidth = 10 * (1 - u) + 1; g.strokeStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.r * (0.2 + 0.8 * (1 - (1 - u) ** 3)), 0, 7); g.stroke(); continue; } b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; g.fillStyle = b.c; if (!b.k) { g.beginPath(); g.arc(b.x, b.y, b.r * (1 - u * 0.4), 0, 7); g.fill(); } else { g.save(); g.translate(b.x, b.y); g.rotate(b.a + b.t * 9); if (b.k === 1) g.fillRect(-b.r, -b.r * 0.6, b.r * 2, b.r * 1.2); else { g.beginPath(); for (let q = 0; q < 10; q++) { const z = (q / 10) * 6.283, l = q % 2 ? b.r * 0.5 : b.r * 1.15; g.lineTo(Math.cos(z) * l, Math.sin(z) * l); } g.fill(); } g.restore(); } } g.globalAlpha = 1;
        if ((spec.cursors ?? 'all') !== 'none') { if (spec.cursors !== 'mine') for (const r of s.p) if (!a.isMe(r[0])) { const [x, y] = a.at(r[0]); a.hand(r[0], 'punta', x, y, 0.72, -0.2); } a.press = Math.max(0, a.press - dt * 6); a.hand(c.meId, 'punta', a.mx, a.my, 1.12 - a.press * 0.18, -0.2); }
        for (const p of (a.store.pops ?? []) as any[]) { p.t += dt; if (p.t > 0.95) continue; const q = p.t < 0.14 ? p.t / 0.11 : 1; g.save(); g.globalAlpha = clamp((0.95 - p.t) * 4, 0, 1); g.translate(p.x, p.y - p.t * 30); g.rotate(p.r); g.scale(q, q); a.text(p.s, 0, 0, p.size, p.c); g.restore(); }
        g.restore(); hud(s);
      },
      dispose() { cv.remove(); a.bits.length = 0; },
    };
  };
}
export { H, INK, lerp, clamp, W };
