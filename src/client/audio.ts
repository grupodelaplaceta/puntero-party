import { onPrefs, prefs } from './prefs.ts';

/** Todo el sonido se sintetiza al vuelo: ni un solo archivo de audio. */
let ac: AudioContext | null = null, sfxBus: GainNode, musBus: GainNode, noise: AudioBuffer;

export function unlockAudio() {
  if (!ac) {
    ac = new AudioContext();
    const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
    sfxBus = ac.createGain(); musBus = ac.createGain(); sfxBus.connect(comp); musBus.connect(comp);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    vol(); onPrefs(vol);
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
function vol() { sfxBus.gain.value = prefs.sound * 0.9; musBus.gain.value = prefs.music * 0.32; }

function tone(f0: number, f1: number, dur: number, type: OscillatorType = 'sine', g = 0.3, at = 0, bus = sfxBus) {
  const t = ac!.currentTime + at, o = ac!.createOscillator(), v = ac!.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + 0.008); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(v).connect(bus); o.start(t); o.stop(t + dur + 0.02);
}
function hiss(f: number, dur: number, g = 0.3, type: BiquadFilterType = 'lowpass', at = 0, f1 = f, bus = sfxBus) {
  const t = ac!.currentTime + at, s = ac!.createBufferSource(), q = ac!.createBiquadFilter(), v = ac!.createGain();
  s.buffer = noise; s.loop = true; q.type = type; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(f1, t + dur);
  v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(q).connect(v).connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

const FX = {
  tap: () => tone(620, 880, 0.07, 'triangle', 0.25),
  back: () => tone(520, 300, 0.09, 'triangle', 0.22),
  lock: () => { tone(660, 660, 0.09, 'triangle', 0.3); tone(990, 990, 0.16, 'triangle', 0.3, 0.08); },
  tick: () => tone(440, 440, 0.13, 'square', 0.13),
  go: () => { tone(880, 880, 0.4, 'square', 0.14); tone(1320, 1320, 0.4, 'triangle', 0.18); },
  whistle: () => { tone(1900, 2000, 0.25, 'square', 0.08); tone(1900, 1300, 0.5, 'square', 0.08, 0.3); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.32, 'triangle', 0.28, i * 0.11)),
  lose: () => [392, 349, 311, 262].forEach((f, i) => tone(f, f * 0.98, 0.34, 'sawtooth', 0.1, i * 0.16)),
  cannon: () => { hiss(900, 0.5, 0.8, 'lowpass', 0, 80); tone(150, 38, 0.38, 'sine', 0.9); },
  boom: () => { hiss(1600, 0.9, 0.9, 'lowpass', 0, 60); tone(110, 28, 0.7, 'sine', 0.9); },
  splash: () => hiss(1400, 0.55, 0.28, 'bandpass', 0, 500),
  coin: () => { tone(1180, 1180, 0.08, 'square', 0.1); tone(1760, 1760, 0.28, 'square', 0.1, 0.07); },
  power: () => [440, 660, 990].forEach((f) => tone(f, f * 1.5, 0.3, 'sawtooth', 0.07)),
  repair: () => [0, 0.12, 0.24].forEach((a) => tone(900, 300, 0.06, 'square', 0.14, a)),
  chop: () => { hiss(3200, 0.05, 0.5, 'highpass'); tone(210, 90, 0.07, 'triangle', 0.5); },
  grab: () => tone(340, 560, 0.07, 'sine', 0.3),
  drop: () => tone(420, 200, 0.09, 'sine', 0.35),
  sizzle: () => hiss(5200, 0.7, 0.16, 'highpass'),
  ready: () => { tone(1320, 1320, 0.12, 'sine', 0.2); tone(1650, 1650, 0.3, 'sine', 0.2, 0.1); },
  bell: () => { tone(2100, 2090, 0.9, 'sine', 0.24); tone(3170, 3160, 0.5, 'sine', 0.1); },
  error: () => { tone(190, 150, 0.16, 'sawtooth', 0.16); tone(160, 120, 0.22, 'sawtooth', 0.16, 0.13); },
  fire: () => hiss(700, 0.9, 0.4, 'bandpass', 0, 2400),
  extinguish: () => hiss(3800, 0.35, 0.35, 'highpass'),
};
export type Sfx = keyof typeof FX;
export function sfx(n: Sfx) { if (ac?.state === 'running' && prefs.sound > 0) FX[n](); }

/** Secuenciador mínimo: bajo, melodía y percusión en 16 pasos por compás. 0 = silencio; los números son semitonos + 1. */
export interface Song { bpm: number; root: number; bass: number[]; lead: number[]; kick: number[]; hat: number[]; wave?: OscillatorType }
let loop = 0, step = 0, nextAt = 0;
export function playMusic(s: Song | null) {
  clearInterval(loop); loop = 0;
  if (!s || !ac) return;
  const len = 60 / s.bpm / 4, hz = (n: number, o: number) => s.root * 2 ** ((n - 1) / 12 + o);
  step = 0; nextAt = ac.currentTime + 0.1;
  loop = window.setInterval(() => {
    if (ac!.state !== 'running') return;
    if (nextAt < ac!.currentTime - 0.5) nextAt = ac!.currentTime;
    while (nextAt < ac!.currentTime + 0.18) {
      const at = Math.max(0, nextAt - ac!.currentTime), g = (a: number[]) => a[step % a.length];
      if (prefs.music > 0) {
        if (g(s.bass)) tone(hz(g(s.bass), -1), hz(g(s.bass), -1), len * 1.7, 'triangle', 0.6, at, musBus);
        if (g(s.lead)) tone(hz(g(s.lead), 1), hz(g(s.lead), 1), len * 1.4, s.wave ?? 'square', 0.14, at, musBus);
        if (g(s.kick)) tone(130, 42, 0.13, 'sine', 0.8, at, musBus);
        if (g(s.hat)) hiss(7000, 0.04, 0.16, 'highpass', at, 7000, musBus);
      }
      step++; nextAt += len;
    }
  }, 60);
}
export const buzz = (p: number | number[]) => { if (prefs.buzz) navigator.vibrate?.(p); };
document.addEventListener('visibilitychange', () => { if (!ac) return; document.hidden ? ac.suspend() : ac.resume().catch(() => {}); });
