// The hero's own body, from the character builder's appearance: build and height (rig proportions),
// head shape, face (eyes, brows, expression, marks), beard, and hair (a back layer and a front layer).
// Registered as hero parts with id "body" in the hairBack, head, face, beard and hair slots.
import type { HeroLook, Rig } from "./hero";
import { registerHeroPart } from "./hero";
import { blob, capsule, dark, ellipse, glow, isFlat, light, litFill, litRound, mix, OUT, rgba, solid, stroke } from "./paint";

/**
 * Resolved appearance for drawing (the builder maps its saved Look to this: option ids plus colours).
 * Ids follow data/appearance.json; an unknown id draws the nearest plain option.
 */
export interface HeroBody {
  /** slim | average | athletic | broad | stout */
  build: string;
  /** short | medium | tall */
  height: string;
  /** oval | round | square | long | heart | angular */
  head: string;
  /** stern | gentle | sharp | weathered | youthful | hollow | proud | grim */
  face: string;
  skin: string;
  /** eye colours (left, right) and whether each glows */
  eyes: string; eyes2: string; eyeGlow?: boolean; eye2Glow?: boolean;
  /** none | straight | arched | thick | angled | split */
  brows: string;
  /** bald | shaved | cropped | swept | shoulder | long | braid | ponytail | topknot | mohawk | curls | locs */
  hair: string; hairColor: string;
  /** none | stubble | moustache | goatee | short | full | braided | mutton */
  beard: string;
  /** mark ids (scar-eye, scar-cheek, scar-lip, burn, freckles, warpaint, rune-brow, tribal-cheek, chin-lines, rift-veins) */
  marks: string[]; markColor: string;
}

/** Class starting bodies (match the builder's class defaults). */
export const DEFAULT_BODY: Record<string, HeroBody> = {
  ashknight: { build: "broad", height: "medium", head: "square", face: "stern", skin: "#d4a37a", eyes: "#5a3a22", eyes2: "#5a3a22", brows: "thick", hair: "cropped", hairColor: "#3e2a1e", beard: "short", marks: [], markColor: "#2a2a44" },
  gloomstalker: { build: "slim", height: "tall", head: "oval", face: "sharp", skin: "#eac3a6", eyes: "#3f7a45", eyes2: "#3f7a45", brows: "arched", hair: "ponytail", hairColor: "#8a3a22", beard: "none", marks: [], markColor: "#2a2a44" },
  stormcaller: { build: "average", height: "medium", head: "long", face: "proud", skin: "#b98a5e", eyes: "#3d6fb0", eyes2: "#3d6fb0", brows: "angled", hair: "long", hairColor: "#ece8e0", beard: "full", marks: [], markColor: "#2a2a44" },
  bonewright: { build: "stout", height: "short", head: "round", face: "weathered", skin: "#7d4f31", eyes: "#d08a1c", eyes2: "#d08a1c", brows: "straight", hair: "topknot", hairColor: "#1e1a1c", beard: "braided", marks: [], markColor: "#2a2a44" },
};

const B = (L: HeroLook) => L.body ?? DEFAULT_BODY[L.cls] ?? DEFAULT_BODY.ashknight;

