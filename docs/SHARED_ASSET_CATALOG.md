# 11th Hour — Unified Shared Asset Registry Catalog (`171` Items)

Defined in [assetRegistry.js](file:///d:/PROJECT/ascii%20game/src/world/assets/assetRegistry.js) and instantiated dynamically by [assetFactory.js](file:///d:/PROJECT/ascii%20game/src/world/assets/assetFactory.js) across **Testing Sandbox Studio** (`?level=testing`), **Open World Creator**, **Showcase Galleries**, and custom `?customWorld=` exports.

## 1. Category Summary (`SHARED_ASSET_REGISTRY.length === 171`)

| Category | Count | Source Module(s) | Capabilities & Physics Notes |
|---|---|---|---|
| **Architecture & Interiors (`ARCH_REFERENCE_CATALOG`)** | `55` | `src/world/architecture/` (`benchmarks.js`, `monuments.js`, `newStructures.js`, `interiors.js`, `props.js`, `openWorldStructures.js`) | Covers **all `#01–54` concept sheets** + `Gothic Fantasy Armory Pavilion`; OBB walls, walkable upper decks/stairs/bridges, cutaway roofs, animated mechanisms |
| **Modular Building Kit & Plateau (`MODULAR_PART_TYPES`)** | `14` | `assetFactory.js` (`part_stone_wall` .. `part_banner_pole`, `terrain_plateau_raise`) | Snap-friendly stone walls, battlements, doors, stained lancets, stairs, gables, railings, lit braziers, boardwalks, hills |
| **Dark-Fantasy Trees (`TREE_TYPES`)** | `18` | `src/world/nature/trees.js`, `forest.js` (`tree_ancient_oak`, `tree_twisted_oak`, `tree_medieval_pine`, `tree_tall_fir`, `tree_snow_pine`, `tree_dead_leafless`, `tree_burned_tree`, `tree_fallen_tree`, `tree_broken_trunk`, `tree_autumn_orange`, `tree_autumn_crimson`, `tree_weeping_willow`, `tree_sacred_tree`, `tree_corrupted_tree`, `tree_crystalline_tree`, `tree_moss_woodland`, `tree_cliffside_root`, `tree_young_tree`) | `FLAG.STONE` trunks + `FLAG.LEAF` / `FLAG.ART_PROP` canopies, wind sway, sightline fade near hero, trunk collider sync |
| **Geological Formations (`GEOLOGY_TYPES`)** | `20` | `src/world/nature/geology.js` (`rock_small_stones` .. `rock_ancient_ruin_debris`) | `carve()` angular relief boulders, cliffs, crags, lava rocks, arches, moss slabs & luminescent mineral veins |
| **Undergrowth & Vegetation (`VEGETATION_TYPES`)** | `22` | `src/world/nature/vegetation.js` (`veg_wild_grass` .. `veg_glowing_spores`) | Passable GPU-swaying ferns, shrubs, reeds, roots, ivy, lily pads, spores & glowing flowers |
| **Story & Hub Service NPCs (`NPC_ASSET_TYPES`)** | `10` | `src/entities/npc/npcs.js`, `npcDialog.js` (`5` Story NPCs + `5` Hub NPCs) | Portrait rigs & dialogue/shop hooks |
| **Bestiary Monsters, Minibosses & Skeletons (`BESTIARY_SPECS`)** | `25` | `src/entities/enemies/openWorld/bestiaryCatalog.js`, `skeleton/` | `5` Skeleton variants + `6` Normal + `6` Elite + `8` Roaming Minibosses (`25` entries) |
| **Spline Roads & Bridges (`ROAD_ASSET_TYPES`)** | `6` | `src/world/creator/roadSpline.js` (`dirt`, `stone_pavement`, `gravel`, `forest_floor`, `rocky_soil`, `wood_plank`) | Smooth Catmull-Rom road ribbons that bake directly into Open World atlas & exclude grass blades |
| **Checkpoints (`SPAWNER_ENTRIES`)** | `1` | `spawner_bonfire_checkpoint` | Fast-travel bonfire sanctuary marker |

## 2. Diagnostic & Placement Factory Contract (`spawnSharedAsset`)
- Every spawned asset supports:
  - `handle.setTransform({ x, y, z, yaw, scale })` updating both 3D `THREE.Group` transform AND synchronized OBB `boxes`, walkable `decks`, `roofZones`, and trunk/rock `colliders`.
  - `handle.setDiagnosticUnlit(on)` switching meshes temporarily in Sandbox Studio to flat albedo `Unlit` shading (`alpha = 0.0` bypass past ASCII post-pass) while preserving material restoration.
  - `handle.dispose(scene)` removing geometry, colliders, physics OBBs, decks, roof zones, animations, and interactables without leaking memory.
