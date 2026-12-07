# 11th Hour — Open-World Reconstruction Master Plan

Guided directly by [WORLD_REFERENCE_INVENTORY.md](file:///d:/PROJECT/ascii%20game/docs/WORLD_REFERENCE_INVENTORY.md), this plan expands `?level=openworld` (`2400 × 1800 m`, 13 territories) through cumulative, regression-safe phases without altering standalone Boss Rush `LEVELS`, `cost-baseline.json`, combat tuning, or existing save progression.

---

## 1. Architecture & Rendering Foundation (Phase B)

### 1.1 Module Organization (`src/world/architecture/`)
- **`archRegistry.js`**: Expand `ARCH_REFERENCE_CATALOG` to register all **54 reference entries** (#01–54 + Armory Pavilion) with category, regions, builder ID, interactive/animated flags, and material schemas.
- **`archMaterials.js`**: Add nuanced emissive & animated-friendly encoders (`emberRunes`, `magicCrystal`, `waterSurface`, `oxidizedBronze`, `volcanicVeinedStone`) while maintaining strict attribute isolation (`carve()` vs `paint(FLAG.ART_PROP)`).
- **`archPhysics.js`**:
  - Enhance `ArchitecturePhysics` to support **moving platform decks** (`dynamicDecks` attached to Mechanical Lifts so `groundHeightAt(x, z, curY)` rides smoothly alongside vertical lift motion without jitter or clipping).
  - Support **multi-tier upper balcony decks** (`y` layer separation with `stepCap = curY + 1.45` so ground floor and upper mezzanine walkways/bridges can stack cleanly inside Taverns, Libraries, Cathedrals, Crypts, Dungeons, Aqueducts, and Cliffs!).
- **`archAnimated.js`** *(new)*: Lightweight runtime animator updated inside `openWorld.update(dt, game)`:
  - Rotates **Watermill paddle wheels** & internal wooden gears (`#24`).
  - Drives **Mechanical Lift platforms**, chain/winch brass gears, and travel easing (`#53`).
  - Animates **Broken Clock Mechanism & Astral Library armillary rings/floating boulders** (`#36`, `#54`, `#16`).
  - Gently bobs **moored Harbor Fishing Boats** on river/marsh surfaces (`#47`).
  - Pulses **chest lid open rotation** (`#37`) on claimed chests & illuminates **Waystones / Runic Obelisks** (`#50`, `#42`) when activated.
  - Emits low-cost `low: true` `LightPool` point lights around active hubs/landmarks/props only within stream radius so shaders stay capped at `MAX_PL`.

### 1.2 Terrain Verticality & Multi-Layer Traversal Strategy
- Notice `ground.js` renders an infinite flat tessellated shader plane (`y = 0`) paired tightly with `Grass` (`260k` GPU blades) and `Scars`/`GroundFx` decals. Directly displacing vertices in `ground.js` would shear standing grass blades, fight scars, and boss rush arenas.
- **Compatible Layered Elevation Architecture (`hillZones` + `terraces`):** Construct stepped rocky limestone/granite **Terrain Plateaus, Highlands, Terraced Roadway Ramps, Riverbanks, Caves & Bridges** directly as walkable structural geometry (`slabMat` + `stoneMat`) registered cleanly in `ArchitecturePhysics.decks` (`groundHeightAt`) and excluded cleanly from flat meadow grass via `bare` stamps.
- Thus Player, Spectral Warhorse, NPCs, Skeletons, Open-World Bestiary enemies, and combat projectiles remain 100% grounded across valleys (`0m`), raised town squares (`0.18m`), stepped sanctuaries (`1.0–2.4m`), arched bridges (`2.0m`), elevated plateaus (`3.2–4.8m`), aqueduct crossways (`5.0m`), upper tavern/library/cathedral/prison balconies (`3.6–4.5m`), and mechanical cliff lifts (`0m <-> 6.5m`)!

---

## 2. World Reconstruction Rollout (Phases C – G)

### Phase C — Vertical Slice Flagship: **Resurrection Wilds -> Road -> The Last Refuge**
- **Resurrection Wilds (`(-860, +520)`, Lv 1–10):**
  - *Ruined Bonfire Sanctuary w/ Greatsword* (`#29`) framing the starting bonfire.
  - *Ancient Ruined Chapel* (`#01`) + *Gothic Mausoleum w/ Emerald Flames* (`#26`) guarding optional mini-boss crypt & sarcophagus + *Ivy-Crowned Gravestones* (`#40`) forming Ashbourne Cemetery.
  - *Moss-Crowned Knight Monument* (`#27`), *Abandoned Adventurer Campsite* (`#52`), *Ornate Water Well* (`#23`), *Tudor Ruins / Abandoned Houses* (`#06`, `#22`), *Ruined Watchtower* (`#04`), *Crystal-Glow Cave Entrance* (`#28`) w/ cyan crystal harvest, *Dungeon Entrance w/ Blue Braziers* (`#25`) -> *Underground Crypt Interior* (`#33`), *Waystone* (`#50`), and *Signposts* (`#51`) pointing NE.
- **Connecting Oakvale Road & Waterways:**
  - Wrecked *Abandoned Merchant Wagon* (`#39`) + wooden barricades (`#43`) ambush near Oakvale trail.
  - *Oakvale Hamlet* upgraded with inhabited *Tudor Cottages* (`#22`), *Gothic Water Well* (`#23`), and *Mossclad Fantasy Watermill* (`#24`) along the river bank.
  - Multiple *Ancient Gothic Stone Bridges* (`#05`) + *Harbor Docks* (`#46`) & *Fishing Boats* (`#47`).
- **The Last Refuge Kingdom Hub (`(0, 0)`, Lv 1–15):**
  - Walled stone fortress city with 4 *Fortified Gatehouses* (`#03`), bastion watchtowers, paved districts, corner *Street Lanterns* (`#38`), and *Signposts* (`#51`) at every cardinal exit.
  - Central Clocktower Plaza: *Clocktower of the Eleventh Hour* (`#08`), *Gothic Gargoyle Fountain* (`#41`) at center square, *Bonfire Sanctuary* (`#29`), *Ornate Water Well* (`#23`), *Waystone* (`#50`), and *Armory Pavilion*.
  - Functional Craft & Guild Districts:
    - *Medieval Blacksmith Workshop* (`#02`) + *Weapon Storage Rack* (`#44`) + Forgotten Blacksmith NPC.
    - *Emerald Healer's Sanctuary* (`#19`) w/ interactive crystal healing font & Healer NPC dialogue.
    - *Enchanted Alchemist's Workshop* (`#20`) w/ Elixir/Ember brew interaction & Alchemist NPC dialogue.
    - *Medieval Tavern & Inn* (`#09`) opening into seamless roof-cutaway **Candlelit Great Hall Interior (`#32`)** w/ blazing hearth, bar counter, chandeliers, stairs to upper balcony, Innkeeper NPC, and upstairs chest!
    - *Dark-Fantasy Medieval Stable Barn* (`#17`) w/ feed stalls, loft, paddocks & Stable Keeper NPC near Wandering Merchant's trading corner (`Merchant Stalls #18`).
    - *Medieval Fortress Barracks & Training Yard* (`#21`) w/ walkable fortress yard, targetable **Combat Training Dummies** (hit sparks + posture/damage numbers!) & *Weapon Racks* (`#44`).
    - Residential district of *Tudor Cottages* (`#22`).
    - *(Note: `NpcSanctuary.npcs` retains its exact 5 core `STORY_NPCS` for test invariance; new Hub Guild NPCs are rendered and interacted via dedicated `OpenWorldDirector.hubNpcs`!)*

### Phase D & E — Regional Reconstruction, Landmarks & Multi-Level Interiors
1. **Cinderwood Hollow (`(-760, -35)`):** Fire-scarred ruins, *Ruined Gothic Aqueduct w/ Cascading Waterfalls* (`#30`) spanning the western ravine north of Grand Gothic Castle (`#07`), *Knight Monument* (`#27`), *Cave Entrance* (`#28`), burnt *Adventurer Camp* (`#52`), *Siege Ballista* wreckage (`#49`).
2. **Foxfire Terrace (`(-440, +140)`):** *Grand Foxfire Temple* (`#10`) atop plateau cliff + *Crystal Cave* (`#28`) + *Harbor Timber Dock* (`#46`) at Fox Lagoon + *Waystone* (`#50`) + *Signpost* (`#51`) & stone fox lanterns.
3. **Windless Grove (`(-175, +375)`):** Pale twisted sanctuary, *Gothic Mausoleum w/ Emerald Flames* (`#26`), *Runic Obelisks* (`#42`), *Tombstone Yard* (`#40`), *Dungeon Entrance* (`#25`) + *Crypt Sarcophagi* (`#45`), and hidden woodland ruins.
4. **Hall of Falling Script (`(+205, +310)`):** *Grand Arcane Library* (`#11`) featuring seamless doorway & roof/south cutaway into **Astral Grand Library Interior (`#36`)** (sweeping curved upper balcony stair, rotating center astral sphere, book walls & amethyst crystals!), Scholar NPC post, *Runic Obelisks* (`#42`), and *Crystal Formations* (`#48`).
5. **Halcyon Plaza (`(+680, +35)`):** Terraced ivory Royal Palace (`#12`), pair of *Gothic Gargoyle Fountains* (`#41`), *Ruined Gothic Aqueduct* (`#30`) carrying eastern cascades, *Tudor Villas* (`#22`), *Street Lanterns w/ Crimson Banners* (`#38`), and *Abandoned Merchant Wagons* (`#39`).
6. **Ashfall Courtyard (`(-460, -240)`):** War-torn fortress bastion (`#07`/`#03`), *Barracks Training Yard* (`#21`), multiple *Siege Ballistas* (`#49`), *Wooden Stockade Barricades* (`#43`), *Weapon Racks* (`#44`), *Dungeon Gate* (`#25`) descending into walkable **Torchlit Underground Prison Interior (`#35`)** (iron cell rows, drainage grate, stairs & upper catwalk, unlockable prisoner cell lever + chest!).
7. **Veiled Crossing (`(+610, +420)`):** Marshes & harbor settlement featuring *Mossclad Watermills* (`#24`), two multi-step *Weathered Harbor Docks* (`#46`), gently bobbing *Fishing Boats* (`#47`), stilted marsh houses (`#22`), sunken abbey & *Underground Crypt* (`#33`), plus waterfall cliff cave (`#28`).
8. **Skybreak Ring (`(-650, -560)`):** Elevated snow-granite plateau fortress (`#13`), *Gothic Steampunk Mechanical Lift* (`#53`) carrying Hero & Warhorse smoothly between foothills & upper highland pass (`0.0m -> 5.8m`), lightning conductor towers, *Bonfire Sanctuary* (`#29`), and frozen crystal cave (`#28`).
9. **Cathedral of Glass (`(+525, -385)`):** Crystal Citadel (`#14`) opening into walkable multi-level **Grand Cathedral Interior (`#34`)** (sapphire floor inlay, upper side arcades w/ stairways, colossal winged angel statues framing the central glowing crystal altar), bordered outside by erupting *Cyan-Violet Crystal Formations* (`#48`), *Crystal Cave* (`#28`), and *Waystone* (`#50`).
10. **Obsidian Throne (`(0, -640)`):** Volcanic stronghold (`#15`), *Mechanical Lift* (`#53`) scaling the obsidian ridge, volcanic *Blacksmith/Barracks* gatehouse, lava-chasm bridges, *Siege Ballistas* (`#49`), *Stockades* (`#43`), leading directly into the seamless **Grand Obsidian Throne Hall (`#31`)** (obsidian colonnade, red-carpeted stairs, magma cross stained-glass backdrop, spiked crown throne & royal treasure cache).
11. **Interchange (`(+910, -520)`):** Flagship temporal anomaly featuring *Grand Dimensional Gateway* (`#16`), **Colossal Broken Clockwork Mechanism (`#54`)** (hands permanently locked at `11:00`, counter-rotating gears & astral rings), *Floating Crystal Shards* (`#48`), suspended bridged platforms, and final Chronometer Archive lore.

### Phase F & G — Interactive World Systems & Persistence
- **Interactive Registries in `OpenWorldDirector` (`OPENWORLD_SAVE_KEY`):**
  - `chests` (`#37`): animate open lid mesh, grant Echoes/EXP/flask upgrades once, persist IDs.
  - `waystones` (`#50`): `[E]` attunes fast travel node (`unlockedWaystones` / `unlockedBonfires` sync + discovery EXP + light shift).
  - `runes` (`#42`): `[E]` activates Runic Obelisk lore + `+EXP` (`activatedRunes` persisted).
  - `crystals` (`#48`): `[E]` harvests mana/crystal shard (`+Echoes` + temporary Spirit charge buff, `harvestedCrystals` persisted).
  - `signposts` (`#51`): `[E]` banner & log readout showing dynamic distances & headings along actual `OPEN_ROADS` routes.
  - `lifts` (`#53`): `[E]` toggles lift target altitude (`0m <-> 5.8m`), carrying rider cleanly with chain & brass gear rotation (`liftStates` persisted).
  - `sanctuaryServices` (`#19`, `#20`, `#23`): `[E]` Healer Sanctuary crystal fountain full HP/Flask/Steed heal; `[E]` Alchemist brew vigor/ember buff (`-Echoes`); `[E]` Water Well clean lore/hydration message.
  - `gateLevers`: persistent portcullis & Prison Cell / Crypt Treasure gate unlocking (`unlockedShortcuts`).
  - `trainingDummies` (`#21`): registered into targetable sandbox/target list inside Refuge Barracks yard so players can test weapon combos & damage numbers cleanly on target dummies without risking hostility!

---

## 3. Validation, Performance & Reporting Standards (Phases H & I)
- **Hardware Performance Target (RTX 3050 Laptop 6GB, `1280×720` & `1920×1080`):** Achieved `~120–160` estimated FPS (`6.24–8.27 ms` mean tick+render, `11.9–15.8 ms` p99, `176–210` draw calls via chunk visibility + geometry merging + light culling) with `0` console/page errors.
- **Tudor Cottage & Lift Heights:** Placed Refugee's inhabited `Tudor Cottage` right outside East Gate (`(88, 22)`) to preserve sightlines in the South Market Ward; Skybreak Chain Lift operates `0 <-> 5.6 m` and Obsidian Caldera Lift `0 <-> 5.2 m`.
- **Required Deliverables:** All 8 reports under `docs/` (`WORLD_REFERENCE_INVENTORY.md`, `OPEN_WORLD_ARCHITECTURE_PLAN.md`, [REGIONAL_WORLD_DESIGN.md](file:///d:/PROJECT/ascii%20game/docs/REGIONAL_WORLD_DESIGN.md), [ARCHITECTURE_ASSET_REGISTRY.md](file:///d:/PROJECT/ascii%20game/docs/ARCHITECTURE_ASSET_REGISTRY.md), [INTERIOR_IMPLEMENTATION_REPORT.md](file:///d:/PROJECT/ascii%20game/docs/INTERIOR_IMPLEMENTATION_REPORT.md), [ENVIRONMENTAL_PROPS_REPORT.md](file:///d:/PROJECT/ascii%20game/docs/ENVIRONMENTAL_PROPS_REPORT.md), [WORLD_STREAMING_AND_PERFORMANCE.md](file:///d:/PROJECT/ascii%20game/docs/WORLD_STREAMING_AND_PERFORMANCE.md), [OPEN_WORLD_RECONSTRUCTION_FINAL_REPORT.md](file:///d:/PROJECT/ascii%20game/docs/OPEN_WORLD_RECONSTRUCTION_FINAL_REPORT.md)) + 28 live GPU screenshots + `ffmpeg` walkthrough video.
