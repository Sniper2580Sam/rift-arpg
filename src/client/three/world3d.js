// The 3D layer: a WebGL canvas under the 2D game canvas, in the crypt look of the hero prototype. It draws the
// stone floor and walls from the map tiles, braziers with firelight, fog and bloom, and every hero as a 3D model.
// The camera is a narrow perspective at a fixed pitch, placed so that at the screen centre one world unit is `pix`
// device pixels across and S = sin(pitch) down; the 2D canvas (enemies, effects, UI for now) uses that same mapping.
import * as T from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { Hero3D, loadHeroAssets } from "./hero3d.js";
import { stoneMaterial, fireTexture } from "./dungeon.js";

const PITCH = 0.92, FOV = 22; // ~53 degrees down, a narrow lens so the 2D layer lines up across the screen
export const S = Math.sin(PITCH), C = Math.cos(PITCH);
/** world units (game pixels) per MakeHuman decimetre */
export const HERO_K = 3.0;
/** a hero's on-screen height in squashed world-y units (for bars over heads) */
export const HERO_H = (17.5 * HERO_K * C) / S;

/** Each class's default 3D look until the character builder's Look reaches the game. */
const CLASS_LOOK = {
  ashknight: { sex: "male", outfit: "plate", hair: "crop", muscle: 0.6, weight: 0.2 },
  gloomstalker: { sex: "female", outfit: "leather", hair: "ponytail", muscle: 0.2, weight: -0.1, cloth: "#3a3a3a" },
  stormcaller: { sex: "male", outfit: "robe", hair: "long", muscle: 0, weight: -0.1, cloth: "#2a3a5a", hairColor: "#6a4630" },
};


