import { ARCH_REFERENCE_CATALOG } from '../architecture/archRegistry.js';
import { TREE_TYPES } from '../nature/trees.js';
import { GEOLOGY_TYPES } from '../nature/geology.js';
import { VEGETATION_TYPES } from '../nature/vegetation.js';
import { WATER_ASSET_TYPES } from './waterAssets.js';
import { JAPANESE_ARCH_TYPES } from '../architecture/japaneseStructures.js';
import { BESTIARY_SPECS } from '../../entities/enemies/openWorld/bestiaryCatalog.js';

/**
 * Unified Shared Asset Registry (`src/world/assets/assetRegistry.js`).
 * Single source of truth connecting ALL 54 reference entries (#01-#54), modular architectural
 * parts, 18 tree species, 20 rock formations, 22 undergrowth types, Story/Hub NPCs, Enemies,
 * Terrain Plateaus, Roads & Spawners across Open World, Testing Sandbox, Open World Creator,
 * Turntable Previews, and the Showcase Gallery.
 */

export const MODULAR_PART_TYPES = Object.freeze([
  { id: 'part_stone_wall', name: 'Gothic Ashlar Wall Segment', category: 'modular_part', footprint: { w: 4.4, d: 0.9, h: 4.0 }, regions: ['all'] },
  { id: 'part_crenellated_wall', name: 'Crenellated Curtain Battlement', category: 'modular_part', footprint: { w: 6.0, d: 1.4, h: 5.5 }, regions: ['refuge', 'ash', 'starless'] },
  { id: 'part_arched_doorway', name: 'Pointed Gothic Portal Gate', category: 'modular_part', footprint: { w: 4.8, d: 1.1, h: 4.4 }, regions: ['all'] },
  { id: 'part_lancet_window', name: 'Stained-Glass Lancet Wall Bay', category: 'modular_part', footprint: { w: 2.8, d: 0.9, h: 4.2 }, regions: ['wilds', 'foundry', 'city'] },
  { id: 'part_floor_deck', name: 'Walkable Flagstone Floor Deck', category: 'modular_part', footprint: { w: 6.0, d: 6.0, h: 0.45 }, regions: ['all'] },
  { id: 'part_stone_stair', name: 'Walkable Stone Staircase Flight', category: 'modular_part', footprint: { w: 3.6, d: 5.6, h: 3.0 }, regions: ['all'] },
  { id: 'part_roof_gable', name: 'Slate Gable Roof Section', category: 'modular_part', footprint: { w: 6.2, d: 5.2, h: 2.8 }, regions: ['all'] },
  { id: 'part_stone_pillar', name: 'Carved Gothic Column Pillar', category: 'modular_part', footprint: { w: 1.2, d: 1.2, h: 5.2 }, regions: ['all'] },
  { id: 'part_iron_railing', name: 'Wrought-Iron Parapet Railing', category: 'modular_part', footprint: { w: 4.0, d: 0.4, h: 1.25 }, regions: ['all'] },
  { id: 'part_wooden_balcony', name: 'Walkable Timber Balcony Deck', category: 'modular_part', footprint: { w: 5.0, d: 2.6, h: 0.35 }, regions: ['refuge', 'fox', 'veil'] },
  { id: 'part_brazier_stand', name: 'Lit Iron Flame Brazier', category: 'modular_part', footprint: { w: 1.1, d: 1.1, h: 1.85 }, regions: ['all'] },
  { id: 'part_wooden_plank_bridge', name: 'Marsh Timber Boardwalk Segment', category: 'modular_part', footprint: { w: 3.6, d: 6.0, h: 0.5 }, regions: ['veil', 'grove', 'fox'] },
  { id: 'part_banner_pole', name: 'Heraldic Sunburst Standard', category: 'modular_part', footprint: { w: 1.0, d: 0.4, h: 3.8 }, regions: ['refuge', 'ash', 'cinderwood', 'city'] },
  { id: 'terrain_plateau_raise', name: 'Elevated Rock & Ruin Plateau', category: 'infrastructure', footprint: { w: 16.0, d: 16.0, h: 3.2 }, regions: ['all'] },
]);

