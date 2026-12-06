// 3D skill and combat effects for the low-poly world: slashes, novas, shouts, explosions, lightning, gibs, and a
// small 3D particle system (sparks, glows, smoke). Effects are spawned from sim events (event()) and from the
// per-frame world draw (emit/trail), then animate themselves in update(dt). Positions come in game px; U maps them.
import * as T from "three";

const hex = (c, d = 0xffffff) => { try { return new T.Color(c ?? d); } catch { return new T.Color(d); } };
const hot = (c, k = 2) => hex(c).multiplyScalar(k);
const R = Math.random;

/** a soft horizontal gradient: transparent at u=0, bright at u=1, soft top and bottom (for blade trails and pillars) */
function trailTex() {
  const c = document.createElement("canvas"); c.width = 128; c.height = 32;
  const g = c.getContext("2d");
  const h = g.createLinearGradient(0, 0, 128, 0); h.addColorStop(0, "rgba(255,255,255,0)"); h.addColorStop(0.7, "rgba(255,255,255,0.55)"); h.addColorStop(1, "rgba(255,255,255,1)");
  g.fillStyle = h; g.fillRect(0, 0, 128, 32);
  g.globalCompositeOperation = "destination-in";
  const v = g.createLinearGradient(0, 0, 0, 32); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(0.35, "rgba(0,0,0,1)"); v.addColorStop(0.65, "rgba(0,0,0,1)"); v.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = v; g.fillRect(0, 0, 128, 32);
  const t = new T.CanvasTexture(c); t.wrapS = T.ClampToEdgeWrapping; return t;
}
function vertTex() {
  const c = document.createElement("canvas"); c.width = 8; c.height = 64;
  const g = c.getContext("2d"), v = g.createLinearGradient(0, 64, 0, 0);
  v.addColorStop(0, "rgba(255,255,255,1)"); v.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = v; g.fillRect(0, 0, 8, 64);
  return new T.CanvasTexture(c);
}
function dotTex() {
  const c = document.createElement("canvas"); c.width = c.height = 32;
  const g = c.getContext("2d"), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.4, "rgba(255,255,255,0.6)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new T.CanvasTexture(c);
}

/** One batch of 3D particles with its own size and blending. */
function particleSet(scene, max, size, additive, tex) {
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 3);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("color", new T.BufferAttribute(col, 3));
  const mat = new T.PointsMaterial({ size, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending, opacity: additive ? 1 : 0.55 });
  const pts = new T.Points(g, mat); pts.frustumCulled = false; scene.add(pts);
  const ps = [];
  return {
    add(p) { if (ps.length < max) ps.push(p); else ps[(R() * max) | 0] = p; },
    get count() { return ps.length; },
    update(dt) {
      let n = 0;
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i]; p.life -= dt;
        if (p.life <= 0) { ps[i] = ps[ps.length - 1]; ps.pop(); continue; }
        p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const d = Math.pow(p.drag, dt * 60); p.vx *= d; p.vz *= d; if (p.grav === 0) p.vy *= d;
        if (p.y < 0.05) { p.y = 0.05; p.vy = Math.abs(p.vy) * 0.3; }
      }
      for (const p of ps) {
        pos[n * 3] = p.x; pos[n * 3 + 1] = p.y; pos[n * 3 + 2] = p.z;
        const a = additive ? Math.min(1, (p.life / p.max) * 1.6) * p.k : Math.min(1, p.life / p.max * 2);
        col[n * 3] = p.c.r * a; col[n * 3 + 1] = p.c.g * a; col[n * 3 + 2] = p.c.b * a; n++;
      }
      g.setDrawRange(0, n); g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
    },
  };
}

