// Painted heroes, built from layered vector parts on a simple rig.
//
// HERO PART API (shared with the character builder):
//   - A hero is a HeroLook: a class, a palette, and one part id per slot.
//   - Each slot has a registry of parts: registerHeroPart(slot, id, draw). heroParts(slot) lists them.
//   - drawHeroPainted(g, look, pose) builds the rig from the pose and draws every slot in layer order
//     (the order flips when the hero faces away). Parts read joint positions from the Rig.
//   - Parts only use the paint helpers, so they work in flat mode (hit flash) and at any zoom.
// Units are world units; the hero stands at (pose.x, pose.y) on its feet and is about 18 tall.
import type { HeroBody } from "./body";
import { blob, capsule, dark, ellipse, glint, glow, isFlat, light, litFill, litRound, mix, OUT, poly, rgba, solid, stroke } from "./paint";

export type HeroSlot = "wings" | "cape" | "back" | "hairBack" | "legs" | "torso" | "arms" | "head" | "face" | "beard" | "hair" | "headgear" | "adorn" | "weapon";
export const HERO_SLOTS: HeroSlot[] = ["wings", "cape", "back", "hairBack", "legs", "torso", "arms", "head", "face", "beard", "hair", "headgear", "adorn", "weapon"];
/** Torso/leg width and shoulder width per build, and overall scale per height (character builder). */
export const BUILD: Record<string, { w: number; sh: number }> = {
  slim: { w: 0.86, sh: 0.9 }, average: { w: 1, sh: 1 }, athletic: { w: 1.04, sh: 1.12 }, broad: { w: 1.14, sh: 1.18 }, stout: { w: 1.2, sh: 1.08 },
};
export const HEIGHT: Record<string, number> = { short: 0.92, medium: 1, tall: 1.07 };

export interface HeroPalette {
  skin: string; hair: string; eye: string;
  /** outfit main colour and its shadow tone */
  main: string; mainD: string;
  /** trim (tabard, sash, accents) and its shadow tone */
  trim: string; trimD: string;
  metal: string; leather: string; wood: string; gem: string; blade: string;
}
export interface WingLook { shape: string; X: string; x: string; U: string; glow?: string[]; halo?: string }
export interface HeroLook {
  cls: string;
  pal: HeroPalette;
  /** part id per slot; a missing or "" slot draws nothing */
  parts: Partial<Record<HeroSlot, string>>;
  /** weapon cosmetic style: flame | crystal | void | royal | bone (or none) */
  weaponStyle?: string; weaponGlow?: string[];
  wing?: WingLook;
  cape?: [string, string];
  /** armour adornment colours (horns, crowns, spikes...) */
  adornX?: string; adornU?: string;
  /** the character builder's body, face and hair (see paint/body.ts); missing: the class's default body */
  body?: HeroBody;
}
export interface HeroPose { x: number; y: number; fx: number; fy: number; moving: boolean; walk: number; swingK: number; t: number; pid?: number }

type P = [number, number];
export interface Rig {
  x: number; y: number;
  /** 1 facing right, -1 facing left */
  d: number;
  /** seen from behind (walking up the screen) */
  back: boolean;
  t: number; moving: boolean; swingK: number; phase: number;
  /** aim angle from the pose's facing */
  aim: number; fx: number; fy: number;
  hip: P; chest: P; neck: P; head: P; headR: number;
  /** front (near) and back (far) shoulder, hand and foot */
  shF: P; shB: P; handF: P; handB: P; footF: P; footB: P;
  /** top of the drawn hero, for name plates and life bars */
  top: number;
  /** torso and leg width factor from the build */
  bw: number;
}
export type PartFn = (g: CanvasRenderingContext2D, r: Rig, L: HeroLook, side?: "f" | "b") => void;

const PARTS: Record<HeroSlot, Map<string, PartFn>> = Object.fromEntries(HERO_SLOTS.map((s) => [s, new Map()])) as any;
/** Add or replace a part. The character builder registers its own variants here. */
export function registerHeroPart(slot: HeroSlot, id: string, draw: PartFn) { PARTS[slot].set(id, draw); }
/** Part ids available for a slot. */
export function heroParts(slot: HeroSlot): string[] { return [...PARTS[slot].keys()]; }

export const HERO_SCALE = 0.9;

/** Joint positions for a pose (in unscaled rig units around the feet). */
export function rig(p: HeroPose, build = "average"): Rig {
  const B = BUILD[build] ?? BUILD.average;
  const d = p.fx < 0 ? -1 : 1, back = p.fy < -0.6;
  const phase = p.moving ? (p.walk / 14) * Math.PI * 2 : 0;
  const step = p.moving ? Math.sin(phase) : 0;
  const bob = p.moving ? -Math.abs(Math.cos(phase)) * 0.7 : Math.sin(p.t * 2.2 + (p.pid ?? 0)) * 0.25;
  const x = p.x, y = p.y;
  const hip: P = [x, y - 7 + bob];
  const chest: P = [x + d * 0.3, hip[1] - 6];
  const head: P = [x + d * 0.5, chest[1] - 4.2];
  const sideX = (back ? 0.6 : 1) * B.sh;
  const shF: P = [x + d * 3.4 * sideX, chest[1] + 0.4], shB: P = [x - d * 3.1 * sideX, chest[1] + 0.4];
  const sw = step * 1.6;
  const handF: P = [shF[0] + d * 0.6 - d * sw, shF[1] + 5.2], handB: P = [shB[0] - d * 0.4 + d * sw, shB[1] + 5];
  const lift = (k: number) => Math.max(0, k) * 1.4;
  const footF: P = [x + d * (1.3 + step * 2.3), y - lift(Math.cos(phase)) * (p.moving ? 1 : 0)];
  const footB: P = [x - d * (1.1 + step * 2.3), y - lift(-Math.cos(phase)) * (p.moving ? 1 : 0)];
  return { x, y, d, back, t: p.t, moving: p.moving, swingK: p.swingK, phase, aim: Math.atan2(p.fy, p.fx), fx: p.fx, fy: p.fy,
    hip, chest, neck: [chest[0], chest[1] - 1.2], head, headR: 3.7, shF, shB, handF, handB, footF, footB, top: head[1] - 3.7, bw: B.w };
}

const call = (slot: HeroSlot, g: CanvasRenderingContext2D, r: Rig, L: HeroLook, side?: "f" | "b") => {
  const id = L.parts[slot]; if (!id) return;
  const f = PARTS[slot].get(id); if (f) f(g, r, L, side);
};