export const NPC_ASSET_TYPES = Object.freeze([
  { id: 'npc_blacksmith', npcId: 'blacksmith', name: 'NPC · The Forgotten Blacksmith', story: true, regions: ['refuge'] },
  { id: 'npc_oracle', npcId: 'oracle', name: 'NPC · The Silent Oracle', story: true, regions: ['refuge', 'grove'] },
  { id: 'npc_merchant', npcId: 'merchant', name: 'NPC · The Wandering Merchant', story: true, regions: ['refuge', 'city'] },
  { id: 'npc_knight', npcId: 'knight', name: 'NPC · The Fallen Knight', story: true, regions: ['wilds', 'refuge'] },
  { id: 'npc_rival', npcId: 'rival', name: 'NPC · The Veiled Rival', story: true, regions: ['refuge', 'veil'] },
  { id: 'npc_hub_healer', npcId: 'hub_healer', name: 'NPC · Sister Elara (Healer)', story: false, regions: ['refuge'] },
  { id: 'npc_hub_alchemist', npcId: 'hub_alchemist', name: 'NPC · Vesper the Distiller', story: false, regions: ['refuge', 'code'] },
  { id: 'npc_hub_innkeeper', npcId: 'hub_innkeeper', name: 'NPC · Master Bram (Innkeeper)', story: false, regions: ['refuge'] },
  { id: 'npc_hub_stable', npcId: 'hub_stable', name: 'NPC · Corvus the Groom', story: false, regions: ['refuge'] },
  { id: 'npc_hub_warden', npcId: 'hub_warden', name: 'NPC · Sergeant Vane (Warden)', story: false, regions: ['refuge', 'ash'] },
]);

export const ROAD_ASSET_TYPES = Object.freeze([
  { id: 'spline_road_dirt', surfaceId: 'dirt', width: 5.8, name: 'Spline Road · Dirt Track' },
  { id: 'spline_road_stone', surfaceId: 'stone_pavement', width: 6.4, name: 'Spline Road · Stone Highway' },
  { id: 'spline_road_gravel', surfaceId: 'gravel', width: 5.4, name: 'Spline Road · Gravel Path' },
  { id: 'spline_road_trail', surfaceId: 'forest_floor', width: 4.2, name: 'Spline Road · Forest Trail' },
  { id: 'spline_road_mountain', surfaceId: 'rocky_soil', width: 5.2, name: 'Spline Road · Mountain Pass' },
  { id: 'spline_road_boardwalk', surfaceId: 'wood_plank', width: 3.8, name: 'Spline Road · Marsh Boardwalk' },
]);

function inferFootprint(entry) {
  const cat = String(entry.category ?? '').toLowerCase();
  if (cat.includes('colossal') || entry.id === 'grand_gothic_castle' || entry.id === 'grand_obsidian_castle'
      || entry.id === 'skybreak_mountain_fortress' || entry.id === 'royal_palace_halcyon'
      || entry.id === 'grand_cathedral_of_glass') {
    return { w: 28, d: 28, h: 18 };
  }
  if (entry.hasInterior || cat.includes('interior') || cat.includes('monument') || cat.includes('infrastructure')) {
    return { w: 14, d: 14, h: 9 };
  }
  return { w: 4.5, d: 4.5, h: 4.0 };
}

function inferCategory(entry) {
  if (entry.id === 'gothic_armory_pavilion') return 'armorStand';
  if (entry.hasInterior && entry.id.includes('interior')) return 'interior';
  const c = String(entry.category ?? '').toLowerCase();
  if (c.includes('prop') || c.includes('loot') || c.includes('navigation') || c.includes('resource')
      || c.includes('waterfront prop') || c.includes('crypt &') || c.includes('defense obstacle')
      || c.includes('battlefield') || c.includes('cemetery')) {
    return 'prop';
  }
  if (c.includes('monument') || c.includes('gateway') || c.includes('landmark') || c.includes('portal')) return 'monument';
  if (c.includes('infrastructure') || c.includes('traversal')) return 'infrastructure';
  return 'structure';
}