export function createVfx(scene, U) {
  const tTrail = trailTex(), tVert = vertTex(), tDot = dotTex();
  const sparks = particleSet(scene, 900, 0.45, true, tDot);
  const glows = particleSet(scene, 300, 1.4, true, tDot);
  const smoke = particleSet(scene, 220, 2.4, false, tDot);
  const live = []; // { o, t, max, upd(k, dt, e) }
  const gibs = [];
  const lights = Array.from({ length: 3 }, () => { const L = new T.PointLight(0xffffff, 0, 22, 1.6); scene.add(L); return { L, t: 0, max: 1, k: 0 }; });
  let lightN = 0;
  const colCache = new Map();
  const C = (c) => { let v = colCache.get(c); if (!v) { v = hex(c); colCache.set(c, v); } return v; };

  // ---------------------------------------------------------------- particles
  /** spawn one particle in world units: kind is "spark" (small, additive), "glow" (big, additive) or "smoke" */
  function emit(kind, x, y, z, vx, vy, vz, life, color, o = {}) {
    (kind === "glow" ? glows : kind === "smoke" ? smoke : sparks).add({ x, y, z, vx, vy, vz, life, max: life, c: C(color), k: o.k ?? 1.6, grav: o.grav ?? 0, drag: o.drag ?? 0.94 });
  }
  /** a burst of sparks at game point (x, y), h units up */
  function burst(x, y, h, n, cols, speed = 8, life = 0.5, grav = 10, kind = "spark") {
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2, s = speed * (0.4 + R() * 0.8), up = R() * speed * 0.8;
      emit(kind, x * U, h, y * U, Math.cos(a) * s, up, Math.sin(a) * s, life * (0.6 + R() * 0.6), cols[(R() * cols.length) | 0], { grav });
    }
  }
  function puff(x, y, h, n, col = "#2a2430", r = 1, rise = 1.5) {
    for (let i = 0; i < n; i++) emit("smoke", x * U + (R() - 0.5) * r, h, y * U + (R() - 0.5) * r, (R() - 0.5) * 2, rise * (0.5 + R()), (R() - 0.5) * 2, 0.8 + R() * 0.6, col, { drag: 0.95 });
  }
  function flash(x, y, h, color, k = 60, max = 0.25) {
    const s = lights[lightN++ % lights.length]; s.L.position.set(x * U, h, y * U); s.L.color.set(color); s.t = 0; s.max = max; s.k = k;
  }

  // ---------------------------------------------------------------- transient meshes
  function add(o, max, upd) { scene.add(o); live.push({ o, t: 0, max, upd }); return o; }
  const addMat = (color, map, k = 2) => new T.MeshBasicMaterial({ color: hot(color, k), map, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  const shellGeo = new T.IcosahedronGeometry(1, 1), torusGeo = new T.TorusGeometry(1, 0.08, 4, 40).rotateX(Math.PI / 2);
  const pillarGeo = new T.CylinderGeometry(1, 1, 1, 16, 1, true).translate(0, 0.5, 0), shardGeo = new T.ConeGeometry(0.25, 1.4, 4).rotateX(Math.PI / 2);
  const gibGeo = new T.BoxGeometry(0.4, 0.4, 0.4), boneGeo = new T.ConeGeometry(0.3, 2.2, 5).translate(0, 1.1, 0);

  /** a blade trail: a curved band at weapon height that sweeps through the arc and fades */
  function slash(x, y, fx, fy, r, arcCos, color, ring) {
    const half = ring ? Math.PI : Math.acos(Math.max(-1, Math.min(1, arcCos)));
    const a = Math.atan2(fy, fx), rr = Math.max(1.5, r * U * 0.9);
    const geo = new T.CylinderGeometry(rr, rr * 0.7, 1.6, 28, 1, true, ring ? 0 : Math.PI / 2 - a - half, ring ? Math.PI * 2 : half * 2);
    const mat = addMat(color, tTrail, 3);
    if (!ring) { // the bright edge leads the swing (u runs along theta, so flip it to sweep the other way)
      const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    }
    const m = new T.Mesh(geo, mat); m.position.set(x * U, 2.2, y * U); m.rotation.set((R() - 0.5) * 0.25, 0, (R() - 0.5) * 0.25);
    const spin = ring ? 9 : 2.2 * (R() < 0.5 ? 1 : -1) * 0 + 2;
    add(m, ring ? 0.32 : 0.28, (k, dt) => { mat.opacity = 1 - k * k * k; m.rotation.y += (ring ? -spin : -1.5) * dt; m.scale.setScalar(0.85 + 0.25 * k); if (k >= 1) geo.dispose(); });
    for (let i = 0; i < 8; i++) { const t2 = a + (R() - 0.5) * 2 * half; emit("spark", x * U + Math.cos(t2) * rr, 2 + R(), y * U + Math.sin(t2) * rr, Math.cos(t2) * 4, 2, Math.sin(t2) * 4, 0.3, color); }
  }
  /** a burst of force: a faceted shell grows and fades, shards fly out, a shock ring runs along the floor */
  function nova(x, y, r, color, core = "#ffffff") {
    const rr = Math.max(2, r * U);
    // a wall of light that runs outward and sinks, with a bright core flash
    const mat = addMat(color, tVert, 2.2);
    const m = new T.Mesh(pillarGeo, mat); m.position.set(x * U, 0, y * U);
    add(m, 0.45, (k) => { const s = rr * (0.15 + 0.9 * Math.sqrt(k)); m.scale.set(s, 3.5 * (1 - k) + 0.3, s); mat.opacity = 1 - k; });
    const cm = addMat(core, null, 2.5), c = new T.Mesh(shellGeo, cm); c.position.set(x * U, 1.5, y * U);
    add(c, 0.2, (k) => { c.scale.setScalar(1.5 + rr * 0.3 * k); cm.opacity = 1 - k; });
    shock(x, y, r, color, 0.4);
    const n = 14, smat = new T.MeshBasicMaterial({ color: hot(core, 2) });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + R() * 0.3, s = new T.Mesh(shardGeo, smat), sp = rr * (2.2 + R());
      s.position.set(x * U, 1, y * U); s.rotation.y = Math.PI / 2 - a;
      add(s, 0.35, (k, dt) => { s.position.x += Math.cos(a) * sp * dt; s.position.z += Math.sin(a) * sp * dt; s.scale.setScalar(1 - k); });
    }
    burst(x, y, 1, 26, [color, core], rr * 2.5, 0.5, 6);
    flash(x, y, 3, color, 90, 0.3);
  }
  /** a ring of force running out along the floor */
  function shock(x, y, r, color, max = 0.45, h = 0.2) {
    const mat = addMat(color, null, 2), m = new T.Mesh(torusGeo, mat); m.position.set(x * U, h, y * U);
    add(m, max, (k) => { const s = Math.max(0.5, r * U) * (0.25 + 0.8 * k); m.scale.set(s, 1 + 2 * (1 - k), s); mat.opacity = 1 - k; });
  }
  /** a column of light */
  function pillar(x, y, color, h = 12, rad = 1.4, max = 0.5) {
    const mat = addMat(color, tVert, 1.8), m = new T.Mesh(pillarGeo, mat); m.position.set(x * U, 0, y * U);
    add(m, max, (k) => { m.scale.set(rad * (1 - 0.6 * k), h * (0.6 + 0.4 * k), rad * (1 - 0.6 * k)); mat.opacity = 1 - k; });
  }
  /** a fireball (or frost burst) that swells and fades, with smoke and embers */
  function explosion(x, y, r, cold, color) {
    const rr = Math.max(1.5, r * U * 0.75), col = color ?? (cold ? "#9be0ff" : "#ff8a1f");
    const mat = addMat(col, null, 2.4), m = new T.Mesh(shellGeo, mat); m.position.set(x * U, 1, y * U);
    add(m, 0.35, (k) => { m.scale.setScalar(rr * (0.3 + 0.8 * Math.sqrt(k))); mat.opacity = 0.9 * (1 - k); m.rotation.x += 0.1; });
    const cm = addMat(cold ? "#ffffff" : "#fff0b0", null, 3), c = new T.Mesh(shellGeo, cm); c.position.copy(m.position);
    add(c, 0.18, (k) => { c.scale.setScalar(rr * 0.5 * (1 - k * 0.5)); cm.opacity = 1 - k; });
    shock(x, y, r, col, 0.35);
    burst(x, y, 1, 22, cold ? ["#9be0ff", "#ffffff"] : ["#ff8a1f", "#ffd23f", "#ff5a1f"], rr * 3, 0.6, 14);
    if (!cold) puff(x, y, 1.5, 6, "#2a2228", rr);
    flash(x, y, 3, col, 120, 0.3);
  }
  /** jagged lightning between two game points, as glowing segments */
  const segGeo = new T.BoxGeometry(0.12, 0.12, 1).translate(0, 0, 0.5);
  function lightning(x1, y1, x2, y2, color, h1 = 3, h2 = 2.5) {
    const mat = addMat(color, null, 3), g = new T.Group();
    let px = x1 * U, py = h1, pz = y1 * U;
    const n = 7, dx = (x2 - x1) * U, dz = (y2 - y1) * U;
    for (let i = 1; i <= n; i++) {
      const k = i / n, j = i === n ? 0 : 1;
      const nx = x1 * U + dx * k + (R() - 0.5) * 1.6 * j, ny = h1 + (h2 - h1) * k + (R() - 0.5) * 1.2 * j, nz = y1 * U + dz * k + (R() - 0.5) * 1.6 * j;
      const s = new T.Mesh(segGeo, mat); s.position.set(px, py, pz); s.lookAt(nx, ny, nz); s.scale.z = Math.hypot(nx - px, ny - py, nz - pz); g.add(s);
      px = nx; py = ny; pz = nz;
    }
    add(g, 0.16, (k) => { mat.opacity = Math.random() < 0.3 ? 0.3 : 1 - k; });
    burst(x2, y2, h2, 5, [color, "#ffffff"], 6, 0.25, 0);
    flash(x2, y2, 3, color, 50, 0.12);
  }
  /** bone spikes bursting out of the floor */
  function bones(x, y, r, n = 7, color = "#e8dcc0") {
    const mat = new T.MeshStandardMaterial({ color, flatShading: true, roughness: 0.7, transparent: true });
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2, d = R() * r * U, s = new T.Mesh(boneGeo, mat); s.castShadow = true;
      s.position.set(x * U + Math.cos(a) * d, 0, y * U + Math.sin(a) * d); s.rotation.set((R() - 0.5) * 0.8, R() * 6, (R() - 0.5) * 0.8);
      add(s, 0.6, (k) => { const up = k < 0.25 ? k / 0.25 : 1 - Math.max(0, k - 0.6) / 0.4; s.scale.set(1, Math.max(0.01, up), 1); });
    }
  }
  /** chunks that fly, bounce and settle (kills, slams) */
  function chunks(x, y, h, n, cols, speed = 7) {
    for (let i = 0; i < n; i++) {
      if (gibs.length > 140) { const old = gibs.shift(); scene.remove(old.m); }
      const m = new T.Mesh(gibGeo, matFor(cols[(R() * cols.length) | 0])); m.castShadow = true;
      const s = 0.5 + R() * 0.9; m.scale.setScalar(s);
      m.position.set(x * U + (R() - 0.5), h, y * U + (R() - 0.5));
      const a = R() * Math.PI * 2, v = speed * (0.4 + R() * 0.7);
      gibs.push({ m, vx: Math.cos(a) * v, vy: 4 + R() * 7, vz: Math.sin(a) * v, t: 0, s, spin: (R() - 0.5) * 20 });
      scene.add(m);
    }
  }
  const gibMats = new Map();
  const matFor = (c) => { let m = gibMats.get(c); if (!m) { m = new T.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.8 }); gibMats.set(c, m); } return m; };

  // ---------------------------------------------------------------- sim events
  /** e: a sim event plus fx (premium style), col (skill colour), kind (skill kind), blood (kill colours) */
  function event(e) {
    const v = e.fx;
    switch (e.type) {
      case "swing": slash(e.x, e.y, e.fx0, e.fy0, e.range, e.arcCos, v?.main ?? (e.ring ? "#ffd23f" : e.col ?? "#ffffff"), e.ring); if (e.ring) shock(e.x, e.y, e.range, v?.main ?? "#ffd23f", 0.3); break;
      case "cast": {
        const c = v?.main ?? e.col ?? "#ffd23f";
        if (e.kind === "nova") nova(e.x, e.y, e.r ?? 56, c, v?.core);
        else if (e.kind === "shout") { shock(e.x, e.y, e.r ?? 100, e.skill === "rally_banner" ? "#7dff9a" : c, 0.5); pillar(e.x, e.y, c, 10, 1.6, 0.5); burst(e.x, e.y, 2, 20, [c, "#ffffff"], 6, 0.6, -2); }
        else if (e.kind === "summon") { shock(e.x, e.y, 30, c, 0.5); pillar(e.x, e.y, c, 8, 2, 0.6); burst(e.x, e.y, 1, 20, ["#ff8a1f", "#ffd23f"], 5, 0.6, -4); }
        else if (e.kind === "trap") { shock(e.x, e.y, e.r ?? 30, c, 0.35, 0.15); burst(e.x, e.y, 0.5, 10, [c, "#ffffff"], 4, 0.4, 0); }
        else if (e.kind === "build") { bones(e.x, e.y, 10, 6); burst(e.x, e.y, 0.5, 14, ["#e8dcb0", "#ffd23f"], 5, 0.5, 10); }
        else if (e.kind === "dash") { burst(e.x, e.y, 1, 12, [c, "#ffffff"], 5, 0.35, 0); puff(e.x, e.y, 0.6, 4, "#3a3440"); }
        else if (e.kind === "projectile") burst(e.x, e.y, 3, 6, [c, "#ffffff"], 4, 0.25, 0);
        if (e.skill === "ossuary_colossus") { bones(e.x, e.y, 40, 14); nova(e.x, e.y, 70, "#e8dcb0", "#ffd23f"); }
        if (v && e.kind !== "nova") shock(e.x, e.y, e.r ?? 24, v.main, 0.35);
        break;
      }
      case "explosion": explosion(e.x, e.y, e.r, e.cold, v?.main); break;
      case "chain": lightning(e.x1, e.y1, e.x2, e.y2, v?.main ?? "#9be0ff"); break;
      case "teleport": pillar(e.x, e.y, "#c9a0ff", 9, 1.2, 0.4); burst(e.x, e.y, 2, 16, ["#c9a0ff", "#ffffff"], 6, 0.4, 0); break;
      case "slam": shock(e.x, e.y, e.r, e.big ? "#ffd23f" : "#ff6a6a", 0.4); puff(e.x, e.y, 0.5, e.big ? 10 : 5, "#4a4048", e.r * U * 0.8); chunks(e.x, e.y, 0.5, e.big ? 10 : 5, ["#4a4252", "#5c4a6e", "#8a7f66"], 6); break;
      case "kill": {
        const big = e.kind === "guardian" || e.kind === "king";
        chunks(e.x, e.y, 2, big ? 26 : e.kind === "brute" || e.elite ? 12 : 6, e.blood ?? ["#6f8f5a", "#4a6640"], big ? 12 : 7);
        burst(e.x, e.y, 2, big ? 40 : 10, e.blood ?? ["#9bc27a"], big ? 14 : 7, 0.5, 14);
        if (big) { nova(e.x, e.y, 90, "#ffd23f"); pillar(e.x, e.y, "#ffffff", 20, 3, 0.8); }
        break;
      }
      case "hit": burst(e.x, e.y, 2.5, e.crit ? 10 : 3, e.crit ? ["#ffe14a", "#ffffff"] : (e.blood ?? ["#ffffff"]), e.crit ? 9 : 5, 0.3, 12); if (e.crit) flash(e.x, e.y, 3, "#ffe14a", 30, 0.1); break;
      case "drop":
        if (e.mine && (e.rarity === "legendary" || e.rarity === "set" || e.rarity === "mythic")) { pillar(e.x, e.y, e.color ?? "#ff8a1f", 30, 1.2, 1.2); shock(e.x, e.y, 30, e.color ?? "#ff8a1f", 0.8); burst(e.x, e.y, 1, 30, [e.color ?? "#ff8a1f", "#ffd23f", "#ffffff"], 8, 0.9, 4); }
        break;
    }
  }

  function update(dt) {
    for (let i = live.length - 1; i >= 0; i--) {
      const f = live[i]; f.t += dt; const k = Math.min(1, f.t / f.max);
      f.upd(k, dt);
      if (k >= 1) { scene.remove(f.o); f.o.traverse?.((o) => { if (o.material && o.material !== undefined && !o.material.__shared) o.material.dispose?.(); }); live[i] = live[live.length - 1]; live.pop(); }
    }
    for (let i = gibs.length - 1; i >= 0; i--) {
      const g = gibs[i]; g.t += dt;
      if (g.m.position.y > 0.2 || g.vy > 0) {
        g.vy -= 30 * dt; g.m.position.x += g.vx * dt; g.m.position.y += g.vy * dt; g.m.position.z += g.vz * dt; g.m.rotation.x += g.spin * dt; g.m.rotation.z += g.spin * dt * 0.7;
        if (g.m.position.y < 0.2) { g.m.position.y = 0.2; g.vy = g.vy < -4 ? -g.vy * 0.3 : 0; g.vx *= 0.5; g.vz *= 0.5; g.spin *= 0.4; }
      }
      if (g.t > 2) g.m.scale.setScalar(g.s * Math.max(0, 1 - (g.t - 2) / 0.6));
      if (g.t > 2.6) { scene.remove(g.m); gibs.splice(i, 1); }
    }
    for (const s of lights) { s.t += dt; const k = s.t / s.max; s.L.intensity = k < 1 ? s.k * (1 - k) : 0; }
    sparks.update(dt); glows.update(dt); smoke.update(dt);
  }
  return { event, update, emit, burst, puff, slash, nova, shock, pillar, explosion, lightning, bones, chunks, get load() { return sparks.count; } };
}