/** Draw a whole hero. Returns its drawn height (feet to top of head) in world units. */
export function drawHeroPainted(g: CanvasRenderingContext2D, L: HeroLook, pose: HeroPose): { h: number } {
  const body = L.body ?? DEFAULT_BUILD[L.cls];
  const r = rig(pose, body?.build);
  const sc = HERO_SCALE * (HEIGHT[body?.height ?? "medium"] ?? 1);
  // the weapon hand follows the weapon (sword swing, drawn bow, raised staff)
  const wp = L.parts.weapon ? WEAPON_HANDS[L.parts.weapon] : undefined;
  if (wp) wp(r);
  g.save();
  g.translate(r.x, r.y); g.scale(sc, sc); g.translate(-r.x, -r.y);
  const weaponBehind = L.parts.weapon === "sword" ? r.fy < 0 : r.back;
  // the build widens or narrows the torso and legs only (heads, hands and gear keep their size)
  const wide = (f: () => void) => { if (r.bw === 1) return f(); g.save(); g.translate(r.x, 0); g.scale(r.bw, 1); g.translate(-r.x, 0); f(); g.restore(); };
  const trunk = () => wide(() => { call("legs", g, r, L); call("torso", g, r, L); });
  // layer order (builder contract): hair back, body, head, face, beard, hair front, then gear and cosmetics
  if (!r.back) {
    call("wings", g, r, L); call("cape", g, r, L); call("back", g, r, L);
    call("hairBack", g, r, L);
    call("arms", g, r, L, "b");
    trunk();
    if (weaponBehind) call("weapon", g, r, L);
    call("head", g, r, L); call("face", g, r, L); call("beard", g, r, L); call("hair", g, r, L); call("headgear", g, r, L); call("adorn", g, r, L);
    call("arms", g, r, L, "f");
    if (!weaponBehind) call("weapon", g, r, L);
  } else {
    call("weapon", g, r, L);
    call("arms", g, r, L, "f"); call("arms", g, r, L, "b");
    trunk();
    call("head", g, r, L); call("hair", g, r, L); call("hairBack", g, r, L); call("headgear", g, r, L); call("adorn", g, r, L);
    call("back", g, r, L); call("cape", g, r, L); call("wings", g, r, L);
  }
  if (L.wing?.halo) {
    const w = L.wing, hy = r.head[1] - r.headR - 2.8 + Math.sin(r.t * 2) * 0.4;
    if (!isFlat()) glow(g, r.head[0], hy, 5, w.halo!, 0.5);
    g.lineWidth = 0.7; g.strokeStyle = isFlat() ? "#fff" : w.halo!; g.beginPath(); g.ellipse(r.head[0], hy, 3, 0.95, 0, 0, Math.PI * 2); g.stroke();
  }
  g.restore();
  return { h: (r.y - r.top) * sc + 1 };
}

// ======================================================================== weapon hand poses
const WEAPON_HANDS: Record<string, (r: Rig) => void> = {
  sword(r) {
    // idle: blade held low and forward; swinging: the hand sweeps across the front
    const k = r.swingK, a = k > 0 ? -1.4 + (1 - k) * 2.6 : 0.7;
    const L = 4.2;
    r.handF = [r.shF[0] + Math.cos(a) * L * r.d, r.shF[1] + 1 + Math.sin(a) * L];
  },
  bow(r) {
    const ax = Math.cos(r.aim), ay = Math.sin(r.aim);
    r.handF = [r.chest[0] + ax * 5.5, r.chest[1] + 1.5 + ay * 3.5];
    r.handB = [r.chest[0] + ax * 1.2 - r.d * 0.5, r.chest[1] + 1.5 + ay * 1];
  },
  staff(r) { r.handF = [r.shF[0] + r.d * 1.2, r.shF[1] + 3.6]; },
  wrench(r) { r.handF = [r.shF[0] + r.d * 1.4, r.shF[1] + 4.6]; },
};

// ======================================================================== shared bits
function boot(g: CanvasRenderingContext2D, f: P, d: number, c: string) {
  ellipse(g, f[0] + d * 0.6, f[1] - 0.9, 1.9, 1.15, c);
}
function leg(g: CanvasRenderingContext2D, hip: P, foot: P, c: string, w = 1.35) {
  capsule(g, hip[0], hip[1], foot[0], foot[1] - 1.2, w * 1.15, w, c);
}
/** small helper: two-leg layout around the hips, far leg first */
function legs(g: CanvasRenderingContext2D, r: Rig, pants: string, boots: string, w = 1.35) {
  const hb: P = [r.hip[0] - r.d * 1.2, r.hip[1]], hf: P = [r.hip[0] + r.d * 1.2, r.hip[1]];
  leg(g, hb, r.footB, dark(pants, 0.15), w); boot(g, r.footB, r.d, dark(boots, 0.12));
  leg(g, hf, r.footF, pants, w); boot(g, r.footF, r.d, boots);
}
function arm(g: CanvasRenderingContext2D, sh: P, hand: P, sleeve: string, glove: string, w = 1.25) {
  const ex = (sh[0] + hand[0]) / 2, ey = (sh[1] + hand[1]) / 2 + 0.5;
  capsule(g, sh[0], sh[1], ex, ey, w * 1.15, w, sleeve);
  capsule(g, ex, ey, hand[0], hand[1], w, w * 0.9, sleeve);
  ellipse(g, hand[0], hand[1], 1.1, 1.1, glove);
}
function pauldron(g: CanvasRenderingContext2D, s: P, d: number, c: string, size = 2.2) {
  g.beginPath(); g.ellipse(s[0], s[1] - 0.3, size, size * 0.8, d * -0.3, Math.PI, Math.PI * 2.1); g.closePath();
  litRound(g, c, s[0], s[1] - 0.6, size);
}

