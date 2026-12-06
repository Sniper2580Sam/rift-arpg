// Code-built low-poly models in the style of the 3D look test (flat-shaded shapes, no image or model files).
// Units: a hero is ~6.5 tall; the world maps 4 game pixels to 1 unit. Each builder returns
// { g: Group, anim(st) } where st = { t, moving, speed, atk (0..1, attack in progress), wind (0..1 windup), dead }.
import * as T from "three";

const mats = new Map();
/** Shared flat-shaded material by colour and options. */
export const M = (c, o = {}) => { const k = c + JSON.stringify(o); if (!mats.has(k)) mats.set(k, new T.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0, flatShading: true, ...o })); return mats.get(k); };
const glowM = (c, k = 3) => M(c, { emissive: c, emissiveIntensity: k });
const geos = new Map();
const G = (key, make) => { if (!geos.has(key)) geos.set(key, make()); return geos.get(key); };
export const box = (w, h, d) => G(`b${w},${h},${d}`, () => new T.BoxGeometry(w, h, d));
export const cap = (r, l, seg = 6) => G(`c${r},${l},${seg}`, () => new T.CapsuleGeometry(r, l, 3, seg));
export const sph = (r, s = 8) => G(`s${r},${s}`, () => new T.SphereGeometry(r, s, Math.max(4, s - 2)));
export const cyl = (a, b, h, s = 8) => G(`y${a},${b},${h},${s}`, () => new T.CylinderGeometry(a, b, h, s));
export const cone = (r, h, s = 8) => G(`o${r},${h},${s}`, () => new T.ConeGeometry(r, h, s));
const tor = (r, t, arc) => G(`t${r},${t},${arc}`, () => new T.TorusGeometry(r, t, 5, 12, arc));

export function mesh(geo, mat, x = 0, y = 0, z = 0, parent, cast = true) {
  const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent?.add(m); return m;
}
const UP = new T.Vector3(0, 1, 0);
/** A capsule from point a to point b. */
export function limb(parent, a, b, r, mat) {
  const A = new T.Vector3(...a), B = new T.Vector3(...b), len = A.distanceTo(B);
  const m = mesh(cap(r, Math.max(0.01, +(len - r).toFixed(2)), 6), mat, 0, 0, 0, parent);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, B.clone().sub(A).normalize());
  return m;
}
const grp = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
/** A leg that swings from the hip: a capsule and a boot. */
function leg(body, x, mat, boot, y = 2.6) { const L = grp(body, x, y, 0); limb(L, [0, 0, 0], [0, -y + 0.3, 0.1], 0.42, mat); mesh(box(0.8, 0.5, 1.2), boot, 0, -y + 0.2, 0.25, L); return L; }
/** Walk cycle shared by bipeds. */
function walk(p, st, k = 1) {
  const ph = st.t * 10 * (st.speed ?? 1);
  if (p.legL) p.legL.rotation.x = st.moving ? Math.sin(ph) * 0.7 * k : 0;
  if (p.legR) p.legR.rotation.x = st.moving ? -Math.sin(ph) * 0.7 * k : 0;
  if (p.body) p.body.position.y = st.moving ? Math.abs(Math.cos(ph)) * 0.22 * k : Math.sin(st.t * 2) * 0.05;
  return ph;
}
/** Fall over when dead. */
function death(g, st) { if (st.dead) { g.rotation.x = Math.min(Math.PI / 2, (g.rotation.x || 0) + 0.15); } else g.rotation.x = 0; }

// ======================================================================== heroes
// Tags for the character builder (dress3d.js): "gear" = class headgear (hidden by the hide-headgear toggle),
// "face" = the class's stand-in face (replaced by the builder's eyes, brows, beard and hair).
const gear = (m) => { m.userData.lk = "gear"; return m; };
const face = (m) => { m.userData.lk = "face"; return m; };
// Every hero takes a palette P (from the class defaults, the armour skin or dye, and the weapon skin):
// main (armour or robe), dark, trim, cloth, cape, glow, skin, hair, blade, wood, gem, wstyle, overlay, X (overlay colour).
const DEF = {
  ashknight: { main: "#b8bfd0", dark: "#565b74", trim: "#d9a838", cloth: "#c4473a", cape: "#8c2a35", glow: "#ff6a1f", skin: "#d4a37a", hair: "#3e2a1e", blade: "#dfe6f2", wood: "#5a4656", gem: "#ff6a1f", metal: true },
  gloomstalker: { main: "#5a4030", dark: "#2e2a26", trim: "#c0a060", cloth: "#2f4a3a", cape: "#2f4a3a", glow: "#7dff9a", skin: "#e0b08a", hair: "#2a2420", blade: "#d8d0c0", wood: "#6a4a2a", gem: "#c0a060" },
  stormcaller: { main: "#2a3a6a", dark: "#22222a", trim: "#c8a050", cloth: "#2a3a6a", cape: "#2a3a6a", glow: "#7ad8ff", skin: "#d8a888", hair: "#d8d0c8", blade: "#c8a050", wood: "#4a3426", gem: "#7ad8ff" },
  bonewright: { main: "#3a2e40", dark: "#22202a", trim: "#e8dcc0", cloth: "#3a2e40", cape: "#3a2e40", glow: "#7dff9a", skin: "#b89a88", hair: "#2a2420", blade: "#e8dcc0", wood: "#e8dcc0", gem: "#7dff9a" },
};
export const heroDefaults = (cls) => DEF[cls] ?? DEF.ashknight;
const pal = (cls, P) => ({ ...(DEF[cls] ?? DEF.ashknight), ...Object.fromEntries(Object.entries(P ?? {}).filter(([, v]) => v !== undefined && v !== null)) });
const metalM = (c) => M(c, { metalness: 0.75, roughness: 0.35 });
const gold = () => metalM("#d9a838");
const clothM = (c) => M(c, { side: T.DoubleSide });

