// Character builder (Looks → Hero): pick every detail of your hero with a live, turning preview, roll the dice,
// undo, and hear the voice. Every tap saves to the character (the `look` hub op). Visual only.
import * as audio from "./audio";
import { CLASSES } from "../sim/data";
import { LOOK_MAX_MARKS, LOOK_NAME_MAX, LOOK_OPTS, LOOK_SLIDERS, LOOK_SLIDER_MAX, Look, LookField, cleanLook, randomLook } from "../sim/look";
import { CharSave, Profile, char, lookOf } from "./profile";
import { drawHeroCos } from "./cosdraw";
import { drawPortrait } from "./lookdraw";
import { createPreview } from "./three/preview3d.js";
import { heroLook3D } from "./three/look3d";
import type { SpriteBank } from "./sprites";
import type { HubOp } from "../shared/ops";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
type Cat = "body" | "head" | "face" | "eyes" | "hair" | "beard" | "marks" | "voice";
const CATS: [Cat, string][] = [["body", "Body"], ["head", "Head"], ["face", "Face"], ["eyes", "Eyes"], ["hair", "Hair"], ["beard", "Beard"], ["marks", "Marks"], ["voice", "Voice"]];
const GROUPS: Record<Cat, [LookField | "marks", string][]> = {
  body: [["sex", "Body"], ["body", "Build"], ["height", "Height"]],
  head: [["head", "Head shape"], ["skin", "Skin tone"]],
  face: [["face", "Face"]],
  eyes: [["eyes", "Eye colour"], ["eyes2", "Other eye"], ["brows", "Brows"]],
  hair: [["hair", "Hair style"], ["hairColor", "Hair colour"]],
  beard: [["beard", "Facial hair"], ["hairColor", "Colour (shared with hair)"]],
  marks: [["marks", `Scars, tattoos and markings (up to ${LOOK_MAX_MARKS})`], ["markColor", "Ink colour"]],
  voice: [["voice", "Voice (tap to hear it)"]],
};
const COLOUR_FIELDS = new Set(["skin", "eyes", "eyes2", "hairColor", "markColor"]);
/** outfit colour behind the portrait, by class */
const OUTFIT: Record<string, string> = { ashknight: "#8c2a35", gloomstalker: "#2f5a3a", stormcaller: "#2c4a8a", bonewright: "#5a4656" };

export class Builder {
  cat: Cat = "body";
  /** the look before the last change (one step of undo) */
  private undo: { cls: string; look: Look } | null = null;
  private dragTurn: number | null = null; private dragUntil = 0;
  constructor(private bank: SpriteBank) {}

  html(p: Profile) {
    const c = char(p), l = lookOf(c);
    const chips = CATS.map(([k, n]) => `<button class="${this.cat === k ? "on" : ""}" data-lcat="${k}">${n}</button>`).join("");
    const groups = GROUPS[this.cat].map(([f, title]) => {
      const opts = LOOK_OPTS[f].map((o) => {
        const on = f === "marks" ? l.marks.includes(o.id) : (l as any)[f] === o.id;
        const sw = o.c ? `<i class="sw"><i style="background:${o.c};width:12px${o.glow ? `;box-shadow:0 0 4px ${o.c}` : ""}"></i></i>` : "";
        return `<button class="${on ? "on" : ""}" data-look="${f}:${o.id}">${sw}${COLOUR_FIELDS.has(f) ? `<span class="small">${esc(o.name)}</span>` : esc(o.name)}</button>`;
      }).join("");
      return `<div class="setting"><b>${title}</b><div class="opts">${opts}</div></div>`;
    }).join("") + this.slidersHtml(l) + (this.cat === "head" ? `<div class="setting"><b>Headgear</b> <span class="dim small">hide your class helm, hood or hat so your face shows</span><div class="opts"><button class="${l.hideHelm ? "" : "on"}" data-helm="0">Shown</button><button class="${l.hideHelm ? "on" : ""}" data-helm="1">Hidden</button></div></div>` : "");
    return `<div class="builder">
      <div class="hero-top"><canvas id="heroPrev" width="320" height="260"></canvas>
        <div class="bld-row"><input id="look-name" aria-label="Hero name" maxlength="${LOOK_NAME_MAX}" placeholder="Name your ${esc(CLASSES[c.cls].name)}" value="${esc(l.name)}" autocomplete="off" />
        <button id="look-face" aria-label="Zoom to face">Face</button><button id="look-dice" aria-label="Randomise">🎲</button><button id="look-undo" aria-label="Undo" ${this.undo?.cls === c.cls ? "" : "disabled"}>↶</button></div>
      </div>
      <nav class="subtabs">${chips}</nav>${groups}
      <div class="setting"><div class="dim small">Drag the hero to turn them. This look is saved to your ${esc(CLASSES[c.cls].name)} only; your other heroes keep their own. Armour, wings and weapons from Outfit still go on top.</div><div class="opts"><button id="look-reset">Back to the class default</button></div></div></div>`;
  }

