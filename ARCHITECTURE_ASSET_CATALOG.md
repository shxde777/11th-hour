# 11th Hour — Architecture Asset Catalog & Modular Registry

This document catalogs every 3D architectural asset, procedural module, surface material encoder, collision/navigation proxy, and regional hybrid-ASCII palette built for the `?level=openworld` overhaul. Runtime code is completely decoupled from local development reference folders; reference filenames are tracked purely as metadata in [`ARCH_REFERENCE_CATALOG`](file:///d:/PROJECT/ascii%20game/src/world/architecture/archRegistry.js).

---

## 1. Module Layout

| Module | Purpose |
|---|---|
| [src/world/architecture/archRegistry.js](file:///d:/PROJECT/ascii%20game/src/world/architecture/archRegistry.js) | `ARCH_REFERENCE_CATALOG` (17 structures), `ARCH_PALETTES` (13 region themes), `getPalette(regionId)` |
| [src/world/architecture/archPhysics.js](file:///d:/PROJECT/ascii%20game/src/world/architecture/archPhysics.js) | `ArchitecturePhysics` — OBB wall collision (`addBox`, `resolve`), walkable flats/stairs/arched bridges (`addDeck`, `groundHeightAt`), shortcut barriers (`addGate`, `setGateOpened`), interior roof hiding (`addRoofZone`, `updateRoofVisibility`) |
| [src/world/architecture/archMaterials.js](file:///d:/PROJECT/ascii%20game/src/world/architecture/archMaterials.js) | `MAT_FN` procedural vertex/shader encoders (`stoneAshlar`, `stoneRuined`, `plasterCracked`, `woodPlank`, `roofTile`, `metalTrim`, `fabricBanner`, `crystalGlass`) |
| [src/world/architecture/archModules.js](file:///d:/PROJECT/ascii%20game/src/world/architecture/archModules.js) | `StructBuilder` reusable 3D sub-assemblies (`box`, `cyl`, `cone`, `torus`, `wallCol`, `gateCol`, `deck`, `clearGrass`, `interactable`, `stairRun`, `brazier`, `lantern`, `banner`, `gothicPortal`, `lancetWindow`, `roseWheel`, `buttress`, `tower`, `gableRoof`, `pagodaEave`, `chest`, `lorePlaque`) |
| [src/world/architecture/benchmarks.js](file:///d:/PROJECT/ascii%20game/src/world/architecture/benchmarks.js) | All 5 primary Benchmark structures + Ruined Watchtower + Ancient Gothic Stone Bridge |
| [src/world/architecture/monuments.js](file:///d:/PROJECT/ascii%20game/src/world/architecture/monuments.js) | 10 major Citadel/Temple/Tower monuments + Settlement hub service buildings + Subterranean Crypts |
| [src/world/openWorldStructures.js](file:///d:/PROJECT/ascii%20game/src/world/openWorldStructures.js) | Regional stronghold placement, Refuge walled kingdom layout, Story Landmarks, Villages, Ponds, Shortcut Gatehouses & Bridges |

---

## 2. Registered Reference Structure Catalog (`17` Entries)

| ID | Structure Name | Category | Reference Concept Sheet | Verified Mesh Size (`architecture` test) | Target Regions | Interior Roof Hide | Collision / Navigation Behavior |
|---|---|---|---|---|---|---|---|
| `ancient_ruined_chapel` | Ancient Ruined Chapel | Religious Ruins (Benchmark #1) | `ChatGPT Image Dec 7, 2026, 09_14_54 AM-1.png` | `189` parts / `8,136` verts | `wilds`, `foundry` | Yes | OBB nave/apse/front walls, open pointed Gothic portal, 3-step entrance ramp, walkable `0.42m` nave plinth |
| `medieval_blacksmith_workshop` | Medieval Blacksmith Workshop | Commercial Workshop (Benchmark #2) | `ChatGPT Image Dec 7, 2026, 09_14_55 AM-2.png` | `92` parts / `3,684` verts | `refuge` | Yes | Solid west half-timber bay OBBs, open-sided braced forge porch deck (`0.18m`), interactive `[E]` Forge Anvil |
| `abandoned_medieval_house` | Abandoned Medieval House | Residential Ruins (Benchmark #3) | `ChatGPT Image Dec 7, 2026, 09_15_03 AM-6.png` | `99` parts / `3,636` verts | `wilds`, `fox`, `city`, `veil` | Yes | OBB perimeter walls, ajar doorway, 3-step porch stair, `0.45m` walkable floor, optional collapsed NE corner & chest |
| `fortified_gatehouse` | Fortified Gatehouse | Military Defense (Benchmark #4) | `ChatGPT Image Dec 7, 2026, 09_14_58 AM-3.png` | `190` parts / `7,356` verts | `refuge`, `ash`, `starless` | Yes (hoarding / portcullis toggle) | Twin battered octagonal bastion OBBs, wide horse-passable archway, optional locked shortcut portcullis + lever |
| `grand_gothic_castle` | Grand Gothic Castle | Colossal Stronghold (Benchmark #5) | `Gothic Fortress of Emberlight.png` | `563` parts / `22,512` verts | `cinderwood`, `ash` | Yes (Keep nave) | Outer bastions & curtain OBBs, 10-step ceremonial approach stair, walkable `1.4m` bailey, barbican gate, fly-buttressed Keep nave & vault chest |
| `ruined_watchtower` | Ruined Watchtower | Military Watchpost | `ChatGPT Image Dec 7, 2026, 09_15_00 AM-4.png` | `61` parts / `2,556` verts | `wilds`, `cinderwood`, `grove`, `ash` | Yes | Approach stair ramp, drum masonry OBB ring with doorway opening, cantilevered upper timber hoarding |
| `ancient_gothic_stone_bridge` | Ancient Gothic Stone Bridge | Infrastructure & Crossing | `ChatGPT Image Dec 7, 2026, 09_15_02 AM-5.png` | `121` parts / `4,260` verts | `refuge`, `wilds`, `fox`, `grove`, `code`, `city`, `veil`, `foundry`, `starless` | N/A | Parabolic arched deck (`y` peaks `1.96m` on `24.5m` span), triple cutwater piers, solid side parapet OBB rails |
| `clocktower_eleventh_hour` | Ancient Clocktower of the Eleventh Hour | Monumental Landmark | `Gothic Clocktower of Golden Gears.png` | `197` parts / `13,884` verts | `refuge` | Yes | 6-step brazier terrace, `1.1m` podium deck, Emberclock dial set at `XI`, exposed gears & tilted celestial rings |
| `medieval_tavern_inn` | Medieval Tavern and Inn | Commercial Hub Building | `Rustic Medieval Tavern Inn.png` | `181` parts / `6,744` verts | `refuge` | Yes | Porch stair ramp, outdoor pergola seating terrace, upper flower-box balcony, enterable taproom walls & chest |
| `grand_foxfire_temple` | Grand Foxfire Temple | Sacred Eastern Sanctuary | `Grand Foxfire Temple Shrine.png` | `164` parts / `8,340` verts | `fox` | Yes | 9-step wide stone stair (`0.0m -> 2.0m`), crimson lacquer colonnade, kitsune guardians, triple pagoda eaves & offerings box |
| `grand_obsidian_castle` | Grand Obsidian Castle | Volcanic Royal Citadel | `Obsidian Fortress of Molten Crowns.png` | `236` parts / `9,552` verts | `starless` | Yes | Stepped basalt ramp, colossal twin knight statues, magma-veined obsidian buttresses, spiked portcullis arch |
| `skybreak_mountain_fortress` | Skybreak Mountain Fortress | Highland Observatory Citadel | `Snowbound Astrolabe Citadel.png` | `158` parts / `8,868` verts | `ring` | Yes | 12-step highland stairway (`0.0m -> 2.4m`), frost granite walls, azure armillary gatehouse & astrolabe dome |
| `grand_arcane_library` | Grand Arcane Library | Academic Arcane Monument | `Arcane Observatory Library Citadel.png` | `233` parts / `13,740` verts | `code` | Yes | 9-step archive stair (`1.6m`), rose-clock archway, stacked glowing book arcades, flanking domed gazebos & observatory dome |
| `royal_palace_halcyon` | Royal Palace of Halcyon | Temporal Imperial Palace | `Ornate Celestial Royal Palace.png` | `157` parts / `9,864` verts | `city` | Yes | Crimson-carpeted grand palace stair (`1.8m`), marble promenade, armillary fountain & orbiting gilded dome rings |
| `grand_cathedral_of_glass` | Grand Cathedral of Glass | Monumental Crystal Cathedral | `Cathedral of Glass_ Gothic Crystal Citadel.png` | `309` parts / `13,002` verts | `foundry` | Yes | 10-step broad limestone steps (`1.6m`), sapphire rose window, flying buttresses, crystal spire clusters & reliquary chest |
| `grand_dimensional_gateway` | Grand Dimensional Gateway | Fractured Rift Monument | `Gothic Celestial Portal Ruins.png` | `61` parts / `5,952` verts | `interchange` | N/A | Cosmic basalt steps (`1.8m`), swirling amethyst torus vortex, offset brass clock dial & floating stone slabs |
| `gothic_armory_pavilion` | Gothic Fantasy Armory Pavilion | Hub Service Structure | `assets/armouy stand/Gothic Fantasy Armory Pavilion.png` | Hub assembly | `refuge` | N/A | Stepped dais, tented crimson canopy, mannequin & weapon rack colliders, `[E]` Armor Stand wardrobe modal |

Additional reusable modular generators in [monuments.js](file:///d:/PROJECT/ascii%20game/src/world/architecture/monuments.js):
- `buildSubterraneanCrypt`: (`78` parts / `3,144` verts) stone tomb entrance stair, mossy ossuary vault, sarcophagi, chest & lore plaque (placed at Resurrection Wilds graveyard, Whispering Fen, & Sunken Abbey Ruins).
- `buildSettlementServices`: Refuge Royal Stables, Sentinel Barracks & Watchpost, Market Stalls, and Central Archive Shrine placed cleanly around The Last Refuge square.

---

## 3. Material Encoders (`MAT_FN`)

Defined in [archMaterials.js](file:///d:/PROJECT/ascii%20game/src/world/architecture/archMaterials.js):
- `stoneAshlar`: staggered stone courses (`0.44m` rows, `0.86m` blocks), mortar seam darkening, subtle fbm fractures, chamfer `edgeRim` lighting, and lower-wall moss gradient.
- `stoneRuined`: high-moss (`0.42` base) and deeper crack density (`0.26`) for ruins, watchtowers, crypts, and bridges.
- `plasterCracked`: weathered lime plaster (`fbm2` exposed fieldstone infill patches below `0.36` threshold) with rain-streaked vertical modulation.
- `woodPlank`: directional timber plank boards (`0.23m` pitch) with board-seam grooves and wood-grain rings.
- `roofTile`: overlapping diamond/slate roof shingle rows (`0.24m` row pitch) with ridge highlights and sparse roof moss.
- `metalTrim`: high-contrast (`ink: 1.32`, `edge: 0.92`) forged iron/bronze/brass sheen for portcullis spikes, clock gears, bell castings, and lantern brackets.
- `fabricBanner`: vertically pleated drapery modulation (`sin((px + pz) * 9.5)`) with frayed tattered hem variation.
- `crystalGlass`: `paint(..., { flag: FLAG.ART_PROP })` emissive hybrid-ASCII glass for stained-glass lancets, rose windows, lanterns, forge embers, and crystal spires (kept isolated in dedicated non-shadow draw buckets so attribute schemas never clash with `carve()`).

---

## 4. Regional Palette Themes (`ARCH_PALETTES`)

Every structure resolves its stone, timber, plaster, roof, metal, banner, lantern glow, stained glass, and moss weights via `getPalette(regionId)`:
- `wilds`, `refuge`, `cinderwood`, `ash`, `fox`, `grove`, `code`, `city`, `veil`, `ring`, `foundry`, `starless`, `interchange`.