const ARCH_ENTRIES = ARCH_REFERENCE_CATALOG.map((entry, idx) => ({
  id: entry.id,
  refIndex: idx + 1,
  refFile: entry.refFile,
  name: entry.name,
  category: inferCategory(entry),
  subCategory: entry.category,
  characteristics: entry.characteristics,
  regions: entry.regions ?? ['all'],
  hasInterior: !!entry.hasInterior,
  interactive: /loot|interact|\[E\]|lever|waystone|lift|well|armory|signpost|crystal|rune|lore/i.test(
    `${entry.category} ${entry.collisionMode} ${entry.characteristics}`
  ),
  animated: /lift|watermill|boat|chest|clock|waystone|gatehouse|crystal|gateway/i.test(entry.id),
  collisionMode: entry.collisionMode,
  footprint: inferFootprint(entry),
  builderId: entry.builderId,
  kind: 'arch',
  status: 'implemented',
  module: entry.hasInterior && idx >= 30 && idx < 36
    ? 'src/world/architecture/interiors.js'
    : idx < 16
      ? (idx < 7 ? 'src/world/architecture/benchmarks.js' : idx === 15 ? 'src/world/openWorldStructures.js' : 'src/world/architecture/monuments.js')
      : idx < 30
        ? 'src/world/architecture/newStructures.js'
        : 'src/world/architecture/props.js',
}));

const MODULAR_ENTRIES = MODULAR_PART_TYPES.map((p) => ({
  id: p.id,
  refIndex: null,
  refFile: 'Procedural Modular Kit',
  name: p.name,
  category: p.category,
  subCategory: 'Modular Building Kit',
  characteristics: `Snap-aligned ${p.name} with OBB physics / walkable deck support.`,
  regions: p.regions,
  hasInterior: false,
  interactive: false,
  animated: false,
  collisionMode: 'OBB solid or walkable deck surface',
  footprint: p.footprint,
  builderId: p.id,
  kind: p.id === 'terrain_plateau_raise' ? 'plateau' : 'modular',
  status: 'implemented',
  module: 'src/world/assets/assetFactory.js',
}));

const TREE_ENTRIES = TREE_TYPES.map((t) => ({
  id: `tree_${t.id}`,
  refIndex: null,
  refFile: 'Procedural Tree Library',
  name: t.name,
  category: 'tree',
  subCategory: 'Dark-Fantasy Trees (18)',
  characteristics: 'Procedural multi-branch trunk, root flare, organic swaying canopy & player sightline dither.',
  regions: t.regions,
  hasInterior: false,
  interactive: false,
  animated: true,
  collisionMode: `Trunk radius ${t.colliderR.toFixed(2)}m`,
  footprint: { w: t.spotR * 1.6, d: t.spotR * 1.6, h: 6.5 },
  builderId: t.id,
  kind: 'tree',
  status: 'implemented',
  module: 'src/world/nature/trees.js',
}));

const ROCK_ENTRIES = GEOLOGY_TYPES.map((g) => ({
  id: `rock_${g.id}`,
  refIndex: null,
  refFile: 'Procedural Geology Library',
  name: g.name,
  category: 'rock',
  subCategory: 'Geological Formations (20)',
  characteristics: 'Angular displaced facets, carved ASCII relief, selective collision & emissive mineral veins.',
  regions: ['all'],
  hasInterior: false,
  interactive: false,
  animated: false,
  collisionMode: g.colliderR > 0 ? `Stone collider r=${g.colliderR.toFixed(2)}m` : 'Decorative rubble (no wall block)',
  footprint: { w: Math.max(1.4, g.colliderR * 2), d: Math.max(1.4, g.colliderR * 2), h: g.arch ? 4.8 : 2.8 },
  builderId: g.id,
  kind: 'rock',
  status: 'implemented',
  module: 'src/world/nature/geology.js',
}));

