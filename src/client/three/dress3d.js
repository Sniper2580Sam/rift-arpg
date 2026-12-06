// Character builder → low-poly hero. Builds the class model with your skin and hair colours, then gives it your
// face (head shape, jaw, ears, eyes, brows, nose, mouth), hair, beard, marks and body (sex, build, height, bust,
// glutes, proportions), and hides the class headgear when you ask. Same flat-shaded style as models.js.
// Visual only. The Look data (src/sim/look.ts) stays renderer-agnostic; this is the 3D reading of it.
import * as T from "three";
import { HEROES, M, mesh, box, cyl, cone, sph } from "./models.js";
import { lookColor, lookOpt, slider } from "../../sim/look";

const glowM = (c, k = 2.5) => M(c, { emissive: c, emissiveIntensity: k });
const mix = (a, b, k) => "#" + new T.Color(a).lerp(new T.Color(b), k).getHexString();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** build presets: width of the trunk, depth */
const BUILD = { slim: [0.88, 0.9], average: [1, 1], athletic: [1.06, 1], broad: [1.16, 1.06], stout: [1.2, 1.18] };
const HEIGHT = { short: 0.92, medium: 1, tall: 1.07 };
/** head shape: sphere scale (x, y, z), jaw width and length */
const HEAD = {
  oval: [[0.95, 1.06, 1], 0.78, 1], round: [[1.05, 1, 1.03], 0.86, 0.9], square: [[1.04, 1, 1], 0.95, 0.95],
  long: [[0.92, 1.14, 1], 0.74, 1.12], heart: [[1.04, 1.02, 1], 0.64, 1.05], angular: [[1, 1.04, 1], 0.88, 1.08],
};
/** face presets: eye size, eye tilt, brow lift, brow tilt, mouth curve */
const FACE = {
  stern: [1, 0, -0.03, 0.15, 0], gentle: [1.1, -0.05, 0.03, -0.1, 0.15], sharp: [0.85, 0.18, 0, 0.25, 0.05], weathered: [0.92, 0, -0.02, 0, -0.05],
  youthful: [1.2, 0, 0.05, -0.05, 0.1], hollow: [1, 0, 0, 0.05, -0.08], proud: [0.95, 0.08, 0.02, 0.1, 0.05], grim: [0.9, 0.1, -0.05, 0.3, -0.15],
};

/** The class hero in your look. P: palette from the cosmetics (heroLook3D); look: the builder's Look (or none). */
export function dressedHero(cls, P, look) {
  const make = HEROES[cls] ?? HEROES.ashknight;
  if (!look) return make(P);
  const m = make({ ...P, skin: lookColor(look, "skin"), hair: lookColor(look, "hairColor") });
  dress(m, look);
  return m;
}

/** A short key for the parts of a look that change the model (for actor caches). */
export const lookKey = (look) => (look ? JSON.stringify([look.sex, look.body, look.height, look.head, look.face, look.skin, look.eyes, look.eyes2, look.brows, look.hair, look.hairColor, look.beard, look.marks, look.markColor, look.hideHelm, look.sliders]) : "");

