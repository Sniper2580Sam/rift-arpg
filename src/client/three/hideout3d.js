// The hideout in low-poly 3D: workstations, portals, decorations and each theme's set dressing (royal carpet and
// gold pillars, rune circle and floating crystals, lava sea and basalt pillars, cloud sea under a dusk sky,
// parquet rooms with rugs and chandeliers). Built once per layout into a group; update(t) animates it.
import * as T from "three";
import { M, mesh, box, cyl, cone, sph, limb } from "./models.js";

const glow = (c, k = 2) => M(c, { emissive: c, emissiveIntensity: k });
const hot = (c, k = 2) => new T.Color(c).multiplyScalar(k);
const basic = (c, k = 1.6, o = {}) => new T.MeshBasicMaterial({ color: hot(c, k), ...o });
const metal = (c) => M(c, { metalness: 0.75, roughness: 0.35 });
const wood = M(0x6b4a2a), woodD = M(0x4a3420), stone = M(0x6a6470), stoneD = M(0x45404c), iron = M(0x3a3640, { metalness: 0.6, roughness: 0.5 });
const grp = (p, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; };

/** A small fire made of stacked cones (shared materials so it flickers with the rest). */
function flame(parent, y, s = 1, mats) {
  const f = grp(parent, 0, y, 0);
  mats.forEach((m, i) => mesh(cone((0.9 - i * 0.18) * s, (2.2 - i * 0.3) * s, 7), m, 0, (0.9 + i * 0.15) * s, 0, f, false));
  return f;
}

