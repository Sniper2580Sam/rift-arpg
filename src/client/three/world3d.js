// The 3D world, in the low-poly style of the first 3D look test: flat-shaded code-built models, cold moonlight with
// soft shadows, braziers, fog and bloom. It draws everything in the world (floor, walls, props, heroes, enemies,
// summons, projectiles, telegraphs, loot, effects); the 2D canvas on top keeps only the HUD and text, placed with
// project(). The sim is untouched: game pixels map to world units by U (x → x, y → z, up is +y).
import * as T from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { dressedHero, lookKey } from "./dress3d.js";
import { M, mesh, box, cyl, cone, sph, HEROES, ENEMY_MODELS, ENEMY_SCALE, raven, construct, imp, wings, pet } from "./models.js";
import { createVfx } from "./vfx.js";
import { buildHideout } from "./hideout3d.js";

/** world units per game pixel (a 16px tile is 4 units, a hero ~6.5 units tall) */
export const U = 0.25;
const FOV = 40;
/** floor units across the screen's short side at zoom 1: closer on touch screens, wider with a mouse */
const VIEW = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches ? 24 : 32;
const CAM_DIR = new T.Vector3(0, 40, 33).normalize();

const hex = (c, d = 0xffffff) => { try { return new T.Color(c ?? d); } catch { return new T.Color(d); } };
const hot = (c, k = 2.2) => hex(c).multiplyScalar(k); // brighter than white, so bloom picks it up

