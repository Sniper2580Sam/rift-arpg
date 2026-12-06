// Painted-style drawing helpers: lit gradient fills with soft outlines, soft shadows and glows.
// Everything is drawn in code (no image assets). Coordinates are world units; the caller's transform
// scales them to device pixels, so shapes stay crisp at any zoom. Light comes from the top left.

type RGB = [number, number, number];
const rgbCache = new Map<string, RGB>();
export function rgb(c: string): RGB {
  let v = rgbCache.get(c);
  if (v) return v;
  let h = c.startsWith("#") ? c.slice(1) : "888888";
  if (h.length === 3) h = h.split("").map((x) => x + x).join("");
  v = [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
  rgbCache.set(c, v);
  return v;
}
const hex2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
const toHex = (r: number, g: number, b: number) => "#" + hex2(r) + hex2(g) + hex2(b);
const mixCache = new Map<string, string>();
/** a→b by k (0..1), as #rrggbb */
export function mix(a: string, b: string, k: number): string {
  const key = a + b + k.toFixed(3);
  let v = mixCache.get(key);
  if (!v) { if (mixCache.size > 6000) mixCache.clear(); const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b); v = toHex(r1 + (r2 - r1) * k, g1 + (g2 - g1) * k, b1 + (b2 - b1) * k); mixCache.set(key, v); }
  return v;
}
/** darker (k toward a deep violet-black, so shadows stay coloured rather than grey) */
export const dark = (c: string, k: number) => mix(c, "#10081a", k);
/** lighter (k toward a warm white) */
export const light = (c: string, k: number) => mix(c, "#fff8e8", k);
export function rgba(c: string, a: number) { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})`; }

/** Outline width in world units. Thin and coloured: a painted rim, not a pixel-art black line. */
export const OUT = 0.55;

// ---------------------------------------------------------------- flat mode (hit flash, silhouettes)
let FLAT: string | null = null;
/** While f runs, every painted fill is one flat colour (white hit-flash, ghost trails, silhouettes). */
export function flat<T>(color: string | null, f: () => T): T {
  const was = FLAT; FLAT = color;
  try { return f(); } finally { FLAT = was; }
}
export const isFlat = () => FLAT !== null;

/** Fill the current path with a light-from-top-left gradient over its box, then a darker rim. */
export function litFill(g: CanvasRenderingContext2D, base: string, x0: number, y0: number, x1: number, y1: number, rim = true, hi = 0.32, lo = 0.38, rule: CanvasFillRule = "nonzero") {
  if (FLAT) { g.fillStyle = FLAT; g.fill(rule); return; }
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, light(base, hi)); gr.addColorStop(0.45, base); gr.addColorStop(1, dark(base, lo));
  g.fillStyle = gr; g.fill(rule);
  if (rim) { g.strokeStyle = dark(base, 0.62); g.lineWidth = OUT; g.stroke(); }
}
/** Same, with a round highlight (balls, heads, gems, domes). */
export function litRound(g: CanvasRenderingContext2D, base: string, cx: number, cy: number, r: number, rim = true) {
  if (FLAT) { g.fillStyle = FLAT; g.fill(); return; }
  const gr = g.createRadialGradient(cx - r * 0.38, cy - r * 0.45, r * 0.08, cx, cy, r * 1.15);
  gr.addColorStop(0, light(base, 0.42)); gr.addColorStop(0.5, base); gr.addColorStop(1, dark(base, 0.42));
  g.fillStyle = gr; g.fill();
  if (rim) { g.strokeStyle = dark(base, 0.62); g.lineWidth = OUT; g.stroke(); }
}
export function solid(g: CanvasRenderingContext2D, c: string) { g.fillStyle = FLAT ?? c; g.fill(); }

export function ellipse(g: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, base: string, rot = 0, rim = true) {
  g.beginPath(); g.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
  litRound(g, base, cx, cy, Math.max(rx, ry), rim);
}
/** A tapered limb: round ends of radius r1 (at 1) and r2 (at 2), filled lit. */
export function capsule(g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, r1: number, r2: number, base: string, rim = true) {
  const a = Math.atan2(y2 - y1, x2 - x1), d = Math.hypot(x2 - x1, y2 - y1);
  const s = d > Math.abs(r1 - r2) ? Math.acos((r1 - r2) / d) : 0;
  g.beginPath();
  g.arc(x1, y1, r1, a + s, a - s + Math.PI * 2);
  g.arc(x2, y2, r2, a - s, a + s);
  g.closePath();
  litFill(g, base, Math.min(x1, x2) - r1, Math.min(y1, y2) - r1, Math.max(x1, x2) + r1, Math.max(y1, y2) + r1, rim);
}
/** A polygon from flat [x,y,...] points, lit over its bounding box. */
export function poly(g: CanvasRenderingContext2D, pts: number[], base: string, rim = true, hi?: number, lo?: number) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    const x = pts[i], y = pts[i + 1];
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  g.closePath();
  litFill(g, base, x0, y0, x1, y1, rim, hi, lo);
}
/** A smooth closed shape through points (quadratic midpoints): leaves, flames, cloth. */
export function blob(g: CanvasRenderingContext2D, pts: number[], base: string, rim = true) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const n = pts.length / 2;
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = i % n, b = (i + 1) % n;
    const ax = pts[a * 2], ay = pts[a * 2 + 1], bx = pts[b * 2], by = pts[b * 2 + 1];
    const mx = (ax + bx) / 2, my = (ay + by) / 2;
    if (i === 0) g.moveTo(mx, my); else g.quadraticCurveTo(ax, ay, mx, my);
    if (ax < x0) x0 = ax; if (ax > x1) x1 = ax; if (ay < y0) y0 = ay; if (ay > y1) y1 = ay;
  }
  g.closePath();
  litFill(g, base, x0, y0, x1, y1, rim);
}
/** A stroked line with a darker rim under it (straps, bow strings, staffs). */
export function stroke(g: CanvasRenderingContext2D, pts: number[], c: string, w: number, rim = true) {
  g.lineCap = "round"; g.lineJoin = "round";
  g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  if (rim && !FLAT) { g.strokeStyle = dark(c, 0.6); g.lineWidth = w + OUT * 2; g.stroke(); }
  g.strokeStyle = FLAT ?? c; g.lineWidth = w; g.stroke();
  g.lineCap = "butt"; g.lineJoin = "miter";
}
/** A thin bright highlight streak (specular glint on metal). */
export function glint(g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, a = 0.7, w = 0.5) {
  if (FLAT) return;
  g.globalAlpha *= a; g.strokeStyle = "#ffffff"; g.lineWidth = w; g.lineCap = "round";
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  g.globalAlpha /= a; g.lineCap = "butt";
}

// ---------------------------------------------------------------- cached soft sprites
function sprite(size: number, f: (g: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement("canvas"); c.width = c.height = size;
  f(c.getContext("2d")!, size);
  return c;
}
let shadowSpr: HTMLCanvasElement | null = null;
/** A soft contact shadow under feet (an ellipse that fades out at its edge). */
export function softShadow(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry = rx * 0.45, a = 1) {
  shadowSpr ??= sprite(64, (s, n) => {
    const gr = s.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    gr.addColorStop(0, "rgba(6,2,12,0.62)"); gr.addColorStop(0.55, "rgba(6,2,12,0.42)"); gr.addColorStop(1, "rgba(6,2,12,0)");
    s.fillStyle = gr; s.fillRect(0, 0, n, n);
  });
  const ga = g.globalAlpha, sm = g.imageSmoothingEnabled; g.globalAlpha = ga * a; g.imageSmoothingEnabled = true;
  g.drawImage(shadowSpr, x - rx * 1.25, y - ry * 1.25, rx * 2.5, ry * 2.5);
  g.globalAlpha = ga; g.imageSmoothingEnabled = sm;
}
const glowCache = new Map<string, HTMLCanvasElement>();
/** A soft additive glow (lights, magic, embers). r is the outer radius. */
export function glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a = 1) {
  let c = glowCache.get(color);
  if (!c) {
    c = sprite(64, (s, n) => {
      const gr = s.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
      gr.addColorStop(0, rgba(color, 0.9)); gr.addColorStop(0.25, rgba(color, 0.45)); gr.addColorStop(1, rgba(color, 0));
      s.fillStyle = gr; s.fillRect(0, 0, n, n);
    });
    glowCache.set(color, c);
  }
  const op = g.globalCompositeOperation, ga = g.globalAlpha, sm = g.imageSmoothingEnabled;
  g.globalCompositeOperation = "lighter"; g.globalAlpha = ga * a; g.imageSmoothingEnabled = true;
  g.drawImage(c, x - r, y - r, r * 2, r * 2);
  g.globalCompositeOperation = op; g.globalAlpha = ga; g.imageSmoothingEnabled = sm;
}
/** A soft round particle (an ember or spark with a bright core), cheap to draw many of. */
export function mote(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a = 1) {
  glow(g, x, y, r * 2.4, color, a * 0.8);
  const ga = g.globalAlpha; g.globalAlpha = ga * a;
  g.fillStyle = light(color, 0.55); g.beginPath(); g.arc(x, y, r * 0.55, 0, Math.PI * 2); g.fill();
  g.globalAlpha = ga;
}
