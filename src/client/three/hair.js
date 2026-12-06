// Hair generator: strand-card hair grown from the scalp of the morphed MakeHuman head, many styles from one set of rules.
import * as T from "three";

/** Style table. Lengths in decimetres per scalp zone [front, top, side, back]; flow is how roots lean; extras shape it. */
export const STYLES = {
  bald: null,
  buzz: { shell: 0.55, cards: 0 },
  crop: { shell: 0.95, len: [0.35, 0.45, 0.25, 0.25], flow: "forward", lift: 0.25, grav: 0.1, w: 0.26, n: 1100, vol: 0.07, hugAll: true },
  sidepart: { shell: 0.95, len: [0.9, 0.8, 0.45, 0.35], flow: "part", lift: 0.18, grav: 0.3, w: 0.28, n: 1200, vol: 0.1, hugAll: true },
  slick: { shell: 0.95, len: [0.9, 0.9, 0.5, 0.6], flow: "back", lift: 0.06, grav: 0.15, w: 0.28, n: 1200, vol: 0.07, hugAll: true },
  undercut: { shell: 0.5, len: [1.1, 1.0, 0, 0], flow: "back", lift: 0.15, grav: 0.2, w: 0.28, n: 800, vol: 0.14, hugAll: true, topOnly: true },
  bob: { shell: 0.95, len: [0.9, 1.6, 1.7, 1.6], flow: "down", lift: 0.1, grav: 0.8, w: 0.3, n: 1500, vol: 0.12, fringeLen: 0.5 },
  shoulder: { shell: 0.95, len: [1.6, 2.6, 2.6, 2.8], flow: "part", lift: 0.08, grav: 1, w: 0.32, n: 1600 },
  long: { shell: 0.95, len: [2.2, 4.2, 4.0, 4.6], flow: "part", lift: 0.06, grav: 1, w: 0.34, n: 1800 },
  wavy: { shell: 0.95, len: [2.2, 4.0, 3.8, 4.3], flow: "part", lift: 0.1, grav: 0.9, w: 0.36, n: 1800, curl: [0.14, 1.6] },
  curls: { shell: 0.95, len: [0.6, 1.1, 0.9, 1.0], flow: "down", lift: 0.35, grav: 0.3, w: 0.32, n: 1700, curl: [0.12, 3.5], vol: 0.3, hugAll: true },
  ponytail: { shell: 0.95, len: [1.0, 1.0, 1.0, 1.0], flow: "back", lift: 0.12, grav: 0.1, w: 0.26, n: 1100, gather: "tail", tail: 3.4 },
  bun: { shell: 0.95, len: [1.0, 0.9, 1.0, 0.8], flow: "back", lift: 0.12, grav: 0.1, w: 0.26, n: 1100, gather: "bun" },
  braid: { shell: 0.95, len: [1.0, 1.0, 1.0, 1.0], flow: "back", lift: 0.12, grav: 0.1, w: 0.26, n: 1100, gather: "braid", tail: 3.8 },
  mohawk: { shell: 0.3, len: [0.9, 1.1, 0, 0], flow: "back", lift: 1.0, grav: 0.05, w: 0.24, n: 800, strip: 0.3, vol: 0.75, hugAll: true },
  locs: { shell: 0.95, len: [1.8, 3.2, 3.0, 3.4], flow: "down", lift: 0.1, grav: 1, w: 0.14, n: 320, locs: true },
};