function dress(m, l) {
  const { head, body } = m, S = (id) => slider(l, id), fem = l.sex === "female";
  const gearOn = !l.hideHelm;
  // headgear and the stand-in face
  head.traverse((o) => { if (o.userData.lk === "face") o.visible = false; if (o.userData.lk === "gear" && !gearOn) o.visible = false; });
  const hasGear = gearOn && head.children.some((o) => o.userData.lk === "gear");
  const skull = head.children.find((o) => o.isMesh && o.geometry?.type === "SphereGeometry" && o.userData.lk === undefined);
  const R = skull?.geometry.parameters.radius ?? 0.62;
  const skin = lookColor(l, "skin"), hairC = lookColor(l, "hairColor"), ink = lookColor(l, "markColor");
  const skinM = M(skin), hairM = M(hairC, { roughness: 0.95 }), F = FACE[l.face] ?? FACE.stern;
  const face = new T.Group(); face.position.set(0, 0, 0.05); head.add(face);
  const f = (geo, mat, x, y, z) => mesh(geo, mat, x, y, z, face, false);

  // ---- body: sex, build, height and proportions
  const [bw0, bd0] = BUILD[l.body] ?? BUILD.average;
  const w = bw0 * (fem ? 0.9 : 1) * (1 + S("shoulders") * 0.06 + S("weight") * 0.16 + S("muscle") * 0.06);
  const d = bd0 * (1 + S("weight") * 0.2);
  const hgt = (HEIGHT[l.height] ?? 1) * (fem ? 0.96 : 1) * (1 + S("height") * 0.1);
  body.scale.set(w, hgt, d);
  const hs = (fem ? 0.97 : 1) * (1 + S("headSize") * 0.18);
  head.scale.set(hs / w, hs / hgt, hs / d);
  // legs: length (the body rides up so the feet stay on the ground), thickness by weight, boot size
  const legK = 1 + S("legs") * 0.3, lift = (legK - 1) * 2.3;
  for (const lg of [m.legL, m.legR]) if (lg) { lg.scale.set(1 + S("weight") * 0.1, legK, 1 + S("weight") * 0.1); const boot = lg.children[1]; if (boot) boot.scale.setScalar(1 + S("footSize") * 0.5); }
  if (lift) { const anim = m.anim; m.anim = (st) => { anim(st); body.position.y += lift; }; body.position.y += lift; }
  // arms: thickness (muscle and weight add to it); shoulders: pad size and spread
  const armT = 1 + S("arms") * 0.45 + S("muscle") * 0.25 + S("weight") * 0.15;
  for (const ar of [m.armL, m.armR]) { const limb = ar?.children[0]; if (limb?.isMesh) limb.scale.set(armT, 1, armT); }
  for (const o of body.children) if (o.isMesh && o.geometry?.type === "SphereGeometry" && Math.abs(o.position.x) > 0.9 && o.position.y > 4.6) { const k = 1 + S("shoulders") * 0.3 + S("muscle") * 0.15; o.scale.multiplyScalar(k); o.position.x *= 1 + S("shoulders") * 0.12; }
  // neck: a skin column under the head, longer or thicker with the sliders
  const neckExt = S("neckLength") * 0.5;
  head.position.y += neckExt;
  const neck = mesh(cyl(0.3 * (1 + S("neckWidth") * 0.5), 0.36 * (1 + S("neckWidth") * 0.5), 1.1 + neckExt, 8), M(lookColor(l, "skin")), 0, head.position.y - 0.75 - neckExt * 0.5, 0, body);
  neck.userData.lk = "neck";
  // chest, bust, waist, hips, glutes: reshape the torso and the clothing or armour over it (one smooth bulge per
  // layer, so nothing pokes through); the amounts stay inside a natural, rounded range
  const torso = body.children.filter((o) => o.isMesh && o.geometry?.type === "CylinderGeometry" && o.position.y > 3.4 && o.position.y < 4.8 && o.userData.lk !== "neck").sort((a, b) => b.geometry.parameters.radiusTop - a.geometry.parameters.radiusTop)[0];
  const chestY = torso ? torso.position.y + torso.geometry.parameters.height * 0.1 : 4.1;
  reshape(body, {
    bust: clamp((fem ? 0.55 : 0) + S("bust") * 0.45, 0, 1), glutes: clamp((fem ? 0.45 : 0.15) + S("glutes") * 0.4, 0, 1),
    waist: S("waist") + (fem ? -0.25 : 0), hips: S("hips") + (fem ? 0.3 : 0), chest: S("chest"), chestY,
  });

  // ---- head shape and jaw
  const [hsx, jw0, jl0] = HEAD[l.head] ?? HEAD.oval;
  if (skull) skull.scale.set(hsx[0] * (1 + S("forehead") * 0.08), hsx[1] * (1 + S("forehead") * 0.14), hsx[2]);
  const jawW = jw0 * (fem ? 0.86 : 1) * (1 + S("jawWidth") * 0.3) * (1 + S("cheekbones") * 0.1);
  const jawL = jl0 * (fem ? 0.92 : 1) * (1 + S("chin") * 0.3);
  const jaw = f(sph(R * 0.78, 9), skinM, 0, -R * 0.42, R * 0.12);
  jaw.scale.set(jawW, 0.62 * jawL, 0.86);
  if (S("cheekbones") > 0.1) for (const sd of [-1, 1]) f(sph(R * 0.3, 7), skinM, sd * R * 0.62, -R * 0.1, R * 0.55).scale.set(1, 0.8 + S("cheekbones") * 0.3, 0.8);
  // ears (hidden under a helm or hood)
  if (!hasGear) {
    const es = 1 + S("earSize") * 0.55, ep = Math.max(0, S("earPoint"));
    for (const sd of [-1, 1]) {
      f(sph(R * 0.2, 6), skinM, sd * R * 0.98, -R * 0.02, -R * 0.05).scale.set(0.5 * es, 1 * es, 0.8 * es);
      if (ep > 0.05) { const tip = f(cone(R * 0.12 * es, R * (0.35 + ep * 0.6), 5), skinM, sd * R * (1.02 + ep * 0.18), R * (0.18 + ep * 0.22), -R * 0.08); tip.rotation.z = -sd * (0.7 + ep * 0.2); }
    }
  }

  // ---- eyes, brows, nose, mouth
  const es = F[0] * (1 + S("eyeSize") * 0.22) * (fem ? 1.08 : 1);
  const ex = R * 0.36 * (1 + S("eyeSpacing") * 0.28), ey = R * 0.1, ez = R * (0.9 - S("eyeDepth") * 0.1);
  const tilt = F[1] + S("eyeTilt") * 0.25;
  for (const sd of [-1, 1]) {
    const id = sd < 0 ? l.eyes : l.eyes2, col = lookColor(l, sd < 0 ? "eyes" : "eyes2"), glow = lookOpt("eyes", id)?.glow;
    const eg = new T.Group(); eg.position.set(sd * ex, ey, ez); eg.rotation.z = sd * tilt; face.add(eg);
    mesh(sph(R * 0.16 * es, 8), M("#f4efe6", { roughness: 0.4 }), 0, 0, 0, eg, false).scale.set(1.25, 0.8, 0.45);
    mesh(sph(R * 0.1 * es, 8), glow ? glowM(col, 3) : M(col, { roughness: 0.3 }), 0, 0, R * 0.05, eg, false).scale.set(1, 1, 0.5);
    mesh(sph(R * 0.045 * es, 6), glow ? glowM("#ffffff", 2) : M("#100a10"), 0, 0, R * 0.085, eg, false).scale.set(1, 1, 0.5);
    if (S("eyeDepth") > 0.2) mesh(sph(R * 0.2 * es, 8), M(mix(skin, "#000000", 0.25)), 0, R * 0.06, -R * 0.03, eg, false).scale.set(1.3, 0.55, 0.4);
    // brows in the hair colour
    if (l.brows !== "none") {
      const th = (l.brows === "thick" ? 0.075 : l.brows === "straight" ? 0.045 : 0.055) * (fem ? 0.8 : 1);
      const by = ey + R * (0.24 + F[2] + S("browHeight") * 0.14);
      const br = f(box(R * 0.36, R * th * 1.6, R * 0.08), hairM, sd * ex, by, ez + R * 0.04);
      br.rotation.z = sd * (F[3] + (l.brows === "angled" ? 0.25 : 0)) * -1 + (l.brows === "arched" ? sd * -0.15 : 0);
      if (l.brows === "split" && sd < 0) f(box(R * 0.04, R * 0.2, R * 0.1), skinM, sd * ex + R * 0.02, by, ez + R * 0.06);
    }
  }
  const nl = 1 + S("noseLength") * 0.35, nw = 1 + S("noseWidth") * 0.4;
  const nose = f(cone(R * 0.12 * nw, R * 0.42 * nl, 4), M(mix(skin, "#ffffff", 0.04)), 0, -R * 0.12, R * 0.98);
  nose.rotation.x = 1.25 - S("noseTip") * 0.35 - S("noseBridge") * 0.15; nose.scale.set(1, 1, 0.8);
  const lips = (1 + S("lips") * 0.9) * (fem ? 1.35 : 1), mw = (1 + S("mouthWidth") * 0.55) * (fem ? 0.9 : 1);
  const lipM = M(mix(skin, fem ? "#a8304a" : "#6a2a2a", fem ? 0.35 : 0.25));
  const my = -R * (0.42 + S("noseLength") * 0.04);
  const mouth = f(box(R * 0.42 * mw, R * 0.05 * lips, R * 0.08), lipM, 0, my, R * 0.86);
  mouth.rotation.z = 0;
  if (Math.abs(F[4]) > 0.02) for (const sd of [-1, 1]) f(box(R * 0.06, R * 0.04 * lips, R * 0.06), lipM, sd * R * 0.22 * mw, my + F[4] * R * 0.4, R * 0.84);
  if (fem || S("lips") > 0.3) f(box(R * 0.36 * mw, R * 0.045 * lips, R * 0.07), lipM, 0, my - R * 0.06 * lips, R * 0.85);
  // age: lines on the brow and by the mouth
  const age = S("age") + (l.face === "weathered" ? 0.5 : 0);
  if (age > 0.2) {
    const lineM = M(mix(skin, "#000000", 0.25));
    for (let i = 0; i < Math.round(age * 3); i++) f(box(R * 0.5, R * 0.02, R * 0.04), lineM, 0, R * (0.5 + i * 0.09), R * 0.86 - i * R * 0.04);
    for (const sd of [-1, 1]) f(box(R * 0.025, R * 0.22, R * 0.04), lineM, sd * R * 0.3, my + R * 0.1, R * 0.8).rotation.z = sd * 0.35;
  }

  // ---- marks (scars, tattoos, paint, glowing veins)
  for (const id of l.marks) mark(f, id, R, ex, ey, ez, my, skin, ink);

  // ---- beard (in the hair colour)
  beard(f, l.beard, R, hairM, hairC, skin, my, jawW, jawL);

  // ---- hair
  hair(f, l.hair, R, hairM, hasGear);
}

