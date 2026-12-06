// Sound engine: one AudioContext, a mixer (master → limiter → speakers, with music / sfx / ui /
// ambience buses), a voice limiter, positional pan and distance, and a cache of pre-rendered sounds.
// Client-only presentation: nothing here reads or writes the sim, so lockstep stays deterministic.
import { prng, SAMPLES } from "./synth";
import { SAMPLE_DATA } from "./samples.gen";
import { SOUNDS, Bus, SoundDef } from "./sounds";

export type { Bus };
export interface Volumes { master: number; music: number; sfx: number; ui: number; ambience: number }
const VOL_KEY = "rift-arpg.audio.v1";
const DEFAULT_VOL: Volumes = { master: 0.8, music: 0.6, sfx: 0.85, ui: 0.6, ambience: 0.5 };
const BUSES: Bus[] = ["music", "sfx", "ui", "ambience"];

/** iPhone/iPad Safari (incl. iPadOS that reports as Mac). */
const IOS = typeof navigator !== "undefined" && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
/** Most voices playing at once; phones get fewer. */
const MAX_VOICES = IOS ? 18 : 32;
/** Render at a lower rate: halves memory and render time, nothing we make needs >16 kHz. */
const RENDER_RATE = 32000;
/** World units: full volume within NEAR of the listener, silent past FAR, hard pan at PAN_W. */
const NEAR = 120, FAR = 700, PAN_W = 340;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
const bus: Partial<Record<Bus, GainNode>> = {};
let muted = false;
let vols: Volumes = loadVolumes();
let listenerX = 0, listenerY = 0;
let hasPanner = true;

interface Playing { name: string; prio: number; end: number; src: AudioBufferSourceNode; g: GainNode }
const playing: Playing[] = [];
const lastPlay = new Map<string, number>();
const rendered = new Map<string, AudioBuffer[]>();
const rendering = new Set<string>();
let renderQueue: string[] = [];
let renderBusy = false;

function loadVolumes(): Volumes {
  try { const raw = localStorage.getItem(VOL_KEY); if (raw) return { ...DEFAULT_VOL, ...JSON.parse(raw) }; } catch { /* ignore */ }
  return { ...DEFAULT_VOL };
}
function saveVolumes() { try { localStorage.setItem(VOL_KEY, JSON.stringify(vols)); } catch { /* ignore */ } }

/** Smooth gain change (no zipper clicks). */
function ramp(p: AudioParam, v: number, t = 0.05) { if (!ctx) return; const now = ctx.currentTime; p.cancelScheduledValues(now); p.setValueAtTime(p.value, now); p.linearRampToValueAtTime(v, now + t); }
function applyMaster() { if (master) ramp(master.gain, muted ? 0 : vols.master * vols.master); }
function applyBus(b: Bus) { const g = bus[b]; if (g) ramp(g.gain, vols[b] * vols[b]); }

function build() {
  const AC: typeof AudioContext | undefined = (window as any).AudioContext ?? (window as any).webkitAudioContext;
  if (!AC) return;
  try { ctx = new AC({ latencyHint: "interactive" }); } catch { try { ctx = new AC(); } catch { ctx = null; return; } }
  // iOS 17+: "ambient" respects the silent switch and mixes with the player's own music.
  try { const as = (navigator as any).audioSession; if (as) as.type = "ambient"; } catch { /* ignore */ }
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -10; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.2;
  master = ctx.createGain(); master.gain.value = 0;
  master.connect(lim); lim.connect(ctx.destination);
  for (const b of BUSES) { const g = ctx.createGain(); g.gain.value = vols[b] * vols[b]; g.connect(master); bus[b] = g; }
  hasPanner = typeof ctx.createStereoPanner === "function";
  applyMaster();
  // Old iOS only fully unlocks after a buffer plays inside the gesture.
  try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch { /* ignore */ }
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {}); else if (ctx.state !== "running") ctx.resume().catch(() => {});
  });
  // Every menu button gets a soft click, without the UI having to wire each one.
  document.addEventListener("click", (e) => { const t = e.target as Element | null; if (t?.closest?.("button")) play("ui.click"); }, true);
  // Render the bank in the background, most-used first.
  const first = ["hit.physical", "hit.crit", "kill", "swing.physical", "pickup", "drop.common", "drop.magic", "drop.rare", "drop.legendary", "drop.set", "ui.click", "hurt"];
  renderQueue = [...first, ...Object.keys(SOUNDS).filter((k) => !first.includes(k))];
  pump();
}

