import { onPrefs, prefs } from './prefs.ts';

/**
 * Todo el sonido se sintetiza al vuelo: ni un archivo de audio.
 * Tres capas con su propio volumen: efectos (con posición y eco), ambiente de cada escenario y música.
 */
let ac: AudioContext | null = null, sfxBus: GainNode, musBus: GainNode, ambBus: GainNode, echo: ConvolverNode, noise: AudioBuffer;
let out: AudioNode, rate = 1; // destino y tono del efecto que se está construyendo
let wantSong: Song | null = null, wantAmb: Ambience | null = null;

export function unlockAudio() {
  if (!ac) {
    ac = new AudioContext();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6; comp.connect(ac.destination);
    sfxBus = ac.createGain(); musBus = ac.createGain(); ambBus = ac.createGain(); for (const b of [sfxBus, musBus, ambBus]) b.connect(comp);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Eco de plaza: ruido que se apaga en 1,1 s.
    const ir = ac.createBuffer(2, ac.sampleRate * 1.1, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3.2; }
    echo = ac.createConvolver(); echo.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.5; echo.connect(wet).connect(sfxBus);
    out = sfxBus; vol(); onPrefs(vol);
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
  if (wantSong && !loop) playMusic(wantSong);
  if (wantAmb && !ambStop) playAmbience(wantAmb);
}
function vol() { sfxBus.gain.value = prefs.sound * 0.9; ambBus.gain.value = prefs.sound * 0.55; musBus.gain.value = prefs.music * 0.32; }

function tone(f0: number, f1: number, dur: number, type: OscillatorType = 'sine', g = 0.3, at = 0, to: AudioNode = out) {
  const k = to === musBus ? 1 : rate, t = ac!.currentTime + at, o = ac!.createOscillator(), v = ac!.createGain();
  o.type = type; o.frequency.setValueAtTime(f0 * k, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * k), t + dur);
  v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + 0.006); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(v).connect(to); o.start(t); o.stop(t + dur + 0.02);
}
function hiss(f: number, dur: number, g = 0.3, type: BiquadFilterType = 'lowpass', at = 0, f1 = f, to: AudioNode = out, q = 1, attack = 0.002) {
  const t = ac!.currentTime + at, s = ac!.createBufferSource(), b = ac!.createBiquadFilter(), v = ac!.createGain();
  s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur);
  v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + attack); v.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, attack + 0.02));
  s.connect(b).connect(v).connect(to); s.start(t, Math.random()); s.stop(t + dur + attack + 0.03);
}
/** Golpe metálico: parciales que no casan entre sí. */
const metal = (f: number, dur: number, g: number, at = 0) => [1, 1.47, 2.09, 2.56, 3.39].forEach((m, i) => tone(f * m, f * m * 0.995, dur / (1 + i * 0.35), i % 2 ? 'square' : 'triangle', g / (1 + i), at));
const notes = (l: number[], step: number, dur: number, type: OscillatorType, g: number) => l.forEach((f, i) => tone(f, f, dur, type, g, i * step));
/** Público: muchas voces a base de ruido con formantes. */
const crowd = (dur: number, g: number, f0: number, f1: number) => { for (let i = 0; i < 5; i++) hiss(f0 * (0.8 + i * 0.28), dur * (0.8 + Math.random() * 0.4), g / 3, 'bandpass', Math.random() * 0.08, f1 * (0.8 + i * 0.28), out, 4, 0.12); };

