// Hero appearance (character builder): body, face, hair, marks, voice and name. Cosmetic only: the sim carries
// it so co-op guests see it, but never reads it. Stored per character; the backend keeps it with the profile.
import appearanceJson from "../../data/appearance.json";

export interface LookOpt { id: string; name: string; c?: string; glow?: boolean; kind?: string; pitch?: number; wave?: string; wobble?: boolean }
export const LOOK_FIELDS = ["sex", "body", "height", "head", "face", "skin", "eyes", "eyes2", "brows", "hair", "hairColor", "beard", "markColor", "voice"] as const;
export type LookField = (typeof LOOK_FIELDS)[number];

export interface Look {
  /** schema version, bumped if fields change meaning */
  v: 1;
  /** hero name shown over the hero and in co-op (empty: the account name) */
  name: string;
  /** male | female: picks the base body the sliders shape (any style can go with either) */
  sex: string;
  body: string; height: string; head: string; face: string; skin: string;
  /** eye colour, and the second eye's colour (same id: no heterochromia) */
  eyes: string; eyes2: string;
  brows: string; hair: string; hairColor: string; beard: string;
  /** scars, tattoos and markings (up to maxMarks), and the ink colour for tattoos and paint */
  marks: string[]; markColor: string;
  voice: string;
  /** fine-tune sliders (id -> -100..100, 0 = the preset's own shape; missing = 0). Body and face proportions,
   *  renderer-agnostic so a 2D or 3D hero can map them (see data/appearance.json "sliders"). */
  sliders: Record<string, number>;
  /** hide the class headgear (helm, hood, hat) so the face and hair show */
  hideHelm: boolean;
}
export interface LookSlider { id: string; name: string; group: "body" | "head" | "eyes" | "face"; lo: string; hi: string }

const A = appearanceJson as unknown as Record<string, any>;
/** option lists per field (eyes2 shares the eye list) */
export const LOOK_OPTS: Record<LookField | "marks", LookOpt[]> = {
  sex: A.sex, body: A.body, height: A.height, head: A.head, face: A.face, skin: A.skin, eyes: A.eyes, eyes2: A.eyes, brows: A.brows,
  hair: A.hair, hairColor: A.hairColor, beard: A.beard, marks: A.marks, markColor: A.markColor, voice: A.voice,
};
export const LOOK_MAX_MARKS: number = A.maxMarks;
export const LOOK_NAME_MAX: number = A.nameMax;
export const LOOK_SLIDERS: LookSlider[] = A.sliders;
export const LOOK_SLIDER_MAX: number = A.sliderMax;
/** the builder's preset picks: each option is stored as a slider value */
export interface LookStep { id: string; name: string; group: "body" | "head" | "eyes" | "face"; options: { label: string; v: number }[] }
export const LOOK_STEPS: LookStep[] = A.steps;
/** a slider as -1..1 (0 when unset) */
export const slider = (l: Look, id: string) => (l.sliders?.[id] ?? 0) / LOOK_SLIDER_MAX;

export const lookOpt = (f: LookField | "marks", id: string | undefined) => LOOK_OPTS[f].find((o) => o.id === id);
/** colour for a colour field (skin, eyes, eyes2, hairColor, markColor) */
export const lookColor = (l: Look, f: "skin" | "eyes" | "eyes2" | "hairColor" | "markColor") => lookOpt(f, l[f])?.c ?? "#ff00ff";

/** Letters, digits, spaces, apostrophes and hyphens; trimmed and capped. */
export function cleanName(s: unknown): string {
  if (typeof s !== "string") return "";
  return s.normalize("NFC").replace(/[^\p{L}\p{N} '\-]/gu, "").replace(/\s+/g, " ").trim().slice(0, LOOK_NAME_MAX);
}

/** The starting look for a class (each class has its own default hero). */
export function defaultLook(cls: string): Look {
  const d = A.defaults[cls] ?? A.defaults.ashknight;
  return { v: 1, name: "", ...d, eyes2: d.eyes, marks: [], markColor: "ink", sliders: {}, hideHelm: false };
}

/** Returns a valid look: unknown or missing fields fall back to the class default. Never throws. */
export function cleanLook(raw: unknown, cls: string): Look {
  const out = defaultLook(cls);
  if (!raw || typeof raw !== "object") return out;
  const r = raw as Record<string, unknown>;
  for (const f of LOOK_FIELDS) if (typeof r[f] === "string" && lookOpt(f, r[f] as string)) (out as any)[f] = r[f];
  if (!(typeof r.eyes2 === "string" && lookOpt("eyes2", r.eyes2))) out.eyes2 = out.eyes;
  if (Array.isArray(r.marks)) out.marks = [...new Set(r.marks.filter((m): m is string => typeof m === "string" && !!lookOpt("marks", m)))].slice(0, LOOK_MAX_MARKS);
  out.name = cleanName(r.name);
  out.hideHelm = r.hideHelm === true;
  // sliders: known ids only, whole numbers clamped to the range, zeros dropped (keeps saves small)
  if (r.sliders && typeof r.sliders === "object") for (const sd of LOOK_SLIDERS) {
    const v = (r.sliders as Record<string, unknown>)[sd.id];
    if (typeof v === "number" && Number.isFinite(v)) { const n = Math.max(-LOOK_SLIDER_MAX, Math.min(LOOK_SLIDER_MAX, Math.round(v))); if (n) out.sliders[sd.id] = n; }
  }
  return out;
}

/** A random look (the builder's dice). rnd returns [0, 1). Keeps the name. */
export function randomLook(rnd: () => number, name = ""): Look {
  const any = (f: LookField | "marks") => { const o = LOOK_OPTS[f]; return o[Math.floor(rnd() * o.length)].id; };
  const l: Look = { v: 1, name, sex: any("sex"), body: any("body"), height: any("height"), head: any("head"), face: any("face"), skin: any("skin"), eyes: any("eyes"), eyes2: "", brows: any("brows"), hair: any("hair"), hairColor: any("hairColor"), beard: rnd() < 0.45 ? "none" : any("beard"), marks: [], markColor: any("markColor"), voice: any("voice"), sliders: {}, hideHelm: false };
  if (l.sex === "female" && rnd() < 0.9) l.beard = "none";
  l.eyes2 = rnd() < 0.08 ? any("eyes2") : l.eyes;
  const n = rnd() < 0.4 ? 0 : 1 + Math.floor(rnd() * LOOK_MAX_MARKS);
  const pool = LOOK_OPTS.marks.map((m) => m.id);
  while (l.marks.length < n) l.marks.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  // a gentle random spread on the sliders (most heroes stay near their presets)
  for (const st of LOOK_STEPS) { const v = st.options[Math.floor(rnd() * st.options.length)].v; if (v) l.sliders[st.id] = v; }
  return cleanLook(l, "ashknight");
}
