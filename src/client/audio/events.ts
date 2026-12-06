// Sim events → sounds. The single hook the game calls for every event it draws; reads events only.
import type { SimEvent } from "../../sim/sim";
import { SKILL } from "../../sim/data";
import { play } from "./engine";
import { Element } from "./sounds";

export interface AudioView {
  /** the local player's pid */
  me: number;
  /** a player's resolved tags for a skill (runes can change its element) */
  tags(pid: number | undefined, skill: string | undefined): string[] | undefined;
}

export function elementOf(tags: readonly string[] | undefined): Element {
  if (!tags) return "physical";
  if (tags.includes("lightning")) return "lightning";
  if (tags.includes("fire")) return "fire";
  if (tags.includes("cold")) return "cold";
  if (tags.includes("arcane")) return "arcane";
  return "physical";
}

const BIG = new Set(["guardian", "king"]);

export function soundForEvent(e: SimEvent, v: AudioView) {
  const mine = (pid: number | undefined) => pid === v.me;
  const at = (x: number, y: number, vol = 1) => ({ x, y, vol });
  switch (e.type) {
    case "hit":
      if (e.burn) return;
      play(e.crit ? "hit.crit" : "hit.physical", at(e.x, e.y, mine(e.pid) ? 1 : 0.6)); return;
    case "kill":
      play(BIG.has(e.kind) || e.kind === "brute" || e.elite ? "bigKill" : "kill", at(e.x, e.y)); return;
    case "swing":
      play(`swing.${elementOf(v.tags(e.pid, e.skill))}`, at(e.x, e.y, mine(e.pid) ? 1 : 0.6)); return;
    case "cast": {
      const sk = SKILL[e.skill]; if (!sk) return;
      const el = elementOf(v.tags(e.pid, e.skill) ?? sk.tags), o = at(e.x, e.y, mine(e.pid) ? 1 : 0.6);
      switch (sk.kind) {
        case "projectile": play(`cast.projectile.${el}`, o); break;
        case "nova": play(`nova.${el}`, o); break;
        case "dash": play("dash", o); break;
        case "summon": play("summon", o); break;
        case "shout": play("shout", o); break;
        case "trap": play("trap", o); break;
        case "build": play("build", o); break;
      }
      return;
    }
    case "explosion": play(`explosion.${e.cold ? "cold" : e.skill ? elementOf(v.tags(e.pid, e.skill)) : "fire"}`, at(e.x, e.y)); return;
    case "chain": play("chain", at(e.x2, e.y2, 0.8)); return;
    case "teleport": play("teleport", at(e.x, e.y)); return;
    case "slam": play("slam", at(e.x, e.y, e.big ? 1.2 : 0.9)); return;
    case "block": if (mine(e.pid)) play("block"); return;
    case "playerHurt": if (mine(e.pid)) play("hurt"); return;
    case "playerDeath": if (mine(e.pid)) play("death"); return;
    case "drop":
      if (!mine(e.owner)) return;
      // loot is deliberately loud: pans toward the drop but never fades with distance
      play(`drop.${e.rarity}`, { x: e.x, y: e.y, flat: true });
      if (e.quality) play(`drop.${e.quality}`, { x: e.x, y: e.y, flat: true });
      return;
    case "pickup": if (mine(e.pid)) play("pickup"); return;
    case "guardianSpawn": play("guardian"); return;
    case "enrage": play("enrage"); return;
    case "phase": play("phase"); return;
    case "waveStart": play("horn"); return;
    case "bountyTask": play("bell"); return;
    case "impAlert": play("coins"); return;
    case "riftComplete": play("complete"); return;
    case "levelUp": case "paragonUp": if (mine(e.pid)) play("levelUp"); return;
    case "gem": case "sigil": case "feather": case "vaultKey": if (mine(e.pid)) play("chime"); return;
  }
}
