// Synth building blocks. A "recipe" draws a sound into any BaseAudioContext; the engine renders each
// recipe once into an AudioBuffer (OfflineAudioContext), so playing a sound later costs one buffer
// source. Client-only: uses Math.random-free local noise, never touches the sim or its rng.

export type Ctx = BaseAudioContext;
export interface Voice { c: Ctx; out: AudioNode; /** 0..1, picks between rendered variants */ v: number; rnd: () => number }
export type Recipe = (s: Voice) => void;

/** Small local PRNG so each rendered variant is stable and differs from its siblings. */
export function prng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const noiseCache = new WeakMap<Ctx, Record<string, AudioBuffer>>();
/** White, pink or brown noise, 1 s, cached per context. */
function noiseBuf(c: Ctx, color: "white" | "pink" | "brown", rnd: () => number) {
  let m = noiseCache.get(c); if (!m) { m = {}; noiseCache.set(c, m); }
  if (m[color]) return m[color];
  const b = c.createBuffer(1, Math.floor(c.sampleRate), c.sampleRate), d = b.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = rnd() * 2 - 1;
    if (color === "white") d[i] = w;
    else if (color === "pink") { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
    else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
  }
  return (m[color] = b);
}

/** Gain envelope: attack ramp to `peak`, then exponential decay to silence by `at + dur`. */
export function env(c: Ctx, at: number, dur: number, peak: number, attack = 0.004, hold = 0) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(peak, at + attack);
  if (hold) g.gain.setValueAtTime(peak, at + attack + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(dur, attack + hold + 0.01));
  return g;
}

export interface ToneOpts { type?: OscillatorType; f: number; to?: number; dur: number; vol: number; at?: number; attack?: number; hold?: number; detune?: number; glide?: number; lp?: number; vib?: [number, number] }
/** One oscillator with a pitch glide and an envelope. */
export function tone(s: Voice, o: ToneOpts, dest: AudioNode = s.out) {
  const { c } = s, at = o.at ?? 0;
  const osc = c.createOscillator(); osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(o.f, at);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.to), at + (o.glide ?? o.dur));
  if (o.detune) osc.detune.value = o.detune;
  if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; l.connect(lg); lg.connect(osc.frequency); l.start(at); l.stop(at + o.dur + 0.05); }
  const g = env(c, at, o.dur, o.vol, o.attack ?? 0.004, o.hold ?? 0);
  let head: AudioNode = osc;
  if (o.lp) { const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = o.lp; osc.connect(f); head = f; }
  head.connect(g); g.connect(dest);
  osc.start(at); osc.stop(at + o.dur + 0.05);
}

export interface NoiseOpts { color?: "white" | "pink" | "brown"; filter?: BiquadFilterType; f: number; to?: number; q?: number; dur: number; vol: number; at?: number; attack?: number; hold?: number }
/** Filtered noise with a moving filter (whooshes, crackles, rumble, impacts). */
export function noise(s: Voice, o: NoiseOpts, dest: AudioNode = s.out) {
  const { c } = s, at = o.at ?? 0;
  const src = c.createBufferSource(); src.buffer = noiseBuf(c, o.color ?? "white", s.rnd); src.loop = true;
  const f = c.createBiquadFilter(); f.type = o.filter ?? "bandpass"; f.Q.value = o.q ?? 1;
  f.frequency.setValueAtTime(o.f, at);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, at + o.dur);
  const g = env(c, at, o.dur, o.vol, o.attack ?? 0.003, o.hold ?? 0);
  src.connect(f); f.connect(g); g.connect(dest);
  src.start(at, s.rnd() * 0.5); src.stop(at + o.dur + 0.05);
}