const FX = {
  // interfaz
  tap: () => { tone(620, 880, 0.06, 'triangle', 0.25); hiss(4200, 0.02, 0.1, 'highpass'); },
  back: () => tone(520, 300, 0.09, 'triangle', 0.22),
  switch: () => { tone(1500, 900, 0.03, 'square', 0.12); tone(260, 240, 0.05, 'triangle', 0.3, 0.02); },
  siren: () => { for (let i = 0; i < 4; i++) tone(i % 2 ? 660 : 880, i % 2 ? 660 : 880, 0.24, 'triangle', 0.16, i * 0.25); },
  woof: () => { for (const t of [0, 0.15]) { tone(420, 150, 0.1, 'sawtooth', 0.2, t); hiss(900, 0.08, 0.16, 'bandpass', t, 400); } },
  cluck: () => { for (const [t, f] of [[0, 620], [0.08, 700], [0.16, 1100]]) tone(f, f * 1.5, 0.07, 'sawtooth', 0.13, t); },
  quack: () => { for (const t of [0, 0.13]) { tone(520, 300, 0.1, 'sawtooth', 0.17, t); tone(1040, 620, 0.08, 'square', 0.05, t); } },
  skid: () => hiss(2600, 0.35, 0.2, 'bandpass', 0, 1500, out, 7),
  toggle: () => { tone(740, 740, 0.04, 'triangle', 0.22); tone(1100, 1100, 0.06, 'triangle', 0.18, 0.04); },
  join: () => notes([523, 784], 0.08, 0.2, 'triangle', 0.25), leave: () => notes([523, 349], 0.08, 0.2, 'triangle', 0.2),
  lock: () => notes([660, 990], 0.08, 0.14, 'triangle', 0.3),
  target: () => { tone(1320, 1760, 0.14, 'sine', 0.26); hiss(6000, 0.08, 0.12, 'highpass'); },
  tick: () => { tone(440, 440, 0.13, 'square', 0.12); tone(220, 220, 0.1, 'triangle', 0.3); },
  go: () => { tone(880, 880, 0.45, 'square', 0.13); tone(1320, 1320, 0.45, 'triangle', 0.18); tone(440, 440, 0.45, 'sawtooth', 0.07); },
  hurry: () => tone(990, 990, 0.07, 'square', 0.1),
  /** La roseta se abre y se cierra. */
  bloom: () => { hiss(300, 0.42, 0.34, 'bandpass', 0, 2600, out, 1.4, 0.2); notes([392, 523, 659, 880], 0.055, 0.3, 'sine', 0.13); },
  unbloom: () => { hiss(2600, 0.4, 0.26, 'bandpass', 0, 260, out, 1.4, 0.03); tone(880, 1175, 0.35, 'sine', 0.12, 0.05); },
  win: () => { notes([523, 659, 784, 1047], 0.11, 0.34, 'triangle', 0.28); [523, 659, 784].forEach((f) => tone(f, f, 0.8, 'sawtooth', 0.05, 0.44)); crowd(1.8, 0.5, 700, 1100); },
  lose: () => { [392, 349, 311, 262].forEach((f, i) => tone(f, f * 0.98, 0.34, 'sawtooth', 0.1, i * 0.16)); crowd(1, 0.25, 600, 380); },
  star: () => notes([1047, 1568, 2093], 0.05, 0.3, 'sine', 0.2), podium: () => { hiss(180, 0.9, 0.5, 'lowpass', 0, 600, out, 1, 0.7); metal(520, 0.9, 0.12, 0.85); tone(262, 262, 0.7, 'sawtooth', 0.09, 0.85); tone(392, 392, 0.7, 'sawtooth', 0.09, 0.85); },
  whistle: () => { for (const a of [0, 0.22]) { tone(2350, 2350, a ? 0.5 : 0.14, 'square', 0.06, a); tone(2420, 2420, a ? 0.5 : 0.14, 'sine', 0.13, a); hiss(2400, a ? 0.5 : 0.14, 0.1, 'bandpass', a, 2400, out, 12); } },
  // mar
  cannon: () => { hiss(900, 0.5, 0.8, 'lowpass', 0, 80); tone(150, 38, 0.38, 'sine', 0.9); hiss(5000, 0.05, 0.4, 'highpass'); },
  boom: () => { hiss(1600, 0.9, 0.9, 'lowpass', 0, 60); tone(110, 28, 0.7, 'sine', 0.9); for (let i = 0; i < 4; i++) hiss(2400, 0.05, 0.25, 'bandpass', 0.1 + Math.random() * 0.35, 900); },
  wood: () => { tone(190, 80, 0.12, 'square', 0.25); hiss(1100, 0.16, 0.5, 'bandpass', 0, 400); for (let i = 0; i < 3; i++) tone(300 + Math.random() * 300, 120, 0.05, 'square', 0.12, 0.05 + i * 0.05); },
  splash: () => { hiss(1400, 0.55, 0.3, 'bandpass', 0, 500); hiss(4200, 0.35, 0.12, 'highpass', 0.08); },
  sail: () => { hiss(500, 0.3, 0.4, 'bandpass', 0, 1500, out, 1, 0.12); hiss(900, 0.1, 0.5, 'lowpass', 0.26); },
  coin: () => { tone(1180, 1180, 0.08, 'square', 0.1); tone(1760, 1760, 0.28, 'square', 0.1, 0.07); metal(2400, 0.2, 0.05, 0.03); },
  power: () => { [440, 660, 990].forEach((f) => tone(f, f * 1.5, 0.3, 'sawtooth', 0.07)); hiss(800, 0.3, 0.14, 'bandpass', 0, 4000); },
  storm: () => { hiss(300, 1.4, 0.5, 'lowpass', 0, 70, out, 1, 0.05); tone(60, 30, 1.1, 'sine', 0.5); },
  // cocina
  chop: () => { hiss(3200, 0.05, 0.5, 'highpass'); tone(210, 90, 0.07, 'triangle', 0.5); },
  grab: () => tone(340, 560, 0.07, 'sine', 0.3), drop: () => { tone(420, 200, 0.09, 'sine', 0.35); hiss(700, 0.05, 0.25); },
  plate: () => metal(1500, 0.3, 0.1), bin: () => { metal(240, 0.2, 0.16); hiss(700, 0.12, 0.3); },
  sizzle: () => { hiss(5200, 0.9, 0.2, 'highpass', 0, 3600); for (let i = 0; i < 5; i++) hiss(7000, 0.02, 0.2, 'highpass', Math.random() * 0.7); },
  ready: () => notes([1320, 1650], 0.1, 0.24, 'sine', 0.2),
  ticket: () => { for (let i = 0; i < 4; i++) hiss(2600, 0.03, 0.2, 'bandpass', i * 0.045, 2600, out, 3); tone(1560, 1560, 0.12, 'triangle', 0.16, 0.2); },
  bell: () => { tone(2100, 2090, 0.9, 'sine', 0.24); tone(3170, 3160, 0.5, 'sine', 0.1); },
  error: () => { tone(190, 150, 0.16, 'sawtooth', 0.16); tone(160, 120, 0.22, 'sawtooth', 0.16, 0.13); },
  fire: () => { hiss(700, 0.9, 0.4, 'bandpass', 0, 2400); notes([880, 660, 880, 660], 0.13, 0.12, 'square', 0.07); },
  extinguish: () => hiss(3800, 0.35, 0.35, 'highpass'),
  // vóley
  bump: () => { tone(180, 95, 0.12, 'sine', 0.75); hiss(1200, 0.05, 0.3, 'bandpass'); },
  set: () => { tone(330, 250, 0.09, 'sine', 0.45); hiss(2500, 0.03, 0.16, 'bandpass'); },
  spike: () => { hiss(2600, 0.07, 0.8, 'bandpass', 0, 900); tone(240, 60, 0.2, 'sine', 0.95); hiss(700, 0.28, 0.2, 'bandpass', 0.03, 2400, out, 2); },
  block: () => { tone(140, 70, 0.18, 'sine', 0.9); hiss(900, 0.12, 0.6, 'lowpass'); },
  sand: () => { hiss(600, 0.22, 0.6, 'lowpass', 0, 150); tone(90, 45, 0.16, 'sine', 0.6); }, steps: () => hiss(900, 0.05, 0.1, 'lowpass'),
  cheer: () => { crowd(1.7, 0.75, 750, 1250); for (let i = 0; i < 14; i++) hiss(1900, 0.03, 0.14, 'bandpass', 0.15 + Math.random() * 1.1, 1700, out, 2); },
  ooh: () => crowd(0.9, 0.5, 520, 360),
  // tren
  shot: () => { hiss(3800, 0.06, 0.55, 'bandpass', 0, 700); tone(520, 90, 0.11, 'square', 0.22); tone(160, 50, 0.1, 'sine', 0.5); },
  farshot: () => { hiss(2000, 0.05, 0.14, 'bandpass', 0, 600); tone(380, 110, 0.07, 'square', 0.05); },
  empty: () => { tone(900, 700, 0.03, 'square', 0.14); hiss(5000, 0.02, 0.2, 'highpass'); },
  reload: () => { metal(700, 0.05, 0.1); hiss(2400, 0.05, 0.3, 'bandpass', 0.35); metal(480, 0.08, 0.14, 0.7); hiss(3000, 0.05, 0.4, 'bandpass', 0.95); metal(900, 0.1, 0.1, 0.97); },
  dent: () => metal(420, 0.16, 0.2), clank: () => { metal(950, 0.34, 0.16); hiss(6000, 0.05, 0.3, 'highpass'); },
  scrap: () => { metal(260, 0.4, 0.26); hiss(1800, 0.35, 0.6, 'lowpass', 0, 120); for (let i = 0; i < 5; i++) metal(600 + Math.random() * 1200, 0.1, 0.06, 0.1 + Math.random() * 0.4); },
  gold: () => { notes([1319, 1568, 2093, 2637], 0.05, 0.22, 'square', 0.08); metal(1800, 0.5, 0.08); },
  bomb: () => { hiss(2600, 1.1, 1, 'lowpass', 0, 50); tone(130, 24, 0.9, 'sine', 1); tone(900, 60, 0.3, 'sawtooth', 0.14); },
  crash: () => { hiss(1300, 0.5, 0.9, 'lowpass', 0, 90); metal(150, 0.5, 0.34); tone(80, 35, 0.4, 'sine', 0.9); },
  horn: () => [311, 370, 466, 554].forEach((f) => { tone(f, f * 0.985, 0.9, 'sawtooth', 0.07); tone(f, f * 0.985, 0.5, 'sawtooth', 0.07, 1.05); }),
  boss: () => { [92, 98, 87].forEach((f, i) => { tone(f, f, 0.5, 'sawtooth', 0.24, i * 0.42); tone(f * 2.01, f * 2, 0.5, 'square', 0.07, i * 0.42); }); metal(130, 1.2, 0.2, 0.1); },
};
export type Sfx = keyof typeof FX;
const DRY = new Set<Sfx>(['tap', 'back', 'toggle', 'tick', 'hurry', 'steps', 'empty', 'grab', 'chop']);
const recent = new Map<Sfx, number>();