/** Call from any user gesture: creates the context the first time, resumes it after iOS suspends or interrupts it. */
export function unlockAudio() {
  if (!ctx) build();
  if (ctx && ctx.state !== "running" && !document.hidden) ctx.resume().catch(() => {});
}
/** Test hook: decode recorded takes without an AudioContext. */
export function loadSamples() { return decodeSamples(); }
export function audioReady() { return !!ctx && ctx.state === "running"; }

export function setMuted(v: boolean) { muted = v; applyMaster(); }
export function toggleMute() { setMuted(!muted); return muted; }
export function isMuted() { return muted; }
export function getVolumes(): Volumes { return { ...vols }; }
export function setVolume(k: keyof Volumes, v: number) {
  vols[k] = Math.max(0, Math.min(1, v)); saveVolumes();
  if (k === "master") applyMaster(); else applyBus(k);
}
/** The bus node, for later music/ambience layers that run live graphs instead of one-shots. */
export function busNode(b: Bus): GainNode | null { return bus[b] ?? null; }
export function audioContext(): AudioContext | null { return ctx; }

/** Where the ears are (the local hero), in world units. Call each frame. */
export function setListener(x: number, y: number) { listenerX = x; listenerY = y; }

/** Add a sound at runtime (hero voices) and queue it to render. */
export function defineSound(name: string, d: SoundDef) {
  if (SOUNDS[name]) return;
  SOUNDS[name] = d;
  if (ctx) { renderQueue.push(name); pump(); }
}

// ---------------------------------------------------------------- rendering
async function renderOne(name: string, d: SoundDef) {
  const OAC: typeof OfflineAudioContext | undefined = (window as any).OfflineAudioContext ?? (window as any).webkitOfflineAudioContext;
  if (!OAC) return;
  const n = d.variants ?? 1, out: AudioBuffer[] = [];
  for (let i = 0; i < n; i++) {
    const oc = new OAC(1, Math.ceil(d.len * RENDER_RATE), RENDER_RATE);
    let seed = 0; for (const ch of name) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
    d.recipe({ c: oc, out: oc.destination, v: n > 1 ? i / (n - 1) : 0.5, rnd: prng(seed + i * 7919) });
    const buf: AudioBuffer = await new Promise((res, rej) => {
      const p = oc.startRendering() as unknown as Promise<AudioBuffer> | undefined;
      if (p && typeof p.then === "function") p.then(res, rej); else oc.oncomplete = (e) => res(e.renderedBuffer);
    });
    out.push(buf);
  }
  rendered.set(name, out);
}
/** Render queued sounds one at a time so a phone never stalls. */
let samplesReady: Promise<void> | null = null;
/** Decode the recorded takes once, at the render rate, trimming any encoder silence at the start. */
function decodeSamples(): Promise<void> {
  const OAC: typeof OfflineAudioContext | undefined = (window as any).OfflineAudioContext ?? (window as any).webkitOfflineAudioContext;
  if (!OAC) return Promise.resolve();
  const dc = new OAC(1, 1, RENDER_RATE);
  const one = (b64: string) => new Promise<AudioBuffer | null>((res) => {
    const bin = atob(b64), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    try {
      const p = dc.decodeAudioData(u8.buffer, (b) => res(b), () => res(null)) as unknown as Promise<AudioBuffer> | undefined;
      if (p && typeof p.catch === "function") p.catch(() => res(null));
    } catch { res(null); }
  }).then((b) => (b ? trimStart(dc, b) : null));
  return Promise.all(Object.entries(SAMPLE_DATA).map(async ([id, takes]) => {
    const bufs = (await Promise.all(takes.map(one))).filter((b): b is AudioBuffer => !!b);
    if (bufs.length) SAMPLES[id] = bufs;
  })).then(() => undefined);
}
function trimStart(c: BaseAudioContext, b: AudioBuffer): AudioBuffer {
  const d = b.getChannelData(0); let i = 0;
  while (i < d.length && Math.abs(d[i]) < 0.004) i++;
  i = Math.max(0, i - 16);
  if (i < 32) return b;
  const out = c.createBuffer(1, d.length - i, b.sampleRate); out.getChannelData(0).set(d.subarray(i)); return out;
}
async function pump() {
  if (renderBusy) return;
  renderBusy = true;
  if (!samplesReady) samplesReady = decodeSamples().catch(() => {});
  await samplesReady;
  while (renderQueue.length) {
    const name = renderQueue.shift()!;
    if (rendered.has(name) || !SOUNDS[name]) continue;
    rendering.add(name);
    try { await renderOne(name, SOUNDS[name]); } catch { /* skip a sound that fails to render */ }
    rendering.delete(name);
    await new Promise((r) => setTimeout(r, 0));
  }
  renderBusy = false;
}