export function create3D(under) {
  const canvas = document.createElement("canvas");
  canvas.id = "game3d";
  canvas.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;display:none;pointer-events:none";
  under.parentNode.insertBefore(canvas, under);
  let R;
  try { R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" }); } catch { canvas.remove(); return null; }
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(); scene.background = new T.Color(0x05070a);
  scene.fog = new T.Fog(0x05070a, 400, 900);
  const cam = new T.PerspectiveCamera(FOV, 1, 10, 4000);
  const hemi = new T.HemisphereLight(0x8a90b8, 0x1a1418, 0.8); scene.add(hemi);
  // cold moonlight from above casts the shadows; the warmth comes from braziers and the heroes' own light
  const moon = new T.DirectionalLight(0x9ab0ff, 0.9); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024);
  Object.assign(moon.shadow.camera, { left: -320, right: 320, top: 320, bottom: -320, near: 10, far: 1600 }); moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.8;
  scene.add(moon, moon.target);
  const composer = new EffectComposer(R, new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new T.Vector2(128, 128), 0.45, 0.5, 0.95); composer.addPass(bloom);
  R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
  composer.addPass(new OutputPass());
  const map = new T.Group(); scene.add(map);
  const heroes = new Map(); // pid -> { h: Hero3D, cls, light }
  let A = null, loading = false, failed = false;
  let mapKey = "";

  function load() {
    if (A || loading || failed) return;
    const mh = window.MHDATA, an = window.ANIMDATA;
    if (!mh || !an) { failed = true; return; }
    loading = true;
    loadHeroAssets(mh, an).then((a) => { A = a; loading = false; }).catch((e) => { console.warn("3D heroes failed to load", e); failed = true; loading = false; });
  }

  /** Walls between the camera and your hero fade out, so a hero is never hidden behind a wall. */
  const fadeU = { uHero: { value: new T.Vector3(0, 0, -1e6) } };
  function seeThrough(m) {
    m.transparent = true;
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      prev?.call(m, sh, r);
      sh.uniforms.uHero = fadeU.uHero;
      if (!sh.vertexShader.includes("varying vec3 vW;")) sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;");
      if (!sh.fragmentShader.includes("varying vec3 vW;")) sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uHero;").replace("#include <dithering_fragment>", `#include <dithering_fragment>
        vec2 d = vec2((vW.x - uHero.x) / 70.0, (vW.z - uHero.z) / 95.0);
        float inFront = step(0.0, vW.z - uHero.z + 6.0);
        gl_FragColor.a *= mix(1.0, 0.18, inFront * smoothstep(1.0, 0.55, length(d)));`);
    };
    return m;
  }

  const fireTex = fireTexture();
  const iron = new T.MeshStandardMaterial({ color: 0x2a2624, metalness: 0.8, roughness: 0.5 });
  const stand = new T.CylinderGeometry(0.8, 1.6, 12, 8), bowlG = new T.SphereGeometry(4, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), coalG = new T.CircleGeometry(3.6, 16);
  const coalM = new T.MeshBasicMaterial({ color: new T.Color(3, 0.9, 0.2) });
  let fires = [];
  // a few real lights, handed to the braziers nearest the camera each frame (a fixed count keeps shaders stable)
  const fireLights = Array.from({ length: 4 }, () => { const L = new T.PointLight(0xff7a2a, 0, 260, 1.6); scene.add(L); return L; });

  /** Stone floor and walls from the tiles, braziers along north walls, and black above the solid rock. */
  function setMap(tiles, w, h, ts, _mapCanvas, theme) {
    const k = `${w}x${h}:${tiles.length}:${tiles.reduce((a, v, i) => (v ? a + i : a), 0)}`;
    if (k === mapKey) return; mapKey = k;
    map.traverse((o) => { if (o.geometry && o.geometry !== stand && o.geometry !== bowlG && o.geometry !== coalG) o.geometry.dispose(); });
    map.clear(); fires = [];
    const K = HERO_K;
    const tint = (c, base) => new T.Color(base).lerp(new T.Color(c ?? base), 0.35);
    const floor = new T.Mesh(new T.PlaneGeometry(w * ts, h * ts), stoneMaterial("floor", K * 0.7, tint(theme?.floor?.[0], 0x3e3a36)));
    floor.rotation.x = -Math.PI / 2; floor.position.set((w * ts) / 2, 0, (h * ts) / 2); floor.receiveShadow = true; map.add(floor);
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 1 : tiles[y * w + x]);
    const edge = [], rock = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (at(x, y) !== 1) continue;
      let near = false; for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) if (at(x + dx, y + dy) === 0) { near = true; break; }
      (near ? edge : rock).push([x, y]);
    }
    const WH = 22 * K;
    const face = seeThrough(stoneMaterial("wall", K, tint(theme?.wallFace, 0x3a3638)));
    const cap = new T.MeshBasicMaterial({ color: 0x07060a });
    const box = new T.InstancedMesh(new T.BoxGeometry(ts, WH, ts), face, edge.length);
    const m = new T.Matrix4(), q = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0)), one = new T.Vector3(1, 1, 1);
    edge.forEach(([x, y], i) => box.setMatrixAt(i, m.makeTranslation((x + 0.5) * ts, WH / 2, (y + 0.5) * ts)));
    box.castShadow = box.receiveShadow = true; map.add(box);
    const tops = new T.InstancedMesh(new T.PlaneGeometry(ts, ts), cap, rock.length);
    rock.forEach(([x, y], i) => tops.setMatrixAt(i, m.compose(new T.Vector3((x + 0.5) * ts, WH, (y + 0.5) * ts), q, one)));
    map.add(tops);
    // braziers on floor tiles that have a wall just north of them, spaced out by a hash
    const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
    const taken = [];
    for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) {
      if (at(x, y) !== 0 || at(x, y - 1) !== 1 || at(x - 1, y) !== 0 || at(x + 1, y) !== 0 || hash(x, y) > 0.22) continue;
      const px = (x + 0.5) * ts, pz = (y + 0.35) * ts;
      if (taken.some(([a, b]) => Math.hypot(a - px, b - pz) < ts * 9)) continue;
      taken.push([px, pz]);
      const g = new T.Group(); g.position.set(px, 0, pz); g.scale.setScalar(K * 0.75);
      const st = new T.Mesh(stand, iron); st.position.y = 6; st.castShadow = true;
      const bw = new T.Mesh(bowlG, iron); bw.position.y = 13.5;
      const co = new T.Mesh(coalG, coalM); co.rotation.x = -Math.PI / 2; co.position.y = 13.4;
      g.add(st, bw, co);
      const flames = [];
      for (let f = 0; f < 3; f++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: fireTex, color: new T.Color(2.2, 1.6, 1.2), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); sp.position.set((f - 1) * 1.2, 18, 0); g.add(sp); flames.push(sp); }
      map.add(g); fires.push({ x: px, z: pz, y: 22 * K * 0.75, flames, ph: x * 0.37 + y * 0.11 });
    }
  }

  function heroFor(p) {
    let e = heroes.get(p.pid);
    if (e && e.cls === p.cls) return e;
    if (e) { e.h.dispose(); scene.remove(e.light); }
    const h = new Hero3D(A);
    h.build({ ...(CLASS_LOOK[p.cls] ?? CLASS_LOOK.ashknight), ...(p.look ?? {}) });
    h.group.scale.setScalar(HERO_K);
    h.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    scene.add(h.group);
    const light = new T.PointLight(0xffb070, 0, 200, 1.5); scene.add(light);
    e = { h, cls: p.cls, light };
    heroes.set(p.pid, e);
    return e;
  }

  let lastW = 0, lastH = 0, lastR = 0, time = 0;
  const api = {
    canvas,
    S,
    debug: () => ({ cam, heroes, T }),
    get ready() { load(); return !!A; },
    get failed() { return failed; },
    setMap,
    hide() { canvas.style.display = "none"; },
    /**
     * Draw one frame. view: { sx, sy (2D camera top-left, world units), W, H (view in world units, unsquashed),
     * pix (device px per world unit), pxW, pxH (device pixels), dpr }. players: [{ pid, cls, x, y, fx, fy, moving, hidden, me, look? }].
     */
    render(view, players, dt) {
      if (!A) return;
      time += dt;
      canvas.style.display = "block";
      const pr = Math.min(view.dpr, 1.5);
      if (view.pxW !== lastW || view.pxH !== lastH || pr !== lastR) {
        lastW = view.pxW; lastH = view.pxH; lastR = pr;
        R.setPixelRatio(pr); R.setSize(view.pxW / view.dpr, view.pxH / view.dpr, false);
        composer.setPixelRatio(pr); composer.setSize(view.pxW / view.dpr, view.pxH / view.dpr);
        bloom.resolution.set(view.pxW / view.dpr / 2, view.pxH / view.dpr / 2);
      }
      const cx = view.sx + view.W / 2, cz = view.sy + view.H / (2 * S);
      // distance that makes one world unit `pix` device pixels at the screen centre
      const d = view.pxH / (2 * view.pix * Math.tan((FOV * Math.PI) / 360));
      cam.aspect = view.pxW / view.pxH; cam.near = d * 0.3; cam.far = d * 3; cam.updateProjectionMatrix();
      cam.position.set(cx, d * S, cz + d * C); cam.lookAt(cx, 0, cz);
      scene.fog.near = d * 0.95; scene.fog.far = d * 1.7;
      moon.position.set(cx - 260, 900, cz + 300); moon.target.position.set(cx, 0, cz);
      // firelight: flicker, and the nearest braziers get the real lights
      for (const f of fires) {
        f.fl = 0.8 + 0.12 * Math.sin(time * 13 + f.ph) + 0.08 * Math.sin(time * 29 + f.ph * 3);
        f.flames.forEach((sp, k) => { sp.scale.set(5 + k, (10 + 2 * Math.sin(time * 9 + k * 2 + f.ph)) * f.fl, 1); sp.material.rotation = 0.08 * Math.sin(time * 7 + k); });
        f.dd = Math.hypot(f.x - cx, f.z - cz);
      }
      const near = fires.slice().sort((a, b) => a.dd - b.dd);
      fireLights.forEach((L, i) => { const f = near[i]; if (!f || f.dd > d * 1.2) { L.intensity = 0; return; } L.position.set(f.x, f.y, f.z + 6); L.intensity = 2.6e4 * f.fl; });
      const mine = players.find((p) => p.me) ?? players[0];
      if (mine) fadeU.uHero.value.set(mine.x, 0, mine.y);
      const seen = new Set();
      for (const p of players) {
        const e = heroFor(p); seen.add(p.pid);
        const g = e.h.group; g.visible = !p.hidden; e.light.visible = !p.hidden;
        if (p.hidden) continue;
        g.position.set(p.x, 0, p.y);
        if (p.fx || p.fy) { const want = Math.atan2(p.fx, p.fy); let dd = want - g.rotation.y; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); g.rotation.y += dd * Math.min(1, dt * 14); }
        e.h.setAnim(p.moving ? "run" : "idle", 0.2);
        e.h.update(dt);
        e.light.position.set(p.x, 75, p.y + 40); e.light.intensity = p.me ? 2.6e3 : 1.6e3;
      }
      for (const [pid, e] of heroes) if (!seen.has(pid)) { e.h.dispose(); scene.remove(e.light); heroes.delete(pid); }
      composer.render();
    },
  };
  window.__v3d = api;
  return api;
}