// ---------------------------------------------------------------- stations
const STATIONS = {
  blacksmith(g, F) { mesh(box(2.4, 1.2, 1.6), stoneD, -1.4, 0.6, 0, g); const fo = flame(g, 1.2, 0.5, F); fo.position.x = -1.4; mesh(box(0.7, 1.4, 0.7), iron, 1, 0.7, 0, g); mesh(box(1.8, 0.5, 0.8), iron, 1, 1.6, 0, g); mesh(cone(0.35, 0.8, 4), iron, 2.1, 1.6, 0, g).rotation.z = -Math.PI / 2; mesh(box(0.15, 0.9, 0.15), wood, 0.6, 2.1, 0.2, g).rotation.z = 0.6; return { fire: [-1.4, 2, 0] }; },
  stash(g) { mesh(box(2.6, 1.4, 1.6), M(0x6a2a1a), 0, 0.7, 0, g); mesh(cyl(0.8, 0.8, 2.6, 8, 1, false, 0, Math.PI), M(0x7a3420), 0, 1.4, 0, g).rotation.z = Math.PI / 2; for (const x of [-1.1, 0, 1.1]) mesh(box(0.15, 2.3, 1.7), metal("#e8c050"), x, 1.1, 0, g); mesh(box(0.4, 0.5, 0.2), metal("#e8c050"), 0, 1.3, 0.85, g); },
  board(g) { for (const x of [-1.3, 1.3]) mesh(box(0.25, 4, 0.25), wood, x, 2, 0, g); mesh(box(3, 2, 0.2), woodD, 0, 2.8, 0, g); const cols = [0xe8dcc0, 0xd8c8a0, 0xf2ead3]; for (let i = 0; i < 5; i++) mesh(box(0.6, 0.75, 0.05), M(cols[i % 3]), -1 + (i % 3) * 0.9 + (i > 2 ? 0.45 : 0), 3.2 - (i > 2 ? 0.9 : 0), 0.13, g).rotation.z = (i - 2) * 0.08; },
  shrine(g) { mesh(box(2.2, 0.6, 2.2), stone, 0, 0.3, 0, g); mesh(cyl(0.6, 0.8, 2.4, 6), stone, 0, 1.8, 0, g); const o = mesh(new T.OctahedronGeometry(0.7), glow("#7dff9a", 1.6), 0, 3.8, 0, g, false); return { spin: o, light: ["#7dff9a", 3.8] }; },
  wardrobe(g) { mesh(box(2.6, 4.2, 1.2), M(0x5a3a22), 0, 2.1, 0, g); mesh(box(0.05, 3.8, 1.25), woodD, 0, 2.1, 0, g); for (const x of [-0.25, 0.25]) mesh(sph(0.1, 5), metal("#e8c050"), x, 2.2, 0.62, g); mesh(box(2.9, 0.3, 1.4), woodD, 0, 4.3, 0, g); },
  shop(g) { mesh(box(3.2, 1.3, 1.4), wood, 0, 0.65, 0, g); for (const x of [-1.5, 1.5]) mesh(box(0.2, 3.6, 0.2), woodD, x, 1.8, -0.5, g); const aw = mesh(box(3.6, 0.15, 1.8), M(0x8c2a35), 0, 3.5, 0, g); aw.rotation.x = 0.25; for (let i = 0; i < 4; i++) mesh(new T.OctahedronGeometry(0.22), glow(["#ffd23f", "#7ad8ff", "#ff6ad5", "#7dff9a"][i], 1.2), -1.1 + i * 0.75, 1.55, 0.2, g); },
  decorate(g) { mesh(box(1.6, 0.9, 1.2), wood, 0, 0.45, 0, g); mesh(cyl(0.08, 0.08, 2.2, 5), wood, 0.3, 1.5, 0, g).rotation.z = 0.5; mesh(box(0.7, 0.35, 0.35), iron, 0.75, 2.4, 0, g); for (let i = 0; i < 3; i++) mesh(cyl(0.25, 0.25, 0.5, 8), M(["#7ad06a", "#c4334a", "#3a6ad0"][i]), -0.5 + i * 0.35, 1.15, 0.3, g); },
  journey(g) { mesh(box(1.6, 0.5, 1.6), stone, 0, 0.25, 0, g); mesh(cyl(0.35, 0.5, 2.2, 6), stone, 0, 1.6, 0, g); const cup = grp(g, 0, 2.9, 0); mesh(cyl(0.6, 0.3, 0.9, 8), metal("#ffd23f"), 0, 0.3, 0, cup); for (const s of [-1, 1]) mesh(new T.TorusGeometry(0.25, 0.06, 4, 8), metal("#ffd23f"), s * 0.65, 0.35, 0, cup); for (const x of [-1.6, 1.6]) { mesh(box(0.15, 4, 0.15), wood, x, 2, -0.3, g); mesh(box(1, 2.2, 0.05), M(0x6a3a8a, { side: T.DoubleSide }), x, 2.6, -0.3, g); } },
  jeweler(g) { mesh(box(2.6, 1.3, 1.4), woodD, 0, 0.65, 0, g); mesh(box(2.7, 0.1, 1.5), M(0x2a5a3a), 0, 1.35, 0, g); for (let i = 0; i < 5; i++) mesh(new T.OctahedronGeometry(0.2), glow(["#ff3b6b", "#7ad8ff", "#7dff9a", "#ffd23f", "#b06aff"][i], 1.5), -1 + i * 0.5, 1.6, (i % 2) * 0.3, g, false); mesh(cyl(0.1, 0.25, 0.6, 6), iron, 0.9, 1.7, -0.3, g); },
  reliquary(g) { mesh(box(2, 0.6, 2), stone, 0, 0.3, 0, g); mesh(box(1.4, 1.6, 1.4), metal("#9a96a8"), 0, 1.4, 0, g); mesh(cone(1.1, 1, 4), metal("#c8c4d4"), 0, 2.7, 0, g).rotation.y = Math.PI / 4; const o = mesh(sph(0.35, 8), glow("#ff8a1f", 2), 0, 1.5, 0.72, g, false); return { light: ["#ff8a1f", 2], pulse: o }; },
  showcase(g) { mesh(cyl(1.8, 2, 0.8, 10), M(0x2e2838), 0, 0.4, 0, g); mesh(cyl(1.85, 1.85, 0.12, 10), metal("#c9a23a"), 0, 0.82, 0, g); return { light: ["#ffd76a", 7], plinth: 0.9 }; },
  altar(g) { mesh(box(3, 1.3, 1.5), stone, 0, 0.65, 0, g); mesh(box(3.2, 0.2, 1.7), stoneD, 0, 1.4, 0, g); mesh(box(2.4, 0.05, 1.2), M(0x6a1a2a), 0, 1.52, 0, g); const F = []; for (const x of [-1.2, -0.7, 0.7, 1.2]) { mesh(cyl(0.1, 0.1, 0.6, 5), M(0xe8dcc0), x, 1.85, 0, g); F.push([x, 2.2, 0]); } return { candles: F, light: ["#ffb347", 2.5] }; },
  starchart(g) { mesh(cyl(0.6, 0.8, 1.4, 6), iron, 0, 0.7, 0, g); const orr = grp(g, 0, 2.6, 0); mesh(sph(0.45, 8), glow("#ffd23f", 1.5), 0, 0, 0, orr, false); for (let i = 0; i < 3; i++) { const r = mesh(new T.TorusGeometry(0.9 + i * 0.4, 0.04, 4, 32), metal("#c9a23a"), 0, 0, 0, orr); r.rotation.set(Math.PI / 2 + i * 0.4, i * 0.7, 0); mesh(sph(0.15, 6), glow(["#7ad8ff", "#ff6ad5", "#7dff9a"][i], 1.5), 0.9 + i * 0.4, 0, 0, r, false); } return { spin: orr, light: ["#ffd23f", 2.6] }; },
  difficulty(g) { mesh(box(1.8, 0.5, 1.8), stoneD, 0, 0.25, 0, g); const ob = mesh(cyl(0.3, 0.75, 5, 4), M(0x241c2e, { roughness: 0.4 }), 0, 3, 0, g); ob.rotation.y = Math.PI / 4; for (let i = 0; i < 4; i++) mesh(box(0.25, 0.25, 0.05), glow("#ff3b6b", 2), 0, 1.4 + i * 0.9, 0.62 - i * 0.08, g, false); return { light: ["#ff3b6b", 4] }; },
};