let strandTex = null, braidTex = null;
/** An alpha texture of fine strands: many thin lines with tapering ends, so one card reads as a lock of hair. */
function strands() {
  if (strandTex) return strandTex;
  const c = document.createElement("canvas"); c.width = 256; c.height = 512; const g = c.getContext("2d");
  g.fillStyle = "#000"; g.fillRect(0, 0, 256, 512);
  // a soft base so the card reads as a full lock, then strands on top
  const bg = g.createLinearGradient(0, 0, 0, 512); bg.addColorStop(0, "rgba(255,255,255,0.75)"); bg.addColorStop(0.7, "rgba(255,255,255,0.55)"); bg.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = bg; g.fillRect(40, 0, 176, 512);
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256, w = 0.6 + Math.random() * 1.6, end = 380 + Math.random() * 132, a = 0.5 + Math.random() * 0.5;
    const gr = g.createLinearGradient(0, 0, 0, end); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.75, `rgba(255,255,255,${a * 0.9})`); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.strokeStyle = gr; g.lineWidth = w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (Math.random() - 0.5) * 10, end * 0.4, x + (Math.random() - 0.5) * 14, end * 0.7, x + (Math.random() - 0.5) * 18, end); g.stroke();
  }
  // soft side falloff so card edges vanish
  const e = g.createLinearGradient(0, 0, 256, 0); e.addColorStop(0, "rgba(0,0,0,0.85)"); e.addColorStop(0.18, "rgba(0,0,0,0)"); e.addColorStop(0.82, "rgba(0,0,0,0)"); e.addColorStop(1, "rgba(0,0,0,0.85)");
  g.globalCompositeOperation = "source-atop"; g.fillStyle = e; g.fillRect(0, 0, 256, 512);
  strandTex = new T.CanvasTexture(c); strandTex.wrapS = T.RepeatWrapping; strandTex.anisotropy = 4;
  return strandTex;
}

/** Seeded random, so a style looks the same on every rebuild. */
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/**
 * Build hair for one hero. P: morphed source positions; body: body mesh record; ref: reference positions;
 * lm: landmarks; region(refPos) -> signed scalp coverage; headPos: head bone world position at rest.
 */
