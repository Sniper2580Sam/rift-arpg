// The 3D hero's look from its class and cosmetics: the palette for models.js (armour skin or dye, set colours,
// weapon skin, armour adornment), wings, the armour's aura particles, and the pet. Mirrors cosdraw.heroLook for 2D.
import { COSMETICS, CosChoice, SET } from "../../sim/data";
import { dark, light } from "../paint/paint";

const cosOf = (kind: "armor" | "wings" | "weapon" | "petSkin" | "dye", id: string | undefined) => COSMETICS[kind].find((c) => c.id === id) as Record<string, any> | undefined;

export interface Look3D {
  /** changes whenever the model must be rebuilt */
  key: string;
  P: Record<string, any>;
  wings?: { shape: string; X: string; x: string; U?: string };
  aura?: { kind: string; colors: string[] };
}
const cache = new Map<string, Look3D>();

export function heroLook3D(cls: string, cos0: CosChoice | undefined): Look3D {
  const k0 = cls + JSON.stringify(cos0 ?? {});
  const hit = cache.get(k0); if (hit) return hit;
  const ca = cosOf("armor", cos0?.armor);
  const cos = ca?.cls && ca.cls !== cls ? { ...(cos0 ?? {}), armor: undefined } : cos0 ?? {};
  const P: Record<string, any> = {};
  const sc = cos.dye?.startsWith("set:") ? SET[cos.dye.slice(4)]?.color : undefined;
  const setDye = sc ? { m: sc, d: dark(sc, 0.5), t1: light(sc, 0.45), t2: dark(sc, 0.75) } : undefined;
  const a = cosOf("armor", cos.armor);
  const tone = a?.m ? a : setDye ?? cosOf("dye", cos.dye);
  if (tone?.m) {
    if (a?.m) {
      // an armour skin restyles everything
      P.main = tone.m; P.dark = tone.d; P.trim = tone.t1; P.cloth = cls === "ashknight" ? tone.t2 : tone.m; P.cape = a.cape?.[0] ?? tone.t2;
      if (cls === "gloomstalker") { P.cloth = tone.d; P.cape = a.cape?.[0] ?? tone.d; }
      P.glow = a.U ?? tone.t1; P.X = a.X; P.overlay = a.overlay;
    } else {
      // a dye recolours the base outfit's cloth (the knight's steel stays steel)
      P.cloth = tone.m; P.cape = tone.d; P.trim = cls === "ashknight" ? P.trim : tone.t1;
      if (cls !== "ashknight") P.main = tone.m, P.dark = tone.d;
      if (cls === "gloomstalker") { P.main = undefined; P.cloth = tone.m; }
    }
  }
  const w = cosOf("weapon", cos.weapon);
  if (w?.style) { P.wstyle = w.style; P.blade = w.blade; P.wood = w.wood; P.gem = w.gem; P.wglow = w.glow; }
  const wg = cosOf("wings", cos.wings);
  const out: Look3D = {
    key: `${cls}|${cos.armor ?? ""}|${cos.dye ?? ""}|${cos.weapon ?? ""}|${cos.wings ?? ""}`,
    P,
    wings: wg?.shape ? { shape: wg.shape, X: wg.X, x: wg.x, U: wg.U } : undefined,
    aura: a?.aura ? { kind: a.aura, colors: a.auraColor ?? [a.U ?? "#ffffff"] } : undefined,
  };
  if (cache.size > 64) cache.clear();
  cache.set(k0, out);
  return out;
}

/** A pet's model and colours from the pet id and its skin. */
export function petLook3D(petId: string, skin: string | undefined) {
  const s = cosOf("petSkin", skin);
  const base: Record<string, [string, string, string]> = { bat: ["#5a3f73", "#2b1f3a", "#ffd23f"], slime: ["#7ad06a", "#3a7a3a", "#ffffff"], fox: ["#ff8a3a", "#8c3a1a", "#ffd23f"] };
  const [a, b, eye] = base[petId] ?? base.bat;
  return { kind: petId, a: s?.a ?? a, b: s?.b ?? b, eye: s?.eye ?? eye, extra: s?.extra as string | undefined, fx: s?.fx as string | undefined, fxColor: (s?.fxColor as string[] | undefined) ?? [s?.a ?? a], key: `${petId}|${skin ?? ""}` };
}