// ---------------------------------------------------------------- decorations
const DECOR = {
  barrel(g) { mesh(cyl(0.7, 0.7, 1.6, 10), M(0x6b4a2a), 0, 0.8, 0, g); for (const y of [0.3, 1.3]) mesh(cyl(0.72, 0.72, 0.12, 10), iron, 0, y, 0, g); },
  crate(g) { mesh(box(1.4, 1.4, 1.4), M(0x7a5a32), 0, 0.7, 0, g); mesh(box(0.8, 0.8, 0.8), M(0x9a7a48), 0.9, 0.4, 0.6, g).rotation.y = 0.5; },
  bones(g) { const b = M(0xe8dcc0); for (let i = 0; i < 4; i++) mesh(cyl(0.1, 0.1, 1.3, 5), b, (i - 1.5) * 0.3, 0.12, (i % 2) * 0.3, g).rotation.set(Math.PI / 2, 0, i * 0.8); mesh(sph(0.4, 6), b, 0.2, 0.35, -0.3, g); },
  candles(g, F) { for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.4, h = 0.5 + (i % 3) * 0.25; mesh(cyl(0.1, 0.1, h, 5), M(0xe8dcc0), x, h / 2, (i % 2) * 0.3, g); mesh(cone(0.08, 0.25, 5), F[2], x, h + 0.12, (i % 2) * 0.3, g, false); } return { light: ["#ffb347", 1] }; },
  banner(g) { mesh(box(0.15, 4.5, 0.15), wood, 0, 2.25, 0, g); mesh(box(1.6, 0.12, 0.12), wood, 0, 4.2, 0, g); mesh(box(1.4, 2.6, 0.05), M(0x6a3a8a, { side: T.DoubleSide }), 0, 2.8, 0.1, g); mesh(new T.OctahedronGeometry(0.3), metal("#ffd23f"), 0, 3, 0.15, g); },
  rug(g) { mesh(box(4, 0.04, 2.4), M(0x8c2a35), 0, 0.03, 0, g, false); mesh(box(3.6, 0.05, 2), M(0x5a1a24), 0, 0.04, 0, g, false); },
  torch(g, F) { mesh(cyl(0.1, 0.14, 2.6, 5), wood, 0, 1.3, 0, g); flame(g, 2.5, 0.4, F); return { fire: [0, 3.2, 0] }; },
  deadtree(g) { const b = M(0x4a3a2a); limb(g, [0, 0, 0], [0.2, 3.5, 0], 0.3, b); limb(g, [0.1, 2, 0], [1.3, 3.3, 0.2], 0.15, b); limb(g, [0.15, 2.8, 0], [-1, 4, -0.2], 0.13, b); limb(g, [0.2, 3.5, 0], [0.6, 4.6, 0.3], 0.1, b); },
  bookshelf(g) { mesh(box(2.4, 3.6, 0.9), M(0x6b4a2a), 0, 1.8, 0, g); const cols = [0x8c2a35, 0x3a5a9a, 0x3d6b5a, 0xc9a23a]; for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) mesh(box(0.22, 0.8, 0.6), M(cols[(i + r) % 4]), -0.9 + i * 0.3, 0.7 + r * 1.1, 0.2, g); },
  weaponrack(g) { mesh(box(2.6, 0.2, 0.5), wood, 0, 0.5, 0, g); mesh(box(2.6, 0.2, 0.5), wood, 0, 2.2, 0, g); for (let i = 0; i < 3; i++) { mesh(box(0.15, 3.2, 0.05), metal("#e0e4f0"), -0.8 + i * 0.8, 1.9, 0.1, g); mesh(box(0.6, 0.12, 0.15), metal("#c9a23a"), -0.8 + i * 0.8, 0.9, 0.1, g); } },
  cauldron(g, F) { mesh(sph(1, 10), iron, 0, 1, 0, g).scale.set(1, 0.8, 1); mesh(cyl(0.85, 0.85, 0.1, 12), glow("#7ad06a", 1.4), 0, 1.6, 0, g, false); flame(g, 0, 0.35, F); return { light: ["#7ad06a", 1.8], bubbles: [0, 1.7, 0, "#c8ffb0"] }; },
  lantern(g) { mesh(cyl(0.08, 0.08, 3, 5), iron, 0, 1.5, 0, g); mesh(box(0.6, 0.8, 0.6), glow("#ffd23f", 1.4), 0, 3.3, 0, g, false); mesh(cone(0.5, 0.4, 4), iron, 0, 3.9, 0, g).rotation.y = Math.PI / 4; return { light: ["#ffd23f", 3.3] }; },
  dummy(g) { const s = M(0xc9a860); mesh(cyl(0.1, 0.1, 3.4, 5), wood, 0, 1.7, 0, g); mesh(cap(0.55, 1.2), s, 0, 2.4, 0, g); mesh(sph(0.45, 7), s, 0, 3.6, 0, g); mesh(box(2.2, 0.2, 0.2), wood, 0, 2.9, 0, g); },
  campfire(g, F) { for (let i = 0; i < 6; i++) mesh(box(0.25, 0.25, 1.4), woodD, 0, 0.15, 0, g).rotation.y = i * 0.5; for (let i = 0; i < 8; i++) mesh(sph(0.25, 5), stoneD, Math.cos(i * 0.785) * 0.95, 0.15, Math.sin(i * 0.785) * 0.95, g); flame(g, 0, 0.6, F); return { fire: [0, 1.2, 0] }; },
  mushrooms(g) { for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.4, h = 0.3 + (i % 3) * 0.25, c = i % 2 ? "#8a68a8" : "#c4334a"; mesh(cyl(0.07, 0.09, h, 5), M(0xe8dcc0), x, h / 2, (i % 2) * 0.35, g); mesh(sph(0.3, 7, true), i % 2 ? glow(c, 0.6) : M(c), x, h, (i % 2) * 0.35, g).scale.set(1, 0.5, 1); } },
  plant(g) { mesh(cyl(0.5, 0.35, 0.8, 8), M(0xa8603a), 0, 0.4, 0, g); for (let i = 0; i < 7; i++) { const l = mesh(cone(0.18, 1.6, 4), M(i % 2 ? 0x7ad06a : 0x4f7a3a), 0, 1.4, 0, g); l.rotation.set(Math.cos(i) * 0.6, i, Math.sin(i * 1.3) * 0.6); } },
  statue(g) { const gm = metal("#e8c050"); mesh(box(1.8, 0.8, 1.8), M(0xe2dbd0), 0, 0.4, 0, g); mesh(cyl(0.45, 0.6, 2, 7), gm, 0, 1.8, 0, g); mesh(sph(0.45, 8), gm, 0, 3.2, 0, g); limb(g, [0.5, 2.6, 0], [1.1, 3.8, 0.2], 0.15, gm); mesh(box(0.1, 1.8, 0.1), gm, 1.15, 4.3, 0.2, g); return { light: ["#ffd76a", 2] }; },
  crystal(g) { const m = M("#7ad8ff", { emissive: "#7ad8ff", emissiveIntensity: 0.8, roughness: 0.15 }); for (let i = 0; i < 4; i++) { const c = mesh(new T.OctahedronGeometry(0.5), m, (i - 1.5) * 0.4, 0.8 + (i % 2) * 0.4, (i % 2) * 0.3, g); c.scale.set(0.7, 2 + (i % 3) * 0.5, 0.7); c.rotation.z = (i - 1.5) * 0.25; } return { light: ["#7ad8ff", 1.5] }; },
  fountain(g) { const w = M(0xe2dbd0); mesh(cyl(1.8, 2, 0.8, 12), w, 0, 0.4, 0, g); mesh(cyl(1.6, 1.6, 0.1, 12), M(0x3a7ac0, { roughness: 0.1, emissive: 0x1a3a6a, emissiveIntensity: 0.6 }), 0, 0.75, 0, g, false); mesh(cyl(0.3, 0.4, 2, 8), w, 0, 1.6, 0, g); mesh(cyl(0.9, 0.5, 0.4, 10), w, 0, 2.6, 0, g); return { spray: [0, 2.9, 0, "#9be0ff"] }; },
  throne(g) { const gm = metal("#e8c050"), red = M(0x8c1a2a); mesh(box(2, 1.2, 1.8), gm, 0, 0.6, 0, g); mesh(box(1.6, 0.3, 1.4), red, 0, 1.3, 0.1, g); mesh(box(2, 3.4, 0.4), gm, 0, 2.3, -0.75, g); mesh(box(1.5, 2.6, 0.1), red, 0, 2.5, -0.5, g); for (const x of [-0.8, 0, 0.8]) mesh(cone(0.18, 0.7, 4), gm, x, 4.3, -0.75, g); },
  brazier(g, F) { const gm = metal("#e8c050"); mesh(cyl(0.3, 0.6, 2.4, 6), gm, 0, 1.2, 0, g); mesh(cyl(1, 0.5, 0.7, 8), gm, 0, 2.6, 0, g); flame(g, 2.8, 0.7, F); return { fire: [0, 4, 0] }; },
  orb(g) { mesh(cyl(0.5, 0.8, 1.6, 6), M(0x3a3aa0), 0, 0.8, 0, g); const o = mesh(sph(0.8, 12), glow("#8a8aff", 1.3), 0, 2.4, 0, g, false); return { pulse: o, light: ["#8a8aff", 2.4] }; },
  kingskull(g) { const b = M(0xe8dcc0); mesh(box(2, 0.4, 1.6), M(0x6a4f14), 0, 0.2, 0, g); mesh(sph(1, 9), b, 0, 1.4, 0, g); mesh(box(1, 0.5, 0.8), b, 0, 0.75, 0.4, g); for (const s of [-1, 1]) mesh(sph(0.22, 5), glow("#ff3b6b", 2.5), s * 0.38, 1.45, 0.85, g, false); const gm = metal("#ffd23f"); mesh(cyl(0.85, 0.9, 0.3, 8), gm, 0, 2.3, 0, g); for (let i = 0; i < 6; i++) mesh(cone(0.12, 0.5, 4), gm, Math.cos(i * 1.05) * 0.8, 2.65, Math.sin(i * 1.05) * 0.8, g); },
  chest(g) { const gm = metal("#e8c050"); mesh(box(2, 1, 1.3), M(0x6a2a1a), 0, 0.5, 0, g); mesh(box(2.05, 0.5, 1.35), M(0x7a3420), 0, 1.2, 0, g); for (const x of [-0.8, 0.8]) mesh(box(0.15, 1.5, 1.4), gm, x, 0.75, 0, g); mesh(box(0.3, 0.35, 0.1), gm, 0, 0.9, 0.68, g); },
};
function cap(r, l) { return new T.CapsuleGeometry(r, l, 3, 6); }