// ======================================================================== class parts
// ---- Ashknight: plate, tabard, great helm with a glowing visor and a plume, a longsword
registerHeroPart("legs", "plate", (g, r, L) => legs(g, r, L.pal.mainD, L.pal.metal, 1.45));
registerHeroPart("torso", "plate", (g, r, L) => {
  const { chest: c, hip: h, d } = r, p = L.pal;
  poly(g, [c[0] - 3.6, c[1] - 0.6, c[0] + 3.6, c[1] - 0.6, h[0] + 3.1, h[1] + 0.2, h[0] - 3.1, h[1] + 0.2], p.main); // breastplate
  if (!r.back) {
    poly(g, [c[0] - 1.9 + d * 0.4, c[1] + 1.2, c[0] + 1.9 + d * 0.4, c[1] + 1.2, h[0] + 1.8 + d * 0.4, h[1] + 3.2, h[0] + d * 0.4, h[1] + 4.2, h[0] - 1.8 + d * 0.4, h[1] + 3.2], p.trim); // tabard
    glint(g, c[0] - 2.4, c[1] + 0.2, c[0] - 1.6, c[1] + 2.6);
  }
  poly(g, [h[0] - 3.3, h[1] - 0.9, h[0] + 3.3, h[1] - 0.9, h[0] + 3.3, h[1] + 0.5, h[0] - 3.3, h[1] + 0.5], p.leather, true); // belt
  if (!r.back) { g.beginPath(); g.arc(h[0] + d * 0.4, h[1] - 0.2, 0.7, 0, Math.PI * 2); solid(g, p.gem); }
});
registerHeroPart("arms", "plate", (g, r, L, side) => {
  const f = side === "f", sh = f ? r.shF : r.shB, hand = f ? r.handF : r.handB;
  arm(g, sh, hand, f ? L.pal.metal : dark(L.pal.metal, 0.2), L.pal.mainD, 1.3);
  pauldron(g, sh, f ? r.d : -r.d, f ? L.pal.main : dark(L.pal.main, 0.15), 2.4);
});
registerHeroPart("headgear", "greathelm", (g, r, L) => {
  // an open-faced bascinet: dome, brow band, cheek guards, nose guard and a plume (the face stays visible)
  const { head: [hx, hy], d } = r, R = r.headR + 0.45, p = L.pal;
  g.beginPath();
  if (r.back) g.ellipse(hx, hy, R, R * 1.05, 0, 0, Math.PI * 2);
  else {
    g.moveTo(hx - R, hy + R * 0.9);
    g.lineTo(hx - R * 1.02, hy - R * 0.2);
    g.quadraticCurveTo(hx - R, hy - R * 1.15, hx, hy - R * 1.1);
    g.quadraticCurveTo(hx + R, hy - R * 1.15, hx + R * 1.02, hy - R * 0.2);
    g.lineTo(hx + R, hy + R * 0.9);
    // face opening (towards the facing side)
    const fx = hx + d * 1.4;
    g.lineTo(fx + 2.3, hy + R * 0.9); g.lineTo(fx + 2.3, hy - 0.9); g.quadraticCurveTo(fx, hy - 1.7, fx - 2.3, hy - 0.9); g.lineTo(fx - 2.3, hy + R * 0.9);
    g.closePath();
  }
  litRound(g, p.main, hx, hy - 0.6, R);
  if (!r.back) {
    stroke(g, [hx - R * 0.98, hy - 0.5, hx + d * 1.4 - 2.3 * d, hy - 0.9], dark(p.main, 0.25), 0.6, false);
    g.beginPath(); g.rect(hx + d * 1.4 - 0.35, hy - 1.4, 0.7, 2.6); litRound(g, p.metal, hx + d * 1.4, hy - 0.4, 1); // nose guard
    glint(g, hx - R * 0.55, hy - R * 0.55, hx - R * 0.1, hy - R * 0.85);
    g.beginPath(); g.arc(hx - d * 1.4, hy - R * 0.35, 0.5, 0, Math.PI * 2); solid(g, p.trim); // rivet
  }
  // plume in the trim colour, swaying when moving
  const sway = r.moving ? -d * 1.2 + Math.sin(r.phase) * 0.3 : Math.sin(r.t * 1.7) * 0.3;
  blob(g, [hx, hy - R - 0.2, hx - d * 1.5 + sway, hy - R - 2.6, hx - d * 4.2 + sway * 1.6, hy - R - 1.6, hx - d * 5 + sway * 2, hy - R + 1.4, hx - d * 2.4, hy - R + 0.4], p.trim);
});
registerHeroPart("weapon", "sword", (g, r, L) => {
  const st = L.weaponStyle, p = L.pal;
  const k = r.swingK, a0 = k > 0 ? (k > 0.5 ? r.aim - 1.4 + (1 - k) * 3 : r.aim + 0.5) : -1.15;
  const ang = r.d < 0 && k <= 0 ? Math.PI - a0 : k > 0 ? a0 : a0;
  const [hx, hy] = r.handF, dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
  const len = st === "crystal" ? 12 : st === "royal" ? 10.5 : 10, w = st === "royal" ? 1.25 : 0.95;
  const blade = st ? p.blade : "#d8deea";
  const tipx = hx + dx * len, tipy = hy + dy * len;
  if (st === "flame" || st === "void" || st === "crystal") glow(g, hx + dx * len * 0.55, hy + dy * len * 0.55, len * 0.7, (L.weaponGlow ?? [p.gem])[0], 0.45);
  if (st === "void") {
    // a scythe: a long haft with a curved blade at the end
    stroke(g, [hx - dx * 2, hy - dy * 2, tipx, tipy], p.wood, 0.9);
    blob(g, [tipx, tipy, tipx + nx * 5 - dx * 1, tipy + ny * 5 - dy * 1, tipx + nx * 6.5 - dx * 3.5, tipy + ny * 6.5 - dy * 3.5, tipx + nx * 3 - dx * 1.2, tipy + ny * 3 - dy * 1.2], blade);
  } else {
    poly(g, [hx + nx * w, hy + ny * w, tipx - dx * 2 + nx * w * 0.8, tipy - dy * 2 + ny * w * 0.8, tipx, tipy, tipx - dx * 2 - nx * w * 0.8, tipy - dy * 2 - ny * w * 0.8, hx - nx * w, hy - ny * w], blade, true, 0.5, 0.3);
    glint(g, hx + dx * 1.5 + nx * 0.3, hy + dy * 1.5 + ny * 0.3, tipx - dx * 2.5 + nx * 0.3, tipy - dy * 2.5 + ny * 0.3, 0.8, 0.35);
    if (st === "bone") ellipse(g, tipx, tipy, 1.5, 1.5, blade);
  }
  // crossguard, grip and pommel
  stroke(g, [hx + nx * 2.2, hy + ny * 2.2, hx - nx * 2.2, hy - ny * 2.2], st ? p.wood : "#b38b16", 0.9);
  stroke(g, [hx, hy, hx - dx * 2, hy - dy * 2], p.leather, 0.8);
  g.beginPath(); g.arc(hx - dx * 2.4, hy - dy * 2.4, 0.75, 0, Math.PI * 2); litRound(g, p.gem, hx - dx * 2.4, hy - dy * 2.4, 0.75, false);
  if (st === "flame" && !isFlat()) for (let i = 0; i < 3; i++) { const q = 3 + i * 3 + Math.sin(r.t * 13 + i) * 0.8; glow(g, hx + dx * q, hy + dy * q - 0.8, 2.2, (L.weaponGlow ?? ["#ffd23f"])[i % 2], 0.7); }
  if (k > 0.05 && !isFlat()) {
    // a bright arc smear behind the swing
    g.globalAlpha *= k * 0.55; g.strokeStyle = st ? (L.weaponGlow?.[0] ?? light(blade, 0.4)) : "#ffffff"; g.lineWidth = 2.2; g.lineCap = "round";
    g.beginPath(); g.arc(r.shF[0], r.shF[1] + 1, len * 0.9, ang - 1.1 * r.d, ang, r.d < 0); g.stroke();
    g.globalAlpha /= k * 0.55; g.lineCap = "butt";
  }
});

