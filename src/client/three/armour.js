// Outfits that fit any body: each piece is a region of the hero's own skin, smoothed into a moulded shell, pushed out,
// given a thick rolled edge, and skinned to the same skeleton. Change the body and every piece follows.
import * as T from "three";

/** Landmarks in reference space (bone heads of the unmorphed mesh). */
function landmarks(M, mean) {
  const bh = (n) => mean(M.base, M.bones.find((b) => b.n === "mixamorig:" + n).h);
  const L = {};
  for (const n of ["Hips", "Spine1", "Spine2", "Neck", "Head", "LeftShoulder", "LeftArm", "LeftForeArm", "LeftHand", "LeftUpLeg", "LeftLeg", "LeftFoot", "LeftToeBase"]) L[n] = bh(n);
  L.handTip = L.LeftHand.clone().add(L.LeftHand.clone().sub(L.LeftForeArm).normalize().multiplyScalar(1.6));
  return L;
}
/** Position along a limb (0 at a, 1 at b) and distance from its axis, mirrored so left and right share rules. */
function limb(p, a, b) {
  const q = new T.Vector3(Math.abs(p.x), p.y, p.z), ab = b.clone().sub(a), l2 = ab.lengthSq();
  const u = q.clone().sub(a).dot(ab) / l2; const c = a.clone().addScaledVector(ab, Math.max(0, Math.min(1, u)));
  return { u, d: q.distanceTo(c) };
}