/** Head and shoulder extras from an armour skin: spikes, crown, ice, horns, antlers, skulls. */
function overlay(kind, P, head, top, body, shY, shX) {
  if (!kind) return;
  const x = M(P.X ?? P.trim), glow = glowM(P.glow, 2.2), goldM = metalM(P.X ?? "#ffd23f");
  if (kind === "crown") {
    mesh(cyl(0.62, 0.66, 0.3, 10), goldM, 0, top, 0, head);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; mesh(cone(0.12, 0.45, 4), goldM, Math.cos(a) * 0.6, top + 0.35, Math.sin(a) * 0.6, head); }
    mesh(sph(0.12, 5), glowM(P.glow, 2.5), 0, top + 0.05, 0.64, head);
  } else if (kind === "horns" || kind === "antlers") {
    for (const sd of [-1, 1]) {
      const hg = grp(head, sd * 0.45, top - 0.1, 0);
      if (kind === "horns") { for (let i = 0; i < 4; i++) { const c = mesh(cyl(0.18 - i * 0.04, 0.22 - i * 0.04, 0.5, 6), x, sd * (0.15 + i * 0.2), 0.2 + i * 0.32 - (i > 2 ? 0.15 : 0), -0.05 * i, hg); c.rotation.z = -sd * (0.9 - i * 0.35); } }
      else { limb(hg, [0, 0, 0], [sd * 0.5, 1.2, -0.1], 0.08, x); limb(hg, [sd * 0.3, 0.7, 0], [sd * 0.9, 1.0, 0.15], 0.06, x); limb(hg, [sd * 0.45, 1.1, 0], [sd * 0.4, 1.7, 0], 0.06, x); limb(hg, [sd * 0.5, 1.2, -0.1], [sd * 1.0, 1.6, -0.2], 0.06, x); }
    }
  } else if (kind === "spikes") {
    for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { const c = mesh(cone(0.16, 0.9 - i * 0.15, 4), x, sd * (shX - 0.2 + i * 0.3), shY + 0.5, -0.1, body); c.rotation.z = -sd * (0.3 + i * 0.25); }
    const crest = mesh(cone(0.22, 1.2, 4), glow, 0, top + 0.4, -0.1, head); crest.rotation.x = -0.4;
  } else if (kind === "ice") {
    const ice = M(P.X ?? "#9be0ff", { emissive: P.X ?? "#9be0ff", emissiveIntensity: 0.6, roughness: 0.2 });
    for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { const c = mesh(new T.OctahedronGeometry(0.28), ice, sd * (shX - 0.1 + i * 0.25), shY + 0.55 + (i % 2) * 0.2, 0, body); c.scale.set(0.7, 2.2, 0.7); c.rotation.z = -sd * (0.2 + i * 0.3); }
    for (let i = 0; i < 5; i++) { const a = ((i - 2) / 5) * 1.6; const c = mesh(new T.OctahedronGeometry(0.18), ice, Math.sin(a) * 0.55, top + 0.15 + Math.cos(a) * 0.25, Math.cos(a) * 0.3, head); c.scale.set(0.7, 2.4, 0.7); c.rotation.z = -a * 0.6; }
  } else if (kind === "skulls") {
    const bone = M(P.X ?? "#f2ead3");
    for (const sd of [-1, 1]) { const sk = grp(body, sd * shX, shY + 0.35, 0.05); mesh(sph(0.42, 7), bone, 0, 0, 0, sk); mesh(box(0.4, 0.2, 0.3), bone, 0, -0.3, 0.12, sk); for (const e of [-1, 1]) mesh(sph(0.08, 4), glow, e * 0.15, 0.02, 0.36, sk); }
  }
}
/** A weapon skin's flourish at the weapon's tip: flame, crystal, void, royal gem or a skull. */
function flourish(P, at, y) {
  const st = P.wstyle; if (!st) return;
  const g = grp(at, 0, y, 0);
  if (st === "flame") for (let i = 0; i < 3; i++) mesh(cone(0.35 - i * 0.08, 1 - i * 0.15, 6), glowM(i ? P.gem : P.blade, 3 - i * 0.5), 0, 0.3 + i * 0.12, 0, g, false);
  else if (st === "crystal") { const c = mesh(new T.OctahedronGeometry(0.4), M(P.gem, { emissive: P.gem, emissiveIntensity: 1.5, roughness: 0.15 }), 0, 0.4, 0, g, false); c.scale.set(0.7, 1.8, 0.7); }
  else if (st === "void") { mesh(new T.IcosahedronGeometry(0.35, 0), M("#140c1c", { emissive: P.gem, emissiveIntensity: 0.6 }), 0, 0.3, 0, g, false); mesh(tor(0.55, 0.05, Math.PI * 2), glowM(P.gem, 3), 0, 0.3, 0, g, false); }
  else if (st === "royal") mesh(new T.OctahedronGeometry(0.28), glowM(P.gem, 2.5), 0, 0.3, 0, g, false);
  else if (st === "bone") { mesh(sph(0.3, 6), M(P.blade), 0, 0.3, 0, g, false); for (const e of [-1, 1]) mesh(sph(0.07, 4), glowM(P.gem, 3), e * 0.12, 0.32, 0.26, g, false); }
  return g;
}

export function ashknight(P0) {
  const P = pal("ashknight", P0);
  const h = new T.Group();
  const st = P.metal === false ? M(P.main) : metalM(P.main), dark = M(P.dark, { metalness: 0.6, roughness: 0.45 }), red = M(P.cloth), leather = M("#5a4656"), skin = M(P.skin), goldM = metalM(P.trim);
  const body = grp(h);
  const legL = leg(body, -0.55, dark, st), legR = leg(body, 0.55, dark, st);
  mesh(cyl(1.05, 0.85, 2.4, 8), st, 0, 3.8, 0, body);
  mesh(box(1.1, 2.4, 0.15), red, 0, 3.1, 0.88, body).rotation.x = -0.08;
  mesh(cyl(0.95, 0.95, 0.35, 8), leather, 0, 2.75, 0, body); mesh(sph(0.22, 6), goldM, 0, 2.75, 0.95, body);
  for (const s of [-1, 1]) { mesh(sph(0.75, 8), st, s * 1.25, 4.9, 0, body).scale.set(1, 0.7, 1); mesh(tor(0.72, 0.06, Math.PI), goldM, s * 1.25, 4.9, 0, body).rotation.set(0, s * Math.PI / 2, 0); }
  const head = grp(body, 0, 5.8, 0);
  mesh(sph(0.72, 10), skin, 0, 0, 0.05, head);
  face(mesh(box(0.9, 0.35, 0.3), M(P.hair), 0, -0.45, 0.55, head));
  gear(mesh(G("helm", () => new T.SphereGeometry(0.88, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)), st, 0, 0.05, 0, head));
  for (const s of [-1, 1]) gear(mesh(box(0.2, 0.8, 0.8), st, s * 0.78, -0.3, 0, head));
  if (P.overlay !== "spikes" && P.overlay !== "crown") gear(mesh(cone(0.35, 1.8, 6), red, 0, 1, -0.4, head)).rotation.x = -0.9;
  for (const s of [-1, 1]) face(mesh(sph(0.09, 5), M("#111111"), s * 0.28, 0.05, 0.68, head));
  overlay(P.overlay, P, head, 0.85, body, 4.9, 1.25);
  const armR = grp(body, 1.35, 4.7, 0); limb(armR, [0, 0, 0], [0.2, -1.9, 0.5], 0.34, st); mesh(sph(0.34, 6), leather, 0.25, -2.1, 0.6, armR);
  const sword = grp(armR, 0.25, -2.1, 0.6);
  mesh(box(0.22, 4.2, 0.08), P.wstyle ? M(P.blade, { emissive: P.blade, emissiveIntensity: 0.35, metalness: 0.7, roughness: 0.25 }) : metalM(P.blade), 0, 2.3, 0, sword);
  mesh(box(1.2, 0.18, 0.25), goldM, 0, 0.2, 0, sword); mesh(cyl(0.1, 0.1, 0.7, 5), M(P.wood), 0, -0.2, 0, sword); mesh(sph(0.17, 6), glowM(P.gem, 2), 0, -0.6, 0, sword);
  const tip = grp(sword, 0, 4.4, 0); flourish(P, sword, 4.3);
  sword.rotation.x = 0.35;
  const armL = grp(body, -1.35, 4.7, 0); limb(armL, [0, 0, 0], [-0.2, -1.8, 0.5], 0.34, st);
  const shield = mesh(cyl(1.15, 1.15, 0.22, 12), red, -0.45, -1.7, 0.75, armL); shield.rotation.order = "YXZ"; shield.rotation.set(Math.PI / 2, -0.6, 0.3);
  mesh(cyl(0.35, 0.35, 0.3, 8), goldM, -0.45, -1.7, 0.75, armL).rotation.set(Math.PI / 2, 0, 0);
  const cape = mesh(G("cape", () => new T.PlaneGeometry(2.3, 4.2, 2, 6)), clothM(P.cape), 0, 3.2, -0.95, body); cape.rotation.x = 0.12;
  const back = grp(body, 0, 4.7, -0.8);
  return { g: h, body, head, back, tip, legL, legR, armL, armR, anim(s) {
    walk({ body, legL, legR }, s);
    const a = s.atk ?? 0;
    // a swing: a runs 1 -> 0 over the attack; the sword starts raised and cuts down across
    armR.rotation.x = a > 0 ? -2.4 * a + 0.5 * (1 - a) : s.moving ? -Math.sin(s.t * 10) * 0.4 : -0.2 + Math.sin(s.t * 1.7) * 0.05;
    armR.rotation.z = a > 0 ? -0.5 * Math.sin(a * Math.PI) : 0;
    cape.rotation.x = 0.12 + (s.moving ? 0.5 : Math.sin(s.t * 1.5) * 0.05);
    head.rotation.y = Math.sin(s.t * 0.7) * 0.15;
    death(h, s);
  } };
}

