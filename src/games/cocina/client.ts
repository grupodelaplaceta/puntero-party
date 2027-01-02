import { clamp, lerp } from '../../shared/util.ts';
import { h, mmss, padButton, SnapBuffer, type ClientCtx, type ClientGame } from '../../client/kit.ts';
import { scale } from '../../client/stage.ts';
import { drawHand as glove } from '../../client/hands.ts';
import { drawHead, lookOf, type Mood } from '../../client/avatar.ts';
import { background, board, crate, dish, food, INK, pan, RR } from './draw.ts';
import { asKitchen, BURN, COOK, CUTS, DOUSE, H, HEARTS, intent, isPlate, plateItems, RECIPES, STATIONS, toWorld, under, W, type Snap } from './kitchen.ts';
import './style.css';

interface Bit { x: number; y: number; vx: number; vy: number; t: number; T: number; r: number; c: string; g: number }

export default function create(): ClientGame {
  let c: ClientCtx, cv: HTMLCanvasElement, g: CanvasRenderingContext2D, bg: HTMLCanvasElement, k = 1, ox = 0, oy = 0, dpr = 2;
  const buf = new SnapBuffer<Snap>(), bits: Bit[] = [], kick = new Map<number, number>(), tickets = new Map<number, { el: HTMLElement; bar: HTMLElement; fc: HTMLCanvasElement; mood: string; look: number }>(), swing = new Map<string, number>();
  const ui: Record<string, HTMLElement> = {};
  let main: ReturnType<typeof padButton>, last = '';

  const fly = (n: number, x: number, y: number, cs: string[], v: number, r: number, T: number, gr = 500, up = 0) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, q = v * (0.3 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - up, t: 0, T: T * (0.6 + Math.random() * 0.7), r: r * (0.5 + Math.random()), c: cs[i % cs.length], g: gr }); } if (bits.length > 260) bits.splice(0, bits.length - 260); };
  const say = (t: string, cls = '') => { const e = h('p', cls, t, ui.feed); setTimeout(() => e.remove(), 2200); while (ui.feed.children.length > 2) ui.feed.firstChild!.remove(); };
  const at = (kind: string, i: number) => STATIONS.find((s) => s.k === kind && s.i === i)!;
  const name = (id: string) => (id === c.meId ? 'Tú' : c.player(id)?.name ?? '');

  function ticket(id: number, r: number) {
    const q = RECIPES[r], el = h('div', 'ck-ticket', '', ui.orders); h('b', '', q.name, el); const fc = h('canvas', 'ck-face', '', el); fc.width = fc.height = 132; const ic = h('div', 'ck-need', '', el);
    for (const it of q.items) { const b = h('canvas', '', '', ic), x = b.getContext('2d')!; b.width = b.height = 96; x.translate(48, 48); x.scale(1.4, 1.4); food(x, it); }
    const bar = h('i', '', '', h('u', '', '', el)); const t = { el, bar, fc, mood: '' as string, look: id * 131 + 7 }; tickets.set(id, t); return t;
  }
  function hud(s: Snap) {
    ui.time.textContent = mmss(c.timeLeft()); ui.time.classList.toggle('hot', c.timeLeft() < 20);
    ui.coins.textContent = String(s.s);
    const next = s.g.findIndex((v) => s.s < v), to = next < 0 ? s.g[2] : s.g[next];
    ui.fill.style.width = `${Math.min(100, (s.s / s.g[2]) * 100)}%`; ui.goal.textContent = next < 0 ? 'Tres estrellas' : `${to} para ${['una estrella', 'dos estrellas', 'tres estrellas'][next]}`;
    [...ui.marks.children].forEach((m, i) => { (m as HTMLElement).style.left = `${(s.g[i] / s.g[2]) * 100}%`; m.classList.toggle('on', s.s >= s.g[i]); });
    [...ui.hearts.children].forEach((m, i) => m.classList.toggle('off', i >= s.v));
    for (const [id, t] of tickets) if (!s.o.some((o) => o[0] === id)) { tickets.delete(id); t.el.classList.add('gone'); setTimeout(() => t.el.remove(), 250); }
    for (const [id, r, l, T] of s.o) { const t = tickets.get(id) ?? ticket(id, r), f = l / T; t.bar.style.width = `${f * 100}%`; const md: Mood = f > 0.66 ? 'feliz' : f > 0.4 ? 'bien' : f > 0.25 ? 'triste' : 'enfado'; if (t.mood !== md) { t.mood = md; const x = t.fc.getContext('2d')!; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 132, 132); x.scale(132 / 310, 132 / 310); x.translate(155, 168); drawHead(x, lookOf(t.look), ['#ff6f9f', '#4fb8ff', '#8a5bff', '#ffb02e'][id % 4], md); } t.el.classList.toggle('mid', f < 0.5); t.el.classList.toggle('late', f < 0.25); }
  }
  const put = (x: number, y: number, s: number, f: () => void, r = 0) => { g.save(); g.translate(x, y); if (r) g.rotate(r); g.scale(s, s); f(); g.restore(); };
  const ring = (x: number, y: number, r: number, f: number, col: string) => { g.lineCap = 'round'; g.lineWidth = 11; g.strokeStyle = '#12324a'; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.lineWidth = 7; g.strokeStyle = col; g.beginPath(); g.arc(x, y, r, -1.57, -1.57 + 6.283 * clamp(f, 0.001, 1)); g.stroke(); };

  return {
    ambience: 'cocina',
    music: { bpm: 126, root: 130.8, snare: [0, 0, 0, 0, 1, 0, 0, 0], bass: [1, 0, 0, 1, 0, 0, 8, 0, 6, 0, 0, 6, 0, 0, 8, 0], lead: [13, 0, 17, 0, 20, 0, 0, 17, 18, 0, 15, 0, 13, 0, 0, 0, 20, 0, 17, 0, 13, 0, 0, 15, 17, 0, 15, 0, 12, 0, 0, 0], kick: [1, 0, 0, 0, 1, 0, 0, 0], hat: [0, 0, 1, 0], wave: 'square' },
    init(ctx) {
      c = ctx; cv = h('canvas', '', '', c.view); g = cv.getContext('2d')!; bg = document.createElement('canvas');
      c.hud.classList.add('ck'); c.deck.classList.add('ck');
      ui.feed = h('div', 'ck-feed', '', c.hud);
      const m = h('div', 'ck-money', '', c.deck); ui.coins = h('b', '', '0', m); const r = h('div', 'ck-bar', '', m); ui.fill = h('i', '', '', r); ui.marks = h('span', '', '', r); for (let i = 0; i < 3; i++) h('s', '', '★', ui.marks);
      ui.time = h('div', 'ck-time', '', m); ui.goal = h('small', '', '', m); ui.hearts = h('div', 'ck-hearts', '', m); for (let i = 0; i < HEARTS; i++) h('i', '', '♥', ui.hearts);
      ui.orders = h('div', 'ck-orders', '', c.deck);
      main = padButton(c.deck, 'r1 big', 'Usar', () => c.act('use')); c.onShake(() => c.act('shake'));
      const { w, h: q } = c.size(); this.resize(w, q);
    },
    resize(w, q) {
      dpr = Math.min(devicePixelRatio * scale(), c.lowQuality ? 1.5 : 2.5); cv.width = Math.round(w * dpr); cv.height = Math.round(q * dpr);
      // En horizontal se deja sitio a los pedidos (izquierda) y al botón (derecha).
      const over = innerWidth > innerHeight, l = over ? 166 : 0, rt = over ? 136 : 0, tp = over ? 46 : 0, bt = over ? 54 : 0;
      k = Math.min((w - l - rt) / W, (q - tp - bt) / H) * dpr; ox = l * dpr + ((w - l - rt) * dpr - W * k) / 2; oy = tp * dpr + ((q - tp - bt) * dpr - H * k) / 2;
      bg.width = cv.width; bg.height = cv.height; const b = bg.getContext('2d')!; b.fillStyle = INK; b.fillRect(0, 0, bg.width, bg.height); b.setTransform(k, 0, 0, k, ox, oy); b.beginPath(); b.roundRect(0, 0, W, H, over ? 24 : 0); b.clip();
      background(b, W, H); for (const s of STATIONS) { b.save(); b.translate(s.x, s.y); if (s.k === 'crate') crate(b, s.of!); if (s.k === 'board') board(b); b.restore(); }
    },
    snapshot(s: Snap) { buf.push(s); },
    event(type, d) {
      const me = d?.id === c.meId;
      if (type === 'do') {
        const s = at(d.k, d.i), i = STATIONS.indexOf(s), o = { pan: (s.x / W) * 1.6 - 0.8, vol: me ? 1 : 0.35 }; kick.set(i, 1); swing.set(d.id, 1);
        if (d.a === 'chop') { fly(5, s.x, s.y, ['#fff6d8', '#a6e37c', '#ff9d8f'], 130, 5, 0.45); c.sfx('chop', o); }
        else if (d.a === 'douse') { fly(9, s.x, s.y - 10, ['#ffffff', '#d7f1ff'], 120, 12, 0.5, -40); c.sfx('extinguish', o); }
        else if (d.a === 'fry') { fly(8, s.x, s.y, ['#ffffffb0'], 60, 9, 0.7, -90); c.sfx('sizzle', o); }
        else if (d.a === 'bin') { c.sfx('bin', o); }
        else if (['take', 'pick', 'lift', 'plate'].includes(d.a)) { c.sfx(d.a === 'plate' ? 'plate' : 'grab', o); } else c.sfx(d.a === 'add' || d.a === 'set' ? 'plate' : 'drop', o);
        if (me) c.buzz(d.a === 'chop' ? 28 : 15);
      } else if (type === 'no' && me) { c.sfx('error'); c.buzz([20, 30, 20]); main.el.animate([{ transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }, { transform: 'none' }], 160); }
      else if (type === 'served') { const s = at('pass', 0); fly(26, s.x, s.y - 20, ['#ffe45c', '#ffffff', '#ffb02e'], 240, 7, 0.9, 500, 120); c.sfx('bell'); c.sfx('coin'); say(`${name(d.id)}: ${RECIPES[d.r].name} +${d.v}`, 'good'); c.buzz(me ? [30, 30, 60] : 20); }
      else if (type === 'lost') { say(d.n > 1 ? `Se van ${d.n} clientes` : 'Se va un cliente', 'bad'); c.sfx('lose'); ui.hearts.animate([{ transform: 'scale(1.5)' }, { transform: 'none' }], 400); }
      else if (type === 'fire') { say('¡Fuego en la cocina!', 'bad'); c.sfx('fire'); c.buzz([60, 40, 60]); }
      else if (type === 'ready') c.sfx('ready'); else if (type === 'safe') { c.sfx('lock'); say('Fuego apagado', 'good'); } else if (type === 'order') c.sfx('ticket');
    },
    start() {},
    update(dt, t) {
      const q = buf.sample(70), s = buf.latest; if (!q || !s) return;
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bg, 0, 0); g.setTransform(k, 0, 0, k, ox, oy);
      const [mx, my] = toWorld(c.pointer.x, c.pointer.y), hit = under(mx, my), mine = s.h.find((x) => x[0] === c.meId), hand = mine?.[3] ?? '', it = intent(asKitchen(s), STATIONS[hit], hand);
      const pop = (i: number) => { const v = Math.max(0, (kick.get(i) ?? 0) - dt * 6); kick.set(i, v); return 1 + v * 0.1; };
      if (hit >= 0) { const z = STATIONS[hit]; g.lineWidth = 7; g.strokeStyle = it.act ? '#ffffff' : '#12324a90'; g.beginPath(); g.roundRect(z.x - z.w / 2 + 1, z.y - z.h / 2 + 1, z.w - 2, z.h - 2, 18); g.stroke(); }
      STATIONS.forEach((z, i) => {
        const e = pop(i);
        if (z.k === 'board') { const [item, cut] = s.b[z.i]; if (item) { put(z.x, z.y - 2, e * 1.15, () => food(g, item)); if (item.length === 1) { ring(z.x + 42, z.y - 30, 14, cut / CUTS, '#a6e37c'); } } }
        if (z.k === 'pan') {
          const [item, v, fire] = s.p[z.i]; put(z.x, z.y, e, () => pan(g, !!item));
          if (item) {
            const done = v >= COOK, warn = v > BURN - 4.5; put(z.x + Math.sin(t * 30) * 0.6, z.y, 0.95, () => food(g, done ? (item === 'C' ? 'Ck' : 'Fk') : item));
            ring(z.x - 40, z.y - 36, 14, done ? 1 - (v - COOK) / (BURN - COOK) : v / COOK, done ? (warn && Math.sin(t * 18) > 0 ? '#ff3b2f' : '#57e07a') : '#ffc62e');
            if (Math.random() < dt * (warn ? 22 : 7)) bits.push({ x: z.x + (Math.random() - 0.5) * 40, y: z.y - 14, vx: (Math.random() - 0.5) * 16, vy: -34, t: 0, T: 1.1, r: 9, c: warn ? '#3a3a44a0' : '#ffffff90', g: -20 });
          }
          if (fire > 0) { for (let j = 0; j < 7; j++) { const a = j * 0.9, f = (0.5 + fire / DOUSE / 2) * (26 + 14 * Math.sin(t * 11 + j * 2)); for (const [cc, m] of [['#ff4a1f', 1], ['#ffb02e', 0.66], ['#fff2a8', 0.34]] as const) { g.fillStyle = cc; const x = z.x + Math.sin(a * 2.4) * 27, y = z.y + 16; g.beginPath(); g.moveTo(x - 13 * m, y); g.quadraticCurveTo(x - 10 * m, y - f * m, x + Math.sin(t * 9 + j) * 6, y - f * 2 * m); g.quadraticCurveTo(x + 12 * m, y - f * m, x + 13 * m, y); g.fill(); } } ring(z.x, z.y - 56, 13, fire / DOUSE, '#ff4a1f'); }
        }
        if (z.k === 'plate' && s.d[z.i].length) put(z.x, z.y, e, () => dish(g, s.d[z.i]));
      });
      const drawHand = (id: string, x: number, y: number, hd: string) => {
        const p = c.player(id), me = id === c.meId, w = Math.max(0, (swing.get(id) ?? 0) - dt * 7); swing.set(id, w); g.globalAlpha = me ? 1 : 0.9;
        if (hd) put(x, y - 12, isPlate(hd) ? 0.84 : 0.95, () => (isPlate(hd) ? dish(g, plateItems(hd)) : food(g, hd)));
        put(x, y + 14, (me ? 1.25 : 0.95) * (1 - w * 0.16), () => glove(g, p?.color ?? '#fff', hd || w > 0 ? 'puño' : 'abre', 0, 0, 1), -0.12 + w * 0.35); g.globalAlpha = 1;
        if (!me && p) { g.font = '700 17px "Bricolage Grotesque Variable"'; g.textAlign = 'center'; const tw = g.measureText(p.name).width + 14; RR(g, x - tw / 2, y + 47, tw, 22, 7, INK); g.fillStyle = '#fff'; g.fillText(p.name, x, y + 64); }
      };
      for (const b of q.b.h) { if (b[0] === c.meId) continue; const a = q.a.h.find((x) => x[0] === b[0]) ?? b; drawHand(b[0], lerp(a[1], b[1], q.k), lerp(a[2], b[2], q.k), b[3]); }
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; if ((b.t += dt) > b.T) { bits.splice(i, 1); continue; } b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; g.globalAlpha = 1 - b.t / b.T; g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); } g.globalAlpha = 1;
      drawHand(c.meId, mx, my, hand);
      main.label(it.text); if (last !== String(!!it.act)) { last = String(!!it.act); main.el.classList.toggle('off', !it.act); }
      hud(s);
    },
    finish() {}, dispose() { cv.remove(); tickets.clear(); },
  };
}