export interface FmOpts { f: number; ratio: number; index: number; dur: number; vol: number; at?: number; to?: number; attack?: number; indexDecay?: number }
/** Two-operator FM: bells, metal, glass, gongs. */
export function fm(s: Voice, o: FmOpts, dest: AudioNode = s.out) {
  const { c } = s, at = o.at ?? 0;
  const car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain();
  car.frequency.setValueAtTime(o.f, at); mod.frequency.setValueAtTime(o.f * o.ratio, at);
  if (o.to) { car.frequency.exponentialRampToValueAtTime(o.to, at + o.dur); mod.frequency.exponentialRampToValueAtTime(o.to * o.ratio, at + o.dur); }
  mg.gain.setValueAtTime(o.f * o.index, at);
  mg.gain.exponentialRampToValueAtTime(Math.max(1, o.f * o.index * 0.02), at + o.dur * (o.indexDecay ?? 0.6));
  mod.connect(mg); mg.connect(car.frequency);
  const g = env(c, at, o.dur, o.vol, o.attack ?? 0.002);
  car.connect(g); g.connect(dest);
  car.start(at); mod.start(at); car.stop(at + o.dur + 0.05); mod.stop(at + o.dur + 0.05);
}

/** Low body thump (the weight under every impact). */
export function thump(s: Voice, f: number, dur: number, vol: number, at = 0) { tone(s, { type: "sine", f, to: f * 0.4, dur, vol, at, attack: 0.002 }); }

/** Zap: a jittery saw run through a bandpass (lightning). */
export function zap(s: Voice, f: number, dur: number, vol: number, at = 0) {
  const { c } = s;
  const osc = c.createOscillator(); osc.type = "sawtooth";
  const steps = Math.max(4, Math.floor(dur / 0.012));
  for (let i = 0; i <= steps; i++) osc.frequency.setValueAtTime(f * (0.5 + s.rnd() * 1.4), at + (i * dur) / steps);
  const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f * 3; bp.Q.value = 0.8;
  const g = env(c, at, dur, vol, 0.002);
  osc.connect(bp); bp.connect(g); g.connect(s.out); osc.start(at); osc.stop(at + dur + 0.05);
}

/** A send into a generated room tail, so big sounds bloom (baked at render time: free at play time). */
export function space(s: Voice, seconds: number, wet: number, bright = 3000): AudioNode {
  const { c } = s;
  const len = Math.floor(c.sampleRate * seconds), ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (s.rnd() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  const conv = c.createConvolver(); conv.buffer = ir;
  const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = bright;
  const send = c.createGain(); send.gain.value = wet;
  const bus = c.createGain(); bus.connect(s.out); bus.connect(send); send.connect(conv); conv.connect(lp); lp.connect(s.out);
  return bus;
}

/** Soft saturation for weight (drums, roars). */
export function drive(s: Voice, amount: number): AudioNode {
  const ws = s.c.createWaveShaper(), n = 1024, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; curve[i] = Math.tanh(x * amount) / Math.tanh(amount); }
  ws.curve = curve; ws.connect(s.out); return ws;
}

export const note = (semis: number, base = 440) => base * Math.pow(2, semis / 12);

/** Decoded recorded takes by id (filled by the engine before anything renders). */
export const SAMPLES: Record<string, AudioBuffer[]> = {};
export interface SmpOpts { vol?: number; at?: number; rate?: number; take?: number; lp?: number; hp?: number }
/** Layer a recorded take. Variants step through the takes; missing samples are skipped (the synth layers still play). */
export function smp(s: Voice, id: string, o: SmpOpts = {}, dest: AudioNode = s.out) {
  const takes = SAMPLES[id]; if (!takes || !takes.length) return;
  const i = o.take ?? Math.round(s.v * (takes.length - 1));
  const src = s.c.createBufferSource(); src.buffer = takes[((i % takes.length) + takes.length) % takes.length];
  src.playbackRate.value = o.rate ?? 1;
  const g = s.c.createGain(); g.gain.value = o.vol ?? 1;
  let head: AudioNode = src;
  if (o.lp) { const f = s.c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = o.lp; head.connect(f); head = f; }
  if (o.hp) { const f = s.c.createBiquadFilter(); f.type = "highpass"; f.frequency.value = o.hp; head.connect(f); head = f; }
  head.connect(g); g.connect(dest);
  src.start(o.at ?? 0);
}