export function gloomstalker(P0) {
  const P = pal("gloomstalker", P0);
  const h = new T.Group();
  const leather = M(P.main), dark = M(P.dark), cloak = clothM(P.cloth), skin = M(P.skin), wood = M(P.wood), trim = metalM(P.trim);
  const body = grp(h);
  const legL = leg(body, -0.45, dark, leather), legR = leg(body, 0.45, dark, leather);
  mesh(cyl(0.85, 0.7, 2.3, 8), leather, 0, 3.75, 0, body);
  mesh(cyl(0.8, 0.8, 0.3, 8), dark, 0, 2.7, 0, body);
  for (let i = 0; i < 3; i++) mesh(box(0.25, 0.25, 0.1), trim, -0.4 + i * 0.4, 2.7, 0.8, body);
  const strap = mesh(box(0.25, 3, 0.1), dark, 0, 3.8, 0.78, body); strap.rotation.z = 0.6;
  const qv = mesh(cyl(0.35, 0.3, 2.2, 6), leather, 0.5, 4.2, -0.9, body); qv.rotation.z = -0.4;
  for (let i = 0; i < 4; i++) mesh(cone(0.08, 0.5, 4), M(P.blade), 0.9 + i * 0.08, 5.4 + i * 0.05, -0.95 + (i % 2) * 0.12, body);
  const head = grp(body, 0, 5.55, 0);
  mesh(sph(0.62, 10), skin, 0, 0, 0.05, head);
  const hood = gear(mesh(G("hood", () => new T.SphereGeometry(0.82, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)), cloak, 0, 0.08, -0.08, head)); hood.rotation.x = -0.25;
  gear(mesh(cone(0.5, 1, 6), cloak, 0, 0.4, -0.75, head)).rotation.x = -2.2;
  face(mesh(box(0.9, 0.3, 0.2), M("#2a2420"), 0, -0.25, 0.55, head));
  for (const s of [-1, 1]) face(mesh(sph(0.08, 5), P.overlay ? glowM(P.glow, 2) : M("#111111"), s * 0.24, 0.1, 0.6, head));
  for (const s of [-1, 1]) mesh(box(1.2, 0.35, 1.1), leather, s * 0.95, 4.85, 0, body);
  overlay(P.overlay, P, head, 0.75, body, 4.85, 0.95);
  const armR = grp(body, 1.1, 4.7, 0); limb(armR, [0, 0, 0], [0.15, -1.9, 0.6], 0.3, leather);
  const armL = grp(body, -1.1, 4.7, 0); limb(armL, [0, 0, 0], [-0.1, -1.6, 1.0], 0.3, leather);
  const bow = grp(armL, -0.1, -1.6, 1.1);
  mesh(tor(2.1, 0.09, Math.PI * 0.9), P.wstyle ? M(P.wood, { emissive: P.gem, emissiveIntensity: 0.3 }) : wood, 0, 0, 0, bow).rotation.set(0, Math.PI / 2, Math.PI / 2 - Math.PI * 0.45);
  mesh(cyl(0.02, 0.02, 4.1, 3), P.wstyle ? glowM(P.gem, 2) : M("#e8e0d0"), -0.0, 0, -0.65, bow);
  const tip = grp(bow, 0, 1.9, 0.1); flourish(P, bow, 1.7);
  const cape = mesh(G("cape2", () => new T.PlaneGeometry(2.0, 3.8, 2, 6)), cloak, 0, 3.4, -0.85, body); cape.rotation.x = 0.1;
  const back = grp(body, 0, 4.6, -0.7);
  return { g: h, body, head, back, tip, legL, legR, armL, armR, anim(s) {
    walk({ body, legL, legR }, s);
    const a = s.atk ?? 0;
    armL.rotation.x = a > 0 ? -1.2 : s.moving ? Math.sin(s.t * 10) * 0.3 : -0.3;
    armR.rotation.x = a > 0 ? -1.3 + Math.sin(a * Math.PI) * 0.8 : s.moving ? -Math.sin(s.t * 10) * 0.4 : -0.1;
    cape.rotation.x = 0.1 + (s.moving ? 0.55 : Math.sin(s.t * 1.5) * 0.05);
    death(h, s);
  } };
}