  /** fine-tune sliders for this category (0 = the preset's own shape) */
  private slidersHtml(l: Look) {
    const list = LOOK_SLIDERS.filter((s) => s.group === this.cat);
    if (!list.length) return "";
    const M = LOOK_SLIDER_MAX;
    return `<div class="setting"><b>Fine-tune</b> <button class="sl-reset" data-slreset>Reset</button>${list.map((s) => `<label class="sl-row"><span class="small">${esc(s.name)}</span><span class="sl-line"><span class="dim small sl-lo">${esc(s.lo)}</span><input type="range" min="${-M}" max="${M}" step="5" value="${l.sliders[s.id] ?? 0}" data-sl="${s.id}"><span class="dim small">${esc(s.hi)}</span></span></label>`).join("")}</div>`;
  }

  bind(root: HTMLElement, p: Profile, op: ((o: HubOp) => void) | undefined, re: () => void) {
    const c = char(p);
    const save = (next: Look, redraw = true, prev = lookOf(c)) => {
      this.undo = { cls: c.cls, look: prev };
      op?.({ t: "look", look: next });
      if (!op) c.look = cleanLook(next, c.cls);
      if (redraw) re();
    };
    const voiceOf = (l: Look) => LOOK_OPTS.voice.find((v) => v.id === l.voice)!;
    const preset = (l: Look) => { const v = voiceOf(l); return { id: v.id, pitch: (v.pitch ?? 1) * 130, wave: v.wave as OscillatorType | undefined, wobble: v.wobble ? 0.6 : 0 }; };
    // the sound engine's voice barks (a no-op until it ships)
    const A = audio as unknown as { playVoice?: (p: unknown, bark: string) => void; preloadVoice?: (p: unknown) => void; unlockAudio?: () => void };
    A.preloadVoice?.(preset(lookOf(c)));
    root.querySelectorAll<HTMLElement>("[data-lcat]").forEach((el) => el.onclick = () => { this.cat = el.dataset.lcat as Cat; re(); });
    root.querySelectorAll<HTMLElement>("[data-look]").forEach((el) => el.onclick = () => {
      const [f, id] = el.dataset.look!.split(":"), l = lookOf(c), next: Look = { ...l, marks: [...l.marks] };
      if (f === "marks") {
        const i = next.marks.indexOf(id);
        if (i >= 0) next.marks.splice(i, 1);
        else { if (next.marks.length >= LOOK_MAX_MARKS) next.marks.shift(); next.marks.push(id); }
      } else {
        // picking an eye colour sets both eyes unless they were already different
        if (f === "eyes" && l.eyes2 === l.eyes) next.eyes2 = id;
        // switching to a female body clears the beard (you can add one back)
        if (f === "sex" && id === "female" && l.sex !== "female") next.beard = "none";
        (next as any)[f] = id;
      }
      save(next);
      if (f === "voice") { A.unlockAudio?.(); A.preloadVoice?.(preset(next)); A.playVoice?.(preset(next), "attack"); }
    });
    // sliders: the preview follows the thumb; the change is saved when you let go
    let slStart: Look | null = null;
    root.querySelectorAll<HTMLInputElement>("[data-sl]").forEach((el) => {
      el.oninput = () => { const l = lookOf(c); slStart ??= l; c.look = { ...l, sliders: { ...l.sliders, [el.dataset.sl!]: +el.value } }; };
      el.onchange = () => { const before = slStart ?? lookOf(c); slStart = null; save(lookOf(c), false, before); const u = root.querySelector<HTMLButtonElement>("#look-undo"); if (u) u.disabled = false; };
    });
    const slr = root.querySelector<HTMLElement>("[data-slreset]");
    if (slr) slr.onclick = () => { const l = lookOf(c), sl = { ...l.sliders }; for (const s of LOOK_SLIDERS) if (s.group === this.cat) delete sl[s.id]; save({ ...l, sliders: sl }); };
    root.querySelectorAll<HTMLElement>("[data-helm]").forEach((el) => el.onclick = () => save({ ...lookOf(c), hideHelm: el.dataset.helm === "1" }));
    const nm = root.querySelector<HTMLInputElement>("#look-name");
    if (nm) nm.onchange = () => { const l = lookOf(c); if (nm.value !== l.name) save({ ...l, name: nm.value }, false); nm.value = lookOf(c).name; };
    const dice = root.querySelector<HTMLElement>("#look-dice");
    if (dice) dice.onclick = () => { save({ ...randomLook(Math.random, lookOf(c).name), hideHelm: lookOf(c).hideHelm }); };
    const un = root.querySelector<HTMLElement>("#look-undo");
    if (un) un.onclick = () => { if (!this.undo || this.undo.cls !== c.cls) return; const back = this.undo.look; op?.({ t: "look", look: back }); if (!op) c.look = back; this.undo = null; re(); };
    const rs = root.querySelector<HTMLElement>("#look-reset");
    if (rs) rs.onclick = () => { save({ ...cleanLook(null, c.cls), name: lookOf(c).name }); };
    this.preview(root, p, c);
  }

