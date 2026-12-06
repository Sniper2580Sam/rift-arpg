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
const steel = () => M(0xb8bfd0, { metalness: 0.75, roughness: 0.35 });
const gold = () => M(0xd9a838, { metalness: 0.8, roughness: 0.3 });

export function ashknight(cos = {}) {
  const h = new T.Group();
  const st = steel(), dark = M(0x565b74, { metalness: 0.6, roughness: 0.45 }), red = M(cos.cloth ?? 0xc4473a), leather = M(0x5a4656), skin = M(0xd4a37a);
  const body = grp(h);
  const legL = leg(body, -0.55, dark, st), legR = leg(body, 0.55, dark, st);
  mesh(cyl(1.05, 0.85, 2.4, 8), st, 0, 3.8, 0, body);
  mesh(box(1.1, 2.4, 0.15), red, 0, 3.1, 0.88, body).rotation.x = -0.08;
  mesh(cyl(0.95, 0.95, 0.35, 8), leather, 0, 2.75, 0, body); mesh(sph(0.22, 6), gold(), 0, 2.75, 0.95, body);
  for (const s of [-1, 1]) mesh(sph(0.75, 8), st, s * 1.25, 4.9, 0, body).scale.set(1, 0.7, 1);
  const head = grp(body, 0, 5.8, 0);
  mesh(sph(0.72, 10), skin, 0, 0, 0.05, head);
  mesh(box(0.9, 0.35, 0.3), M(0x3e2a1e), 0, -0.45, 0.55, head);
  mesh(G("helm", () => new T.SphereGeometry(0.88, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)), st, 0, 0.05, 0, head);
  for (const s of [-1, 1]) mesh(box(0.2, 0.8, 0.8), st, s * 0.78, -0.3, 0, head);
  mesh(cone(0.35, 1.8, 6), red, 0, 1, -0.4, head).rotation.x = -0.9;
  for (const s of [-1, 1]) mesh(sph(0.09, 5), M(0x111111), s * 0.28, 0.05, 0.68, head);
  const armR = grp(body, 1.35, 4.7, 0); limb(armR, [0, 0, 0], [0.2, -1.9, 0.5], 0.34, st); mesh(sph(0.34, 6), leather, 0.25, -2.1, 0.6, armR);
  const sword = grp(armR, 0.25, -2.1, 0.6);
  mesh(box(0.22, 4.2, 0.08), M(0xdfe6f2, { metalness: 0.9, roughness: 0.2 }), 0, 2.3, 0, sword);
  mesh(box(1.2, 0.18, 0.25), gold(), 0, 0.2, 0, sword); mesh(cyl(0.1, 0.1, 0.7, 5), leather, 0, -0.2, 0, sword); mesh(sph(0.17, 6), glowM(0xff6a1f, 2), 0, -0.6, 0, sword);
  sword.rotation.x = 0.35;
  const armL = grp(body, -1.35, 4.7, 0); limb(armL, [0, 0, 0], [-0.2, -1.8, 0.5], 0.34, st);
  const shield = mesh(cyl(1.15, 1.15, 0.22, 12), red, -0.45, -1.7, 0.75, armL); shield.rotation.order = "YXZ"; shield.rotation.set(Math.PI / 2, -0.6, 0.3);
  mesh(cyl(0.35, 0.35, 0.3, 8), gold(), -0.45, -1.7, 0.75, armL).rotation.set(Math.PI / 2, 0, 0);
  const cape = mesh(G("cape", () => new T.PlaneGeometry(2.3, 4.2, 2, 6)), M(cos.cape ?? 0x8c2a35, { side: T.DoubleSide }), 0, 3.2, -0.95, body); cape.rotation.x = 0.12;
  return { g: h, anim(s) {
    walk({ body, legL, legR }, s);
    // a big overhead swing: wind back, then cut down and across
    const a = s.atk ?? 0;
    // a swing: a runs 1 -> 0 over the attack; the sword starts raised and cuts down across
    armR.rotation.x = a > 0 ? -2.4 * a + 0.5 * (1 - a) : s.moving ? -Math.sin(s.t * 10) * 0.4 : -0.2 + Math.sin(s.t * 1.7) * 0.05;
    armR.rotation.z = a > 0 ? -0.5 * Math.sin(a * Math.PI) : 0;
    cape.rotation.x = 0.12 + (s.moving ? 0.5 : Math.sin(s.t * 1.5) * 0.05);
    head.rotation.y = Math.sin(s.t * 0.7) * 0.15;
    death(h, s);
  } };
}

