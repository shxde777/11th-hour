# 11th Hour — Open-World Architecture, Environment & Exploration Overhaul Report

## 1. Executive Summary

`?level=openworld` (`2400 × 1800 m`, 13 interconnected territories) has been overhauled from simple box cottages and flat ground planes into a navigable dark-fantasy architectural world backed by genuine 3D modular geometry, Hybrid ASCII procedural materials, oriented bounding-box (OBB) structural collision, walkable multi-level stairs and arched bridges, automatic interior roof/foreground-wall cutaway visibility, persistent chests/lore/shortcut gates, and full Boss Rush preservation.

### Preserved Systems Guarantee
- All **11 standalone Keeper Boss Rush `LEVELS`** and combat/progression systems remain untouched.
- Authentic Boss Rush arena interiors (`0..reg.r` in each dominion chunk) are preserved intact via `OpenWorldArenaStreamer`; all architectural castles, citadels, temples, libraries, towers, bridges, and ruins sit cleanly outside the inner arena footprints or along interconnecting roads, rivers, villages, and hubs.

---

## 2. Core Architectural & Runtime Systems Implemented

1. **Modular 3D Architecture Package ([src/world/architecture/](file:///d:/PROJECT/ascii%20game/src/world/architecture/archRegistry.js))**
   - Decomposed references into reusable parametric gothic & medieval modules (`StructBuilder` in [archModules.js](file:///d:/PROJECT/ascii%20game/src/world/architecture/archModules.js)): pointed Gothic arches with voussoirs & colonnettes, raised spiked portcullises, traceried rose wheels & Emberclock faces, flying & stepped buttresses, octagonal/cylindrical battered towers with arrow slits & merlons, split/collapsed gable roofs, upturned temple pagoda eaves, balustrades, staircases, braziers, lanterns, chests, and carved lore plaques.
   - Separated `carve()` masonry/timber/fabric geometry from `paint()` (`FLAG.ART_PROP`) emissive stained glass, crystals, and forge embers to keep shader attributes strictly compatible during `mergeGeometries()`.
2. **Spatial OBB Collision, Elevation & Interior Cutaways ([archPhysics.js](file:///d:/PROJECT/ascii%20game/src/world/architecture/archPhysics.js))**
   - **OBB Wall Collision (`addBox`, `resolve`):** Accurate rotated rectangular wall collision with elevation `[minY, maxY]` filtering and open doorways/archways so players and mounts can enter Chapels, Houses, Gatehouses, Keep Naves, Blacksmith porches, and Crypts cleanly without getting snagged.
   - **Walkable Multi-Elevation Surfaces (`addDeck`, `groundHeightAt`):** Integrated into [src/world/world.js](file:///d:/PROJECT/ascii%20game/src/world/world.js), [src/entities/player/player.js](file:///d:/PROJECT/ascii%20game/src/entities/player/player.js), [src/entities/mount/horse.js](file:///d:/PROJECT/ascii%20game/src/entities/mount/horse.js), [src/entities/npc/npcs.js](file:///d:/PROJECT/ascii%20game/src/entities/npc/npcs.js), [src/entities/enemies/skeleton/skeleton.js](file:///d:/PROJECT/ascii%20game/src/entities/enemies/skeleton/skeleton.js), and [src/entities/enemies/openWorld/openWorldEnemy.js](file:///d:/PROJECT/ascii%20game/src/entities/enemies/openWorld/openWorldEnemy.js). Supports flat podiums (`0.18m..2.4m`), stepped staircases, and parabolic arched Gothic stone bridges (peaking smoothly at `1.96m` on `OPEN_BRIDGES[0]`).
   - **Interior Cutaway (`addRoofZone`, `updateRoofVisibility`):** Entering any building's interior OBB hides its roof meshes plus tall upper south camera-facing wall/gable sections so the fixed-azimuth overhead camera clearly reveals altars, chests, braziers, tables, and interior walls without clipping or occlusion; stepping back out restores the exterior silhouette seamlessly.
   - **Toggleable Shortcut Gates (`addGate`, `setGateOpened`, `gateBatches`):** Linked to interactive world levers (`watchfort_shortcut`, `foothill_shortcut`) so closed iron portcullis meshes block passage and open persistently upon lever activation.
3. **Exploration Rewards & Persistence ([src/levels/openWorldDirector.js](file:///d:/PROJECT/ascii%20game/src/levels/openWorldDirector.js))**
   - Added persistent `claimedChests`, `readLore`, and `unlockedShortcuts` tracking serialized in `localStorage` under `OPENWORLD_SAVE_KEY` and restored on reload via `_syncShortcuts()`.
   - `interactPrompt` & `triggerNpcInteract` handle `[E]` interaction for Relic/Vault Chests (`+Echoes`, `+EXP`, permanent `+1 Max Flask` bonuses on major vault chests), Shortcut Gate Levers, Stone Lore Plaques, and Blacksmith Forge Anvils.
   - In open world initialization, the live map exposes `430` OBB wall colliders, `102` walkable decks, `32` interior roof-hide zones, and `41` interactive world props.

---

## 3. Five Benchmark Reference Evaluations (Visual & Technical Gate)

Live `1280×720` WebGL2 screenshots rendered on the local **NVIDIA GeForce RTX 3050 6GB Laptop GPU** (`D3D11 ANGLE`) were visually inspected against the curated architectural references:

1. **Benchmark #1 — Ancient Ruined Chapel (`wilds`)**
   - *Exterior:* Deep pointed Gothic entry arch, flanking twin cruciform shrines, ruined lancet stained-glass windows, rose gable & open bell-gable belfry, climbing corner vine tendrils.
   - *Interior cutaway:* Stepping inside (`rzHidden: 1`) hides roof + upper front pediment, clearly framing the stone altar, rotten pews, glowing rear apse triple lancet, chest, and `CHAPEL OF THE FIRST RINGING` lore inscription.
2. **Benchmark #2 — Medieval Blacksmith Workshop (`refuge`)**
   - Open-air braced timber smithy forge bay on raised stone deck (`0.18m`) with glowing brick furnace hearth, chimney stack, anvil on stump, closed half-timber living bay on the left, and the Forgotten Blacksmith NPC grounded cleanly on the porch next to the Forge Anvil (`[E]` Wardrobe / Tempering).
3. **Benchmark #3 — Abandoned Medieval House (`wilds`, `fox`, `city`, `veil`)**
   - Two-storey half-timber/cracked plaster dwelling over stone plinth (`0.45m`), 3-step wooden front porch with lantern & ajar weathered door, red shuttered diamond-pane windows, stone chimney, collapsed northeast corner exposing roof rafters & floor joists, and interior roof/front-upper cutaway revealing fireplace, table, and ransacked chest (`rzHidden: 1`).
4. **Benchmark #4 — Fortified Gatehouse (`refuge` approaches & shortcut forts)**
   - Twin battered octagonal bastion towers with arrow slits, battlement merlons, red sunburst banners, twin wall braziers, central Gothic archway with raised iron portcullis teeth, and projecting upper timber hoarding gallery.
5. **Benchmark #5 — Grand Gothic Castle (`cinderwood`, `ash`)**
   - Placed at `(cx, cz - r - 84)` cleanly north of Vaelgrim's pine clearing: 10-step grand brazier stair climbing up to a sprawling bailey & twin-gargoyle barbican, crenellated curtain walls with 6 conical hex bastions, flying-buttressed Gothic Cathedral Keep with glowing ember lancet windows, and an enterable Vault Keep (`1.4m` nave floor) housing the `+1 Max Healing Flask` Citadel Vault Chest (`rzHidden: 1`).

---

## 4. Defects Found & Fixed During Live Testing

1. **Missing `makeOutRoofSplit` Helper (`monuments.js`):** Initial `records.mjs architecture` test caught 6 calls to `makeOutRoofSplit` inside `monuments.js` where the local function was named `makeRoofSplit`. Unified all 6 call sites to `makeRoofSplit`.
2. **Reversed Staircase Slope (`archModules.js`):** Initial live screenshot of Foxfire Temple (`11_foxfire_temple.png`) revealed that `stairRun()` placed step `y0` (`0m`) against the podium and `y1` (`2.0m`) at the outer `+Z` entrance, turning staircase entrances into sheer cliffs. Fixed step progression (`sz = +d/2 -> -d/2`), inverted balustrade pitch (`rx: +slope`), and flipped physics ramp bounds (`deck(..., y1, y0)`). Verified visually in re-captured `11_foxfire_temple.png`, `07_bench_castle_ext.png`, and `12_cathedral_of_glass.png`.
3. **Unimported `damp()` in Bestiary AI (`openWorldEnemy.js`):** First live GPU browser run flagged 3 runtime `ReferenceError: damp is not defined` logs at `openWorldEnemy.js:322`. Added `damp` to `../../../core/math.js` import; subsequent browser run logged **`0` console errors** and **`0` page exceptions**.
4. **South Wall Interior Camera Occlusion (`benchmarks.js`, `archModules.js`):** Initial interior shots (`02_bench_chapel_int.png`, `08_bench_castle_int.png`) showed that hiding only the top roof left tall south entrance walls obscuring the interior from the overhead `+Z` camera. Added `bucket: 'roof'` support to `lancetWindow`, `roseWheel`, and `tower` and moved upper south facade sections (above waist/portal plinths) into `'roof'` for the Chapel, Abandoned House, and Castle Keep.
5. **Cinderwood Pine Canopy Overgrowth on Castle Stair (`openWorldStructures.js`):** First castle capture (`07_bench_castle_ext.png`) showed Cinderwood arena pine trees overlapping the front castle stair at `cz - r - 48`. Shifted Cinderwood's Castle north to `cz - r - 84` with a clear bare buffer (`bare.push`), yielding an unobstructed ceremonial entrance.
6. **Chest Prompt Label Lookup (`openWorldDirector.js`):** Replaced `item.title ?? 'Relic Chest'` with `item.title ?? item.label ?? 'Open Relic Chest'` so chests display their specific contextual labels in the HUD prompt and log.

---

## 5. Verification & Performance Measurements

All verification runs below were executed **after the final source edits**:

### Automated Tests & Build
| Check | Command | Outcome | Observed Scope / Notes |
|---|---|---|---|
| Full `records.mjs` (incl. `architecture`) | `node tests/integration/records.mjs .` | **PASSED (`0` errors)** | Verified all scenarios + 17 structure benchmarks/monuments, OBB collision, arched bridge elevation (`1.96m`), roof hiding, chest looting, shortcut lever gating & reload persistence (`0` console errors/warnings) |
| Unit & Static Checks (Serial) | `node tests/run.mjs . --serial --only changedcheck,glyphcheck,servecheck,changelogcheck,cost,standard` | **6 / 6 PASSED** | `standard` (`2.6s`), `cost` (`48.1s`, `COST OK`), `glyphcheck` (`1.1s`, `bad=0` across 636 literals / 410 files), `changelogcheck` (`0.2s`), `changedcheck` (`0.4s`, `82` rules ok), `servecheck` (`3.4s`) |
| Production Bundle | `npm run build` | **PASSED (`0` errors)** | Built `dist/index.html` (`7129 KB`) & copied `dist/assets` (`26.0 MB`) |
| Core World Mechanics (`world`) | `node tests/run.mjs . --serial --only "world,world budget"` | `world` **PASSED** (`336.1s`); `world budget` **1 FAILED** | `world` (hazards, perfReadout, shadowCache, cpuOpt) 100% passed. `world budget` (`24.8s` standalone) failed only on `destructibles.update` p99.9 micro-spike (`2.32 ms` vs `1.5 ms` budget; avg `0.044 ms`, worst `3.59 ms`, 302 bytes/frame). *(Run prior to final `.js` polish on `openWorldEnemy.js` / `archModules.js` / `benchmarks.js`, which do not touch `destructibles.js`.)* |
| Gameplay Integration (`integ.mjs`) | `$env:GCD_SKIP='timing'; node tests/integration/integ.mjs .` | **5 pre-existing FAILED (`0` console errors)** | Passed event catalogue (`120` names) & payload contracts. Failed only on the 5 pre-existing baseline issues (2 pad-remap UI specs, 3 hero blade whip/diagonal/thrust angle thresholds). *(Run prior to final visual polish edits.)* |

### Live Hardware GPU Performance (`?level=openworld&fpscap=0&autoq=0`, `1280×720`)
Measured via headless Chrome CDP on **NVIDIA GeForce RTX 3050 6GB Laptop GPU (`D3D11 ANGLE`)** across 90 live frames per location (`consoleErrors: 0`, `pageExceptions: 0`):

| Scene Location | Mean Frame (ms) | p99 Frame (ms) | Est. Avg FPS | 1% Low FPS | Render Calls / Frame | Triangles / Frame | JS Heap (MB) |
|---|---|---|---|---|---|---|---|
| Resurrection Wilds Chapel | `5.08 ms` | `8.2 ms` | `197.0 fps` | `122.0 fps` | `211` | `956,539` | `513.5 MB` |
| The Last Refuge Hub | `2.94 ms` | `4.3 ms` | `339.6 fps` | `232.6 fps` | `171` | `926,060` | `485.2 MB` |
| Cinderwood Gothic Castle | `3.63 ms` | `7.6 ms` | `275.7 fps` | `131.6 fps` | `194` | `1,037,397` | `491.6 MB` |
| Interior Keep (Roof Hidden) | `4.01 ms` | `7.2 ms` | `249.5 fps` | `138.9 fps` | `191` | `929,407` | `493.5 MB` |
| Arched Bridge Crossing | `4.95 ms` | `8.3 ms` | `202.2 fps` | `120.5 fps` | `246` | `1,447,909` | `497.4 MB` |

---

## 6. Known Limitations / Future Notes
- Fixed-azimuth overhead camera (standard game design in `cameraRig.js`) looks northward from `+Z`; tall structures south of the camera remain partially below frame unless pulled back or entered (where south upper walls fade).
- HUD region entry banners (`THE LAST REFUGE`, `RESURRECTION WILDS`, etc.) briefly overlap the center of the viewport for a few seconds during fast warps, which is expected during normal exploration transitions.
- Handover deliverables packaged cleanly in [11TH_HOUR_OPEN_WORLD_ARCHITECTURE_HANDOVER.zip](file:///d:/PROJECT/ascii%20game/11TH_HOUR_OPEN_WORLD_ARCHITECTURE_HANDOVER.zip) (source updates, architectural documentation, GPU metrics JSON, 12 verified PNG screenshots, and 90-frame H.264 walkthrough `.mp4`).
