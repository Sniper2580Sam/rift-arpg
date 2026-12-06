// Dynamic lighting: the scene is darkened by an ambient layer, and lights (heroes, fire, magic, loot)
// cut soft holes in it. The layer is drawn at low resolution and stretched, so it stays cheap on phones.
import { glow } from "./paint";

type L = { x: number; y: number; r: number; a: number; color?: string };
const CELL = 3; // world units per light-layer pixel

export class Lights {
  private c = document.createElement("canvas");
  private g = this.c.getContext("2d")!;
  private list: L[] = [];
  private hole: HTMLCanvasElement;
  constructor() {
    this.hole = document.createElement("canvas"); this.hole.width = this.hole.height = 64;
    const h = this.hole.getContext("2d")!, gr = h.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(0.45, "rgba(0,0,0,0.75)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    h.fillStyle = gr; h.fillRect(0, 0, 64, 64);
  }
  clear() { this.list.length = 0; }
  /** A light at world (x, y) with radius r, strength a (0..1), and an optional colour glow. */
  add(x: number, y: number, r: number, a = 1, color?: string) { if (this.list.length < 160) this.list.push({ x, y, r, a, color }); }
  /**
   * Darken the view rectangle (world units, top-left sx, sy, size W x H) by `ambient` (0..1) in `tint`,
   * minus the lights, then add the coloured glows. Call in world space (after the camera translate).
   */
  render(g: CanvasRenderingContext2D, sx: number, sy: number, W: number, H: number, ambient: number, tint = "#0a0614") {
    if (ambient > 0.01) {
      const cw = Math.ceil(W / CELL) + 2, ch = Math.ceil(H / CELL) + 2;
      if (this.c.width !== cw || this.c.height !== ch) { this.c.width = cw; this.c.height = ch; }
      const l = this.g;
      l.globalCompositeOperation = "source-over"; l.globalAlpha = 1;
      l.clearRect(0, 0, cw, ch);
      l.fillStyle = tint; l.globalAlpha = ambient; l.fillRect(0, 0, cw, ch);
      l.globalCompositeOperation = "destination-out";
      for (const q of this.list) {
        const x = (q.x - sx) / CELL, y = (q.y - sy) / CELL, r = q.r / CELL;
        if (x + r < 0 || y + r < 0 || x - r > cw || y - r > ch) continue;
        l.globalAlpha = Math.min(1, q.a);
        l.drawImage(this.hole, x - r, y - r, r * 2, r * 2);
      }
      l.globalCompositeOperation = "source-over"; l.globalAlpha = 1;
      const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true;
      g.drawImage(this.c, sx, sy, cw * CELL, ch * CELL);
      g.imageSmoothingEnabled = sm;
    }
    for (const q of this.list) if (q.color) glow(g, q.x, q.y, q.r * 0.7, q.color, 0.22 * q.a);
  }
}