// ---- Gloomstalker: leather and a deep hood with glowing eyes, a scarf, a recurve bow and a quiver
registerHeroPart("legs", "leather", (g, r, L) => legs(g, r, dark(L.pal.leather, 0.35), L.pal.mainD));
registerHeroPart("torso", "leather", (g, r, L) => {
  const { chest: c, hip: h, d } = r, p = L.pal;
  poly(g, [c[0] - 3.1, c[1] - 0.8, c[0] + 3.1, c[1] - 0.8, h[0] + 3.4, h[1] + 1.8, h[0] - 3.4, h[1] + 1.8], p.main); // jerkin
  if (!r.back) {
    stroke(g, [c[0] - d * 2.6, c[1] - 0.3, h[0] + d * 2.8, h[1] - 0.2], p.leather, 1.1); // quiver strap
    poly(g, [h[0] - 3.4, h[1] - 0.6, h[0] + 3.4, h[1] - 0.6, h[0] + 3.4, h[1] + 0.6, h[0] - 3.4, h[1] + 0.6], dark(p.leather, 0.2));
    blob(g, [c[0] - 3, c[1] - 1, c[0] + 3, c[1] - 1, c[0] + 2.6 + d, c[1] + 1.2, c[0] + d * 3.4, c[1] + 3.4, c[0] - 2.4, c[1] + 1.3], p.trim); // scarf
  }
});
registerHeroPart("arms", "leather", (g, r, L, side) => {
  const f = side === "f";
  arm(g, f ? r.shF : r.shB, f ? r.handF : r.handB, f ? p2(L).sleeve : dark(p2(L).sleeve, 0.2), L.pal.leather, 1.15);
});
const p2 = (L: HeroLook) => ({ sleeve: mix(L.pal.main, L.pal.mainD, 0.4) });
registerHeroPart("headgear", "hood", (g, r, L) => {
  const { head: [hx, hy], d } = r, R = r.headR + 0.8, p = L.pal;
  // a deep cowl with a point at the back and an opening for the face
  const pts = [hx - d * 0.2, hy - R - 0.4, hx + d * R * 0.95, hy - R * 0.3, hx + d * R * 0.9, hy + R * 1.0, hx - d * R * 0.9, hy + R * 1.1, hx - d * (R + 1.6), hy - R * 0.1, hx - d * (R + 0.8), hy - R * 0.9];
  const n = pts.length / 2;
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = i % n, b = (i + 1) % n, mx = (pts[a * 2] + pts[b * 2]) / 2, my = (pts[a * 2 + 1] + pts[b * 2 + 1]) / 2;
    if (i === 0) g.moveTo(mx, my); else g.quadraticCurveTo(pts[a * 2], pts[a * 2 + 1], mx, my);
  }
  g.closePath();
  const fx = hx + d * 1.3, fy = hy + 0.9;
  if (!r.back) { g.moveTo(fx + 2.6, fy); g.ellipse(fx, fy, 2.6, 2.9, 0, 0, Math.PI * 2); }
  litFill(g, p.mainD, hx - R, hy - R, hx + R, hy + R, true, 0.32, 0.38, "evenodd");
  if (!r.back && !isFlat()) {
    // the hood's shadow falls across the top of the face
    const gr = g.createLinearGradient(0, fy - 2.9, 0, fy + 0.6);
    gr.addColorStop(0, "rgba(8,4,14,0.75)"); gr.addColorStop(1, "rgba(8,4,14,0)");
    g.fillStyle = gr; g.beginPath(); g.ellipse(fx, fy, 2.6, 2.9, 0, 0, Math.PI * 2); g.fill();
  }
});
registerHeroPart("back", "quiver", (g, r, L) => {
  const { chest: c, d } = r, p = L.pal, bx = c[0] - d * 2.4, by = c[1] + 1;
  for (let i = 0; i < 3; i++) stroke(g, [bx - d * (0.6 - i * 0.6), by - 2, bx - d * (1.4 - i * 0.6) , by - 6.3], "#d8cfb0", 0.35, false);
  for (let i = 0; i < 3; i++) poly(g, [bx - d * (1.4 - i * 0.6) - 0.5, by - 6.4, bx - d * (1.4 - i * 0.6) + 0.5, by - 6.4, bx - d * (1.4 - i * 0.6), by - 7.6], p.trim, false);
  poly(g, [bx - 1.5, by - 3, bx + 1.5, by - 2.4, bx + 1.1, by + 4, bx - 1.1, by + 3.6], p.leather);
});
registerHeroPart("weapon", "bow", (g, r, L) => {
  const st = L.weaponStyle, p = L.pal, [hx, hy] = r.handF, a = r.aim;
  const R = st === "royal" ? 6.6 : 6, wood = st ? p.blade : "#8a5a2a";
  const cx = hx - Math.cos(a) * 2.2, cy = hy - Math.sin(a) * 2.2;
  const e1: P = [cx + Math.cos(a - 1.15) * R, cy + Math.sin(a - 1.15) * R], e2: P = [cx + Math.cos(a + 1.15) * R, cy + Math.sin(a + 1.15) * R];
  if (st === "flame" || st === "crystal" || st === "void") glow(g, hx, hy, 7, (L.weaponGlow ?? [p.gem])[0], 0.4);
  // string first (behind the limbs), pulled back to the rear hand
  if (!isFlat()) { g.strokeStyle = "rgba(240,235,220,0.85)"; g.lineWidth = 0.3; g.beginPath(); g.moveTo(e1[0], e1[1]); g.lineTo(r.handB[0], r.handB[1]); g.lineTo(e2[0], e2[1]); g.stroke(); }
  g.lineCap = "round";
  g.beginPath(); g.arc(cx, cy, R, a - 1.15, a + 1.15);
  g.strokeStyle = isFlat() ? (g.fillStyle as string) : dark(wood, 0.6); g.lineWidth = 1.6; g.stroke();
  g.strokeStyle = isFlat() ? "#fff" : wood; g.lineWidth = 1; g.stroke();
  g.lineCap = "butt";
  for (const e of [e1, e2]) { g.beginPath(); g.arc(e[0], e[1], st === "crystal" ? 1 : 0.6, 0, Math.PI * 2); litRound(g, st ? p.gem : p.leather, e[0], e[1], 1, false); }
  ellipse(g, hx, hy, 1, 1, p.leather);
  // nocked arrow
  const ax = Math.cos(a), ay = Math.sin(a);
  stroke(g, [r.handB[0], r.handB[1], hx + ax * 2.5, hy + ay * 2.5], "#d8cfb0", 0.35, false);
  poly(g, [hx + ax * 3.6, hy + ay * 3.6, hx + ax * 2.3 - ay * 0.7, hy + ay * 2.3 + ax * 0.7, hx + ax * 2.3 + ay * 0.7, hy + ay * 2.3 - ax * 0.7], "#cfd6e6", false);
  if (st === "flame" && !isFlat()) glow(g, hx + ax * 3.6, hy + ay * 3.6, 2.5, (L.weaponGlow ?? ["#ffd23f"])[0], 0.9);
});

