# 11th Hour — Protected Canonical Boss Arena & Isolation Validation Report

## 1. Canonical Protection Rules (`src/world/creator/worldValidator.js`)
Open World Creator strictly protects all **11 Canonical Keeper Boss Rush Domains** (`PROTECTED_ARENAS`, derived live from `OPEN_REGIONS.filter(r => r.kind === 'boss')`) so custom user builds cannot corrupt Keeper fight arenas, approaches, or campaign data:
- Protected Keeper Arenas (`11`): `cinderwood` (Vaelgrim), `ash` (Shen Hui), `starless` (Varr Nihil), `ring` (Tian Lei), `fox` (Wen Yao), `grove` (Lu Wusheng), `code` (Xin Yi), `city` (Halcyon), `veil` (Bai Wuji), `foundry` (The Cathedral / Foundry), and `interchange` (The Hauler).
- Gold octagonal ring markers (`this.protectedGroup`, `11` line loops) render on the 3D canvas AND on the right-hand Creator Minimap (`WorldCreatorUi._drawMinimap`).
- `protected_arenas` layer (`11 Canonical Boss Arenas`) defaults to **locked (`locked: true`)** in the Layers panel.

## 2. Placement & Validation Checks
- **Protected Zone Guard (`findViolatedProtectedArena(x, z, pad)`):**
  - Blocks placing buildings, props, trees, spawns, or prefabs inside any Boss Arena radius (`a.r + pad`) or approach entrance (`7.5 + pad * 0.5`).
  - Blocks Spline Road control points or sampled segments from intersecting protected boss rings.
  - Rejects `playerSpawn` coordinates located outside playable continent bounds, inside deep water/lava (`resolveOpenWater`), or inside a Protected Boss Arena.
- **Collision & Save Isolation:**
  - Creator maintains independent `arenaColliders = new Colliders()`, `ArchitecturePhysics`, `OpenWorldAnimator`, and `CreatorStorage` (`IndexedDB` `eleventhHour_worldCreator_v1` + `localStorage` fallback `eleventhHour.creatorProjectsIndex.v1`).
  - Entering Open World Creator from `?level=testing` hides `TestingArena` props, Sandbox Studio instances (`dragon.sandbox.group`), Story NPCs (`dragon.npcs`), and NPC nameplates cleanly, instantiates `new Edge(...)` for `1180 m` open continent movement, and restores exact Testing Grounds state (`playerBound = 28`, NPCs active, `creatorActive = false`) upon `EXIT CREATOR`.

## 3. Verified Validation Results
- **Headless Integration (`tests/integration/records.mjs . naturalAndSandboxAndCreator`):**
  - Verified blocking inside Cinderwood Arena for both assets and spline roads.
  - Verified clean placement outside protected zones, Layer Show/Hide & Lock, Prefab stamping, and `validateCreatorWorld()` returning `VALID (5 placed assets, 1 roads, 11 protected Boss Arenas intact)`.
- **Live Chrome CDP Verification (`?level=testing` -> `WORLD CREATOR`):**
  - Verified `protectedCount: 11`, `templateId: "original_grass"`, pure green grass at `(0, 0)` with zero NPC overlap, blocked asset (`blockedRes: null`) and blocked road (`blockedRoad: null`) inside Cinderwood `(-760, -35)`, successful outside placement (`wc_2` Medieval Tavern & Inn, `wc_3` Ancient Dark Oak, `wc_4` Medieval Pine Tree, `road_mxd556ab`), `validateWorld()` summary `VALID (4 placed assets, 1 roads, 11 protected Boss Arenas intact)`, Playtest camera/movement (`0` errors), and clean exit restoration (`creatorActive: false`, `playerBound: 28`, `0` console/page errors).