const VEG_ENTRIES = VEGETATION_TYPES.map((v) => ({
  id: `veg_${v.id}`,
  refIndex: null,
  refFile: 'Procedural Vegetation Library',
  name: v.name,
  category: 'vegetation',
  subCategory: 'Undergrowth & Flora (22)',
  characteristics: 'GPU wind-swaying low foliage & bioluminescent spores with zero movement obstruction.',
  regions: ['all'],
  hasInterior: false,
  interactive: false,
  animated: true,
  collisionMode: 'Passable foliage (zero physics block)',
  footprint: { w: 1.4, d: 1.4, h: 1.1 },
  builderId: v.id,
  kind: 'vegetation',
  status: 'implemented',
  module: 'src/world/nature/vegetation.js',
}));

const NPC_ENTRIES = NPC_ASSET_TYPES.map((n) => ({
  id: n.id,
  refIndex: null,
  refFile: n.story ? 'Story NPC Portrait Rig' : 'Hub Service NPC Rig',
  name: n.name,
  category: 'npc',
  subCategory: n.story ? 'Story NPC' : 'Hub Service NPC',
  characteristics: 'Interactive sanctuary NPC with dialogue triggers & quest progression hooks.',
  regions: n.regions,
  hasInterior: false,
  interactive: true,
  animated: true,
  collisionMode: 'Soft actor capsule',
  footprint: { w: 1.2, d: 1.2, h: 2.0 },
  builderId: n.npcId,
  kind: 'npc',
  status: 'implemented',
  module: 'src/entities/npc/npcs.js',
}));

const SKELETON_TYPES = [
  { id: 'skeleton_skirmisher', variant: 'skirmisher', name: 'Skeleton · Risen Skirmisher' },
  { id: 'skeleton_warrior', variant: 'warrior', name: 'Skeleton · Shieldbearer Warrior' },
  { id: 'skeleton_champion', variant: 'champion', name: 'Skeleton · Greatsword Champion' },
  { id: 'skeleton_caster', variant: 'caster', name: 'Skeleton · Bone Caster' },
  { id: 'skeleton_dummy', variant: 'dummy', name: 'Skeleton · Sparring Bone Dummy' },
];

const ENEMY_ENTRIES = [
  ...SKELETON_TYPES.map((s) => ({
    id: s.id,
    refIndex: null,
    refFile: 'Skeleton Combat Rig',
    name: s.name,
    category: 'enemy',
    subCategory: 'Undead Skeleton',
    characteristics: 'Tactical parryable/destructible skeleton combat unit.',
    regions: ['all'],
    hasInterior: false,
    interactive: false,
    animated: true,
    collisionMode: 'Combat actor bodyCircle',
    footprint: { w: 1.4, d: 1.4, h: 2.0 },
    builderId: s.variant,
    kind: 'skeleton',
    status: 'implemented',
    module: 'src/entities/enemies/skeleton/skeleton.js',
  })),
  ...Object.values(BESTIARY_SPECS).map((b) => ({
    id: `mob_${b.id}`,
    refIndex: null,
    refFile: b.tier === 'miniboss'
      ? 'Dark Fantasy Creature Lineup.png'
      : b.tier === 'elite'
        ? 'Six Dark-Fantasy Elite Enemies.png'
        : b.tier === 'spectral'
          ? 'Samurai V1 Spectral & Hollow Lineup'
          : 'Gothic Monster Bestiary Lineup.png',
    name: `${b.tier === 'miniboss' ? 'Mini Boss' : b.tier === 'elite' ? 'Elite' : b.tier === 'spectral' ? 'Spectral' : 'Monster'} · ${b.name}`,
    category: b.tier === 'miniboss' ? 'miniboss' : 'enemy',
    subCategory: `Bestiary (${b.tier})`,
    characteristics: `${b.bossRef} — HP ${b.hp}, Posture ${b.posture}`,
    regions: ['all'],
    hasInterior: false,
    interactive: false,
    animated: true,
    collisionMode: `Combat rig r=${b.radius}m`,
    footprint: { w: b.scale * 2.0, d: b.scale * 2.0, h: b.scale * 2.2 },
    builderId: b.id,
    kind: 'bestiary',
    status: 'implemented',
    module: 'src/entities/enemies/openWorld/openWorldEnemy.js',
  })),
];

