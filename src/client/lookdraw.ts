// Character builder portrait: a head-and-shoulders bust drawn in code from a Look. A stand-in until the
// painted hero-part layers land (see DECISIONS.md); the layer order is the same so it can be swapped.
// turn: -1 (facing left) .. 0 (front) .. 1 (facing right). Visual only.
import { Look, lookColor, lookOpt, slider } from "../sim/look";

const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16), f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
const BODY_W: Record<string, number> = { slim: 0.82, average: 1, athletic: 1.08, broad: 1.22, stout: 1.3 };
const HEIGHT_NECK: Record<string, number> = { short: -3, medium: 0, tall: 3 };
// head outline: half-widths at brow, cheek, jaw, chin and the head's half-height
const HEAD: Record<string, { brow: number; cheek: number; jaw: number; chin: number; hh: number }> = {
  oval: { brow: 19, cheek: 20, jaw: 15, chin: 6, hh: 26 },
  round: { brow: 21, cheek: 23, jaw: 19, chin: 9, hh: 24 },
  square: { brow: 21, cheek: 22, jaw: 21, chin: 11, hh: 25 },
  long: { brow: 17, cheek: 18, jaw: 14, chin: 7, hh: 29 },
  heart: { brow: 22, cheek: 21, jaw: 13, chin: 4, hh: 25 },
  angular: { brow: 20, cheek: 22, jaw: 18, chin: 5, hh: 26 },
};
// face presets: eye size and tilt, brow lift and tilt, mouth curve, cheek/age lines
const FACE: Record<string, { eye: number; tilt: number; brow: number; btilt: number; mouth: number; lines: number; hollow: boolean }> = {
  stern: { eye: 1, tilt: 0, brow: -1, btilt: 0.15, mouth: 0, lines: 0, hollow: false },
  gentle: { eye: 1.15, tilt: -0.05, brow: 1, btilt: -0.1, mouth: 1.2, lines: 0, hollow: false },
  sharp: { eye: 0.8, tilt: 0.2, brow: 0, btilt: 0.25, mouth: 0.3, lines: 0, hollow: false },
  weathered: { eye: 0.9, tilt: 0, brow: -0.5, btilt: 0, mouth: -0.3, lines: 2, hollow: false },
  youthful: { eye: 1.3, tilt: 0, brow: 1.5, btilt: -0.05, mouth: 0.8, lines: 0, hollow: false },
  hollow: { eye: 1, tilt: 0, brow: 0, btilt: 0.05, mouth: -0.4, lines: 1, hollow: true },
  proud: { eye: 0.95, tilt: 0.08, brow: 0.5, btilt: 0.1, mouth: 0.4, lines: 0, hollow: false },
  grim: { eye: 0.9, tilt: 0.1, brow: -1.5, btilt: 0.3, mouth: -1.2, lines: 1, hollow: true },
};

