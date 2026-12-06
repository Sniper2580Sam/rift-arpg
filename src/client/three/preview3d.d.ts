import type { Look } from "../../sim/look";
export interface Preview3D {
  set(cls: string, P: Record<string, any>, look: Look, extra?: { wings?: { shape: string; X: string; x: string; U?: string }; pet?: { kind: string; a: string; b: string; eye: string; extra?: string } }): void;
  setFace(on: boolean): void;
  readonly face: boolean;
  frame(): void;
  dispose(): void;
}
export function createPreview(canvas: HTMLCanvasElement): Preview3D | null;