/** The outfit catalogue: regions are functions of a reference-space point; push may vary along the region. */
function catalogue(L, W, ctx) {
  const arm = (p) => { const up = limb(p, L.LeftArm, L.LeftForeArm), lo = limb(p, L.LeftForeArm, L.LeftHand); return up.u < 1 ? { u: up.u * 0.5, d: up.d } : { u: 0.5 + lo.u * 0.5, d: lo.d }; };
  const leg = (p) => { const up = limb(p, L.LeftUpLeg, L.LeftLeg), lo = limb(p, L.LeftLeg, L.LeftFoot); return up.u < 1 ? { u: up.u * 0.5, d: up.d } : { u: 0.5 + lo.u * 0.5, d: lo.d }; };
  // limb membership from the skin weights, so the torso's sides never count as arm
  const inArm = (p) => W.v.arm > 0.5;
  const inLeg = (p) => W.v.leg > 0.5;
  const torso = (p, lo, hi) => p.y > lo && p.y < hi && !inArm(p) && !(p.y < L.Hips.y - 0.25 && inLeg(p));
  const handZone = (p) => W.v.hand > 0.5;
  const footZone = (p) => p.y < L.LeftFoot.y + 0.35;
  const under = [{ id: "briefs", mat: "under", push: 0.035, smooth: 3, rim: 0.03, region: (p) => p.y > L.Hips.y - 0.75 && p.y < L.Hips.y + 0.25 && !inArm(p) && !(inLeg(p) && limb(p, L.LeftUpLeg, L.LeftLeg).u > 0.12 + 0.1 * Math.max(0, -p.z)) }];
  if (ctx.female) under.push({ id: "bra", mat: "under", push: 0.035, smooth: 3, rim: 0.03, region: (p) => !inArm(p) && (W.v.bra > 0.25 || (p.y > ctx.underY - 0.18 && p.y < ctx.underY + 0.05 && p.y > L.Spine1.y - 0.4) || (p.y > ctx.underY && p.y < L.Neck.y - 0.1 && Math.abs(Math.abs(p.x) - ctx.strapX) < 0.09)) });
  return {
    plate: [
      { id: "cuirass", mat: "metal", push: 0.2, smooth: 10, rim: 0.12, region: (p) => torso(p, L.Spine1.y - 1.2, L.Neck.y - 0.35) },
      { id: "gorget", mat: "metalDark", push: 0.17, smooth: 4, rim: 0.08, region: (p) => p.y > L.Neck.y - 0.5 && p.y < L.Neck.y + 0.35 && !inArm(p) },
      { id: "faulds", mat: "metalDark", push: 0.24, smooth: 8, rim: 0.1, region: (p) => p.y > L.Hips.y - 1.25 && p.y < L.Spine1.y - 1.1 && !inArm(p) && !(Math.abs(p.x) < 0.45 && p.y < L.Hips.y - 0.3) },
      { id: "pauldron", mat: "metal", push: 0.3, smooth: 8, rim: 0.12, region: (p) => Math.abs(p.x) > L.LeftShoulder.x - 0.1 && p.y > L.LeftArm.y - 0.95 && (arm(p).u < 0.2 || !inArm(p)) && p.y < L.Neck.y - 0.15 && Math.abs(p.x) > 0.95 },
      { id: "pauldron2", mat: "metalDark", push: 0.22, smooth: 6, rim: 0.08, region: (p) => inArm(p) && arm(p).u > 0.15 && arm(p).u < 0.28 },
      { id: "vambrace", mat: "metal", push: 0.13, smooth: 6, rim: 0.07, region: (p) => inArm(p) && arm(p).u > 0.62 && arm(p).u < 0.95 },
      { id: "couter", mat: "metalDark", push: 0.17, smooth: 6, rim: 0.06, region: (p) => inArm(p) && arm(p).u > 0.44 && arm(p).u < 0.58 },
      { id: "gauntlet", mat: "metalDark", push: 0.05, smooth: 2, rim: 0.04, region: (p) => handZone(p) },
      { id: "cuisse", mat: "metal", push: 0.14, smooth: 6, rim: 0.07, region: (p) => inLeg(p) && leg(p).u > 0.12 && leg(p).u < 0.42 },
      { id: "poleyn", mat: "metalDark", push: 0.2, smooth: 6, rim: 0.07, region: (p) => inLeg(p) && leg(p).u > 0.44 && leg(p).u < 0.56 && p.z > L.LeftLeg.z - 0.3 },
      { id: "greave", mat: "metal", push: 0.13, smooth: 6, rim: 0.07, region: (p) => inLeg(p) && leg(p).u > 0.58 && leg(p).u < 0.95 },
      { id: "sabaton", mat: "metalDark", push: 0.09, smooth: 4, rim: 0.05, region: (p) => footZone(p) },
      { id: "belt", mat: "leather", push: 0.3, smooth: 8, rim: 0.06, region: (p) => p.y > L.Spine1.y - 1.25 && p.y < L.Spine1.y - 0.9 && !inArm(p) },
    ],
    leather: [
      { id: "jerkin", mat: "leather", push: 0.1, smooth: 6, rim: 0.06, region: (p) => torso(p, L.Hips.y - 0.7, L.Neck.y - 0.3) },
      { id: "mantle", mat: "leatherDark", push: 0.2, smooth: 8, rim: 0.07, region: (p) => p.y > L.LeftArm.y - 0.7 && p.y < L.Neck.y + 0.2 && (!inArm(p) || arm(p).u < 0.16) },
      { id: "bracer", mat: "leatherDark", push: 0.09, smooth: 4, rim: 0.05, region: (p) => inArm(p) && arm(p).u > 0.66 && arm(p).u < 0.94 },
      { id: "glove", mat: "leatherDark", push: 0.035, smooth: 1, rim: 0.03, region: (p) => handZone(p) },
      { id: "boot", mat: "leatherDark", push: 0.1, smooth: 4, rim: 0.06, region: (p) => inLeg(p) && leg(p).u > 0.6 || footZone(p) },
      { id: "belt", mat: "leatherDark", push: 0.16, smooth: 6, rim: 0.05, region: (p) => p.y > L.Hips.y + 0.2 && p.y < L.Hips.y + 0.55 && !inArm(p) },
      { id: "strap", mat: "leatherDark", push: 0.14, smooth: 4, rim: 0.03, region: (p) => !inArm(p) && p.y > L.Spine1.y - 0.6 && p.y < L.Neck.y && Math.abs(p.x - (p.y - L.Spine1.y) * 0.45 + 0.2) < 0.17 },
    ],
    robe: [
      { id: "robe", mat: "robe", push: 0.09, smooth: 8, rim: 0.05, region: (p) => torso(p, L.Hips.y - 0.9, L.Neck.y - 0.3) || (inArm(p) && arm(p).u < 0.9) },
      { id: "cowl", mat: "robeTrim", push: 0.2, smooth: 8, rim: 0.08, region: (p) => p.y > L.LeftArm.y - 0.45 && p.y < L.Neck.y + 0.45 && !inArm(p) },
      { id: "cuffs", mat: "robeTrim", push: (p) => 0.12 + 0.5 * Math.max(0, arm(p).u - 0.7), smooth: 4, rim: 0.05, region: (p) => inArm(p) && arm(p).u > 0.72 && arm(p).u < 0.94 },
      { id: "sash", mat: "robeTrim", push: 0.15, smooth: 6, rim: 0.05, region: (p) => p.y > L.Hips.y + 0.3 && p.y < L.Hips.y + 0.75 && !inArm(p) },
      { id: "boot", mat: "leatherDark", push: 0.07, smooth: 3, rim: 0.04, region: (p) => footZone(p) },
      { skirt: true, id: "skirt", mat: "robe" },
    ],
  };
}