// ---------------------------------------------------------------- head
function headPath(g: CanvasRenderingContext2D, r: Rig, shape: string) {
  const [x, y] = r.head, R = r.headR, d = r.d;
  g.beginPath();
  switch (shape) {
    case "round": g.ellipse(x, y, R * 1.03, R * 0.98, 0, 0, Math.PI * 2); break;
    case "long": g.ellipse(x, y + 0.2, R * 0.9, R * 1.1, 0, 0, Math.PI * 2); break;
    case "square": g.moveTo(x - R, y - R * 0.3); g.quadraticCurveTo(x - R, y - R, x, y - R); g.quadraticCurveTo(x + R, y - R, x + R, y - R * 0.3);
      g.lineTo(x + R * 0.95, y + R * 0.55); g.quadraticCurveTo(x + R * 0.85, y + R, x, y + R); g.quadraticCurveTo(x - R * 0.85, y + R, x - R * 0.95, y + R * 0.55); g.closePath(); break;
    case "heart": g.moveTo(x - R, y - R * 0.2); g.quadraticCurveTo(x - R, y - R * 1.02, x, y - R); g.quadraticCurveTo(x + R, y - R * 1.02, x + R, y - R * 0.2);
      g.quadraticCurveTo(x + R * 0.8, y + R * 0.7, x + d * 0.8, y + R * 1.02); g.quadraticCurveTo(x - R * 0.8, y + R * 0.7, x - R, y - R * 0.2); g.closePath(); break;
    case "angular": g.moveTo(x - R * 0.95, y - R * 0.35); g.quadraticCurveTo(x - R * 0.9, y - R, x, y - R); g.quadraticCurveTo(x + R * 0.9, y - R, x + R * 0.95, y - R * 0.35);
      g.lineTo(x + R * 0.9, y + R * 0.3); g.lineTo(x + d * 1.2 + R * 0.35, y + R); g.lineTo(x + d * 1.2 - R * 0.35, y + R); g.lineTo(x - R * 0.9, y + R * 0.3); g.closePath(); break;
    default: g.ellipse(x, y, R * 0.97, R * 1.02, 0, 0, Math.PI * 2);
  }
}
registerHeroPart("head", "body", (g, r, L) => {
  const b = B(L);
  // neck first, then the head with a warm cheek blush
  capsule(g, r.neck[0], r.neck[1] + 0.6, r.head[0], r.head[1] + 1.8, 1.25, 1.2, dark(b.skin, 0.12), false);
  headPath(g, r, b.head);
  litRound(g, b.skin, r.head[0], r.head[1], r.headR);
  if (!r.back && !isFlat()) {
    const cx = r.head[0] + r.d * 2.4, cy = r.head[1] + 1.4;
    g.fillStyle = rgba(mix(b.skin, "#e0504a", 0.6), 0.22); g.beginPath(); g.ellipse(cx, cy, 1.2, 0.7, 0, 0, Math.PI * 2); g.fill();
    // ear on the far side of the face
    ellipse(g, r.head[0] - r.d * (r.headR * 0.82), r.head[1] + 0.4, 0.8, 1.15, dark(b.skin, 0.06));
  }
});

