// 3D heroes for the game: MakeHuman (CC0) bodies morphed by the builder Look, moulded outfits, card hair with physics,
// and Mixamo clips retargeted per hero. Ported from the hero prototype (shots/3d/mh/mh.js); one Hero3D per player.
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { STYLES, buildHair } from "./hair.js";
import { buildOutfit } from "./armour.js";

const unb64 = async (b64) => {
  const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
};
/** Decode the baked body data and the animation clips (both gzipped, base64). */
export async function loadHeroAssets(mhB64, animB64) {
  const buf = await unb64(mhB64);
  const hl = new DataView(buf).getUint32(0, true), hdr = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  const base = 4 + hl;
  const view = (Ctor, [off, n]) => new Ctor(buf.slice(base + off, base + off + n * Ctor.BYTES_PER_ELEMENT));
  const M = { lm: hdr.landmarks, nv: hdr.nv, scale: hdr.scale, bones: hdr.bones, base: view(Float32Array, hdr.base), meshes: {}, targets: {} };
  for (const m of hdr.meshes) M.meshes[m.name] = { src: view(Uint16Array, m.src), uv: view(Float32Array, m.uv), idx: view(m.idx32 ? Uint32Array : Uint16Array, m.idx), sw: view(Uint8Array, m.sw), ww: view(Uint8Array, m.ww) };
  for (const t of hdr.targets) M.targets[t.n] = { i: view(Uint16Array, t.i), d: view(Int16Array, t.d) };
  const anim = await new GLTFLoader().parseAsync(await unb64(animB64), "");
  const A = { M, anim, FEATURES: featureShader(M) };
  const bh = (n) => { const ids = M.bones.find((b) => b.n === n).h; const v = new T.Vector3(); for (const i of ids) v.x += M.base[i * 3], v.y += M.base[i * 3 + 1], v.z += M.base[i * 3 + 2]; return v.multiplyScalar(1 / ids.length); };
  A.cut = new T.Vector4(bh("mixamorig:Neck").y - 0.15, Math.abs(bh("mixamorig:LeftHand").x) - 0.3, bh("mixamorig:LeftFoot").y + 0.15, 0.35);
  A.hairLm = new T.Vector4(M.lm["joint-l-eye"][1], M.lm["joint-head"][2], Math.abs(M.lm["joint-l-eye"][0]) * 2.6, M.lm["joint-head-2"][1]);
  return A;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** min / average / max interpolation weights for a 0..1 macro value, as MakeHuman does it. */
const tri = (v) => (v < 0.5 ? { min: 1 - v * 2, average: v * 2, max: 0 } : { min: 0, average: 2 - v * 2, max: v * 2 - 1 });


export const DEFAULT_LOOK = {
  sex: "male", muscle: 0.45, weight: 0.1, chestDepth: 0, height: 0.2, heritage: [0.6, 0.2, 0.2],
  shoulders: 0, chest: 0, waist: 0, hips: 0, legs: 0, arms: 0, bust: 0, glutes: 0,
  headSize: 0, forehead: 0, cheekbones: 0, jawWidth: 0, chin: 0, earSize: 0, earPoint: 0, eyeSize: 0, eyeSpacing: 0, eyeTilt: 0,
  browHeight: 0, noseLength: 0, noseWidth: 0, noseBridge: 0, noseTip: 0, mouthWidth: 0, lips: 0, headAge: 0, neckLength: 0, neckWidth: 0,
  hair: "sidepart", skin: "#c99a78", eyes: "#4a6a8a", hairColor: "#3e2a1e", outfit: "plate", cloth: "#4a3a5e", metal: "#a8acb4", trim: "#c8a050",
};

/** One hero: call build(look) whenever the look changes, setAnim() for idle/walk/run, update(dt) every frame. */
export class Hero3D {
  constructor(A) {
    const M = A.M, FEATURES = A.FEATURES;
    const hero = new T.Group(); this.group = hero;
    const U = { ...DEFAULT_LOOK };
    let hairCards = null, outfit = null;
    let skel = null, bones = [], meshes = {}, eyeBalls = [];
    function targetWeights() {
      const W = {}, g = U.sex === "male" ? 1 : 0;
      const gw = { female: 1 - g, male: g };
      const mw = tri(0.5 + 0.5 * clamp(U.muscle, -1, 1)), ww = tri(0.5 + 0.5 * clamp(U.weight, -1, 1));
      for (const [gn, gv] of Object.entries(gw)) {
        if (!gv) continue;
        for (const m of ["min", "average", "max"]) for (const w of ["min", "average", "max"]) W[`u-${gn}-${m}-${w}`] = gv * mw[m] * ww[w];
        ["caucasian", "african", "asian"].forEach((r, i) => (W[`race-${gn}-${r}`] = gv * U.heritage[i]));
        W[`h-${gn}-${U.height < 0 ? "min" : "max"}`] = gv * Math.abs(U.height);
        W[`prop-${gn}`] = gv * 0.8;
      }
      // bust: female volume from the cup targets, kept inside a natural span; a little firmness so it stays rounded
      const b = clamp(U.bust, -1, 1) * 0.85, f = gw.female;
      if (b < 0) W["breast-mincup-averagefirmness"] = -b * f; else W["breast-maxcup-averagefirmness"] = b * f;
      W["breast-averagecup-maxfirmness"] = 0.35 * f;
      // signed sums per paired target, so built-in shaping and the player's sliders add up
      const acc = {};
      const pair = (id, v, k = 1) => { acc[id] = (acc[id] ?? 0) + clamp(v, -1, 1) * k; };
      // a fuller bust gains volume up top and sits closer together (cleavage), not just bigger
      const bp = Math.max(0, b) * f;
      // cleavage fixed at 75% (Samuel, 2026-12-06); lift fixed
      pair("bustFull", bp * 0.7); pair("bustSpacing", -bp * 0.6 - 0.75 * 0.8 * f); pair("bustLift", bp * 0.35);
      // a fuller, deeper male chest and torso by default (the base mesh is slight from the side)
      pair("chestDepth", gw.male * 0.3 + U.chestDepth * 0.8); pair("pecs", gw.male * 0.45);
      for (const id of ["shoulders", "chest", "waist", "hips", "legs", "arms", "headSize", "forehead", "cheekbones", "jawWidth", "chin", "earSize", "eyeSize", "eyeSpacing", "eyeTilt", "browHeight", "noseLength", "noseWidth", "noseBridge", "noseTip", "mouthWidth", "lips", "headAge", "neckLength", "neckWidth"]) pair(id, U[id]);
      pair("glutes", U.glutes, 0.85);
      pair("earPoint", U.earPoint);
      for (const [id, v] of Object.entries(acc)) { const c = clamp(v, -1, 1); if (c) W[id + (c < 0 ? "-" : "+")] = Math.abs(c); }
      return W;
    }

    function compose() {
      const P = new Float32Array(M.base), W = targetWeights(), s = 1 / M.scale;
      for (const [n, w] of Object.entries(W)) {
        const t = M.targets[n]; if (!t || !w) continue;
        const k = w * s, { i, d } = t;
        for (let j = 0; j < i.length; j++) { const o = i[j] * 3; P[o] += d[j * 3] * k; P[o + 1] += d[j * 3 + 1] * k; P[o + 2] += d[j * 3 + 2] * k; }
      }
      return P;
    }

    /** The nipple tip: where the full-cup target moves vertices the most, kept tight (raw delta, high power). */
    function nippleMask() {
      if (A.NIP) return A.NIP;
      const t = M.targets["breast-maxcup-averagefirmness"], m = new Float32Array(M.nv); let mx = 0;
      for (let j = 0; j < t.i.length; j++) { const v = Math.hypot(t.d[j * 3], t.d[j * 3 + 1], t.d[j * 3 + 2]); m[t.i[j]] = v; mx = Math.max(mx, v); }
      for (let i = 0; i < M.nv; i++) m[i] = Math.pow(m[i] / mx, 5);
      return (A.NIP = m);
    }
    /** For clothing only (the body keeps its shape): smooth over the nipple point and lift the cloth a touch there. */
    function clothOver(P0) {
      const P = new Float32Array(P0);
      const m = nippleMask(), nb = neighbours(M.meshes.body), ids = [];
      for (const [i] of nb) if (m[i] > 0.005) ids.push(i);
      for (let it = 0; it < (40); it++) {
        const A = new Float32Array(P);
        for (const i of ids) { const a = Math.min(1, m[i] * 1.5) * 0.6, l = nb.get(i); let x = 0, y = 0, z = 0; for (const j of l) { x += A[j * 3]; y += A[j * 3 + 1]; z += A[j * 3 + 2]; }
          P[i * 3] += (x / l.length - A[i * 3]) * a; P[i * 3 + 1] += (y / l.length - A[i * 3 + 1]) * a; P[i * 3 + 2] += (z / l.length - A[i * 3 + 2]) * a; }
      }
      // never let the cloth sink into the skin: at most 0.03 below it before the cloth's own push
      const N = srcNormals(P0, M.meshes.body), v = new T.Vector3();
      for (const i of ids) { v.fromArray(N, i * 3).normalize(); const d = (P[i * 3] - P0[i * 3]) * v.x + (P[i * 3 + 1] - P0[i * 3 + 1]) * v.y + (P[i * 3 + 2] - P0[i * 3 + 2]) * v.z;
        const lift = Math.max(0, -0.03 - d) + 0.03 * Math.min(1, m[i] * 3); P[i * 3] += v.x * lift; P[i * 3 + 1] += v.y * lift; P[i * 3 + 2] += v.z * lift; }
      return P;
    }

    /** Bust region (for the bra garment): how far the full-cup target moves each vertex, spread a little, 0..1. */
    function braMask() {
      if (A.BRA) return A.BRA;
      const t = M.targets["breast-maxcup-averagefirmness"], m = new Float32Array(M.nv); let mx = 0;
      for (let j = 0; j < t.i.length; j++) { const v = Math.hypot(t.d[j * 3], t.d[j * 3 + 1], t.d[j * 3 + 2]); m[t.i[j]] = v; mx = Math.max(mx, v); }
      for (let i = 0; i < M.nv; i++) m[i] = Math.min(1, m[i] / mx * 2.2);
      const nb = neighbours(M.meshes.body);
      for (let it = 0; it < 3; it++) { const c = new Float32Array(m); for (const [i, l] of nb) { let a = 0; for (const j of l) a += c[j]; m[i] = Math.max(c[i], a / l.length); } }
      return (A.BRA = m);
    }
    const mean = (P, ids) => { const v = new T.Vector3(); for (const i of ids) v.x += P[i * 3], v.y += P[i * 3 + 1], v.z += P[i * 3 + 2]; return v.multiplyScalar(1 / ids.length); };

    /** Smooth normals per source vertex, so UV seams never show as creases. */
    function srcNormals(P, m) {
      const N = new Float32Array(M.nv * 3), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
      for (let f = 0; f < m.idx.length; f += 3) {
        const i0 = m.src[m.idx[f]], i1 = m.src[m.idx[f + 1]], i2 = m.src[m.idx[f + 2]];
        a.fromArray(P, i0 * 3); b.fromArray(P, i1 * 3); c.fromArray(P, i2 * 3);
        c.sub(b); b.sub(a); c.cross(b); // area-weighted, facing outward with MakeHuman's winding
        for (const i of [i0, i1, i2]) { N[i * 3] -= c.x; N[i * 3 + 1] -= c.y; N[i * 3 + 2] -= c.z; }
      }
      return N;
    }

    /** Neighbour lists per source vertex (for smoothing cloth over small details like nipples and navels). */
    function neighbours(m) {
      if (A.NEI) return A.NEI;
      const sets = new Map();
      const add = (a, b) => { (sets.get(a) ?? sets.set(a, new Set()).get(a)).add(b); };
      for (let f = 0; f < m.idx.length; f += 3) { const a = m.src[m.idx[f]], b = m.src[m.idx[f + 1]], c = m.src[m.idx[f + 2]]; add(a, b); add(b, a); add(b, c); add(c, b); add(a, c); add(c, a); }
      A.NEI = new Map([...sets].map(([k, v]) => [k, [...v]]));
      return A.NEI;
    }
    function smoothed(P, m, iters) {
      let A = P;
      const nb = neighbours(m);
      // Taubin smoothing: alternate shrink and inflate steps, so the cloth smooths without getting thinner
      for (let it = 0; it < iters * 2; it++) {
        const B2 = new Float32Array(A), w = it % 2 ? -0.53 : 0.5;
        for (const [i, list] of nb) { let x = 0, y = 0, z = 0; for (const j of list) { x += A[j * 3]; y += A[j * 3 + 1]; z += A[j * 3 + 2]; } const k = 1 / list.length; B2[i * 3] += (x * k - A[i * 3]) * w; B2[i * 3 + 1] += (y * k - A[i * 3 + 1]) * w; B2[i * 3 + 2] += (z * k - A[i * 3 + 2]) * w; }
        A = B2;
      }
      return A;
    }
    function fillGeo(geo, P, m, push = 0, smooth = 0) {
      if (smooth) P = smoothed(P, m, smooth);
      const N = srcNormals(P, m), n = m.src.length;
      const pa = new Float32Array(n * 3), na = new Float32Array(n * 3), v = new T.Vector3();
      for (let k = 0; k < n; k++) {
        const i = m.src[k]; v.fromArray(N, i * 3).normalize();
        pa[k * 3] = P[i * 3] + v.x * push; pa[k * 3 + 1] = P[i * 3 + 1] + v.y * push; pa[k * 3 + 2] = P[i * 3 + 2] + v.z * push;
        na[k * 3] = v.x; na[k * 3 + 1] = v.y; na[k * 3 + 2] = v.z;
      }
      geo.setAttribute("position", new T.BufferAttribute(pa, 3));
      geo.setAttribute("normal", new T.BufferAttribute(na, 3));
      geo.computeBoundingSphere();
    }
    function makeGeo(m) {
      const geo = new T.BufferGeometry();
      geo.setIndex(new T.BufferAttribute(m.idx, 1));
      geo.setAttribute("uv", new T.BufferAttribute(m.uv, 2));
      geo.setAttribute("skinIndex", new T.BufferAttribute(new Uint16Array(m.sw), 4));
      geo.setAttribute("skinWeight", new T.BufferAttribute(Float32Array.from(m.ww, (x) => x / 255), 4));
      // reference (unmorphed) position, for painting features that stay put whatever the sliders do
      const ref = new Float32Array(m.src.length * 3);
      for (let k = 0; k < m.src.length; k++) for (let j = 0; j < 3; j++) ref[k * 3 + j] = M.base[m.src[k] * 3 + j];
      geo.setAttribute("aRef", new T.BufferAttribute(ref, 3));
      return geo;
    }

    // skin: physical material with sheen, plus procedural brows, lips, cheeks and stubble painted from the reference position
    const skinU = { uSkin: { value: new T.Color() }, uBrow: { value: new T.Color() }, uLip: { value: new T.Color() }, uStubble: { value: 0 }, uFem: { value: 0 } };
    /** Fine skin detail: a tiling normal map of pores and creases, made from layered noise. */
    function poreNormals() {
      const N = 256, h = new Float32Array(N * N), rnd = (i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
      for (const [cell, amp] of [[4, 0.5], [16, 0.35], [64, 0.25]]) {
        const g = (x, y) => rnd(((x % cell) + cell) % cell + (((y % cell) + cell) % cell) * 977 + cell * 31);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          const fx = (x / N) * cell, fy = (y / N) * cell, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          const v = (g(ix, iy) * (1 - sx) + g(ix + 1, iy) * sx) * (1 - sy) + (g(ix, iy + 1) * (1 - sx) + g(ix + 1, iy + 1) * sx) * sy;
          h[y * N + x] += (cell === 64 ? -Math.pow(v, 6) * 2 : v) * amp;
        }
      }
      const d = new Uint8Array(N * N * 4);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const hx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)], hy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
        const n = new T.Vector3(-hx * 3, -hy * 3, 1).normalize(), o = (y * N + x) * 4;
        d[o] = (n.x * 0.5 + 0.5) * 255; d[o + 1] = (n.y * 0.5 + 0.5) * 255; d[o + 2] = (n.z * 0.5 + 0.5) * 255; d[o + 3] = 255;
      }
      const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(24, 24); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.needsUpdate = true;
      return t;
    }
    function skinMaterial() {
      const m = new T.MeshPhysicalMaterial({ normalMap: poreNormals(), normalScale: new T.Vector2(0.35, 0.35), roughness: 0.55, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new T.Color("#ff9a80"), clearcoat: 0.04, clearcoatRoughness: 0.7 });
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, skinU);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aRef;\nvarying vec3 vRef;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRef = aRef;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
    varying vec3 vRef; uniform vec3 uSkin, uBrow, uLip; uniform float uStubble, uFem;
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
    ${FEATURES}`).replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = skinColour(vRef);");
      };
      return m;
    }
    // Feature positions in MakeHuman reference space (decimetres, face looks down +z); filled in from the mesh at load.


    function buildHero() {
      // build at the origin, so every bind and rest matrix is in the hero's own space
      const hPos = hero.position.clone(), hRot = hero.rotation.y; hero.position.set(0, 0, 0); hero.rotation.y = 0; hero.updateMatrixWorld(true);
      buildHeroAt();
      hero.position.copy(hPos); hero.rotation.y = hRot; hero.updateMatrixWorld(true);
    }
    function buildHeroAt() {
      const P = compose();
      // feet on the ground
      let minY = Infinity; const body = M.meshes.body;
      for (let k = 0; k < body.src.length; k++) minY = Math.min(minY, P[body.src[k] * 3 + 1]);
      for (let i = 0; i < M.nv; i++) P[i * 3 + 1] -= minY;
      // bones from the joint cubes of the morphed mesh (rest pose has no rotation)
      const heads = M.bones.map((b) => mean(P, b.h));
      if (!skel) {
        bones = M.bones.map((b) => { const o = new T.Bone(); o.name = b.n; return o; });
        M.bones.forEach((b, i) => (b.p >= 0 ? bones[b.p] : hero).add(bones[i]));
      }
      for (const b of bones) b.quaternion.identity();
      M.bones.forEach((b, i) => bones[i].position.copy(b.p >= 0 ? heads[i].clone().sub(heads[b.p]) : heads[i]));
      hero.updateMatrixWorld(true);
      if (!skel) skel = new T.Skeleton(bones); else skel.calculateInverses();
      const mk = (name, mat, push = 0, as = name, smooth = 0, PP = P) => {
        const m = M.meshes[name];
        if (!meshes[as]) { const sm = new T.SkinnedMesh(makeGeo(m), mat); sm.castShadow = sm.receiveShadow = true; sm.frustumCulled = false; hero.add(sm); sm.bind(skel); meshes[as] = sm; }
        fillGeo(meshes[as].geometry, PP, m, push, smooth);
        meshes[as].bind(skel, meshes[as].matrixWorld);
        return meshes[as];
      };
      mk("body", meshes.body?.material ?? skinMaterial());
      const Pc = U.sex === "female" ? clothOver(P) : P; // clothing smooths over the bust; the body itself is untouched
      const suit = mk("body", meshes.suit?.material ?? clothMaterial(), 0.065, "suit", 4, Pc);
      const hair = mk("body", meshes.scalp?.material ?? hairMaterial(), 0.035, "scalp"); hairU.uHair.value.set(U.hairColor); hair.visible = U.hair !== "bald"; hair.castShadow = false;
      // strand-card hair grown from this head's scalp
      const headB = B("mixamorig:Head");
      if (hairCards) { hairCards.parent?.remove(hairCards); hairCards.traverse((o) => o.geometry?.dispose()); }
      const H = buildHair(U.hair, { P, body: M.meshes.body, ref: M.base, region: scalpRegion(), headPos: headB.getWorldPosition(new T.Vector3()), colour: U.hairColor });
      hairCards = H.group; headB.add(hairCards); hero.updateMatrixWorld(true); hairCards.userData.spineRest = B("mixamorig:Spine2").matrixWorld.clone().invert();
      const sh = STYLES[U.hair];
      hairU.uStyle.value = !sh ? 3 : sh.shell < 0.7 ? 1 : 0; hairU.uDens.value = sh ? sh.shell : 0;
      hairU.uTop.value = sh && (sh.topOnly || sh.strip) ? 1 : 0;
      const lashes = mk("lashes", meshes.lashes?.material ?? new T.MeshStandardMaterial({ color: 0x140c0a, roughness: 0.9, transparent: true, opacity: 0.45, side: T.DoubleSide }));
      lashes.castShadow = false;
      clothU.uCloth.value.set(U.cloth); if (U.outfit === "robe" || U.outfit === "leather") clothU.uCloth.value.multiplyScalar(0.45); clothU.uMail.value = U.outfit === "plate" ? 1 : 0; suit.visible = U.outfit !== "none";
      // armour and clothing moulded from this body
      if (outfit) { hero.remove(outfit); outfit.traverse((o) => o.geometry?.dispose()); }
      outfit = buildOutfit(U.outfit, { metal: U.metal, cloth: U.cloth, trim: U.trim }, { M, P: Pc, skel, smoothed, srcNormals, mean, neighbours, bra: braMask(), female: false });
      hero.add(outfit); hero.updateMatrixWorld(true); outfit.traverse((o) => o.isSkinnedMesh && o.bind(skel, o.matrixWorld));
      // eyes: proper spheres at the helper eye centres, with an iris/pupil shader
      const eyeM = M.meshes.eyes;
      const half = eyeM.src.length / 2;
      [0, 1].forEach((e) => {
        const ids = Array.from(eyeM.src.slice(e * half, (e + 1) * half));
        const c = mean(P, ids); let r = 0; for (const i of ids) r = Math.max(r, Math.hypot(P[i * 3] - c.x, P[i * 3 + 1] - c.y, P[i * 3 + 2] - c.z));
        if (!eyeBalls[e]) { eyeBalls[e] = new T.Mesh(new T.SphereGeometry(1, 48, 32), eyeMaterial()); bones[M.bones.findIndex((b) => b.n === "mixamorig:Head")].add(eyeBalls[e]); }
        const headB = bones[M.bones.findIndex((b) => b.n === "mixamorig:Head")];
        eyeBalls[e].position.copy(c).sub(headB.getWorldPosition(new T.Vector3())); eyeBalls[e].scale.setScalar(r * 0.98);
      });
      eyeU.uIris.value.set(U.eyes);
      if (MOCAP.root) bindMocap();
      skinU.uSkin.value.set(U.skin); skinU.uBrow.value.set(U.hairColor); skinU.uFem.value = U.sex === "female" ? 1 : 0;
      skinU.uLip.value.set(U.skin).lerp(new T.Color("#a8505a"), U.sex === "female" ? 0.5 : 0.3);
      skinU.uStubble.value = U.sex === "male" ? 0.35 : 0;
      restPose();
    }
    const clothU = { uCloth: { value: new T.Color() }, uCut: { value: new T.Vector4() }, uMail: { value: 0 } };
    /** A fitted base layer: the body itself pushed out a little, cut at neck, wrists and ankles from reference landmarks. */
    function clothMaterial() {
      const m = new T.MeshPhysicalMaterial({ roughness: 0.82, sheen: 0.6, sheenRoughness: 0.6, sheenColor: new T.Color(0.6, 0.6, 0.7) });
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, clothU);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aRef;\nvarying vec3 vRef;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRef = aRef;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vRef; uniform vec3 uCloth; uniform vec4 uCut; uniform float uMail;\nfloat h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }")
          .replace("#include <color_fragment>", `#include <color_fragment>
            // uCut: neck y, wrist |x|, ankle y, collar depth
            vec3 p = vRef;
            float neck = uCut.x - uCut.w * smoothstep(0.6, -0.2, abs(p.x)) * step(0.0, p.z);
            if (p.y > neck || abs(p.x) > uCut.y || p.y < uCut.z) discard;
            float weave = 0.92 + 0.08 * sin(p.x * 220.0) * sin(p.y * 220.0) + 0.05 * (h21(floor(p.xy * 60.0)) - 0.5);
            float hem = 1.0 - 0.25 * (smoothstep(uCut.y - 0.12, uCut.y, abs(p.x)) + smoothstep(uCut.z + 0.12, uCut.z, p.y) + smoothstep(neck - 0.1, neck, p.y));
            diffuseColor.rgb = uCloth * weave * hem;
            if (uMail > 0.5) { // riveted mail under plate: rows of small rings
              vec2 q = vec2((p.x + p.z * 0.7) * 26.0, p.y * 30.0); q.x += 0.5 * mod(floor(q.y), 2.0);
              float ring = smoothstep(0.18, 0.08, abs(length(fract(q) - 0.5) - 0.32));
              diffuseColor.rgb = vec3(0.32, 0.33, 0.36) * (0.45 + 0.75 * ring);
            }`)
          .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = uMail * 0.85;")
          .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.45, uMail);");
      };
      return m;
    }
    const HAIRSTYLES = Object.keys(STYLES);
    const hairU = { uHair: { value: new T.Color() }, uStyle: { value: 0 }, uDens: { value: 1 }, uTop: { value: 0 }, uLm: { value: new T.Vector4() } };
    /** The scalp coverage rule in JS (mirrors the hair shell shader), used to plant strand roots. */
    function scalpRegion() {
      const ey = M.lm["joint-l-eye"][1], hz = M.lm["joint-head"][2], earX = Math.abs(M.lm["joint-l-eye"][0]) * 2.6;
      const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
      const f = (p, S) => {
        const ax = Math.abs(p.x);
        const front = p.y - (ey + 0.6 + 0.04 * ss(0, 0.3, ax) + 0.08 * Math.exp(-(((ax - 0.42) / 0.12) ** 2)));
        const side = p.y - (ey + 0.05) + 0.25 * ss(0.2, -0.6, p.z - hz);
        const ear = Math.hypot(ax - earX, (p.y - ey + 0.2) * 0.8) - 0.32;
        const nape = p.y - (ey - 0.95);
        const fs = ss(0.35, 0.6, p.z - hz);
        let r = Math.min(side * (1 - fs) + front * fs, nape, ear * 2);
        if (S && (S.topOnly || S.strip)) r = Math.min(r, p.y - (ey + 0.45));
        return r;
      };
      return { f, neckY: M.lm["joint-neck"][1] };
    }
    /** Short hair as a shell over the scalp: strand noise, a soft hairline cut by style from reference landmarks. */
    function hairMaterial() {
      const m = new T.MeshStandardMaterial({ roughness: 0.55, transparent: true, depthWrite: false });
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, hairU);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aRef;\nvarying vec3 vRef;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRef = aRef;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vRef; uniform vec3 uHair; uniform float uStyle; uniform float uDens; uniform float uTop; uniform vec4 uLm;\nfloat h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }")
          .replace("#include <color_fragment>", `#include <color_fragment>
            // uLm: eye y, head centre z, ear x, top y
            vec3 p = vRef; float ey = uLm.x;
            float a = atan(p.x, p.z - uLm.y);
            float strands = vn(vec2(a * 50.0, p.y * 5.0)) * 0.55 + vn(vec2(a * 140.0, p.y * 12.0)) * 0.45;
            // hairline: forehead line above the brows, temples, round the ears, nape
            float front = p.y - (ey + 0.6 + 0.04 * smoothstep(0.0, 0.3, abs(p.x)) + 0.08 * exp(-pow((abs(p.x) - 0.42) / 0.12, 2.0)));
            float side = p.y - (ey + 0.05) + 0.25 * smoothstep(0.2, -0.6, p.z - uLm.y);
            float ear = length(vec2(abs(p.x) - uLm.z, (p.y - ey + 0.2) * 0.8)) - 0.32;
            float nape = p.y - (ey - 0.95);
            float faceSide = smoothstep(0.35, 0.6, p.z - uLm.y);
            float region = min(mix(side, front, faceSide), nape);
            region = min(region, ear * 2.0);
            float soft = uStyle == 1.0 ? 0.05 : 0.09;
            float cover = smoothstep(-soft, soft, region + 0.03 * (strands - 0.5));
            float dens = uDens;
            if (uTop > 0.5 && p.y > ey + 0.45) dens = 1.0;
            diffuseColor.rgb = uHair * (0.5 + 0.75 * strands);
            diffuseColor.a = cover * dens * smoothstep(0.1, 0.45, strands + 0.3);
            if (uStyle == 3.0 || p.y < ey - 1.4) discard;`);
      };
      return m;
    }
    const eyeU = { uIris: { value: new T.Color() } };
    function eyeMaterial() {
      const m = new T.MeshPhysicalMaterial({ roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02 });
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, eyeU);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = position;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vP; uniform vec3 uIris;").replace("#include <color_fragment>", `#include <color_fragment>
          float r = length(vP.xy) * step(0.0, vP.z);
          float a = atan(vP.y, vP.x);
          vec3 white = vec3(0.93, 0.9, 0.86) * (0.85 + 0.15 * vP.z);
          vec3 iris = uIris * (0.55 + 0.6 * smoothstep(0.45, 0.15, r)) * (0.85 + 0.3 * fract(sin(floor(a * 20.0) * 12.9) * 43758.5));
          vec3 c = mix(white, iris, smoothstep(0.47, 0.44, r) * step(0.0, vP.z));
          c = mix(c, vec3(0.02), smoothstep(0.47, 0.5, r) * smoothstep(0.53, 0.5, r) * 0.6 * step(0.0, vP.z));
          c = mix(c, vec3(0.01), smoothstep(0.2, 0.17, r) * step(0.0, vP.z));
          diffuseColor.rgb = c;`);
      };
      return m;
    }

    // ================================================================ motion capture: Mixamo clips retargeted onto the MakeHuman skeleton
    const B = (n) => bones[M.bones.findIndex((b) => b.n === n)];
    let anim = "idle";
    function restPose() { for (const b of bones) b.quaternion.identity(); }
    const MOCAP = { root: null, mixer: null, actions: {}, map: [], srcHipY: 1, ready: false };
    function initMocap() {
      const root = cloneSkinned(A.anim.scene); MOCAP.root = root; MOCAP.mixer = new T.AnimationMixer(root);
      for (const c of A.anim.animations) MOCAP.actions[c.name] = MOCAP.mixer.clipAction(c);
    }
    /** Measure both skeletons at rest and pair each MakeHuman bone with its Mixamo source. */
    function bindMocap() {
      const src = MOCAP.root; MOCAP.mixer.stopAllAction(); src.traverse((o) => { if (o.userData.restQ) { o.quaternion.copy(o.userData.restQ); o.position.copy(o.userData.restP); } else { o.userData.restQ = o.quaternion.clone(); o.userData.restP = o.position.clone(); } });
      src.updateMatrixWorld(true);
      hero.updateMatrixWorld(true);
      MOCAP.map = [];
      const wp = (o) => o.getWorldPosition(new T.Vector3());
      M.bones.forEach((mb, i) => {
        const s = src.getObjectByName(mb.n.replace(":", "")); if (!s) return;
        // rest directions in world space, measured towards the same child bone on both skeletons
        const tHead = bones[i].getWorldPosition(new T.Vector3());
        const pref = { "mixamorig:Hips": "mixamorig:Spine", "mixamorig:Spine2": "mixamorig:Neck", "mixamorig:LeftHand": "mixamorig:LeftHandMiddle1", "mixamorig:RightHand": "mixamorig:RightHandMiddle1" }[mb.n];
        const tKidIdx = pref ? M.bones.findIndex((b) => b.n === pref) : M.bones.findIndex((b) => b.p === i);
        const sKid = tKidIdx >= 0 ? src.getObjectByName(M.bones[tKidIdx].n.replace(":", "")) : null;
        const tDir = tKidIdx >= 0 ? bones[tKidIdx].getWorldPosition(new T.Vector3()).sub(tHead) : null;
        const sDir = sKid ? wp(sKid).sub(wp(s)) : null;
        const align = tDir && sDir && tDir.lengthSq() > 1e-8 && sDir.lengthSq() > 1e-8 ? new T.Quaternion().setFromUnitVectors(tDir.normalize(), sDir.normalize()) : null;
        MOCAP.map.push({ i, s, restInv: s.getWorldQuaternion(new T.Quaternion()).invert(), align, parent: M.bones[i].p });
      });
      // fill missing alignments from the parent (end bones)
      const byI = new Map(MOCAP.map.map((m) => [m.i, m]));
      for (const m of MOCAP.map) if (!m.align) m.align = byI.get(m.parent)?.align?.clone() ?? new T.Quaternion();
      const hips = src.getObjectByName("mixamorigHips");
      MOCAP.hips = hips; MOCAP.srcHipRest = wp(hips); MOCAP.tgtHipRest = B("mixamorig:Hips").position.clone();
      const sFoot = wp(src.getObjectByName("mixamorigLeftFoot")), tFoot = B("mixamorig:LeftFoot").getWorldPosition(new T.Vector3());
      MOCAP.k = (MOCAP.tgtHipRest.y - tFoot.y) / Math.max(1e-6, MOCAP.srcHipRest.y - sFoot.y);
      MOCAP.footRest = {}; { const inv = hero.matrixWorld.clone().invert(); for (const n of ["mixamorig:LeftToeBase", "mixamorig:RightToeBase", "mixamorig:LeftFoot", "mixamorig:RightFoot"]) { const b = B(n); if (b) MOCAP.footRest[n] = b.getWorldPosition(new T.Vector3()).applyMatrix4(inv).y; } }
      MOCAP.ready = true; setAnim(anim, 0);
    }
    function setAnim(name, fade = 0.35) {
      const next = MOCAP.actions[name]; if (!next) return;
      for (const [n, a] of Object.entries(MOCAP.actions)) if (n !== name && a.isRunning()) a.fadeOut(fade);
      next.reset().setEffectiveWeight(1).fadeIn(fade).play();
      anim = name;
    }
    const _q = new T.Quaternion(), _w = new Map();
    function pose(dt) {
      if (!MOCAP.ready) return;
      MOCAP.mixer.update(dt);
      MOCAP.root.updateMatrixWorld(true);
      _w.clear();
      for (const m of MOCAP.map) {
        // target world rotation = source delta from its rest, applied to the target's rest aligned onto the source's
        const wq = m.s.getWorldQuaternion(new T.Quaternion()).multiply(m.restInv).multiply(m.align);
        _w.set(m.i, wq);
        const pq = m.parent >= 0 ? _w.get(m.parent) ?? new T.Quaternion() : new T.Quaternion();
        bones[m.i].quaternion.copy(_q.copy(pq).invert().multiply(wq));
      }
      // root motion: vertical bob only, scaled to this body's leg length
      const hp = MOCAP.hips.getWorldPosition(new T.Vector3());
      const hb = B("mixamorig:Hips");
      hb.position.set(MOCAP.tgtHipRest.x, MOCAP.tgtHipRest.y + (hp.y - MOCAP.srcHipRest.y) * MOCAP.k, MOCAP.tgtHipRest.z);
      // keep the planted foot on the ground: lowest toe goes back to its rest height (no floating, no sinking)
      hb.parent.updateMatrixWorld(true);
      const inv = hero.matrixWorld.clone().invert(), v = new T.Vector3();
      let lo = Infinity; for (const n of ["mixamorig:LeftToeBase", "mixamorig:RightToeBase", "mixamorig:LeftFoot", "mixamorig:RightFoot"]) { const b = B(n); if (!b) continue; v.setFromMatrixPosition(b.matrixWorld).applyMatrix4(inv); lo = Math.min(lo, v.y - (MOCAP.footRest[n] ?? 0)); }
      if (lo < Infinity) hb.position.y -= lo;
    }

    // per-hero uniforms set from the shared landmarks
    clothU.uCut.value.copy(A.cut); hairU.uLm.value.copy(A.hairLm);
    initMocap();
    this.build = (look) => { Object.assign(U, DEFAULT_LOOK, look); buildHero(); };
    this.setAnim = (name, fade) => { if (name !== anim) setAnim(name, fade); };
    this.anim = () => anim;
    /** Pose from the clip, then step hair and cloth relative to the hero. Call after placing the group. */
    this.update = (dt) => {
      pose(dt);
      hero.updateMatrixWorld(true);
      const hi = hero.matrixWorld.clone().invert();
      if (hairCards?.userData.step) hairCards.userData.step(dt, hi.clone().multiply(B("mixamorig:Head").matrixWorld), hi.multiply(B("mixamorig:Spine2").matrixWorld));
      outfit?.userData.step?.(dt);
    };
    this.dispose = () => { hero.traverse((o) => { o.geometry?.dispose(); }); hero.parent?.remove(hero); };
  }
}

function featureShader(M) {
  const L = M.lm, f = (v) => v.toFixed(3);
  const ex = L["joint-l-eye"][0], ey = L["joint-l-eye"][1], lz = L.lips[2];
  const ly = (L.lipsMin[1] + L.lipsMax[1]) / 2, lw = (L.lipsMax[0] - L.lipsMin[0]) / 2, lh = (L.lipsMax[1] - L.lipsMin[1]) / 2;
  return `
