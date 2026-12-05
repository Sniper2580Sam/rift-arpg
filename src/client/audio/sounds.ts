// The sound bank. Each entry is layered from synth parts and rendered once into a buffer.
// Style: warm and weighty to suit the painted look: filtered noise, low body thumps, bells and room
// tails instead of the old bare square-wave chirps.
import { Recipe, Voice, tone, noise, fm, thump, zap, space, drive, note } from "./synth";

export type Bus = "sfx" | "ui" | "music" | "ambience";
export interface SoundDef {
  recipe: Recipe;
  /** seconds rendered (tail included) */
  len: number;
  bus?: Bus;
  /** 0 trivial … 3 must play (loot, boss); higher steals voices from lower */
  prio?: number;
  /** min ms between two plays of this sound */
  cd?: number;
  /** most copies playing at once */
  max?: number;
  /** rendered variants, picked at random with a small pitch jitter */
  variants?: number;
  /** playback-rate jitter (± fraction) */
  jitter?: number;
  gain?: number;
}

export type Element = "physical" | "fire" | "cold" | "lightning" | "arcane";
export const ELEMENTS: Element[] = ["physical", "fire", "cold", "lightning", "arcane"];

/** Element colour layered on top of a base sound. */
function flavour(s: Voice, el: Element, at: number, size: number) {
  switch (el) {
    case "fire": noise(s, { color: "pink", filter: "lowpass", f: 900, to: 300, dur: 0.35 * size, vol: 0.35, at, attack: 0.02 });
      for (let i = 0; i < 5; i++) noise(s, { f: 2500 + s.rnd() * 2500, q: 6, dur: 0.02, vol: 0.18, at: at + 0.02 + s.rnd() * 0.25 * size }); break;
    case "cold": for (let i = 0; i < 3; i++) fm(s, { f: 1800 + s.rnd() * 1600, ratio: 3.01, index: 0.8, dur: 0.35 * size, vol: 0.06, at: at + i * 0.03 });
      noise(s, { filter: "highpass", f: 5000, dur: 0.25 * size, vol: 0.08, at }); break;
    case "lightning": zap(s, 180, 0.12 * size, 0.28, at); noise(s, { filter: "highpass", f: 3500, dur: 0.06, vol: 0.2, at }); break;
    case "arcane": fm(s, { f: 520, to: 1040, ratio: 1.5, index: 2, dur: 0.3 * size, vol: 0.08, at, attack: 0.02 }); tone(s, { type: "triangle", f: 880, to: 1320, dur: 0.25 * size, vol: 0.05, at }); break;
    default: break;
  }
}

const whoosh = (s: Voice, f0: number, f1: number, dur: number, vol: number, at = 0) =>
  noise(s, { color: "pink", f: f0, to: f1, q: 1.4, dur, vol, at, attack: dur * 0.4 });

const BANK: Record<string, SoundDef> = {};
const def = (name: string, d: SoundDef) => { BANK[name] = d; };