// ---------------------------------------------------------------- face
const eyePos = (r: Rig) => { const cx = r.head[0] + r.d * 1.3, cy = r.head[1] + 0.35; return [[cx - 1.25 * (r.d > 0 ? 1 : 0.85), cy], [cx + 1.25 * (r.d > 0 ? 0.85 : 1), cy]] as const; };
registerHeroPart("face", "body", (g, r, L) => {
  if (r.back) return;
  const b = B(L), [[lx, ly], [rx, ry]] = eyePos(r), d = r.d;
  const big = b.face === "youthful" ? 1.15 : b.face === "sharp" ? 0.85 : 1;
  const skinD = dark(b.skin, 0.45);
  if (b.face === "hollow" && !isFlat()) for (const [x, y] of [[lx, ly], [rx, ry]]) { g.fillStyle = rgba(dark(b.skin, 0.6), 0.35); g.beginPath(); g.ellipse(x, y + 0.5, 0.9, 0.55, 0, 0, Math.PI * 2); g.fill(); }
  // eyes: white, iris, pupil and catchlight; glowing eyes are a bright coloured slit with a halo
  const eye = (x: number, y: number, c: string, gl?: boolean) => {
    if (gl) { glow(g, x, y, 2.4, c, 0.85); g.beginPath(); g.ellipse(x, y, 0.6 * big, 0.42 * big, 0, 0, Math.PI * 2); solid(g, light(c, 0.55)); return; }
    g.beginPath(); g.ellipse(x, y, 0.62 * big, 0.55 * big, 0, 0, Math.PI * 2); solid(g, "#f4efe6");
    g.beginPath(); g.ellipse(x + d * 0.12, y, 0.42 * big, 0.5 * big, 0, 0, Math.PI * 2); solid(g, c);
    g.beginPath(); g.arc(x + d * 0.14, y, 0.2 * big, 0, Math.PI * 2); solid(g, "#0c0810");
    if (!isFlat()) { g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x + d * 0.02 - 0.1, y - 0.2, 0.13, 0, Math.PI * 2); g.fill(); }
  };
  eye(lx, ly, b.eyes, b.eyeGlow); eye(rx, ry, b.eyes2 || b.eyes, b.eyes2 ? b.eye2Glow : b.eyeGlow);
  // brows: shape and tilt from the face preset
  const tilt = b.face === "stern" || b.face === "grim" ? 0.35 : b.face === "gentle" ? -0.25 : b.face === "sharp" ? 0.45 : b.face === "proud" ? 0.1 : 0;
  const lift = b.face === "gentle" || b.face === "proud" ? -0.2 : b.face === "stern" || b.face === "grim" ? 0.15 : 0;
  const bc = dark(b.hairColor, 0.15), bw = b.brows === "thick" ? 0.55 : 0.35;
  const brow = (x: number, y: number, inner: number) => {
    const y0 = y - 1.05 + lift;
    if (b.brows === "none") return;
    if (b.brows === "arched") { g.lineWidth = bw; g.strokeStyle = isFlat() ? "#fff" : bc; g.lineCap = "round"; g.beginPath(); g.moveTo(x - 0.7, y0 + 0.2); g.quadraticCurveTo(x, y0 - 0.45, x + 0.7, y0 + 0.2); g.stroke(); g.lineCap = "butt"; return; }
    const ti = b.brows === "angled" ? tilt + 0.3 : tilt;
    const yl = y0 + ti * inner * 0.7, yr = y0 - ti * inner * 0.7;
    if (b.brows === "split") { stroke(g, [x - 0.7, yl, x - 0.15, (yl + y0) / 2], bc, bw, false); stroke(g, [x + 0.2, (yr + y0) / 2, x + 0.7, yr], bc, bw, false); return; }
    stroke(g, [x - 0.7, yl, x + 0.7, yr], bc, bw, false);
  };
  // inner end is towards the nose: for the left eye that's +x
  brow(lx, ly, -1); brow(rx, ry, 1);
  // mouth
  const mx = r.head[0] + d * 1.5, my = r.head[1] + r.headR * 0.62;
  if (!isFlat()) {
    g.strokeStyle = skinD; g.lineWidth = 0.32; g.lineCap = "round"; g.beginPath();
    if (b.face === "grim") { g.moveTo(mx - 0.8, my + 0.2); g.quadraticCurveTo(mx, my - 0.25, mx + 0.8, my + 0.2); }
    else if (b.face === "gentle" || b.face === "youthful") { g.moveTo(mx - 0.75, my - 0.1); g.quadraticCurveTo(mx, my + 0.35, mx + 0.75, my - 0.1); }
    else { g.moveTo(mx - 0.7, my); g.lineTo(mx + 0.7, my); }
    g.stroke();
    if (b.face === "weathered") { g.globalAlpha *= 0.6; g.beginPath(); g.moveTo(lx - 1.1, ly - 0.2); g.lineTo(lx - 0.8, ly + 0.3); g.moveTo(mx + d * 1.2, my - 1.2); g.quadraticCurveTo(mx + d * 1.4, my - 0.4, mx + d * 1.1, my + 0.2); g.stroke(); g.globalAlpha /= 0.6; }
    g.lineCap = "butt";
  }
  for (const m of b.marks) mark(g, r, b, m);
});
function mark(g: CanvasRenderingContext2D, r: Rig, b: HeroBody, id: string) {
  if (isFlat()) return;
  const [[lx, ly], [rx, ry]] = eyePos(r), d = r.d, [hx, hy] = r.head, R = r.headR;
  const scar = mix(b.skin, "#c86a6a", 0.45), ink = b.markColor;
  const ln = (pts: number[], c: string, w = 0.3, a = 1) => { g.globalAlpha *= a; g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); g.globalAlpha /= a; g.lineCap = "butt"; };
  const ex = d > 0 ? rx : lx, ey = d > 0 ? ry : ly; // the eye nearer the viewer
  switch (id) {
    case "scar-eye": ln([ex - 0.4, ey - 1.8, ex + 0.5, ey + 1.6], scar, 0.35); break;
    case "scar-cheek": ln([hx + d * 2.2, hy + 0.9, hx + d * 3.1, hy + 2.4], scar, 0.35); break;
    case "scar-lip": ln([hx + d * 1.8, hy + R * 0.45, hx + d * 1.6, hy + R * 0.85], scar, 0.3); break;
    case "burn": g.fillStyle = rgba(mix(b.skin, "#8a3a2a", 0.5), 0.55); g.beginPath(); g.ellipse(hx - d * 0.6, hy + 1.2, 1.4, 1, 0.4, 0, Math.PI * 2); g.fill(); break;
    case "freckles": g.fillStyle = rgba(dark(b.skin, 0.4), 0.7); for (const [ox, oy] of [[-0.6, 1.3], [0.2, 1.6], [0.9, 1.2], [2, 1.4], [2.7, 1.1]]) { g.beginPath(); g.arc(hx + d * ox, hy + oy, 0.14, 0, Math.PI * 2); g.fill(); } break;
    case "warpaint": g.fillStyle = rgba(ink, 0.8); g.fillRect(Math.min(lx, rx) - 0.9, ly - 0.35, Math.abs(rx - lx) + 1.8, 0.7); break;
    case "rune-brow": ln([hx + d * 1.3, hy - 2.6, hx + d * 1.3, hy - 1.6, hx + d * 1.8, hy - 2.1, hx + d * 0.8, hy - 2.1], ink, 0.25, 0.85); break;
    case "tribal-cheek": g.strokeStyle = rgba(ink, 0.85); g.lineWidth = 0.25; g.beginPath(); g.arc(hx + d * 2.6, hy + 1.6, 0.8, -1.2, 1.6); g.stroke(); g.beginPath(); g.arc(hx + d * 2.6, hy + 1.6, 0.35, -1.2, 1.6); g.stroke(); break;
    case "chin-lines": for (const o of [-0.5, 0, 0.5]) ln([hx + d * 1.5 + o, hy + R * 0.75, hx + d * 1.5 + o, hy + R * 0.98], ink, 0.22, 0.85); break;
    case "rift-veins": { const c = "#8a7aff"; glow(g, hx - d * 0.4, hy + 0.6, 2.6, c, 0.4); ln([hx - d * 1.6, hy - 1.4, hx - d * 0.8, hy - 0.2, hx - d * 1.2, hy + 1, hx - d * 0.4, hy + 2], light(c, 0.3), 0.25); break; }
  }
}

