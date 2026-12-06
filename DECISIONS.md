# Decisions log (build-out, 2026-11-24)

Calls made while Samuel was away. Each one is easy to reverse. **Brief conflicts** are marked ⚠ and need Samuel's OK.

## ⚠ Conflicts with the design brief

| # | Brief says | Built | Why | To match the brief |
|---|---|---|---|---|
| 1 ✅ Samuel approved keeping lockstep (2026-11-24); revisit if playtests show problems | Host sends **state**; client-side prediction for own hero, interpolation for others, ~20 ticks/s | Host runs the sim and sends **each tick's inputs** (30/s); guests replay them in the same deterministic sim. Hash check every second, automatic resync from a full snapshot. No prediction yet: your own hero reacts after one round trip (~30–60 ms on Wi-Fi). | Uses the deterministic sim the brief asks for. About 1–2 KB/s per guest instead of 50+ KB/s for state, so it suits phones on mobile data. Every guest sees exactly the host's world. | Add own-hero prediction on top (next step either way), or switch to state snapshots. |
| 2 | Offline test build: PWA with service worker and IndexedDB | One self-contained HTML file with localStorage saves | A service worker can't run from `file://` or inside the artifact page, and the flight needs a file that just opens. The save has a version number and migrations. | Add the PWA shell for hosted test builds later. |
| 3 | Backend validates by running the shared sim | The backend checks every item it receives against what it minted: unchanged, owned by that player, never claimed twice. Materials can only grow by the scrap value of real scraps. Levels, XP and rune uses are trusted within limits. | Replaying a whole run on the server is a big job. Item-level checks already block duplicated and fake loot, which is the brief's stated goal. | Replay runs on the server from the recorded inputs (lockstep makes this possible). |
| 4 | TURN relay on the backend | None. Co-op works on the same Wi-Fi or machine. | Local-only rule for this build-out: no external services. | Add a TURN server when hosting. The client accepts `?stun=` already. |

## Cuts (from the brief's "cut first" list)
- **Weekly leaderboard:** not built. The weekly seeded rift and your personal weekly best are in.
- Extra classes beyond the two in the brief: none added. Boons: kept, since they were cheap.

## Calls within the brief
- **Rift pacing (Samuel, 2026-11-24: clears took about a minute):** the guardian needs 3.2× the old progress, there are 58 packs instead of 42 with bigger packs, and ambush waves spawn just off-screen every 22–30 seconds (from 35 s), growing over time and with party size. The time limit is 7 minutes (was 5). Bot runs now reach the guardian in 2–4 minutes. A level-30 kit at T10 reaches it in about 2 minutes, where it took about 1 before. Untuned for real hands.
- **Equip slots:** the 12 slot types give 13 equip positions (two rings).
- **6 skills per class, fixed bar.** Builds come from runes (5 per skill, unlocked by use), sets and legendaries. The skills unlock at levels 1, 2, 3, 5, 7 and 9.
- **Tier scaling:** enemy HP ×1.4 per tier, damage ×1.14 per tier, legendary odds +15% per tier. Ancestral drops from T5, primal from T10. Pity: an ancestral is guaranteed after 12 rifts without one, a primal after 80. Tier 1 is eased (enemy HP ×0.85, damage ×0.75), so a fresh level-1 character can clear it.
- **Levels 1–30.** Level sync raises low-level players to the party's minimum power. They also get bonus XP until they catch up. Catch-up never lifts anyone above the host.
- **Sets:** all 6 are in now, each aimed at one skill tag. Their 6-piece bonuses multiply that skill's damage, and some also change how it behaves.
- **Mythics:** 3 for now. They drop only from the Ossuary King (6% chance, rolled by the server), and they can be ancestral or primal.
- **Chase boss, the Ossuary King:** entry uses one Bone Sigil (from guardians at T3+). He has 3 phases: fire pools, adds, and bone pylons that make him immune until broken.
- **Elites:** shielded, teleporting, mortar, molten and vortex. They get 1–3 affixes depending on tier.
- **Modifiers:** 2 or 3 per run, picked by the seed. The run code shown is the seed.
- **Boons:** pick 1 of 3 at 25%, 50% and 75% progress.
- **Pets** are cosmetic. They raise your pickup radius, and that radius grows at level 15. There's no gold in the game yet, so pets pick up items and materials.
- **Loot filter:** by rarity, with auto-scrap below the filter. Legendaries, sets and mythics are never scrapped. Filtering by slot, set or affix, and presets, are not built yet.
- **Hit-stop and pausing** only happen when nobody else shares the sim. In co-op, the bag and boon picker open without pausing.
- **Seasons:** a local "start new season" button in the test build. Gear and levels reset, pets and settings carry over, and the old profile is archived. The server has no 3-month schedule yet.
- **Live build solo:** a room of one, so the server still mints every item.
- **Server:** plain Node with `ws`. Accounts use scrypt-hashed passwords, and data is stored as JSON files in `server-data/`. Room codes are 4 letters, up to 6 players (Samuel raised it from the brief's 4 on 2026-11-24), and people can join mid-run.
- **Build flag (open item in the brief):** `OFFLINE_TEST` is a compile-time define. `npm run build` gives the offline test file. `npm run build:live` sets it to false, which removes local saves and blocks the game until you sign in to the server.

## Skill system rework (Samuel, 2026-11-24)
- ⚠ Replaces the brief's 6-slot bar (1 primary, 1 secondary, 3 utility, 1 ultimate). **Samuel's call:** 4 equipped skills, any mix of generator / core / support / ultimate, at most one ultimate. Each class gets 3–4 options per type and a resource pool: Ashknight Embers (built by hits, fades out of combat), Gloomstalker Focus (steady regen), new Stormcaller Mana (big pool, slow regen).
- Resource gear (affixes, legendaries, set bonuses) is part of the chase, so builds can skip a generator.
- Draft skill list: https://claude.ai/artifact/YUPZdMQxC5sKxrMwdLuYxh
- **Stormcaller (slice 1):** 13 skills across the 4 types, Mana (150, +8/s). Default bar: Spark, Chain Lightning, Blink, Arcane Orb. Damage skills are tagged area or single target. The new "Area of effect" affix grows the radius of area skills only (capped at +100%). Runes for the new skills come in a later slice. A fresh mage bot clears Tier 1 in about the same time as the other classes (seed-dependent).
- **Bigger hero on phones:** touch screens zoom in about a third more (pixel scale divisor 165 instead of 210). Desktop is unchanged.

## Cosmetics (Samuel, 2026-11-24)
- New **Looks** tab: 6 armour sets, 5 wings, 5 weapons and 5 pet skins, all drawn in code. Each one has its own shape, not just a colour: armour adds horns, antlers, crowns, spikes or skull pauldrons, a cape on some, and an aura (snow, embers, leaves, sparkles, wisps, soul-fire). Wings come in 5 shapes (bat, feathered with a halo, flame, floating shards, ice). Weapons change shape per class: sword becomes scythe, cleaver, crystal blade or bone club; bows and staff tops change too. Pet skins add a crown, horns or ice spikes, a trail, or a ghost float. Other players see them in co-op. They never touch the sim's numbers.
- One look per account, shared by all classes (like pets). Each armour skin recolours every class in its own way.
- **All cosmetics are free in this test build.** How they're earned or sold (the brief's cosmetics-only monetisation) is a later slice: a store, season rewards, or achievements. The server already refuses unknown cosmetic ids, so adding ownership later is one check.

## Runes for every skill (Samuel, 2026-11-24)
- All 40 skills across the 3 classes now have 5 runes, unlocked by using the skill (first one free; later ones at 30/80/160/300 uses for generators and core, 20/50/100/180 for supports, 10/25/50/90 for ultimates).
- Ashknight and Gloomstalker already use the new system (4 free slots, generator/core/support/ultimate, Embers and Focus). Each has 3–4 options per type, except Gloomstalker core (3).
- Rune patterns: element swaps (fire, cold, lightning), area or single-target conversions (e.g. Spark "Fork" and Bone Shot "Splinter" become area skills, so the area affix applies), resource builders or cost cuts, and vulnerability or control.
- Lava pools, rain and storms can now apply a rune's "take more damage" effect.
- Rune numbers are untuned. A test runs every rune for 12 seconds to check none is broken.