vec3 skinColour(vec3 p) {
  vec3 c = uSkin;
  float n = vnoise(p.xy * 9.0 + p.z * 3.0) * 0.5 + vnoise(p.yz * 23.0) * 0.5;
  c *= 0.95 + 0.08 * n;
  float fx = abs(p.x), fy = p.y - ${f(ey)};
  float front = smoothstep(${f(lz - 1.1)}, ${f(lz - 0.5)}, p.z);
  // warmth on cheeks, nose and ears
  c = mix(c, c * vec3(1.05, 0.86, 0.84), 0.45 * front * exp(-pow((fx - ${f(ex * 1.15)}) / 0.2, 2.0) - pow((fy + 0.3) / 0.18, 2.0)));
  c = mix(c, c * vec3(1.04, 0.9, 0.88), 0.35 * front * exp(-pow(fx / 0.1, 2.0) - pow((fy + 0.3) / 0.15, 2.0)));
  // lips
  float lx = fx / ${f(lw * 0.95)}, lyy = (p.y - ${f(ly)}) / ${f(lh * 1.05)};
  float lip = front * smoothstep(1.0, 0.75, pow(lx, 2.5) + lyy * lyy);
  c = mix(c, uLip, lip * 0.8);
  c *= 1.0 - 0.35 * front * smoothstep(0.022, 0.0, abs(p.y - ${f(ly + lh * 0.05)})) * step(lx, 1.0);
  // brows: an arched band above each eye
  float bx = (fx - ${f(ex * 1.08)}) / 0.21;
  float by = fy - 0.19 - 0.035 * (1.0 - bx * bx) * (0.5 + 0.8 * uFem) + 0.02 * bx;
  float th = mix(0.036, 0.022, uFem) * (1.0 - 0.35 * max(bx, 0.0));
  float brow = front * smoothstep(1.1, 0.75, abs(bx)) * smoothstep(th, th * 0.4, abs(by)) * (0.7 + 0.3 * vnoise(vec2(p.x * 160.0, p.y * 30.0)));
  c = mix(c, uBrow * 0.75, clamp(brow, 0.0, 0.92));
  // stubble on the jaw, chin and upper lip
  float jaw = front * smoothstep(${f(ly + 0.05)}, ${f(ly - 0.12)}, p.y) * smoothstep(${f(ly - 0.85)}, ${f(ly - 0.6)}, p.y) * smoothstep(0.62, 0.42, fx) * (1.0 - lip);
  float lipTop = front * exp(-pow(fx / 0.22, 2.0) - pow((p.y - ${f(L.lipsMax[1] + 0.07)}) / 0.06, 2.0)) * (1.0 - lip);
  c = mix(c, uBrow * 0.5, uStubble * clamp(jaw + lipTop, 0.0, 1.0) * (0.5 + 0.5 * vnoise(p.xy * 90.0)));
  return c;
}`;
}