// ---- Stormcaller: long robe with a gold-trimmed hem, a wide-brimmed pointed hat, white beard, a staff with an orb
registerHeroPart("legs", "robe", (g, r, L) => {
  const { hip: h, d } = r, p = L.pal;
  boot(g, r.footB, d, dark(p.leather, 0.2)); boot(g, r.footF, d, p.leather);
  const sw = r.moving ? Math.sin(r.phase) * 0.8 : 0;
  poly(g, [h[0] - 3.2, h[1] - 1, h[0] + 3.2, h[1] - 1, h[0] + 4.1 + sw, r.y - 1.6, h[0] - 4.1 + sw, r.y - 1.6], p.mainD);
  stroke(g, [h[0] - 4.1 + sw, r.y - 1.9, h[0] + 4.1 + sw, r.y - 1.9], p.trim, 0.7, false);
});
registerHeroPart("torso", "robe", (g, r, L) => {
  const { chest: c, hip: h, d } = r, p = L.pal;
  poly(g, [c[0] - 3, c[1] - 0.8, c[0] + 3, c[1] - 0.8, h[0] + 3.3, h[1] + 0.6, h[0] - 3.3, h[1] + 0.6], p.main);
  if (!r.back) {
    stroke(g, [c[0] + d * 0.4, c[1] - 0.5, h[0] + d * 0.4, h[1] + 0.4], p.trim, 0.6, false);
    poly(g, [h[0] - 3.3, h[1] - 0.8, h[0] + 3.3, h[1] - 0.8, h[0] + 3.3, h[1] + 0.5, h[0] - 3.3, h[1] + 0.5], p.trimD);
    g.beginPath(); g.arc(c[0] + d * 0.4, c[1] + 0.6, 0.8, 0, Math.PI * 2); litRound(g, p.gem, c[0] + d * 0.4, c[1] + 0.6, 0.8, false);
  }
});
registerHeroPart("arms", "robe", (g, r, L, side) => {
  const f = side === "f", sh = f ? r.shF : r.shB, hand = f ? r.handF : r.handB, c = f ? L.pal.main : dark(L.pal.main, 0.2);
  capsule(g, sh[0], sh[1], hand[0], hand[1] - 0.6, 1.25, 1.75, c); // wide sleeve
  ellipse(g, hand[0], hand[1], 0.95, 0.95, L.pal.skin);
});
registerHeroPart("headgear", "wizardhat", (g, r, L) => {
  const { head: [hx, hy], d } = r, p = L.pal;
  const sway = r.moving ? -d * 1.4 : Math.sin(r.t * 1.3) * 0.5;
  g.beginPath(); g.ellipse(hx, hy - 1.6, 5.8, 1.6, 0, 0, Math.PI * 2); litRound(g, p.mainD, hx, hy - 1.6, 5.8); // brim
  blob(g, [hx - 3.2, hy - 1.8, hx - 1.8, hy - 6, hx - d * 0.5 + sway, hy - 9.6, hx - d * 2.5 + sway * 1.6, hy - 10.8, hx + 0.8 + sway * 0.5, hy - 7, hx + 3.2, hy - 1.8], p.main);
  stroke(g, [hx - 3.1, hy - 2.4, hx + 3.1, hy - 2.4], p.trim, 0.8, false); // band
  g.beginPath(); g.arc(hx + d * 1.2, hy - 2.4, 0.6, 0, Math.PI * 2); litRound(g, p.gem, hx + d * 1.2, hy - 2.4, 0.6, false);
  r.top = Math.min(r.top, hy - 10.8);
});
registerHeroPart("weapon", "staff", (g, r, L) => {
  const st = L.weaponStyle, p = L.pal, [hx, hy] = r.handF, d = r.d;
  const topX = hx + d * 0.6, topY = r.head[1] - 6, botX = hx - d * 0.4, botY = r.y + 0.2;
  stroke(g, [botX, botY, topX, topY], st ? p.wood : "#7a4a2a", 0.85);
  const gc = st ? p.gem : "#7ad8ff", gl = (L.weaponGlow ?? [gc])[0];
  const pulse = 0.75 + 0.25 * Math.sin(r.t * 4);
  glow(g, topX, topY - 1.4, 6, gl, 0.6 * pulse);
  if (st === "crystal") poly(g, [topX, topY - 4.6, topX + 1.4, topY - 1.6, topX, topY + 0.4, topX - 1.4, topY - 1.6], p.blade, true, 0.6, 0.25);
  else if (st === "royal") { stroke(g, [topX - 1.6, topY, topX - 1.6, topY - 2.6, topX, topY - 1.4, topX + 1.6, topY - 2.6, topX + 1.6, topY], p.blade, 0.6); ellipse(g, topX, topY - 2.2, 0.9, 0.9, gc); }
  else if (st === "bone") { ellipse(g, topX, topY - 1.5, 1.7, 1.5, p.blade); if (!isFlat()) { g.fillStyle = "#140c1c"; g.fillRect(topX - 1, topY - 1.8, 0.6, 0.6); g.fillRect(topX + 0.4, topY - 1.8, 0.6, 0.6); } }
  else {
    // a forked head cradling a glowing orb
    stroke(g, [topX - 1.6, topY - 2.8, topX - 1.2, topY + 0.2, topX, topY + 0.8, topX + 1.2, topY + 0.2, topX + 1.6, topY - 2.8], st ? p.wood : "#5a3a1a", 0.5);
    ellipse(g, topX, topY - 1.4, 1.35, 1.35, st === "flame" ? "#ff8a1f" : gc);
    if (!isFlat()) { g.globalAlpha *= 0.9; g.fillStyle = "#ffffff"; g.beginPath(); g.arc(topX - 0.4, topY - 1.9, 0.4, 0, Math.PI * 2); g.fill(); g.globalAlpha /= 0.9; }
  }
  ellipse(g, hx, hy, 0.95, 0.95, p.skin);
});

