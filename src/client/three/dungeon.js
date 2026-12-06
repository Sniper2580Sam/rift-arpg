// An in-game look test: a dark crypt room at the ARPG camera (flagstones, walls, pillars, braziers with flickering fire).
// Units are decimetres like the hero (a hero is ~17 tall).
import * as T from "three";

/** Stone with flagstone/brick slabs, grout, grime and a bump, in world space (k = world units per decimetre). */
export function stoneMaterial(kind, k = 1, tint) {
  const m = new T.MeshStandardMaterial({ color: tint ?? (kind === "floor" ? 0x3e3a36 : 0x3a3638), roughness: 0.92 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\n#ifdef USE_INSTANCING\nvW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vW;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return n2(p) * 0.5 + n2(p * 2.1) * 0.25 + n2(p * 4.3) * 0.15 + n2(p * 9.0) * 0.1; }
// flagstones: offset rows of slabs; returns (grout mask, slab id)
vec2 slabs(vec2 p, vec2 size){ float row = floor(p.y / size.y); p.x += h2(vec2(row, 3.0)) * size.x; vec2 c = floor(p / size), f = fract(p / size) * size;
  float e = min(min(f.x, size.x - f.x), min(f.y, size.y - f.y)); return vec2(smoothstep(0.1, 0.45, e + (n2(p * 1.5) - 0.5) * 0.25), h2(c)); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 uvp = ${kind === "floor" ? "vW.xz" : "vec2(vW.x + vW.z, vW.y)"} / ${k.toFixed(3)};
        vec2 s = slabs(uvp, ${kind === "floor" ? "vec2(9.0, 6.5)" : "vec2(9.0, 5.0)"});
        float d = fbm(uvp * 0.35), grime = fbm(uvp * 0.08 + 7.0);
        diffuseColor.rgb *= (0.55 + 0.45 * s.y + 0.35 * d) * mix(0.18, 1.0, s.x) * mix(0.7, 1.05, grime);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.2, 0.14), smoothstep(0.62, 0.8, grime) * 0.4);
        float slabMask = s.x;`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.98, 0.7 + 0.2 * d, slabMask);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { float e = 0.15; vec2 q = uvp; vec2 sz = ${kind === "floor" ? "vec2(9.0, 6.5)" : "vec2(9.0, 5.0)"};
          float h0 = slabs(q, sz).x * 0.6 + fbm(q * 0.9) * 0.4;
          float hx = slabs(q + vec2(e, 0.0), sz).x * 0.6 + fbm((q + vec2(e, 0.0)) * 0.9) * 0.4;
          float hy = slabs(q + vec2(0.0, e), sz).x * 0.6 + fbm((q + vec2(0.0, e)) * 0.9) * 0.4;
          vec3 bump = vec3(-(hx - h0) / e, -(hy - h0) / e, 1.0) * vec3(0.9, 0.9, 1.0);
          ${kind === "floor" ? "vec3 wn = normalize(vec3(bump.x, bump.z, bump.y));" : "vec3 wn = normalize(vec3(bump.x * 0.7, bump.y, bump.z));"}
          normal = normalize(mix(normal, normalize((viewMatrix * vec4(wn, 0.0)).xyz), 0.6)); }`);
  };
  return m;
}