// ---------------------------------------------------------------- combat
for (const el of ELEMENTS) {
  def(`swing.${el}`, { len: 0.35, prio: 1, cd: 45, max: 4, variants: 3, jitter: 0.06, gain: 0.55, recipe: (s) => {
    whoosh(s, 500 + s.v * 300, 2600, 0.16, 0.7); noise(s, { filter: "highpass", f: 4000, dur: 0.08, vol: 0.12, at: 0.05 });
    flavour(s, el, 0.03, 0.5);
  } });
  def(`cast.projectile.${el}`, { len: 0.6, prio: 1, cd: 60, max: 3, variants: 2, jitter: 0.05, gain: el === "cold" || el === "arcane" ? 1.1 : 0.6, recipe: (s) => {
    if (el === "physical") { tone(s, { type: "triangle", f: 220, to: 140, dur: 0.18, vol: 0.4 }); whoosh(s, 900, 3000, 0.2, 0.45, 0.02); }
    else if (el === "fire") { noise(s, { color: "brown", filter: "lowpass", f: 300, to: 1600, dur: 0.4, vol: 0.9, attack: 0.08 }); flavour(s, el, 0, 1); }
    else if (el === "cold") { whoosh(s, 1200, 4000, 0.25, 0.35); flavour(s, el, 0, 1); }
    else if (el === "lightning") { zap(s, 140 + s.v * 60, 0.22, 0.4); noise(s, { filter: "highpass", f: 3000, dur: 0.12, vol: 0.25 }); }
    else { fm(s, { f: 330, to: 990, ratio: 2, index: 3, dur: 0.3, vol: 0.18, attack: 0.01 }); whoosh(s, 800, 2400, 0.25, 0.3); }
  } });
  def(`nova.${el}`, { len: 1.2, prio: 2, cd: 80, max: 2, variants: 2, jitter: 0.04, gain: 0.7, recipe: (s) => {
    const r = { ...s, out: space(s, 0.9, 0.25) };
    thump(r, 110, 0.35, 0.9); noise(r, { color: "pink", filter: "lowpass", f: 2400, to: 200, dur: 0.5, vol: 0.6 });
    flavour(r, el, 0, 1.4);
  } });
  def(`explosion.${el}`, { len: 1.2, prio: 2, cd: 70, max: 3, variants: 2, jitter: 0.06, gain: 0.65, recipe: (s) => {
    const r = { ...s, out: space(s, 0.8, 0.22) };
    thump(r, 90, 0.4, 1); noise(r, { color: "brown", filter: "lowpass", f: 1800, to: 120, dur: 0.6, vol: 0.9 });
    noise(r, { f: 2200, q: 0.7, dur: 0.12, vol: 0.4 }); flavour(r, el, 0.02, 1);
  } });
  def(`hit.${el}`, { len: 0.25, prio: 0, cd: 30, max: 5, variants: 3, jitter: 0.08, gain: 0.5, recipe: (s) => {
    thump(s, 150 + s.v * 40, 0.09, 0.7); noise(s, { f: 1500 + s.v * 600, q: 1.2, dur: 0.05, vol: 0.55 });
    noise(s, { color: "pink", filter: "lowpass", f: 700, dur: 0.1, vol: 0.3 });
    if (el !== "physical") flavour(s, el, 0, 0.3);
  } });
}
def("hit.crit", { len: 0.5, prio: 1, cd: 40, max: 3, variants: 2, jitter: 0.05, gain: 0.6, recipe: (s) => {
  const d = { ...s, out: drive(s, 2.5) };
  thump(d, 120, 0.16, 0.9); noise(d, { f: 900, q: 0.9, dur: 0.08, vol: 0.7 });
  fm(s, { f: 1250 + s.v * 200, ratio: 2.76, index: 1.6, dur: 0.35, vol: 0.12 });
  noise(s, { filter: "highpass", f: 6000, dur: 0.05, vol: 0.2 });
} });
def("block", { len: 0.6, prio: 1, cd: 80, max: 2, gain: 0.5, recipe: (s) => {
  fm(s, { f: 620, ratio: 1.41, index: 3, dur: 0.5, vol: 0.2 }); fm(s, { f: 930, ratio: 2.1, index: 1.5, dur: 0.35, vol: 0.12 }); thump(s, 180, 0.08, 0.5);
} });
def("kill", { len: 0.45, prio: 1, cd: 40, max: 4, variants: 3, jitter: 0.08, gain: 0.45, recipe: (s) => {
  noise(s, { color: "pink", filter: "lowpass", f: 900, to: 180, dur: 0.22, vol: 0.7 }); thump(s, 95, 0.14, 0.6);
  for (let i = 0; i < 4; i++) noise(s, { f: 2000 + s.rnd() * 2500, q: 8, dur: 0.025, vol: 0.35, at: 0.03 + s.rnd() * 0.18 });
} });
def("bigKill", { len: 2, prio: 3, cd: 120, max: 2, variants: 2, gain: 0.8, recipe: (s) => {
  const r = { ...s, out: space(s, 1.6, 0.35, 1800) }, d = { ...r, out: drive(r, 3) };
  thump(d, 70, 0.7, 1); noise(d, { color: "brown", filter: "lowpass", f: 900, to: 80, dur: 1.1, vol: 1 });
  for (let i = 0; i < 9; i++) noise(r, { f: 1200 + s.rnd() * 3000, q: 6, dur: 0.04, vol: 0.25, at: 0.1 + s.rnd() * 0.6 });
} });
def("dash", { len: 0.45, prio: 1, cd: 80, max: 2, variants: 2, jitter: 0.05, gain: 0.55, recipe: (s) => {
  whoosh(s, 300, 1800, 0.18, 0.7); whoosh(s, 1800, 500, 0.18, 0.5, 0.15); thump(s, 80, 0.12, 0.35, 0.02);
} });
def("summon", { len: 1.4, prio: 2, cd: 120, max: 2, gain: 0.8, recipe: (s) => {
  const r = { ...s, out: space(s, 1.2, 0.35) };
  tone(r, { type: "sawtooth", f: 55, dur: 1, vol: 0.25, attack: 0.25, lp: 400 });
  [0, 7, 12, 16].forEach((n, i) => tone(r, { type: "triangle", f: note(n - 9), to: note(n + 3 - 9), dur: 0.8, vol: 0.12, at: i * 0.06, attack: 0.1, glide: 0.5 }));
  noise(r, { color: "pink", f: 300, to: 2500, dur: 0.7, vol: 0.3, attack: 0.4 });
} });
def("build", { len: 0.9, prio: 1, cd: 120, max: 2, gain: 0.55, recipe: (s) => {
  [0, 0.13, 0.27].forEach((at, i) => { thump(s, 140 - i * 15, 0.12, 0.8, at); noise(s, { f: 700 + i * 200, q: 2, dur: 0.06, vol: 0.5, at }); });
  fm(s, { f: 300, ratio: 3.5, index: 1, dur: 0.4, vol: 0.06, at: 0.3 });
} });
def("trap", { len: 0.5, prio: 1, cd: 90, max: 2, gain: 0.5, recipe: (s) => {
  noise(s, { f: 3000, q: 5, dur: 0.03, vol: 0.6 }); noise(s, { f: 2000, q: 5, dur: 0.04, vol: 0.5, at: 0.07 });
  fm(s, { f: 880, ratio: 3.01, index: 1.2, dur: 0.3, vol: 0.12, at: 0.07 }); thump(s, 200, 0.06, 0.4, 0.07);
} });
def("shout", { len: 1.3, prio: 2, cd: 200, max: 1, gain: 0.6, recipe: (s) => {
  const r = { ...s, out: space(s, 1, 0.3, 2200) }, d = { ...r, out: drive(r, 2) };
  // a war cry: a buzzing voice through two vowel formants, over a drum hit
  for (const [f, q, v] of [[700, 6, 0.5], [1150, 8, 0.35], [2600, 10, 0.15]]) {
    const osc = s.c.createOscillator(); osc.type = "sawtooth"; osc.frequency.setValueAtTime(130, 0); osc.frequency.linearRampToValueAtTime(155, 0.12); osc.frequency.exponentialRampToValueAtTime(105, 0.6);
    const bp = s.c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f; bp.Q.value = q;
    const g = s.c.createGain(); g.gain.setValueAtTime(0.0001, 0); g.gain.linearRampToValueAtTime(v, 0.05); g.gain.setValueAtTime(v, 0.35); g.gain.exponentialRampToValueAtTime(0.0001, 0.7);
    osc.connect(bp); bp.connect(g); g.connect(d.out); osc.start(0); osc.stop(0.75);
  }
  thump(d, 75, 0.4, 0.9); noise(r, { color: "pink", f: 800, dur: 0.5, vol: 0.2, attack: 0.05 });
} });
def("hurt", { len: 0.4, prio: 2, cd: 120, max: 1, variants: 2, jitter: 0.05, gain: 0.55, recipe: (s) => {
  thump(s, 120, 0.18, 0.9); noise(s, { color: "pink", filter: "lowpass", f: 600, dur: 0.15, vol: 0.5 });
  tone(s, { type: "sawtooth", f: 160, to: 90, dur: 0.18, vol: 0.12, lp: 900 });
} });
def("slam", { len: 1.2, prio: 2, cd: 90, max: 2, variants: 2, gain: 0.7, recipe: (s) => {
  const r = { ...s, out: space(s, 0.9, 0.25, 1500) }, d = { ...r, out: drive(r, 2.5) };
  thump(d, 65, 0.5, 1); noise(d, { color: "brown", filter: "lowpass", f: 500, to: 60, dur: 0.7, vol: 1 });
  for (let i = 0; i < 6; i++) noise(r, { f: 600 + s.rnd() * 1500, q: 4, dur: 0.05, vol: 0.3, at: 0.05 + s.rnd() * 0.4 });
} });
def("chain", { len: 0.3, prio: 0, cd: 60, max: 3, variants: 3, jitter: 0.1, gain: 0.35, recipe: (s) => { zap(s, 200 + s.v * 100, 0.14, 0.5); noise(s, { filter: "highpass", f: 4000, dur: 0.05, vol: 0.3 }); } });
def("teleport", { len: 0.8, prio: 1, cd: 150, max: 1, gain: 1.3, recipe: (s) => {
  const r = { ...s, out: space(s, 0.7, 0.3) };
  fm(r, { f: 300, to: 1200, ratio: 1.5, index: 2.5, dur: 0.35, vol: 0.15 }); whoosh(r, 600, 4000, 0.3, 0.4);
} });