// ---- Bonewright: work leathers and an apron, a cap with brass goggles, a bushy beard, a big pack of bone pipes, a wrench
registerHeroPart("legs", "work", (g, r, L) => legs(g, r, L.pal.mainD, dark(L.pal.leather, 0.25), 1.5));
registerHeroPart("torso", "apron", (g, r, L) => {
  const { chest: c, hip: h, d } = r, p = L.pal;
  poly(g, [c[0] - 3.4, c[1] - 0.6, c[0] + 3.4, c[1] - 0.6, h[0] + 3.6, h[1] + 0.8, h[0] - 3.6, h[1] + 0.8], p.main);
  if (!r.back) {
    poly(g, [c[0] - 1.9 + d * 0.5, c[1] + 0.6, c[0] + 1.9 + d * 0.5, c[1] + 0.6, h[0] + 2.6 + d * 0.5, h[1] + 3.4, h[0] - 2.6 + d * 0.5, h[1] + 3.4], p.leather); // apron
    stroke(g, [h[0] - 1.6 + d * 0.5, h[1] + 0.6, h[0] + 1.6 + d * 0.5, h[1] + 0.6], p.trim, 0.5, false); // pocket stitch
    for (const o of [-0.8, 0.8]) { g.beginPath(); g.arc(h[0] + d * 0.5 + o, h[1] + 1.6, 0.35, 0, Math.PI * 2); solid(g, p.metal); }
  }
});
registerHeroPart("arms", "work", (g, r, L, side) => {
  const f = side === "f";
  arm(g, f ? r.shF : r.shB, f ? r.handF : r.handB, f ? L.pal.main : dark(L.pal.main, 0.2), L.pal.leather, 1.35);
});
registerHeroPart("headgear", "goggles", (g, r, L) => {
  // a leather work cap with brass goggles pushed up on it
  const { head: [hx, hy], d } = r, p = L.pal, R = r.headR, top = hy - 1.3;
  g.beginPath(); g.ellipse(hx, top, R + 0.35, R * 0.95, 0, Math.PI, Math.PI * 2); g.closePath();
  litRound(g, p.leather, hx, top - 1, R);
  g.beginPath(); g.ellipse(hx + d * 1.6, top + 0.1, 3.1, 0.75, d * 0.1, 0, Math.PI * 2); solid(g, dark(p.leather, 0.3)); // brim
  if (!r.back) {
    stroke(g, [hx - R, top - 1.2, hx + R, top - 1.2], dark(p.leather, 0.45), 0.7, false);
    for (const o of [0.1, 2.4]) {
      const ex = hx + d * o, ey = top - 1.3;
      g.beginPath(); g.arc(ex, ey, 1.15, 0, Math.PI * 2); litRound(g, p.metal, ex, ey, 1.15);
      g.beginPath(); g.arc(ex, ey, 0.68, 0, Math.PI * 2); solid(g, p.gem);
      if (!isFlat()) glow(g, ex, ey, 1.9, p.gem, 0.4);
    }
  }
});
registerHeroPart("back", "bonepack", (g, r, L) => {
  const { chest: c, d } = r, p = L.pal, bx = c[0] - d * 2.8, by = c[1] + 1.2;
  for (let i = 0; i < 3; i++) { const x = bx - d * (1.2 - i * 1.1), top = by - 5 - (i % 2) * 1.4; stroke(g, [x, by - 2, x, top], p.trim, 0.8); ellipse(g, x, top, 0.75, 0.6, p.trim); }
  blob(g, [bx - 2.4, by - 2.6, bx + 2.4, by - 2.8, bx + 2.6, by + 3.4, bx - 2.6, by + 3.6], p.leather);
  stroke(g, [bx - 2.2, by + 0.4, bx + 2.2, by + 0.4], p.metal, 0.5, false);
});
registerHeroPart("weapon", "wrench", (g, r, L) => {
  const st = L.weaponStyle, p = L.pal, [hx, hy] = r.handF, d = r.d;
  const k = r.swingK, a = (k > 0 ? -1.9 + (1 - k) * 2.2 : -1.35) ;
  const ang = d < 0 ? Math.PI - a : a, dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
  const shaft = st ? p.wood : "#8d93ab", head = st ? p.blade : "#c9ced8";
  const tx = hx + dx * 7, ty = hy + dy * 7;
  if (st === "flame" || st === "crystal" || st === "void") glow(g, tx, ty, 5, (L.weaponGlow ?? [p.gem])[0], 0.5);
  stroke(g, [hx - dx * 1.5, hy - dy * 1.5, tx, ty], shaft, 1);
  // open-jaw wrench head
  poly(g, [tx - nx * 2.2, ty - ny * 2.2, tx + dx * 2.6 - nx * 2.2, ty + dy * 2.6 - ny * 2.2, tx + dx * 2.6 - nx * 0.7, ty + dy * 2.6 - ny * 0.7, tx + dx * 1 - nx * 0.6, ty + dy * 1 - ny * 0.6,
    tx + dx * 1 + nx * 0.6, ty + dy * 1 + ny * 0.6, tx + dx * 2.6 + nx * 0.7, ty + dy * 2.6 + ny * 0.7, tx + dx * 2.6 + nx * 2.2, ty + dy * 2.6 + ny * 2.2, tx + nx * 2.2, ty + ny * 2.2], head, true, 0.5, 0.35);
  if (st) { g.beginPath(); g.arc(tx, ty, 0.6, 0, Math.PI * 2); solid(g, p.gem); }
  ellipse(g, hx, hy, 1.1, 1.1, p.leather);
});