  /** the 3D low-poly preview (falls back to the flat portrait if WebGL isn't available) */
  private preview(root: HTMLElement, p: Profile, c: CharSave) {
    const cv = root.querySelector<HTMLCanvasElement>("#heroPrev");
    if (!cv) return;
    const pv = createPreview(cv);
    if (!pv) { this.preview2d(root, p, c, cv); return; }
    let key = "";
    const fb = root.querySelector<HTMLElement>("#look-face");
    if (fb) { fb.onclick = () => { pv.setFace(!pv.face); fb.textContent = pv.face ? "Full body" : "Face"; }; fb.textContent = pv.face ? "Full body" : "Face"; }
    const frame = () => {
      if (!cv.isConnected) { pv.dispose(); return; }
      const l = lookOf(c), k = JSON.stringify([l, p.cos]);
      if (k !== key) { key = k; pv.set(c.cls, heroLook3D(c.cls, p.cos).P, l); }
      pv.frame();
      requestAnimationFrame(frame);
    };
    frame();
  }

  private preview2d(root: HTMLElement, p: Profile, c: CharSave, cv: HTMLCanvasElement) {
    const g = cv.getContext("2d")!;
    // drag to turn the hero; it drifts back to a slow sway a few seconds after you let go
    let down = false, sx = 0, base = 0;
    cv.onpointerdown = (e) => { down = true; sx = e.clientX; base = this.dragTurn ?? 0; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = (e) => { if (!down) return; this.dragTurn = Math.max(-1, Math.min(1, base + (e.clientX - sx) / 80)); this.dragUntil = performance.now() + 3000; };
    cv.onpointerup = cv.onpointercancel = () => { down = false; };
    cv.style.touchAction = "none";
    const t0 = performance.now();
    let turn = 0;
    const frame = () => {
      if (!cv.isConnected) return;
      const now = performance.now(), t = (now - t0) / 1000;
      const l = lookOf(c);
      const want = this.dragTurn !== null && now < this.dragUntil ? this.dragTurn : Math.sin(t * 0.7) * 0.55;
      if (this.dragTurn !== null && now >= this.dragUntil) this.dragTurn = null;
      turn += (want - turn) * 0.15;
      g.clearRect(0, 0, cv.width, cv.height);
      const bg = g.createRadialGradient(90, 60, 10, 90, 70, 120); bg.addColorStop(0, "#3a2e4a"); bg.addColorStop(1, "#1a1424");
      g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height);
      drawPortrait(g, l, 90, 62, 1.55, turn, t, OUTFIT[c.cls] ?? "#3b2d3a");
      // the in-game hero with your outfit, for scale
      g.save(); g.imageSmoothingEnabled = false; g.translate(205, 128); g.scale(3, 3);
      const fx = turn >= 0 ? 1 : -1;
      drawHeroCos(g, this.bank, { pid: 0, cls: c.cls, cos: p.cos ?? {}, fx: fx * Math.abs(turn) + 0.01 * fx, fy: 1 - Math.abs(turn), moving: false, walk: 0, swingK: 0 }, 0, 0, t);
      g.restore();
      g.fillStyle = "#e6e0d4"; g.font = "bold 13px system-ui, sans-serif"; g.textAlign = "center";
      g.fillText(l.name || CLASSES[c.cls].name, 90, 144);
      requestAnimationFrame(frame);
    };
    frame();
  }
}