## Class-aligned drops (Samuel, 2026-11-24)
- Legendaries, set pieces and "+% tag damage" affixes are weighted towards the class you're playing: full weight if your class's skills use that tag, about a third if only a rune adds it, almost none otherwise. In a test, 89–96% of legendary/set drops were for tags the class's skills use.
- Weapon and offhand base names match the class (swords and shields, bows and quivers, staves and orbs).
- Two Stormcaller sets added: Stormweaver (lightning) and Arcanist (arcane). Their numbers are untuned, like the other sets.
- Scrap materials are currently only used for Mystic rerolls. More uses are an open item.

## Co-op hosting (Samuel chose "free cloud host", 2026-11-24)
- Server deploys to Render's free tier from `render.yaml` (region Singapore, closest to Perth). Saves move to Upstash Redis when its two env vars are set; local play still uses JSON files.
- STUN and TURN come from the server's settings (`/api/ice`). This resolves brief conflict 4 once a TURN service is added. Steps for Samuel: DEPLOY.md.
- Free-tier trade-off: the server sleeps after about 15 idle minutes, and the first join after that takes about a minute.

## Direct co-op in the test builds (Samuel chose "direct join now, server later", 2026-11-24)
- The normal site has Host / Join by 4-letter room code on the Play tab, with a name and no accounts. It uses the free public PeerJS matchmaking server and PeerJS's free relay for hard networks. Room ids are prefixed so other apps can't collide with them.
- The host's device runs the game, and the others send their moves to it (the same lockstep as before). Items are made inside the shared game, and each player saves their own progress on their own device. **No anti-cheat in this mode** (Samuel: fine at this stage).
- ⚠ This departs from the brief ("backend mints and saves every item") for test builds only. The hosted server path (render.yaml, DEPLOY.md) stays for the real game.
- If the host switches apps or locks their phone, Safari pauses the game for everyone.

## Rift pacing (2026-11-24)
- Samuel cleared maps in about 1 minute. Rifts now have denser and bigger packs, need more progress (320), and give 7 minutes. Ambush waves of 5+ enemies spawn around the player every 22–30 s from 35 s on, with more per minute. In bot tests the guardian appears at about 2–4 minutes.

## Lock, storage, arsenal (2026-11-24)
- ★ Lock on any item: it can't be scrapped (single or bulk), and merges never use it up. Lock is ignored by the anti-cheat item check.
- Storage: 60 slots shared by all characters, hub only. Arsenal: 5 saved builds per character (gear, skills, runes). Loading a build pulls items from equipment, bag and storage. Items it takes off go to the bag, or to storage if the bag is full.
- Room code has Copy and Paste buttons.

## Slot upgrades replace + merging (Samuel, 2026-11-24)
- Merging copies was clunky. Players chase better rolls and different affixes, so keeping copies around clogged the bag. Merging is removed.
- Scrapping a legendary or set item gives 1 **Rift Shard** (mythic 5; ancestral ×2, primal ×5) as well as materials.
- Each character upgrades **gear slots** +1…+5 with materials and shards: 30/1, 60/2, 120/4, 240/8, 480/16. Each level gives the item worn there +10% base stats and affixes. Legendary powers are not scaled. Swapping items keeps the slot level.
- **Masterwork crit** at +5 (Samuel: "like Diablo 4 masterworking"): the slot rolls one affix type, and that affix gets +50% on anything worn there. Rerolling costs 100 materials and 5 shards. Rolls are deterministic from the slot and the roll count, so client and server agree.
- Old saves: an item's + moves onto the slot it was worn in.
- ⚠ Balance: a full +5 kit is +50% stats before crits. Shard income is ~1 per legendary/set drop, so maxing all 13 slots takes ~400 shards.
## Font, boon button, density (2026-11-24)
- Font changed from Pixelify Sans (its 5 looked like an S) to Jersey 10, which is also pixel-style and OFL-licensed, at 130% size. Faux bold is off, because it smeared the pixels.
- Boons no longer pop up mid-fight. A pulsing "★ Boon" button appears at the top right, and solo play pauses only while the picker is open. "Later" closes the picker. Boons earned while one is waiting stack up (×2, ×3).
- Density up again: 80 packs (spacing 80), packs about 35% bigger, ambushes every 16–22 s starting with 6 enemies, and progress needed is 420. Tiers 1 and 2 use 55% and 80% density (and progress) so fresh characters aren't swamped.

## Bonewright, the 4th class (Samuel chose "new class, full build-out", 2026-11-24)
- Asked for by Samuel's wife: a builder with a "panic button" ultimate. The theme is an original bone engineer, not a mech.
- 13 skills, each with 5 runes. Resource: Marrow (100, refills 11/s).
  - Generators: Rivet Shot (weak ranged) and Bone Mallet (melee; hits add time to nearby constructs).
  - Constructs: Bone Turret (up to 2), Marrow Mortar, War Totem (+25% damage aura), Mending Lantern (heals 4%/s), Spike Ward, and Overcharge (boosts constructs).
  - Other skills: Scrap Burst (nova), Recoil Vault (dash), Bone Plating (party armor).
  - Ultimates: Ossuary Colossus, the panic button at level 6. For 14 s you heal 50%, take 60% less damage, deal 40% more, and your basic attack becomes a ground slam. Bone Battery at level 12 rings you with 6 turrets.
- Constructs are timed and can't be attacked. The Effigy rune taunts enemies near the totem.
- Two new sets: Gravewright's Toolkit (constructs) and Colossus Plate (Colossus uptime). Four new legendaries: Foreman's Grips, Marrow Engine, Ossuary Blueprint and Colossus Core. Existing summon legendaries also work on constructs.
- ⚠ Balance: first pass from bot runs only. The fresh T1 clear time matches the other classes. The Colossus is deliberately strong.

## Maps (2026-11-24)
- data/maps.json holds every map: layout (cave, linear, open, rooms), size, colour theme, floor decoration and pick weight.
- The rift code picks the map with a weighted hash, so the same code is always the same map (co-op and weekly stay in sync).
- Normal maps: Sunken Ossuary (cave), Long Catacombs (linear), Flooded Halls (open), Rot Gardens (rooms). Pack count scales with open floor (0.6–1.4×).
- Easter eggs: Gilded Vault (~1.4% of codes: half the enemies, 6× drops, 3× legendary weight) and Good Luck (~0.7%: 10–50× density, progress needed scales with density/5).
- Good Luck caps live enemies at 1,200 so phones keep up (about 4 ms per tick in node; enemy separation switches to a spatial grid above 120 enemies).
- Mana/resource bar now uses the real max (base + res_max affixes) and shows "current / max".

## Difficulty and feedback batch (Samuel chose "Tougher, smarter enemies", 2026-11-24)
- Enemy damage grows 20% per tier (was 14%), and base hits are harder (ghoul 9, archer 12, brute 30, guardian 20, king 26). T1 starts at 85% damage.
- Elites: 24% of packs (was 18%), +50% damage (was +30%), and one more affix every 3 tiers (up to 4). New affixes: Frozen (frost bombs that slow you), Fast (+50% speed), Thorns (hurts whoever hits it).
- Death penalty: the respawn wait is 4 s, then 8, 12, 16, up to 20 s for each death in the same rift. The rift timer keeps running.
- Boons that only boost one tag (Legion: minions, Splinters: projectiles) are only offered if one of your skills has that tag.
- Picking up an item for an empty gear slot equips it straight away.
- Loot never lands in walls: drops snap to the nearest floor tile.
- Premium skill effects (data/vfx.json): 8 styles, 2 per skill. They re-colour projectiles, casts, swings, blasts and chains. They're cosmetic only and free in the test build, like the other cosmetics.

## Google sign-in sync (Samuel chose "your own Google Drive", 2026-11-24)
- The phone app (GitHub Pages) has Settings → Google sync. Signing in stores the save in the player's own Drive app folder (scope drive.appdata). Every local save is mirrored there a few seconds later. On a new device, the newer save wins.
- No server is involved, so the brief's "backend saves everything" still applies to the real game; when the server goes live, Google becomes a login there.
- Google access tokens last an hour, and Google needs a tap to refresh one, so the game reconnects on the next tap. It's hidden in the artifact (which has its own Claude-account sync) and in the offline file.
- Untested on a real iPhone home-screen app: Google's sign-in window may behave differently there.