/** pan −1..1 (izquierda a derecha), vol 0..1 (distancia). El tono varía un poco para que no suene repetido. */
export function sfx(n: Sfx, o: { pan?: number; vol?: number; rate?: number } = {}) {
  if (ac?.state !== 'running' || prefs.sound <= 0 || (o.vol ?? 1) < 0.03) return;
  const t = ac.currentTime; if (t - (recent.get(n) ?? -1) < 0.035) return; recent.set(n, t); // ocho cañonazos a la vez no saturan
  const g = ac.createGain(), p = ac.createStereoPanner(); g.gain.value = o.vol ?? 1; p.pan.value = Math.max(-1, Math.min(1, o.pan ?? 0));
  g.connect(p).connect(sfxBus); if (!DRY.has(n)) { const s = ac.createGain(); s.gain.value = 0.35; p.connect(s).connect(echo); }
  out = g; rate = (o.rate ?? 1) * (0.96 + Math.random() * 0.08); FX[n](); out = sfxBus; rate = 1;
  setTimeout(() => p.disconnect(), 4000);
}

/* ---------- ambiente ---------- */

export type Ambience = 'mar' | 'cocina' | 'plaza' | 'tren';
let ambStop: (() => void) | null = null;
export function playAmbience(a: Ambience | null) {
  wantAmb = a; ambStop?.(); ambStop = null;
  if (!a || !ac) return;
  const g = ac.createGain(), live: AudioScheduledSourceNode[] = [], t = ac.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 1.5); g.connect(ambBus);
  const bed = (type: BiquadFilterType, f: number, q: number, v: number, lfo = 0, depth = 0) => {
    const s = ac!.createBufferSource(), b = ac!.createBiquadFilter(), k = ac!.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; k.gain.value = v; s.connect(b).connect(k).connect(g); s.start(0, Math.random()); live.push(s);
    if (lfo) { const o = ac!.createOscillator(), d = ac!.createGain(); o.frequency.value = lfo; d.gain.value = v * depth; o.connect(d).connect(k.gain); o.start(); live.push(o); }
  };
  const every = (min: number, max: number, f: () => void) => { let id = 0; const go = () => { id = window.setTimeout(() => { if (ac!.state === 'running' && prefs.sound > 0) { out = g; rate = 0.9 + Math.random() * 0.2; f(); out = sfxBus; rate = 1; } go(); }, (min + Math.random() * (max - min)) * 1000); }; go(); return () => clearTimeout(id); };
  const ends: (() => void)[] = [];
  if (a === 'mar') {
    bed('lowpass', 420, 0.5, 0.5, 0.11, 0.7); bed('bandpass', 1500, 0.6, 0.09, 0.17, 0.9);
    ends.push(every(4, 10, () => { for (let i = 0; i < 3; i++) tone(1300, 820, 0.17, 'triangle', 0.07, i * 0.24); }), every(5, 11, () => tone(95, 72, 0.5, 'sawtooth', 0.05)));
  } else if (a === 'cocina') {
    bed('lowpass', 240, 0.7, 0.34); bed('highpass', 5200, 0.4, 0.022, 0.5, 0.5); bed('bandpass', 620, 1.4, 0.06, 0.3, 0.6);
    ends.push(every(2, 6, () => metal(900 + Math.random() * 1400, 0.14, 0.025)), every(1.5, 4, () => tone(140 + Math.random() * 60, 240, 0.09, 'sine', 0.06)));
  } else if (a === 'plaza') {
    bed('bandpass', 480, 1.1, 0.3, 0.23, 0.35); bed('bandpass', 1050, 2, 0.11, 0.37, 0.5); bed('highpass', 7000, 0.3, 0.012);
    ends.push(every(3, 7, () => crowd(0.7, 0.2, 600, 800)), every(2, 5, () => { for (let i = 0; i < 5; i++) tone(4300, 4300, 0.03, 'sine', 0.02, i * 0.06); }));
  } else {
    bed('lowpass', 190, 0.8, 0.8); bed('bandpass', 900, 0.5, 0.15, 0.13, 0.5);
    let n = 0; const id = setInterval(() => { if (ac!.state !== 'running') return; out = g; const b = n++ % 4; if (b < 2) { hiss(420, 0.07, 0.5, 'lowpass', 0, 140); metal(190, 0.06, 0.05); } out = sfxBus; }, 165);
    ends.push(() => clearInterval(id), every(14, 24, () => [311, 370, 466].forEach((f) => tone(f, f * 0.98, 1, 'sawtooth', 0.03))));
  }
  ambStop = () => { ends.forEach((f) => f()); const e = ac!.currentTime; g.gain.cancelScheduledValues(e); g.gain.setTargetAtTime(0.0001, e, 0.25); setTimeout(() => { live.forEach((s) => s.stop()); g.disconnect(); }, 1400); };
}

