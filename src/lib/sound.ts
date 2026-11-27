/* Every sound is synthesised with the Web Audio API — no audio files needed (port of sound.js). */
import { store } from './store';

let ctx: AudioContext | null = null;
let master: GainNode, sfxBus: GainNode, musicBus: GainNode, noiseBuf: AudioBuffer;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    master = ctx.createGain();
    master.connect(comp);
    comp.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.connect(master);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.32;
    musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    applyVolume();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function applyVolume() {
  if (master) master.gain.value = store.settings().volume;
}

interface ToneOpts { f?: number; f2?: number | null; type?: OscillatorType; dur?: number; vol?: number; at?: number; when?: number | null; attack?: number; bus?: GainNode | null }
function tone({ f = 440, f2 = null, type = 'sine', dur = 0.12, vol = 0.2, at = 0, when = null, attack = 0.004, bus = null }: ToneOpts) {
  const c = ensure();
  if (!c) return;
  const t0 = when != null ? when : c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(bus || sfxBus);
  o.start(t0);
  o.stop(t0 + dur + 0.03);
}

interface NoiseOpts { dur?: number; vol?: number; type?: BiquadFilterType; f?: number; f2?: number | null; q?: number; at?: number; when?: number | null; bus?: GainNode | null }
function noise({ dur = 0.05, vol = 0.2, type = 'bandpass', f = 3000, f2 = null, q = 1, at = 0, when = null, bus = null }: NoiseOpts) {
  const c = ensure();
  if (!c) return;
  const t0 = when != null ? when : c.currentTime + at;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const filt = c.createBiquadFilter();
  filt.type = type;
  filt.frequency.setValueAtTime(f, t0);
  if (f2) filt.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  filt.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filt);
  filt.connect(g);
  g.connect(bus || sfxBus);
  src.start(t0, Math.random() * 0.5);
  src.stop(t0 + dur + 0.03);
}

const sfx = {
  key() {
    noise({ dur: 0.035, vol: 0.22, type: 'bandpass', f: 2400 + Math.random() * 1200, q: 1.3 });
    tone({ f: 220, f2: 120, type: 'triangle', dur: 0.045, vol: 0.09 });
  },
  space() {
    noise({ dur: 0.06, vol: 0.2, type: 'bandpass', f: 1300, q: 0.9 });
    tone({ f: 150, f2: 80, type: 'triangle', dur: 0.06, vol: 0.12 });
  },
  error() {
    tone({ f: 190, f2: 120, type: 'square', dur: 0.14, vol: 0.06 });
    tone({ f: 125, type: 'sawtooth', dur: 0.12, vol: 0.035, at: 0.02 });
  },
  pop(pitch = 1) {
    noise({ dur: 0.08, vol: 0.4, type: 'highpass', f: 1400 });
    tone({ f: 720 * pitch, f2: 200 * pitch, type: 'sine', dur: 0.13, vol: 0.26 });
  },
  tick() { tone({ f: 1500, f2: 1100, type: 'sine', dur: 0.04, vol: 0.06 }); },
  whoosh() {
    noise({ dur: 0.45, vol: 0.12, type: 'bandpass', f: 500, f2: 2600, q: 2 });
    tone({ f: 520, f2: 240, type: 'triangle', dur: 0.32, vol: 0.12 });
  },
  laser() {
    tone({ f: 1700, f2: 260, type: 'sawtooth', dur: 0.13, vol: 0.05 });
    tone({ f: 900, f2: 140, type: 'square', dur: 0.1, vol: 0.025 });
  },
  zap() { tone({ f: 2300, f2: 900, type: 'square', dur: 0.05, vol: 0.03 }); },
  boom() {
    noise({ dur: 0.6, vol: 0.55, type: 'lowpass', f: 1100, f2: 70 });
    tone({ f: 95, f2: 34, type: 'sine', dur: 0.5, vol: 0.35 });
  },
  hurt() {
    noise({ dur: 0.35, vol: 0.3, type: 'lowpass', f: 600, f2: 80 });
    tone({ f: 330, f2: 100, type: 'triangle', dur: 0.4, vol: 0.2 });
  },
  star(i: number) {
    const f = [784, 988, 1175, 1397, 1568][i] || 1568;
    tone({ f, type: 'sine', dur: 0.5, vol: 0.18 });
    tone({ f: f * 2, type: 'sine', dur: 0.3, vol: 0.05 });
  },
  success() { [523, 659, 784, 1047].forEach((f, i) => tone({ f, type: 'triangle', dur: 0.24, vol: 0.16, at: i * 0.09 })); },
  fail() { [392, 330, 262].forEach((f, i) => tone({ f, type: 'triangle', dur: 0.3, vol: 0.14, at: i * 0.15 })); },
  levelUp() { [523, 784, 1047, 1568].forEach((f, i) => tone({ f, type: 'square', dur: 0.12, vol: 0.05, at: i * 0.07 })); },
  count(go: boolean) { tone({ f: go ? 880 : 440, type: 'square', dur: go ? 0.32 : 0.12, vol: 0.06 }); },
  ui() { tone({ f: 880, f2: 1320, type: 'sine', dur: 0.06, vol: 0.06 }); },
  unlock() { [659, 988].forEach((f, i) => tone({ f, type: 'sine', dur: 0.25, vol: 0.14, at: i * 0.1 })); },
};

