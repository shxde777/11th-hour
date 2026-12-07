import { range } from '../../core/rng.js';
import { TAU } from '../../core/math.js';
import { OPEN_REGIONS, OPEN_LANDMARKS, OPEN_PONDS, isOnOpenRoad, isInPond } from '../openWorldLayout.js';
import { pickWeighted } from './biomeRegistry.js';
import { TREE_BY_ID, buildTreeByType } from './trees.js';
import { GEOLOGY_BY_ID, buildGeologyByType } from './geology.js';
import { buildVegetationByType } from './vegetation.js';

/**
 * Ecological Composition & Gameplay Clearance Helpers (`src/world/nature/compositions.js`).
 * Composes natural forests, cliff passes, burial grounds, waterfronts, and wayside clearings
 * while strictly safeguarding all Boss Rush arenas (`0..reg.r`), hubs, doorways, walkways, and highways.
 */

export function isNaturalPlacementClear(x, z, pad = 2.5, { extraExclusions = [], customRoads = [] } = {}) {
  for (let i = 0; i < OPEN_REGIONS.length; i++) {
    const r = OPEN_REGIONS[i];
    const guard = r.kind === 'boss' ? r.r + 6 + pad : r.kind === 'hub' ? r.r + 8 + pad : r.r * 0.65 + pad;
    if (Math.hypot(x - r.x, z - r.z) < guard) return false;
  }
  for (let i = 0; i < OPEN_LANDMARKS.length; i++) {
    const lm = OPEN_LANDMARKS[i];
    if (Math.hypot(x - lm.x, z - lm.z) < lm.r + 4 + pad) return false;
  }
  if (isInPond(x, z, pad + 3.5)) return false;
  if (isOnOpenRoad(x, z, pad + 4.5)) return false;
  for (let i = 0; i < customRoads.length; i++) {
    const cr = customRoads[i];
    if (cr?.containsPoint?.(x, z, pad + 3.0)) return false;
  }
  for (let i = 0; i < extraExclusions.length; i++) {
    const ex = extraExclusions[i];
    if (Math.hypot(x - ex.x, z - ex.z) < (ex.r ?? 6) + pad) return false;
  }
  return true;
}

export function isWaterSample(x, z, sampleFn) {
  const s = sampleFn?.(x, z);
  return (s?.water ?? 0) > 0.08 || (s?.lava ?? 0) > 0.08;
}

function appendBuilt(out, res, x, z, treeMeta, colMeta) {
  if (res?.woods?.length) out.woodGeos.push(...res.woods);
  if (res?.stones?.length) out.stoneGeos.push(...res.stones);
  if (res?.glow?.length) out.glowGeos.push(...res.glow);
  if (treeMeta && out.treeSpots) out.treeSpots.push({ x, z, r: treeMeta.spotR ?? 2.6 });
  if (colMeta && (colMeta.r ?? 0) > 0 && out.colliders) {
    out.colliders.add(x, z, colMeta.r, colMeta.kind ?? 'stone');
  }
}

