// Character builder: appearance is validated, saved per character, carried to co-op, and never changes the sim.
import { char, migrate, newProfile, setupFor } from "../src/client/profile";
import { applyHubOp } from "../src/shared/ops";
import { createSim, step, stateHash, NO_INPUT, PlayerSetup } from "../src/sim/sim";
import { LOOK_MAX_MARKS, LOOK_NAME_MAX, LOOK_OPTS, LOOK_STEPS, cleanLook, defaultLook, randomLook } from "../src/sim/look";
import { makeRng, next } from "../src/sim/rng";

let fails = 0;
const check = (name: string, cond: boolean) => { console.log(`${cond ? "ok  " : "FAIL"} ${name}`); if (!cond) fails++; };

{ // defaults and cleaning
  const d = defaultLook("bonewright");
  check("class default is valid", JSON.stringify(cleanLook(d, "bonewright")) === JSON.stringify(d));
  check("junk falls back to the class default", JSON.stringify(cleanLook({ hair: "<script>", skin: 5, marks: "x" }, "ashknight")) === JSON.stringify(defaultLook("ashknight")));
  check("non-object is the default", JSON.stringify(cleanLook(null, "gloomstalker")) === JSON.stringify(defaultLook("gloomstalker")));
  const many = cleanLook({ marks: LOOK_OPTS.marks.map((m) => m.id).concat(["scar-eye", "nope"]) }, "ashknight");
  check("marks capped and de-duplicated", many.marks.length === LOOK_MAX_MARKS && new Set(many.marks).size === many.marks.length);
  const n = cleanLook({ name: "  Ser <b>Ash</b>\n\twin  " + "x".repeat(40) }, "ashknight").name;
  check("name stripped and capped", n.length <= LOOK_NAME_MAX && !/[<>\n\t]/.test(n) && n.startsWith("Ser bAshb"));
  check("unicode names kept", cleanLook({ name: "Zoë O'Brien-Ļ" }, "ashknight").name === "Zoë O'Brien-Ļ");
  const sl = cleanLook({ sliders: { height: 250, jawWidth: -40.6, nope: 5, chin: "x", lips: 0, age: NaN } }, "ashknight").sliders;
  check("sliders clamped, rounded, unknown and zero dropped", JSON.stringify(sl) === JSON.stringify({ height: 100, jawWidth: -41 }));
  check("sex defaults per class and is cleaned", defaultLook("gloomstalker").sex === "female" && defaultLook("ashknight").sex === "male" && cleanLook({ sex: "other" }, "ashknight").sex === "male" && cleanLook({ sex: "female" }, "ashknight").sex === "female");
  check("bust and glute sliders kept", JSON.stringify(cleanLook({ sliders: { bust: 40, glutes: -30 } }, "ashknight").sliders) === JSON.stringify({ bust: 40, glutes: -30 }));
  check("hide-helm only from a real true", cleanLook({ hideHelm: "yes" }, "ashknight").hideHelm === false && cleanLook({ hideHelm: true }, "ashknight").hideHelm === true);
  const rl = randomLook(() => 0.99, "");
  check("random look uses preset steps only", Object.entries(rl.sliders).every(([id, v]) => { const st = LOOK_STEPS.find((x) => x.id === id); return !!st && st.options.some((o) => o.v === v); }));
  check("eyes2 follows eyes when missing", cleanLook({ eyes: "violet" }, "ashknight").eyes2 === "violet");
  const rng = makeRng(5);
  let ok = true;
  for (let i = 0; i < 200; i++) { const r = randomLook(() => next(rng), "Kai"); if (JSON.stringify(cleanLook(r, "stormcaller")) !== JSON.stringify(r) || r.name !== "Kai") ok = false; }
  check("random looks are always valid", ok);
}
{ // op + save per character
  const p = newProfile();
  const look = { ...defaultLook("ashknight"), name: "Brann", hair: "braid", marks: ["scar-eye", "warpaint"] };
  check("look op accepted", applyHubOp(p, { t: "look", look }) === true);
  check("stored on the active character", p.chars.ashknight.look?.name === "Brann" && p.chars.ashknight.look?.hair === "braid");
  check("other characters untouched", p.chars.gloomstalker.look === undefined);
  applyHubOp(p, { t: "look", look: { ...look, hair: "nonsense" } });
  check("bad field in op is cleaned, not stored", p.chars.ashknight.look?.hair === defaultLook("ashknight").hair);
  applyHubOp(p, { t: "look", look });
  const back = migrate(JSON.parse(JSON.stringify(p)))!;
  check("look survives save and load", JSON.stringify(back.chars.ashknight.look) === JSON.stringify(char(p).look));
  const old = JSON.parse(JSON.stringify(p)); old.chars.ashknight.look.skin = "chartreuse";
  check("load repairs a bad saved look", migrate(old)!.chars.ashknight.look!.skin === defaultLook("ashknight").skin);
  check("setup carries the look to co-op", setupFor(p, 0).look?.name === "Brann");
  check("setup gives a default look before the builder is used", setupFor({ ...p, active: "stormcaller" }, 0).look?.hair === defaultLook("stormcaller").hair);
}
{ // cosmetic only: two different looks play out the same
  const mk = (look: any): PlayerSetup => ({ pid: 0, name: "P", cls: "ashknight", level: 5, xp: 0, equipment: {}, bag: [], materials: 0, sigils: 0, runes: {}, pet: "none", filter: "common", look });
  const a = createSim({ seed: 9, players: [mk(defaultLook("ashknight"))] }), b = createSim({ seed: 9, players: [mk(randomLook(() => 0.7, "Other"))] });
  for (let t = 0; t < 900; t++) { const inp = { ...NO_INPUT, mx: Math.sin(t / 40), my: Math.cos(t / 55), act: t % 20 === 0 ? 1 : 0 }; step(a, { 0: inp }); step(b, { 0: inp }); }
  const strip = (s: any) => { for (const q of s.players) delete q.look; return stateHash(s); };
  check("look never changes the game", strip(a) === strip(b));
  check("sim player keeps the look (for guests)", createSim({ seed: 1, players: [mk({ ...defaultLook("ashknight"), name: "Vex" })] }).players[0].look?.name === "Vex");
}
if (fails) { console.log(`${fails} failed`); (globalThis as any).process.exit(1); }
console.log("look tests passed");