export function stormcaller(P0) {
  const P = pal("stormcaller", P0);
  const h = new T.Group();
  const robe = M(P.main), cloth = M(P.cloth), trim = metalM(P.trim), skin = M(P.skin), wood = M(P.wood);
  const body = grp(h);
  const legL = leg(body, -0.4, M(P.dark), M("#3a2a22")), legR = leg(body, 0.4, M(P.dark), M("#3a2a22"));
  const skirt = mesh(cyl(0.9, 1.6, 3.2, 10), robe, 0, 1.9, 0, body);
  mesh(cyl(1.62, 1.62, 0.18, 10), trim, 0, 0.35, 0, body);
  mesh(cyl(0.85, 0.95, 2.1, 8), robe, 0, 4.4, 0, body);
  mesh(cyl(0.92, 0.92, 0.3, 8), trim, 0, 3.5, 0, body);
  mesh(box(0.5, 2.9, 0.1), cloth, 0, 2.2, 1.12, body).rotation.x = -0.2;
  for (const s of [-1, 1]) mesh(sph(0.62, 8), robe, s * 1.05, 5.2, 0, body).scale.set(1, 0.75, 1);
  const head = grp(body, 0, 6.05, 0);
  mesh(sph(0.62, 10), skin, 0, 0, 0.05, head);
  const beard = face(mesh(cone(0.45, 1.3, 6), M(P.hair), 0, -0.75, 0.38, head)); beard.rotation.x = Math.PI + 0.25;
  const hatless = P.overlay === "crown" || P.overlay === "horns" || P.overlay === "antlers";
  if (!hatless) { const hat = gear(mesh(cone(0.85, 2.4, 8), robe, 0, 1.2, -0.1, head)); hat.rotation.x = -0.2; gear(mesh(cyl(1.2, 1.2, 0.12, 12), robe, 0, 0.35, 0, head)); }
  else gear(mesh(G("hood", () => new T.SphereGeometry(0.82, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)), cloth, 0, 0.08, -0.08, head)).rotation.x = -0.25;
  for (const s of [-1, 1]) face(mesh(sph(0.08, 5), M("#111111"), s * 0.23, 0.1, 0.6, head));
  overlay(P.overlay, P, head, hatless ? 0.7 : 2.2, body, 5.2, 1.05);
  const armR = grp(body, 1.15, 5, 0); limb(armR, [0, 0, 0], [0.25, -1.8, 0.5], 0.32, robe);
  const staff = grp(armR, 0.3, -1.9, 0.6);
  mesh(cyl(0.11, 0.13, 6.4, 6), wood, 0, 1.2, 0, staff);
  const orb = mesh(P.wstyle === "crystal" ? new T.OctahedronGeometry(0.5) : sph(0.42, 10), glowM(P.gem, 3), 0, 4.6, 0, staff);
  for (let i = 0; i < 3; i++) { const p = mesh(cone(0.1, 0.8, 4), trim, Math.cos(i * 2.1) * 0.35, 4.2, Math.sin(i * 2.1) * 0.35, staff); p.rotation.z = Math.cos(i * 2.1) * 0.4; p.rotation.x = -Math.sin(i * 2.1) * 0.4; }
  const tip = grp(staff, 0, 4.6, 0); if (P.wstyle && P.wstyle !== "crystal" && P.wstyle !== "royal") flourish(P, staff, 4.9);
  const armL = grp(body, -1.15, 5, 0); limb(armL, [0, 0, 0], [-0.25, -1.8, 0.4], 0.32, robe); mesh(sph(0.3, 6), skin, -0.28, -2.05, 0.45, armL);
  const back = grp(body, 0, 5, -0.8);
  return { g: h, body, head, back, tip, legL, legR, armL, armR, orb, anim(s) {
    walk({ body, legL, legR }, s, 0.6);
    skirt.scale.x = 1 + (s.moving ? Math.sin(s.t * 10) * 0.04 : 0);
    const a = s.atk ?? 0;
    armR.rotation.x = a > 0 ? -0.9 - Math.sin(a * Math.PI) * 0.7 : -0.15 + Math.sin(s.t * 1.7) * 0.05;
    armL.rotation.x = a > 0 ? -1.4 * Math.sin(a * Math.PI) : s.moving ? Math.sin(s.t * 10) * 0.3 : 0;
    orb.scale.setScalar(1 + 0.12 * Math.sin(s.t * 6) + (a > 0 ? 0.4 * Math.sin(a * Math.PI) : 0));
    death(h, s);
  } };
}

export function bonewright(P0) {
  const P = pal("bonewright", P0);
  const h = new T.Group();
  const bone = M(P.trim), robe = M(P.main), cloth = clothM(P.cloth), dark = M(P.dark), skin = M(P.skin), green = glowM(P.glow, 2.5);
  const body = grp(h);
  const legL = leg(body, -0.45, dark, bone), legR = leg(body, 0.45, dark, bone);
  mesh(cyl(0.95, 1.3, 2.6, 8), robe, 0, 2.2, 0, body);
  mesh(cyl(0.85, 0.9, 2.1, 8), robe, 0, 4.3, 0, body);
  for (let i = 0; i < 4; i++) mesh(box(1.5 - i * 0.12, 0.14, 0.2), bone, 0, 4.9 - i * 0.35, 0.78, body);
  for (const s of [-1, 1]) { mesh(sph(0.7, 8), bone, s * 1.1, 5.15, 0, body).scale.set(1, 0.6, 1); if (P.overlay !== "spikes") for (let i = 0; i < 3; i++) mesh(cone(0.12, 0.7, 4), bone, s * (1.0 + i * 0.25), 5.6, -0.1, body).rotation.z = -s * 0.5; }
  const head = grp(body, 0, 5.95, 0);
  mesh(sph(0.6, 10), skin, 0, 0, 0.05, head);
  const hood = gear(mesh(G("hood", () => new T.SphereGeometry(0.82, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)), cloth, 0, 0.08, -0.08, head)); hood.rotation.x = -0.25;
  gear(mesh(sph(0.42, 8), bone, 0, 0.55, 0.35, head)).scale.set(1, 0.8, 0.9);
  for (const s of [-1, 1]) face(mesh(sph(0.09, 5), green, s * 0.22, 0.08, 0.6, head));
  overlay(P.overlay, P, head, 0.8, body, 5.15, 1.1);
  const armR = grp(body, 1.1, 4.9, 0); limb(armR, [0, 0, 0], [0.25, -1.8, 0.5], 0.3, robe);
  const staff = grp(armR, 0.3, -1.9, 0.6);
  const sbone = P.wstyle ? M(P.blade, { emissive: P.gem, emissiveIntensity: 0.25 }) : M(P.wood);
  mesh(cyl(0.1, 0.12, 6, 6), sbone, 0, 1.1, 0, staff); mesh(sph(0.5, 8), sbone, 0, 4.3, 0, staff); for (const s of [-1, 1]) mesh(sph(0.1, 5), glowM(P.gem, 2.5), s * 0.18, 4.35, 0.42, staff);
  const tip = grp(staff, 0, 4.6, 0); flourish(P, staff, 4.7);
  const armL = grp(body, -1.1, 4.9, 0); limb(armL, [0, 0, 0], [-0.25, -1.8, 0.4], 0.3, robe); mesh(sph(0.28, 6), bone, -0.28, -2.05, 0.45, armL);
  const back = grp(body, 0, 4.8, -0.8);
  return { g: h, body, head, back, tip, legL, legR, armL, armR, anim(s) {
    walk({ body, legL, legR }, s, 0.7);
    const a = s.atk ?? 0;
    armR.rotation.x = a > 0 ? -1 - Math.sin(a * Math.PI) * 0.6 : -0.15;
    armL.rotation.x = a > 0 ? -1.5 * Math.sin(a * Math.PI) : s.moving ? Math.sin(s.t * 10) * 0.3 : 0;
    death(h, s);
  } };
}