// ---------------------------------------------------------------- beard
registerHeroPart("beard", "body", (g, r, L) => {
  const b = B(L); if (r.back || b.beard === "none") return;
  const [hx, hy] = r.head, d = r.d, R = r.headR, c = b.hairColor, fx = hx + d * 1.3;
  switch (b.beard) {
    case "stubble": if (!isFlat()) { g.fillStyle = rgba(c, 0.35); g.beginPath(); g.ellipse(fx, hy + R * 0.6, 2.4, 1.3, 0, 0, Math.PI); g.fill(); } break;
    case "moustache": blob(g, [fx - 1.4, hy + R * 0.52, fx, hy + R * 0.38, fx + 1.4, hy + R * 0.52, fx + 1.1, hy + R * 0.72, fx, hy + R * 0.56, fx - 1.1, hy + R * 0.72], c); break;
    case "goatee": blob(g, [fx - 0.9, hy + R * 0.72, fx + 0.9, hy + R * 0.72, fx + 0.5, hy + R * 1.25, fx, hy + R * 1.45, fx - 0.5, hy + R * 1.25], c); break;
    case "short": blob(g, [fx - 2.6, hy + R * 0.2, fx - 0.5, hy + R * 0.68, fx + 0.5, hy + R * 0.68, fx + 2.4, hy + R * 0.2, fx + 1.8, hy + R * 1.0, fx, hy + R * 1.25, fx - 1.8, hy + R * 1.0], c); break;
    case "full": blob(g, [fx - 2.9, hy + R * 0.05, fx - 0.6, hy + R * 0.62, fx + 0.6, hy + R * 0.62, fx + 2.7, hy + R * 0.05, fx + 2.4, hy + R * 1.2, fx + 0.6, hy + R * 1.75, fx - 0.6, hy + R * 1.75, fx - 2.4, hy + R * 1.2], c); break;
    case "braided": {
      blob(g, [fx - 2.6, hy + R * 0.2, fx - 0.5, hy + R * 0.66, fx + 0.5, hy + R * 0.66, fx + 2.4, hy + R * 0.2, fx + 1.6, hy + R * 1.05, fx - 1.6, hy + R * 1.05], c);
      for (let i = 0; i < 3; i++) ellipse(g, fx, hy + R * 1.15 + i * 0.95, 0.75 - i * 0.1, 0.55, i % 2 ? dark(c, 0.15) : c);
      g.beginPath(); g.arc(fx, hy + R * 1.15 + 3 * 0.95 - 0.3, 0.35, 0, Math.PI * 2); solid(g, "#c9a23a");
      break;
    }
    case "mutton": for (const s of [-1, 1]) blob(g, [fx + s * 2.7, hy - R * 0.1, fx + s * 2.9, hy + R * 0.7, fx + s * 1.4, hy + R * 0.85, fx + s * 1.9, hy + R * 0.25], c);
      blob(g, [fx - 1.3, hy + R * 0.52, fx, hy + R * 0.4, fx + 1.3, hy + R * 0.52, fx, hy + R * 0.66], c); break;
  }
});