// ======================================================================== cosmetic layers
registerHeroPart("cape", "cape", (g, r, L) => {
  if (!L.cape) return;
  const [c1, c2] = L.cape, { chest: c, d, y } = r;
  const flow = r.moving ? -d * (2.4 + Math.sin(r.phase * 2) * 0.5) : Math.sin(r.t * 1.5) * 0.5;
  const w = r.back ? 4 : 3.4;
  blob(g, [c[0] - w, c[1] - 0.8, c[0] + w, c[1] - 0.8, c[0] + w + 1 + flow * 0.6, y - 4, c[0] + w + 0.6 + flow, y - 0.8, c[0] + flow * 1.1, y - 0.2, c[0] - w - 0.6 + flow, y - 0.8, c[0] - w - 1 + flow * 0.6, y - 4], r.back ? c1 : c2);
  if (r.back && !isFlat()) { g.strokeStyle = rgba(dark(c1, 0.5), 0.6); g.lineWidth = 0.4; for (const o of [-1.6, 1.6]) { g.beginPath(); g.moveTo(c[0] + o, c[1] + 1); g.quadraticCurveTo(c[0] + o * 1.4 + flow * 0.5, y - 5, c[0] + o * 1.6 + flow, y - 1.4); g.stroke(); } }
});
registerHeroPart("wings", "wings", (g, r, L) => {
  const w = L.wing; if (!w) return;
  const cx = r.chest[0] - r.d * (r.back ? 0 : 0.8), cy = r.chest[1] + 0.4;
  const flap = Math.sin(r.t * (r.moving ? 9 : 2.6) + (r.x * 0.01)) * (r.moving ? 0.28 : 0.12);
  if (w.glow && !isFlat()) glow(g, cx, cy - 2, 13, w.glow[0], 0.28);
  for (const side of [-1, 1]) wing(g, w, cx, cy, side, flap, r.t);
});
/** One wing (side -1 left, 1 right), rooted at (cx, cy). */
function wing(g: CanvasRenderingContext2D, w: WingLook, cx: number, cy: number, s: number, flap: number, t: number) {
  g.save(); g.translate(cx + s * 1.2, cy); g.rotate(s * (-0.15 + flap)); g.scale(s * 1.35, 1.35);
  switch (w.shape) {
    case "feather":
      for (let i = 4; i >= 0; i--) { const a = -0.9 + i * 0.32, L = 9 - i * 0.9; g.save(); g.rotate(a); ellipse(g, L * 0.5, 0, L * 0.55, 1.4, i % 2 ? w.x : w.X); g.restore(); }
      blob(g, [0, -1.5, 4, -5, 9, -8.5, 7, -3, 3, 1.2], w.X);
      glint(g, 1.5, -2.6, 6.5, -7, 0.6, 0.4);
      break;
    case "membrane":
      blob(g, [0, -1, 5, -7, 10, -8, 9, -3, 11, 1, 7, 0.4, 5, 3.4, 3, 0.8, 0, 1.4], w.X);
      stroke(g, [0, -1, 5, -7, 10, -8], w.U, 0.6, false);
      stroke(g, [5, -7, 9, -3], w.x, 0.35, false); stroke(g, [5, -7, 7, 0.4], w.x, 0.35, false); stroke(g, [5, -7, 5, 3.4], w.x, 0.35, false);
      break;
    case "flame": {
      const f = (k: number) => Math.sin(t * 11 + k) * 0.8;
      if (!isFlat()) glow(g, 5, -3, 7, w.U, 0.5);
      blob(g, [0, 0, 3, -5 + f(1), 6 + f(2), -10, 7.5, -5, 11 + f(3), -6, 8, -1, 9 + f(4), 2, 3, 1.6], w.x);
      blob(g, [0.6, -0.4, 3.4, -4, 5.6, -7 + f(5), 6.4, -3, 8.4, -3 + f(6), 4.6, 0.6], w.X);
      blob(g, [1.4, -0.8, 3.6, -2.8, 4.4, -4.8, 5.2, -1.8], w.U, false);
      break;
    }
    case "shards":
      for (let i = 0; i < 4; i++) {
        const bob = Math.sin(t * 2.5 + i * 1.7) * 0.8, x = 2 + i * 2.3, y = -2 - i * 1.6 + bob;
        poly(g, [x, y - 2.4, x + 0.9, y, x, y + 1.4, x - 0.9, y], i % 2 ? w.x : w.X);
        if (!isFlat()) glow(g, x, y, 2.4, w.U, 0.5);
      }
      break;
    case "crystal":
      poly(g, [0, 0, 3, -6, 6.5, -9.5, 7, -5, 10, -4, 6.5, -1.4, 7.5, 2.4, 3, 1.2], w.X, true, 0.6, 0.2);
      stroke(g, [0.5, -0.4, 6.5, -9.5], w.U, 0.35, false); stroke(g, [3, -1, 10, -4], w.U, 0.3, false);
      break;
  }
  g.restore();
}
const ADORN: Record<string, PartFn> = {
  spikes(g, r, L) {
    for (const s of [r.shF, r.shB]) for (const o of [-1, 0, 1]) poly(g, [s[0] + o * 1.2 - 0.6, s[1] - 1.6, s[0] + o * 1.2 + 0.6, s[1] - 1.6, s[0] + o * 1.6, s[1] - 4 + Math.abs(o) * 0.8], L.adornX ?? "#2b2b3a");
    const [hx, hy] = r.head;
    poly(g, [hx - 0.8, hy - r.headR, hx + 0.8, hy - r.headR, hx, hy - r.headR - 3.6], L.adornU ?? "#c06aff");
  },
  crown(g, r, L) {
    const [hx, hy] = r.head, y0 = hy - r.headR + 0.2, c = L.adornX ?? "#ffd23f";
    poly(g, [hx - 3, y0, hx - 3, y0 - 2.6, hx - 1.6, y0 - 1.4, hx, y0 - 3.2, hx + 1.6, y0 - 1.4, hx + 3, y0 - 2.6, hx + 3, y0], c, true, 0.55, 0.3);
    g.beginPath(); g.arc(hx, y0 - 1, 0.6, 0, Math.PI * 2); solid(g, L.adornU ?? "#ff3b6b");
    for (const s of [r.shF, r.shB]) pauldron(g, s, r.d, c, 2.3);
  },
  ice(g, r, L) {
    const c = L.adornX ?? "#9be0ff", u = L.adornU ?? "#ffffff";
    for (const s of [r.shF, r.shB]) { poly(g, [s[0] - 1, s[1] - 1, s[0] + 1, s[1] - 1, s[0] + 0.3, s[1] - 4.4], c, true, 0.6, 0.2); poly(g, [s[0] + 0.6, s[1] - 1, s[0] + 2, s[1] - 0.6, s[0] + 2.4, s[1] - 3], u, true, 0.6, 0.2); }
    const [hx, hy] = r.head; poly(g, [hx - 1, hy - r.headR, hx + 1, hy - r.headR, hx, hy - r.headR - 3.4], c, true, 0.6, 0.2);
  },
  horns(g, r, L) {
    const [hx, hy] = r.head, c = L.adornX ?? "#3a0a14", tip = L.adornU ?? "#ff5a3a";
    for (const s of [-1, 1]) {
      const bx = hx + s * 2.6, by = hy - 2.2;
      g.beginPath(); g.moveTo(bx - s * 0.9, by + 0.8); g.quadraticCurveTo(bx + s * 4.2, by - 0.6, bx + s * 3.6, by - 5.2); g.quadraticCurveTo(bx + s * 2.6, by - 1.6, bx + s * 0.8, by - 0.6); g.closePath();
      if (isFlat()) solid(g, c); else { const gr = g.createLinearGradient(bx, by, bx + s * 3.6, by - 5.2); gr.addColorStop(0, light(c, 0.15)); gr.addColorStop(0.7, c); gr.addColorStop(1, tip); g.fillStyle = gr; g.fill(); g.strokeStyle = dark(c, 0.6); g.lineWidth = OUT; g.stroke(); }
    }
  },
  antlers(g, r, L) {
    const [hx, hy] = r.head, c = L.adornX ?? "#8a6a3a";
    for (const s of [-1, 1]) {
      const bx = hx + s * 1.8, by = hy - r.headR + 0.5;
      stroke(g, [bx, by, bx + s * 1.6, by - 3, bx + s * 1.2, by - 6], c, 0.7);
      stroke(g, [bx + s * 1.5, by - 2.6, bx + s * 3.6, by - 4.2], c, 0.55); stroke(g, [bx + s * 1.3, by - 4.6, bx + s * 2.8, by - 6.4], c, 0.5);
    }
    for (const sh of [r.shF, r.shB]) { blob(g, [sh[0] - 1.8, sh[1], sh[0], sh[1] - 2, sh[0] + 1.8, sh[1], sh[0], sh[1] + 0.8], L.adornU ?? "#7ad06a"); }
  },
  skulls(g, r, L) {
    const c = L.adornX ?? "#f2ead3", u = L.adornU ?? "#7dff9a";
    for (const s of [r.shF, r.shB]) {
      ellipse(g, s[0], s[1] - 1, 1.7, 1.5, c);
      if (!isFlat()) { g.fillStyle = "#140c1c"; g.fillRect(s[0] - 0.9, s[1] - 1.3, 0.6, 0.6); g.fillRect(s[0] + 0.3, s[1] - 1.3, 0.6, 0.6); glow(g, s[0], s[1] - 1, 2, u, 0.35); }
    }
    const [hx, hy] = r.head;
    for (const o of [-1.8, 0, 1.8]) ellipse(g, hx + o, hy - r.headR - 0.2 - (o === 0 ? 0.6 : 0), 0.9, 0.85, c);
  },
};
for (const [id, f] of Object.entries(ADORN)) registerHeroPart("adorn", id, f);

