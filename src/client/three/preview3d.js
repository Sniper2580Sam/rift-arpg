// The character builder's 3D preview: one hero on a small lit plinth, in the game's low-poly style.
// Drag to turn, "Face" frames the head. Rebuilds the model when the look changes (cheap: shared geometry).
import * as T from "three";
import { dressedHero } from "./dress3d.js";
import { wings as makeWings, pet as makePet } from "./models.js";

export function createPreview(canvas) {
  let R;
  try { R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" }); } catch { return null; }
  R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.25;
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(28, 1, 0.5, 100);
  scene.add(new T.HemisphereLight(0xcfd8ff, 0x3a2a40, 1.5));
  const key = new T.DirectionalLight(0xffe2c0, 2.4); key.position.set(5, 9, 9); scene.add(key);
  const rim = new T.DirectionalLight(0x8aa8ff, 1.4); rim.position.set(-7, 5, -6); scene.add(rim);
  const plinth = new T.Mesh(new T.CylinderGeometry(2.6, 2.9, 0.4, 24), new T.MeshStandardMaterial({ color: 0x2a2233, roughness: 0.9, flatShading: true }));
  plinth.position.y = -0.2; scene.add(plinth);
  const ring = new T.Mesh(new T.TorusGeometry(2.55, 0.05, 6, 40), new T.MeshBasicMaterial({ color: 0x7a5aff })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.02; scene.add(ring);
  const root = new T.Group(); scene.add(root);
  let hero = null, petM = null, spin = 0, drag = false, lastX = 0, resumeAt = 0, face = false, camY = 3.4, camD = 17, headY = 6, t0 = performance.now(), w = 0, h = 0;

  const size = () => {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    const nw = Math.max(2, Math.round(r.width)), nh = Math.max(2, Math.round(r.height));
    if (nw !== w || nh !== h) { w = nw; h = nh; R.setPixelRatio(dpr); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  };
  canvas.style.touchAction = "none";
  canvas.onpointerdown = (e) => { drag = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = (e) => { if (!drag) return; spin += (e.clientX - lastX) * 0.012; lastX = e.clientX; resumeAt = performance.now() + 2500; };
  canvas.onpointerup = canvas.onpointercancel = () => { drag = false; };

  return {
    /** show a hero: class, palette (heroLook3D(...).P) and the builder Look */
    set(cls, P, look, extra) {
      if (hero) root.remove(hero.g);
      if (petM) { scene.remove(petM.g); petM = null; }
      hero = dressedHero(cls, P, look); root.add(hero.g);
      const W = extra?.wings; if (W && hero.back) { const w = makeWings(W.shape, W.X, W.x, W.U); hero.back.add(w.g); hero.wingAnim = w.anim; }
      const pe = extra?.pet; if (pe) { petM = makePet(pe.kind, pe.a, pe.b, pe.eye, pe.extra); petM.g.position.set(3.6, 0, 1.4); petM.g.rotation.y = -0.5; scene.add(petM.g); }
      hero.g.updateMatrixWorld(true);
      const v = new T.Vector3(); hero.head.getWorldPosition(v); headY = v.y;
    },
    setFace(on) { face = !!on; },
    get face() { return face; },
    frame() {
      size();
      const now = performance.now(), t = (now - t0) / 1000;
      // ease the camera between full body and a face close-up
      const ty = face ? headY : 3.4, td = face ? 8.5 : 17;
      camY += (ty - camY) * 0.12; camD += (td - camD) * 0.12;
      cam.position.set(0, camY + (face ? 0.4 : 1.5), camD); cam.lookAt(0, camY, 0);
      if (!drag && now > resumeAt) spin += (Math.sin(t * 0.6) * 0.5 - spin) * 0.02;
      root.rotation.y = spin;
      hero?.anim({ t, moving: false, speed: 1, atk: 0 });
      hero?.wingAnim?.(t, false);
      petM?.anim({ t, moving: false });
      R.render(scene, cam);
    },
    dispose() { R.dispose(); R.forceContextLoss?.(); },
  };
}