export function gloomstalker(cos = {}) {
  const h = new T.Group();
  const leather = M(0x5a4030), dark = M(0x2e2a26), cloak = M(cos.cloth ?? 0x2f4a3a, { side: T.DoubleSide }), skin = M(0xe0b08a), wood = M(0x6a4a2a);
  const body = grp(h);
  const legL = leg(body, -0.45, dark, leather), legR = leg(body, 0.45, dark, leather);
  mesh(cyl(0.85, 0.7, 2.3, 8), leather, 0, 3.75, 0, body);
  mesh(cyl(0.8, 0.8, 0.3, 8), dark, 0, 2.7, 0, body);
  for (let i = 0; i < 3; i++) mesh(box(0.25, 0.25, 0.1), M(0xc0a060, { metalness: 0.6 }), -0.4 + i * 0.4, 2.7, 0.8, body);
  const strap = mesh(box(0.25, 3, 0.1), dark, 0, 3.8, 0.78, body); strap.rotation.z = 0.6;
  // quiver
  const qv = mesh(cyl(0.35, 0.3, 2.2, 6), leather, 0.5, 4.2, -0.9, body); qv.rotation.z = -0.4;
  for (let i = 0; i < 4; i++) mesh(cone(0.08, 0.5, 4), M(0xd8d0c0), 0.9 + i * 0.08, 5.4 + i * 0.05, -0.95 + (i % 2) * 0.12, body);
  const head = grp(body, 0, 5.55, 0);
  mesh(sph(0.62, 10), skin, 0, 0, 0.05, head);
  const hood = mesh(G("hood", () => new T.SphereGeometry(0.82, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)), cloak, 0, 0.08, -0.08, head); hood.rotation.x = -0.25;
  mesh(cone(0.5, 1, 6), cloak, 0, 0.4, -0.75, head).rotation.x = -2.2;
  mesh(box(0.9, 0.3, 0.2), M(0x2a2420), 0, -0.25, 0.55, head); // face mask
  for (const s of [-1, 1]) mesh(sph(0.08, 5), M(0x111111), s * 0.24, 0.1, 0.6, head);
  for (const s of [-1, 1]) mesh(box(1.2, 0.35, 1.1), leather, s * 0.95, 4.85, 0, body);
  const armR = grp(body, 1.1, 4.7, 0); limb(armR, [0, 0, 0], [0.15, -1.9, 0.6], 0.3, leather);
  const armL = grp(body, -1.1, 4.7, 0); limb(armL, [0, 0, 0], [-0.1, -1.6, 1.0], 0.3, leather);
  // longbow held out front in the left hand
  const bow = grp(armL, -0.1, -1.6, 1.1);
  mesh(tor(2.1, 0.09, Math.PI * 0.9), wood, 0, 0, 0, bow).rotation.set(0, Math.PI / 2, Math.PI / 2 - Math.PI * 0.45);
  mesh(cyl(0.02, 0.02, 4.1, 3), M(0xe8e0d0), -0.0, 0, -0.65, bow);
  const cape = mesh(G("cape2", () => new T.PlaneGeometry(2.0, 3.8, 2, 6)), cloak, 0, 3.4, -0.85, body); cape.rotation.x = 0.1;
  return { g: h, anim(s) {
    walk({ body, legL, legR }, s);
    const a = s.atk ?? 0;
    armL.rotation.x = a > 0 ? -1.2 : s.moving ? Math.sin(s.t * 10) * 0.3 : -0.3;
    armR.rotation.x = a > 0 ? -1.3 + Math.sin(a * Math.PI) * 0.8 : s.moving ? -Math.sin(s.t * 10) * 0.4 : -0.1;
    cape.rotation.x = 0.1 + (s.moving ? 0.55 : Math.sin(s.t * 1.5) * 0.05);
    death(h, s);
  } };
}