// ======================================================================== class defaults
const BASE_PAL: Record<string, HeroPalette> = {
  ashknight: { skin: "#e8b796", hair: "#5a3a2a", eye: "#ff8a1f", main: "#9aa0b8", mainD: "#565b74", trim: "#c4473a", trimD: "#8c2a35", metal: "#b8bfd0", leather: "#5a4656", wood: "#7a4a2a", gem: "#ffb347", blade: "#d8deea" },
  gloomstalker: { skin: "#d9a882", hair: "#3a2a22", eye: "#7dff9a", main: "#447a4f", mainD: "#2f5a3a", trim: "#8c2a35", trimD: "#5a1420", metal: "#8d93ab", leather: "#8a5a32", wood: "#8a5a2a", gem: "#7dff9a", blade: "#cfd6e6" },
  stormcaller: { skin: "#e8c0a0", hair: "#e8eef8", eye: "#7ad8ff", main: "#4f7ad0", mainD: "#2c4a8a", trim: "#ffd23f", trimD: "#b38b16", metal: "#c9ced8", leather: "#5a4030", wood: "#7a4a2a", gem: "#7ad8ff", blade: "#cfe8ff" },
  bonewright: { skin: "#d9a882", hair: "#b8642a", eye: "#7dff9a", main: "#5a4656", mainD: "#3b2d3a", trim: "#e8dcb0", trimD: "#a89a78", metal: "#c9a23a", leather: "#7a4a2a", wood: "#7a4a2a", gem: "#7dff9a", blade: "#e8dcb0" },
};
const BASE_PARTS: Record<string, Partial<Record<HeroSlot, string>>> = {
  ashknight: { legs: "plate", torso: "plate", arms: "plate", headgear: "greathelm", weapon: "sword" },
  gloomstalker: { legs: "leather", torso: "leather", arms: "leather", headgear: "hood", back: "quiver", weapon: "bow" },
  stormcaller: { legs: "robe", torso: "robe", arms: "robe", headgear: "wizardhat", weapon: "staff" },
  bonewright: { legs: "work", torso: "apron", arms: "work", headgear: "goggles", back: "bonepack", weapon: "wrench" },
};
const BODY_PARTS: Partial<Record<HeroSlot, string>> = { hairBack: "body", head: "body", face: "body", beard: "body", hair: "body" };
/** class default build and height, used when a look has no body (kept in step with paint/body.ts DEFAULT_BODY) */
const DEFAULT_BUILD: Record<string, { build: string; height: string }> = {
  ashknight: { build: "broad", height: "medium" }, gloomstalker: { build: "slim", height: "tall" }, stormcaller: { build: "average", height: "medium" }, bonewright: { build: "stout", height: "short" },
};
/** A class's default look (a fresh copy, safe to change). */
export function classLook(cls: string): HeroLook {
  const c = BASE_PAL[cls] ? cls : "ashknight";
  return { cls: c, pal: { ...BASE_PAL[c] }, parts: { ...BODY_PARTS, ...BASE_PARTS[c], cape: "cape", wings: "wings" } };
}
