# 11th Hour — Open World Creator & Sandbox JSON Layout Schema

Exact runtime schema emitted and consumed by `WorldCreatorSession` (`src/world/creator/worldCreator.js`), `CreatorStorage` (`src/world/creator/creatorStorage.js`), and `SandboxSession` (`src/world/sandbox/sandboxSession.js`).

## 1. Open World Creator Project Schema (`WorldCreatorProject`)
```json
{
  "id": "wc_project_id",
  "name": "Custom 11th Hour Continent",
  "templateId": "original_grass | current_openworld | saved_custom | biome_preset",
  "biomeId": "wilds",
  "preserveOriginalGrass": true,
  "playerSpawn": { "x": 0, "z": 42 },
  "placedAssets": [
    {
      "id": "wc_2",
      "assetId": "medieval_tavern_inn",
      "x": -678,
      "y": 0,
      "z": -38,
      "yaw": 0,
      "scale": 1,
      "regionId": "refuge",
      "seed": 1234567,
      "layer": "architecture",
      "interiorTarget": null,
      "encounterSpec": null
    }
  ],
  "roads": [
    {
      "id": "road_1",
      "surfaceId": "stone_pavement",
      "width": 6.0,
      "pts": [[-670, -70], [-670, -15], [-645, 25]]
    }
  ],
  "surfaceBrushes": [
    {
      "x": -620,
      "z": 120,
      "radius": 18,
      "surfaceId": "forest_floor"
    }
  ],
  "encounters": [],
  "interactables": [],
  "prefabs": [
    {
      "id": "prefab_1",
      "name": "Custom Prefab",
      "items": [
        { "assetId": "medieval_tavern_inn", "dx": 0, "dy": 0, "dz": 0, "yaw": 0, "scale": 1, "layer": "architecture" }
      ]
    }
  ]
}
```

## 2. Field Semantics & Constraints
- **`templateId`**: Selects starter generation (`original_grass` defaults to pure lush grass across open fields while mounting all 11 Locked Protected Boss Arenas; `current_openworld` seeds The Last Refuge starter structures + Oakvale highway; `biome_preset` paints a starter ecosystem).
- **`preserveOriginalGrass`**: When `true`, `sampleOpenWorld` omits Refuge/Landmark flagstones and default continental `ROAD_GRID` roads so open terrain stays pure grass unless customized by `roads[]` or `surfaceBrushes[]`.
- **`layer`**: One of `architecture`, `nature`, `roads`, `npcs_spawns`, `protected_arenas`.
- **Storage Persistence (`CreatorStorage`):** IndexedDB database `eleventhHour_worldCreator_v1` (object store `projects`) mirrored automatically to `localStorage` (`eleventhHour.creatorProjectsIndex.v1` + `eleventhHour.creatorProject.<id>`).

## 3. Sandbox Studio Export Schema (`SandboxSession.exportJson`)
- Exports `{ version: 1, mode, instances: [{ assetId, x, y, z, yaw, scale, seed, regionId }], surfaceBrushes }` to clipboard-ready textarea or `localStorage`, strictly isolated from campaign save files.