const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** Swap each torso-layer mesh (cylinders and boxes) for a finer copy and push its vertices: bust and glutes as soft
 *  bulges on the front and back, waist, hips and chest as width changes. Every layer gets the same displacement
 *  (in body space), so armour, cloth, belts and tabards stay together. */
function reshape(body, o) {
  if (!o.bust && !o.glutes && !o.waist && !o.hips && !o.chest) return;
  const v = new T.Vector3(), inv = new T.Matrix4();
  const hipY = 2.85, waistY = 3.3;
  for (const mh of [...body.children]) {
    if (!mh.isMesh || mh.userData.lk === "neck" || mh.userData.lk === "gear") continue;
    const g0 = mh.geometry, ty = g0?.type, P = g0?.parameters;
    let g;
    if (ty === "CylinderGeometry") g = new T.CylinderGeometry(P.radiusTop, P.radiusBottom, P.height, P.radialSegments * 3, 10);
    else if (ty === "BoxGeometry") g = new T.BoxGeometry(P.width, P.height, P.depth, 4, 8, 2);
    else if (ty === "SphereGeometry" && Math.abs(mh.position.x) < 0.9 && mh.position.y < 3.2 && mh.position.y > 2.4) g = null; // belt buckle: just move it
    else continue;
    mh.updateMatrix(); inv.copy(mh.matrix).invert();
    const move = (x, y, z) => {
      let dx = 0, dz = 0;
      // width changes (radial scale about the spine)
      const sc = (cy, sig, k) => { const f = Math.exp(-(((y - cy) / sig) ** 2)); dx += x * k * f; dz += z * k * f; };
      if (o.waist) sc(waistY, 0.55, o.waist * 0.3);
      if (o.hips) sc(hipY, 0.5, o.hips * 0.3);
      if (o.chest) sc(o.chestY, 0.6, o.chest * 0.2);
      // bust: two rounded lobes on the front of the chest
      if (o.bust) for (const sd of [-1, 1]) {
        const dist = Math.hypot((x - sd * 0.4) / 0.55, (y - (o.chestY - 0.05)) / 0.65);
        dz += o.bust * 0.72 * smooth(1 - dist) * smooth(z / 0.5) * (0.7 + 0.6 * clamp(z, 0, 1.2));
      }
      // glutes: two rounded lobes on the back, over the hips
      if (o.glutes) for (const sd of [-1, 1]) {
        const dist = Math.hypot((x - sd * 0.4) / 0.6, (y - hipY) / 0.85);
        dz -= o.glutes * 0.42 * smooth(1 - dist) * smooth(-z / 0.5) * (0.7 + 0.6 * clamp(-z, 0, 1.2));
      }
      return [dx, dz];
    };
    if (!g) { const [dx, dz] = move(mh.position.x, mh.position.y, mh.position.z); mh.position.x += dx; mh.position.z += dz; continue; }
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mh.matrix);
      const [dx, dz] = move(v.x, v.y, v.z);
      v.x += dx; v.z += dz; v.applyMatrix4(inv);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    mh.geometry = g;
  }
}