// ======================================================================== wings (cosmetic)
/** Wings on a hero's back: membrane (bat), feather, flame, shards, crystal. Returns { g, anim(t, moving) }. */
export function wings(shape, X, x, Uc) {
  const g = new T.Group(); const sides = [];
  for (const sd of [-1, 1]) {
    const w = grp(g, sd * 0.3, 0, 0); sides.push(w);
    if (shape === "membrane") {
      const bone = M(x), skin = M(X, { side: T.DoubleSide });
      const tipsY = [2.2, 1.2, 0.1, -0.9], pts = [[0, 0, 0]];
      for (let i = 0; i < 4; i++) { const p = [sd * (2.2 + i * 0.5), tipsY[i], -0.4 - i * 0.1]; pts.push(p); limb(w, [0, 0, 0], p, 0.07, bone); }
      const pos = []; for (let i = 1; i < pts.length - 1; i++) pos.push(...pts[0], ...pts[i], ...pts[i + 1]);
      pos.push(...pts[0], ...pts[4], sd * 0.6, -1.2, -0.1);
      const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
      mesh(geo, skin, 0, 0, 0, w);
    } else if (shape === "feather") {
      const a = M(X, { side: T.DoubleSide }), b = M(x, { side: T.DoubleSide }), tipM = glowM(Uc, 0.5);
      for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) {
        const len = 1.4 + r * 0.6 - i * 0.08, f = mesh(box(0.32, len, 0.05), r === 2 ? b : a, 0, 0, -0.05 * r, w);
        const ang = -0.2 - i * 0.3; f.position.set(sd * (0.4 + i * 0.42), 1.4 - i * 0.35 - r * 0.15, -0.2 - r * 0.05); f.rotation.z = sd * (Math.PI / 2 + ang); f.translateY(len / 2);
        if (r === 2 && i < 3 && Uc) mesh(box(0.34, 0.25, 0.06), tipM, 0, len / 2 - 0.1, 0, f, false);
      }
    } else if (shape === "flame") {
      const flameM = [Uc ?? x, X].map((c) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(0.8), transparent: true, opacity: 0.75, blending: T.AdditiveBlending, depthWrite: false }));
      for (let i = 0; i < 6; i++) { const c = mesh(cone(0.4 - i * 0.03, 2.4 - i * 0.2, 5), flameM[i % 2], sd * (0.6 + i * 0.4), 1.4 - i * 0.35, -0.3, w, false); c.rotation.z = -sd * (0.9 + i * 0.25); c.userData.f = i; }
    } else if (shape === "shards" || shape === "crystal") {
      const m = shape === "crystal" ? M(X, { emissive: x, emissiveIntensity: 0.3, roughness: 0.15 }) : M(X, { emissive: Uc ?? X, emissiveIntensity: 0.25 });
      for (let i = 0; i < 6; i++) { const c = mesh(new T.OctahedronGeometry(0.35), m, sd * (0.6 + i * 0.4), 1.5 - i * 0.3, -0.3 - (shape === "shards" ? i * 0.1 : 0), w, false); c.scale.set(0.6, 2.4 - i * 0.2, 0.6); c.rotation.z = -sd * (0.8 + i * 0.25); c.userData.f = i; }
    }
  }
  return { g, anim(t, moving) {
    const flap = shape === "flame" || shape === "shards" ? 0.15 : moving ? 0.45 : 0.18;
    sides.forEach((w, i) => { const sd = i ? 1 : -1; w.rotation.y = sd * (-0.35 + Math.sin(t * (moving ? 7 : 2.2)) * flap); });
    if (shape === "flame" || shape === "shards") for (const w of sides) for (const c of w.children) if (c.userData.f !== undefined) c.position.y += Math.sin(t * 9 + c.userData.f) * 0.006;
  } };
}

// ======================================================================== pets (cosmetic)
/** A pet: bat, slime or fox, in a pet skin's colours (a, b, eye) with an extra (crown, horns, icecrown, eyes). */
export function pet(kind, a = "#5a3f73", b = "#2b1f3a", eye = "#ffd23f", extra) {
  const g = new T.Group(), A = M(a), B = M(b), E = glowM(eye, 2.5), body = grp(g);
  let headY = 1.2, parts = {};
  if (kind === "bat") {
    mesh(sph(0.55, 7), A, 0, 0, 0, body); for (const s of [-1, 1]) { mesh(cone(0.15, 0.45, 4), B, s * 0.25, 0.55, 0, body); mesh(sph(0.08, 4), E, s * 0.18, 0.1, 0.48, body); }
    parts.w = [-1, 1].map((s) => { const w = grp(body, s * 0.4, 0, 0); mesh(G("petwing", () => new T.CircleGeometry(0.9, 3)), M(b, { side: T.DoubleSide }), s * 0.7, 0, 0, w).rotation.x = Math.PI / 2; return w; });
    headY = 0.6;
  } else if (kind === "slime") {
    parts.blob = mesh(sph(0.8, 8), M(a, { roughness: 0.3, transparent: true, opacity: 0.85 }), 0, 0.6, 0, body); parts.blob.scale.set(1, 0.75, 1);
    for (const s of [-1, 1]) mesh(sph(0.1, 4), E, s * 0.25, 0.75, 0.65, body);
    headY = 1.2;
  } else {
    mesh(cap(0.35, 0.9, 6), A, 0, 0.7, 0, body).rotation.x = Math.PI / 2;
    const head = grp(body, 0, 1.0, 0.65); mesh(sph(0.36, 7), A, 0, 0, 0, head); mesh(cone(0.18, 0.5, 5), A, 0, -0.08, 0.38, head).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) { mesh(cone(0.12, 0.35, 4), B, s * 0.2, 0.35, -0.05, head); mesh(sph(0.06, 4), E, s * 0.15, 0.08, 0.3, head); }
    parts.tail = mesh(cone(0.22, 1, 5), B, 0, 0.9, -0.85, body); parts.tail.rotation.x = -2;
    parts.legs = [[-0.2, 0.3], [0.2, 0.3], [-0.2, -0.3], [0.2, -0.3]].map(([x, z]) => limb(body, [x, 0.6, z], [x, 0, z], 0.08, B));
    headY = 1.4;
  }
  if (extra === "crown") { const gm = metalM("#ffd23f"); mesh(cyl(0.22, 0.25, 0.15, 8), gm, 0, headY, kind === "fox" ? 0.65 : 0, body); }
  else if (extra === "horns") for (const s of [-1, 1]) mesh(cone(0.08, 0.4, 4), B, s * 0.22, headY, kind === "fox" ? 0.6 : 0, body).rotation.z = -s * 0.4;
  else if (extra === "icecrown") for (let i = 0; i < 3; i++) mesh(new T.OctahedronGeometry(0.1), glowM("#bfe8ff", 1.5), (i - 1) * 0.15, headY + 0.05, kind === "fox" ? 0.65 : 0, body).scale.set(0.6, 2, 0.6);
  return { g, anim(s) {
    if (kind === "bat") { body.position.y = 3 + Math.sin(s.t * 5) * 0.3; parts.w.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * Math.sin(s.t * 18) * 0.7)); }
    else if (kind === "slime") { const k = s.moving ? Math.abs(Math.sin(s.t * 8)) : 0.3 + 0.1 * Math.sin(s.t * 3); parts.blob.scale.set(1 + 0.15 * (1 - k), 0.65 + 0.25 * k, 1 + 0.15 * (1 - k)); body.position.y = s.moving ? k * 0.4 : 0; }
    else { parts.tail.rotation.y = Math.sin(s.t * 6) * 0.4; parts.legs.forEach((l, i) => (l.rotation.x = s.moving ? Math.sin(s.t * 14 + (i % 2 ? 0 : Math.PI) + (i > 1 ? Math.PI : 0)) * 0.5 : 0)); body.position.y = s.moving ? Math.abs(Math.sin(s.t * 14)) * 0.1 : 0; }
  } };
}
export const HEROES = { ashknight, gloomstalker, stormcaller, bonewright };