// ---------------------------------------------------------------- portal
function portal(g, color, glowC) {
  const ring = grp(g, 0, 3.4, 0);
  mesh(new T.TorusGeometry(2.6, 0.45, 6, 16), stone, 0, 0, 0, ring);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; mesh(box(0.7, 0.9, 1.1), stoneD, Math.cos(a) * 2.6, Math.sin(a) * 2.6, 0, ring).rotation.z = a; }
  const disc = mesh(new T.CircleGeometry(2.25, 24), new T.MeshBasicMaterial({ color: hot(color, 1.3), transparent: true, opacity: 0.85, side: T.DoubleSide }), 0, 0, 0, ring, false);
  const swirl = mesh(new T.RingGeometry(0.6, 2.1, 24, 1, 0, Math.PI * 1.2), new T.MeshBasicMaterial({ color: hot(glowC, 2), transparent: true, opacity: 0.6, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false }), 0, 0, 0.02, ring, false);
  mesh(box(3.4, 0.6, 1.6), stoneD, 0, 0.3, 0, g);
  return { swirl, disc, light: [glowC, 3.4] };
}

/**
 * Build the hideout's set dressing. h: { theme, spots: [{ id, kind, x, y, color?, glow? }], decor: [{ id, x, y }],
 * islands?: number[] }, all in game px. fireMats: the shared flame materials. Returns { group, fires, lights, update }.
 */