function mark(f, id, R, ex, ey, ez, my, skin, ink) {
  const scar = M(mix(skin, "#ffd8c8", 0.4)), inkM = M(ink), z = R * 0.92;
  const strip = (x, y, w, h, rz, mat, zz = z) => { const s = f(box(w, h, R * 0.05), mat, x, y, zz); s.rotation.z = rz; return s; };
  switch (id) {
    case "scar-eye": strip(ex, ey, R * 0.05, R * 0.7, -0.3, scar, z + R * 0.04); break;
    case "scar-cheek": strip(-R * 0.45, -R * 0.2, R * 0.05, R * 0.36, 0.7, scar, R * 0.8); break;
    case "scar-lip": strip(R * 0.08, my, R * 0.04, R * 0.26, 0.15, scar, R * 0.9); break;
    case "burn": { const b = f(sph(R * 0.22, 7), M(mix(skin, "#7a2a20", 0.45)), R * 0.48, -R * 0.15, R * 0.68); b.scale.set(1, 1.2, 0.35); break; }
    case "freckles": for (const [x, y] of [[-0.4, -0.1], [-0.3, -0.18], [-0.5, -0.22], [0.4, -0.1], [0.3, -0.18], [0.5, -0.22], [-0.1, -0.05], [0.1, -0.05]]) f(sph(R * 0.025, 4), M(mix(skin, "#000000", 0.3)), x * R, y * R, R * 0.86); break;
    case "warpaint": for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) strip(sd * (ex - R * 0.1 + i * R * 0.1), -R * 0.12, R * 0.035, R * 0.32, 0, inkM, R * 0.86); break;
    case "rune-brow": strip(0, R * 0.48, R * 0.04, R * 0.22, 0, inkM, R * 0.92); strip(0, R * 0.52, R * 0.2, R * 0.035, 0, inkM, R * 0.92); break;
    case "tribal-cheek": { const t = f(new T.TorusGeometry(R * 0.12, R * 0.022, 4, 10, Math.PI * 1.5), inkM, -R * 0.55, -R * 0.22, R * 0.72); t.rotation.y = -0.6; break; }
    case "chin-lines": for (const x of [-0.12, 0, 0.12]) strip(x * R, -R * 0.75, R * 0.035, R * 0.24, 0, inkM, R * 0.7); break;
    case "rift-veins": { const v = glowM(ink, 2.2); strip(-R * 0.6, -R * 0.05, R * 0.03, R * 0.4, 0.4, v, R * 0.72); strip(-R * 0.5, R * 0.2, R * 0.03, R * 0.3, -0.5, v, R * 0.78); break; }
  }
}

