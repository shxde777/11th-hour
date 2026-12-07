import { fbm2, hash2 } from '../../core/rng.js';
import { OPEN_REGIONS, OPEN_LANDMARKS, OPEN_PONDS } from '../openWorldLayout.js';

/**
 * Natural Biome, Surface & Ecosystem Registry (`src/world/nature/biomeRegistry.js`).
 * Defines all 18 multi-layer open-world surface types and rich ecosystems across the 13 territories,
 * driving both GPU shader surface blending (`ground.js` / `grass.js`) and procedural composition
 * of the 18 tree species, 20 geological formations, and 22 undergrowth plant types.
 */

export const SURFACE_TYPES = Object.freeze([
  { id: 'grass', idx: 0, label: 'Lush Grass', col: [0.09, 0.17, 0.10], inkFloor: 0.04, grass: 1.0, dry: 0.05 },
  { id: 'sparse_grass', idx: 1, label: 'Sparse Grass', col: [0.11, 0.14, 0.09], inkFloor: 0.05, grass: 0.45, dry: 0.35 },
  { id: 'dirt', idx: 2, label: 'Packed Earth Dirt', col: [0.14, 0.10, 0.07], inkFloor: 0.06, grass: 0.04, dry: 0.55 },
  { id: 'mud', idx: 3, label: 'Wet Marsh Mud', col: [0.08, 0.07, 0.06], inkFloor: 0.05, grass: 0.06, dry: 0.12 },
  { id: 'rocky_soil', idx: 4, label: 'Rocky Highland Soil', col: [0.14, 0.14, 0.16], inkFloor: 0.07, grass: 0.05, dry: 0.65 },
  { id: 'gravel', idx: 5, label: 'Gravel & Scree', col: [0.17, 0.16, 0.17], inkFloor: 0.07, grass: 0.0, dry: 0.72 },
  { id: 'stone_pavement', idx: 6, label: 'Cobble Pavement', col: [0.19, 0.20, 0.23], inkFloor: 0.08, grass: 0.0, dry: 0.85 },
  { id: 'forest_floor', idx: 7, label: 'Deep Forest Loam', col: [0.08, 0.07, 0.05], inkFloor: 0.04, grass: 0.06, dry: 0.22 },
  { id: 'fallen_leaves', idx: 8, label: 'Autumn Fallen Leaves', col: [0.22, 0.11, 0.06], inkFloor: 0.06, grass: 0.08, dry: 0.48 },
  { id: 'moss', idx: 9, label: 'Velvet Woodland Moss', col: [0.07, 0.14, 0.09], inkFloor: 0.05, grass: 0.14, dry: 0.08 },
  { id: 'snow', idx: 10, label: 'Highland Snow', col: [0.28, 0.32, 0.38], inkFloor: 0.09, grass: 0.0, dry: 0.85 },
  { id: 'ice', idx: 11, label: 'Glacial Ice Sheet', col: [0.20, 0.30, 0.40], inkFloor: 0.10, grass: 0.0, dry: 0.90 },
  { id: 'ash', idx: 12, label: 'Ashen Battlefield Dust', col: [0.12, 0.10, 0.10], inkFloor: 0.06, grass: 0.02, dry: 0.92 },
  { id: 'volcanic_soil', idx: 13, label: 'Volcanic Basalt Soil', col: [0.09, 0.06, 0.07], inkFloor: 0.05, grass: 0.0, dry: 0.96 },
  { id: 'sand', idx: 14, label: 'Shoreline Silt & Sand', col: [0.20, 0.17, 0.13], inkFloor: 0.07, grass: 0.05, dry: 0.62 },
  { id: 'crystal_ground', idx: 15, label: 'Astral Crystal Stone', col: [0.13, 0.16, 0.24], inkFloor: 0.08, grass: 0.02, dry: 0.50 },
  { id: 'shallow_water', idx: 16, label: 'Shallow Reflective Water', col: [0.05, 0.11, 0.16], inkFloor: 0.06, grass: 0.0, dry: 0.0 },
  { id: 'burned_ground', idx: 17, label: 'Scorched Charred Earth', col: [0.06, 0.04, 0.04], inkFloor: 0.04, grass: 0.0, dry: 0.98 },
]);