export function buildHideout(h, U, tiles, w, ht, ts, fireMats) {
  const group = new T.Group(), th = h.theme, S = ts * U;
  const fires = [], lights = [], anims = [], emitters = [];
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= ht ? 1 : tiles[y * w + x]);
  const place = (fn, x, y, rot = 0) => { const g = grp(group, x * U, 0, y * U); g.rotation.y = rot; const r = fn(g, fireMats) ?? {}; return { g, r }; };
  const note = (g, r) => {
    const wp = (p) => new T.Vector3(...p).applyMatrix4(g.matrixWorld);
    g.updateMatrixWorld(true);
    if (r.fire) { const p = wp(r.fire); fires.push({ x: p.x, z: p.z, y: p.y }); }
    if (r.light) { const p = wp([0, r.light[1], 0.5]); lights.push({ x: p.x, y: p.y, z: p.z, c: r.light[0] }); }
    if (r.spin) anims.push((t) => (r.spin.rotation.y = t * 0.8));
    if (r.pulse) anims.push((t) => r.pulse.scale.setScalar(1 + 0.08 * Math.sin(t * 3)));
    if (r.swirl) anims.push((t) => { r.swirl.rotation.z = -t * 2; r.disc.material.opacity = 0.75 + 0.15 * Math.sin(t * 2.5); });
    if (r.bubbles) emitters.push({ p: wp(r.bubbles), c: r.bubbles[3], up: 1.5, rate: 0.3 });
    if (r.spray) emitters.push({ p: wp(r.spray), c: r.spray[3], up: 3, rate: 0.6, grav: 9 });
    if (r.candles) for (const c of r.candles) emitters.push({ p: wp(c), c: "#ffd23f", up: 0.5, rate: 0.15 });
  };
  for (const s of h.spots) {
    const fn = s.kind === "portal" ? (g) => portal(g, s.color, s.glow) : STATIONS[s.id];
    if (!fn) continue;
    const { g, r } = place(fn, s.x, s.y);
    note(g, r);
    if (s.id === "showcase") s.plinth = r.plinth;
  }
  for (const d of h.decor) { const fn = DECOR[d.id]; if (!fn) continue; const { g, r } = place(fn, d.x, d.y, ((d.x * 7 + d.y * 13) % 5) * 0.2 - 0.4); note(g, r); }

  // ---------------------------------------------------------------- theme dressing
  const W = w * S, H = ht * S;
  if (th.carpet) {
    { const m = new T.Mesh(new T.BoxGeometry(3 * S, 0.06, H - 6 * S), M(th.carpet)); m.position.set(W / 2, 0.04, H / 2); m.receiveShadow = true; group.add(m); }
    for (const s of [-1, 1]) { const m = new T.Mesh(new T.BoxGeometry(0.3, 0.08, H - 6 * S), metal(th.trim)); m.position.set(W / 2 + s * 1.5 * S, 0.05, H / 2); group.add(m); }
  }
  if (th.id === "gilded") for (const fx of [0.12, 0.88]) for (const fy of [0.3, 0.55, 0.8]) {
    const g = grp(group, fx * W, 0, fy * H); const gm = metal(th.trim);
    mesh(cyl(0.6, 0.75, 6, 8), gm, 0, 3, 0, g); mesh(cyl(1.1, 0.6, 0.6, 8), gm, 0, 6.2, 0, g); flame(g, 6.3, 0.6, fireMats);
    fires.push({ x: fx * W, z: fy * H, y: 7.5 });
  }
  if (th.rune) {
    const R = Math.min(W, H) * 0.22, rg = grp(group, W / 2, 0.08, H / 2), rm = basic(th.rune, 1.6, { transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
    for (const k of [1, 0.7]) mesh(new T.RingGeometry(R * k - 0.18, R * k, 64).rotateX(-Math.PI / 2), rm, 0, 0, 0, rg, false);
    const tri = new T.Group(); rg.add(tri);
    for (const off of [0, Math.PI]) { const pts = []; for (let i = 0; i <= 3; i++) { const a = off + (i * Math.PI * 2) / 3; pts.push(new T.Vector3(Math.cos(a) * R * 0.7, 0, Math.sin(a) * R * 0.7)); } tri.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: hot(th.rune, 2) }))); }
    anims.push((t) => { tri.rotation.y = t * 0.2; rm.opacity = 0.45 + 0.35 * Math.sin(t * 1.6); });
    lights.push({ x: W / 2, y: 3, z: H / 2, c: th.rune });
    const cm = M(th.trim, { emissive: th.trim, emissiveIntensity: 0.9, roughness: 0.15 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, c = mesh(new T.OctahedronGeometry(0.6), cm, W / 2 + Math.cos(a) * R * 1.35, 5, H / 2 + Math.sin(a) * R * 1.35, group, false); c.scale.set(0.6, 1.8, 0.6); anims.push((t) => { c.position.y = 5 + Math.sin(t * 1.2 + i) * 0.6; c.rotation.y = t + i; }); }
  }
  if (th.id === "manor") {
    const xs = [0, Math.round(w / 3), Math.round((2 * w) / 3), w - 1], ys = [0, Math.round(ht / 2), ht - 1];
    const cols = ["#5a1a3a", "#1a3a5a", "#3a1a5a", "#1a4a3a", "#5a3a1a", "#4a1a1a"];
    for (let ry = 0; ry < 2; ry++) for (let rx = 0; rx < 3; rx++) {
      const x0 = (xs[rx] + 3) * S, x1 = (xs[rx + 1] - 2) * S, y0 = (ys[ry] + 3) * S, y1 = (ys[ry + 1] - 2) * S;
      if (x1 - x0 < S * 2 || y1 - y0 < S * 2) continue;
      mesh(box(x1 - x0, 0.05, y1 - y0), M(cols[ry * 3 + rx]), (x0 + x1) / 2, 0.03, (y0 + y1) / 2, group, false);
      mesh(box(x1 - x0 - 0.6, 0.06, y1 - y0 - 0.6), M(th.trim), (x0 + x1) / 2, 0.035, (y0 + y1) / 2, group, false).scale.set(1, 1, 1);
      mesh(box(x1 - x0 - 1, 0.07, y1 - y0 - 1), M(cols[ry * 3 + rx]), (x0 + x1) / 2, 0.04, (y0 + y1) / 2, group, false);
      // a chandelier over each rug
      const ch = grp(group, (x0 + x1) / 2, 9, (y0 + y1) / 2), gm = metal(th.trim);
      mesh(new T.TorusGeometry(1.3, 0.08, 4, 16).rotateX(Math.PI / 2), gm, 0, 0, 0, ch); mesh(cyl(0.05, 0.05, 3, 4), gm, 0, 1.5, 0, ch);
      for (let i = 0; i < 6; i++) mesh(sph(0.15, 5), glow("#ffd76a", 2.5), Math.cos(i * 1.05) * 1.3, 0.25, Math.sin(i * 1.05) * 1.3, ch, false);
      lights.push({ x: (x0 + x1) / 2, y: 8, z: (y0 + y1) / 2, c: th.light });
    }
  }
  let sea = null;
  if (th.map.open) {
    if (th.id === "lava") {
      const lm = new T.MeshStandardMaterial({ color: 0x3a0c04, emissive: 0xff5a10, emissiveIntensity: 0.75, roughness: 0.6, flatShading: true });
      const lg = new T.PlaneGeometry(W * 3, H * 3, 60, 40).rotateX(-Math.PI / 2);
      sea = new T.Mesh(lg, lm); sea.position.set(W / 2, -2.5, H / 2); group.add(sea);
      const base = lg.attributes.position.array.slice();
      anims.push((t) => { const p = lg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(base[i * 3] * 0.15 + t * 0.8) * 0.3 + Math.cos(base[i * 3 + 2] * 0.12 + t * 0.6) * 0.3); p.needsUpdate = true; lg.computeVertexNormals(); lm.emissiveIntensity = 0.7 + 0.12 * Math.sin(t * 1.3); });
      for (let i = 0; i < 4; i++) lights.push({ x: W * (0.2 + 0.2 * i), y: 1, z: H * (i % 2 ? 0.3 : 0.7), c: "#ff6a1f" });
    } else {
      const cm = M(0xf4f0ff, { emissive: 0xffd8c8, emissiveIntensity: 0.15 });
      const clouds = grp(group, 0, -7, 0);
      for (let i = 0; i < 40; i++) { const c = mesh(new T.IcosahedronGeometry(3 + (i % 4), 0), cm, ((i * 37) % 13) / 13 * W * 2 - W / 2, (i % 3) * 0.6, ((i * 53) % 17) / 17 * H * 2 - H / 2, clouds, false); c.scale.set(1.8, 0.5, 1.2); }
      anims.push((t) => (clouds.position.x = ((t * 0.8) % (W * 0.5)) - W * 0.25));
      sea = mesh(new T.PlaneGeometry(W * 4, H * 4).rotateX(-Math.PI / 2), M(0x3e3460), W / 2, -9, H / 2, group, false);
    }
  }
  return {
    group, fires, lights, emitters,
    sky: th.id === "peak" ? 0x6a4a78 : th.id === "astral" ? 0x0a0c22 : th.id === "lava" ? 0x1a0804 : null,
    floorTint: th.id === "gilded" || th.id === "peak" || th.id === "manor" ? 0 : 0.15,
    floorRough: th.pattern === "marble" ? 0.25 : th.pattern === "parquet" ? 0.5 : 0.85,
    update(t) { for (const f of anims) f(t); },
  };
}
