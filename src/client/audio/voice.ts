// Hero barks (attack grunt, hurt, level up, death) shaped by a voice preset: a buzzing source at the
// preset's pitch and wave, through vowel formants, with optional wobble. Rendered once per preset+bark.
import { Voice, space, noise } from "./synth";
import { SoundDef } from "./sounds";
import { defineSound, play, PlayOpts } from "./engine";

export type Bark = "attack" | "hurt" | "levelUp" | "death";
export const BARKS: Bark[] = ["attack", "hurt", "levelUp", "death"];
export interface VoicePreset {
  id: string;
  /** base pitch in Hz (about 70 deep … 260 light) */
  pitch: number;
  wave?: OscillatorType;
  /** vibrato depth in semitones (eerie voices) */
  wobble?: number;
}

/** Vowel formants (Hz, gain). */
const VOWEL = { a: [[750, 1], [1200, 0.6], [2600, 0.2]], o: [[480, 1], [850, 0.5], [2500, 0.12]], u: [[350, 1], [800, 0.35], [2300, 0.1]], e: [[450, 1], [1900, 0.5], [2600, 0.2]] } as const;
type Vowel = keyof typeof VOWEL;
/** One syllable: pitch contour (multipliers of base over the syllable), vowel, timing. */
interface Syl { at: number; dur: number; vowel: Vowel; contour: [number, number, number]; vol: number }
const SHAPE: Record<Bark, { len: number; tail: number; syl: Syl[] }> = {
  attack: { len: 0.5, tail: 0, syl: [{ at: 0, dur: 0.17, vowel: "a", contour: [1.05, 1.2, 0.9], vol: 0.9 }] },
  hurt: { len: 0.6, tail: 0.15, syl: [{ at: 0, dur: 0.24, vowel: "u", contour: [1.3, 1.1, 0.75], vol: 1 }] },
  levelUp: { len: 1.4, tail: 0.3, syl: [{ at: 0, dur: 0.16, vowel: "o", contour: [1, 1.05, 1.1], vol: 0.7 }, { at: 0.2, dur: 0.42, vowel: "a", contour: [1.2, 1.5, 1.35], vol: 1 }] },
  death: { len: 2.2, tail: 0.45, syl: [{ at: 0, dur: 1.0, vowel: "o", contour: [1.15, 0.9, 0.55], vol: 1 }] },
};

function recipe(p: VoicePreset, bark: Bark) {
  const sh = SHAPE[bark];
  return (s: Voice) => {
    const out = sh.tail ? space(s, 1.2, sh.tail, 2500) : s.out;
    for (const y of sh.syl) {
      const c = s.c, f = p.pitch, end = y.at + y.dur;
      const osc = c.createOscillator(); osc.type = p.wave ?? "sawtooth";
      osc.frequency.setValueAtTime(f * y.contour[0], y.at);
      osc.frequency.linearRampToValueAtTime(f * y.contour[1], y.at + y.dur * 0.3);
      osc.frequency.exponentialRampToValueAtTime(f * y.contour[2], end);
      if (p.wobble) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 6.5; lg.gain.value = f * (Math.pow(2, p.wobble / 12) - 1); l.connect(lg); lg.connect(osc.frequency); l.start(y.at); l.stop(end + 0.05); }
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, y.at); g.gain.linearRampToValueAtTime(y.vol * 0.5, y.at + 0.025);
      g.gain.setValueAtTime(y.vol * 0.5, y.at + y.dur * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(g);
      for (const [ff, fg] of VOWEL[y.vowel]) { const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = ff; bp.Q.value = 7; const fgN = c.createGain(); fgN.gain.value = fg * 2.2; g.connect(bp); bp.connect(fgN); fgN.connect(out); }
      osc.start(y.at); osc.stop(end + 0.05);
      noise({ ...s, out }, { color: "pink", f: 1400, q: 0.8, dur: Math.min(0.12, y.dur), vol: 0.12 * y.vol, at: y.at });
    }
  };
}

const known = new Set<string>();
/** Play a hero bark in a voice. Renders on first use (it plays from the next call on); call preloadVoice() early to avoid that. */
export function playVoice(p: VoicePreset, bark: Bark, o: PlayOpts = {}) { return play(register(p, bark), o); }
/** Render every bark of a voice ahead of time (e.g. when a hero is picked or joins). */
export function preloadVoice(p: VoicePreset) { for (const b of BARKS) register(p, b); }

function register(p: VoicePreset, bark: Bark) {
  const key = `voice.${p.id}.${p.pitch}.${p.wave ?? "saw"}.${p.wobble ?? 0}.${bark}`;
  if (!known.has(key)) {
    known.add(key);
    const d: SoundDef = { len: SHAPE[bark].len, prio: bark === "death" || bark === "levelUp" ? 3 : 2, cd: bark === "attack" ? 600 : 250, max: 1, jitter: 0.03, gain: 1.1, recipe: recipe(p, bark) };
    defineSound(key, d);
  }
  return key;
}
