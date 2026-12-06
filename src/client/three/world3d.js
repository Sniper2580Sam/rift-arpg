// The 3D layer (test build): a WebGL canvas under the 2D game canvas. It draws the floor (the painted map as a
// texture), walls as blocks, and every hero as a 3D model. Everything else is still drawn by the 2D renderer on top.
// The camera is orthographic at a fixed pitch, so a ground point maps to the screen exactly as the 2D canvas does
// with its y axis scaled by S = sin(pitch); the 2D side applies that scale (see main.ts, view3d).
import * as T from "three";
import { Hero3D, loadHeroAssets } from "./hero3d.js";

const PITCH = 0.91; // ~52 degrees down
export const S = Math.sin(PITCH), C = Math.cos(PITCH);
/** world units (game pixels) per MakeHuman decimetre */
export const HERO_K = 3.4;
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
  try { R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); } catch { canvas.remove(); return null; }
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.1;
  const scene = new T.Scene(); scene.background = new T.Color(0x0a0614);
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 4000);
  const hemi = new T.HemisphereLight(0x9a8ab8, 0x2a1a20, 1.3); scene.add(hemi);
  const key = new T.DirectionalLight(0xffe6cc, 1.6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -260, right: 260, top: 260, bottom: -260, near: 10, far: 1200 }); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.6;
  scene.add(key, key.target);
  const rim = new T.DirectionalLight(0x8ab0ff, 1.0); rim.position.set(-300, 400, -300); scene.add(rim);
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

  /** Floor from the painted map canvas, walls as blocks in the theme's colours. */
  function setMap(tiles, w, h, ts, mapCanvas, theme) {
    const k = `${w}x${h}:${tiles.length}:${mapCanvas?.width}:${tiles.reduce((a, v, i) => (v ? a + i : a), 0)}`;
    if (k === mapKey) return; mapKey = k;
    map.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose?.(); });
    map.clear();
    const tex = new T.CanvasTexture(mapCanvas); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; tex.magFilter = T.NearestFilter;
    const floor = new T.Mesh(new T.PlaneGeometry(w * ts, h * ts), new T.MeshStandardMaterial({ map: tex, roughness: 0.92 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set((w * ts) / 2, 0, (h * ts) / 2); floor.receiveShadow = true; map.add(floor);
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 1 : tiles[y * w + x]);
    const edge = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (at(x, y) !== 1) continue;
      let near = false; for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) if (at(x + dx, y + dy) === 0) { near = true; break; }
      if (near) edge.push([x, y]);
    }
    const WH = ts * 1.4;
    const face = seeThrough(new T.MeshStandardMaterial({ color: new T.Color(theme?.wallFace ?? "#3a3040"), roughness: 0.95 }));
    const top = seeThrough(new T.MeshStandardMaterial({ color: new T.Color(theme?.wallTop ?? "#5a4a60"), roughness: 0.9 }));
    const box = new T.InstancedMesh(new T.BoxGeometry(ts, WH, ts), face, edge.length);
    const cap = new T.InstancedMesh(new T.PlaneGeometry(ts, ts), top, edge.length);
    const m = new T.Matrix4(), q = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0)), one = new T.Vector3(1, 1, 1);
    edge.forEach(([x, y], i) => {
      box.setMatrixAt(i, m.makeTranslation((x + 0.5) * ts, WH / 2, (y + 0.5) * ts));
      cap.setMatrixAt(i, m.compose(new T.Vector3((x + 0.5) * ts, WH + 0.05, (y + 0.5) * ts), q, one));
    });
    box.castShadow = box.receiveShadow = true; map.add(box, cap);
  }

  /** Walls between the camera and your hero fade out, so a hero is never hidden behind a wall. */
  const fadeU = { uHero: { value: new T.Vector3(0, 0, -1e6) } };
  function seeThrough(m) {
    m.transparent = true;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uHero = fadeU.uHero;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vW; uniform vec3 uHero;").replace("#include <dithering_fragment>", `#include <dithering_fragment>
        vec2 d = vec2((vW.x - uHero.x) / 46.0, (vW.z - uHero.z) / 60.0);
        float inFront = step(0.0, vW.z - uHero.z + 4.0);
        gl_FragColor.a *= mix(1.0, 0.22, inFront * smoothstep(1.0, 0.6, length(d)));`);
    };
    return m;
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
    const light = new T.PointLight(0xffb070, 5e3, 240, 1.5); scene.add(light);
    e = { h, cls: p.cls, light };
    heroes.set(p.pid, e);
    return e;
  }

  let lastW = 0, lastH = 0, lastR = 0;
  return {
    canvas,
    get ready() { load(); return !!A; },
    get failed() { return failed; },
    setMap,
    hide() { canvas.style.display = "none"; },
    /**
     * Draw one frame. view: { sx, sy (2D camera top-left, world units), W, H (view in world units, unsquashed),
     * pxW, pxH (device pixels), dpr }. players: [{ pid, cls, x, y, fx, fy, moving, hidden, look? }].
     */
    render(view, players, dt) {
      if (!A) return;
      canvas.style.display = "block";
      const pr = Math.min(view.dpr, 1.5);
      if (view.pxW !== lastW || view.pxH !== lastH || pr !== lastR) { lastW = view.pxW; lastH = view.pxH; lastR = pr; R.setPixelRatio(pr); R.setSize(view.pxW / view.dpr, view.pxH / view.dpr, false); }
      const cx = view.sx + view.W / 2, cz = view.sy + view.H / (2 * S);
      cam.left = -view.W / 2; cam.right = view.W / 2; cam.top = view.H / 2; cam.bottom = -view.H / 2; cam.updateProjectionMatrix();
      cam.position.set(cx, 1500 * S, cz + 1500 * C); cam.lookAt(cx, 0, cz);
      key.position.set(cx + 220, 600, cz + 380); key.target.position.set(cx, 0, cz);
      const mine = players.find((p) => p.me) ?? players[0];
      if (mine) fadeU.uHero.value.set(mine.x, 0, mine.y);
      const seen = new Set();
      for (const p of players) {
        const e = heroFor(p); seen.add(p.pid);
        const g = e.h.group; g.visible = !p.hidden; e.light.visible = !p.hidden;
        if (p.hidden) continue;
        g.position.set(p.x, 0, p.y);
        if (p.fx || p.fy) { const want = Math.atan2(p.fx, p.fy); let d = want - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); g.rotation.y += d * Math.min(1, dt * 14); }
        e.h.setAnim(p.moving ? "run" : "idle", 0.2);
        e.h.update(dt);
        e.light.position.set(p.x, 70, p.y + 30);
      }
      for (const [pid, e] of heroes) if (!seen.has(pid)) { e.h.dispose(); scene.remove(e.light); heroes.delete(pid); }
      R.render(scene, cam);
    },
  };
}
