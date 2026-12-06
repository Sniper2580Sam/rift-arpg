// Types for the 3D world layer (plain JS module).
export const U: number;
export interface View3D {
  canvas: HTMLCanvasElement;
  /** camera zoom: above 1 shows more floor */
  zoom: number;
  readonly ready: boolean;
  readonly failed: boolean;
  setMap(tiles: ArrayLike<number>, w: number, h: number, ts: number, theme?: Record<string, any>, open?: boolean, clean?: boolean): void;
  setHideout(spec: { theme: any; spots: any[]; decor: any[] }): void;
  clearHideout(): void;
  hide(): void;
  /** screen point (CSS px) to game px on the floor */
  toWorld(x: number, y: number): [number, number];
  /** game point lifted h game px to CSS px */
  project(x: number, y: number, h?: number): [number, number];
  render(o: Record<string, any>): void;
  /** a sim event (plus fx, col, kind, blood) for the 3D effects */
  event(e: Record<string, any>): void;
}
export function create3D(under: HTMLCanvasElement): View3D | null;