export function fireTexture() {
  const c = document.createElement("canvas"); c.width = 64; c.height = 128; const g = c.getContext("2d");
  const gr = g.createRadialGradient(32, 92, 2, 32, 80, 60);
  gr.addColorStop(0, "rgba(255,250,220,1)"); gr.addColorStop(0.2, "rgba(255,200,90,0.95)"); gr.addColorStop(0.5, "rgba(255,110,30,0.6)"); gr.addColorStop(1, "rgba(120,20,0,0)");
  g.fillStyle = gr; g.beginPath(); g.moveTo(32, 4); g.bezierCurveTo(60, 60, 60, 120, 32, 124); g.bezierCurveTo(4, 120, 4, 60, 32, 4); g.fill();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

export function buildDungeon() {
  const g = new T.Group(); g.name = "dungeon";
  const floorMat = stoneMaterial("floor"), wallMat = stoneMaterial("wall");
  const floor = new T.Mesh(new T.PlaneGeometry(400, 400), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  const W = 110; // room half-size
  const wall = (x, z, w, rot) => { const m = new T.Mesh(new T.BoxGeometry(w, 60, 8), wallMat); m.position.set(x, 30, z); m.rotation.y = rot; m.castShadow = m.receiveShadow = true; g.add(m); };
  wall(0, -W, W * 2 + 8, 0); wall(-W, 0, W * 2, Math.PI / 2); wall(W, 0, W * 2, Math.PI / 2);
  // pillars with plinths and capitals
  const pil = new T.CylinderGeometry(4.5, 5, 50, 12), cap = new T.BoxGeometry(13, 3, 13);
  for (const [x, z] of [[-60, -60], [60, -60], [-60, 40], [60, 40]]) {
    const p = new T.Mesh(pil, wallMat); p.position.set(x, 25, z); p.castShadow = p.receiveShadow = true; g.add(p);
    for (const y of [1.5, 50]) { const c = new T.Mesh(cap, wallMat); c.position.set(x, y, z); c.castShadow = c.receiveShadow = true; g.add(c); }
  }
  // rubble, a sarcophagus, broken slabs
  const rub = new T.DodecahedronGeometry(1, 0), rnd = (i) => { const v = Math.sin(i * 91.7) * 4375.85; return v - Math.floor(v); };
  for (let i = 0; i < 70; i++) {
    const m = new T.Mesh(rub, wallMat), s = 0.8 + rnd(i) * 2.6, a = rnd(i + 9) * 6.28, r = 70 + rnd(i + 3) * 35;
    m.position.set(Math.cos(a) * r, s * 0.4, Math.sin(a) * r * 0.9 - 10); if (m.position.z > 60) continue;
    m.scale.set(s, s * 0.7, s * 1.2); m.rotation.set(rnd(i + 1) * 3, rnd(i + 2) * 3, 0); m.castShadow = m.receiveShadow = true; g.add(m);
  }
  const sarc = new T.Mesh(new T.BoxGeometry(26, 9, 12), wallMat); sarc.position.set(0, 4.5, -88); sarc.castShadow = sarc.receiveShadow = true; g.add(sarc);
  const lid = new T.Mesh(new T.BoxGeometry(27, 2, 13), wallMat); lid.position.set(1.5, 10, -87); lid.rotation.y = 0.12; lid.castShadow = true; g.add(lid);
  // braziers: iron bowls on stands with flickering fire and a warm light
  const iron = new T.MeshStandardMaterial({ color: 0x2a2624, metalness: 0.8, roughness: 0.5 });
  const fireTex = fireTexture(), fires = [];
  for (const [x, z] of [[-60, -46], [60, -46], [-34, 30], [34, 30], [0, -70]]) {
    const st = new T.Mesh(new T.CylinderGeometry(0.8, 1.6, 12, 8), iron); st.position.set(x, 6, z); st.castShadow = true; g.add(st);
    const bowl = new T.Mesh(new T.SphereGeometry(4, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), iron); bowl.position.set(x, 13.5, z); bowl.castShadow = true; g.add(bowl);
    const coals = new T.Mesh(new T.CircleGeometry(3.6, 16), new T.MeshBasicMaterial({ color: new T.Color(3, 0.9, 0.2) })); coals.rotation.x = -Math.PI / 2; coals.position.set(x, 13.4, z); g.add(coals);
    const flames = [];
    for (let k = 0; k < 3; k++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: fireTex, color: new T.Color(2.2, 1.6, 1.2), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); sp.scale.set(6, 11, 1); sp.position.set(x + (k - 1) * 1.2, 18, z); g.add(sp); flames.push(sp); }
    const L = new T.PointLight(0xff7a2a, 420, 80, 1.7); L.position.set(x, 22, z); L.castShadow = fires.length < 2; L.shadow.mapSize.set(512, 512); L.shadow.bias = -0.002; g.add(L);
    fires.push({ L, flames, ph: x * 0.13 + z * 0.07 });
  }
  // a cold shaft of moonlight from above
  const moon = new T.SpotLight(0x7fa0ff, 1400, 240, 0.32, 0.7, 1.2); moon.position.set(-30, 160, 20); moon.target.position.set(0, 0, -10); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); g.add(moon, moon.target);
  g.userData.update = (t) => {
    for (const f of fires) {
      const fl = 0.8 + 0.12 * Math.sin(t * 13 + f.ph) + 0.08 * Math.sin(t * 29 + f.ph * 3);
      f.L.intensity = 420 * fl;
      f.flames.forEach((s, k) => { s.scale.set(5 + k, (10 + 2 * Math.sin(t * 9 + k * 2 + f.ph)) * fl, 1); s.material.rotation = 0.08 * Math.sin(t * 7 + k); });
    }
  };
  return g;
}
