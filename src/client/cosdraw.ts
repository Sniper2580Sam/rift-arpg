// Draws a hero (painted, see paint/hero.ts) or pet with its cosmetics. Shared by the game renderer and the Looks tab preview. Visual only.
// Shared by the game renderer and the Looks tab preview. Visual only.
import { COSMETICS, CosChoice, SET } from "../sim/data";
import { classLook, drawHeroPainted, HeroLook } from "./paint/hero";
import "./paint/body";
import { dark, isFlat, light } from "./paint/paint";
import type { Sprite, SpriteBank } from "./sprites";

export type Emit = (x: number, y: number, vx: number, vy: number, life: number, color: string) => void;
export interface HeroView { pid: number; cls: string; cos: CosChoice; fx: number; fy: number; moving: boolean; walk: number; swingK: number }

const cosOf = (kind: "armor" | "wings" | "weapon" | "petSkin" | "dye", id: string | undefined) => COSMETICS[kind].find((c) => c.id === id) as Record<string, any> | undefined;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pickC = (c: string[]) => c[Math.floor(Math.random() * c.length)];

export function blit(g: CanvasRenderingContext2D, sp: Sprite, x: number, y: number, flip: boolean, white = false) {
  const img = white ? sp.flash : sp.img;
  const dx = Math.round(x - sp.w / 2), dy = Math.round(y - sp.h + 2);
  if (flip) { g.save(); g.translate(dx + sp.w, dy); g.scale(-1, 1); g.drawImage(img, 0, 0); g.restore(); }
  else g.drawImage(img, dx, dy);
}
function px(g: CanvasRenderingContext2D, x: number, y: number, col: string) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
function line(g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, col: string, w = 1) {
  g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.lineWidth = 1;
}

function aura(kind: string, cols: string[], x: number, y: number, emit: Emit) {
  if (Math.random() > 0.18) return;
  const c = pickC(cols);
  switch (kind) {
    case "wisp": emit(x + rnd(-5, 5), y - rnd(2, 12), 0, -12, 0.8, c); break;
    case "sparkle": emit(x + rnd(-7, 7), y - rnd(0, 16), 0, 0, 0.35, c); break;
    case "snow": emit(x + rnd(-8, 8), y - 18, rnd(-3, 3), 10, 1, c); break;
    case "ember": emit(x + rnd(-5, 5), y - rnd(2, 10), rnd(-4, 4), -26, 0.5, c); break;
    case "leaf": emit(x + rnd(-6, 6), y - rnd(6, 10), rnd(-6, 6), 8, 1.2, c); break;
    case "soul": emit(x + (Math.random() < 0.5 ? -5 : 5) + rnd(-1, 1), y - 7, 0, -15, 0.6, c); break;
    case "smoke": emit(x + rnd(-3, 3), y - rnd(0, 4), rnd(-3, 3), -6, 0.7, c); break;
  }
}

/** The hero's painted look from its class and cosmetics (armour or dye recolours, cape, wings, weapon style, adornment). */
export function heroLook(cls: string, cos0: CosChoice | undefined): HeroLook {
  // class-only armour worn by another class (after a class switch) falls back to the base outfit
  const ca = cosOf("armor", cos0?.armor);
  const cos = ca?.cls && ca.cls !== cls ? { ...(cos0 ?? {}), armor: undefined } : cos0 ?? {};
  const L = classLook(cls);
  // "set:<id>": a hero wearing 4+ pieces of a set is dressed in that set's colours
  const sc = cos.dye?.startsWith("set:") ? SET[cos.dye.slice(4)]?.color : undefined;
  const setDye = sc ? { m: sc, d: dark(sc, 0.5), t1: light(sc, 0.45), t2: dark(sc, 0.75) } : undefined;
  const a = cosOf("armor", cos.armor), tone = a?.m ? a : setDye ?? (cosOf("dye", cos.dye) as Record<string, any> | undefined);
  if (tone?.m) {
    const p = L.pal;
    p.main = tone.m; p.mainD = tone.d;
    if (cls === "ashknight") { p.trim = tone.t1; p.trimD = tone.t2; p.metal = light(tone.m, 0.25); }
    else if (cls === "gloomstalker") { p.trim = tone.t2; p.trimD = dark(tone.t2, 0.4); }
    else if (cls === "stormcaller") { p.trim = tone.t1; p.trimD = dark(tone.t1, 0.4); }
    else { p.trim = tone.t1; p.trimD = tone.t2; }
  }
  if (a?.cape) L.cape = [a.cape[0], a.cape[1]];
  if (a?.overlay) { L.parts.adorn = a.overlay; L.adornX = a.X; L.adornU = a.U; }
  const w = cosOf("weapon", cos.weapon);
  if (w?.style) { L.weaponStyle = w.style; L.weaponGlow = w.glow; L.pal.blade = w.blade; L.pal.wood = w.wood; L.pal.gem = w.gem; }
  const wg = cosOf("wings", cos.wings);
  if (wg?.shape) L.wing = { shape: wg.shape, X: wg.X, x: wg.x, U: wg.U, glow: wg.glow, halo: wg.halo };
  return L;
}
const lookCache = new Map<string, HeroLook>();
function cachedLook(cls: string, cos: CosChoice | undefined) {
  const k = cls + JSON.stringify(cos ?? {});
  let L = lookCache.get(k);
  if (!L) { if (lookCache.size > 64) lookCache.clear(); L = heroLook(cls, cos); lookCache.set(k, L); }
  return L;
}