const ROAD_AND_SPAWN_ENTRIES = [
  ...ROAD_ASSET_TYPES.map((r) => ({
    id: r.id,
    refIndex: null,
    refFile: 'Spline Road Tool',
    name: r.name,
    category: 'road',
    subCategory: 'World Creator Spline',
    characteristics: `Paints ${r.surfaceId} spline surface (${r.width}m wide) and excludes overlapping grass & trees.`,
    regions: ['all'],
    hasInterior: false,
    interactive: false,
    animated: false,
    collisionMode: 'Passable terrain surface',
    footprint: { w: r.width, d: r.width, h: 0.2 },
    builderId: r.surfaceId,
    kind: 'road',
    status: 'implemented',
    module: 'src/world/creator/roadSpline.js',
  })),
  {
    id: 'spawner_bonfire_checkpoint',
    refIndex: null,
    refFile: 'Checkpoint Shrine',
    name: 'Checkpoint · Bonfire Fast-Travel Node',
    category: 'spawner',
    subCategory: 'Spawn & Checkpoints',
    characteristics: 'Restores flasks, saves progress, and unlocks Fast Travel in World Map.',
    regions: ['all'],
    hasInterior: false,
    interactive: true,
    animated: true,
    collisionMode: 'Bonfire brazier collider r=0.82m',
    footprint: { w: 2.2, d: 2.2, h: 1.5 },
    builderId: 'bonfireCheckpoint',
    kind: 'spawner',
    status: 'implemented',
    module: 'src/world/forest.js',
  },
];

const WATER_ENTRIES = WATER_ASSET_TYPES.map((w) => ({
  id: w.id,
  refIndex: null,
  refFile: 'Next-Gen Water System',
  name: w.name,
  category: 'water',
  subCategory: w.subCategory,
  characteristics: w.characteristics,
  regions: w.regions,
  hasInterior: false,
  interactive: w.id.includes('pond') || w.id.includes('ripple') || w.id.includes('rain') || w.id.includes('basin') || w.id.includes('prefab'),
  animated: true,
  collisionMode: 'Selective wet shore/boulder colliders + walkable shallow basin',
  footprint: w.footprint,
  builderId: w.id,
  kind: 'water',
  defaults: w.defaults,
  status: 'implemented',
  module: 'src/world/assets/waterAssets.js',
}));

const JAPANESE_ARCH_ENTRIES = JAPANESE_ARCH_TYPES.map((j) => ({
  id: j.id,
  refIndex: null,
  refFile: 'Japanese Architecture Collection (V1)',
  name: j.name,
  category: 'japanese_arch',
  subCategory: j.subCategory,
  characteristics: j.characteristics,
  regions: ['all'],
  hasInterior: !!j.hasInterior,
  interactive: false,
  animated: true,
  kind: 'japanese_arch',
  builderId: j.builderId,
  status: 'implemented',
  module: 'src/world/architecture/japaneseStructures.js',
}));

export const SHARED_ASSET_REGISTRY = Object.freeze([
  ...ARCH_ENTRIES,
  ...JAPANESE_ARCH_ENTRIES,
  ...MODULAR_ENTRIES,
  ...TREE_ENTRIES,
  ...ROCK_ENTRIES,
  ...VEG_ENTRIES,
  ...WATER_ENTRIES,
  ...NPC_ENTRIES,
  ...ENEMY_ENTRIES,
  ...ROAD_AND_SPAWN_ENTRIES,
]);