function beard(f, b, R, hairM, hairC, skin, my, jawW, jawL) {
  if (b === "none") return;
  const stache = () => { for (const sd of [-1, 1]) { const s = f(box(R * 0.26, R * 0.09, R * 0.1), hairM, sd * R * 0.13, my + R * 0.1, R * 0.88); s.rotation.z = sd * -0.25; } };
  if (b === "stubble") { const s = f(sph(R * 0.8, 9), M(mix(skin, hairC, 0.35)), 0, -R * 0.45, R * 0.13); s.scale.set(jawW * 1.02, 0.6 * jawL, 0.88); return; }
  if (b === "moustache") { stache(); return; }
  if (b === "goatee") { stache(); const g = f(cone(R * 0.16, R * 0.45, 5), hairM, 0, -R * 0.82 * jawL, R * 0.62); g.rotation.x = Math.PI + 0.3; return; }
  if (b === "mutton") { for (const sd of [-1, 1]) { const m = f(box(R * 0.2, R * 0.7, R * 0.5), hairM, sd * R * 0.72 * jawW, -R * 0.25, R * 0.25); m.rotation.z = sd * 0.2; } stache(); return; }
  // short, full and braided: a jaw cover with the mouth left open, then length down the chest
  const cover = f(sph(R * 0.82, 9, ), hairM, 0, -R * 0.5, R * 0.1); cover.scale.set(jawW * 1.06, 0.66 * jawL, 0.9);
  stache();
  if (b === "full" || b === "braided") { const c = f(cone(R * 0.5 * jawW, R * (b === "full" ? 1.1 : 0.8), 7), hairM, 0, -R * 1.25 * jawL, R * 0.35); c.rotation.x = Math.PI + 0.25; }
  if (b === "braided") for (let i = 0; i < 3; i++) f(sph(R * 0.13, 6), hairM, 0, -R * (1.75 + i * 0.22) * jawL, R * 0.48 + i * R * 0.04);
  if (b === "braided") f(cyl(R * 0.1, R * 0.1, R * 0.08, 6), M("#c9a23a", { metalness: 0.7, roughness: 0.3 }), 0, -R * 2.4 * jawL, R * 0.55);
}

