// Public face of the sound engine (src/client/audio/). Everything is synthesized in code; no audio files.
// Game code calls soundForEvent() once per sim event, sfx.* for menu moments, and setListener() each frame.
import { play } from "./audio/engine";
export { unlockAudio, setMuted, toggleMute, isMuted, getVolumes, setVolume, setListener, audioReady, busNode, audioContext, play } from "./audio/engine";
export type { Volumes, Bus, PlayOpts } from "./audio/engine";
export { soundForEvent } from "./audio/events";
export type { AudioView } from "./audio/events";
export { mountMixer } from "./audio/mixer";
export { playVoice, preloadVoice, BARKS } from "./audio/voice";
export type { VoicePreset, Bark } from "./audio/voice";

/** Menu and hub sounds (not tied to a sim event). */
export const sfx = {
  ui: () => play("ui.click"),
  confirm: () => play("ui.confirm"),
  chime: () => play("chime"),
  pickup: () => play("pickup"),
  complete: () => play("complete"),
};