export const SURFACE_BY_ID = Object.freeze(Object.fromEntries(SURFACE_TYPES.map((s) => [s.id, s])));

/**
 * Full 13-Territory Ecological Definitions.
 * Tree/Geology/Vegetation mixes pair deterministically with `trees.js`, `geology.js`, and `vegetation.js`.
 */
export const BIOME_DEFS = Object.freeze({
  wilds: {
    id: 'wilds',
    name: 'Resurrection Wilds',
    tagline: 'Ashbourne Cemetery Valleys, Overgrown Stone Barrens & Haunted Woods',
    pathwayStyle: 'dirt',
    grassCap: 0.42,
    canopyDensity: 0.56,
    forestFreq: 0.58,
    rockFreq: 0.52,
    vegFreq: 0.72,
    windScale: 0.85,
    primarySurfaces: ['forest_floor', 'dirt', 'moss', 'sparse_grass', 'rocky_soil'],
    treeMix: [
      ['dead_leafless', 0.26], ['ancient_oak', 0.20], ['twisted_oak', 0.18],
      ['moss_woodland', 0.16], ['broken_trunk', 0.10], ['fallen_tree', 0.06], ['young_tree', 0.04],
    ],
    geologyMix: [
      ['moss_rock', 0.24], ['medium_rocks', 0.20], ['small_stones', 0.18],
      ['large_boulder', 0.14], ['stone_rubble', 0.12], ['boulder_cluster', 0.08], ['rocky_outcrop', 0.04],
    ],
    vegMix: [
      ['ferns', 0.18], ['ground_moss', 0.18], ['dry_dead_veg', 0.14], ['white_flowers', 0.14],
      ['hanging_ivy', 0.10], ['thorn_bush', 0.10], ['twisted_roots', 0.08], ['mushrooms', 0.08],
    ],
  },
  refuge: {
    id: 'refuge',
    name: 'The Last Refuge Highlands',
    tagline: 'Walled Citadel Plateau, Gravel Parade Approaches & Outer Pine Ramparts',
    pathwayStyle: 'stone_pavement',
    grassCap: 0.34,
    canopyDensity: 0.32,
    forestFreq: 0.34,
    rockFreq: 0.44,
    vegFreq: 0.48,
    windScale: 0.75,
    primarySurfaces: ['stone_pavement', 'gravel', 'sparse_grass', 'dirt', 'rocky_soil'],
    treeMix: [
      ['ancient_oak', 0.28], ['medieval_pine', 0.22], ['tall_fir', 0.18],
      ['young_tree', 0.16], ['moss_woodland', 0.10], ['broken_trunk', 0.06],
    ],
    geologyMix: [
      ['layered_sedimentary', 0.22], ['medium_rocks', 0.20], ['small_stones', 0.18],
      ['large_boulder', 0.14], ['natural_stone_pillar', 0.10], ['rocky_outcrop', 0.10], ['stone_rubble', 0.06],
    ],
    vegMix: [
      ['dense_shrub', 0.22], ['wildflowers', 0.18], ['broad_bush', 0.18],
      ['red_flowers', 0.14], ['hanging_ivy', 0.12], ['ferns', 0.10], ['sapling', 0.06],
    ],
  },
  cinderwood: {
    id: 'cinderwood',
    name: 'Cinderwood Hollow',
    tagline: 'Dense Multi-Layer Dark Woodland, Charred Outer Scar & Ancient Wyrm Glades',
    pathwayStyle: 'trail',
    grassCap: 0.18,
    canopyDensity: 0.86,
    forestFreq: 0.90,
    rockFreq: 0.56,
    vegFreq: 0.84,
    windScale: 0.95,
    primarySurfaces: ['forest_floor', 'moss', 'burned_ground', 'dirt', 'ash'],
    treeMix: [
      ['ancient_oak', 0.22], ['medieval_pine', 0.20], ['tall_fir', 0.14], ['twisted_oak', 0.12],
      ['burned_tree', 0.12], ['moss_woodland', 0.08], ['fallen_tree', 0.06], ['broken_trunk', 0.06],
    ],
    geologyMix: [
      ['boulder_cluster', 0.20], ['moss_rock', 0.20], ['large_boulder', 0.16],
      ['cave_rock_formation', 0.12], ['natural_rock_arch', 0.08], ['rocky_outcrop', 0.14], ['small_stones', 0.10],
    ],
    vegMix: [
      ['ferns', 0.22], ['broad_bush', 0.16], ['thorn_bush', 0.14], ['ground_moss', 0.12],
      ['mushrooms', 0.12], ['twisted_roots', 0.10], ['burned_bushes', 0.08], ['hanging_ivy', 0.06],
    ],
  },
  fox: {
    id: 'fox',
    name: 'Foxfire Terrace',
    tagline: 'Crimson & Amber Autumn Valley, Maple Leaf Carpets & Sacred Shrine Cascades',
    pathwayStyle: 'gravel',
    grassCap: 0.22,
    canopyDensity: 0.68,
    forestFreq: 0.72,
    rockFreq: 0.46,
    vegFreq: 0.66,
    windScale: 1.05,
    primarySurfaces: ['fallen_leaves', 'forest_floor', 'gravel', 'moss', 'sand'],
    treeMix: [
      ['autumn_orange', 0.34], ['autumn_crimson', 0.32], ['sacred_tree', 0.12],
      ['young_tree', 0.10], ['cliffside_root', 0.06], ['fallen_tree', 0.06],
    ],
    geologyMix: [
      ['layered_sedimentary', 0.24], ['riverbank_rock', 0.20], ['moss_rock', 0.18],
      ['medium_rocks', 0.16], ['small_stones', 0.14], ['natural_stone_pillar', 0.08],
    ],
    vegMix: [
      ['red_flowers', 0.22], ['ferns', 0.18], ['broad_bush', 0.16], ['reeds', 0.12],
      ['cattails', 0.10], ['glow_mushrooms', 0.12], ['sapling', 0.10],
    ],
  },
  grove: {
    id: 'grove',
    name: 'Windless Grove',
    tagline: 'Silent Emerald Bamboo & Willow Waters, Still Moss Slopes & Hidden Caverns',
    pathwayStyle: 'trail',
    grassCap: 0.20,
    canopyDensity: 0.74,
    forestFreq: 0.76,
    rockFreq: 0.50,
    vegFreq: 0.78,
    windScale: 0.18,
    primarySurfaces: ['moss', 'forest_floor', 'mud', 'shallow_water', 'dirt'],
    treeMix: [
      ['weeping_willow', 0.28], ['moss_woodland', 0.26], ['sacred_tree', 0.18],
      ['tall_fir', 0.12], ['young_tree', 0.10], ['fallen_tree', 0.06],
    ],
    geologyMix: [
      ['moss_rock', 0.28], ['riverbank_rock', 0.20], ['natural_stone_pillar', 0.16],
      ['cave_rock_formation', 0.12], ['layered_sedimentary', 0.12], ['small_stones', 0.12],
    ],
    vegMix: [
      ['ground_moss', 0.22], ['ferns', 0.18], ['hanging_ivy', 0.14], ['climbing_vines', 0.12],
      ['reeds', 0.12], ['cattails', 0.10], ['glow_mushrooms', 0.12],
    ],
  },
  code: {
    id: 'code',
    name: 'Hall of Falling Script',
    tagline: 'Sunken Ivory Colonnade, Rune-Grown Pines & Illuminated Archive Gardens',
    pathwayStyle: 'stone_pavement',
    grassCap: 0.16,
    canopyDensity: 0.44,
    forestFreq: 0.46,
    rockFreq: 0.48,
    vegFreq: 0.52,
    windScale: 0.65,
    primarySurfaces: ['stone_pavement', 'gravel', 'crystal_ground', 'moss', 'sparse_grass'],
    treeMix: [
      ['crystalline_tree', 0.26], ['sacred_tree', 0.22], ['medieval_pine', 0.22],
      ['young_tree', 0.16], ['moss_woodland', 0.14],
    ],
    geologyMix: [
      ['natural_stone_pillar', 0.26], ['crystal_rock', 0.22], ['layered_sedimentary', 0.20],
      ['medium_rocks', 0.16], ['stone_rubble', 0.16],
    ],
    vegMix: [
      ['blue_flowers', 0.22], ['crystalline_veg', 0.20], ['glow_mushrooms', 0.18],
      ['dense_shrub', 0.16], ['hanging_ivy', 0.14], ['ground_moss', 0.10],
    ],
  },
  city: {
    id: 'city',
    name: 'Halcyon Canal District',
    tagline: 'Terraced Imperial Waterways, Willow Promenades & Ancient Aqueduct Passes',
    pathwayStyle: 'stone_pavement',
    grassCap: 0.22,
    canopyDensity: 0.36,
    forestFreq: 0.38,
    rockFreq: 0.40,
    vegFreq: 0.54,
    windScale: 0.72,
    primarySurfaces: ['stone_pavement', 'gravel', 'dirt', 'sparse_grass', 'sand'],
    treeMix: [
      ['weeping_willow', 0.26], ['ancient_oak', 0.24], ['young_tree', 0.22],
      ['autumn_orange', 0.14], ['sacred_tree', 0.14],
    ],
    geologyMix: [
      ['layered_sedimentary', 0.26], ['riverbank_rock', 0.22], ['medium_rocks', 0.20],
      ['small_stones', 0.18], ['natural_stone_pillar', 0.14],
    ],
    vegMix: [
      ['dense_shrub', 0.22], ['wildflowers', 0.18], ['reeds', 0.18],
      ['hanging_ivy', 0.16], ['blue_flowers', 0.14], ['white_flowers', 0.12],
    ],
  },
  ash: {
    id: 'ash',
    name: 'Ashfall Battlefield & Watchfort',
    tagline: 'Scorched Sword-Sect Ruins, Cinder Wastes & Splintered Black Woods',
    pathwayStyle: 'mountain',
    grassCap: 0.06,
    canopyDensity: 0.24,
    forestFreq: 0.42,
    rockFreq: 0.72,
    vegFreq: 0.32,
    windScale: 1.10,
    primarySurfaces: ['ash', 'burned_ground', 'rocky_soil', 'volcanic_soil', 'gravel'],
    treeMix: [
      ['burned_tree', 0.42], ['dead_leafless', 0.28], ['broken_trunk', 0.16],
      ['fallen_tree', 0.10], ['cliffside_root', 0.04],
    ],
    geologyMix: [
      ['sharp_mountain_rock', 0.24], ['broken_cliff', 0.20], ['fractured_lava_rock', 0.16],
      ['stone_rubble', 0.18], ['cliff_face', 0.12], ['obsidian_rock', 0.10],
    ],
    vegMix: [
      ['burned_bushes', 0.34], ['dry_dead_veg', 0.34], ['thorn_bush', 0.20], ['twisted_roots', 0.12],
    ],
  },
  veil: {
    id: 'veil',
    name: 'Veiled Marsh & Flooded Crossings',
    tagline: 'Sunken Mudflats, Willows Draped in Mist, Reed Shoals & Drowned Canals',
    pathwayStyle: 'boardwalk',
    grassCap: 0.18,
    canopyDensity: 0.52,
    forestFreq: 0.56,
    rockFreq: 0.38,
    vegFreq: 0.86,
    windScale: 0.60,
    primarySurfaces: ['mud', 'shallow_water', 'moss', 'sand', 'dirt'],
    treeMix: [
      ['weeping_willow', 0.34], ['dead_leafless', 0.22], ['twisted_oak', 0.20],
      ['moss_woodland', 0.16], ['fallen_tree', 0.08],
    ],
    geologyMix: [
      ['riverbank_rock', 0.32], ['moss_rock', 0.28], ['medium_rocks', 0.18],
      ['small_stones', 0.14], ['cave_rock_formation', 0.08],
    ],
    vegMix: [
      ['reeds', 0.24], ['cattails', 0.24], ['ground_moss', 0.16], ['glow_mushrooms', 0.14],
      ['twisted_roots', 0.12], ['hanging_ivy', 0.10],
    ],
  },
  ring: {
    id: 'ring',
    name: 'Skybreak Snow Highlands',
    tagline: 'Glacial Peaks, Snow-Drifted Pines, Shattered Cliffs & Icy Ridges',
    pathwayStyle: 'mountain',
    grassCap: 0.04,
    canopyDensity: 0.36,
    forestFreq: 0.44,
    rockFreq: 0.80,
    vegFreq: 0.34,
    windScale: 1.25,
    primarySurfaces: ['snow', 'ice', 'rocky_soil', 'gravel', 'crystal_ground'],
    treeMix: [
      ['snow_pine', 0.48], ['tall_fir', 0.22], ['cliffside_root', 0.16],
      ['dead_leafless', 0.14],
    ],
    geologyMix: [
      ['snow_rock', 0.30], ['sharp_mountain_rock', 0.24], ['cliff_face', 0.16],
      ['crystal_rock', 0.12], ['broken_cliff', 0.10], ['natural_rock_arch', 0.08],
    ],
    vegMix: [
      ['snow_shrubs', 0.42], ['crystalline_veg', 0.24], ['dry_dead_veg', 0.22], ['blue_flowers', 0.12],
    ],
  },
  foundry: {
    id: 'foundry',
    name: 'Cathedral Crystal Highlands',
    tagline: 'Quartz Spires, Alpine Pine Cliffs, Sunken Abbey & Cataract Caverns',
    pathwayStyle: 'stone_pavement',
    grassCap: 0.14,
    canopyDensity: 0.48,
    forestFreq: 0.52,
    rockFreq: 0.68,
    vegFreq: 0.62,
    windScale: 0.82,
    primarySurfaces: ['crystal_ground', 'rocky_soil', 'moss', 'stone_pavement', 'gravel'],
    treeMix: [
      ['crystalline_tree', 0.30], ['medieval_pine', 0.24], ['tall_fir', 0.20],
      ['moss_woodland', 0.16], ['cliffside_root', 0.10],
    ],
    geologyMix: [
      ['crystal_rock', 0.32], ['cave_rock_formation', 0.18], ['natural_stone_pillar', 0.16],
      ['sharp_mountain_rock', 0.14], ['moss_rock', 0.12], ['rocky_outcrop', 0.08],
    ],
    vegMix: [
      ['crystalline_veg', 0.26], ['glow_mushrooms', 0.20], ['blue_flowers', 0.18],
      ['ferns', 0.16], ['ground_moss', 0.12], ['glow_supernatural_plants', 0.08],
    ],
  },
  starless: {
    id: 'starless',
    name: 'Obsidian Caldera & Magma Peaks',
    tagline: 'Molten Basalt Ridges, Obsidian Spires, Ash Drifts & Charred Skeleton Forests',
    pathwayStyle: 'mountain',
    grassCap: 0.0,
    canopyDensity: 0.18,
    forestFreq: 0.30,
    rockFreq: 0.86,
    vegFreq: 0.22,
    windScale: 1.15,
    primarySurfaces: ['volcanic_soil', 'burned_ground', 'ash', 'rocky_soil', 'gravel'],
    treeMix: [
      ['burned_tree', 0.48], ['dead_leafless', 0.30], ['broken_trunk', 0.14], ['fallen_tree', 0.08],
    ],
    geologyMix: [
      ['obsidian_rock', 0.30], ['fractured_lava_rock', 0.28], ['sharp_mountain_rock', 0.18],
      ['cliff_face', 0.12], ['natural_rock_arch', 0.06], ['stone_rubble', 0.06],
    ],
    vegMix: [
      ['burned_bushes', 0.48], ['dry_dead_veg', 0.34], ['glow_supernatural_plants', 0.18],
    ],
  },
  interchange: {
    id: 'interchange',
    name: 'Eclipse Interchange & Void Rift',
    tagline: 'Floating Astral Stone, Crystal Growths, Warped Rift Trees & Broken Viaducts',
    pathwayStyle: 'stone_pavement',
    grassCap: 0.02,
    canopyDensity: 0.28,
    forestFreq: 0.38,
    rockFreq: 0.78,
    vegFreq: 0.46,
    windScale: 1.35,
    primarySurfaces: ['crystal_ground', 'volcanic_soil', 'gravel', 'rocky_soil', 'stone_pavement'],
    treeMix: [
      ['corrupted_tree', 0.40], ['crystalline_tree', 0.28], ['dead_leafless', 0.18], ['broken_trunk', 0.14],
    ],
    geologyMix: [
      ['floating_rock', 0.30], ['obsidian_rock', 0.24], ['crystal_rock', 0.22],
      ['natural_stone_pillar', 0.14], ['broken_cliff', 0.10],
    ],
    vegMix: [
      ['glow_supernatural_plants', 0.34], ['crystalline_veg', 0.28], ['glow_mushrooms', 0.20], ['dry_dead_veg', 0.18],
    ],
  },
});