export function create3D(under) {
  const canvas = document.createElement("canvas");
  canvas.id = "game3d";
  canvas.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;display:none;pointer-events:none";
  under.parentNode.insertBefore(canvas, under);
  let R;
  try { R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" }); } catch { canvas.remove(); return null; }
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.3;
  const scene = new T.Scene(); scene.background = new T.Color(0x0a0712);
  scene.fog = new T.FogExp2(0x0a0712, 0.010);
  const cam = new T.PerspectiveCamera(FOV, 1, 1, 400);
  scene.add(new T.HemisphereLight(0x7a6a9a, 0x2a1830, 1.1));
  const sun = new T.DirectionalLight(0x9ab0ff, 1.1); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 200 });
  sun.shadow.bias = -0.0005; sun.shadow.radius = 4;
  scene.add(sun, sun.target);
  const composer = new EffectComposer(R, new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.6, 0.5, 0.9); composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ------------------------------------------------------------------ map: flagstones, walls, braziers, bones
  const map = new T.Group(); scene.add(map);
  let mapKey = "", fires = [], tilesRef = null, mapW = 0, mapH = 0, mapTs = 16;
  const fireCols = [0xff5a1f, 0xff8a1f, 0xffc04a, 0xfff0b0];
  const fireMats = fireCols.map((c) => new T.MeshBasicMaterial({ color: hot(c, 1.6), transparent: true, opacity: 0.9, depthWrite: false }));
  const fireLights = Array.from({ length: 5 }, () => { const L = new T.PointLight(0xff8a3a, 0, 34, 1.7); scene.add(L); return L; });

  /** Walls between the camera and your hero fade out, so a hero is never hidden behind one. */
  const fadeAt = { value: new T.Vector3(0, 0, -1e6) };
  const wallMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true, transparent: true });
  wallMat.onBeforeCompile = (sh) => {
    sh.uniforms.uHero = fadeAt;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;\nuniform vec3 uHero;").replace("#include <dithering_fragment>", `#include <dithering_fragment>
      vec2 d = vec2((vW.x - uHero.x) / 9.0, (vW.z - uHero.z) / 12.0);
      float inFront = step(0.0, vW.z - uHero.z + 1.0);
      gl_FragColor.a *= mix(1.0, 0.15, inFront * smoothstep(1.0, 0.6, length(d)));`);
  };

  function setMap(tiles, w, h, ts, theme, open = false, clean = false) {
    const k = `${w}x${h}:${tiles.length}:${tiles.reduce((a, v, i) => (v ? a + i : a), 0)}:${theme?.floor?.[0]}:${open}:${clean}`;
    tilesRef = tiles; mapW = w; mapH = h; mapTs = ts;
    if (k === mapKey) return; mapKey = k;
    map.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    map.clear(); fires = [];
    const S = ts * U; // tile size in units
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 1 : tiles[y * w + x]);
    let seed = (w * 73856093) ^ (h * 19349663) ^ tiles.length; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const base = hex(theme?.floor?.[0], 0x3a3044).lerp(new T.Color(0x5e4656), 0.6).multiplyScalar(1.25);
    const wallC = hex(theme?.wallFace, 0x4a3b5a).lerp(new T.Color(0x5a4a66), 0.4).multiplyScalar(1.2);
    // a dark ground plane under everything (shows in gaps and beyond the walls)
    const ground = new T.Mesh(new T.PlaneGeometry(w * S + 200, h * S + 200), M(open ? hex(theme?.void, 0x07060b) : 0x07060b));
    ground.rotation.x = -Math.PI / 2; ground.position.set((w * S) / 2, -0.05, (h * S) / 2); ground.receiveShadow = true; if (!open) map.add(ground);
    const floor = [], edge = [], rock = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (at(x, y) !== 1) { floor.push([x, y]); continue; }
      if (open) continue; // open-air rooms have no walls: the void shows the sky or lava sea
      let near = false; for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) if (at(x + dx, y + dy) !== 1) { near = true; break; }
      (near ? edge : rock).push([x, y]);
    }
    const m4 = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3(), col = new T.Color();
    // flagstones: 2x2 slightly uneven slabs per floor tile
    const half = S / 2;
    const slabs = new T.InstancedMesh(new T.BoxGeometry(half * 0.94, 0.3, half * 0.94), M(0xffffff), floor.length * 4);
    let i = 0;
    for (const [x, y] of floor) for (let s = 0; s < 4; s++) {
      const ox = (s & 1) * half + half / 2, oz = (s >> 1) * half + half / 2;
      v.set(x * S + ox, -0.2 + rnd() * 0.06, y * S + oz); q.setFromEuler(new T.Euler(0, (rnd() - 0.5) * 0.06, 0)); sc.set(1, 1, 1);
      slabs.setMatrixAt(i, m4.compose(v, q, sc));
      col.copy(base).multiplyScalar(0.75 + rnd() * 0.45); slabs.setColorAt(i++, col);
    }
    slabs.receiveShadow = true; map.add(slabs);
    // walls: stacked block courses on the tiles that border the floor
    // a wall with floor just north of it faces away from the camera and would hide the room: keep it low
    const COURSES = 3, CH = 2.6;
    const blocks = new T.InstancedMesh(new T.BoxGeometry(S * 0.98, CH * 0.96, S * 0.98), wallMat, edge.length * COURSES);
    i = 0;
    for (const [x, y] of edge) for (let c = 0; c < (at(x, y - 1) !== 1 && at(x, y + 1) === 1 ? 1 : COURSES); c++) {
      const j = (rnd() - 0.5) * 0.25;
      v.set(x * S + half + j, CH * (c + 0.5), y * S + half + (rnd() - 0.5) * 0.25); q.setFromEuler(new T.Euler(0, (rnd() - 0.5) * 0.08, 0)); sc.set(1, 1, 1);
      blocks.setMatrixAt(i, m4.compose(v, q, sc));
      col.copy(wallC).multiplyScalar(0.7 + rnd() * 0.5); blocks.setColorAt(i++, col);
    }
    blocks.count = i; blocks.castShadow = blocks.receiveShadow = true; map.add(blocks);
    // black caps over solid rock so the map reads as carved out of it
    const caps = new T.InstancedMesh(new T.BoxGeometry(S, 0.2, S), M(0x0a0810), rock.length);
    rock.forEach(([x, y], n) => caps.setMatrixAt(n, m4.makeTranslation(x * S + half, CH * COURSES, y * S + half)));
    map.add(caps);
    // braziers along north walls, bones and rubble scattered on the floor
    const taken = [];
    const iron = M(0x2a2228, { metalness: 0.6, roughness: 0.5 }), coal = M(0x111111, { emissive: 0xff4a10, emissiveIntensity: 1.6 });
    for (let y = 1; y < h; y++) for (let x = 1; x < w - 1; x++) {
      if (clean || at(x, y) !== 0 || at(x, y - 1) !== 1 || at(x - 1, y) !== 0 || at(x + 1, y) !== 0 || rnd() > 0.5) continue;
      const px = x * S + half, pz = y * S + S * 0.35;
      if (taken.some(([a, b]) => Math.hypot(a - px, b - pz) < S * 5)) continue;
      taken.push([px, pz]);
      const g = new T.Group(); g.position.set(px, 0, pz); map.add(g);
      mesh(cyl(0.35, 0.6, 3.2, 6), iron, 0, 1.6, 0, g);
      mesh(cyl(1.1, 0.5, 0.8, 8), iron, 0, 3.4, 0, g);
      mesh(cyl(0.95, 0.95, 0.15, 8), coal, 0, 3.75, 0, g, false);
      const flame = new T.Group(); flame.position.set(0, 3.9, 0); g.add(flame);
      for (let f = 0; f < 4; f++) mesh(cone(0.9 - f * 0.18, 2.2 - f * 0.3, 7), fireMats[f], (rnd() - 0.5) * 0.4, 0.9 + f * 0.15, (rnd() - 0.5) * 0.4, flame, false);
      fires.push({ flame, x: px, z: pz, ph: rnd() * 9 });
    }
    const bone = M(0xe8dcc0), rub = M(0x3a3440);
    for (const [x, y] of clean ? [] : floor) {
      const r = rnd();
      if (r < 0.025) { // a bone pile
        const g = new T.Group(); g.position.set(x * S + half, 0, y * S + half); g.rotation.y = rnd() * 6; map.add(g);
        for (let b = 0; b < 4; b++) mesh(cyl(0.1, 0.1, 1.4, 5), bone, (rnd() - 0.5) * 1.2, 0.12, (rnd() - 0.5) * 1.2, g).rotation.set(Math.PI / 2, 0, rnd() * 3);
        if (rnd() < 0.6) mesh(sph(0.4, 6), bone, 0.2, 0.3, 0.1, g);
      } else if (r < 0.05) { // rubble
        for (let b = 0; b < 3; b++) mesh(box(0.5 + rnd() * 0.6, 0.4, 0.5 + rnd() * 0.5), rub, x * S + rnd() * S, 0.2, y * S + rnd() * S, map).rotation.y = rnd() * 3;
      }
    }
  }

  // ------------------------------------------------------------------ hideout set dressing
  let hide = null, hideKey = "";
  const hideFire = Array.from({ length: 5 }, () => { const L = new T.PointLight(0xff8a3a, 0, 30, 1.7); scene.add(L); return L; });
  const hideGlow = Array.from({ length: 4 }, () => { const L = new T.PointLight(0xffffff, 0, 24, 1.6); scene.add(L); return L; });
  function setHideout(spec) {
    const key = JSON.stringify([spec.theme.id, spec.spots.map((p) => [p.id, p.x | 0, p.y | 0]), spec.decor.map((d) => [d.id, d.x, d.y])]);
    if (key === hideKey) return; hideKey = key;
    if (hide) { scene.remove(hide.group); hide = null; }
    hide = buildHideout({ theme: spec.theme, spots: spec.spots, decor: spec.decor }, U, tilesRef, mapW, mapH, mapTs, fireMats);
    scene.add(hide.group);
    if (hide.sky !== null) scene.background.setHex(hide.sky); else scene.background.setHex(0x0a0712);
    scene.fog.color.copy(scene.background);
  }
  function clearHideout() { if (hide) { scene.remove(hide.group); hide = null; hideKey = ""; scene.background.setHex(0x0a0712); scene.fog.color.setHex(0x0a0712); fireLights.forEach((L) => (L.intensity = 0)); hideFire.forEach((L) => (L.intensity = 0)); hideGlow.forEach((L) => (L.intensity = 0)); } }

  // ------------------------------------------------------------------ actors (heroes, enemies, summons)
  const actors = new Map(); // key -> { m: model, g, seen, dying, kind }
  const flashMat = new T.MeshBasicMaterial({ color: 0xffffff });
  const eliteRing = new T.MeshBasicMaterial({ color: hot(0xb070ff, 1.8), transparent: true, opacity: 0.7, depthWrite: false, side: T.DoubleSide });
  const ringGeo = new T.RingGeometry(0.85, 1, 32).rotateX(-Math.PI / 2);
  function pylon() { const g = new T.Group(); const c = M(0x7a5aff, { emissive: 0x7a5aff, emissiveIntensity: 1.5 }); mesh(cyl(1.4, 1.8, 1, 6), M(0x2a2430), 0, 0.5, 0, g); const top = mesh(new T.OctahedronGeometry(1.2), c, 0, 3.5, 0, g); return { g, anim(s) { top.rotation.y = s.t * 2; top.position.y = 3.5 + Math.sin(s.t * 3) * 0.3; } }; }
  function actor(key, make) {
    let a = actors.get(key);
    if (!a) {
      const m = make(); scene.add(m.g);
      const meshes = []; m.g.traverse((o) => { if (o.isMesh) { meshes.push(o); o.userData.mat = o.material; } });
      a = { m, g: m.g, meshes, flashing: false, dying: 0, ring: null, light: null };
      actors.set(key, a);
    }
    a.seen = true;
    return a;
  }
  function setFlash(a, on) {
    if (a.flashing === on) return; a.flashing = on;
    for (const o of a.meshes) o.material = on ? flashMat : o.userData.mat;
  }
  function face(g, fx, fy, dt, k = 14) {
    if (!fx && !fy) return;
    const want = Math.atan2(fx, fy); let d = want - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    g.rotation.y += d * Math.min(1, dt * k);
  }
  function dropActor(key, a) {
    scene.remove(a.g); if (a.ring) scene.remove(a.ring); if (a.light) { a.light.intensity = 0; a.light.visible = false; scene.remove(a.light); }
    actors.delete(key);
  }

  // ------------------------------------------------------------------ pooled simple meshes (decals, shots, loot)
  function pool(make) {
    const items = []; let used = 0;
    return {
      get() { let o = items[used]; if (!o) { o = make(); items.push(o); scene.add(o.obj ?? o); } used++; (o.obj ?? o).visible = true; return o; },
      reset() { used = 0; },
      hideRest() { for (let i = used; i < items.length; i++) (items[i].obj ?? items[i]).visible = false; },
    };
  }
  const discGeo = new T.CircleGeometry(1, 32).rotateX(-Math.PI / 2);
  const decals = pool(() => new T.Mesh(discGeo, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide })));
  const rimGeo = new T.RingGeometry(0.92, 1, 40).rotateX(-Math.PI / 2);
  const rims = pool(() => new T.Mesh(rimGeo, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide })));
  const arcPool = pool(() => { const m = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); m.userData.key = ""; return m; });
  const rectGeo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
  const rects = pool(() => new T.Mesh(rectGeo, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide })));
  const spikes = pool(() => { const g = new T.Group(); for (let i = 0; i < 6; i++) { const c = mesh(cone(0.35, 2, 5), M(0xe8dcc0), 0, 1, 0, g); c.userData.a = (i / 6) * Math.PI * 2; } return g; });
  const vfx = createVfx(scene, U);
  const vfxVert = (() => { const c = document.createElement("canvas"); c.width = 4; c.height = 64; const g = c.getContext("2d"), v = g.createLinearGradient(0, 64, 0, 0); v.addColorStop(0, "rgba(255,255,255,1)"); v.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = v; g.fillRect(0, 0, 4, 64); return new T.CanvasTexture(c); })();
  const shots = pool(() => { const m = new T.Mesh(sph(1, 8), new T.MeshBasicMaterial({ color: 0xffffff })); m.castShadow = false; return m; });
  const arrows = pool(() => { const g = new T.Group(); mesh(cyl(0.06, 0.06, 2.2, 4), M(0x8a6a4a), 0, 0, 0, g, false).rotation.x = Math.PI / 2; mesh(cone(0.18, 0.5, 4), M(0xcfd6e0, { metalness: 0.7 }), 0, 0, 1.3, g, false).rotation.x = Math.PI / 2; return g; });
  const bones = pool(() => { const g = new T.Group(); mesh(cyl(0.15, 0.15, 1.6, 5), M(0xe8dcc0), 0, 0, 0, g, false).rotation.z = Math.PI / 2; for (const s of [-1, 1]) mesh(sph(0.25, 5), M(0xe8dcc0), s * 0.8, 0, 0, g, false); return g; });
  // projectile looks by skill (unknown skills fall back on the projectile's kind)
  const glowMat = (c = 0xffffff) => new T.MeshBasicMaterial({ color: c });
  const SHOT_OF = { ember_lance: "spear", arcane_orb: "orb", magic_missile: "missile", hex_bolt: "hex", spark: "spark", chain_lightning: "spark", shadow_knives: "dagger", soulpiercer: "ghost", disintegrate: "beam", arcane_torrent: "missile", chain_hook: "hook", rivet_shot: "rivet", bone_turret: "rivet", bone_battery: "rivet", bone_shot: "bone", volley: "arrow" };
  const shotKinds = {
    spear: () => { const g = new T.Group(); const m = glowMat(); const c = mesh(new T.OctahedronGeometry(0.5), m, 0, 0, 0, g, false); c.scale.set(0.7, 0.7, 3); const h = mesh(sph(0.55, 6), glowMat(), 0, 0, 0.6, g, false); g.userData.tint = [m, h.material]; g.userData.core = h.material; return g; },
    orb: () => { const g = new T.Group(); const m = glowMat(); mesh(new T.IcosahedronGeometry(1.1, 1), m, 0, 0, 0, g, false); const ring = mesh(new T.TorusGeometry(1.7, 0.08, 4, 24), glowMat(), 0, 0, 0, g, false); g.userData.tint = [m, ring.material]; g.userData.spin = ring; return g; },
    missile: () => { const g = new T.Group(); const m = glowMat(); mesh(new T.OctahedronGeometry(0.55), m, 0, 0, 0, g, false).scale.set(0.8, 0.8, 1.8); g.userData.tint = [m]; return g; },
    hex: () => { const g = new T.Group(); const m = glowMat(); mesh(new T.IcosahedronGeometry(0.6, 0), m, 0, 0, 0, g, false); for (const s2 of [-1, 1]) mesh(sph(0.14, 4), glowMat(0x000000), s2 * 0.22, 0.12, 0.5, g, false); g.userData.tint = [m]; return g; },
    spark: () => { const g = new T.Group(); const m = glowMat(); const c = mesh(new T.IcosahedronGeometry(0.6, 0), m, 0, 0, 0, g, false); g.userData.tint = [m]; g.userData.jitter = c; return g; },
    dagger: () => { const g = new T.Group(); mesh(box(0.12, 0.35, 1.3), M(0x2a2238, { metalness: 0.6, roughness: 0.3 }), 0, 0, 0.3, g, false); mesh(box(0.5, 0.12, 0.12), M(0x8a7aff), 0, 0, -0.35, g, false); const m = glowMat(); mesh(box(0.05, 0.4, 1.2), m, 0, 0, 0.3, g, false); g.userData.tint = [m]; return g; },
    ghost: () => { const g = new T.Group(); const m = new T.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false, blending: T.AdditiveBlending }); mesh(cone(0.4, 3.4, 6), m, 0, 0, 0, g, false).rotation.x = Math.PI / 2; g.userData.tint = [m]; return g; },
    beam: () => { const g = new T.Group(); const m = glowMat(); mesh(cyl(0.22, 0.22, 4.5, 6), m, 0, 0, -1.6, g, false).rotation.x = Math.PI / 2; g.userData.tint = [m]; return g; },
    hook: () => { const g = new T.Group(); mesh(new T.TorusGeometry(0.5, 0.12, 4, 10, Math.PI * 1.3), M(0xaab0c0, { metalness: 0.8, roughness: 0.3 }), 0, 0, 0.3, g, false).rotation.y = Math.PI / 2; mesh(cyl(0.08, 0.08, 1.2, 4), M(0x6a6a74), 0, 0, -0.5, g, false).rotation.x = Math.PI / 2; g.userData.tint = []; return g; },
    rivet: () => { const g = new T.Group(); mesh(cyl(0.22, 0.22, 0.9, 6), M(0xc9bf9f, { metalness: 0.5 }), 0, 0, 0, g, false).rotation.x = Math.PI / 2; mesh(cone(0.24, 0.45, 6), M(0xe8dcc0), 0, 0, 0.65, g, false).rotation.x = Math.PI / 2; g.userData.tint = []; return g; },
  };
  const shotPools = {};
  const shotOf = (k) => (shotPools[k] ??= pool(shotKinds[k]));
  // hazards by skill: a fire column, a storm cloud, ice crystals
  const fireCol = pool(() => { const g = new T.Group(); for (let f = 0; f < 4; f++) mesh(cone(1.2 - f * 0.22, 4 - f * 0.6, 7), fireMats[f], 0, 1.8 + f * 0.4, 0, g, false); return g; });
  const cloud = pool(() => { const g = new T.Group(); const m = new T.MeshStandardMaterial({ color: 0x3a3850, emissive: 0x1a2440, flatShading: true, transparent: true, opacity: 0.85 }); for (let c = 0; c < 6; c++) { const b = mesh(new T.IcosahedronGeometry(1.6, 0), m, Math.cos(c) * 2.2, (c % 2) * 0.5, Math.sin(c * 1.7) * 2, g, false); b.scale.set(1.3, 0.6, 1.1); } return g; });
  const ice = pool(() => { const g = new T.Group(); const m = M(0x9be0ff, { emissive: 0x5fb0e0, emissiveIntensity: 0.8, roughness: 0.2, metalness: 0.1 }); for (let i = 0; i < 8; i++) { const c = mesh(cone(0.4, 2, 4), m, 0, 0, 0, g); c.userData.a = (i / 8) * Math.PI * 2; } return g; });
  const shells = pool(() => new T.Mesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending })));
  const auraCols = pool(() => new T.Mesh(new T.CylinderGeometry(1, 1, 1, 16, 1, true).translate(0, 0.5, 0), new T.MeshBasicMaterial({ map: vfxVert, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })));
  const torusG = new T.TorusGeometry(1, 0.06, 4, 32).rotateX(Math.PI / 2);
  const tori = pool(() => new T.Mesh(torusG, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending })));
  const waveGeo = new T.TorusGeometry(2.6, 0.35, 4, 16, 2);
  const waves = pool(() => new T.Mesh(waveGeo, new T.MeshBasicMaterial({ color: hot(0xff8a1f, 2.5), transparent: true, depthWrite: false })));
  const beamGeo = new T.CylinderGeometry(0.35, 0.35, 1, 8, 1, true).translate(0, 0.5, 0);
  const beams = pool(() => new T.Mesh(beamGeo, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })));
  const items = pool(() => { const m = new T.Mesh(new T.OctahedronGeometry(0.55), new T.MeshStandardMaterial({ flatShading: true, roughness: 0.4, metalness: 0.5 })); m.castShadow = true; return m; });
  const lines = pool(() => { const l = new T.Line(new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(new Float32Array(18), 3)), new T.LineBasicMaterial({ color: 0xffffff, transparent: true })); l.frustumCulled = false; return l; });
  const fxLights = Array.from({ length: 4 }, () => { const L = new T.PointLight(0xffffff, 0, 18, 1.6); scene.add(L); return L; });
  let fxLightN = 0;
  const fxLight = (x, y, z, c, k) => { const L = fxLights[fxLightN++]; if (!L) return; L.position.set(x, y, z); L.color.set(c); L.intensity = k; };
  function arcGeo(r0, r1, a0, len) { return new T.RingGeometry(r0, r1, 24, 1, a0, len).rotateX(-Math.PI / 2); }

  const rand = Math.random, tmpV = new T.Vector3();
  /** default shot colours for skills that aren't fire or cold */
  const SHOT_COL = { magic_missile: "#b48aff", arcane_orb: "#a070ff", arcane_torrent: "#b48aff", disintegrate: "#ff6ad5", spark: "#9be0ff", chain_lightning: "#bfe8ff", hex_bolt: "#7dff9a", shadow_knives: "#8a7aff", soulpiercer: "#7dffcf" };
  /** a premium effect style's trail: embers rise, drips fall, snow drifts, prism cycles */
  function styleTrail(st, x, y, z) {
    const c = st.trail === "prism" ? `hsl(${Math.floor((time * 250) % 360)},90%,70%)` : [st.main, st.accent, st.core][(rand() * 3) | 0];
    const up = st.trail === "ember" || st.trail === "wisp" ? 2.5 : st.trail === "drip" || st.trail === "leaf" || st.trail === "snow" ? -1.5 : 0;
    vfx.emit(st.trail === "smoke" ? "smoke" : "spark", x + (rand() - 0.5), y + (rand() - 0.5), z + (rand() - 0.5), (rand() - 0.5) * 2, up, (rand() - 0.5) * 2, 0.5, c, { grav: st.trail === "drip" ? 12 : 0 });
  }
  // ------------------------------------------------------------------ camera helpers
  const ray = new T.Raycaster(), ndc = new T.Vector2(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3(), tmp = new T.Vector3();
  let cssW = 1, cssH = 1, lastW = 0, lastH = 0, lastR = 0, time = 0;
  const camTarget = new T.Vector3();

  const api = {
    canvas,
    /** camera zoom: above 1 shows more floor (zoomed out) */
    zoom: 1,
    get ready() { return true; },
    get failed() { return false; },
    setMap, setHideout, clearHideout,
    hide() { canvas.style.display = "none"; },
    /** a sim event, with fx (premium style), col (skill colour), kind (skill kind), blood (kill colours) added */
    event(e) { vfx.event(e); },
    /** screen point (CSS px) to game pixels on the floor */
    toWorld(x, y) {
      ndc.set((x / cssW) * 2 - 1, -(y / cssH) * 2 + 1); ray.setFromCamera(ndc, cam);
      if (!ray.ray.intersectPlane(plane, hit)) return [camTarget.x / U, camTarget.z / U];
      return [hit.x / U, hit.z / U];
    },
    /** game point (and height in game px) to CSS px */
    project(x, y, h = 0) { tmp.set(x * U, h * U, y * U).project(cam); return [(tmp.x + 1) * 0.5 * cssW, (1 - tmp.y) * 0.5 * cssH]; },
    /** a hero's height in game px (for bars over heads) */
    heroH: 30,
    debug: () => ({ cam, scene, actors, T }),
    /**
     * Draw one frame. o: { s (sim state), alpha, me (pid), tx, ty (camera target, game px), viewH (game px of ground
     * the screen should cover top to bottom), pxW, pxH, dpr, dt, particles, rings, arcs, bolts, show(loot), lootColor(loot),
     * enemyDef(kind), interval(player), shake }
     */
    render(o) {
      const { s, alpha, dt } = o;
      time += dt;
      canvas.style.display = "block";
      const pr = Math.min(o.dpr, 1.5);
      cssW = o.pxW / o.dpr; cssH = o.pxH / o.dpr;
      if (o.pxW !== lastW || o.pxH !== lastH || pr !== lastR) {
        lastW = o.pxW; lastH = o.pxH; lastR = pr;
        R.setPixelRatio(pr); R.setSize(cssW, cssH, false);
        composer.setPixelRatio(pr); composer.setSize(cssW, cssH);
        bloom.resolution.set(cssW / 2, cssH / 2);
      }
      const L = (a, b) => a + (b - a) * alpha;
      // camera: fixed 3/4 angle, distance chosen so the screen covers about the same ground as the 2D view
      // about VIEW units of floor across the screen's short side (hero ~1/5 of a landscape phone's height)
      cam.fov = FOV; cam.aspect = cssW / cssH;
      const ext = (cssH > cssW ? (VIEW * cssH) / cssW : VIEW) * api.zoom;
      const dist = ext / (2 * Math.tan((cam.fov * Math.PI) / 360));
      camTarget.set(o.tx * U, 0, o.ty * U);
      if (o.shake) camTarget.add(tmp.set((Math.random() - 0.5) * o.shake * U * 2, 0, (Math.random() - 0.5) * o.shake * U * 2));
      cam.position.copy(camTarget).addScaledVector(CAM_DIR, dist); cam.lookAt(camTarget);
      cam.near = Math.max(1, dist * 0.2); cam.far = dist * 4; cam.updateProjectionMatrix();
      scene.fog.density = 0.55 / dist;
      sun.position.set(camTarget.x - 30, 60, camTarget.z + 25); sun.target.position.copy(camTarget);

      // fire: flicker, and the braziers nearest the camera get the real lights
      for (const f of fires) {
        f.flame.children.forEach((c, i) => { c.scale.set(1 + Math.sin(time * 13 + i + f.ph) * 0.12, 1 + Math.sin(time * 17 + i * 2 + f.ph) * 0.2, 1); c.rotation.y = time * (1 + i); });
        f.d = Math.hypot(f.x - camTarget.x, f.z - camTarget.z);
      }
      const near = fires.length > fireLights.length ? fires.slice().sort((a, b) => a.d - b.d) : fires;
      fireLights.forEach((Lt, i) => { const f = near[i]; if (!f || f.d > dist * 1.3) { Lt.intensity = 0; return; } Lt.position.set(f.x, 6, f.z + 1.5); Lt.intensity = 90 + Math.sin(time * 11 + f.ph) * 12 + Math.random() * 8; });

      { const mp = s.players.find((q) => q.pid === o.me); if (mp) fadeAt.value.set(mp.x * U, 0, mp.y * U); }
      if (hide) {
        hide.update(time);
        // the nearest hideout fires and glows get the real lights
        const byD = (arr) => arr.slice().sort((a, b) => Math.hypot(a.x - camTarget.x, a.z - camTarget.z) - Math.hypot(b.x - camTarget.x, b.z - camTarget.z));
        const fs = byD(hide.fires); hideFire.forEach((Lt, i) => { const f = fs[i]; if (!f) { Lt.intensity = 0; return; } Lt.position.set(f.x, f.y, f.z + 1); Lt.intensity = 90 + Math.sin(time * 11 + i) * 12; });
        const gs = byD(hide.lights); hideGlow.forEach((Lt, i) => { const f = gs[i]; if (!f) { Lt.intensity = 0; return; } Lt.position.set(f.x, f.y, f.z + 1); Lt.color.set(f.c); Lt.intensity = 30; });
        // sparks from cauldrons, fountains, candles
        for (const e of hide.emitters) if (rand() < e.rate) vfx.emit("spark", e.p.x + (rand() - 0.5) * 0.6, e.p.y, e.p.z + (rand() - 0.5) * 0.6, (rand() - 0.5), e.up, (rand() - 0.5), 0.8, e.c, { grav: e.grav ?? 0 });
        if (o.motes) for (let i = 0; i < 2; i++) vfx.emit("spark", camTarget.x + (rand() - 0.5) * dist * 1.6, 1 + rand() * 9, camTarget.z + (rand() - 0.5) * dist * 1.2, (rand() - 0.5) * 0.8, 0.4, (rand() - 0.5) * 0.8, 2.5, o.motes[(rand() * o.motes.length) | 0], { k: 0.9 });
        if (o.showcase) {
          const sc = o.showcase, lk = sc.look, make = HEROES[sc.player.cls] ?? HEROES.ashknight;
          const a = actor(`show:${lk.key}`, () => { const m = make(lk.P); if (lk.wings && m.back) { const w = wings(lk.wings.shape, lk.wings.X, lk.wings.x, lk.wings.U); m.back.add(w.g); m.wingAnim = w.anim; } return m; });
          a.g.position.set(sc.x * U, 0.9, sc.y * U); a.g.rotation.y = 0.4 + Math.sin(time * 0.4) * 0.5; a.g.scale.setScalar(1);
          a.m.anim({ t: time, moving: false, atk: 0, wind: 0 }); if (a.m.wingAnim) a.m.wingAnim(time, false);
        }
      }
      for (const a of actors.values()) a.seen = false;
      fxLightN = 0;
      const vis = (x, y, m = 60) => Math.abs(x * U - camTarget.x) < dist * 1.2 + m * U && Math.abs(y * U - camTarget.z) < dist * 1.2 + m * U;

      // heroes
      for (const p of s.players) {
        const x = L(p.px, p.x), y = L(p.py, p.y);
        const make = HEROES[p.cls] ?? HEROES.ashknight;
        const lk = o.look?.(p) ?? { key: p.cls, P: {} };
        const a = actor(`p${p.pid}:${lk.key}|${lookKey(p.look)}`, () => {
          const m = p.look ? dressedHero(p.cls, lk.P, p.look) : make(lk.P);
          if (lk.wings && m.back) { const w = wings(lk.wings.shape, lk.wings.X, lk.wings.x, lk.wings.U); m.back.add(w.g); m.wingAnim = w.anim; }
          return m;
        });
        if (a.m.wingAnim) a.m.wingAnim(time + p.pid, p.moving);
        // cosmetic particles: the armour's aura, the weapon skin's glow, and legendary gear marks
        if (!p.dead) {
          const wx = x * U, wz = y * U, A = lk.aura;
          if (A && rand() < 0.5) {
            const c = A.colors[(rand() * A.colors.length) | 0], k = A.kind;
            const up = k === "snow" || k === "leaf" ? -1 : k === "soul" ? 3 : 2;
            vfx.emit(k === "smoke" ? "smoke" : k === "sparkle" || k === "snow" ? "spark" : "glow", wx + (rand() - 0.5) * 2.4, k === "snow" || k === "leaf" ? 5 + rand() * 2 : 0.5 + rand() * 5, wz + (rand() - 0.5) * 2.4, (rand() - 0.5) * 0.6, up, (rand() - 0.5) * 0.6, k === "leaf" ? 1.2 : 0.7, c);
          }
          const wg = lk.P.wglow;
          if ((wg || lk.P.wstyle) && a.m.tip && rand() < 0.45) { a.m.tip.getWorldPosition(tmpV); vfx.emit("glow", tmpV.x + (rand() - 0.5) * 0.4, tmpV.y, tmpV.z + (rand() - 0.5) * 0.4, 0, 1.5, 0, 0.4, wg ? wg[(rand() * wg.length) | 0] : lk.P.gem); }
          const gl = o.gear?.(p);
          if (gl) {
            if (gl.weapon && a.m.tip && rand() < 0.35) { a.m.tip.getWorldPosition(tmpV); vfx.emit("glow", tmpV.x, tmpV.y - rand() * 2, tmpV.z, 0, 1, 0, 0.5, gl.weapon); }
            if (gl.boots && p.moving && rand() < 0.6) vfx.emit("glow", wx + (rand() - 0.5), 0.3, wz + (rand() - 0.5), 0, 0.5, 0, 0.6, rand() < 0.5 ? "#ff8a1f" : "#ffd23f");
            if (gl.helm && a.m.head && rand() < 0.15) { a.m.head.getWorldPosition(tmpV); vfx.emit("spark", tmpV.x + (rand() - 0.5), tmpV.y + 1, tmpV.z, 0, 0.5, 0, 0.6, "#ffd23f"); }
            if (gl.primal && rand() < 0.15) vfx.emit("glow", wx + (rand() - 0.5) * 2, 0.5, wz + (rand() - 0.5) * 2, 0, 2, 0, 0.7, "#ff3b3b");
            if (gl.mythic && rand() < 0.12) vfx.emit("glow", wx + (rand() - 0.5) * 2.5, 3, wz + (rand() - 0.5) * 2.5, 0, 0.6, 0, 0.9, "#ff3b6b");
          }
        }
        // the pet follows its owner
        const pe = p.dead ? null : o.pet?.(p);
        if (pe) {
          const pa = actor(`pet${p.pid}:${pe.look.key}`, () => pet(pe.look.kind, pe.look.a, pe.look.b, pe.look.eye, pe.look.extra));
          const px2 = pe.x * U, pz2 = pe.y * U, mv = Math.hypot(px2 - pa.g.position.x, pz2 - pa.g.position.z);
          if (mv > 0.001) face(pa.g, px2 - pa.g.position.x, pz2 - pa.g.position.z, dt, 8);
          pa.g.position.set(px2, 0, pz2);
          pa.m.anim({ t: time + p.pid * 3, moving: mv > dt * 2 });
          if (pe.look.fx && rand() < 0.3) vfx.emit(pe.look.fx === "smoke" ? "smoke" : "spark", px2 + (rand() - 0.5), 1 + rand() * 2, pz2 + (rand() - 0.5), 0, 1, 0, 0.6, pe.look.fxColor[(rand() * pe.look.fxColor.length) | 0]);
        }

        if (!a.light) { a.light = new T.PointLight(0xffd8a8, 0, 26, 1.8); scene.add(a.light); }
        a.g.position.set(x * U, 0, y * U);
        const colossus = (p.colossusT ?? 0) > 0;
        a.g.scale.setScalar(colossus ? 1.8 : 1);
        face(a.g, p.fx, p.fy, dt);
        const iv = o.interval?.(p) || 0;
        a.m.anim({ t: time + p.pid, moving: p.moving && !p.dead, speed: 1, atk: iv ? Math.max(0, Math.min(1, p.swingT / iv)) : 0, wind: 0 });
        a.g.rotation.x = 0; a.g.rotation.z = p.dead ? Math.PI / 2 : 0; a.g.position.y = p.dead ? 0.6 : 0;
        const blink = p.invuln > 0 && p.dashT <= 0 && Math.floor(time * 15) % 2 === 0;
        a.g.visible = !blink;
        a.light.position.set(x * U, 7, y * U + 2); a.light.intensity = p.dead ? 0 : p.pid === o.me ? 18 : 11;
        if (p.aura) a.light.color.set(o.auraColor?.(p) ?? 0xffd8a8); else a.light.color.set(0xffd8a8);
        // a self-buff (aura) changes the hero while it runs
        const au = p.aura && !p.dead ? o.aura?.(p) : undefined;
        if (au) {
          const ending = (p.auraT ?? 0) < 1.5 && Math.floor(time * 8) % 2 === 0;
          a.g.scale.multiplyScalar(au.scale ?? 1);
          const col = auraCols.get(); col.position.set(x * U, 0, y * U); col.scale.set(2.2 * (au.scale ?? 1), 7 * (au.scale ?? 1), 2.2 * (au.scale ?? 1)); col.material.color.copy(hot(au.glow, 0.8)); col.material.opacity = ending ? 0.15 : 0.55;
          const gd = decals.get(); gd.position.set(x * U, 0.06, y * U); gd.scale.setScalar(2.6 * (au.scale ?? 1)); gd.material.color.copy(hot(au.color, 1.2)); gd.material.opacity = 0.35;
          if (au.bubble) { const b = shells.get(); b.position.set(x * U, 3, y * U); b.scale.setScalar(4 + 0.15 * Math.sin(time * 4)); b.rotation.y = time * 0.5; b.material.color.copy(hot(au.color, 0.6)); b.material.opacity = ending ? 0.1 : 0.3; }
          if (au.ring) { const r2 = tori.get(); r2.position.set(x * U, 0.3 + 0.2 * Math.sin(time * 3), y * U); r2.scale.setScalar(3); r2.rotation.y = time * 2; r2.material.color.copy(hot(au.glow, 2)); r2.material.opacity = 0.8; }
          const sp = au.sparks, wx = x * U, wz = y * U;
          if (sp === "bolt" && rand() < dt * 6) { const a2 = rand() * 6.28; vfx.lightning(x + Math.cos(a2) * 4, y + Math.sin(a2) * 4, x + Math.cos(a2 + 1) * 10, y + Math.sin(a2 + 1) * 10, au.glow, 6, 1); }
          else if (sp === "ember") { if (rand() < 0.7) vfx.emit("glow", wx + (rand() - 0.5) * 2.5, 1 + rand() * 4, wz + (rand() - 0.5) * 2.5, 0, 4, 0, 0.6, rand() < 0.5 ? au.color : au.glow); }
          else if (sp === "smoke") { if (rand() < 0.4) vfx.emit("smoke", wx + (rand() - 0.5) * 3, 0.5 + rand() * 3, wz + (rand() - 0.5) * 3, 0, 1, 0, 1, au.color); }
          else if (sp && rand() < 0.5) { const a2 = rand() * 6.28; vfx.emit("spark", wx + Math.cos(a2) * 2.5, 0.5 + rand() * 5, wz + Math.sin(a2) * 2.5, 0, 1.5, 0, 0.5, sp === "steel" ? "#ffffff" : au.glow); }
        }
        // buff ring under the hero
        if (p.buff?.t > 0) { const r = rims.get(); r.position.set(x * U, 0.08, y * U); r.scale.setScalar(3.2); r.material.color.copy(hot(p.buff.armorPct ? 0xffd23f : 0x7dff9a, 1.5)); r.material.opacity = 0.5 + 0.2 * Math.sin(time * 8); }
      }
      // dash ghosts are cheap afterimages: skip in 3D (the dash itself reads from motion and particles)

      // enemies
      for (const e of s.enemies) {
        if (e.dead || !vis(e.x, e.y)) continue;
        const x = L(e.px, e.x), y = L(e.py, e.y);
        const make = ENEMY_MODELS[e.kind] ?? pylon;
        const a = actor(`e${e.id}`, make);
        a.dying = 0;
        const sc = (ENEMY_SCALE[e.kind] ?? 1) * (e.scale || 1) * (e.elite ? 1.15 : 1);
        a.g.scale.setScalar(sc);
        a.g.position.set(x * U, 0, y * U);
        const mv = Math.hypot(e.x - e.px, e.y - e.py);
        const def = o.enemyDef?.(e.kind) ?? {};
        if (mv > 0.01) face(a.g, e.x - e.px, e.y - e.py, dt, 10);
        else { const tg = s.players.find((q) => q.pid === e.target); if (tg) face(a.g, tg.x - e.x, tg.y - e.y, dt, 8); }
        const wind = e.state === "windup" || e.state === "slam" || e.state === "chargeWind" ? Math.max(0, Math.min(1, 1 - e.t / (def.windup || 1))) : 0;
        a.m.anim({ t: time + e.id * 0.37, moving: mv > 0.01, speed: 1, atk: e.state === "charging" || e.state === "nova" ? 1 : 0, wind });
        setFlash(a, e.flash > 0);
        if (e.burnT > 0 && rand() < 0.35) vfx.emit("glow", x * U + (rand() - 0.5) * e.r * U * 2, 1 + rand() * 4 * sc, y * U + (rand() - 0.5) * e.r * U * 2, 0, 3, 0, 0.4, rand() < 0.5 ? "#ff8a1f" : "#ffd23f");
        if (e.slowT > 0 && rand() < 0.15) vfx.emit("spark", x * U + (rand() - 0.5) * 2, 0.5 + rand() * 4, y * U + (rand() - 0.5) * 2, 0, -0.5, 0, 0.6, "#bfe8ff");
        if (e.shieldT > 0) { const b = shells.get(); b.position.set(x * U, 2.5 * sc, y * U); b.scale.setScalar((e.r * U + 1.5) * 1.2); b.material.color.copy(hot(0x9be0ff, 0.6)); b.material.opacity = 0.3; }
        if (e.kind === "hexer" && e.state === "windup" && rand() < 0.6) vfx.emit("glow", x * U + (rand() - 0.5), 5, y * U + (rand() - 0.5), 0, 2, 0, 0.3, "#c06aff");
        if (e.kind === "gorehorn" && e.state === "windup") { const Lc = (def.chargeSpeed ?? 230) * (def.chargeTime ?? 0.6); const r1 = rects.get(); r1.position.set(x * U, 0.07, y * U); r1.rotation.y = -Math.atan2(e.ty, e.tx); r1.scale.set(Lc * U, 1, e.r * U * 1.6); r1.material.color.copy(hot(0xff5a3a, 1.2)); r1.material.opacity = 0.3 + 0.2 * Math.sin(time * 20); }
        if (e.elite) {
          if (!a.ring) { a.ring = new T.Mesh(ringGeo, eliteRing); scene.add(a.ring); }
          a.ring.position.set(x * U, 0.07, y * U); a.ring.scale.setScalar(e.r * U * 1.6 + 0.6);
        }
        // telegraphs
        if (e.kind === "brute" && e.state === "windup" && def.slamRadius) tele(e.tx, e.ty, def.slamRadius * e.scale, 1 - e.t / def.windup);
        if ((e.kind === "guardian" || e.kind === "king") && e.state === "slam" && def.slamRadius) tele(e.tx, e.ty, def.slamRadius, 1 - e.t / def.windup);
        if (e.state === "nova") { const r = rims.get(); r.position.set(x * U, 0.1, y * U); r.scale.setScalar((e.r + 6 + (1 - e.t) * 10) * U); r.material.color.copy(hot(0xffd23f)); r.material.opacity = 0.4 + 0.4 * Math.sin(time * 30); }
        if (e.state === "chargeWind") {
          const ang = Math.atan2(e.ty, e.tx);
          const r1 = rects.get(); r1.position.set(x * U, 0.06, y * U); r1.rotation.y = -ang; r1.scale.set(190 * U, 1, e.r * 2 * U); r1.material.color.set(0xff2828); r1.material.opacity = 0.25;
          const r2 = rects.get(); r2.position.set(x * U, 0.07, y * U); r2.rotation.y = -ang; r2.scale.set(190 * U * (1 - e.t / 0.85), 1, 0.5); r2.material.color.copy(hot(0xff5050)); r2.material.opacity = 0.7;
        }
        if (e.kind === "archer" && e.state === "windup") {
          const tg = s.players.find((q) => q.pid === e.target);
          if (tg) { const ln = lines.get(); setLine(ln, [[x, y, 10], [tg.x, tg.y, 10]]); ln.material.color.set(0xff3c3c); ln.material.opacity = 0.6; }
        }
      }
      // summons and constructs
      for (const m of s.summons) {
        if (!vis(m.x, m.y)) continue;
        const x = L(m.px, m.x), y = L(m.py, m.y);
        const a = actor(`s${m.id}`, () => (m.build ? construct(m.build) : m.kind === "raven" ? raven() : imp()));
        a.g.position.set(x * U, 0, y * U); a.g.scale.setScalar((m.build ? 1 : m.kind === "raven" ? 0.8 : 0.6) * (m.size || 1));
        face(a.g, m.fx, 0.2, dt);
        a.m.anim({ t: time + m.id, moving: Math.hypot(m.x - m.px, m.y - m.py) > 0.01, speed: 1, atk: 0, wind: 0 });
        a.g.visible = !(m.life < 1.5 && Math.floor(time * 10) % 2);
      }
      // anything gone this frame: enemies sink away, the rest vanish
      for (const [k, a] of actors) {
        if (a.seen) continue;
        if (k[0] === "e" && a.dying < 0.7) {
          a.dying += dt; setFlash(a, false); a.seen = true;
          a.g.rotation.x = Math.min(Math.PI / 2, a.dying * 5); a.g.position.y = -Math.max(0, a.dying - 0.35) * 6;
          if (a.ring) a.ring.visible = false;
          continue;
        }
        dropActor(k, a);
      }

      // hazards and ground zones
      for (const h of s.hazards) {
        if (!vis(h.x, h.y)) continue;
        const k = Math.min(1, h.life / 0.6);
        if (h.kind === "bone") {
          const g = spikes.get(); g.position.set(h.x * U, 0, h.y * U);
          const up = Math.min(1, (h.max - h.life) * 6) * k;
          g.children.forEach((c, i) => { c.position.set(Math.cos(c.userData.a) * h.r * U * 0.55, up - 1, Math.sin(c.userData.a) * h.r * U * 0.55); c.scale.set(1, 0.5 + up, 1); c.rotation.set(Math.sin(c.userData.a) * 0.4, 0, -Math.cos(c.userData.a) * 0.4); });
          continue;
        }
        const frost = h.kind === "frost", wx = h.x * U, wz = h.y * U, rr = h.r * U;
        const hst = o.style?.(h.pid, h.skill), hc = hst?.main;
        if (h.skill === "inferno_pillar") {
          const f = fireCol.get(); f.position.set(wx, 0, wz); f.scale.set(rr * 0.5, (1.4 + 0.25 * Math.sin(time * 15 + h.id)) * k, rr * 0.5); f.rotation.y = time * 2;
          if (rand() < 0.8) vfx.emit("glow", wx + (rand() - 0.5) * rr, 1 + rand() * 4, wz + (rand() - 0.5) * rr, 0, 5, 0, 0.6, hc ?? (rand() < 0.5 ? "#ff8a1f" : "#ffd23f"));
          if (rand() < 0.3) vfx.emit("smoke", wx, 7, wz, (rand() - 0.5), 2, (rand() - 0.5), 1, "#2a2228");
        } else if (h.skill === "thunderstorm") {
          const c = cloud.get(); c.position.set(wx, 11, wz); c.scale.setScalar((rr / 4.5) * Math.min(1, (h.max - h.life) * 3)); c.rotation.y = time * 0.3;
          if (rand() < dt * 5) { const a = rand() * 6.28, d2 = rand() * h.r; vfx.lightning(h.x + Math.cos(a) * d2 * 0.3, h.y + Math.sin(a) * d2 * 0.3, h.x + Math.cos(a) * d2, h.y + Math.sin(a) * d2, hc ?? "#bfe8ff", 10.5, 0.2); }
        } else if (h.skill === "hex_rain") {
          for (let i = 0; i < 2; i++) { const a = rand() * 6.28, d2 = Math.sqrt(rand()) * rr; vfx.emit("spark", wx + Math.cos(a) * d2, 9, wz + Math.sin(a) * d2, 0, -28, 0, 0.32, hc ?? "#c06aff"); }
        } else if (h.skill === "frost_snare") {
          const g = ice.get(); g.position.set(wx, 0, wz);
          const up = Math.min(1, (h.max - h.life) * 5) * k;
          g.children.forEach((c) => { c.position.set(Math.cos(c.userData.a) * rr * 0.8, up * 0.9 - 0.3, Math.sin(c.userData.a) * rr * 0.8); c.scale.set(1, 0.3 + up, 1); c.rotation.set(Math.sin(c.userData.a) * 0.5, 0, -Math.cos(c.userData.a) * 0.5); });
        }
        if (!frost && rand() < 0.15 * rr) vfx.emit("glow", wx + (rand() - 0.5) * rr * 1.4, 0.3, wz + (rand() - 0.5) * rr * 1.4, 0, 2.5, 0, 0.5, hc ?? "#ff8a1f");
        if (frost && rand() < 0.06 * rr) vfx.emit("spark", wx + (rand() - 0.5) * rr * 1.4, 0.3, wz + (rand() - 0.5) * rr * 1.4, 0, 1.2, 0, 0.6, "#ffffff");
        const d = decals.get(); d.position.set(h.x * U, 0.05, h.y * U); d.scale.setScalar(h.r * U);
        d.material.color.copy(hot(hc ?? (frost ? 0x5fb0e0 : h.skill === "thunderstorm" ? 0x3a4a6a : h.skill === "hex_rain" ? 0x5a3a7a : 0xff5a1f), 1.4)); d.material.opacity = (h.max > 3 ? 0.22 : 0.3) * k * (0.85 + 0.15 * Math.sin(time * 12 + h.id));
        fxLight(h.x * U, 2, h.y * U, frost ? 0x9be0ff : 0xff6a1f, 25 * k);
      }
      for (const z of s.zones) {
        if (!vis(z.x, z.y)) continue;
        if (z.kind === "mire" || z.kind === "pool") {
          const d = decals.get(); d.position.set(z.x * U, 0.05, z.y * U); d.scale.setScalar(z.r * U);
          d.material.color.copy(z.kind === "pool" ? hot(0xe0521f, 1.4) : hex(0x3a6a5a)); d.material.opacity = 0.55 + 0.08 * Math.sin(time * 8 + z.id);
        } else tele(z.x, z.y, z.r, 1 - z.delay / 1.4, z.kind === "frost");
      }
      for (const bt of s.rift.bounty ?? []) {
        if (bt.kind !== "shrine" || !vis(bt.x, bt.y)) continue;
        const r = rims.get(); r.position.set(bt.x * U, 0.08, bt.y * U); r.scale.setScalar((o.shrineR ?? 30) * U); r.material.color.copy(hot(0xffd23f, 1.5)); r.material.opacity = bt.done ? 0.25 : 0.5;
        if (bt.have > 0) { const a = arcPool.get(); setArc(a, (o.shrineR ?? 30) * U * 0.9, (o.shrineR ?? 30) * U, -Math.PI / 2, (Math.PI * 2 * bt.have) / bt.need); a.position.set(bt.x * U, 0.1, bt.y * U); a.material.color.copy(hot(0xfff0a0, 2)); a.material.opacity = 0.9; }
      }

      // loot: a gem on the floor, a light beam for the good stuff
      for (const l of s.loot) {
        if (l.owner !== o.me || !vis(l.x, l.y)) continue;
        const show = o.show(l), c = o.lootColor(l), r = l.item.rarity;
        const big = r === "legendary" || r === "set" || r === "mythic";
        const it = items.get(); it.position.set(l.x * U, 0.7 + Math.sin(time * 3 + l.id) * 0.15, l.y * U); it.rotation.y = time * 1.5 + l.id;
        it.material.color.set(c); it.material.emissive.set(c); it.material.emissiveIntensity = show ? (big ? 1.2 : 0.5) : 0.1;
        it.material.transparent = !show; it.material.opacity = show ? 1 : 0.4;
        const hgt = !show ? 0 : big ? (l.item.quality ? 22 : 16) : r === "rare" ? 6 : r === "magic" ? 3 : 0;
        if (hgt) {
          const b = beams.get(); b.position.set(l.x * U, 0, l.y * U); b.scale.set(big ? 1 + 0.1 * Math.sin(time * 8) : 0.5, hgt, big ? 1 : 0.5);
          b.material.color.copy(hot(c, big ? 1.6 : 1)); b.material.opacity = big ? 0.55 : 0.35;
          if (big) {
            fxLight(l.x * U, 2, l.y * U, c, 30);
            const ph = (time * 0.8 + l.id * 0.13) % 1, rr = rims.get(); rr.position.set(l.x * U, 0.08, l.y * U); rr.scale.setScalar(1 + ph * 4); rr.material.color.copy(hot(c, 1.5)); rr.material.opacity = 0.6 * (1 - ph);
          }
        }
      }

      // projectiles: a shape per skill, glowing in the skill's (or the premium style's) colour, with a trail
      for (const pr of s.projectiles) {
        if (!vis(pr.x, pr.y)) continue;
        const x = L(pr.px, pr.x), y = L(pr.py, pr.y), ang = Math.atan2(pr.vx, pr.vy);
        const st = pr.team === 0 ? o.style?.(pr.pid, pr.skill) : undefined;
        const col = st?.main ?? (pr.returning ? "#7fd8ff" : pr.cold && !pr.fire ? "#9be0ff" : pr.fire ? "#ff6a1f" : SHOT_COL[pr.skill] ?? (pr.team === 0 ? "#c9b8ff" : pr.kind === "bolt" ? "#c06aff" : "#ff5a5a"));
        const wx = x * U, wz = y * U, H = 3;
        if (pr.kind === "wave") { const w = waves.get(); w.position.set(wx, 1.2, wz); w.rotation.set(-Math.PI / 2, 0, ang - Math.PI / 2 - 1); w.material.opacity = Math.min(1, pr.life * 3); fxLight(wx, 2, wz, 0xff8a1f, 40); if (rand() < 0.6) vfx.emit("glow", wx + (rand() - 0.5) * 3, 1, wz + (rand() - 0.5) * 3, 0, 2, 0, 0.4, "#ff8a1f"); continue; }
        const kind = (pr.team === 0 && SHOT_OF[pr.skill]) || (pr.kind === "lance" ? "spear" : pr.kind === "bolt" ? (pr.team === 1 ? "hex" : "missile") : pr.kind === "arrow" ? "arrow" : "bone");
        if (kind === "arrow" && !st) { const g = arrows.get(); g.position.set(wx, H, wz); g.rotation.set(0, ang, 0); continue; }
        if (kind === "bone" && !st) { const g = bones.get(); g.position.set(wx, H, wz); g.rotation.set(0, ang, time * 15); continue; }
        const g = shotOf(kind).get(); g.position.set(wx, H, wz); g.rotation.set(0, ang, 0);
        const big = kind === "orb" ? Math.max(1, (pr.r || 8) * U * 0.45) : 1;
        g.scale.setScalar(big);
        for (const m of g.userData.tint) m.color.copy(hot(col, 2.6));
        if (g.userData.core) g.userData.core.color.copy(hot(st?.core ?? "#fff4d0", 3));
        if (g.userData.spin) g.userData.spin.rotation.set(time * 3, time * 5, 0);
        if (g.userData.jitter) g.userData.jitter.rotation.set(rand() * 6, rand() * 6, rand() * 6);
        if (kind === "dagger") g.rotation.z = time * 20;
        if (kind === "hook") { const own = s.players.find((q) => q.pid === pr.pid); if (own) { const ln = lines.get(); setLine(ln, [[own.x, own.y, 12], [x, y, 12]]); ln.material.color.set(0x8a8a94); ln.material.opacity = 1; } continue; }
        if (kind === "missile" || kind === "spear" || kind === "spark" || kind === "orb" || kind === "hex" || kind === "beam" || kind === "ghost") fxLight(wx, H, wz, col, kind === "orb" ? 70 : 40);
        // trail
        const back = -Math.sin(ang), backz = -Math.cos(ang);
        const nT = kind === "orb" ? 3 : kind === "spark" ? 2 : 1;
        for (let i = 0; i < nT; i++) {
          if (kind === "arrow" || kind === "rivet" || kind === "bone") break;
          const j = big * 0.6;
          vfx.emit(kind === "orb" || kind === "spear" ? "glow" : "spark", wx + back * rand() + (rand() - 0.5) * j, H + (rand() - 0.5) * j, wz + backz * rand() + (rand() - 0.5) * j, back * 2 + (rand() - 0.5) * 2, (rand() - 0.3) * 2, backz * 2 + (rand() - 0.5) * 2, kind === "spear" ? 0.35 : 0.3, rand() < 0.5 ? col : st?.core ?? "#ffffff");
        }
        if (st && rand() < 0.5) styleTrail(st, wx, H, wz);
        if (pr.fire && rand() < 0.4) vfx.emit("smoke", wx, H, wz, 0, 1, 0, 0.6, "#2a2228");
      }
      // dash trails
      for (const p of s.players) if (p.dashT > 0) { const st = o.style?.(p.pid, p.dashSkill); for (let i = 0; i < 3; i++) vfx.emit("glow", p.x * U + (rand() - 0.5), 1 + rand() * 3, p.y * U + (rand() - 0.5), 0, 0.5, 0, 0.35, st?.main ?? (p.cls === "stormcaller" ? "#c9a0ff" : p.cls === "ashknight" ? "#ff8a1f" : "#bfe8ff")); }
      fxLights.forEach((Lt, i) => { if (i >= fxLightN) Lt.intensity = 0; });
      for (const P of [decals, rims, arcPool, rects, spikes, shots, arrows, bones, waves, beams, items, lines, fireCol, cloud, ice, shells, auraCols, tori, ...Object.values(shotPools)]) { P.hideRest(); P.reset(); }

      vfx.update(dt);
      composer.render();
    },
  };

  function tele(x, y, r, k, frost = false) {
    k = Math.max(0, Math.min(1, k));
    const c = frost ? 0x9be0ff : 0xff3030;
    const rim = rims.get(); rim.position.set(x * U, 0.09, y * U); rim.scale.setScalar(r * U); rim.material.color.copy(hot(c, 1.6)); rim.material.opacity = 0.85;
    const d = decals.get(); d.position.set(x * U, 0.06, y * U); d.scale.setScalar(r * U * k); d.material.color.copy(hot(c, 1.1)); d.material.opacity = 0.3;
  }
  function setArc(m, r0, r1, a0, len) {
    const key = `${r0.toFixed(1)},${r1.toFixed(1)},${a0.toFixed(2)},${len.toFixed(2)}`;
    if (m.userData.key === key) return;
    m.geometry.dispose(); m.geometry = arcGeo(r0, r1, a0, len); m.userData.key = key;
  }
  function setLine(ln, ps) {
    const at = ln.geometry.attributes.position;
    for (let i = 0; i < 6; i++) { const p = ps[Math.min(i, ps.length - 1)]; at.setXYZ(i, p[0] * U, (p[2] ?? 0) * U, p[1] * U); }
    at.needsUpdate = true;
  }

  window.__v3d = api;
  return api;
}