function hair(f, h, R, hairM, hasGear) {
  if (h === "bald") return;
  const dome = (k, tilt = -0.28, mat = hairM) => { const c = f(new T.SphereGeometry(R * k, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mat, 0, R * 0.2, -R * 0.1); c.rotation.x = tilt; return c; };
  const back = (len, wide = 1.7) => { const b = f(box(R * wide, R * len, R * 0.35), hairM, 0, -R * (len * 0.5 - 0.15), -R * 0.72); b.rotation.x = 0.08; return b; };
  // under a helm or hood only what hangs below it shows
  if (!hasGear) {
    if (h === "shaved") dome(1.03, -0.28, M(new T.Color(hairM.color).lerp(new T.Color("#000"), 0.1).getStyle(), { transparent: true, opacity: 0.55 }));
    else if (h === "mohawk") { dome(1.02, -0.28, M("#000000", { transparent: true, opacity: 0.12 })); for (let i = 0; i < 5; i++) { const c = f(cone(R * 0.12, R * (0.5 + Math.sin(i / 4 * Math.PI) * 0.35), 4), hairM, 0, R * (0.85 + Math.sin(i / 4 * Math.PI) * 0.1), R * (0.6 - i * 0.32)); c.rotation.x = -0.4 + i * 0.25; } }
    else if (h === "curls") { dome(1.06); for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; f(sph(R * 0.24, 6), hairM, Math.cos(a) * R * 0.85, R * (0.35 + (i % 3) * 0.12), Math.sin(a) * R * 0.8 - R * 0.05); } }
    else dome(h === "cropped" ? 1.05 : 1.08);
    if (h === "swept") { const s = f(box(R * 1.2, R * 0.28, R * 0.5), hairM, R * 0.15, R * 0.82, R * 0.5); s.rotation.z = -0.3; s.rotation.x = -0.4; }
    if (h === "topknot") { f(sph(R * 0.32, 8), hairM, 0, R * 1.22, -R * 0.15); f(cyl(R * 0.2, R * 0.2, R * 0.1, 8), M("#c9a23a", { metalness: 0.7, roughness: 0.3 }), 0, R * 1.0, -R * 0.1); }
    if (h === "shoulder" || h === "long" || h === "locs") for (const sd of [-1, 1]) f(box(R * 0.3, R * (h === "shoulder" ? 1.1 : 1.7), R * 0.5), hairM, sd * R * 0.92, -R * (h === "shoulder" ? 0.35 : 0.65), -R * 0.1);
  }
  if (h === "shoulder") back(1.6);
  if (h === "long") back(2.6);
  if (h === "locs") for (let i = 0; i < 7; i++) { const x = (i - 3) * R * 0.26; const s = f(cyl(R * 0.08, R * 0.07, R * 2.4, 5), hairM, x, -R * 0.75, -R * 0.75 + Math.abs(i - 3) * R * 0.08); s.rotation.x = 0.1; }
  if (h === "ponytail") { const p = f(cyl(R * 0.16, R * 0.06, R * 1.8, 6), hairM, 0, -R * 0.4, -R * 1.05); p.rotation.x = 0.35; }
  if (h === "braid") for (let i = 0; i < 6; i++) f(sph(R * 0.17, 6), hairM, 0, -R * (0.1 + i * 0.32), -R * (0.95 + i * 0.04));
}