// ---------------------------------------------------------------- hair
/** The cap of hair over the top of the head (shared by most styles). */
function cap(g: CanvasRenderingContext2D, r: Rig, c: string, low = 0.15, fringe = 0) {
  const [hx, hy] = r.head, R = r.headR + 0.25, d = r.d;
  g.beginPath();
  if (r.back) { g.ellipse(hx, hy, R, R * 1.02, 0, Math.PI * 0.05, Math.PI * 0.95, true); g.closePath(); }
  else {
    g.moveTo(hx - R, hy + R * low);
    g.quadraticCurveTo(hx - R * 1.05, hy - R * 1.1, hx, hy - R * 1.05);
    g.quadraticCurveTo(hx + R * 1.05, hy - R * 1.1, hx + R, hy + R * low * 0.2);
    // hairline: higher on the face side, with an optional fringe sweep
    g.quadraticCurveTo(hx + d * R * 0.6, hy - R * (0.45 - fringe), hx + d * 0.2, hy - R * (0.55 - fringe * 0.6));
    g.quadraticCurveTo(hx - d * R * 0.5, hy - R * 0.5, hx - d * R * 0.9, hy + R * low);
    g.closePath();
  }
  litRound(g, c, hx, hy - R * 0.4, R);
  if (!isFlat()) { g.globalAlpha *= 0.35; g.strokeStyle = light(c, 0.5); g.lineWidth = 0.35; g.beginPath(); g.arc(hx - 0.6, hy - 0.6, R * 0.7, Math.PI * 1.15, Math.PI * 1.5); g.stroke(); g.globalAlpha /= 0.35; }
}
/** Hair that hangs behind the head and shoulders (drawn before the body when facing the camera). */
function hang(g: CanvasRenderingContext2D, r: Rig, c: string, len: number, wide = 1) {
  const [hx, hy] = r.head, R = r.headR, sw = r.moving ? -r.d * 0.8 : Math.sin(r.t * 1.4) * 0.3;
  blob(g, [hx - R * 1.05 * wide, hy - R * 0.4, hx, hy - R * 1.1, hx + R * 1.05 * wide, hy - R * 0.4, hx + R * 1.1 * wide + sw, hy + len * 0.6, hx + R * 0.7 * wide + sw * 1.3, hy + len, hx + sw * 1.4, hy + len + 0.6, hx - R * 0.7 * wide + sw * 1.3, hy + len, hx - R * 1.1 * wide + sw, hy + len * 0.6], dark(c, r.back ? 0 : 0.2));
}
registerHeroPart("hairBack", "body", (g, r, L) => {
  const b = B(L), c = b.hairColor, [hx, hy] = r.head, R = r.headR, d = r.d;
  const sw = r.moving ? -d * 1.4 : Math.sin(r.t * 1.4) * 0.4;
  switch (b.hair) {
    case "shoulder": hang(g, r, c, R + 2.4, 0.95); break;
    case "long": hang(g, r, c, R + 4.6, 0.92); break;
    case "locs": for (let i = -2; i <= 2; i++) capsule(g, hx + i * 1.4, hy - 0.5, hx + i * 1.6 + sw, hy + R + 4.5 - Math.abs(i) * 0.6, 0.75, 0.6, i % 2 ? dark(c, 0.15) : c); break;
    case "braid": { const bx = hx - d * 1.2; for (let i = 0; i < 5; i++) ellipse(g, bx + sw * i * 0.25, hy + R * 0.4 + i * 1.2, 0.95 - i * 0.08, 0.72, i % 2 ? dark(c, 0.18) : c); break; }
    case "ponytail": { const bx = hx - d * (R * 0.85); capsule(g, bx, hy - 1.2, bx - d * 1.4 + sw, hy + R + 2.4, 1.15, 0.55, dark(c, 0.1)); ellipse(g, bx, hy - 1.2, 0.8, 0.8, "#5a3a5a"); break; }
    case "curls": for (let i = 0; i < 5; i++) ellipse(g, hx + (i - 2) * 1.7, hy + R * 0.55 + (i % 2) * 0.6, 1.3, 1.3, dark(c, 0.15)); break;
  }
});
registerHeroPart("hair", "body", (g, r, L) => {
  const b = B(L), c = b.hairColor, [hx, hy] = r.head, R = r.headR, d = r.d;
  switch (b.hair) {
    case "bald": if (!isFlat()) { g.globalAlpha *= 0.5; g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(hx - 0.9, hy - R * 0.62, 1.1, 0.5, -0.4, 0, Math.PI * 2); g.fill(); g.globalAlpha /= 0.5; } break;
    case "shaved": if (!isFlat()) { headClip(g, r, () => { g.fillStyle = rgba(c, 0.45); g.fillRect(hx - R - 1, hy - R - 1, R * 2 + 2, R * 0.85); }); } break;
    case "mohawk": blob(g, [hx - d * 2.8, hy - R * 0.2, hx - d * 1.8, hy - R * 1.35, hx, hy - R * 1.65, hx + d * 1.6, hy - R * 1.3, hx + d * 1.4, hy - R * 0.85, hx - d * 0.4, hy - R * 1.0], c); break;
    case "topknot": cap(g, r, c, 0.05); ellipse(g, hx - d * 0.3, hy - R * 1.2, 1.4, 1.15, c); g.beginPath(); g.rect(hx - d * 0.3 - 1, hy - R * 0.95, 2, 0.5); solid(g, "#c9a23a"); break;
    case "swept": cap(g, r, c, 0.2, 0.35); blob(g, [hx - d * 1.2, hy - R * 0.95, hx + d * 2.4, hy - R * 0.85, hx + d * 3.7, hy - R * 0.2, hx + d * 2.2, hy - R * 0.45], c); break;
    case "curls": cap(g, r, c, 0.25); for (let i = 0; i < 5; i++) { const a = Math.PI * (1.05 + i * 0.22); ellipse(g, hx + Math.cos(a) * R * 0.95, hy + Math.sin(a) * R * 0.95, 1.2, 1.1, i % 2 ? c : light(c, 0.08)); } break;
    case "long": case "shoulder": case "locs": case "braid": cap(g, r, c, 0.6, 0.1); break;
    default: cap(g, r, c, 0.15);
  }
});
function headClip(g: CanvasRenderingContext2D, r: Rig, f: () => void) {
  g.save(); g.beginPath(); g.ellipse(r.head[0], r.head[1], r.headR, r.headR, 0, 0, Math.PI * 2); g.clip(); f(); g.restore();
}
void litFill; void OUT;