// ---------------------------------------------------------------- bosses and run events
def("guardian", { len: 3, prio: 3, cd: 600, max: 1, gain: 0.85, recipe: (s) => {
  const r = { ...s, out: space(s, 2.2, 0.4, 1600) }, d = { ...r, out: drive(r, 3) };
  // roar: growling saws with a wobble, through a closing lowpass, over a rumble
  for (const [f, dt] of [[55, 0], [82, 7], [58, -9]]) tone(d, { type: "sawtooth", f, to: f * 0.7, dur: 1.9, vol: 0.3, attack: 0.15, hold: 0.6, detune: dt, lp: 700, vib: [7, 6] });
  noise(d, { color: "brown", filter: "lowpass", f: 400, to: 90, dur: 2.2, vol: 0.8, attack: 0.1 });
  thump(d, 50, 0.9, 1);
} });
def("enrage", { len: 2.2, prio: 3, cd: 600, max: 1, gain: 0.75, recipe: (s) => {
  const r = { ...s, out: space(s, 1.6, 0.35, 2000) }, d = { ...r, out: drive(r, 4) };
  for (const f of [73, 110, 78]) tone(d, { type: "sawtooth", f, to: f * 1.25, dur: 1.2, vol: 0.25, attack: 0.05, hold: 0.4, lp: 1400, vib: [11, 8] });
  fm(r, { f: 98, ratio: 1.4, index: 6, dur: 1.8, vol: 0.25 });
} });
def("phase", { len: 3, prio: 3, cd: 600, max: 1, gain: 0.75, recipe: (s) => {
  const r = { ...s, out: space(s, 2.4, 0.45, 2200) };
  fm(r, { f: 87, ratio: 1.41, index: 5, dur: 2.6, vol: 0.4, indexDecay: 0.9 }); fm(r, { f: 130, ratio: 2.76, index: 2, dur: 2, vol: 0.15 });
  thump(r, 60, 0.8, 0.9);
} });
def("horn", { len: 2, prio: 2, cd: 600, max: 1, gain: 0.8, recipe: (s) => {
  const r = { ...s, out: space(s, 1.8, 0.45, 1800) };
  for (const [f, dt] of [[110, 0], [110, 9], [165, -6]]) tone(r, { type: "sawtooth", f: f * 0.94, to: f, glide: 0.12, dur: 1.3, vol: 0.18, attack: 0.12, hold: 0.6, detune: dt, lp: 900 });
} });
def("bell", { len: 3, prio: 2, cd: 400, max: 1, gain: 0.8, recipe: (s) => {
  const r = { ...s, out: space(s, 2.2, 0.4) };
  fm(r, { f: 196, ratio: 2.4, index: 3, dur: 2.6, vol: 0.35, indexDecay: 0.4 }); fm(r, { f: 392, ratio: 3.01, index: 1, dur: 1.6, vol: 0.12 });
} });
def("coins", { len: 1.2, prio: 2, cd: 400, max: 1, gain: 1.4, recipe: (s) => {
  for (let i = 0; i < 10; i++) fm(s, { f: 2400 + s.rnd() * 1800, ratio: 2.3, index: 1.2, dur: 0.18, vol: 0.12, at: i * 0.05 + s.rnd() * 0.03 });
  [0, 4, 7, 12].forEach((n, i) => tone(s, { type: "triangle", f: note(n + 3, 880), dur: 0.25, vol: 0.1, at: 0.45 + i * 0.07 }));
} });
def("complete", { len: 3, prio: 3, cd: 600, max: 1, gain: 0.9, recipe: (s) => {
  const r = { ...s, out: space(s, 2, 0.4) };
  [0, 4, 7, 12, 16].forEach((n, i) => fm(r, { f: note(n - 9 + 12), ratio: 3.01, index: 1.2, dur: 1.4, vol: 0.14, at: i * 0.11 }));
  [0, 4, 7].forEach((n) => tone(r, { type: "triangle", f: note(n - 21), dur: 2.2, vol: 0.12, attack: 0.3, hold: 0.8 }));
} });
def("levelUp", { len: 2.4, prio: 3, cd: 600, max: 1, gain: 1.0, recipe: (s) => {
  const r = { ...s, out: space(s, 1.8, 0.4) };
  for (let i = 0; i < 8; i++) fm(r, { f: note(i * 2 + 3, 880), ratio: 2, index: 0.8, dur: 0.6, vol: 0.09, at: i * 0.05 });
  noise(r, { filter: "highpass", f: 5000, to: 9000, dur: 1, vol: 0.12, attack: 0.4 });
  tone(r, { type: "triangle", f: note(-9), dur: 1.6, vol: 0.15, attack: 0.1, hold: 0.4 });
} });
def("chime", { len: 1.4, prio: 2, cd: 200, max: 1, gain: 1.2, recipe: (s) => {
  const r = { ...s, out: space(s, 1.2, 0.35) };
  [0, 7, 12].forEach((n, i) => fm(r, { f: note(n + 3, 880), ratio: 3.01, index: 1, dur: 0.9, vol: 0.12, at: i * 0.07 }));
} });
def("death", { len: 3, prio: 3, cd: 1000, max: 1, gain: 0.65, recipe: (s) => {
  const r = { ...s, out: space(s, 2.4, 0.45, 1500) };
  for (const [f, dt] of [[220, 0], [233, 0], [147, 4]]) tone(r, { type: "sawtooth", f, to: f * 0.5, dur: 2.2, vol: 0.12, attack: 0.05, lp: 1100, detune: dt });
  thump(r, 60, 0.9, 0.8); noise(r, { color: "brown", filter: "lowpass", f: 300, dur: 1.5, vol: 0.4 });
} });