/** Draws the bust centred on (cx, cy) = middle of the face. s = scale (1 = head about 50px tall). */
export function drawPortrait(g: CanvasRenderingContext2D, l: Look, cx: number, cy: number, s: number, turn: number, t: number, outfit = "#3b2d3a") {
  const skin = lookColor(l, "skin"), hair = lookColor(l, "hairColor"), ink = lookColor(l, "markColor");
  const S = (id: string) => slider(l, id);
  // presets, then the fine-tune sliders on top
  const H0 = HEAD[l.head] ?? HEAD.oval, F0 = FACE[l.face] ?? FACE.stern;
  const fem = l.sex === "female";
  // a female base: softer, narrower jaw and chin, slightly fuller lips and larger eyes, narrower shoulders
  const H = { brow: H0.brow * (1 + S("forehead") * 0.06), cheek: H0.cheek * (1 + S("cheekbones") * 0.1) * (fem ? 0.96 : 1), jaw: H0.jaw * (1 + S("jawWidth") * 0.22) * (fem ? 0.84 : 1), chin: Math.max(2, H0.chin * (1 + S("jawWidth") * 0.4) * (fem ? 0.75 : 1)), hh: H0.hh * (1 + S("chin") * 0.08) * (fem ? 0.96 : 1) };
  const age = S("age");
  const F = { ...F0, eye: F0.eye * (1 + S("eyeSize") * 0.25) * (fem ? 1.1 : 1), tilt: F0.tilt + S("eyeTilt") * 0.25, brow: F0.brow + S("browHeight") * 2, lines: Math.max(0, Math.round(F0.lines + age * 2.5)) };
  const bw = (BODY_W[l.body] ?? 1) * (1 + S("shoulders") * 0.15 + S("weight") * 0.1 + S("muscle") * 0.06) * (fem ? 0.86 : 1);
  const neck = (HEIGHT_NECK[l.height] ?? 0) + S("height") * 3;
  const breathe = Math.sin(t * 1.6) * 0.6;
  const fx = turn * 7; // features slide toward the side the hero faces
  const near = (side: number) => 1 - Math.max(0, -side * turn) * 0.4; // far-side features shrink
  const hs = 1 + S("headSize") * 0.1;
  g.save(); g.translate(cx, cy + breathe * 0.3); g.scale(s, s); g.lineCap = "round"; g.lineJoin = "round";

  // 1. hair (back)
  const longBack = ["shoulder", "long", "braid", "locs", "curls"].includes(l.hair);
  if (longBack) {
    g.fillStyle = shade(hair, -0.25);
    const len = l.hair === "shoulder" || l.hair === "curls" ? 30 : 48;
    g.beginPath(); g.moveTo(-H.brow - 4, -H.hh * 0.3);
    g.quadraticCurveTo(-H.cheek - 9, len * 0.6, -H.cheek + 2, len); g.lineTo(H.cheek - 2, len);
    g.quadraticCurveTo(H.cheek + 9, len * 0.6, H.brow + 4, -H.hh * 0.3); g.closePath(); g.fill();
  }
  if (l.hair === "ponytail") { g.fillStyle = shade(hair, -0.2); g.beginPath(); g.ellipse(-turn * 18, -H.hh * 0.5, 6, 20, turn * 0.6, 0, Math.PI * 2); g.fill(); }

  // 2. body: shoulders and neck
  const sw = 34 * bw, bodyTop = H.hh + 8 + neck;
  g.fillStyle = skin; g.fillRect(-7 * bw ** 0.5, H.hh * 0.6, 14 * bw ** 0.5, bodyTop - H.hh * 0.6 + 4);
  g.fillStyle = shade(skin, -0.25); g.fillRect(-7 * bw ** 0.5, H.hh * 0.6 + 2, 14 * bw ** 0.5, 4);
  const og = g.createLinearGradient(0, bodyTop, 0, bodyTop + 40); og.addColorStop(0, shade(outfit, 0.15)); og.addColorStop(1, shade(outfit, -0.35));
  g.fillStyle = og; g.beginPath(); g.moveTo(-10, bodyTop - 2);
  g.quadraticCurveTo(-sw, bodyTop, -sw - (l.body === "stout" ? 6 : 0), bodyTop + 42); g.lineTo(sw + (l.body === "stout" ? 6 : 0), bodyTop + 42);
  g.quadraticCurveTo(sw, bodyTop, 10, bodyTop - 2); g.closePath(); g.fill();
  g.strokeStyle = shade(outfit, -0.5); g.lineWidth = 1.5; g.beginPath(); g.moveTo(-8, bodyTop); g.lineTo(0, bodyTop + 10); g.lineTo(8, bodyTop); g.stroke();
  // bust: soft rounded shading under the cloth (kept within a natural range)
  const bust = Math.max(0, Math.min(1, (fem ? 0.55 : 0) + S("bust") * 0.45));
  if (bust > 0.05) for (const side of [-1, 1]) {
    const bx = side * 11 * bw, by = bodyTop + 20, rr = 7 + bust * 4;
    const bg = g.createRadialGradient(bx - side * 2, by - 3, 1, bx, by, rr);
    bg.addColorStop(0, `rgba(255,255,255,${0.1 * bust})`); bg.addColorStop(0.7, "rgba(255,255,255,0)"); bg.addColorStop(1, `rgba(0,0,0,${0.22 * bust})`);
    g.fillStyle = bg; g.beginPath(); g.ellipse(bx, by, rr, rr * 0.85, 0, 0, Math.PI * 2); g.fill();
  }

  // 3. head (head size scales everything above the neck)
  g.save(); g.scale(hs, hs);
  const headPath = () => {
    g.beginPath(); g.moveTo(0, -H.hh);
    g.bezierCurveTo(H.brow * 0.7, -H.hh, H.brow, -H.hh * 0.6, H.brow, -H.hh * 0.25);
    g.bezierCurveTo(H.cheek, 0, H.cheek, H.hh * 0.2, H.jaw, H.hh * 0.55);
    g.bezierCurveTo(H.jaw * 0.7, H.hh * 0.85, H.chin, H.hh, 0, H.hh);
    g.bezierCurveTo(-H.chin, H.hh, -H.jaw * 0.7, H.hh * 0.85, -H.jaw, H.hh * 0.55);
    g.bezierCurveTo(-H.cheek, H.hh * 0.2, -H.cheek, 0, -H.brow, -H.hh * 0.25);
    g.bezierCurveTo(-H.brow, -H.hh * 0.6, -H.brow * 0.7, -H.hh, 0, -H.hh); g.closePath();
  };
  // ears (the far one hides behind the head when turned)
  for (const side of [-1, 1]) {
    if (side * turn < -0.55) continue;
    g.fillStyle = shade(skin, -0.1); g.beginPath(); const es = 1 + S("earSize") * 0.3, ep = Math.max(0, S("earPoint"));
    g.ellipse(side * (H.cheek - 1) - turn * 3, 0, 4 * near(side) * es, 7 * es, 0, 0, Math.PI * 2); g.fill();
    if (ep > 0) { g.beginPath(); g.moveTo(side * (H.cheek + 1) - turn * 3, -4 * es); g.lineTo(side * (H.cheek + 3 + ep * 7) - turn * 3, -9 * es - ep * 6); g.lineTo(side * (H.cheek - 1) - turn * 3, -6 * es); g.fill(); }
  }
  const sg = g.createRadialGradient(fx * 0.6 - 4, -6, 4, 0, 0, H.hh * 1.2);
  sg.addColorStop(0, shade(skin, 0.12)); sg.addColorStop(0.7, skin); sg.addColorStop(1, shade(skin, -0.3));
  headPath(); g.fillStyle = sg; g.fill();
  g.save(); headPath(); g.clip();
  if (F.hollow) { g.fillStyle = "rgba(0,0,0,0.13)"; for (const side of [-1, 1]) { g.beginPath(); g.ellipse(side * H.cheek * 0.6 + fx, H.hh * 0.3, 5 * near(side), 9, 0, 0, Math.PI * 2); g.fill(); } }
  // turning: shadow on the side away from the viewer
  if (Math.abs(turn) > 0.05) { const tg = g.createLinearGradient(-turn * H.cheek, 0, turn * H.cheek * 0.2, 0); tg.addColorStop(0, `rgba(0,0,0,${0.3 * Math.abs(turn)})`); tg.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = tg; g.fillRect(-40, -40, 80, 80); }

  // 4. face: eyes, brows, nose, mouth, lines, marks
  const eyeY = -3, eyeX = 8.5 * (1 + S("eyeSpacing") * 0.15);
  for (const side of [-1, 1]) {
    const k = near(side), ex = side * eyeX * (1 - Math.abs(turn) * 0.15) + fx, er = 3.4 * F.eye * k;
    const col = lookColor(l, side < 0 ? "eyes" : "eyes2"), glow = lookOpt("eyes", side < 0 ? l.eyes : l.eyes2)?.glow;
    const blink = (t % 4.2) < 0.12 ? 0.15 : 1;
    g.save(); g.translate(ex, eyeY); g.rotate(-side * F.tilt); g.scale(1, blink);
    if (S("eyeDepth") > 0) { g.fillStyle = `rgba(0,0,0,${0.18 * S("eyeDepth")})`; g.beginPath(); g.ellipse(0, -1, er * 2, er * 1.4, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = "#f4efe6"; g.beginPath(); g.ellipse(0, 0, er * 1.5, er * 0.95, 0, 0, Math.PI * 2); g.fill();
    if (glow) { g.shadowColor = col; g.shadowBlur = 8; }
    g.fillStyle = col; g.beginPath(); g.arc(turn * 1.2, 0, er * 0.8, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0;
    g.fillStyle = glow ? "#ffffff" : "#120a10"; g.beginPath(); g.arc(turn * 1.2, 0, er * 0.35, 0, Math.PI * 2); g.fill();
    g.strokeStyle = shade(skin, -0.5); g.lineWidth = 1.1; g.beginPath(); g.ellipse(0, 0, er * 1.5, er * 0.95, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
    g.restore();
    // brows
    if (l.brows !== "none") {
      const by = eyeY - 6 - F.brow, bw2 = 6 * k, th = (l.brows === "thick" ? 2.6 : l.brows === "straight" ? 1.6 : 1.9) * (fem ? 0.8 : 1);
      g.strokeStyle = shade(hair, -0.1); g.lineWidth = th;
      g.beginPath();
      const inner = ex - side * bw2, outer = ex + side * bw2, tilt = F.btilt * 6 + (l.brows === "angled" ? 2 : 0);
      g.moveTo(inner, by + tilt * 0.5);
      if (l.brows === "arched") g.quadraticCurveTo(ex, by - 3.5, outer, by + 1); else g.lineTo(outer, by - tilt * 0.5);
      g.stroke();
      if (l.brows === "split" && side < 0) { g.strokeStyle = skin; g.lineWidth = 1.4; g.beginPath(); g.moveTo(ex - 1, by - 3); g.lineTo(ex + 1, by + 3); g.stroke(); }
    }
  }
  // nose
  g.strokeStyle = shade(skin, -0.35); g.lineWidth = 1.3;
  const nl = 10 + S("noseLength") * 3, nw = 3 * (1 + S("noseWidth") * 0.5), nb = S("noseBridge") * 2.5;
  g.beginPath(); g.moveTo(fx * 1.1 + turn * 2, eyeY + 2); g.quadraticCurveTo(fx * 1.3 + turn * 4 + nb, nl * 0.8, fx * 1.1 + turn * 1.5, nl); g.lineTo(fx * 1.1 - nw + turn * 2, nl + 0.5); g.stroke();
  // mouth
  const my = 16 + (H.hh - 25) * 0.4 + S("noseLength") * 1.5, mw = 6.5 * (1 + S("mouthWidth") * 0.3) * (1 - Math.abs(turn) * 0.25);
  g.strokeStyle = shade(skin, -0.45); g.lineWidth = 1.6 * (1 + S("lips") * 0.6) * (fem ? 1.25 : 1);
  g.beginPath(); g.moveTo(fx - mw, my - F.mouth); g.quadraticCurveTo(fx, my + F.mouth * 1.5, fx + mw, my - F.mouth); g.stroke();
  // age lines
  g.strokeStyle = shade(skin, -0.22); g.lineWidth = 0.9;
  for (let i = 0; i < F.lines; i++) { g.beginPath(); g.moveTo(fx - 7, -H.hh * 0.55 + i * 3); g.quadraticCurveTo(fx, -H.hh * 0.6 + i * 3, fx + 7, -H.hh * 0.55 + i * 3); g.stroke(); }
  if (F.lines) for (const side of [-1, 1]) { g.beginPath(); g.moveTo(fx + side * 5, 9); g.quadraticCurveTo(fx + side * 9, 13, fx + side * 8, 18); g.stroke(); }
  for (const m of l.marks) drawMark(g, m, fx, turn, skin, ink, H, t);
  g.restore(); // unclip

  // 5. facial hair
  drawBeard(g, l.beard, hair, H, fx, my, turn);

  // 6. hair (front)
  drawHairFront(g, l.hair, hair, H, turn, t);
  g.restore(); g.restore();
}

function drawMark(g: CanvasRenderingContext2D, m: string, fx: number, turn: number, skin: string, ink: string, H: { cheek: number; hh: number }, t: number) {
  const scar = shade(skin, 0.3), scarDk = shade(skin, -0.3);
  const line = (pts: number[], col: string, w: number) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); };
  switch (m) {
    case "scar-eye": line([fx + 6, -14, fx + 9, -4, fx + 12, 6], scarDk, 2.2); line([fx + 6, -14, fx + 9, -4, fx + 12, 6], scar, 1); break;
    case "scar-cheek": line([fx - 15, 2, fx - 9, 9], scarDk, 2); line([fx - 15, 2, fx - 9, 9], scar, 0.9); line([fx - 14, 7, fx - 11, 4], scar, 0.8); break;
    case "scar-lip": line([fx + 2, 13, fx + 3, 20], scarDk, 1.6); line([fx + 2, 13, fx + 3, 20], scar, 0.7); break;
    case "burn": { g.fillStyle = "rgba(150,50,40,0.35)"; g.beginPath(); g.ellipse(fx + 13 + turn * 2, 6, 7, 9, 0.3, 0, Math.PI * 2); g.fill(); g.fillStyle = "rgba(255,210,190,0.25)"; g.beginPath(); g.ellipse(fx + 12, 4, 3, 4, 0.3, 0, Math.PI * 2); g.fill(); break; }
    case "freckles": { g.fillStyle = shade(skin, -0.28); const pts = [[-10, 4], [-7, 6], [-12, 7], [-8, 2], [10, 4], [7, 6], [12, 7], [8, 2], [-2, 3], [2, 3]]; for (const [x, y] of pts) { g.beginPath(); g.arc(fx + x, y, 0.8, 0, Math.PI * 2); g.fill(); } break; }
    case "warpaint": for (const side of [-1, 1]) for (let i = 0; i < 3; i++) line([fx + side * (5 + i * 3), 1, fx + side * (6 + i * 3), 9], ink, 1.6); break;
    case "rune-brow": line([fx, -19, fx, -12], ink, 1.4); line([fx - 3, -17, fx, -15, fx + 3, -17], ink, 1.2); break;
    case "tribal-cheek": g.strokeStyle = ink; g.lineWidth = 1.3; g.beginPath(); g.arc(fx - 13, 7, 4, -1.2, 2); g.stroke(); g.beginPath(); g.arc(fx - 13, 7, 1.5, 0, Math.PI * 2); g.stroke(); break;
    case "chin-lines": for (const x of [-4, 0, 4]) line([fx + x, H.hh - 8, fx + x, H.hh - 1], ink, 1.3); break;
    case "rift-veins": { g.shadowColor = ink; g.shadowBlur = 4 + 2 * Math.sin(t * 3); line([fx - 18, -6, fx - 13, -2, fx - 15, 4, fx - 11, 9], ink, 1); line([fx - 13, -2, fx - 9, -4], ink, 0.8); g.shadowBlur = 0; break; }
  }
}

function drawBeard(g: CanvasRenderingContext2D, b: string, hair: string, H: { cheek: number; jaw: number; chin: number; hh: number }, fx: number, my: number, turn: number) {
  if (b === "none") return;
  g.fillStyle = hair; g.strokeStyle = hair;
  const stache = () => { g.beginPath(); g.moveTo(fx - 8, my - 1); g.quadraticCurveTo(fx, my - 6, fx + 8, my - 1); g.quadraticCurveTo(fx, my - 3, fx - 8, my - 1); g.fill(); };
  if (b === "stubble") { g.fillStyle = "rgba(40,30,30,0.22)"; g.beginPath(); g.moveTo(-H.jaw, H.hh * 0.35); g.quadraticCurveTo(0, H.hh * 1.25, H.jaw, H.hh * 0.35); g.quadraticCurveTo(0, H.hh * 0.6, -H.jaw, H.hh * 0.35); g.fill(); return; }
  if (b === "moustache") { stache(); return; }
  if (b === "goatee") { stache(); g.beginPath(); g.moveTo(fx - 4, my + 3); g.quadraticCurveTo(fx, H.hh + 6, fx + 4, my + 3); g.fill(); return; }
  if (b === "mutton") { for (const side of [-1, 1]) { g.beginPath(); g.moveTo(side * H.cheek, -2); g.quadraticCurveTo(side * (H.cheek + 1), H.hh * 0.5, side * (H.jaw - 6) + fx * 0.3, H.hh * 0.6); g.lineTo(side * (H.cheek - 6), 0); g.fill(); } stache(); return; }
  const len = b === "short" ? 6 : b === "full" ? 14 : 18;
  g.beginPath(); g.moveTo(-H.cheek + 1, 0);
  g.quadraticCurveTo(-H.jaw - 1, H.hh * 0.7, fx * 0.5 - 6, H.hh + len);
  g.quadraticCurveTo(fx * 0.5, H.hh + len + 3, fx * 0.5 + 6, H.hh + len);
  g.quadraticCurveTo(H.jaw + 1, H.hh * 0.7, H.cheek - 1, 0);
  g.lineTo(H.cheek - 4, 2); g.quadraticCurveTo(fx + 8, my + 3, fx, my + 3); g.quadraticCurveTo(fx - 8, my + 3, -H.cheek + 4, 2); g.closePath(); g.fill();
  stache();
  if (b === "braided") { g.fillStyle = shade(hair, -0.3); for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(fx * 0.5, H.hh + len + 4 + i * 5, 3, 2.6, 0, 0, Math.PI * 2); g.fill(); } g.fillStyle = "#c9a23a"; g.fillRect(fx * 0.5 - 3, H.hh + len + 18, 6, 2); }
  g.strokeStyle = shade(hair, -0.3); g.lineWidth = 0.7;
  for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(fx + i * 5, my + 5); g.lineTo(fx * 0.5 + i * 3, H.hh + len - 3); g.stroke(); }
  void turn;
}