/** Multi-layer forest cluster: canopy oak/pine/special trees + mid-story saplings/snags + moss rocks + ferns/bushes. */
export function composeForestCluster(rng, cx, cz, radius, biome, out, {
  treeCount = 8,
  rockCount = 3,
  vegCount = 12,
  sampleFn = null,
  extraExclusions = [],
} = {}) {
  let placed = 0;
  for (let i = 0; i < treeCount * 2 && placed < treeCount; i++) {
    const a = (i / treeCount) * TAU + range(rng, -0.35, 0.35);
    const d = range(rng, 2.2, radius);
    const x = cx + Math.cos(a) * d;
    const z = cz + Math.sin(a) * d;
    if (!isNaturalPlacementClear(x, z, 2.2, { extraExclusions }) || isWaterSample(x, z, sampleFn)) continue;

    const treeId = pickWeighted(rng, biome.treeMix);
    const def = TREE_BY_ID[treeId] ?? TREE_BY_ID.ancient_oak;
    const scale = range(rng, 0.88, 1.32);
    const res = buildTreeByType(treeId, rng, x, z, { scale, yaw: rng() * TAU, variant: i });
    appendBuilt(out, res, x, z, def, { r: def.colliderR * scale, kind: 'trunk' });
    placed++;
  }

  for (let i = 0; i < rockCount; i++) {
    const a = rng() * TAU;
    const d = range(rng, 1.5, radius * 0.9);
    const x = cx + Math.cos(a) * d;
    const z = cz + Math.sin(a) * d;
    if (!isNaturalPlacementClear(x, z, 1.5, { extraExclusions }) || isWaterSample(x, z, sampleFn)) continue;

    const rockId = pickWeighted(rng, biome.geologyMix);
    const def = GEOLOGY_BY_ID[rockId] ?? GEOLOGY_BY_ID.medium_rocks;
    const scale = range(rng, 0.78, 1.18);
    const res = buildGeologyByType(rockId, rng, x, z, { scale, yaw: rng() * TAU });
    appendBuilt(out, res, x, z, null, def.colliderR > 0 ? { r: def.colliderR * scale * 0.78, kind: 'boulder' } : null);
  }

  for (let i = 0; i < vegCount; i++) {
    const a = rng() * TAU;
    const d = range(rng, 0.8, radius * 1.05);
    const x = cx + Math.cos(a) * d;
    const z = cz + Math.sin(a) * d;
    if (!isNaturalPlacementClear(x, z, 0.6, { extraExclusions }) || isWaterSample(x, z, sampleFn)) continue;

    const vegId = pickWeighted(rng, biome.vegMix);
    const res = buildVegetationByType(vegId, rng, x, z, { scale: range(rng, 0.85, 1.35), windScale: biome.windScale });
    appendBuilt(out, res, x, z, null, null);
  }
  return placed;
}

/** Mountain cliff ridge vignette: stacked cliff faces, sharp mountain spires, rubble & exposed-root pines. */
export function composeMountainCliff(rng, x, z, yaw, scale, biome, out) {
  const cliffRes = buildGeologyByType('cliff_face', rng, x, z, { scale, yaw });
  appendBuilt(out, cliffRes, x, z, null, { r: 2.6 * scale, kind: 'stone' });

  const offX = x + Math.cos(yaw) * 3.6 * scale;
  const offZ = z + Math.sin(yaw) * 3.6 * scale;
  const spireRes = buildGeologyByType(biome.id === 'ring' ? 'snow_rock' : 'sharp_mountain_rock', rng, offX, offZ, { scale: scale * 0.9, yaw });
  appendBuilt(out, spireRes, offX, offZ, null, { r: 1.4 * scale, kind: 'boulder' });

  const rubX = x - Math.sin(yaw) * 3.2 * scale;
  const rubZ = z + Math.cos(yaw) * 3.2 * scale;
  appendBuilt(out, buildGeologyByType('stone_rubble', rng, rubX, rubZ, { scale: scale * 0.95 }), rubX, rubZ, null, null);

  if (biome.id !== 'starless') {
    const tx = x + Math.cos(yaw - 0.8) * 3.8 * scale;
    const tz = z + Math.sin(yaw - 0.8) * 3.8 * scale;
    appendBuilt(out, buildTreeByType('cliffside_root', rng, tx, tz, { scale: scale * 0.85, yaw }), tx, tz, TREE_BY_ID.cliffside_root, { r: 0.42, kind: 'trunk' });
  }
}