export const SHARED_ASSETS_BY_ID = Object.freeze(
  Object.fromEntries(SHARED_ASSET_REGISTRY.map((a) => [a.id, a]))
);

export const SHARED_ASSET_CATEGORIES = Object.freeze([
  { id: 'all', label: 'All Assets' },
  { id: 'structure', label: 'Buildings & Structures' },
  { id: 'japanese_arch', label: 'Japanese Architecture (20)' },
  { id: 'interior', label: 'Enterable Interiors' },
  { id: 'monument', label: 'Monuments & Portals' },
  { id: 'prop', label: 'Props & Interactive' },
  { id: 'infrastructure', label: 'Bridges & Plateaus' },
  { id: 'armorStand', label: 'Armor Stands' },
  { id: 'modular_part', label: 'Modular Building Parts' },
  { id: 'tree', label: 'Trees (18)' },
  { id: 'rock', label: 'Rocks & Cliffs (20)' },
  { id: 'vegetation', label: 'Vegetation & Flora (22)' },
  { id: 'water', label: 'Water & Waterfalls (18)' },
  { id: 'npc', label: 'Story & Hub NPCs' },
  { id: 'enemy', label: 'Skeletons & Monsters' },
  { id: 'miniboss', label: 'Mini Bosses' },
  { id: 'road', label: 'Spline Roads' },
  { id: 'spawner', label: 'Checkpoints' },
  { id: 'custom_3d', label: '3D Engine Objects' },
]);

const CUSTOM_ASSET_LIST = [];
const CUSTOM_ASSETS_BY_ID = Object.create(null);
const CUSTOM_OBJECT_SPECS = Object.create(null);

export function registerCustomAssetDef(def, objectSpec = null) {
  if (!def?.id) return null;
  const idx = CUSTOM_ASSET_LIST.findIndex((a) => a.id === def.id);
  if (idx >= 0) CUSTOM_ASSET_LIST[idx] = def;
  else CUSTOM_ASSET_LIST.push(def);
  CUSTOM_ASSETS_BY_ID[def.id] = def;
  if (objectSpec) CUSTOM_OBJECT_SPECS[def.id] = objectSpec;
  return def;
}

export function unregisterCustomAssetDef(assetId) {
  const idx = CUSTOM_ASSET_LIST.findIndex((a) => a.id === assetId);
  if (idx >= 0) CUSTOM_ASSET_LIST.splice(idx, 1);
  delete CUSTOM_ASSETS_BY_ID[assetId];
  delete CUSTOM_OBJECT_SPECS[assetId];
  return idx >= 0;
}

export function getCustomObjectSpec(assetId) {
  return CUSTOM_OBJECT_SPECS[assetId] ?? null;
}

export function listCustomAssetDefs() {
  return [...CUSTOM_ASSET_LIST];
}

export function getAssetDef(assetId) {
  return SHARED_ASSETS_BY_ID[assetId] ?? CUSTOM_ASSETS_BY_ID[assetId] ?? null;
}

export function listAssets({ category = 'all', region = 'all', query = '', referenceOnly = false } = {}) {
  const q = String(query ?? '').trim().toLowerCase();
  const pool = CUSTOM_ASSET_LIST.length ? [...CUSTOM_ASSET_LIST, ...SHARED_ASSET_REGISTRY] : SHARED_ASSET_REGISTRY;
  return pool.filter((item) => {
    if (referenceOnly && !item.refIndex) return false;
    if (category && category !== 'all' && item.category !== category) return false;
    if (region && region !== 'all' && !item.regions.includes('all') && !item.regions.includes(region)) return false;
    if (q) {
      const hay = `${item.id} ${item.name} ${item.subCategory} ${item.refFile} ${item.characteristics} ${item.regions.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export const REFERENCE_ASSETS_54 = Object.freeze(
  SHARED_ASSET_REGISTRY.filter((a) => Number.isInteger(a.refIndex) && a.refIndex >= 1 && a.refIndex <= 54)
);