// ---------------------------------------------------------------- playback
export interface PlayOpts { x?: number; y?: number; vol?: number; rate?: number; delay?: number; /** pan only, no distance fade (loot) */ flat?: boolean }

/** Play a bank sound. With x/y it pans and fades with distance from the listener. Returns false if dropped. */
export function play(name: string, o: PlayOpts = {}): boolean {
  if (!ctx || !master || muted || ctx.state !== "running") return false;
  const d = SOUNDS[name]; if (!d) return false;
  const bufs = rendered.get(name);
  if (!bufs) { if (!rendering.has(name) && !renderQueue.includes(name)) { renderQueue.unshift(name); pump(); } return false; }
  const nowMs = performance.now();
  if (d.cd && nowMs - (lastPlay.get(name) ?? -1e9) < d.cd) return false;

  let gain = (d.gain ?? 0.5) * (o.vol ?? 1), pan = 0;
  if (o.x !== undefined && o.y !== undefined) {
    const dx = o.x - listenerX, dy = o.y - listenerY, dist = Math.hypot(dx, dy);
    if (!o.flat && dist > FAR) return false;
    if (!o.flat && dist > NEAR) { const t = (dist - NEAR) / (FAR - NEAR); gain *= (1 - t) * (1 - t); }
    pan = Math.max(-1, Math.min(1, dx / PAN_W)) * 0.85;
  }
  if (gain < 0.01) return false;

  const t = ctx.currentTime, prio = d.prio ?? 1;
  for (let i = playing.length - 1; i >= 0; i--) if (playing[i].end <= t) playing.splice(i, 1);
  const same = playing.filter((p) => p.name === name);
  if (d.max && same.length >= d.max) steal(same[0]);
  if (playing.length >= MAX_VOICES) {
    let victim: Playing | null = null;
    for (const p of playing) if (p.prio <= prio && (!victim || p.prio < victim.prio || (p.prio === victim.prio && p.end < victim.end))) victim = p;
    if (!victim) return false;
    steal(victim);
  }

  const buf = bufs[Math.floor(Math.random() * bufs.length)];
  const src = ctx.createBufferSource(); src.buffer = buf;
  const j = d.jitter ?? 0; src.playbackRate.value = (o.rate ?? 1) * (1 + (Math.random() * 2 - 1) * j);
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(g);
  let tail: AudioNode = g;
  if (pan && hasPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); tail = p; }
  tail.connect(bus[d.bus ?? "sfx"]!);
  const at = t + (o.delay ?? 0);
  src.start(at);
  const rec: Playing = { name, prio, end: at + buf.duration / src.playbackRate.value, src, g };
  src.onended = () => { const i = playing.indexOf(rec); if (i >= 0) playing.splice(i, 1); try { tail.disconnect(); } catch { /* ignore */ } };
  playing.push(rec);
  lastPlay.set(name, nowMs);
  return true;
}
/** Fade a voice out fast (no click) to free its slot. */
function steal(p: Playing) {
  if (!ctx) return;
  const t = ctx.currentTime;
  try { p.g.gain.cancelScheduledValues(t); p.g.gain.setValueAtTime(p.g.gain.value, t); p.g.gain.linearRampToValueAtTime(0, t + 0.02); p.src.stop(t + 0.03); } catch { /* ignore */ }
  const i = playing.indexOf(p); if (i >= 0) playing.splice(i, 1);
}
/** Voices playing now (debug / tests). */
export function voiceCount() { return playing.length; }