/* ---------- música ---------- */

/** Secuenciador mínimo en semicorcheas. 0 = silencio; los números son semitonos + 1 sobre la raíz. */
export interface Song { bpm: number; root: number; bass: number[]; lead: number[]; kick: number[]; hat: number[]; snare?: number[]; chords?: number[][]; wave?: OscillatorType }
let loop = 0, step = 0, nextAt = 0, tempo = 1;
export const hurryMusic = (on: boolean) => { tempo = on ? 1.18 : 1; };
export function playMusic(s: Song | null) {
  wantSong = s; clearInterval(loop); loop = 0; tempo = 1;
  if (!s || !ac) return;
  const hz = (n: number, o: number) => s.root * 2 ** ((n - 1) / 12 + o);
  step = 0; nextAt = ac.currentTime + 0.1;
  loop = window.setInterval(() => {
    if (ac!.state !== 'running') return;
    if (nextAt < ac!.currentTime - 0.5) nextAt = ac!.currentTime;
    while (nextAt < ac!.currentTime + 0.18) {
      const len = 60 / s.bpm / 4 / tempo, at = Math.max(0, nextAt - ac!.currentTime), g = (a: number[]) => a[step % a.length];
      if (prefs.music > 0) {
        if (g(s.bass)) tone(hz(g(s.bass), -1), hz(g(s.bass), -1), len * 1.7, 'triangle', 0.6, at, musBus);
        // La melodía descansa una vuelta de cada cuatro.
        if (g(s.lead) && Math.floor(step / s.lead.length) % 4 !== 3) tone(hz(g(s.lead), 1), hz(g(s.lead), 1), len * 1.4, s.wave ?? 'square', 0.14, at, musBus);
        if (s.chords && step % 8 === 4) for (const n of s.chords[Math.floor(step / 16) % s.chords.length]) tone(hz(n, 0), hz(n, 0), len * 2.2, 'sawtooth', 0.06, at, musBus);
        if (g(s.kick)) tone(130, 42, 0.13, 'sine', 0.8, at, musBus);
        if (s.snare && g(s.snare)) { hiss(1900, 0.1, 0.36, 'bandpass', at, 1300, musBus); tone(210, 130, 0.07, 'triangle', 0.24, at, musBus); }
        if (g(s.hat)) hiss(7000, 0.04, 0.16, 'highpass', at, 7000, musBus);
      }
      step++; nextAt += len;
    }
  }, 60);
}
/** Nota suelta con hora exacta: la usan los juegos que llevan su propia música. `at` = segundos desde ahora. */
export function note(semi: number, root: number, dur: number, at = 0, kind: 'bajo' | 'melodia' | 'bombo' | 'caja' | 'plato' | 'coro' = 'melodia', vol = 1) {
  if (ac?.state !== 'running') return; const f = root * 2 ** ((semi - 1) / 12), t = Math.max(0, at), m = musBus.gain.value > 0.001 ? musBus : sfxBus;
  if (kind === 'bajo') tone(f / 2, f / 2, dur, 'triangle', 0.6 * vol, t, m); else if (kind === 'coro') tone(f, f, dur, 'sawtooth', 0.06 * vol, t, m); else if (kind === 'bombo') tone(130, 42, 0.13, 'sine', 0.8 * vol, t, m); else if (kind === 'caja') { hiss(1900, 0.1, 0.36 * vol, 'bandpass', t, 1300, m); } else if (kind === 'plato') hiss(7000, 0.04, 0.16 * vol, 'highpass', t, 7000, m);
  else { tone(f * 2, f * 2, dur, 'sawtooth', 0.15 * vol, t, sfxBus); tone(f * 2.006, f * 2.006, dur, 'square', 0.08 * vol, t, sfxBus); }
}
export const MENU: Song = {
  bpm: 112, root: 130.8, wave: 'triangle', bass: [1, 0, 0, 1, 0, 0, 1, 0, 10, 0, 0, 10, 0, 0, 10, 0, 6, 0, 0, 6, 0, 0, 6, 0, 8, 0, 0, 8, 0, 0, 12, 0], chords: [[5, 8, 13], [5, 10, 13], [6, 10, 13], [3, 8, 12]],
  lead: [0, 0, 17, 0, 20, 0, 17, 0, 0, 0, 0, 0, 13, 0, 15, 0, 0, 0, 18, 0, 17, 0, 13, 0, 0, 0, 0, 0, 0, 0, 0, 0], kick: [1, 0, 0, 0, 0, 0, 1, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0], hat: [0, 0, 1, 0],
};
/** En ordenador, la vibración viaja al móvil que hace de mando. */
let far: ((p: number | number[]) => void) | null = null;
export const sendBuzz = (f: typeof far) => { far = f; };
export const buzz = (p: number | number[]) => { if (far) far(p); else if (prefs.buzz && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(p); };
document.addEventListener('visibilitychange', () => { if (!ac) return; document.hidden ? ac.suspend() : ac.resume().catch(() => {}); });