export function buildHair(style, { P, body, ref, region, headPos, colour, seed = 7 }) {
  const S = STYLES[style]; const group = new T.Group();
  if (!S || !S.n) return { group, shell: S ? S.shell : 0 };
  const R = rng(seed + style.length * 101);
  // head ellipsoid from the morphed head vertices (for collision), and a torso ellipsoid below it
  const hv = [], tv = [];
  const neckY = region.neckY;
  for (let k = 0; k < body.src.length; k++) {
    const i = body.src[k], ry = ref[i * 3 + 1];
    if (ry > neckY + 0.35) hv.push(i); else if (ry > neckY - 2.4 && ry < neckY - 0.2 && Math.abs(ref[i * 3]) < 1.05) tv.push(i);
  }
  const box = (ids) => { const b = new T.Box3(); const v = new T.Vector3(); for (const i of ids) b.expandByPoint(v.fromArray(P, i * 3)); return b; };
  const hb = box(hv), hc = hb.getCenter(new T.Vector3()), hr = hb.getSize(new T.Vector3()).multiplyScalar(0.5);
  hr.x *= 0.86; hr.z *= 0.88; hr.y *= 0.97; hc.z -= hr.z * 0.04;
  const tb = box(tv), tc = tb.getCenter(new T.Vector3()), tr = tb.getSize(new T.Vector3()).multiplyScalar(0.5);
  tr.x *= 1.05; tr.z *= 1.0; tc.y += tr.y * 0.1;
  const pushOut = (p, c, r, pad) => {
    const q = new T.Vector3((p.x - c.x) / (r.x + pad), (p.y - c.y) / (r.y + pad), (p.z - c.z) / (r.z + pad));
    const l = q.length(); if (l >= 1) return false;
    q.multiplyScalar(1 / Math.max(l, 1e-4)); p.set(c.x + q.x * (r.x + pad), c.y + q.y * (r.y + pad), c.z + q.z * (r.z + pad)); return true;
  };
  // candidate roots: scalp triangles inside the style's region, area-weighted
  const tris = [], area = [];
  let total = 0; const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  const rv = (i) => new T.Vector3(ref[i * 3], ref[i * 3 + 1], ref[i * 3 + 2]);
  for (let f = 0; f < body.idx.length; f += 3) {
    const i0 = body.src[body.idx[f]], i1 = body.src[body.idx[f + 1]], i2 = body.src[body.idx[f + 2]];
    const m = rv(i0).add(rv(i1)).add(rv(i2)).multiplyScalar(1 / 3);
    if (region.f(m, S) < 0.02) continue;
    a.fromArray(P, i0 * 3); b.fromArray(P, i1 * 3); c.fromArray(P, i2 * 3);
    const ar = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;
    tris.push([i0, i1, i2]); total += ar; area.push(total);
  }
  if (!tris.length) return { group, shell: S.shell };
  const back = new T.Vector3(0, -0.15, -1).normalize();
  const tailAnchor = new T.Vector3(hc.x, hc.y - hr.y * (S.gather === "bun" ? -0.3 : 0.0), hc.z - hr.z * 1.22);
  const pos = [], uv = [], col = [], idx = [], cards = [];
  const base = new T.Color(colour), tmp = new T.Color();
  const SEG = S.gather ? 10 : 12;
  for (let n = 0; n < S.n; n++) {
    // pick a root
    const r = R() * total; let lo = 0, hi = area.length - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (area[mid] < r) lo = mid + 1; else hi = mid; }
    const [i0, i1, i2] = tris[lo]; let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const root = new T.Vector3().fromArray(P, i0 * 3).multiplyScalar(1 - u - v).addScaledVector(new T.Vector3().fromArray(P, i1 * 3), u).addScaledVector(new T.Vector3().fromArray(P, i2 * 3), v);
    const rr = rv(i0).multiplyScalar(1 - u - v).addScaledVector(rv(i1), u).addScaledVector(rv(i2), v);
    const out = root.clone().sub(hc).normalize();
    // zone length: front / top / side / back blended by direction from the head centre
    const fz = Math.max(0, out.z), tz = Math.max(0, out.y), sz = Math.abs(out.x), bz = Math.max(0, -out.z);
    const wsum = fz + tz + sz + bz + 1e-4;
    let L = (S.len[0] * fz + S.len[1] * tz + S.len[2] * sz + S.len[3] * bz) / wsum;
    
    if (S.strip && Math.abs(rr.x) > S.strip) continue;
    if (L < 0.05) continue;
    L *= 0.85 + R() * 0.3;
    // initial direction from the flow
    const flow = new T.Vector3();
    const partX = 0.25; // a side parting on the hero's left
    if (S.flow === "forward") flow.set(0, -0.2, 1);
    else if (S.flow === "back") flow.copy(back).add(new T.Vector3(0, 0.25, 0));
    else if (S.flow === "up") flow.set(0, 1, 0);
    else if (S.flow === "out") flow.copy(out);
    else if (S.flow === "down") flow.set(out.x * 0.6, -1, out.z * 0.6);
    else if (out.z < -0.15) flow.set(out.x * 0.3, -1, -0.2);
    else flow.set(rr.x > partX ? 1 : -1, -0.3, out.z > 0.4 ? 0.2 : -0.3);
    // keep the face clear: only the very front makes a fringe, the rest sweeps to the sides
    if ((S.flow === "down" || S.flow === "part") && out.z > 0.1 && L > 0.5) {
      const fringe = S.fringeLen && out.z > 0.55 && Math.abs(out.x) < 0.4;
      if (fringe) L = S.fringeLen * (0.9 + R() * 0.2); else flow.set(rr.x >= 0 ? 1 : -1, -0.5, -0.45);
    }
    flow.normalize(); const tang = flow.clone().addScaledVector(out, -flow.dot(out)); if (tang.lengthSq() < 1e-4) tang.set(0, -1, 0);
    let dir = tang.normalize().add(out.clone().multiplyScalar(S.lift)).normalize();
    // grow the guide
    const r0 = root.distanceTo(hc);
    const pts = [root.clone().addScaledVector(out, -0.02)];
    const seg = L / SEG, curlPh = R() * 6.28, sideAxis = new T.Vector3().crossVectors(out, new T.Vector3(0, 1, 0)).normalize();
    const p = root.clone();
    const gatherT = S.gather ? 0.75 : 2;
    for (let s = 1; s <= SEG; s++) {
      const t = s / SEG;
      dir.y -= S.grav * seg * 0.9;
      if (S.gather && t <= gatherT) { const to = tailAnchor.clone().sub(p); dir.lerp(to.normalize(), 0.25 + 0.5 * t); }
      dir.normalize();
      p.addScaledVector(dir, seg);
      if (S.curl) { const k = S.curl[0] * Math.sin(curlPh + t * S.curl[1] * 6.28); p.addScaledVector(sideAxis, k * seg * 3); }
      // stay close to the scalp (styled volume) until the hair hangs free below the ears
      const vol = (S.vol ?? 0.12) + 0.05 * t;
      if (p.y > hc.y - hr.y * (S.hangAt ?? 0.15) || S.hugAll) {
        // radial band above the scalp, measured from the root's own distance to the head centre
        const d = p.clone().sub(hc), l = d.length(), lo = r0 + 0.055 + 0.02 * t, hiR = r0 + vol;
        const nrm = d.clone().normalize();
        if (l > hiR) { p.copy(hc).addScaledVector(nrm, hiR); dir.addScaledVector(nrm, -Math.max(0, dir.dot(nrm))).normalize(); }
        else if (l < lo) { p.copy(hc).addScaledVector(nrm, lo); dir.addScaledVector(nrm, -Math.min(0, dir.dot(nrm))).normalize(); }
      }
      // never hang in front of the face
      if (p.z > hc.z + hr.z * 0.3 && p.y < hc.y + hr.y * 0.3 && p.y > hc.y - hr.y * 1.3 && Math.abs(p.x - hc.x) < hr.x * 0.78 && !(S.fringeLen && p.y > hc.y + hr.y * 0.05)) {
        p.x = hc.x + Math.sign(p.x - hc.x || (rr.x >= 0 ? 1 : -1)) * hr.x * 0.78; dir.x += Math.sign(p.x - hc.x) * 0.3; dir.z -= 0.3; dir.normalize();
      }
      // hug the head and fall over the shoulders, not through them
      if (pushOut(p, hc, hr, 0.05 + 0.04 * t) || (p.y < hc.y - hr.y * 0.6 && pushOut(p, tc, tr, 0.08 + 0.05 * t))) {
        const nrm = p.clone().sub(p.y < hc.y - hr.y * 0.6 ? tc : hc).normalize(); dir.addScaledVector(nrm, -dir.dot(nrm)).normalize();
      }
      pts.push(p.clone());
    }
    cards.push({ pts, root: root.clone(), L, w0: S.w * (0.7 + R() * 0.6), shade: 0.8 + R() * 0.35, fly: R() < 0.06 && out.z < 0.1, ph: R() * 6.28 });
  }
  // clumps: every few cards is a guide; the rest gather towards their nearest guide at the tips (loose, natural locks)
  const G = Math.max(8, Math.round(cards.length / 9));
  const guides = cards.slice(0, G);
  const loose = S.hugAll ? 0.25 : 1;
  for (const c of cards) {
    let best = guides[0], bd = Infinity;
    for (const g of guides) { const d = g.root.distanceToSquared(c.root); if (d < bd && g.pts.length === c.pts.length) { bd = d; best = g; } }
    c.guide = best;
    if (c === best) continue;
    const off = c.root.clone().sub(best.root);
    for (let s2 = 1; s2 < c.pts.length; s2++) {
      const t = s2 / (c.pts.length - 1), k = (S.hugAll ? 0.25 : 0.55) * Math.pow(t, 1.4);
      const tgt = best.pts[s2].clone().addScaledVector(off, 1 - 0.7 * t);
      c.pts[s2].lerp(tgt, k);
    }
  }
  // gentle waves and a few flyaways, so no lock is a straight ribbon
  for (const c of cards) {
    const side = new T.Vector3().crossVectors(c.pts[c.pts.length - 1].clone().sub(c.pts[0]).normalize(), new T.Vector3(0, 0, 1));
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize();
    for (let s2 = 1; s2 < c.pts.length; s2++) {
      const t = s2 / (c.pts.length - 1);
      c.pts[s2].addScaledVector(side, Math.sin(c.ph + t * 5.5) * 0.025 * c.L * t * loose);
      if (c.fly) c.pts[s2].addScaledVector(c.pts[s2].clone().sub(hc).normalize(), 0.12 * t * t * c.L * loose);
    }
  }
  // emit the cards; each vertex remembers its guide and position along it, for the physics
  const gIndex = new Map(guides.map((g, i) => [g, i]));
  const vGuide = [], vSeg = [], vW = [];
  for (const c of cards) {
    const pts = c.pts, L = c.L, w0 = c.w0;
    tmp.copy(base).multiplyScalar(c.shade);
    const start = pos.length / 3, gi = gIndex.get(c.guide);
    for (let s = 0; s < pts.length; s++) {
      const t = s / (pts.length - 1), q = pts[s];
      const tan = (s < pts.length - 1 ? pts[s + 1].clone().sub(q) : q.clone().sub(pts[s - 1])).normalize();
      const nrm = q.clone().sub(q.y < hc.y - hr.y * 0.6 ? tc : hc).normalize();
      const side = new T.Vector3().crossVectors(tan, nrm).normalize().multiplyScalar(w0 * (1 - 0.6 * t) * 0.5);
      pos.push(q.x - side.x, q.y - side.y, q.z - side.z, q.x + side.x, q.y + side.y, q.z + side.z);
      const vv = 1 - t * Math.max(L / 4.5, 0.55); uv.push(0, vv, 1, vv);
      const shade = 0.55 + 0.45 * Math.min(1, t * 3);
      col.push(tmp.r * shade, tmp.g * shade, tmp.b * shade, tmp.r * shade, tmp.g * shade, tmp.b * shade);
      if (s) { const o = start + (s - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
      vGuide.push(gi, gi); vSeg.push(s, s); vW.push(1, 1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const mat = hairMat();
  const mesh = new T.Mesh(geo, mat); mesh.castShadow = true; mesh.position.copy(headPos).negate(); mesh.frustumCulled = false;
  group.add(mesh);
  const sims = [];
  if (guides.length) sims.push(makeSim(mesh, guides.map((g) => g.pts), vGuide, vSeg, S.hugAll ? 0.6 : S.stiff ?? 0.22));
  // gathered styles: the tail, braid or bun as its own lock
  if (S.gather) {
    const tailGeo = S.gather === "bun" ? bunGeo(tailAnchor, hr, R) : tailGeoF(tailAnchor, S.tail, S.gather === "braid", hc, hr, tc, tr, pushOut, R);
    const tcol = []; const n = tailGeo.attributes.position.count; for (let i = 0; i < n; i++) tcol.push(base.r * 0.95, base.g * 0.95, base.b * 0.95);
    tailGeo.setAttribute("color", new T.Float32BufferAttribute(tcol, 3));
    const tm = new T.Mesh(tailGeo, mat); tm.castShadow = true; tm.position.copy(headPos).negate(); tm.frustumCulled = false; group.add(tm);
    if (tailGeo.userData.guide) sims.push(makeSim(tm, [tailGeo.userData.guide], tailGeo.userData.vGuide, tailGeo.userData.vSeg, S.gather === "bun" ? 1 : 0.1));
    // a tie where the hair gathers
    if (S.gather === "bun") { const core = new T.Mesh(new T.SphereGeometry(hr.x * 0.4, 24, 16), new T.MeshStandardMaterial({ color: base.clone().multiplyScalar(0.75), roughness: 0.55 })); core.scale.set(1, 0.85, 0.8); core.position.copy(tailAnchor).sub(headPos).add(new T.Vector3(0, 0, -hr.x * 0.25)); core.castShadow = true; group.add(core); }
    const tie = new T.Mesh(new T.TorusGeometry(0.16, 0.05, 8, 20), new T.MeshStandardMaterial({ color: 0x2a1a14, roughness: 0.6 }));
    tie.position.copy(tailAnchor).sub(headPos); tie.lookAt(tie.position.clone().add(new T.Vector3(0, -0.4, -1))); group.add(tie);
  }
  // physics: head-local rest shapes, simulated in world space each frame
  const headC = hc.clone().sub(headPos), torsoC = tc.clone();
  let spineRest = null;
  group.userData.step = (dt, headM, spineM) => {
    if (!spineRest) spineRest = group.userData.spineRest ?? spineM.clone().invert();
    const torsoW = torsoC.clone().applyMatrix4(spineRest).applyMatrix4(spineM);
    for (const sim of sims) sim(dt, headM, headPos, headC, hr, torsoW, tr);
  };
  return { group, shell: S.shell };
}

/**
 * Verlet hair: each guide is a chain pinned at the scalp. Points keep their lengths, bend back towards the styled
 * shape (stiff at the root, loose at the tip), and collide with the head and torso. Cards follow their guide.
 */
function makeSim(mesh, guides, vGuide, vSeg, stiff) {
  const attr = mesh.geometry.attributes.position, rest = Float32Array.from(attr.array);
  const n = guides[0].length;
  const X = guides.map((g) => g.map((p) => p.clone())), Xp = guides.map((g) => g.map((p) => p.clone()));
  const seg = guides.map((g) => g.map((p, i) => (i ? p.distanceTo(g[i - 1]) : 0)));
  const D = guides.map((g) => g.map(() => new T.Vector3()));
  let init = false;
  const v = new T.Vector3(), tgt = new T.Vector3(), inv = new T.Matrix4(), loc = new T.Vector3();
  const push = (p, c, r, pad) => {
    const qx = (p.x - c.x) / (r.x + pad), qy = (p.y - c.y) / (r.y + pad), qz = (p.z - c.z) / (r.z + pad), l = Math.hypot(qx, qy, qz);
    if (l < 1 && l > 1e-4) { p.set(c.x + qx / l * (r.x + pad), c.y + qy / l * (r.y + pad), c.z + qz / l * (r.z + pad)); }
  };
  const prevM = new T.Matrix4(), tA = new T.Vector3(), tB = new T.Vector3();
  return (dt, headM, headPos, headC, hr, torsoW, tr) => {
    dt = Math.min(dt, 0.1);
    if (!init) prevM.copy(headM);
    inv.copy(headM).invert();
    // fixed 60 Hz substeps; the scalp moves smoothly from last frame's pose to this one across them
    const N = Math.max(1, Math.min(6, Math.round(dt * 60)));
    const h = dt / N, g = -98 * h * h;
    for (let k = 0; k < guides.length; k++) {
      const rs = guides[k], x = X[k], xp = Xp[k];
      for (let sub = 1; sub <= N; sub++) {
        const f = sub / N;
        for (let i = 0; i < n; i++) {
          tA.copy(rs[i]).sub(headPos); tB.copy(tA).applyMatrix4(prevM); tA.applyMatrix4(headM);
          tgt.copy(tB).lerp(tA, f); // styled position at this substep
          if (!init || i === 0) { x[i].copy(tgt); xp[i].copy(tgt); continue; }
          const t = i / (n - 1);
          v.copy(x[i]).sub(xp[i]).multiplyScalar(0.9);
          const sp = v.length(); if (sp > 0.25) v.multiplyScalar(0.25 / sp);
          xp[i].copy(x[i]); x[i].add(v); x[i].y += g * (1 - stiff);
          x[i].lerp(tgt, stiff * (1 - t) * (1 - t) + stiff * 0.25 + 0.015);
        }
        for (let it = 0; it < 2; it++) for (let i = 1; i < n; i++) {
          v.copy(x[i]).sub(x[i - 1]); const l = v.length() || 1; x[i].copy(x[i - 1]).addScaledVector(v, seg[k][i] / l);
          // collide in head space (and keep the face clear), then with the torso
          loc.copy(x[i]).applyMatrix4(inv); push(loc, headC, hr, 0.04);
          if (loc.z > headC.z + hr.z * 0.3 && loc.y < headC.y + hr.y * 0.1 && loc.y > headC.y - hr.y * 1.3 && Math.abs(loc.x - headC.x) < hr.x * 0.8) loc.x = headC.x + Math.sign(loc.x - headC.x || 1) * hr.x * 0.8;
          x[i].copy(loc).applyMatrix4(headM);
          if (x[i].y < torsoW.y + tr.y * 1.1) push(x[i], torsoW, tr, 0.07);
        }
        if (!init) break;
      }
      for (let i = 0; i < n; i++) D[k][i].copy(x[i]).applyMatrix4(inv).sub(loc.copy(rs[i]).sub(headPos));
    }
    init = true; prevM.copy(headM);
    const a = attr.array;
    for (let j = 0; j < vGuide.length; j++) {
      const d = D[vGuide[j]][Math.min(vSeg[j], n - 1)];
      a[j * 3] = rest[j * 3] + d.x; a[j * 3 + 1] = rest[j * 3 + 1] + d.y; a[j * 3 + 2] = rest[j * 3 + 2] + d.z;
    }
    attr.needsUpdate = true;
  };
}

function hairMat() {
  const m = new T.MeshStandardMaterial({ map: strands(), alphaMap: strands(), vertexColors: true, color: 0xffffff, side: T.DoubleSide, alphaTest: 0.3, alphaToCoverage: true, roughness: 0.62, envMapIntensity: 0.3 });
  m.map = null; // colour comes from the vertex colours; the texture only cuts strands out
  if (window.HAIRDBG) { m.alphaMap = null; m.alphaTest = 0; }
  return m;
}

/** A ponytail or braid: a bundle of cards hanging from the anchor, swinging over the back. */
function tailGeoF(anchor, len, braid, hc, hr, tc, tr, pushOut, R) {
  const pos = [], uv = [], idx = [];
  const cards = braid ? 6 : 26, SEG = 18;
  for (let c = 0; c < cards; c++) {
    const pts = []; const p = anchor.clone(); let dir = new T.Vector3((R() - 0.5) * 0.3, -0.35, -0.9).normalize();
    const ph = (c / cards) * Math.PI * 2;
    for (let s = 0; s <= SEG; s++) {
      const t = s / SEG; const q = p.clone();
      if (braid) { const k = 0.12 * (1 - t * 0.5); q.x += Math.sin(ph + t * 26) * k; q.z += Math.cos(ph + t * 26) * k * 0.5; }
      else { const spread = 0.12 + 0.18 * Math.sin(t * Math.PI); q.x += Math.cos(ph) * spread; q.z += Math.sin(ph) * spread * 0.6; }
      pts.push(q);
      dir.y -= 0.12; dir.normalize(); p.addScaledVector(dir, len / SEG);
      if (pushOut(p, hc, hr, 0.12) || (p.y < hc.y - hr.y * 0.6 && pushOut(p, tc, tr, 0.16))) dir.z -= 0.2;
    }
    const st = pos.length / 3;
    for (let s = 0; s < pts.length; s++) {
      const t = s / (pts.length - 1), q = pts[s];
      const w = (braid ? 0.4 : 0.24) * (1 - 0.55 * t) * (braid ? 1 : 0.8 + R() * 0.4);
      const sideDir = new T.Vector3(Math.cos(ph + Math.PI / 2), 0, Math.sin(ph + Math.PI / 2) * 0.5).normalize();
      pos.push(q.x - sideDir.x * w, q.y, q.z - sideDir.z * w, q.x + sideDir.x * w, q.y, q.z + sideDir.z * w);
      uv.push(0, 1 - t * Math.max(len / 4.5, 0.55), 1, 1 - t * Math.max(len / 4.5, 0.55));
      if (s) { const o = st + (s - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // one guide down the middle of the tail; every row of every card follows it
  const guide = [];
  for (let s = 0; s <= SEG; s++) { const m = new T.Vector3(); for (let c = 0; c < cards; c++) { const o = (c * (SEG + 1) + s) * 6; m.x += (pos[o] + pos[o + 3]) / 2; m.y += (pos[o + 1] + pos[o + 4]) / 2; m.z += (pos[o + 2] + pos[o + 5]) / 2; } guide.push(m.multiplyScalar(1 / cards)); }
  const vGuide = [], vSeg = [];
  for (let c = 0; c < cards; c++) for (let s = 0; s <= SEG; s++) { vGuide.push(0, 0); vSeg.push(s, s); }
  g.userData = { guide, vGuide, vSeg };
  return g;
}
/** A bun: cards wrapped round a small sphere at the anchor. */
function bunGeo(anchor, hr, R) {
  const pos = [], uv = [], idx = [];
  const rad = hr.x * 0.42;
  for (let c = 0; c < 40; c++) {
    const tilt = (R() - 0.5) * 1.6, ph = R() * 6.28, SEG = 14, st = pos.length / 3;
    for (let s = 0; s <= SEG; s++) {
      const a = ph + (s / SEG) * Math.PI * 1.7, x = Math.cos(a) * rad, y = Math.sin(a) * rad * Math.cos(tilt), z = Math.sin(a) * rad * Math.sin(tilt);
      const q = anchor.clone().add(new T.Vector3(x, y, z - rad * 0.6));
      const n = new T.Vector3(Math.cos(a + 1.57), Math.sin(a + 1.57) * Math.cos(tilt), Math.sin(a + 1.57) * Math.sin(tilt)).multiplyScalar(0.12);
      pos.push(q.x - n.x, q.y - n.y, q.z - n.z, q.x + n.x, q.y + n.y, q.z + n.z);
      uv.push(0, 1 - s / SEG * 0.4, 1, 1 - s / SEG * 0.4);
      if (s) { const o = st + (s - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