/** The whole hero, painted: wings, cape, body parts, weapon, armour adornment, halo and aura particles. Returns its height. */
export function drawHeroCos(g: CanvasRenderingContext2D, _bank: SpriteBank, h: HeroView, x: number, y: number, t: number, emit?: Emit): { h: number } {
  const L = cachedLook(h.cls, h.cos);
  const res = drawHeroPainted(g, L, { x, y, fx: h.fx, fy: h.fy, moving: h.moving, walk: h.walk, swingK: h.swingK, t, pid: h.pid });
  if (emit && !isFlat()) {
    const a = cosOf("armor", h.cos?.armor), wg = cosOf("wings", h.cos?.wings);
    if (a?.aura) aura(a.aura, a.auraColor, x, y, emit);
    if (wg?.glow && Math.random() < 0.25) {
      const side = Math.random() < 0.5 ? -1 : 1, wx = x + side * rnd(4, 11), wy = y - rnd(6, 14);
      if (wg.shape === "flame") emit(wx, wy, rnd(-3, 3), -24, 0.45, pickC(wg.glow));
      else if (wg.shape === "crystal") emit(wx, wy, rnd(-3, 3), 10, 0.8, pickC(wg.glow));
      else emit(wx, wy, 0, -6, 0.7, pickC(wg.glow));
    }
    const wc = cosOf("weapon", h.cos?.weapon);
    if (wc?.glow && Math.random() < 0.2) emit(x + (h.fx < 0 ? -6 : 6) + rnd(-2, 2), y - rnd(6, 16), rnd(-3, 3), -14, 0.45, pickC(wc.glow));
  }
  return res;
}

/** A pet in its skin, with its extra (crown, horns, ice spikes) and trail effect. */
export function drawPetCos(g: CanvasRenderingContext2D, bank: SpriteBank, pet: string, skin: string | undefined, x: number, y: number, flip: boolean, t: number, emit?: Emit) {
  const fr = bank.pet(pet, skin); if (!fr) return;
  const sk = cosOf("petSkin", skin);
  let yy = y - (pet === "bat" ? 8 + Math.sin(t * 5) * 2 : 0);
  if (sk?.ghost) yy -= 3 + Math.sin(t * 3) * 1.5;
  if (sk?.ghost) g.globalAlpha = 0.55 + 0.15 * Math.sin(t * 3);
  const sp = fr[Math.floor(t * 6) % 2];
  blit(g, sp, x, yy, flip);
  g.globalAlpha = 1;
  const top = Math.round(yy - sp.h + 2), cx = Math.round(x);
  switch (sk?.extra) {
    case "crown": for (const [ox, oy, c] of [[-1, -1, "#ffd23f"], [0, -1, "#ffd23f"], [1, -1, "#ffd23f"], [-1, -2, "#ffd23f"], [1, -2, "#ffd23f"], [0, -2, "#ff3b6b"]] as const) px(g, cx + ox, top + oy, c); break;
    case "icecrown": for (const [ox, oy] of [[-2, -1], [0, -2], [0, -1], [2, -1]]) px(g, cx + ox, top + oy, oy === -2 ? "#ffffff" : "#9be0ff"); break;
    case "horns": for (const [ox, oy] of [[-3, 0], [-3, -1], [2, 0], [2, -1]]) px(g, cx + ox, top + oy, "#3a0a14"); px(g, cx - 4, top - 2, "#3a0a14"); px(g, cx + 3, top - 2, "#3a0a14"); break;
  }
  if (emit && sk?.fx) aura(sk.fx === "smoke" ? "smoke" : sk.fx, sk.fxColor, x, yy + 6, emit);
}