export function stormcaller(cos = {}) {
  const h = new T.Group();
  const robe = M(cos.cloth ?? 0x2a3a6a), trim = M(0xc8a050, { metalness: 0.6, roughness: 0.4 }), skin = M(0xd8a888), wood = M(0x4a3426);
  const body = grp(h);
  const legL = leg(body, -0.4, M(0x22222a), M(0x3a2a22)), legR = leg(body, 0.4, M(0x22222a), M(0x3a2a22));
  const skirt = mesh(cyl(0.9, 1.6, 3.2, 10), robe, 0, 1.9, 0, body);
  mesh(cyl(1.62, 1.62, 0.18, 10), trim, 0, 0.35, 0, body);
  mesh(cyl(0.85, 0.95, 2.1, 8), robe, 0, 4.4, 0, body);
  mesh(cyl(0.92, 0.92, 0.3, 8), trim, 0, 3.5, 0, body);
  for (const s of [-1, 1]) mesh(sph(0.62, 8), robe, s * 1.05, 5.2, 0, body).scale.set(1, 0.75, 1);
  const head = grp(body, 0, 6.05, 0);
  mesh(sph(0.62, 10), skin, 0, 0, 0.05, head);
  const beard = mesh(cone(0.45, 1.3, 6), M(0xd8d0c8), 0, -0.75, 0.38, head); beard.rotation.x = Math.PI + 0.25;
  const hat = mesh(cone(0.85, 2.4, 8), robe, 0, 1.2, -0.1, head); hat.rotation.x = -0.2;
  mesh(cyl(1.2, 1.2, 0.12, 12), robe, 0, 0.35, 0, head);
  for (const s of [-1, 1]) mesh(sph(0.08, 5), M(0x111111), s * 0.23, 0.1, 0.6, head);
  const armR = grp(body, 1.15, 5, 0); limb(armR, [0, 0, 0], [0.25, -1.8, 0.5], 0.32, robe);
  const staff = grp(armR, 0.3, -1.9, 0.6);
  mesh(cyl(0.11, 0.13, 6.4, 6), wood, 0, 1.2, 0, staff);
  const orb = mesh(sph(0.42, 10), glowM(0x7ad8ff, 3), 0, 4.6, 0, staff);
  for (let i = 0; i < 3; i++) { const p = mesh(cone(0.1, 0.8, 4), trim, Math.cos(i * 2.1) * 0.35, 4.2, Math.sin(i * 2.1) * 0.35, staff); p.rotation.z = Math.cos(i * 2.1) * 0.4; p.rotation.x = -Math.sin(i * 2.1) * 0.4; }
  const armL = grp(body, -1.15, 5, 0); limb(armL, [0, 0, 0], [-0.25, -1.8, 0.4], 0.32, robe); mesh(sph(0.3, 6), skin, -0.28, -2.05, 0.45, armL);
  return { g: h, orb, anim(s) {
    walk({ body, legL, legR }, s, 0.6);
    skirt.scale.x = 1 + (s.moving ? Math.sin(s.t * 10) * 0.04 : 0);
    const a = s.atk ?? 0;
    armR.rotation.x = a > 0 ? -0.9 - Math.sin(a * Math.PI) * 0.7 : -0.15 + Math.sin(s.t * 1.7) * 0.05;
    armL.rotation.x = a > 0 ? -1.4 * Math.sin(a * Math.PI) : s.moving ? Math.sin(s.t * 10) * 0.3 : 0;
    orb.scale.setScalar(1 + 0.12 * Math.sin(s.t * 6) + (a > 0 ? 0.4 * Math.sin(a * Math.PI) : 0));
    death(h, s);
  } };
}

export function bonewright(cos = {}) {
  const h = new T.Group();
  const bone = M(0xe8dcc0), robe = M(cos.cloth ?? 0x3a2e40), dark = M(0x22202a), skin = M(0xb89a88), green = glowM(0x7dff9a, 2.5);
  const body = grp(h);
  const legL = leg(body, -0.45, dark, bone), legR = leg(body, 0.45, dark, bone);
  mesh(cyl(0.95, 1.3, 2.6, 8), robe, 0, 2.2, 0, body);
  mesh(cyl(0.85, 0.9, 2.1, 8), robe, 0, 4.3, 0, body);
  for (let i = 0; i < 4; i++) mesh(box(1.5 - i * 0.12, 0.14, 0.2), bone, 0, 4.9 - i * 0.35, 0.78, body); // ribcage plate
  for (const s of [-1, 1]) { mesh(sph(0.7, 8), bone, s * 1.1, 5.15, 0, body).scale.set(1, 0.6, 1); for (let i = 0; i < 3; i++) mesh(cone(0.12, 0.7, 4), bone, s * (1.0 + i * 0.25), 5.6, -0.1, body).rotation.z = -s * 0.5; }
  const head = grp(body, 0, 5.95, 0);
  mesh(sph(0.6, 10), skin, 0, 0, 0.05, head);
  const hood = mesh(G("hood", () => new T.SphereGeometry(0.82, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)), robe, 0, 0.08, -0.08, head); hood.rotation.x = -0.25;
  mesh(sph(0.42, 8), bone, 0, 0.55, 0.35, head).scale.set(1, 0.8, 0.9); // skull worn as a mask brow
  for (const s of [-1, 1]) mesh(sph(0.09, 5), green, s * 0.22, 0.08, 0.6, head);
  const armR = grp(body, 1.1, 4.9, 0); limb(armR, [0, 0, 0], [0.25, -1.8, 0.5], 0.3, robe);
  const staff = grp(armR, 0.3, -1.9, 0.6);
  mesh(cyl(0.1, 0.12, 6, 6), bone, 0, 1.1, 0, staff); mesh(sph(0.5, 8), bone, 0, 4.3, 0, staff); for (const s of [-1, 1]) mesh(sph(0.1, 5), green, s * 0.18, 4.35, 0.42, staff);
  const armL = grp(body, -1.1, 4.9, 0); limb(armL, [0, 0, 0], [-0.25, -1.8, 0.4], 0.3, robe); mesh(sph(0.28, 6), bone, -0.28, -2.05, 0.45, armL);
  return { g: h, anim(s) {
    walk({ body, legL, legR }, s, 0.7);
    const a = s.atk ?? 0;
    armR.rotation.x = a > 0 ? -1 - Math.sin(a * Math.PI) * 0.6 : -0.15;
    armL.rotation.x = a > 0 ? -1.5 * Math.sin(a * Math.PI) : s.moving ? Math.sin(s.t * 10) * 0.3 : 0;
    death(h, s);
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
