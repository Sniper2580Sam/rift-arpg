// Types for the 3D layer (plain JS module, ported from the prototype).
export const S: number;
export const C: number;
export const HERO_K: number;
export const HERO_H: number;
export interface View3DPlayer { pid: number; cls: string; x: number; y: number; fx: number; fy: number; moving: boolean; hidden: boolean; me?: boolean; look?: Record<string, unknown> }
export interface View3D {
  canvas: HTMLCanvasElement;
  readonly ready: boolean;
  readonly failed: boolean;
  setMap(tiles: number[], w: number, h: number, ts: number, mapCanvas: HTMLCanvasElement, theme?: { wallFace?: string; wallTop?: string }): void;
  hide(): void;
  render(view: { sx: number; sy: number; W: number; H: number; pix: number; pxW: number; pxH: number; dpr: number }, players: View3DPlayer[], dt: number): void;
}
export function create3D(under: HTMLCanvasElement): View3D | null;