## Tier skips and kiting pressure (2026-11-24)
- Samuel (level 12, tier 7, mage) still found it easy. In bot tests a stand-still bot struggles at T7, so the gap is kiting.
- Fast clears skip tiers: under 3 min unlocks +3, under 5 min +2, in time +1 (`tierJumps` in rift.json; the ledger allows the same jump).
- Enemies move 3% faster per tier (up to +40%).
- New Bone Hound (fast, fragile pack hunter, speed 104 vs heroes' ~80) in packs from tier 4.
- Maps: the Flooded Cavern is now a round, irregular cavern instead of a box. New ring map, the Hollow Pit, loops around a central chasm. Normal maps now have about equal odds.

## Endless mode (Samuel's idea, 2026-11-24)
- Play tab → Endless, starting at the chosen tier. A round arena (the Endless Ossuary). Waves of 8+ enemies come from the edges, with a 3 s breather between waves.
- Each cleared wave raises the difficulty level by 1, or by 2 or 3 for a clear under 20 s or under 10 s. Per level: enemy HP ×1.06, damage ×1.04, a bigger wave (up to 70), and every 4 levels harder pack types (Bone Hounds and so on). Every 5th wave an elite brute leads, and a boon is offered. A wave that drags past 60 s lets the next one in anyway.
- The party shares 3 lives (+1 per extra player). When they're gone, everyone stands up and a chest drops: 2 items + 1 per 3 waves (max 16), with 1 guaranteed legendary/set per 5 waves and a Bone Sigil chance from wave 15. Normal drops during the run are ×0.35. Best wave is saved per character.
- Untuned: bots die around wave 5–6, but they stand still. Watch how far real play gets.

## Hideout, shop and cosmetic unlocks (2026-11-24)
- Home is a walkable hideout (sim kind "hideout"). Stations open menu tabs (Blacksmith/Stash → Gear, Rift Board → Play, Shrine → Skills, Wardrobe → Looks, Shop, Decorate). Portals start Rift, Endless and the Ossuary King.
- Co-op: in a direct room the host's hideout is a shared sim, so joining puts guests in it and portals take the whole party. Only the host opens portals and decorates, and only when alone (decorating changes the room).
- Themes: Old Crypt and Ruined Camp free (basic), Gilded Throne Hall and Astral Sanctum premium (bigger rooms, marble or starfield floors, carpets, braziers, aurora, motes). Up to 40 decorations, 8 free and 8 premium.
- Every premium item has a shop key (cos:/theme:/decor:/fx:). The Shop tab lists them at price 0; "buy" records ownership in profile.owned. Items worn before this change were grandfathered in.
- Cosmetics: colours (dyes) are free and recolour the base armour. Earned armour: Riftbreaker (clear tier 10), Kingslayer (slay the Ossuary King), Vanguard (Endless wave 20). Each class has one premium class-only armour. Everything else is premium.

## Sync conflicts, projectile stacking, turret boons, party size (2026-11-24)
- Rooms hold up to 6 players (Samuel's call; the brief now says 1–6).
- Google Drive sync remembers the save both sides last agreed on. If only one side changed, it wins quietly. If both changed (or a device with its own progress signs in), a card shows both saves and the player picks which to keep (tap twice to confirm). Before each upload it checks Drive's file version, so a device left open can't silently overwrite progress made on another. It also re-checks when the game returns to the front and when you return to the hideout.
- Extra projectiles: projectiles fired together are one volley. The first hit on an enemy does full damage, and further hits from the same volley do 30% (rift.json volleyRepeat). Extra projectiles now widen coverage instead of multiplying single-target damage.
- Bonewright constructs: "+N projectiles" adds shots per turret volley, and "+N minions" raises how many can stand at once (one per cast). The Bone Battery ring grows instead.
- Hideout station and portal names are drawn at screen resolution (they were blurry when scaled up).
- Fast moves (dashes, blinks, knockback) are split into small steps, so nothing can skip into a wall; anyone who still ends up inside a wall is moved to the nearest floor.
- Life per Hit heals at most 4% of max life per second (rift.json lifeOnHitCap). Volley's 7 piercing arrows could land 20+ hits per cast, which healed more than a full health bar.
- Runs started from the menu turn controls back on (they stayed off after the menu paused input).
- The minimap keeps the map's shape, so enemy dots line up on the wide Catacombs.

## Content pass (2026-11-24, Samuel: "do all of 1-6")
- **Guardians:** four, one picked per rift from its seed (data/guardians.json). Hollow Warden (novas, charges, raises ghouls). Drowned Matron (tier 2+, slowing mire pools under you, raises hounds). Bell Reaver (tier 3+, three charges in a row, re-aiming each time, fire grid). Ashen Scribe (tier 4+, backs away, blinks to range, spiral shard rings). Each has its own colours, size and a tip on the spawn banner. A sim test checks every guardian uses its own attacks and can be beaten.
- **Paragon:** at level 30, XP keeps filling paragon levels (9,000 XP each, +2% per level; rift.json paragon). Each gives a point for Power (+1% damage), Vitality (+1% life), Toughness (−0.5% damage taken) or Haste (+0.5% cooldown and move speed), capped at 50/50/50/40 points. Respec is free. Spent at the Skill Shrine (Skills tab). The XP cost is a first guess.
- **New enemies** (new packs in rift.json): Bone Hexer (tier 2+, stays back and curses the ground under you: a delayed blast you can step out of). Gorehorn (tier 3+, shows a red line, then charges along it; hitting a wall stuns it). Shieldbearer (tier 5+, a tower shield blocks 75% of damage from the front and turns slowly, so flank it; comes with archers).
- **Second chase boss, the Pale Seraph** (rift.json `seraph`): a ranged duellist who backs away between attacks. Phase 1 spiral shard rings, blinks and fire grids. Phase 2 (below 66%) she calls a choir of Shieldbearers, Hexers and archers. Phase 3 (below 33%) is Judgement: she rises out of reach for 9 s and rains blasts on everyone plus slow shard rings, then falls stunned for 5 s. The King is a damage check (pylons); the Seraph is a survival check. She has 15% more life than the King.
  - **Key:** a Pale Feather. Every King kill leaves one, and guardians drop them at tier 8+ (12%). Spent at the new "Pale Seraph" hideout portal or the hub button. The live server checks and spends feathers like sigils.
  - **Loot:** 5 items (+2 in time). Two are always ancestral (on top of a mythic, if one rolls; 10% chance). The server allows three forced items for her instead of two.
  - **Cosmetic:** Wings of Judgement (earned, first Seraph kill). The premium "Seraph wings" stay in the shop.
  - In the sim she is the King's enemy kind with `variant: "seraph"`, so all the boss rules (intro, immunity, knockback, separation) apply without new special cases.
- **Feats (achievements)** (data/achievements.json, Journey tab, new "Hall of Feats" station in the hideout): 19 account-wide goals across rifts, tiers, kills, elites, a flawless tier 8+ clear, both chase bosses, Endless waves, mythic/ancestral finds, paragon, levelling all four heroes and a six-player clear. Ten unlock a Wardrobe item. The four existing earned items (Riftbreaker, Kingslayer, Endless Vanguard, Wings of Judgement) now come from feats, plus six new ones: Abyssal dye (tier 20), Bloodletter weapon (10,000 kills), Hunter's Mark pet skin (250 elites), Wardbreaker weapon (flawless tier 8+), Mythic gold dye (find a mythic) and Ascendant wings (paragon 50).
  - Lifetime counters live on the profile (`life`) and are topped up from the heroes, so old saves get credit straight away. Feats, counters, purchases and the hideout now carry over a season reset (purchases and the hideout were lost before; fixed).
  - Known gap: the live (server) build doesn't record the run counters yet (kills, elites, flawless, finds), so those feats only advance in the solo and direct co-op builds. Tier, boss, wave, paragon and level feats work everywhere.
- **Season journey** (data/season.json, top of the Journey tab): "Bone and Feather", four chapters of three tasks each (levels, rifts, kills, tiers, finds, elites, both chase bosses, Endless waves, paragon). Finishing a chapter unlocks its reward for good: chapter 2 Bonefire dye, chapter 3 Bonefire pet skin, chapter 4 Bonefire Regalia armour. It's free for everyone (no paid track), in line with cosmetics-only.
  - Counters are this season's only (`profile.journey`, plus this season's heroes) and start over with a new season. Done chapters are stored with the feats, so rewards stay after the season ends.
  - A new season reuses the same journey until a new season.json ships. Same live-build gap as feats.
- **Feat counters on the live server** (fixes the gap above): the server now adds each run's counters once per player per run (`countRun` in ledger.ts). Legendary, mythic and ancestral finds come from the items the server itself minted for that player. Kills and elites come from the player's report, clamped to 25 kills and 1.5 elites a second of run time. Flawless needs a reported 0 deaths, and old clients count as not flawless. Party size comes from the room. The server also records King and Seraph kills and the best Endless wave on the hero (the wave is capped at one per 4 s), and writes newly done feats and journey chapters into the profile.
- **Slower general mobs** (Samuel, 2026-11-24: "with the stronger enemies, reduce the speed of the general mobs; keep the dogs as fast weaker enemies"): about 15% slower. Ghoul 60→50, archer 44→38, brute 30→26, hexer 40→34, gorehorn 46→40 (its charge is unchanged), shieldbearer 34→30. Hounds stay at 104 with low life and damage. Bosses are unchanged.

## Endgame activities (2026-11-25, Samuel: "5-6 end game activities each with unique rewards that upgrade your character", "do all of these")
- **Rift Gems** (data/gems.json, top of the Gear tab): six gems. Bane of the Mighty (elite and boss damage), Ember Heart (damage), Stormlink (chance to arc lightning to 3 enemies), Bulwark Stone (less damage taken below half life, capped at 60%), Gale Shard (move speed and cooldown reduction) and Bloodstone (heal on kill). Each hero sockets 3. Guardians from tier 5 drop one you don't have (the first is certain, then 30%). A timed clear levels every socketed gem by 1 (+1 per 5 tiers above 5), up to 3× the tier and at most 50. The server clamps levels to one clear's worth and allows one new gem per run. Gems belong to the hero, so a new season resets them like gear.
- **Aether, the premium currency** (data/shop.json, Samuel: "add costs to all premium content… purchasable as well as earnable from really hard content or season achievements"). It buys cosmetics only, never power. Prices: armour 1,200 (class-only armour 960), wings 1,000, weapons 700, pet skins 500, themes 1,500, decor 150, skill effects 250. Earned from feats (11 of them pay 100 to 500 once), season journey chapters (100/150/200/300), timed tier 15+ clears (10, +2 per tier above 15), each Seraph kill (20) and Endless wave 30+ (2 per wave past 29). Packs of 500/1,100/2,400 are free in the test build. The live server refuses packs until a payment provider is added. It carries over a season reset. Items owned from the free test period stay owned.
- **Shop preview:** armour, wings, weapons and pet skins have a Preview button that tries the look on your hero in a small sticky preview (a bat stands in if you have no pet). Themes and skill effects show colour swatches, and decorations show their sprite. Buying takes two taps and equips a previewed look straight away.
- **Hideout interact:** next to a station or portal, the main attack button uses it (press, not hold, so walking up while attacking doesn't fire it). The top button still works.
- **Bounties** (new hideout portal, rift.json `bounty`): a 10-minute run on a normal rift map with four tasks: slay the Gravelord (a tough elite brute), break 3 bone totems, hold a shrine for 20 s while the dead attack it, and slay 60 enemies. Gold markers on the minimap. Finishing all four drops a cache (a guaranteed legendary or set item plus 2 more) and gives 3 Relic Dust (+1 per 5 tiers).
- **Reliquary** (Gear tab): spend 2 Relic Dust and a legendary from your bag (destroyed) to keep its power. Wear one power per slot, on top of your gear: weapon (from the start), armour (after 5 bounties) and jewellery (after 15). A power you already wear on an item doesn't stack. Mythics can't be extracted. Extracted powers and dust reset with a new season, like gear.
- **Boss trophies** (rift.json `trophies`, Gear tab): each King kill gives 3 King's Shards (+2 if in time). 10 shards craft the set piece you choose at your level. The result is seeded from the hero's craft count, so the client and the live server make the same item. Each Seraph kill gives a Hallow, which makes a legendary or set item ancestral (+25% to its numbers). Trophies are account-wide and reset with the season.
- **Echo Cores** (rift.json `echo`, Gear tab): Endless runs that reach wave 10 pay 1 core, +1 per 5 more waves. A core adds an echo to a worn item: +1.5% damage and +1.5% life each, up to 5 per item. Echoes cost 1, 2, 3, 4 and 5 cores, so 15 per item fully echoed. They stay on the item. A fully echoed set of 13 items is about +97% damage and life, so this is a long-term sink.

## 2026-11-24: Skill effect previews in the Shop
Every skill effect in the Shop has a Preview button. The preview box shows your hero facing a target dummy, casting the skill's shape on a loop in that style's colours: a bolt for projectiles, an arc for melee, a trail for dashes, rings for shouts and novas, a primed circle for traps, and a rune for summons and builds (src/client/fxpreview.ts). It is a sketch of the shape, not the in-run effect itself. Tapping a locked effect in Looks opens the Shop with that effect already playing.

## 2026-11-24: Trials and class Talent trees (endgame activity 6)
- **Trials** (hideout portal and Play tab): 5 waves in the Endless arena within 2 minutes. Trial level N uses tier N enemies at Endless difficulty level 1.5×N. No loot drops (XP ×1.5). You always face the next level up, to 30; the live server picks the level itself.
- **Talent points**: one per new Trial level passed in time (`trialBest`), max 30. The server raises `trialBest` itself from what it saw, one level at a time.
- **Talent trees** (data/talents.json): each class has 3 branches with 4 nodes of 3 ranks each (36 ranks, 30 points, so you choose). Rows open at 0/3/6/9 points spent in the branch. You can't remove a point that a higher row relies on. Respec is free. Talents use the normal stat keys plus hpPct/armorPct/takenPct/regenPct and tag:<tag>. They are shown under Skills.
- Balance is a first guess: a geared bot clears Trial 1 in about 1 minute. The level curve past 15 needs playtesting.

## 2026-11-24: Gilded Imp and the Gilded Vault (endgame activity 7)
- **Gilded Imp**: 30% of rifts from tier 2 hide one, placed at least 500 px from the start. When a hero comes near, it runs away, weaving, for 12 s, then escapes. If you catch it, every player gets 4 items (the first is legendary or set) and a **Gilded Key**. It gives no rift progress.
- **Gilded Vault** (hideout portal or Play tab, costs 1 key): 90 s on the vault map (6× drops) at your highest tier, with no guardian. It pays **2 Gilded Chisels** when it seals.
- **Gilded Chisel** (Gear tab): once per item, either add one new affix or re-roll the two weakest affixes (never the enchanted one). It is seeded from the item id, so the client and server agree.
- The Vault is a key you spend from the hideout, not a portal that opens mid-rift. Switching maps mid-run would need a new co-op hand-off.
- Live server: keys are clamped to +1 per save, like feathers. The server can't prove an imp kill, which is the same trust level as feathers.

## 2026-11-24: Abyssal tiers 16–30 (endgame activity 8)
- The tier cap went from 20 to 30. Enemy life grows ×1.4 per tier up to 20 (×598 at T20), then ×1.2 per tier (×3,700 at T30). Damage grows ×1.2 per tier, then ×1.08. One shared helper (`tierHpMult`/`tierDmgMult`) is used by the sim, bounty totems and the tier picker.
- **Abyssal tiers (16+)** get a 4th rift modifier and ×1.5 elite packs. Ancestral odds cap at 40% instead of 25%, and primal odds rise 25% per Abyssal tier. Ancestral and primal odds come from `lootChances` in both the sim and the server.
- The gem level cap went from 50 to 75, so gems keep levelling through tier 25.
- This is meant to absorb the new power sources: gems, the reliquary, echoes, talents, chisels and paragon. The numbers are first guesses and need a playtest with a fully geared hero.

## 2026-11-25: Samuel's playtest list, batch 1 (quick fixes)
- **Black screen after leaving a rift early:** endRun called goHub, which started the hideout run, and then cleared `sim`. It now clears the run state before going home.
- **Enemy speed down about 25%** (hounds about 15%, so they stay the fast ones). Tier speed scaling is now +1.5% per tier, capped at ×1.2. It was +3% capped at ×1.4, which was the main cause of swarming at high tiers.
- **Elite thorns:** at most once a second, 12% of the elite's hit, capped at 4% of your life. It was every 0.5 s at 35% with no cap.
- **Ossuary King bones:** each has 2% of the King's life (was 4%). If you're too slow, he enrages instead of healing 20% and repeating the phase.
- **Bag:** a "Scrap all (not ★ locked)" button. **Loot filter:** "Only ancestral, primal, mythic" and "Only primal and mythic".
- **Settings:** "Life over head" draws a small bar over each hero. **Skills:** tags show as coloured chips.
- **Bosses use the tier picked on the Play tab** (minimum 3, maximum your highest). The hideout portals show it, and the live server honours it.
- The "Start a new season" button only shows in test builds.

## 2026-11-25: Batch 2, death rework (Samuel)
- **Timer pauses** while no hero is standing: in solo while you're dead, in co-op only once the whole party is down.
- **Respawn button** (usable after 1 s): costs 10 s of rift time, +5 s for each further death in the run, up to 30 s. In Endless it costs nothing extra, because Endless spends lives. If nobody presses it for 60 s, it respawns automatically (for disconnected guests).
- **Revive:** an ally standing on your grave marker for 2 s brings you back at 50% life with no penalty. A ring fills on the marker as they revive you.
- **Death recap:** the panel shows the killing blow and up to 5 sources of the damage you took in your last 6 s. Melee hits, shots and ground effects are labelled with the enemy's name (and elite), thorns, molten or volatile.

## 2026-11-25: Batch 3, difficulty and rift length (Samuel)
- **Tier curve (Diablo-like):** enemy life doubles every 5 tiers (×1.1487 per tier) and damage rises ×1.5 every 5 tiers (×1.0845 per tier), all the way to T30. The old curve was ×1.4 life per tier. **Mid tiers are now much easier:** T10 life is ×3.5 (was ×20), T20 ×13 and T30 ×56. Expect to climb tiers much faster. If that feels too easy, raise the base instead of the curve.
- **Longer rifts:** progress needed 420 → 900, packs 80 → 100, timer 7 → 12 min. A bot at its right tier now finds the guardian at about 7–9 min. Fast-clear unlocks: under 4 min unlocks +3, under 6 min +2.
- The guardian test moved to T22 so geared heroes still see every attack.

## 2026-11-25: Batch 4, runes by level and the passive tree (Samuel)
- **Runes unlock by character level.** The first rune comes when the skill unlocks, the last at level 30, and the rest are spread evenly between (`runeLevel`). Use counts no longer matter.
- **Passive tree** (data/passives.json, generated by tools/gen_passives.py): each class has 28 nodes. There are 3 branches (offence, defence, utility), each with small nodes, a notable, a side fork with a second notable, and a **keystone that changes a skill** (e.g. Ring of Fire: Cleave hits all around you; Arc Conduit: Chain Lightning +3 jumps; Twin Turrets: +1 turret). Crossroads nodes link neighbouring branches. Nodes must link to the start or to a node you have. A refund must keep the tree connected, and respec is free.
- **Points:** one per Paragon level, so the tree opens at level 30 once all skills and runes are unlocked. Samuel chose to keep Talents (from Trials) and Paragon stats alongside it.

## 2026-11-25: Batch 5, buff visuals and boss pathing (Samuel)
- **Big enemies (radius 10+) path around walls.** They follow a wide flow field (`flowFieldWide`) that keeps away from walls, use 8 directions, and keep pathing even when close unless they have a clear line to you. Samuel's report: standing behind an obstacle made the King walk into it. Tested: the King now reaches you around a wall (2 px vs 112 px before).
- **Buff visuals.** Self buffs with a duration show on the hero: Storm Avatar grows the hero and adds blue arcs, Phoenix Form gets a flame halo, Iron Skin a metal sheen, Mana Shield a bubble, Smoke Veil fades the hero, Overcharge crackles.

## 2026-11-25: Batch 6, loot (Samuel)
- **Skill-changing legendaries (12).** Each one is tied to one skill (`skill` field, no tag) and changes its shape: Sunwheel Gauntlets (Searing Strike hits all around), Crown of Lances (8 lances in a ring), Ram's Bulwark (Shield Bash hits all around and pulls), Cinder Step, Raven Wheel, Boomerang Femur, Knife Storm Vest, Stormcoil, Orbit Lens, Halo of Missiles, Rivet Wheel, Whirling Mallet. New `circle` param: a projectile volley spreads evenly all around. They lean strongly toward the class that has the skill (×0.15 for other classes).
- **Generic 2-piece sets (7)** for any build: Wanderer, Sentinel, Hunter, Pilgrim, Zealot, Tinker, Aegis. Bonuses use a `stats` block (same keys as boons).
- **Concord Band** (ring): every set needs one fewer piece, with at least 2 worn. Only the Ossuary King drops it (`chase` legendary, `chasePool` mint option, weight 8, about 7% of King legendaries). It can't go in the reliquary.
- **Defence:** barrier (% of life as an overshield, refills after 4 s without a hit), block chance (halves a hit), and "less damage taken" affixes. Caps: 60% barrier, 50% block, 50% less damage.
- **Boons:** 10 new, 6 of them trade-offs (Glass Cannon, Berserker, Juggernaut, Overclock, Daredevil, Ruthless); the upside is bigger than the downside. Trade-off boons show a red border.
- **Looks:** each set has its own colour on its icon, border, name and bonus box, plus a letter badge. The bag has a Sort button (rarity, quality, set, slot). A brainstorm on making looks feel special went to Samuel as a doc.

## 2026-11-25: Batch 7, workstation tabs in the hideout (Samuel)
- **Gear has sub-tabs:** Items (equip, compare, scrap), Blacksmith (rerolls, slot upgrades, scrapping, Echo Cores, Gilded Chisels), Jeweler (rift gems), Reliquary (legendary powers, boss trophies), Stash (storage, Arsenal). **Skills has sub-tabs:** Skills, Talents, Passive tree, Paragon.
- **Each workstation opens its own sub-tab** (`sub` on the station in hideout.json). Two new stations, Jeweler and Reliquary, with their own art. The Menu button opens wherever you were last.

## 2026-11-25: Loot by level (Samuel)
- **Drops follow the hero's level** (`RIFT.lootLevels`): rares ramp in from level 5 (full at 12), legendaries from 20 (full at 28), sets and mythics at 30. A forced reward a hero can't get yet becomes the best rarity they can (`capRarity`): a set at level 22 is a legendary, at level 10 a rare. The server uses its own record of the hero's level. Crafting set pieces with King's Shards also opens at 30.
- Item level already follows the hero's level (level + tier/4, capped at 30), so stats grow as you level.

## 2026-11-25: Looks 1 and 2 (Samuel picked every idea in the looks brainstorm)
- **Drops:** legendary, set and mythic beams are taller, in the set's own colour (red for primal, gold core for ancestral), with a pulsing floor ring and motes. Dropped set pieces use the set-tinted icon and name colour.
- **First find:** the first time you pick up a legendary power or a set piece, a card shows it and adds it to your **collection** (`profile.codex`, account-wide, kept across seasons; the server records it from accepted saves, including scrapped finds; old saves start with what they own).
- **Bag:** ancestral items shimmer gold, primal items pulse red.
- **On the hero:** 4+ pieces of a set dress the hero in the set's colours (premium armour still wins; "Set looks on hero" toggle in Settings). A full 6-piece set adds a ring and sparks. Legendary weapon: glowing embers (crimson for mythic). Legendary helm: a gold glint. Legendary boots: an ember trail. Primal: a red ember; mythic: crimson motes.

## 2026-11-25: Looks 3
- **Collection** (Journey → Collection): every set piece and legendary power ever found, by set and by class, across seasons.
- **Free set looks:** finding every piece of a set unlocks its colours as a free look (Looks → Set looks; dye id `set:<id>`, checked against the collection on the server). Paid looks stay in the Shop, so earned looks don't replace them.
- **Showcase** station in the hideout: your hero on a lit plinth in your current gear look (co-op visitors see the host's). It opens the Collection.
- **Bag:** a chip per set in your bag; tap one to fade everything else.

## 2026-11-25: Talent subclasses (Samuel: "like PoE2 Ascendancy")
- **Each class has 3 subclasses** (data/talents.json, generated by tools/gen_talents.py). Ashknight: Pyreblade, Bastion, Warlord. Gloomstalker: Deadeye, Hexer, Beastmaster. Stormcaller: Tempest, Arcanist, Chronomancer. Bonewright: Artificer, Juggernaut, Scrapper.
- **Each subclass tree has 8 nodes:** 5 stat nodes (5 ranks each), 2 notables that change skills (for example Wildfire: fire skills ignite; Shield Wall: Shield Bash hits all around), and a capstone (for example Living Pyre: fire skills +50% damage; Undying: once a minute, survive a killing blow). Nodes open at 0, 6, 12 and 20 points spent. With all 30 Trial points you can fill the tree, so the choice is which subclass you pick.
- **Respec rules (Samuel):** the passive tree stays free to change. Talents can't be refunded one at a time. A respec, or switching subclass, clears the tree, and the points come back when you beat your best Trial again (`trialRe`). Until then the Trial portal offers your best Trial instead of the next one. Picking your first subclass is free.
- Old talent ranks from the previous class trees are refunded on load.

## 2026-11-25: Hideout stations for each tree (Samuel)
- **Talent Altar** (opens Skills → Talents) and **Star Chart** (opens Skills → Passive tree; Paragon is the next sub-tab). Each shows your unspent points under it ("3 points to spend", "pick a subclass"). The Skill Shrine now opens only skills and runes.

## 2026-11-25: Difficulty Obelisk (Samuel: "set the difficulty and that applies for all activities")
- **One tier on the character** (`c.tier`, 1 up to your highest tier). The Obelisk station in the hideout sets it, and so does the Rift Board's tier picker. Rifts, bounties, Endless, the Gilded Vault and both chase bosses (minimum T3) use it. Each portal shows the tier it will open.
- **Trials keep their own ladder** (the next Trial, or your best Trial while you earn talent points back), because Trial tiers are what give talent points.
- The vault used to always run at your highest tier. It now uses the chosen tier, clamped on the server.

## 2026-11-25: Hideout layouts, free decorations and design codes (Samuel)
- **4 preset layouts** for every hideout theme (data/hideout.json `layouts`; chosen in Decorate → Layout): **Classic** (as before), **Compact** (everything a few steps from where you arrive), **Circle** (portals ringed round you, workstations round them) and **Grand** (Classic plus 36 free props: banners, torches, rugs, shelves, a campfire...). Grand replaces your decorations, so with any placed it asks for a second tap. Layouts move stations and portals only; the room shape comes from the theme. Spots land on the nearest open floor tile.
- **8 new free decorations:** bookshelf, weapon rack, cauldron, lantern, training dummy, campfire, mushrooms, potted fern.
- **Design codes:** Decorate → Share shows your code (`RIFTHOME1:` + base64 JSON of theme, layout and decorations) with a Copy button, and takes a pasted code. Anything you don't own (a premium theme or decoration), or that doesn't fit the room, is left out and the toast says what was skipped. The server applies the same checks (`hideout` op with `design`).

## 2026-11-25: Three flashy premium hideout themes (Samuel: "multiple rooms, or on a mountain, or pillars sticking out of lava with bridges")
- **Lava Bastion:** every station and portal stands on its own basalt pillar in a flowing lava sea, joined by rope bridges along a spanning tree (shortest links first). The room is built around the chosen layout (`hideoutPads`), so every layout works. Embers rise and the lava glows at each pillar's foot.
- **Skyreach Summit:** a snowy plateau above the clouds at dusk. Clouds drift past below, snow blows across, and any spot near the edge gets its own ledge joined to the summit.
- **Grand Manor:** six parquet rooms (3 by 2) joined by archways, each with its own rug and chandelier, and sconces along the walls.
- The lava and summit rooms are open-air: no walls, the void shows a live layer under the map (`MapTheme.open`), and floor edges drop away as rock columns. All three are priced like the other premium themes (data/shop.json).

## 2026-11-25: Shop previews for the hideout (Samuel)
- **Themes:** "Visit" in the Shop takes you to your hideout in that theme, keeping your layout and decorations. Nothing is saved. A bar at the top offers Buy (tap twice) or Back to my hideout. Starting any run ends the visit. It works only when you're on your own, not in a co-op room.
- **Decorations:** Preview shows the decoration next to your hero in the Shop's preview box.

## 2026-11-25: The game is called Riftbound (Samuel)
- Renamed on the title screen, page title, installed-app name, privacy page, server log and docs. Save keys, the repo name and the GitHub Pages address stay `rift-arpg`, so existing saves and links keep working.
- 2026-11-25 (Samuel): co-op own-hero prediction waits for a co-op playtest (brief conflict 1 stays as approved). Saves stay in browser storage with Google Drive sync, no IndexedDB move (brief conflict 2 closed).
- 2026-11-25 (Samuel): the server keeps item checks only and will never replay runs (brief conflict 3 closed). Levels and clear times stay trusted within limits.

## 2026-11-25: Going online, and the weekly leaderboard (Samuel: "Now", "Build it when we go online")
- The live build was checked end to end on a local server: two players sign in, the host's layout and other new hub ops save on the server, a room code joins, both enter a co-op rift and return to the hideout. Fixed a crash when a guest's view drew a frame before their hero arrived.
- **Weekly leaderboard** (live build only, Play tab under the weekly rift button): the 10 fastest solo clears of this week's seeded rift, with class filter chips and your own rank. `GET /api/weekly?week=YYYY-Www` on the server. Times are trusted, not replayed (Samuel chose item checks only), so it suits friends rather than a public ladder.
- Hosting itself needs Samuel's own Render, Upstash and TURN accounts (DEPLOY.md).

## 2026-11-25: Loot filter rules and presets (Samuel: "Yes: slot, set, affix, presets")
- On top of the rarity filter (Settings → Loot filter): **hide slots**, **sets to keep** (pick any and other sets are hidden; none picked keeps every set), and **wanted affixes** (rares and legendaries must have at least 1, 2 or 3 of them). Mythics and primals always show. Hidden items are auto-scrapped as before.
- **Presets:** save up to 5 named filter + rule sets and switch with one tap.
- The rules ride in the player setup, so co-op runs agree on them; the server cleans unknown values (`cleanRules`).

## 2026-11-25: Scrap workshop (Samuel: "Upgrades and crafting")
- **Bring an item up to your level** (Blacksmith, select an item): base damage or armour and flat affixes grow as if it had dropped at your level. Cost per level gained: common 1, magic 2, rare 4, legendary/set 10, mythic 25 materials; ancestral or primal costs double.
- **Random rare (60) or legendary (300) for a slot you pick**, at your level. Rares from level 5, legendaries from level 20, following loot by level. Seeded from the craft count, so the server makes the same item.
- Balance guess: a scrapped legendary gives 20 materials, so about 15 scrapped legendaries buy one targeted legendary. Untested in real play.

## 2026-11-25: Co-op playtest fixes (Samuel: boss didn't spawn after a full clear; leaving the app drops players)
- **Guardian progress**: small maps (Catacombs) spawned only about 60% of the progress needed, so the rest had to come from ambush waves. The need is now capped at 85% of what spawns (`progressCap`), and if nothing that counts is left alive the guardian opens anyway. Test: a full clear fills the bar on every map, tier and mod set.
- **Rejoin**: when the link drops (a phone sends the app to the background), a guest keeps retrying the same room for 2 minutes and gets its old seat back (matched by a per-session token), rejoining the run from a snapshot. The host re-registers its room code when the app comes back. Hosting on Cloudflare doesn't change this: the TURN relay only helps phones on different networks connect.

## 2026-11-25: Tiers to 50 (Samuel: "Extend to T50, same curve")
- Samuel was clearing T20 at level 24, and T30 was only about 4x T20's enemy life, so a geared hero would run out of tiers. Tiers now go to 50, with enemy life still doubling every 5 tiers (T30 ×56, T50 ×892 vs T1) and damage still +8.45% per tier.
- Abyssal rewards keep growing: primal chance keeps rising per tier (about 3.9% at T50), ancestral reaches its 40% Abyssal cap around T35. Untested with a fully geared hero.

## 2026-11-25: Tiers to 100, ancestrals from T30, primals from T70 (Samuel)
- Samuel: "go up to T100 with the same curve. Primal should only start dropping around 70 with ancestral somewhere between max level of character and primal." Read as: ancestrals from T30 (the level cap), primals from T70.
- Enemy life still doubles every 5 tiers: T50 ×892, T100 about ×900,000 vs T1. Enemy damage +8.45% per tier (T100 about ×3,000). Balance flag: hero power has to grow that far too; untested past T25 with real gear.
- Ancestral chance: 5% at T30, +1% per tier, Abyssal cap 40% (reached at T65). Primal: 0.5% at T70, +10% of that per tier (2% at T100). Pity counters only count runs on tiers where that quality drops, and now only pay out there. The Pale Seraph still guarantees its two ancestral items at any tier, and Hallows still make an item ancestral.
- Legendary odds stop growing at T50 (×8.35); without the cap, T100 drops would be about 63% legendary or set.

## 2026-11-25: Cloud saves on Cloudflare (Samuel: "Cloud saves on Cloudflare", "Migrate")
- Replaces Google Drive sync on the Cloudflare site (GitHub Pages keeps Drive sync). Google's in-browser sign-in lasted an hour and often failed to renew on iPhone, so a device could play for hours without syncing.
- Sign in with Google once; the backend (functions/api) checks the token with Google and sets a year-long signed cookie. One save per Google account in the R2 bucket riftbound-saves (keyed by a hash of the account id), with a revision number: a write on top of an old revision is refused and the device compares again.
- One device at a time: the playing device holds a lock (heartbeat every 45 s, free after 90 s quiet). Opening on a second device asks "Take over?"; the first device then stops saving and says so.
- Migration: the first sign-in compares this device's save with the old Google Drive save (read once with the same sign-in) and keeps the one with progress, or asks if both have some.
- Earlier choice "keep localStorage + Google sync" is replaced for the hosted site. Tests: test/cloud.test.ts (backend), browser check with two devices on a local stand-in.

## 2026-11-25: Redeem codes (Samuel)
- Shop → Redeem code adds Aether once per account. Codes live in data/shop.json as hashes only. First code: 100,000 Aether for Samuel (given to him in chat, not stored in the repo).
- Theme visits were refused on hosted builds even when alone (co-op being available counted as being in a room). Fixed.

## 2026-12-05: Character builder, slice 1: appearance data and save (Samuel: "full character builder like Baldur's Gate 3")
- Each character has its own `look` (CharSave.look): name, body type, height, head shape, face, skin tone, eye colour (second eye for heterochromia), brows, hair style and colour, facial hair, up to 3 scars/tattoos/markings with an ink colour, and voice. Options live in `data/appearance.json`; logic in `src/sim/look.ts`.
- Male or female base body per character (Samuel). Any hair, beard or other option works with either; sliders shape the chosen sex's base body (0 = that base). Class defaults: Gloomstalker female, others male.
- Fine-tune sliders on top of the presets (Samuel wants enough detail for full body/face customisation, and a 3D hero later): 34 sliders for body (height, weight, muscle, shoulders, chest, bust, glutes, waist, hips, leg and arm length, neck length and width, hands, feet), head (size, forehead, cheekbones, jaw, chin, ears, ear tips), eyes (size, spacing, tilt, depth, brow height) and face (nose length/width/bridge/tip, mouth width, lips, age). Stored as whole numbers -100..100 (0 = the preset shape, zeros not saved). Renderers keep every value inside a natural, rounded range (Samuel: bust and glutes must stay rounded and natural). Renderer-agnostic: the 2D painted hero and a future 3D hero map them their own way.
- Saved by the `look` hub op, so the offline file and the live backend store it the same way. Bad or unknown values are cleaned to the class default, never refused with an error; names keep letters, digits, spaces, ' and -, up to 16.
- Co-op: the look rides in PlayerSetup like cosmetics, so guests see it. The sim copies it but never reads it (a test plays two different looks and checks the game is identical).
- Until the builder is opened, every class has its own default hero (data/appearance.json `defaults`).
- Drawing: the builder will draw against the layered hero-part API the painted-art work documents here. Needed from it: body (by body/height), head (shape + skin), face details (eyes, brows, marks), hair back and front layers, facial hair, so armour, wings, capes, weapons and dyes still layer on top. Until it exists, slice 2 stubs the preview with the current pixel hero.
## 2026-12-05: Painted graphics, slice 1 (Samuel: "proper graphics", all still drawn in code)
- **Renderer:** the world is now drawn straight onto the screen canvas at full device resolution (scaled by `pix`), not into a low-res buffer that gets upscaled. The camera snaps to device pixels, so painted art scrolls smoothly. Enemies and maps are still pixel art until their slices land.
- **Paint helpers** (`src/client/paint/paint.ts`): lit gradient fills with soft coloured outlines (`poly`, `blob`, `capsule`, `ellipse`, `stroke`), cached soft shadows and additive glows, and `flat(color, f)` for hit flashes and silhouettes. Light comes from the top left.
- **Lighting** (`paint/light.ts`): a low-res darkness layer (1 px per 3 world units) with soft holes for heroes, fire, projectiles and loot beams, plus coloured glows. Rifts are darker than the hideout; the Gloom modifier darkens more.
- **Particles** are soft glowing motes (bright colours) or soft discs (smoke), glow capped at 260 per frame for phones.
- **Painted heroes** replace the pixel heroes in the rift, hideout showcase and Looks preview. All armour, dye, set-colour, cape, wing, weapon and adornment cosmetics map onto them.
- **Hero part API** (`paint/hero.ts`, for the character builder and later gear art):
  - `HeroLook` = class + palette + one part id per slot + cosmetic extras + optional `body: HeroBody`.
  - Slots: wings, cape, back, hairBack, legs, torso, arms, head, face, beard, hair, headgear, adorn, weapon. `registerHeroPart(slot, id, draw)` adds or replaces a part; `heroParts(slot)` lists ids.
  - Layer order facing the camera: wings, cape, back, **hair back, arm (far), legs + torso, head, face, beard, hair front**, headgear, adornment, arm (near), weapon. Facing away it reverses so the back, cape and wings are on top.
  - Parts read joints from the `Rig` (hip, chest, head, shoulders, hands, feet, facing, walk phase); build widens the legs and torso and shoulders, height scales the whole hero (`BUILD`, `HEIGHT`).
  - `paint/body.ts` draws every option in `data/appearance.json` (6 head shapes, 8 face presets, two eye colours with glow, 6 brows, 12 hair styles with back and front layers, 8 beards, 10 marks). The builder maps its `Look` to a `HeroBody` (ids plus resolved colours) and sets `look.body`; with no body, each class uses its own default (same as the builder's class defaults).
  - `heroLook(cls, cos)` in `cosdraw.ts` builds a HeroLook from cosmetics; `drawHeroCos` draws it and returns `{ h }`.
- Helmets are open-faced and hoods show the face, so the builder's faces stay visible.
- Size: +30 KB for the offline file.
- **Next slices:** maps and walls, enemies and bosses, skill VFX, UI chrome and item icons, hideout, pets and the Colossus.

## 3D world, low-poly look (test build, 2026-12-06)
- Samuel tried realistic MakeHuman heroes in the game (first over the 2D map, then in a stone crypt) and chose to go back to the style of the first 3D look test: flat-shaded, code-built low-poly models. The realistic hero prototype is shelved (it stays in project files under shots/3d/mh/); its modules and the baked MakeHuman assets left the game build (about 1.4 MB instead of 4 MB).
- `src/client/three/models.js`: every model as primitives (box, capsule, sphere, cylinder, cone), one shared flat material per colour. Builders return `{ g, anim(st) }` with st = { t, moving, speed, atk (1 to 0 through an attack), wind (0 to 1 windup) }. 4 heroes, 10 enemy kinds (pylon falls back to a crystal in world3d.js), raven, imp, constructs.
- `src/client/three/world3d.js` draws the whole world: instanced flagstones and wall courses from the tiles (walls with floor to the north stay one course high so they never hide a room; other walls fade near your hero), black rock caps, braziers with 5 shared real lights, bone piles, cold moonlight with soft shadows, exp fog, ACES and bloom. Heroes, enemies, summons, projectiles, telegraphs, hazards, zones, loot (gem plus beam), swing arcs, rings, lightning and the game's own particles are all 3D. Game px map to world units by U = 0.25 (x to x, y to z).
- Camera: fixed 3/4 angle (offset 0, 40, 33), FOV 40, about 24 units of floor across the screen's short side. It follows the 2D camera's smoothed target, so input, aim and the sim are unchanged; `toWorld` raycasts through the 3D camera.
- The 2D canvas only draws the vignette, HUD and text when 3D is on. World text (damage numbers, loot names, elite names) and life bars are placed with `v3d.project()`.
- Still 2D: the hideout, pets, dash afterimages and gear marks. Settings toggle "3D heroes (test)" switches the whole 2D renderer back.

## 2026-12-06: Character creator on the low-poly 3D hero (Samuel: "redone based on the updated 3d poly")
- The builder preview is now a real 3D hero in the game's low-poly style (src/client/three/preview3d.js): drag to turn, a Face button frames the head, rebuilds live as you change options or drag sliders. If WebGL is unavailable it falls back to the flat portrait.
- `src/client/three/dress3d.js` dresses the class model from the Look: skin and hair colour, head shape and jaw, ears (pointed), eyes (two colours, glow), brows, nose, lips, age lines, 10 marks, 8 beards, 12 hairstyles, sex and build, height, bust and glutes (small rounded shapes, kept natural), the proportion sliders that read in low-poly (shoulders, weight, muscle, height, legs, head size, face sliders). Sliders that don't read at this scale (neck, hands, feet, waist, hips, arms) are stored but ignored for now.
- The same Look is read in game (world3d.js: actor key includes the look; `p.look` comes from the sim player), so co-op guests are dressed too. `hideHelm` hides the class headgear. models.js tags headgear (`userData.lk = "gear"`) and the stand-in face (`"face"`).
- Look data stays renderer-agnostic; the 2D painted hero path (lookToBody) is no longer needed once the hideout is 3D.
## Low-poly rebuild, round 2 (skills, cosmetics, hideout, zoom; 2026-12-06)
- Camera zoom: mouse wheel, or Closer/Wider in Settings; saved per device (`riftbound.zoom`). PC starts wider (32 units across the short side) than touch screens (24).
- `three/vfx.js`: 3D effects spawned from sim events (`v3d.event`, forwarded from `handleEvent`): blade trails, novas, shocks, pillars, fireballs, lightning, bone spikes, debris, sparks/glows/smoke. `world3d.js` adds a model per skill projectile, hazard visuals per skill (fire pillar, storm cloud, hex rain, ice), self-buff auras, burn/slow/shield marks on enemies, and premium effect-style trails (`o.style`).
- Cosmetics: `three/look3d.ts` turns CosChoice into a palette P for the hero builders in models.js (armour skins restyle everything, dyes recolour cloth, weapon skins add a tip flourish and glow, overlays: crown/horns/antlers/spikes/ice/skulls), wings (`wings()`), armour auras, legendary gear marks, and pets (`pet()`).
- Hideout: `three/hideout3d.js` builds the 14 stations, 7 portals, 26 decorations and each theme's dressing (carpet and pillars, rune circle and floating crystals, lava sea, cloud sea, rugs and chandeliers) from the same spots and decor the sim uses. The Showcase shows the owner's hero on a plinth. Labels stay 2D via `labels` with a height.
- The character creator is being rebuilt on the low-poly heroes by the character builder thread; it adds its own file and hooks into the hero builders (palette argument P, optional look).

## 2026-12-07: Creator is presets only (Samuel); bust and glutes reshape the clothing
- Samuel chose presets over sliders. The builder now shows short pick lists (Weight, Muscle, Bust, Glutes, Jaw, Cheekbones, Ears, Ear tips) from `data/appearance.json` "steps"; each pick is stored as a slider value, so the saved Look and the renderer-agnostic schema are unchanged. The other sliders stay in the schema (saved, ignored by the UI). The dice picks presets only.
- Bust, glutes, waist, hips and chest reshape the hero's armour or clothing as one: dress3d.js swaps each torso cylinder or box for a finer copy and pushes its vertices with one shared falloff, so plate, cloth, belts and tabards move together and nothing pokes through.

## Creator trimmed (2026-12-07)
Tabs are now Body (sex, build, height, skin tone, weight, muscle), Head (head shape, eye colour, headgear, hair, hair colour, facial hair), Marks, Voice. Face, Eyes and Beard tabs, the jaw/cheekbone/ear presets, and the Bust and Glutes presets are gone (the data fields stay valid). Bust and glutes are fixed at the average for the body type; old saved values are ignored in the 3D hero. Stormcaller bust fix: the chest height was measured from the belt ring instead of the torso, so the bust sat at belt level.
## 2026-12-05: Sound engine, slice 1 (engine, mixer, new SFX)
- Code in src/client/audio/: engine (one AudioContext, master limiter, music/sfx/ui/ambience buses), sounds (the bank), events (sim event → sound, the one hook main.ts calls), mixer (volume sliders), voice (hero barks per voice preset). src/client/audio.ts is the public face.
- Every sound is synthesized in code and rendered once into a buffer with OfflineAudioContext at 32 kHz, in the background after the first tap. Playing is one buffer source + gain + pan, which keeps iPhone CPU low. A sound asked for before it is rendered is skipped once.
- Voice limit 18 on iPhone, 32 elsewhere; loot and bosses steal slots from hits and swings. Per-sound cooldowns and copy limits stop hit spam.
- Positional: pans by x offset from your hero and fades out past ~700 units. Loot pans but never fades.
- iPhone: unlock on tap, resume after the app is backgrounded or interrupted, audio session "ambient" (silent switch mutes it, your own music keeps playing).
- Volumes are per device (localStorage rift-arpg.audio.v1); the existing Sound on/off stays in the profile.
- Audio reads sim events only and never writes to the sim, so lockstep stays deterministic.
- Next slices: adaptive music (hideout, rifts, guardians, bosses), ambience per map.

## 2026-12-06: Sound engine slice 2: recorded sounds mixed with the synth (Samuel)
- Samuel chose a mix: free recorded CC0 sounds layered under/over the synth for the core sounds (hits, kills, skills, loot, bosses, UI). Synth keeps element flavour and variety.
- 28 sound groups (about 260 KB of 48 kbps mono MP3, base64 in src/client/audio/samples.gen.ts so the single-file build still works; build grew about 350 KB). Rebuild with `node tools/pack_sfx.mjs SQ=.. KI=.. KZ=..` from tools/sfx-manifest.json. Credits in tools/SFX_CREDITS.md. All CC0, no credit needed.
- Engine decodes the takes once at 32 kHz, then bakes layered sounds as before, so playback cost is unchanged. A missing sample is skipped and the synth layers still play.

## Low-poly look across the whole game (integration)
- One branch carries everything: character builder (PR #1) + low-poly 3D world (PR #3, already inside #1) + sound engine (PR #2). Merge it as one PR, then close #1-#3 as superseded.
- 3D is the default view in every build (Settings "3D view" can still switch to the old flat view as a fallback when WebGL is missing).
- Shop try-on and Looks → Outfit previews now draw your 3D hero with your Look, armour, dye, weapon, wings and pet (preview3d `set(..., {wings, pet})`). Skill-effect and decor previews are still flat 2D.
- Look data is unchanged and renderer-agnostic; old saves (sliders) load through `cleanLook`.