export const BIOME_IDS = Object.freeze(Object.keys(BIOME_DEFS));

export function biomeForRegion(regionId) {
  return BIOME_DEFS[regionId] ?? BIOME_DEFS.wilds;
}

/** Deterministic weighted pick from `[[id, weight], ...]` table. */
export function pickWeighted(rng, table) {
  if (!table?.length) return null;
  let total = 0;
  for (let i = 0; i < table.length; i++) total += table[i][1];
  let r = rng() * (total || 1);
  for (let i = 0; i < table.length; i++) {
    r -= table[i][1];
    if (r <= 0) return table[i][0];
  }
  return table[table.length - 1][0];
}

/**
 * Evaluate continuous terrain surface & ecological zone parameters at world `(x, z)`
 * using regional definitions, multi-octave noise, water/road proximity, and optional Creator overrides.
 */
export function evaluateNaturalZone(x, z, baseSample = null, overrides = null) {
  const regId = baseSample?.region?.id ?? 'wilds';
  const def = biomeForRegion(regId);

  // Check manual Surface Paint / Biome brush overrides from Sandbox/Creator if supplied
  if (overrides?.surfaceBrushes?.length) {
    for (let i = overrides.surfaceBrushes.length - 1; i >= 0; i--) {
      const b = overrides.surfaceBrushes[i];
      const d = Math.hypot(x - b.x, z - b.z);
      if (d <= b.r) {
        const surf = SURFACE_BY_ID[b.surfaceId] ?? SURFACE_BY_ID.dirt;
        return {
          biomeId: def.id,
          surfaceId: surf.id,
          surfaceIdx: surf.idx,
          forestFactor: b.surfaceId === 'forest_floor' || b.surfaceId === 'fallen_leaves' ? 0.9 : 0.15,
          mountainFactor: b.surfaceId === 'rocky_soil' || b.surfaceId === 'gravel' ? 0.85 : 0.1,
          shoreFactor: b.surfaceId === 'mud' || b.surfaceId === 'sand' ? 0.85 : 0.0,
          canopyShade: b.surfaceId === 'forest_floor' ? 0.88 : 0.0,
          naturalGrass: Math.min(surf.grass, def.grassCap),
        };
      }
    }
  }

  const macroF = fbm2(x * 0.0085 + 11.3, z * 0.0085 - 7.1, 3);
  const patchF = fbm2(x * 0.028 - 4.2, z * 0.028 + 9.6, 2);
  const microF = hash2(Math.floor(x * 0.25), Math.floor(z * 0.25));

  const regDist = baseSample?.regionDist ?? 999;
  const regR = baseSample?.region?.r ?? 46;
  const inArena = baseSample?.region?.kind === 'boss' && regDist < regR * 0.92;
  const nearHub = regId === 'refuge' && regDist < regR * 1.1;
  const nearLandmark = OPEN_LANDMARKS.some((lm) => Math.hypot(x - lm.x, z - lm.z) < lm.r + 6);
  const nearPond = OPEN_PONDS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 12);

  const waterF = Math.max(baseSample?.water ?? 0, baseSample?.lava ?? 0);
  const roadF = baseSample?.road ?? 0;
  const plazaF = baseSample?.plaza ?? 0;

  // Compute mountain ridge / rocky outcrop factor cleanly around perimeter & high relief passes
  const rimDist = Math.hypot(x / 1155, z / 865);
  const mountainFactor = Math.max(0, Math.min(1,
    (rimDist - 0.74) * 2.6 + Math.max(0, macroF - 0.56) * def.rockFreq * 1.65
  ));
  const shoreFactor = Math.max(waterF, nearPond ? 0.55 : 0);

  // Woodland cluster density drops inside hubs, roads, boss arenas, peaks & deep swamps
  let forestFactor = Math.max(0, Math.min(1,
    (macroF * 0.65 + patchF * 0.35 - 0.32) * 1.85 * def.forestFreq
  ));
  if (inArena || nearHub || nearLandmark || roadF > 0.25 || plazaF > 0.25 || waterF > 0.15) {
    forestFactor *= 0.08;
  }

  let surfaceId = def.primarySurfaces[0] ?? 'dirt';
  if ((baseSample?.lava ?? 0) > 0.15) {
    surfaceId = 'burned_ground';
  } else if (waterF > 0.45) {
    surfaceId = 'shallow_water';
  } else if (roadF > 0.45 || plazaF > 0.45) {
    surfaceId = def.pathwayStyle === 'stone_pavement' ? 'stone_pavement'
      : def.pathwayStyle === 'gravel' ? 'gravel'
      : 'dirt';
  } else if (shoreFactor > 0.12 && (regId === 'veil' || regId === 'grove')) {
    surfaceId = patchF > 0.45 ? 'mud' : 'moss';
  } else if (shoreFactor > 0.12) {
    surfaceId = microF > 0.45 ? 'sand' : 'mud';
  } else if (regId === 'ring') {
    surfaceId = mountainFactor > 0.62 ? 'rocky_soil' : patchF > 0.66 ? 'ice' : 'snow';
  } else if (regId === 'starless') {
    surfaceId = patchF > 0.58 ? 'burned_ground' : macroF > 0.52 ? 'volcanic_soil' : 'ash';
  } else if (regId === 'ash') {
    surfaceId = macroF > 0.56 ? 'burned_ground' : mountainFactor > 0.48 ? 'rocky_soil' : 'ash';
  } else if (regId === 'interchange' || regId === 'foundry' || regId === 'code') {
    surfaceId = patchF > 0.54 ? 'crystal_ground' : mountainFactor > 0.5 ? 'rocky_soil' : def.primarySurfaces[0];
  } else if (mountainFactor > 0.52) {
    surfaceId = microF > 0.55 ? 'gravel' : 'rocky_soil';
  } else if (forestFactor > 0.42) {
    surfaceId = regId === 'fox' ? 'fallen_leaves' : (patchF > 0.56 ? 'moss' : 'forest_floor');
  } else {
    surfaceId = patchF > 0.55 ? 'sparse_grass' : (def.primarySurfaces[1] ?? 'dirt');
  }

  const surfDef = SURFACE_BY_ID[surfaceId] ?? SURFACE_BY_ID.dirt;
  const canopyShade = Math.max(0, Math.min(1, forestFactor * def.canopyDensity));

  // Reduce uniform grass exposure naturally everywhere except intended pasture meadows & Cinderwood center glade
  let naturalGrass = Math.min(def.grassCap, surfDef.grass);
  if (surfaceId === 'forest_floor' || surfaceId === 'fallen_leaves' || surfaceId === 'rocky_soil'
      || surfaceId === 'gravel' || surfaceId === 'stone_pavement' || surfaceId === 'snow'
      || surfaceId === 'ice' || surfaceId === 'ash' || surfaceId === 'volcanic_soil'
      || surfaceId === 'burned_ground' || surfaceId === 'mud') {
    naturalGrass *= 0.16;
  }
  if (canopyShade > 0.45) naturalGrass *= 0.25;
  if (inArena && regId === 'cinderwood') naturalGrass = Math.max(naturalGrass, 0.85);

  return {
    biomeId: def.id,
    surfaceId,
    surfaceIdx: surfDef.idx,
    forestFactor,
    mountainFactor,
    shoreFactor,
    canopyShade,
    naturalGrass: Math.max(0, Math.min(1, naturalGrass)),
  };
}