// ---------------------------------------------------------------- loot: the louder the rarer
def("drop.common", { len: 0.3, prio: 0, cd: 60, max: 2, variants: 2, jitter: 0.06, gain: 0.35, recipe: (s) => { noise(s, { f: 1800, q: 3, dur: 0.04, vol: 0.4 }); thump(s, 260, 0.06, 0.3); } });
def("drop.magic", { len: 0.6, prio: 1, cd: 60, max: 2, gain: 0.4, recipe: (s) => {
  thump(s, 220, 0.08, 0.4); fm(s, { f: note(3, 880), ratio: 2, index: 0.7, dur: 0.35, vol: 0.15 }); fm(s, { f: note(10, 880), ratio: 2, index: 0.7, dur: 0.35, vol: 0.12, at: 0.06 });
} });
def("drop.rare", { len: 1, prio: 2, cd: 60, max: 2, gain: 0.5, recipe: (s) => {
  const r = { ...s, out: space(s, 0.9, 0.3) };
  thump(r, 180, 0.12, 0.6); [0, 4, 7].forEach((n, i) => fm(r, { f: note(n + 10, 880), ratio: 3.01, index: 1, dur: 0.6, vol: 0.14, at: i * 0.05 }));
} });
/** The big three: an impact, a rising shimmer and a held chord. Each rarity has its own chord colour. */
function jackpot(s: Voice, chord: number[], root: number, extra: (r: Voice) => void) {
  const r = { ...s, out: space(s, 2.4, 0.4, 3500) }, d = { ...r, out: drive(r, 2.5) };
  thump(d, 60, 0.9, 1); noise(d, { color: "brown", filter: "lowpass", f: 600, to: 80, dur: 0.9, vol: 0.8 });
  noise(r, { filter: "highpass", f: 3000, to: 10000, dur: 1.2, vol: 0.12, attack: 0.5 });
  chord.forEach((n, i) => fm(r, { f: note(n, root), ratio: 3.01, index: 1.4, dur: 1.8, vol: 0.13, at: 0.1 + i * 0.07, indexDecay: 0.5 }));
  chord.slice(0, 3).forEach((n) => tone(r, { type: "triangle", f: note(n - 12, root), dur: 2.2, vol: 0.1, attack: 0.25, hold: 0.6, at: 0.1 }));
  extra(r);
}
def("drop.legendary", { len: 3.4, prio: 3, cd: 150, max: 2, gain: 0.8, recipe: (s) => jackpot(s, [0, 4, 7, 11, 14, 19], 523, (r) => tone(r, { type: "sawtooth", f: 131, dur: 1.6, vol: 0.12, attack: 0.05, lp: 800 })) });
def("drop.set", { len: 3.4, prio: 3, cd: 150, max: 2, gain: 0.8, recipe: (s) => jackpot(s, [0, 4, 6, 11, 16, 18], 587, (r) => fm(r, { f: 147, ratio: 1.5, index: 2, dur: 1.6, vol: 0.12 })) });
def("drop.mythic", { len: 4, prio: 3, cd: 150, max: 2, gain: 0.85, recipe: (s) => jackpot(s, [0, 3, 7, 10, 14, 17, 22], 494, (r) => {
  for (const [f, dt] of [[247, 0], [247, 12], [370, -10], [494, 5]]) tone(r, { type: "sawtooth", f, dur: 2.6, vol: 0.06, attack: 0.5, hold: 1, detune: dt, lp: 2200, vib: [5, 3] });
}) });
/** Ancestral/primal ride on top of the rarity sound. */
def("drop.ancestral", { len: 2.5, prio: 3, cd: 150, max: 1, gain: 0.9, recipe: (s) => {
  const r = { ...s, out: space(s, 2, 0.45) };
  fm(r, { f: 98, ratio: 2.4, index: 4, dur: 2.2, vol: 0.3, at: 0.35, indexDecay: 0.5 });
} });
def("drop.primal", { len: 3, prio: 3, cd: 150, max: 1, gain: 0.75, recipe: (s) => {
  const r = { ...s, out: space(s, 2.2, 0.45, 1500) }, d = { ...r, out: drive(r, 4) };
  thump(d, 45, 1.4, 1, 0.35); tone(d, { type: "sawtooth", f: 55, dur: 1.8, vol: 0.2, attack: 0.1, at: 0.35, lp: 500, vib: [6, 4] });
} });
def("pickup", { len: 0.35, prio: 1, cd: 50, max: 2, variants: 2, jitter: 0.04, gain: 0.9, recipe: (s) => {
  fm(s, { f: 1320, ratio: 2, index: 0.6, dur: 0.15, vol: 0.18 }); fm(s, { f: 1760, ratio: 2, index: 0.6, dur: 0.2, vol: 0.15, at: 0.05 }); noise(s, { f: 3500, q: 4, dur: 0.03, vol: 0.2 });
} });

// ---------------------------------------------------------------- ui
def("ui.click", { len: 0.12, bus: "ui", prio: 1, cd: 40, max: 2, variants: 2, jitter: 0.04, gain: 0.35, recipe: (s) => {
  noise(s, { f: 2600, q: 3, dur: 0.02, vol: 0.5 }); tone(s, { type: "sine", f: 520, to: 420, dur: 0.05, vol: 0.25 });
} });
def("ui.confirm", { len: 0.4, bus: "ui", prio: 2, cd: 80, max: 1, gain: 1.0, recipe: (s) => {
  fm(s, { f: note(3, 880), ratio: 2, index: 0.5, dur: 0.18, vol: 0.15 }); fm(s, { f: note(10, 880), ratio: 2, index: 0.5, dur: 0.25, vol: 0.15, at: 0.07 });
} });

export const SOUNDS = BANK;