// ======================================================================== enemies
const BONE = 0xe8dcc0;
function skeleton(g, extra) {
  const bone = M(BONE), dark = M(0x2a2430), eye = glowM(0xff3b3b, 3);
  const body = grp(g);
  const legL = grp(body, -0.4, 2.4, 0); limb(legL, [0, 0, 0], [0, -2.2, 0.1], 0.16, bone); mesh(box(0.5, 0.25, 0.8), bone, 0, -2.25, 0.2, legL);
  const legR = grp(body, 0.4, 2.4, 0); limb(legR, [0, 0, 0], [0, -2.2, 0.1], 0.16, bone); mesh(box(0.5, 0.25, 0.8), bone, 0, -2.25, 0.2, legR);
  mesh(box(1.1, 0.4, 0.6), bone, 0, 2.5, 0, body);
  limb(body, [0, 2.6, 0], [0, 4.4, 0], 0.14, bone);
  for (let i = 0; i < 4; i++) mesh(tor(0.6 - i * 0.04, 0.07, Math.PI * 1.6), bone, 0, 3.4 + i * 0.32, 0.05, body).rotation.set(Math.PI / 2, 0, -Math.PI * 0.8 + Math.PI / 2);
  mesh(box(1.8, 0.25, 0.4), bone, 0, 4.6, 0, body);
  const head = grp(body, 0, 5.3, 0);
  mesh(sph(0.6, 8), bone, 0, 0, 0, head).scale.set(0.95, 1, 1.05);
  mesh(box(0.6, 0.3, 0.5), bone, 0, -0.45, 0.25, head);
  for (const s of [-1, 1]) { mesh(sph(0.16, 5), dark, s * 0.22, 0.05, 0.48, head); mesh(sph(0.07, 4), eye, s * 0.22, 0.05, 0.55, head); }
  const armR = grp(body, 0.9, 4.6, 0); limb(armR, [0, 0, 0], [0.15, -1.9, 0.4], 0.13, bone);
  const armL = grp(body, -0.9, 4.6, 0); limb(armL, [0, 0, 0], [-0.15, -1.9, 0.4], 0.13, bone);
  extra?.({ body, head, armR, armL });
  return { body, legL, legR, armR, armL, head };
}
export function ghoul() {
  const g = new T.Group();
  const flesh = M(0x6f8f5a), fleshD = M(0x4a6640), rag = M(0x3b2d3a), eye = glowM(0xff3b3b, 3);
  const b = grp(g);
  const legL = grp(b, -0.45, 2.2, 0); limb(legL, [0, 0, 0], [-0.1, -2, 0.3], 0.3, fleshD);
  const legR = grp(b, 0.45, 2.2, 0); limb(legR, [0, 0, 0], [0.15, -2, -0.2], 0.3, fleshD);
  mesh(cap(0.85, 1.4, 7), flesh, 0, 3.2, 0.2, b).rotation.x = 0.5;
  mesh(box(1.6, 1, 1.2), rag, 0, 2.4, 0, b);
  mesh(sph(0.7, 8), flesh, 0, 4.3, 1.1, b).scale.set(1, 0.9, 1.15);
  mesh(box(0.8, 0.25, 0.4), M(BONE), 0, 3.9, 1.65, b);
  for (const s of [-1, 1]) mesh(sph(0.12, 5), eye, s * 0.28, 4.45, 1.7, b);
  const aL = grp(b, -1, 3.6, 0.5); limb(aL, [0, 0, 0], [-0.3, -1.6, 1.4], 0.25, fleshD);
  const aR = grp(b, 1, 3.6, 0.5); limb(aR, [0, 0, 0], [0.3, -1.6, 1.4], 0.25, fleshD);
  for (const a of [aL, aR]) for (let i = 0; i < 3; i++) mesh(cone(0.08, 0.6, 4), M(BONE), (i - 1) * 0.15 + (a === aL ? -0.3 : 0.3), -1.8, 1.7, a).rotation.x = 1.6;
  const ph = Math.random() * 6;
  return { g, anim(s) {
    const t = s.t + ph;
    walk({ body: b, legL, legR }, s, 0.8);
    b.rotation.z = Math.sin(t * 3) * 0.08;
    const a = s.wind || s.atk || 0;
    aL.rotation.x = a ? -1.2 * Math.sin(a * Math.PI) : Math.sin(t * 4) * 0.3; aR.rotation.x = a ? -1.2 * Math.sin(a * Math.PI) : -Math.sin(t * 4) * 0.3;
    death(g, s);
  } };
}
export function archer() {
  const g = new T.Group(); let bow;
  const p = skeleton(g, ({ armL }) => {
    bow = grp(armL, -0.15, -1.9, 0.5);
    mesh(tor(1.6, 0.08, Math.PI * 0.9), M(0x5a3a22), 0, 0, 0, bow).rotation.set(0, Math.PI / 2, Math.PI / 2 - Math.PI * 0.45);
    mesh(cyl(0.02, 0.02, 3.1, 3), M(0xd8d0c0), 0, 0, -0.5, bow);
  });
  mesh(G("hoodA", () => new T.SphereGeometry(0.75, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6)), M(0x3a2e2a, { side: T.DoubleSide }), 0, 0.1, -0.05, p.head);
  return { g, anim(s) {
    walk(p, s, 0.8);
    const a = s.wind || 0;
    p.armL.rotation.x = a ? -1.5 : Math.sin(s.t * 3) * 0.1 - 0.2; p.armR.rotation.x = a ? -1.4 + a * 0.4 : -0.1;
    death(g, s);
  } };
}
export function shieldbearer() {
  const g = new T.Group();
  const p = skeleton(g, ({ armL, armR, head }) => {
    const sh = mesh(box(2.2, 3.4, 0.3), M(0x4a4048, { metalness: 0.4 }), -0.2, -1.2, 0.9, armL);
    mesh(box(0.5, 2.6, 0.1), M(0x8c2a35), -0.2, -1.2, 1.08, armL); mesh(cyl(0.3, 0.3, 0.2, 6), M(0xb8bfd0, { metalness: 0.7 }), -0.2, -0.6, 1.1, armL).rotation.x = Math.PI / 2;
    sh.castShadow = true;
    const spear = grp(armR, 0.15, -1.9, 0.4); mesh(cyl(0.08, 0.08, 6, 5), M(0x5a3a22), 0, 1.5, 0, spear); mesh(cone(0.22, 0.9, 5), M(0xb8bfd0, { metalness: 0.8 }), 0, 4.9, 0, spear);
    mesh(G("helmS", () => new T.SphereGeometry(0.7, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55)), M(0x6a6470, { metalness: 0.6 }), 0, 0.1, 0, head);
  });
  return { g, anim(s) {
    walk(p, s, 0.6);
    const a = s.wind || s.atk || 0;
    p.armR.rotation.x = a ? -1.6 * Math.sin(a * Math.PI) : -0.2;
    p.armL.rotation.x = -0.6;
    death(g, s);
  } };
}
export function hexer() {
  const g = new T.Group();
  const robe = M(0x3a2a4a), dark = M(0x1a1420), green = glowM(0x9aff5a, 3);
  const body = grp(g);
  const skirt = mesh(cone(1.5, 4.2, 8), robe, 0, 2.1, 0, body);
  mesh(cyl(0.7, 0.9, 1.6, 8), robe, 0, 4.4, 0, body);
  const head = grp(body, 0, 5.4, 0);
  mesh(cone(0.75, 1.6, 6), robe, 0, 0.3, -0.1, head);
  mesh(sph(0.45, 6), dark, 0, -0.1, 0.25, head);
  for (const s of [-1, 1]) mesh(sph(0.08, 4), green, s * 0.16, -0.05, 0.62, head);
  const armR = grp(body, 0.9, 4.8, 0); limb(armR, [0, 0, 0], [0.3, -1.6, 0.7], 0.24, robe);
  const staff = grp(armR, 0.3, -1.6, 0.8); mesh(cyl(0.08, 0.1, 5.2, 5), M(0x3a2a22), 0, 0.9, 0, staff);
  const orb = mesh(sph(0.35, 8), green, 0, 3.6, 0, staff);
  const armL = grp(body, -0.9, 4.8, 0); limb(armL, [0, 0, 0], [-0.3, -1.4, 0.8], 0.24, robe);
  return { g, anim(s) {
    body.position.y = 0.3 + Math.sin(s.t * 2.5) * 0.2; // floats
    skirt.rotation.y = s.t * 0.5;
    const a = s.wind || 0;
    armL.rotation.x = a ? -1.8 * a : -0.2; orb.scale.setScalar(1 + a * 0.8 + 0.1 * Math.sin(s.t * 8));
    death(g, s);
  } };
}
export function brute() {
  const g = new T.Group();
  const hide = M(0x6b4f7a), hideD = M(0x4a3456), bone = M(BONE), eye = glowM(0xffd23f, 3);
  const body = grp(g);
  const legL = grp(body, -1, 3, 0); limb(legL, [0, 0, 0], [-0.2, -2.6, 0], 0.7, hideD);
  const legR = grp(body, 1, 3, 0); limb(legR, [0, 0, 0], [0.2, -2.6, 0], 0.7, hideD);
  mesh(sph(2.2, 9), hide, 0, 5, 0, body).scale.set(1.2, 1, 1);
  mesh(sph(1.1, 8), hide, 0, 7, 1.2, body);
  for (const s of [-1, 1]) { mesh(sph(0.15, 5), eye, s * 0.4, 7.2, 2.2, body); mesh(cone(0.35, 2, 6), bone, s * 0.9, 8.1, 1, body).rotation.z = -s * 0.6; }
  const arms = [-1, 1].map((s) => { const a = grp(body, s * 2.3, 6, 0); limb(a, [0, 0, 0], [s * 0.7, -3.5, 1], 0.6, hideD); mesh(sph(0.75, 7), hideD, s * 0.7, -3.8, 1, a); mesh(box(1.8, 0.9, 1.8), bone, 0, 0.6, 0, a); return a; });
  const club = mesh(cap(0.4, 4, 6), bone, 0.7, -3.2, 2.6, arms[1]); club.rotation.x = 1.2;
  return { g, anim(s) {
    walk({ body, legL, legR }, s, 0.5);
    const a = s.wind || 0;
    arms[1].rotation.x = a ? -2.6 * a : s.atk ? -2.6 + 3 * s.atk : Math.sin(s.t * 2) * 0.1;
    arms[0].rotation.x = a ? -1.5 * a : 0;
    death(g, s);
  } };
}
export function guardian() {
  const g = new T.Group();
  const plate = M(0x4a4658, { metalness: 0.7, roughness: 0.4 }), trimC = gold(), eye = glowM(0xff8a1f, 4), cloth = M(0x5a1a22, { side: T.DoubleSide });
  const body = grp(g);
  const legL = leg(body, -0.8, plate, plate, 3), legR = leg(body, 0.8, plate, plate, 3);
  mesh(cyl(1.6, 1.2, 3.2, 8), plate, 0, 4.6, 0, body);
  mesh(box(1.6, 3, 0.2), cloth, 0, 2.6, 1.15, body);
  for (const s of [-1, 1]) { mesh(sph(1.05, 8), plate, s * 1.9, 6.1, 0, body).scale.set(1, 0.75, 1); mesh(cone(0.25, 1.2, 5), trimC, s * 2.2, 6.9, 0, body).rotation.z = -s * 0.4; }
  const head = grp(body, 0, 7.1, 0);
  mesh(cyl(0.75, 0.85, 1.6, 8), plate, 0, 0, 0, head); mesh(box(1, 0.15, 0.2), eye, 0, 0.1, 0.78, head); mesh(cone(0.85, 1, 8), plate, 0, 1.2, 0, head);
  const armR = grp(body, 2, 5.8, 0); limb(armR, [0, 0, 0], [0.3, -2.6, 0.6], 0.5, plate);
  const sword = grp(armR, 0.3, -2.8, 0.8); mesh(box(0.4, 7, 0.12), M(0x9aa0b0, { metalness: 0.9, roughness: 0.25 }), 0, 3.6, 0, sword); mesh(box(1.8, 0.3, 0.4), trimC, 0, 0.2, 0, sword); sword.rotation.x = 0.3;
  const armL = grp(body, -2, 5.8, 0); limb(armL, [0, 0, 0], [-0.3, -2.4, 0.6], 0.5, plate);
  return { g, anim(s) {
    walk({ body, legL, legR }, s, 0.6);
    const a = s.wind || 0;
    armR.rotation.x = a ? -2.8 * a : s.atk ? -2.8 + 3.5 * s.atk : -0.2;
    death(g, s);
  } };
}
export function king() {
  const g = new T.Group();
  const p = skeleton(g, ({ head, body }) => {
    const crown = grp(head, 0, 0.55, 0);
    mesh(cyl(0.62, 0.66, 0.35, 8), gold(), 0, 0, 0, crown);
    for (let i = 0; i < 6; i++) mesh(cone(0.12, 0.6, 4), gold(), Math.cos(i * 1.047) * 0.58, 0.4, Math.sin(i * 1.047) * 0.58, crown);
    mesh(sph(0.12, 6), glowM(0xb04aff, 3), 0, 0.1, 0.65, crown);
    const cape = mesh(G("capeK", () => new T.PlaneGeometry(3.4, 4.6, 2, 6)), M(0x4a1a5a, { side: T.DoubleSide }), 0, 2.8, -0.6, body); cape.rotation.x = 0.15;
    for (const s of [-1, 1]) mesh(sph(0.6, 7), gold(), s * 0.95, 4.7, 0, body).scale.set(1, 0.6, 1);
  });
  const scepter = grp(p.armR, 0.15, -1.9, 0.4); mesh(cyl(0.1, 0.1, 5, 5), gold(), 0, 1.2, 0, scepter); mesh(sph(0.45, 8), M(BONE), 0, 3.9, 0, scepter); mesh(sph(0.15, 6), glowM(0xb04aff, 3), 0, 3.9, 0.4, scepter);
  return { g, anim(s) {
    walk(p, s, 0.6);
    const a = s.wind || 0;
    p.armR.rotation.x = a ? -2.5 * a : s.atk ? -2.5 + 3 * s.atk : -0.3;
    p.armL.rotation.x = a ? -1.6 * a : 0;
    death(g, s);
  } };
}
function quad(g, hideC, darkC, eyeC, size) {
  const hide = M(hideC), dark = M(darkC), eye = glowM(eyeC, 3);
  const body = grp(g, 0, 0, 0);
  const torso = mesh(cap(0.9 * size, 2.4 * size, 7), hide, 0, 2.2 * size, 0, body); torso.rotation.x = Math.PI / 2;
  const head = grp(body, 0, 2.8 * size, 1.9 * size);
  mesh(sph(0.75 * size, 8), hide, 0, 0, 0, head);
  mesh(box(0.6 * size, 0.5 * size, 1 * size), dark, 0, -0.2 * size, 0.8 * size, head);
  for (const s of [-1, 1]) mesh(sph(0.12 * size, 5), eye, s * 0.3 * size, 0.2 * size, 0.62 * size, head);
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => { const L = grp(body, sx * 0.6 * size, 2 * size, sz * 1.3 * size); limb(L, [0, 0, 0], [0, -1.95 * size, 0.1], 0.25 * size, dark); return L; });
  return { body, head, legs, hide, dark };
}
export function hound() {
  const g = new T.Group();
  const q = quad(g, 0x5a3a3a, 0x2a1a1a, 0xff5a1f, 0.85);
  for (let i = 0; i < 5; i++) mesh(cone(0.12, 0.6, 4), M(0x2a1a1a), 0, 2.75, 0.6 - i * 0.45, q.body); // spine ridge
  for (const s of [-1, 1]) mesh(cone(0.18, 0.6, 4), q.dark, s * 0.4, 3.55, 1.5, q.body);
  return { g, anim(s) {
    const ph = s.t * 14;
    q.legs.forEach((L, i) => (L.rotation.x = s.moving ? Math.sin(ph + (i % 2 ? Math.PI : 0) + (i > 1 ? 0.5 : 0)) * 0.8 : 0));
    q.body.position.y = s.moving ? Math.abs(Math.sin(ph)) * 0.25 : 0;
    q.head.rotation.x = s.wind ? -0.5 : 0;
    death(g, s);
  } };
}
export function gorehorn() {
  const g = new T.Group();
  const q = quad(g, 0x6a4a3a, 0x3a2a22, 0xff3b3b, 1.3);
  const bone = M(BONE);
  for (const s of [-1, 1]) { const horn = mesh(cone(0.35, 2.4, 6), bone, s * 0.75, 0.6, 0.3, q.head); horn.rotation.set(1.1, 0, -s * 0.7); }
  mesh(sph(1.3, 8), M(0x4a3a30), 0, 3.6, 0.8, q.body).scale.set(1, 0.8, 1.2); // hump
  return { g, anim(s) {
    const ph = s.t * 9;
    q.legs.forEach((L, i) => (L.rotation.x = s.moving ? Math.sin(ph + (i % 2 ? Math.PI : 0)) * 0.6 : 0));
    q.head.rotation.x = s.wind ? 0.5 * s.wind : 0;
    death(g, s);
  } };
}
export function imp() {
  const g = new T.Group();
  const red = M(0xb83a2a), dark = M(0x5a1a14), eye = glowM(0xffd23f, 3), wing = M(0x3a1410, { side: T.DoubleSide });
  const body = grp(g);
  mesh(sph(1, 8), red, 0, 3, 0, body).scale.set(1, 1.2, 0.9);
  const head = grp(body, 0, 4.4, 0.2); mesh(sph(0.7, 8), red, 0, 0, 0, head);
  for (const s of [-1, 1]) { mesh(sph(0.12, 5), eye, s * 0.25, 0.1, 0.6, head); mesh(cone(0.15, 0.8, 4), dark, s * 0.4, 0.6, 0, head).rotation.z = -s * 0.4; }
  const wings = [-1, 1].map((s) => { const w = grp(body, s * 0.5, 3.5, -0.6); const m = mesh(G("wingI", () => new T.CircleGeometry(1.8, 3)), wing, s * 1.2, 0.4, 0, w); m.rotation.y = s * 0.3; return w; });
  limb(body, [-0.5, 2.2, 0], [-0.6, 0.8, 0.2], 0.22, dark); limb(body, [0.5, 2.2, 0], [0.6, 0.8, 0.2], 0.22, dark);
  const tail = mesh(cone(0.15, 1.8, 4), dark, 0, 2.4, -1, body); tail.rotation.x = -1;
  return { g, anim(s) {
    body.position.y = 1.2 + Math.sin(s.t * 6) * 0.3;
    wings.forEach((w, i) => (w.rotation.y = (i ? -1 : 1) * (0.3 + Math.sin(s.t * 18) * 0.6)));
    death(g, s);
  } };
}
export const ENEMY_MODELS = { ghoul, archer, brute, guardian, king, hound, hexer, gorehorn, shieldbearer, imp };
/** model height multiplier per kind relative to its sim radius (bosses are big) */
export const ENEMY_SCALE = { ghoul: 1, archer: 1, brute: 1, guardian: 1.45, king: 1.9, hound: 1, hexer: 1, gorehorn: 1, shieldbearer: 1.1, imp: 1 };