/** Waterfront vignette along ponds & marsh shorelines: willows, riverbank stones, reeds & cattails. */
export function composeWaterfront(rng, x, z, yaw, biome, out) {
  const rockRes = buildGeologyByType('riverbank_rock', rng, x, z, { scale: range(rng, 0.85, 1.25), yaw });
  appendBuilt(out, rockRes, x, z, null, { r: 0.85, kind: 'boulder' });

  const rx = x + Math.cos(yaw) * 1.9;
  const rz = z + Math.sin(yaw) * 1.9;
  appendBuilt(out, buildVegetationByType('reeds', rng, rx, rz, { scale: 1.05, windScale: biome.windScale }), rx, rz, null, null);

  const cx = x - Math.cos(yaw) * 1.7;
  const cz = z - Math.sin(yaw) * 1.7;
  appendBuilt(out, buildVegetationByType('cattails', rng, cx, cz, { scale: 1.0, windScale: biome.windScale }), cx, cz, null, null);
}

/** Haunted burial vignette in Resurrection Wilds / Veil / Grove: twisted/dead tree, moss stone, flowers, hanging ivy. */
export function composeBurialGround(rng, cx, cz, biome, out) {
  appendBuilt(out, buildTreeByType('dead_leafless', rng, cx - 3.2, cz - 2.4, { scale: 1.05 }), cx - 3.2, cz - 2.4, TREE_BY_ID.dead_leafless, { r: 0.46, kind: 'trunk' });
  appendBuilt(out, buildGeologyByType('moss_rock', rng, cx + 2.6, cz - 1.8, { scale: 1.1 }), cx + 2.6, cz - 1.8, null, { r: 1.1, kind: 'boulder' });
  appendBuilt(out, buildVegetationByType('white_flowers', rng, cx + 0.8, cz + 2.0, { scale: 1.1, windScale: biome.windScale }), cx + 0.8, cz + 2.0, null, null);
  appendBuilt(out, buildVegetationByType('dry_dead_veg', rng, cx - 1.8, cz + 2.2, { scale: 1.0, windScale: biome.windScale }), cx - 1.8, cz + 2.2, null, null);
}

/** Minor roadside discovery ruin vignette: pillar/rubble + creeping ivy + glowing flowers/mushrooms. */
export function composeRoadsideRuin(rng, x, z, yaw, biome, out) {
  appendBuilt(out, buildGeologyByType('natural_stone_pillar', rng, x, z, { scale: 0.72, yaw }), x, z, null, { r: 0.9, kind: 'stone' });
  appendBuilt(out, buildGeologyByType('stone_rubble', rng, x + 1.6, z + 1.1, { scale: 0.85, yaw }), x + 1.6, z + 1.1, null, null);
  appendBuilt(out, buildVegetationByType('climbing_vines', rng, x + 0.4, z + 0.3, { scale: 0.9, windScale: biome.windScale }), x + 0.4, z + 0.3, null, null);
  appendBuilt(out, buildVegetationByType(biome.id === 'ash' ? 'burned_bushes' : 'ferns', rng, x - 1.4, z + 1.2, { scale: 0.95, windScale: biome.windScale }), x - 1.4, z + 1.2, null, null);
}

/** Sacred sanctuary glade vignette: pale glowing sacred tree, crystal/moss boulders, luminescent flora. */
export function composeSanctuaryGlade(rng, cx, cz, biome, out) {
  appendBuilt(out, buildTreeByType('sacred_tree', rng, cx, cz, { scale: 1.15 }), cx, cz, TREE_BY_ID.sacred_tree, { r: 0.62, kind: 'trunk' });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    const rx = cx + Math.cos(a) * 4.4;
    const rz = cz + Math.sin(a) * 4.4;
    appendBuilt(out, buildGeologyByType(i % 2 === 0 ? 'crystal_rock' : 'moss_rock', rng, rx, rz, { scale: 0.75 }), rx, rz, null, { r: 0.9, kind: 'boulder' });
    appendBuilt(out, buildVegetationByType('glow_mushrooms', rng, rx + 0.9, rz + 0.6, { scale: 1.0, windScale: biome.windScale }), rx + 0.9, rz + 0.6, null, null);
  }
}