function drawHairFront(g: CanvasRenderingContext2D, h: string, hair: string, H: { brow: number; cheek: number; hh: number }, turn: number, t: number) {
  if (h === "bald") { g.fillStyle = "rgba(255,255,255,0.18)"; g.beginPath(); g.ellipse(-5 + turn * 4, -H.hh * 0.75, 6, 3, -0.3, 0, Math.PI * 2); g.fill(); return; }
  const hg = g.createLinearGradient(0, -H.hh - 6, 0, -H.hh * 0.2); hg.addColorStop(0, shade(hair, 0.18)); hg.addColorStop(1, hair);
  g.fillStyle = h === "shaved" ? "rgba(30,24,24,0.3)" : hg;
  const cap = (lift: number, fringe: number) => {
    g.beginPath(); g.moveTo(-H.brow - 1, -H.hh * 0.15);
    g.bezierCurveTo(-H.brow - 2, -H.hh - lift, H.brow + 2, -H.hh - lift, H.brow + 1, -H.hh * 0.15);
    g.quadraticCurveTo(H.brow * 0.5 + turn * 5, -H.hh * 0.55 + fringe, turn * 6, -H.hh * 0.6 + fringe);
    g.quadraticCurveTo(-H.brow * 0.5 + turn * 5, -H.hh * 0.5 + fringe, -H.brow - 1, -H.hh * 0.15); g.closePath(); g.fill();
  };
  switch (h) {
    case "shaved": cap(1, -2); break;
    case "cropped": cap(4, 0); break;
    case "swept": cap(7, 2); g.beginPath(); g.moveTo(-H.brow, -H.hh * 0.4); g.quadraticCurveTo(-H.brow * 0.2, -H.hh * 0.9, H.brow + 3, -H.hh * 0.55); g.quadraticCurveTo(0, -H.hh * 0.55, -H.brow, -H.hh * 0.4); g.fill(); break;
    case "shoulder": case "long": case "locs":
      cap(6, 4);
      for (const side of [-1, 1]) { if (side * turn < -0.6) continue; g.beginPath(); g.moveTo(side * H.brow, -H.hh * 0.4); g.quadraticCurveTo(side * (H.cheek + 4), 4, side * (H.cheek + 1), h === "shoulder" ? 26 : 44); g.lineTo(side * (H.cheek - 4), h === "shoulder" ? 24 : 40); g.quadraticCurveTo(side * (H.cheek - 1), 0, side * (H.brow - 4), -H.hh * 0.45); g.fill(); }
      if (h === "locs") { g.strokeStyle = shade(hair, -0.35); g.lineWidth = 1; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 5, -H.hh * 0.9); g.lineTo(i * 5 + (i < 0 ? -3 : 3), -H.hh * 0.5); g.stroke(); } }
      break;
    case "braid":
      cap(5, 3);
      g.fillStyle = shade(hair, -0.1); for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(H.cheek + 1 - turn * 3, 2 + i * 7, 4, 4, 0, 0, Math.PI * 2); g.fill(); }
      break;
    case "ponytail": cap(4, 1); g.fillStyle = "#c9a23a"; g.fillRect(-turn * 14 - 2, -H.hh - 2, 4, 3); break;
    case "topknot": cap(3, 0); g.beginPath(); g.ellipse(turn * 3, -H.hh - 8, 7, 6, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = "#c9a23a"; g.fillRect(turn * 3 - 5, -H.hh - 3, 10, 2); break;
    case "mohawk": {
      g.fillStyle = "rgba(30,24,24,0.25)"; cap(1, -2); g.fillStyle = hg;
      const mx = turn * 5;
      g.beginPath(); g.moveTo(mx - 5, -H.hh * 0.55);
      g.bezierCurveTo(mx - 8, -H.hh - 10, mx - 2, -H.hh - 16, mx + 3, -H.hh - 15);
      g.bezierCurveTo(mx + 1, -H.hh - 8, mx + 6, -H.hh - 4, mx + 5, -H.hh * 0.55); g.closePath(); g.fill();
      g.strokeStyle = shade(hair, -0.3); g.lineWidth = 0.8; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(mx - 2 + i * 2, -H.hh * 0.6); g.lineTo(mx - 3 + i * 2.5, -H.hh - 8 - i * 2); g.stroke(); }
      break;
    }
    case "curls": {
      for (let i = 0; i < 16; i++) { const a = Math.PI * (1.05 + i / 15 * 0.9), r = H.hh * 0.95; g.beginPath(); g.arc(Math.cos(a) * (H.brow + 3), Math.sin(a) * r - 2 + Math.sin(t * 1.3 + i) * 0.3, 6, 0, Math.PI * 2); g.fill(); }
      for (const side of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(side * (H.cheek + 1), -4 + i * 8, 5, 0, Math.PI * 2); g.fill(); }
      break;
    }
  }
}
