# 11th Hour — Environmental Props, Animations & Interactables Report (`#37–54`)

All **18 environmental prop assets** (`D:\downloads\ascii\environment`) plus stepped rocky `buildTerrainPlateau` hills are implemented in [props.js](file:///d:/PROJECT/ascii%20game/src/world/architecture/props.js), animated by [archAnimated.js](file:///d:/PROJECT/ascii%20game/src/world/architecture/archAnimated.js), and wired into save persistence and gameplay inside [openWorldDirector.js](file:///d:/PROJECT/ascii%20game/src/levels/openWorldDirector.js).

## Complete Prop Catalog (#37–54) & Runtime Behavior

| # | Builder | Visual & Geometric Modules | Animation / Physics / Gameplay Hook |
|---|---|---|---|
| 37 | `buildTreasureChest` (`StructBuilder.chest`) | Iron-banded oak coffer, brass lockplate, rune lid strip | Hinged `'YXZ'` `chestLid` swings smoothly open (`-1.42 rad`) upon loot; persists `claimedChests` |
| 38 | `buildStreetLantern` | Fluted stone plinth, iron post, scrolled arm, hex lantern & regional crimson banner | Emits low-priority `LightPool` (`low: true`) warm point light + post OBB collider |
| 39 | `buildMerchantWagon` | 4 spoked carriage wheels (1 shattered when `wrecked`), arched canvas ribs, fleur-de-lis banner, crates/barrel | Wrecked roadside ambush POIs w/ Caravan lockboxes |
| 40 | `buildGravestoneMonument` | Gothic pinnacle stela, sun-cross relief, skull niche, melted candles | Interactive `[E]` epitaph lore inscriptions (`readLore`) across Wilds & Grove |
| 41 | `buildGargoyleFountain` | Octagonal Gothic basin, tiered pedestal, triple spouts & `waterSurface` pools | Centerpiece landmarks in The Last Refuge `(14, -14)` and Halcyon Plaza `(680, 103)` |
| 42 | `buildRunicObelisk` | Cracked carved monolith, flanking spirelets, vertical rune vein, orbiting 5-shard halo (`runeHalo`) | `[E]` attunement increases ring spin rate, grants EXP & Echoes (`activatedRunes` persisted) |
| 43 | `buildWoodenBarricade` | Lashed sharpened log stakes & forward tilted chevaux-de-frise spikes | Tactical OBB perimeter obstacles in Ashfall Courtyard & Watchforts |
| 44 | `buildWeaponRack` | Traceried oak rack holding broadswords, axe, spear bundle, round shield | Garrison Barracks, Watchfort & Sanctuary weapon visual dressings |
| 45 | `buildKnightSarcophagus` | Relief stone knight figure holding broadsword atop rune-inlaid bier | Storytelling tomb centerpiece in Sunken Abbey & Windless Grove |
| 46 | `buildHarborDock` | Timber pier on mossy pilings, steps, rope bollards, awning tent, crates & net floats | Walkable plank `deck` + stair ramp protruding cleanly over river/lagoon edges |
| 47 | `buildFishingBoat` | Clinker hull, ribs, bench thwarts, crossed oars, lantern post | Distance-culled gentle pitch/roll/heave float (`boatBob`) on water surfaces |
| 48 | `buildCrystalFormation` | Slate rock outcrop bursting w/ faceted cyan/violet translucent prisms | `[E]` harvest rewards Echoes, EXP, +1 Flask charge & Guard fill (`harvestedCrystals` persisted) |
| 49 | `buildSiegeBallista` | Timber carriage, torsion arms, bronze winch drum, racked heavy steel bolt | Military fortification landmarks across Ashfall, Frontier Watchfort & Caldera Pass |
| 50 | `buildAstralWaystone` | Circular stepped rune base, bronze `XI` dial monolith, cyan astral seam & orbital halo (`waystoneHalo`) | `[E]` attunes regional Waystone (`activatedWaystones` & `unlockedBonfires` sync + fast-travel menu) |
| 51 | `buildRoadSignpost` | Octagonal stone base, vine-wound timber post, up to 4 iron-tipped directional boards + lantern | `[E]` displays real highway azimuth hints at Refuge gates, Wilds, Oakvale & Caravan |
| 52 | `buildAdventurerCamp` | A-frame striped ridge canvas tent, crimson drape, tripod kettle over glowing embers | Explorer journal lore plaques & supply chests along continental passes |
| 53 | `buildMechanicalLift` | Twin masonry gantry pylons, top geared brass winch (`liftGear`), chains, bottom & top control levers (`liftPlatform`) | `ArchitecturePhysics.dynamicDecks` elevates hero & steed smoothly (`0 <-> 5.6 m` in Skybreak, `0 <-> 5.2 m` in Obsidian) w/ saved `liftStates` |
| 54 | `buildBrokenClockMechanism` | Twin shattered gothic piers flanking giant cracked `11:00` dial, 3 counter-spinning brass gears, orbiting astral rings | Flagship animated centerpiece at Interchange `(832, -528)` + Chronometer Lore |
| + | `buildTerrainPlateau` | Stepped rock massif + flattop tabletop `deck`, surrounding cliff OBBs & configurable open/ramp sides | Creates vertical hills (`2.8–5.6 m`) accessible via stone stairs or Mechanical Lifts |