// ======================================================================== summons
export function raven() {
  const g = new T.Group(); const black = M(0x1a1820), eye = glowM(0x7ad8ff, 3), body = grp(g, 0, 4, 0);
  mesh(sph(0.6, 6), black, 0, 0, 0, body).scale.set(0.8, 0.8, 1.4); mesh(sph(0.4, 6), black, 0, 0.3, 0.8, body); mesh(cone(0.12, 0.5, 4), M(0x3a3a3a), 0, 0.25, 1.3, body).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) mesh(sph(0.07, 4), eye, s * 0.18, 0.4, 1.05, body);
  const wings = [-1, 1].map((s) => { const w = grp(body, s * 0.4, 0.1, 0); mesh(box(1.6, 0.06, 0.7), black, s * 0.8, 0, 0, w); return w; });
  return { g, anim(s) { body.position.y = 4 + Math.sin(s.t * 6) * 0.4; wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * Math.sin(s.t * 20) * 0.7)); } };
}
export function construct(kind) {
  const g = new T.Group(); const bone = M(BONE), green = glowM(0x7dff9a, 2.5), dark = M(0x3a3440);
  mesh(cyl(1.4, 1.8, 1, 6), dark, 0, 0.5, 0, g);
  mesh(cyl(0.6, 0.9, 3, 6), bone, 0, 2.5, 0, g);
  const top = mesh(sph(0.9, 8), bone, 0, 4.6, 0, g);
  for (const s of [-1, 1]) mesh(sph(0.15, 5), green, s * 0.3, 4.7, 0.8, g);
  if (kind === 3 || kind === 4) mesh(sph(0.5, 8), green, 0, 5.8, 0, g);
  return { g, anim(s) { top.rotation.y = s.t * 1.5; } };
}