/** Materials with procedural detail: hammered metal with gilded rolled edges and rivets, stitched leather, woven cloth. */
function materials(tint) {
  const metalCol = new T.Color(tint.metal), clothCol = new T.Color(tint.cloth), trimCol = new T.Color(tint.trim);
  const mk = (base, kind) => {
    const m = new T.MeshPhysicalMaterial(base);
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTrim = { value: trimCol };
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aRef; attribute float aEdge;\nvarying vec3 vRef; varying float vEdge;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRef = aRef; vEdge = aEdge;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vRef; varying float vEdge; uniform vec3 uTrim;
float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y), mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
        .replace("#include <color_fragment>", `#include <color_fragment>
        float trimBand = ${kind === "metal" ? "smoothstep(0.11, 0.08, vEdge)" : kind === "robe" ? "smoothstep(0.18, 0.14, vEdge)" : "0.0"};
        float n = vn3(vRef * 6.0) * 0.6 + vn3(vRef * 23.0) * 0.4;
        ${kind === "metal" ? `
          diffuseColor.rgb *= 0.85 + 0.25 * n;
          diffuseColor.rgb = mix(diffuseColor.rgb, uTrim, trimBand);
          vec3 cell = fract(vRef * 3.2) - 0.5; float rivet = smoothstep(0.075, 0.05, length(cell.xy)) * smoothstep(0.12, 0.14, vEdge) * smoothstep(0.24, 0.21, vEdge);
          diffuseColor.rgb = mix(diffuseColor.rgb, uTrim * 1.2, rivet);` : ""}
        ${kind === "leather" ? `
          diffuseColor.rgb *= 0.78 + 0.35 * n;
          float stitch = smoothstep(0.012, 0.0, abs(vEdge - 0.07)) * step(0.5, fract((vRef.x + vRef.y + vRef.z) * 9.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.68, 0.55), stitch * 0.85);` : ""}
        ${kind === "robe" ? `
          diffuseColor.rgb *= 0.9 + 0.08 * sin(vRef.x * 180.0) * sin(vRef.y * 180.0) + 0.08 * n;
          diffuseColor.rgb = mix(diffuseColor.rgb, uTrim, trimBand * 0.9);` : ""}
        `)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        ${kind === "metal" ? "roughnessFactor = clamp(roughnessFactor + (n - 0.5) * 0.25 - trimBand * 0.1, 0.12, 0.9);" : ""}`);
    };
    return m;
  };
  return {
    metal: mk({ color: metalCol, metalness: 1, roughness: 0.32, clearcoat: 0.2, clearcoatRoughness: 0.4 }, "metal"),
    metalDark: mk({ color: metalCol.clone().multiplyScalar(0.62), metalness: 1, roughness: 0.4 }, "metal"),
    leather: mk({ color: new T.Color("#6a4630"), roughness: 0.68, sheen: 0.3, sheenColor: new T.Color("#a07050") }, "leather"),
    leatherDark: mk({ color: new T.Color("#3e2a1e"), roughness: 0.62, sheen: 0.3, sheenColor: new T.Color("#806048") }, "leather"),
    robe: mk({ color: clothCol, roughness: 0.85, sheen: 0.25, sheenRoughness: 0.6, sheenColor: clothCol.clone().lerp(new T.Color(1, 1, 1), 0.2), side: T.DoubleSide }, "robe"),
    under: mk({ color: new T.Color("#2a2228"), roughness: 0.6, sheen: 0.8, sheenRoughness: 0.4, sheenColor: new T.Color("#806070") }, "leather"),
    robeTrim: mk({ color: clothCol.clone().multiplyScalar(0.55), roughness: 0.75, sheen: 0.25, sheenColor: new T.Color("#a0a0b0") }, "robe"),
  };
}

/**
 * Build an outfit. ctx: { M, P (morphed rest positions), skel, smoothed, srcNormals, mean }. Returns a Group of skinned meshes.
 */
export function buildOutfit(kind, tint, ctx) {
  const group = new T.Group();
  const { M, P, skel } = ctx;
  const W = { v: null };
  const L = landmarks(M, ctx.mean);
  // bra band height and strap line from the bust mask
  { let lo = Infinity, sx = 0, n = 0; for (let i = 0; i < M.nv; i++) if (ctx.bra[i] > 0.5 && M.base[i * 3 + 2] > 0) { lo = Math.min(lo, M.base[i * 3 + 1]); sx += Math.abs(M.base[i * 3]); n++; } ctx.underY = lo; ctx.strapX = n ? sx / n : 0.6; }
  const cat = catalogue(L, W, ctx)[kind]; if (!cat) return group;
  const mats = materials(tint), body = M.meshes.body;
  const nr = body.src.length, ref = (i) => new T.Vector3(M.base[i * 3], M.base[i * 3 + 1], M.base[i * 3 + 2]);
  const smoothCache = new Map();
  // per source vertex: how much of it the arm, hand and leg bones carry
  const grp = M.bones.map((b) => /Hand/.test(b.n) ? "hand" : /(Arm|Hand)/.test(b.n) ? "arm" : /(Leg|Foot|Toe)/.test(b.n) ? "leg" : "");
  const WV = new Map();
  for (let k = 0; k < nr; k++) { const i = body.src[k]; if (WV.has(i)) continue; const o = { arm: 0, hand: 0, leg: 0, bra: ctx.bra[i] };
    for (let q = 0; q < 4; q++) { const g = grp[body.sw[k * 4 + q]], w = body.ww[k * 4 + q] / 255; if (g === "hand") { o.hand += w; o.arm += w; } else if (g) o[g] += w; }
    WV.set(i, o); }
  for (const pc of cat) {
    if (pc.skirt) { const sk = skirt(ctx, L, mats[pc.mat]); group.add(sk); group.userData.step = sk.userData.step; continue; }
    // which source vertices are in this piece
    const inSrc = new Uint8Array(M.nv);
    for (let k = 0; k < nr; k++) { const i = body.src[k]; if (!inSrc[i]) { W.v = WV.get(i); if (pc.region(ref(i))) inSrc[i] = 1; } }
    const keep = [];
    for (let f = 0; f < body.idx.length; f += 3) { const a = body.idx[f], b = body.idx[f + 1], c = body.idx[f + 2]; if (inSrc[body.src[a]] && inSrc[body.src[b]] && inSrc[body.src[c]]) keep.push(a, b, c); }
    if (!keep.length) continue;
    // moulded shape: smooth the whole body, then push this region out along its normals
    if (!smoothCache.has(pc.smooth)) smoothCache.set(pc.smooth, pc.smooth ? ctx.smoothed(P, body, pc.smooth) : P);
    const Ps = smoothCache.get(pc.smooth), N = ctx.srcNormals(Ps, body);
    const pushOf = (i) => { W.v = WV.get(i); return typeof pc.push === "function" ? pc.push(ref(i)) : pc.push; };
    // boundary edges (by source vertex, so UV seams are not edges)
    const ek = (a, b) => (a < b ? a * 65536 + b : b * 65536 + a), cnt = new Map(), rep = new Map();
    for (let f = 0; f < keep.length; f += 3) for (let e = 0; e < 3; e++) {
      const ra = keep[f + e], rb = keep[f + (e + 1) % 3], a = body.src[ra], b = body.src[rb];
      const k = ek(a, b); cnt.set(k, (cnt.get(k) ?? 0) + 1); if (!rep.has(k)) rep.set(k, [ra, rb]);
    }
    const border = new Set(), borderEdges = [];
    for (const [k, c] of cnt) if (c === 1) { const [ra, rb] = rep.get(k); borderEdges.push([ra, rb]); border.add(body.src[ra]); border.add(body.src[rb]); }
    // distance from the edge (in hops) for trims and stitching
    // distance from the edge across the surface (reference decimetres), relaxed a few rounds
    const nb = ctx.neighbours(body), dist = new Map(); let frontier = [...border]; for (const b of frontier) dist.set(b, 0);
    const el = (a, b) => Math.hypot(M.base[a * 3] - M.base[b * 3], M.base[a * 3 + 1] - M.base[b * 3 + 1], M.base[a * 3 + 2] - M.base[b * 3 + 2]);
    for (let h = 1; h < 40 && frontier.length; h++) { const nx = new Set(); for (const v of frontier) { const dv = dist.get(v); if (dv > 0.6) continue; for (const w of nb.get(v) ?? []) if (inSrc[w]) { const d = dv + el(v, w); if (d < (dist.get(w) ?? Infinity)) { dist.set(w, d); nx.add(w); } } } frontier = [...nx]; }
    // geometry: outer shell (all body render verts, only kept triangles reference them) + inner rim verts
    const used = new Map(); const remap = (r) => { if (!used.has(r)) used.set(r, used.size); return used.get(r); };
    const idx = keep.map(remap);
    const rimMap = new Map(); // src -> new inner vertex index
    const outerList = [...used.keys()];
    const n0 = outerList.length;
    for (const [ra, rb] of borderEdges) for (const r of [ra, rb]) { const s = body.src[r]; if (!rimMap.has(s)) rimMap.set(s, { r, i: n0 + rimMap.size }); }
    const total = n0 + rimMap.size;
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2), aRef = new Float32Array(total * 3), aEdge = new Float32Array(total), si = new Uint16Array(total * 4), sw = new Float32Array(total * 4);
    const put = (j, r, push) => {
      const i = body.src[r], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2], l = Math.hypot(nx, ny, nz) || 1;
      pos[j * 3] = Ps[i * 3] + nx / l * push; pos[j * 3 + 1] = Ps[i * 3 + 1] + ny / l * push; pos[j * 3 + 2] = Ps[i * 3 + 2] + nz / l * push;
      nor[j * 3] = nx / l; nor[j * 3 + 1] = ny / l; nor[j * 3 + 2] = nz / l;
      uv[j * 2] = body.uv[r * 2]; uv[j * 2 + 1] = body.uv[r * 2 + 1];
      aRef[j * 3] = M.base[i * 3]; aRef[j * 3 + 1] = M.base[i * 3 + 1]; aRef[j * 3 + 2] = M.base[i * 3 + 2];
      aEdge[j] = dist.get(i) ?? 1;
      for (let q = 0; q < 4; q++) { si[j * 4 + q] = body.sw[r * 4 + q]; sw[j * 4 + q] = body.ww[r * 4 + q] / 255; }
    };
    outerList.forEach((r, j) => put(j, r, pushOf(body.src[r])));
    for (const [s, { r, i }] of rimMap) put(i, r, Math.max(0.01, pushOf(s) - pc.rim));
    // rim walls: a rolled edge between the outer shell and the inner lip
    for (const [ra, rb] of borderEdges) {
      const oa = used.get(ra), ob = used.get(rb), ia = rimMap.get(body.src[ra]).i, ib = rimMap.get(body.src[rb]).i;
      idx.push(oa, ia, ob, ob, ia, ib);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("normal", new T.BufferAttribute(nor, 3));
    geo.setAttribute("uv", new T.BufferAttribute(uv, 2)); geo.setAttribute("aRef", new T.BufferAttribute(aRef, 3)); geo.setAttribute("aEdge", new T.BufferAttribute(aEdge, 1));
    geo.setAttribute("skinIndex", new T.BufferAttribute(si, 4)); geo.setAttribute("skinWeight", new T.BufferAttribute(sw, 4));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new T.SkinnedMesh(geo, mats[pc.mat]); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = pc.id;
    group.add(mesh); mesh.bind(skel, mesh.matrixWorld);
  }
  return group;
}

/**
 * A robe skirt as cloth: a flared tube pinned to the hips, simulated with Verlet steps and kept outside the legs by capsules,
 * so a stride pushes the cloth instead of the legs cutting through it.
 */
function skirt(ctx, L, mat) {
  const { M, P, skel } = ctx, body = M.meshes.body;
  const bi = (n) => M.bones.findIndex((b) => b.n === "mixamorig:" + n);
  // hip ring measured on the morphed body (arm and hand verts left out by their skin weights)
  const armB = new Set(M.bones.map((b, i) => (/(Arm|Hand)/.test(b.n) ? i : -1)));
  const hipY = L.Hips.y + 0.3; let xMax = 0, zF = -Infinity, zB = Infinity, cnt = 0, minY = Infinity, yAt = 0;
  for (let k = 0; k < body.src.length; k++) {
    const i = body.src[k], ry = M.base[i * 3 + 1]; minY = Math.min(minY, P[i * 3 + 1]);
    let armW = 0; for (let q = 0; q < 4; q++) if (armB.has(body.sw[k * 4 + q])) armW += body.ww[k * 4 + q] / 255;
    if (Math.abs(ry - hipY) < 0.1 && armW < 0.2) { xMax = Math.max(xMax, Math.abs(P[i * 3])); zF = Math.max(zF, P[i * 3 + 2]); zB = Math.min(zB, P[i * 3 + 2]); yAt += P[i * 3 + 1]; cnt++; }
  }
  yAt /= cnt; const cz = (zF + zB) / 2, rx = xMax, rz = (zF - zB) / 2;
  // leg capsules: radius from the body verts each bone mostly carries
  const legBones = [["LeftUpLeg", "LeftLeg"], ["LeftLeg", "LeftFoot"], ["RightUpLeg", "RightLeg"], ["RightLeg", "RightFoot"]].map(([a, b]) => [bi(a), bi(b)]);
  const headOf = (b) => ctx.mean(P, M.bones[b].h);
  const caps = legBones.map(([a, b]) => {
    const A = headOf(a), B = headOf(b), ds = [];
    for (let k = 0; k < body.src.length; k++) {
      let best = 0, bw = 0; for (let q = 0; q < 4; q++) if (body.ww[k * 4 + q] > bw) { bw = body.ww[k * 4 + q]; best = body.sw[k * 4 + q]; }
      if (best !== a) continue; const i = body.src[k], v = new T.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
      const ab = B.clone().sub(A), u = Math.max(0, Math.min(1, v.clone().sub(A).dot(ab) / ab.lengthSq())); ds.push(v.distanceTo(A.clone().addScaledVector(ab, u)));
    }
    ds.sort((x, y) => x - y); return { a, b, r: (ds[Math.floor(ds.length * 0.85)] ?? 0.6) + 0.12 };
  });
  const RINGS = 14, SEGS = 56, top = yAt, bot = minY + 0.55, NV = (RINGS + 1) * (SEGS + 1);
  const rest = new Float32Array(NV * 3), uv = [], aRef = [], aEdge = [], idx = [];
  for (let r = 0; r <= RINGS; r++) {
    const t = r / RINGS, y = top + (bot - top) * t;
    let need = 0; for (const c of caps) { const A = headOf(c.a), B = headOf(c.b); if ((y - A.y) * (y - B.y) > 0) continue; const u = (y - A.y) / (B.y - A.y); need = Math.max(need, Math.abs(A.x + (B.x - A.x) * u) + c.r + 0.25); }
    const flare = Math.max(1.08 + t * 0.65, need / rx);
    for (let s = 0; s <= SEGS; s++) {
      const a = (s / SEGS) * Math.PI * 2, j = r * (SEGS + 1) + s;
      rest[j * 3] = Math.sin(a) * rx * flare; rest[j * 3 + 1] = y; rest[j * 3 + 2] = cz + Math.cos(a) * rz * flare * 1.05 + Math.cos(a * 9) * 0.035 * t;
      uv.push(s / SEGS, t); aRef.push(rest[j * 3] * 0.3, y, rest[j * 3 + 2]); aEdge.push((RINGS - r) / RINGS * 1.2);
    }
  }
  for (let r = 0; r < RINGS; r++) for (let s = 0; s < SEGS; s++) { const a = r * (SEGS + 1) + s, b = a + SEGS + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const geo = new T.BufferGeometry();
  const pos = new Float32Array(rest); geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute("aRef", new T.Float32BufferAttribute(aRef, 3)); geo.setAttribute("aEdge", new T.Float32BufferAttribute(aEdge, 1));
  geo.setIndex(idx); geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, mat); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = "skirt";
  // simulation state (hero-local space); seam column s=SEGS copies s=0
  const hips = skel.bones[bi("Hips")], hipsBindInv = hips.matrixWorld.clone().invert();
  const cur = new Float32Array(rest), prev = new Float32Array(rest), W = SEGS + 1;
  const vL = new Float32Array(NV); for (let j = W; j < NV; j++) vL[j] = Math.hypot(rest[j * 3] - rest[(j - W) * 3], rest[j * 3 + 1] - rest[(j - W) * 3 + 1], rest[j * 3 + 2] - rest[(j - W) * 3 + 2]);
  const hLen = new Float32Array(RINGS + 1);
  for (let r = 0; r <= RINGS; r++) { const a = r * W, b = a + 1; hLen[r] = Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 2] - rest[b * 3 + 2]); }
  const mHip = new T.Matrix4(), inv = new T.Matrix4(), v = new T.Vector3(), A = new T.Vector3(), B = new T.Vector3(), seg = new T.Vector3();
  let acc = 0, started = false, lastHip = null;
  const target = new Float32Array(NV * 3);
  mesh.userData.step = (dt) => {
    inv.copy(mesh.parent.matrixWorld).invert();
    const hipNow = new T.Matrix4().multiplyMatrices(inv, hips.matrixWorld).multiply(hipsBindInv);
    if (!lastHip) lastHip = hipNow.clone();
    acc = Math.min(acc + dt, 0.1); const H = 1 / 60;
    const capW = caps.map((c) => [new T.Matrix4().multiplyMatrices(inv, skel.bones[c.a].matrixWorld), new T.Matrix4().multiplyMatrices(inv, skel.bones[c.b].matrixWorld)]);
    const capA = capW.map(([ma]) => new T.Vector3().setFromMatrixPosition(ma)), capB = capW.map(([, mb]) => new T.Vector3().setFromMatrixPosition(mb));
    const n = Math.max(1, Math.round(acc / H)); acc -= n * H; if (acc < 0) acc = 0;
    for (let st = 1; st <= n; st++) {
      // interpolate the hip frame across substeps
      const f = st / n; mHip.copy(lastHip); for (let e = 0; e < 16; e++) mHip.elements[e] += (hipNow.elements[e] - lastHip.elements[e]) * f;
      for (let j = 0; j < NV; j++) { v.fromArray(rest, j * 3).applyMatrix4(mHip); target[j * 3] = v.x; target[j * 3 + 1] = v.y; target[j * 3 + 2] = v.z; }
      const hc = new T.Vector3(0, 0, cz).applyMatrix4(mHip);
      if (!started) { cur.set(target); prev.set(target); started = true; }
      for (let j = W; j < NV; j++) {
        const o = j * 3; let vx = (cur[o] - prev[o]) * 0.96, vy = (cur[o + 1] - prev[o + 1]) * 0.96, vz = (cur[o + 2] - prev[o + 2]) * 0.96;
        const sp = Math.hypot(vx, vy, vz); if (sp > 0.25) { vx *= 0.25 / sp; vy *= 0.25 / sp; vz *= 0.25 / sp; }
        prev[o] = cur[o]; prev[o + 1] = cur[o + 1]; prev[o + 2] = cur[o + 2];
        cur[o] += vx; cur[o + 1] += vy - 9.8 * 10 * H * H; cur[o + 2] += vz;
        const k = 0.04 * (1 - (j / W | 0) / RINGS) + 0.012; // hold the flare, stronger near the waist
        cur[o] += (target[o] - cur[o]) * k; cur[o + 1] += (target[o + 1] - cur[o + 1]) * k; cur[o + 2] += (target[o + 2] - cur[o + 2]) * k;
      }
      for (let j = 0; j < W; j++) { cur[j * 3] = target[j * 3]; cur[j * 3 + 1] = target[j * 3 + 1]; cur[j * 3 + 2] = target[j * 3 + 2]; }
      for (let it = 0; it < 4; it++) {
        for (let r = 1; r <= RINGS; r++) for (let s = 0; s < SEGS; s++) {
          const j = r * W + s, up = j - W, o = j * 3, u = up * 3;
          // vertical: fixed length to the ring above
          let dx = cur[o] - cur[u], dy = cur[o + 1] - cur[u + 1], dz = cur[o + 2] - cur[u + 2], d = Math.hypot(dx, dy, dz) || 1e-6, c = (d - vL[j]) / d;
          const wu = r === 1 ? 0 : 0.5, wj = 1 - wu;
          cur[o] -= dx * c * wj; cur[o + 1] -= dy * c * wj; cur[o + 2] -= dz * c * wj; cur[u] += dx * c * wu; cur[u + 1] += dy * c * wu; cur[u + 2] += dz * c * wu;
          // around the ring: may bunch, may stretch a little
          const nx = r * W + ((s + 1) % SEGS), q = nx * 3;
          dx = cur[q] - cur[o]; dy = cur[q + 1] - cur[o + 1]; dz = cur[q + 2] - cur[o + 2]; d = Math.hypot(dx, dy, dz) || 1e-6;
          const lo = hLen[r] * 0.7, hi = hLen[r] * 1.4; if (d < lo || d > hi) { c = (d - (d < lo ? lo : hi)) / d * 0.5; cur[o] += dx * c; cur[o + 1] += dy * c; cur[o + 2] += dz * c; cur[q] -= dx * c; cur[q + 1] -= dy * c; cur[q + 2] -= dz * c; }
        }
        // legs push the cloth out
        for (let j = W; j < NV; j++) {
          const o = j * 3; v.fromArray(cur, o);
          for (let c = 0; c < caps.length; c++) {
            A.copy(capA[c]); B.copy(capB[c]); seg.subVectors(B, A); const u = Math.max(0, Math.min(1, v.clone().sub(A).dot(seg) / seg.lengthSq()));
            const cp = A.addScaledVector(seg, u), off = v.clone().sub(cp), d = off.length(), R = caps[c].r;
            if (d < R) {
              // always push outward from the body's centre line, so a leg can never end up outside the cloth
              const rad = new T.Vector3(v.x - hc.x, 0, v.z - hc.z).normalize();
              if (off.dot(rad) < -0.5 * d && d < 0.6 * R) v.copy(cp).addScaledVector(rad, R); else { off.multiplyScalar((R - d) / (d || 1e-6)); v.add(off); }
            }
          }
          cur[o] = v.x; cur[o + 1] = v.y; cur[o + 2] = v.z;
        }
      }
      for (let r = 0; r <= RINGS; r++) { const a = r * W, b = a + SEGS; cur[b * 3] = cur[a * 3]; cur[b * 3 + 1] = cur[a * 3 + 1]; cur[b * 3 + 2] = cur[a * 3 + 2]; prev[b * 3] = prev[a * 3]; prev[b * 3 + 1] = prev[a * 3 + 1]; prev[b * 3 + 2] = prev[a * 3 + 2]; }
    }
    lastHip.copy(hipNow);
    pos.set(cur); geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
  };
  return mesh;
}