type Sfx = typeof sfx;
const on = () => store.settings().sound;
const wrap = <K extends keyof Sfx>(name: K) => ((...args: Parameters<Sfx[K]>) => {
  if (!on()) return;
  try { (sfx[name] as (...a: unknown[]) => void)(...args); } catch { /* audio unavailable */ }
}) as Sfx[K];

/* ---------- Music: a tiny look-ahead sequencer ---------- */
const N = (semi: number) => 440 * Math.pow(2, (semi - 9) / 12); // semitones from C4
interface Mood { tempo: number; chords: number[][]; bass: number[]; lead: OscillatorType; bassType: OscillatorType; pattern: number[]; kick: boolean }
const MOODS: Record<string, Mood> = {
  bright: {
    tempo: 116,
    // I – V – vi – IV in C
    chords: [[0, 4, 7, 12], [-5, -1, 2, 7], [-3, 0, 4, 9], [-7, -3, 0, 5]],
    bass: [-24, -29, -27, -31],
    lead: 'triangle', bassType: 'triangle', pattern: [0, 2, 1, 3, 2, 1, 3, 2], kick: false,
  },
  dark: {
    tempo: 104,
    // i – VI – III – VII in A minor
    chords: [[-3, 0, 4, 9], [-7, -3, 0, 5], [0, 4, 7, 12], [-5, -1, 2, 7]],
    bass: [-27, -31, -24, -29],
    lead: 'square', bassType: 'sawtooth', pattern: [0, 1, 2, 3, 2, 1, 2, 3], kick: true,
  },
};

const music = {
  timer: null as ReturnType<typeof setInterval> | null, step: 0, next: 0, mood: MOODS.bright, tempo: 110,
  start(moodName?: string) {
    if (!store.settings().music || !store.settings().sound) return;
    const c = ensure();
    if (!c) return;
    this.stop();
    this.mood = (moodName && MOODS[moodName]) || MOODS.bright;
    this.tempo = this.mood.tempo;
    this.step = 0;
    this.next = c.currentTime + 0.1;
    musicBus.gain.cancelScheduledValues(c.currentTime);
    musicBus.gain.setValueAtTime(0.32, c.currentTime);
    this.timer = setInterval(() => this.tick(), 25);
  },
  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  },
  faster(level: number) {
    this.tempo = Math.min(this.mood.tempo + (level - 1) * 4, this.mood.tempo + 40);
  },
  tick() {
    if (!ctx) return;
    const eighth = 60 / this.tempo / 2;
    while (this.next < ctx.currentTime + 0.12) {
      this.play(this.step, this.next);
      this.next += eighth;
      this.step++;
    }
  },
  play(step: number, t: number) {
    const m = this.mood;
    const bar = Math.floor(step / 8) % 4;
    const s = step % 8;
    const chord = m.chords[bar];
    const lead = chord[m.pattern[s] % chord.length] + 12;
    tone({ f: N(lead), type: m.lead, dur: 0.16, vol: m.lead === 'square' ? 0.035 : 0.07, when: t, bus: musicBus });
    if (s === 0 || s === 3 || s === 6) {
      tone({ f: N(m.bass[bar]), type: m.bassType, dur: 0.26, vol: m.bassType === 'sawtooth' ? 0.05 : 0.12, when: t, bus: musicBus });
    }
    if (m.kick && (s === 0 || s === 4)) tone({ f: 120, f2: 40, type: 'sine', dur: 0.18, vol: 0.22, when: t, bus: musicBus });
    if (s % 2 === 1) noise({ dur: 0.03, vol: 0.05, type: 'highpass', f: 7000, when: t, bus: musicBus });
  },
};

export const sound = {
  key: wrap('key'), space: wrap('space'), error: wrap('error'), pop: wrap('pop'), tick: wrap('tick'),
  whoosh: wrap('whoosh'), laser: wrap('laser'), zap: wrap('zap'), boom: wrap('boom'), hurt: wrap('hurt'),
  star: wrap('star'), success: wrap('success'), fail: wrap('fail'), levelUp: wrap('levelUp'), count: wrap('count'),
  ui: wrap('ui'), unlockChime: wrap('unlock'),
  applyVolume,
  /* Wake the audio context up (must happen inside a user gesture). */
  unlock: () => { ensure(); },
  music,
};
