# 11th Hour — Multi-Level Interior Implementation Report (`#31–36`)

All 6 dedicated interior concept sheets (`D:\downloads\ascii\interior`) are built as seamless, walk-in 3D architectural spaces inside [interiors.js](file:///d:/PROJECT/ascii%20game/src/world/architecture/interiors.js) and integrated into `?level=openworld` without separate loading screens.

## Sightline & Camera Cutaway Engineering
- Because the game camera looks north (`-Z`) from the south (`+Z`), rotating an interior sideways initially allowed solid side walls (`12.5–15.0 m` tall) or non-cutaway portals to clip in front of the camera.
- We resolved this cleanly across three layers:
  1. Standardized all 6 Open World interior placements in [openWorldStructures.js](file:///d:/PROJECT/ascii%20game/src/world/openWorldStructures.js) to face South (`yaw = 0`), placing towering focal altars, rose windows, hearth walls, bookshelves, and thrones along the North (`-Z`) backdrop.
  2. Extended `gothicPortal` in [archModules.js](file:///d:/PROJECT/ascii%20game/src/world/architecture/archModules.js) to accept `bucket = 'roof'` for upper lintels/arch voussoirs on south-facing doors.
  3. Upgraded `ArchitecturePhysics.updateRoofVisibility(px, pz, camX, camZ)` in [archPhysics.js](file:///d:/PROJECT/ascii%20game/src/world/architecture/archPhysics.js) (driven from [openWorld.js](file:///d:/PROJECT/ascii%20game/src/world/openWorld.js)) so roofs and upper south facades hide whenever either the player, the camera (`+2.4 m` pad), or the camera-to-player sightline midpoint intersects the zone.

## Implemented Multi-Level Interiors

| # | Builder & Concept | Territory & Coords | Upper Level / Stairs | Interactive Elements & Verification |
|---|---|---|---|---|
| 31 | `buildObsidianThroneHall` | Obsidian Throne `(86, -622)` | Royal Dais (`2.45 m`) via 8-step crimson-carpeted central staircase | Obsidian chest (`starless_throne_chest`, `+1 Max Flask`), Throne Edict lore, crimson banners, verified visually in `22_obsidian_throne_room.png` |
| 32 | `buildTavernGreatHallInterior` | The Last Refuge `(36, 42)` (`scale: 0.8`) | Wrap-around timber mezzanine balcony (`3.6 m`) via 8-step staircase | Innkeeper NPC nearby (`hub_innkeeper`), roaring hearth fire, taproom counter, candle tables, upstairs safe (`refuge_tavern_upstairs_chest`) |
| 33 | `buildCryptDungeonComplex` | Resurrection Wilds `(-794, 458)` & Windless Grove `(-358, 596)` | Submerged water canal + arched stone bridge (`1.65 m`) to eastern vault | Toggleable vaulted iron gate (`shortcut_wilds_crypt` / `shortcut_grove_crypt`), pull-chain lever, sarcophagi, Vault Reliquary Chest (`+1 Max Flask`) |
| 34 | `buildCathedralGlassInterior` | Cathedral of Glass `(445, -320)` | Double-tier choir mezzanine balconies (`4.2 m`) via 10-step twin stairways + high altar (`2.4 m`) | Azure crystal floor inlay, giant sapphire rose window, winged guardian statues, reliquary chest (`foundry_inner_sanctum_chest`) |
| 35 | `buildPrisonDungeonInterior` | Ashfall Courtyard `(-477, -291)` | Twin upper catwalk tiers (`3.85 m`) via 10-step rear stone stairs | Locked iron cell gate (`shortcut_prison_cell`) w/ lever, central grated drainage trench, Captive Watchman (`ash_prisoner`), Warden logbook & strongbox |
| 36 | `buildAstralLibraryInterior` | Hall of Falling Script `(210, 496)` | Upper bookcase balcony (`3.85 m`) reached via curved helical `spiralStair` | Animated rotating golden astronomical armillary sphere (`lib_armillary`), illuminated study tomes, amethyst crystals, Codex vault chest |
