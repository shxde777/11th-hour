import { range } from '../../core/rng.js';
import { TAU } from '../../core/math.js';
import { mul } from '../forest.js';
import { MAT_FN } from './archMaterials.js';
import { StructBuilder, makeRoofSplit, registerRoofZone } from './archModules.js';
import { getPalette } from './archRegistry.js';

/**
 * New Exterior Structures (#17–30) (`src/world/architecture/newStructures.js`).
 * Implements all settlement hub buildings, sacred shrines, dungeons, mausoleums,
 * watermills, aqueducts, crystal caves, knight monuments & bonfire sanctuaries.
 */

/** #17. Dark-Fantasy Medieval Stable Barn (`Dark-Fantasy Medieval Stable Barn.png`). */
export function buildStableBarn(rng, x, z, yaw, scale, out, { regionId = 'refuge', loreId = null } = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneAshlar(pal.stone, { moss: pal.moss * 0.3, H: 6 });
  const wood = MAT_FN.woodPlank(pal.wood);
  const roof = MAT_FN.roofTile(pal.roof);
  const hay = MAT_FN.fabricBanner([0.56, 0.45, 0.16]);

  b.clearGrass(0, 0, 10.5);
  // Cobblestone Stable Courtyard & Walkable Carriage Aisle (`10.8 x 12.2m`)
  b.box(10.8, 0.14, 12.2, 0, 0.07, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 5.2, 5.9, 0.14, 0.14);

  // Perimeter Stone Base + Timber Frame Pillars + Side Horse Stall Bays & Hay Troughs
  for (const sx of [-1, 1]) {
    b.box(0.55, 1.35, 11.4, sx * 4.8, 0.82, 0, stone);
    b.wallCol(sx * 4.8, 0, 0.42, 5.8, 0, 'stable_side');
    for (let pz = -4.8; pz <= 4.8; pz += 3.2) {
      b.cyl(0.22, 0.22, 3.6, 6, sx * 4.8, 2.2, pz, wood);
      b.box(1.6, 0.65, 0.85, sx * 3.4, 0.48, pz, wood); // horse feed trough
      b.box(1.3, 0.28, 0.68, sx * 3.4, 0.85, pz, hay);
    }
  }
  b.box(10.0, 3.6, 0.62, 0, 1.95, -5.6, stone);
  b.wallCol(0, -5.6, 5.0, 0.42, 0, 'stable_back');

  // Front Carriage Archway + Open Studded Oak Doors + Upper Hayloft Balcony & Pulley Hook (`bucket: 'roof'`)
  b.box(2.6, 2.6, 0.55, -3.5, 1.45, 5.6, stone);
  b.box(2.6, 2.6, 0.55, 3.5, 1.45, 5.6, stone);
  b.wallCol(-3.5, 5.6, 1.3, 0.35, 0, 'stable_fl');
  b.wallCol(3.5, 5.6, 1.3, 0.35, 0, 'stable_fr');
  b.gothicPortal(0, 0.14, 5.6, 4.2, 4.0, 0.72, 0, { doors: 'open' });
  b.box(1.5, 1.15, 1.3, -1.8, 4.65, 4.6, hay, { bucket: 'roof' });
  b.box(1.4, 1.05, 1.2, 1.4, 4.60, 4.8, hay, { bucket: 'roof' });
  b.banner(-2.95, 4.2, 5.98, 0.78, 1.85, 0, { col: pal.accent });
  b.banner(2.95, 4.2, 5.98, 0.78, 1.85, 0, { col: pal.accent });
  b.lantern(-2.5, 3.0, 6.1, 0.9, -1);
  b.lantern(2.5, 3.0, 6.1, 0.9, 1);
  b.light(0, 3.1, 5.8, pal.glow, 1.5, 10.0, 0.15);

  // Foreground Wooden Paddock Corral Fence + Side Saddle Tack Rack Shed
  for (const sx of [-1, 1]) {
    b.box(3.4, 0.95, 0.20, sx * 3.8, 0.52, 7.6, wood);
    b.wallCol(sx * 3.8, 7.6, 1.7, 0.25, 0, 'paddock_fence');
  }
  b.box(2.2, 1.85, 1.4, 5.9, 1.0, 2.5, wood);
  b.box(2.5, 0.16, 1.6, 5.9, 2.05, 2.5, roof, { rz: -0.25 });

  // Stepped Timber Hayloft Gable Roof + Ridge Louvre Cupola
  b.gableRoof(10.6, 12.0, 4.0, 3.4, 0, 0, { bucket: 'roof' });
  b.box(1.4, 1.4, 1.4, 0, 7.6, -2.0, stone, { bucket: 'roof' });
  b.cone(1.05, 0.85, 4, 0, 8.75, -2.0, roof, { ry: Math.PI * 0.25, bucket: 'roof' });
  registerRoofZone(out, roofBucket, x, z, 4.8, 5.6, yaw, scale);
  if (loreId) {
    b.lorePlaque(5.6, 0, 4.5, -0.4, {
      id: loreId,
      title: 'ROYAL STABLE LEDGER',
      text: 'Before the Eleventh Hour struck, knights bred pale chargers capable of outrunning ash storms.',
    });
  }
}

/** #18. Dark-Fantasy Merchant Stall (`Dark-Fantasy Merchant Stall.png`). */
export function buildMerchantStall(rng, x, z, yaw, scale, out, {
  regionId = 'refuge',
  clothCol = null,
  lootId = null,
} = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const wood = MAT_FN.woodPlank(pal.wood);
  const cloth = MAT_FN.fabricBanner(clothCol ?? pal.accent);
  const brass = MAT_FN.metalTrim(pal.metal);
  const potions = MAT_FN.crystalGlass([0.85, 0.24, 0.18], { k: 1.2 });

  b.clearGrass(0, 0, 3.8);
  b.box(4.8, 0.14, 3.2, 0, 0.07, 0, wood, { bucket: 'slab' });
  b.deck(0, 0, 2.3, 1.5, 0.14, 0.14);

  // Rear Shelf Bay + Front Plank Counter w/ Scales & Ledger
  b.box(4.4, 2.35, 0.45, 0, 1.32, -1.25, wood);
  b.wallCol(0, 0.85, 2.3, 0.55, 0, 'stall_counter', { minY: 0, maxY: 2.0 });
  b.box(4.2, 0.95, 0.82, 0, 0.62, 0.85, wood);
  b.cyl(0.22, 0.08, 0.45, 6, 0.4, 1.32, 0.85, brass); // balance scale stand
  b.box(0.55, 0.06, 0.06, 0.4, 1.52, 0.85, brass);
  for (const sx of [-1.2, -0.4, 0.5, 1.2]) {
    b.cyl(0.10, 0.08, 0.32, 6, sx, 1.75, -0.95, potions, { bucket: 'glow' });
  }
  for (const sx of [-2.15, 2.15]) {
    b.box(0.22, 3.2, 0.22, sx, 1.7, -1.25, wood);
    b.box(0.22, 2.8, 0.22, sx, 1.5, 1.25, wood);
  }
  // Draped Tattered Awning + Gold Scale Sign Banner + Hanging Lanterns
  b.box(4.8, 0.14, 3.1, 0, 3.05, 0, cloth, { rx: 0.24 });
  b.banner(0, 2.45, 1.48, 1.05, 1.2, 0, { col: clothCol ?? pal.accent });
  b.lantern(-1.95, 2.35, 1.38, 0.82, 0);
  b.lantern(1.95, 2.35, 1.38, 0.82, 0);
  b.cyl(0.36, 0.36, 0.82, 8, -2.55, 0.48, 0.8, wood);
  b.box(0.75, 0.68, 0.75, 2.55, 0.42, 0.9, wood);
  b.light(0, 2.4, 1.5, pal.glow, 1.35, 8.5, 0.16);
  if (lootId) b.chest(1.2, 0.14, -0.5, -0.3, { id: lootId, label: 'Open Merchant Lockbox', echoes: 130, exp: 75 });
}

/** #19. Emerald Healer's Sanctuary (`Emerald Healer’s Sanctuary.png`). */
export function buildHealersSanctuary(rng, x, z, yaw, scale, out, {
  regionId = 'refuge',
  id = 'healer_sanctuary',
} = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneAshlar(pal.stone, { moss: 0.28, H: 8 });
  const trim = MAT_FN.stoneAshlar(mul(pal.stone, 1.16));
  const wood = MAT_FN.woodPlank(pal.wood);
  const roof = MAT_FN.roofTile([0.14, 0.20, 0.18], { moss: 0.26 });
  const emerald = MAT_FN.crystalGlass([0.24, 1.18, 0.56], { k: 1.3 });
  const water = MAT_FN.waterSurface([0.26, 0.84, 0.72], { k: 1.1 });

  b.clearGrass(0, 0, 12);
  // Sanctuary Flagstone Terrace + Approach Stair
  b.box(13.2, 0.36, 11.4, 0, 0.18, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 6.2, 5.4, 0.36, 0.36);
  b.stairRun(0, 6.6, 4.2, 1.8, 0.0, 0.36, 3, 0);

  // Main Chapel Walls (`W=8.4, D=9.2`) + Open Portal + Emerald Stained Lancets
  for (const sx of [-1, 1]) {
    b.box(0.65, 4.6, 9.2, sx * 4.0, 2.66, 0, stone);
    b.wallCol(sx * 4.0, 0, 0.42, 4.6, 0, 'healer_wall');
    b.lancetWindow(sx * 4.34, 2.8, 0, 1.3, 2.6, Math.PI * 0.5, { glow: true, glassCol: [0.22, 1.12, 0.54] });
  }
  b.box(8.4, 5.0, 0.68, 0, 2.86, -4.4, stone);
  b.wallCol(0, -4.4, 4.2, 0.42, 0, 'healer_back');
  b.lancetWindow(0, 3.0, -4.02, 1.4, 2.8, 0, { glow: true, glassCol: [0.24, 1.22, 0.58] });

  // Lower South Jambs + Upper Front Emerald Caduceus Rose Gable in 'roof' bucket
  for (const sx of [-1, 1]) {
    b.box(2.5, 2.0, 0.65, sx * 2.75, 1.36, 4.35, stone);
    b.box(2.5, 2.6, 0.65, sx * 2.75, 3.66, 4.35, stone, { bucket: 'roof' });
    b.wallCol(sx * 2.75, 4.35, 1.3, 0.42, 0, 'healer_fl');
    b.banner(sx * 2.1, 2.8, 4.75, 0.68, 1.85, 0, { col: [0.14, 0.44, 0.24] });
  }
  b.gothicPortal(0, 0.36, 4.35, 2.8, 4.2, 0.72, 0, { doors: 'open' });
  b.lancetWindow(0, 5.6, 4.45, 1.9, 2.6, 0, { glow: true, glassCol: [0.24, 1.25, 0.60], bucket: 'roof' });

  // Left Bell-Belfry Tower (`lx = -4.2, lz = -2.8`) + Right Herbal Apothecary Lean-to & Emerald Healing Fountain
  b.tower(-4.6, 0.36, -2.6, 1.45, 7.6, { sides: 4, spire: true, slits: 1, col: pal.stone });
  // Open-air Herbal Wing on Left (`lx = -6.2, lz = 1.6`)
  b.box(3.0, 0.85, 2.8, -5.8, 0.78, 1.6, wood);
  b.wallCol(-5.8, 1.6, 1.5, 1.4, 0, 'healer_herb_bench', { minY: 0, maxY: 2.2 });
  b.box(3.4, 0.16, 3.2, -5.8, 3.1, 1.6, roof, { rz: 0.22 });

  // Interactive Emerald Crystal Cleansing Basin Fountain (`lx = +5.2, lz = +3.2`)
  b.cyl(1.45, 1.55, 0.78, 10, 5.2, 0.75, 3.2, trim);
  b.cyl(1.28, 1.28, 0.12, 10, 5.2, 1.10, 3.2, water, { bucket: 'glow' });
  b.cone(0.45, 1.35, 6, 5.2, 1.85, 3.2, emerald, { bucket: 'glow' });
  b.wallCol(5.2, 3.2, 1.5, 1.5, 0, 'healer_fountain', { minY: 0, maxY: 2.5 });
  b.interactable({
    id,
    kind: 'healSanctuary',
    lx: 5.2, ly: 0.36, lz: 4.8,
    label: 'Drink Emerald Sanctuary Waters (Full Heal & Flasks)',
  });
  b.light(5.2, 2.2, 3.2, [0.28, 1.15, 0.62], 1.75, 11.5, 0.12);
  b.light(0, 3.2, -2.0, [0.30, 1.1, 0.58], 1.5, 9.5, 0.1);

  b.gableRoof(8.8, 9.6, 4.95, 3.2, 0, 0, { bucket: 'roof', col: [0.14, 0.20, 0.18] });
  registerRoofZone(out, roofBucket, x, z, 4.2, 4.6, yaw, scale);
}

/** #20. Enchanted Alchemist's Workshop (`Enchanted Alchemist’s Workshop.png`). */
export function buildAlchemistWorkshop(rng, x, z, yaw, scale, out, {
  regionId = 'refuge',
  id = 'alchemist_tonic',
} = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneAshlar(pal.stone, { moss: 0.14, H: 8 });
  const plaster = MAT_FN.plasterCracked(pal.plaster, pal.stoneDark);
  const wood = MAT_FN.woodPlank(pal.wood);
  const copper = MAT_FN.metalTrim([0.78, 0.44, 0.20]);
  const lime = MAT_FN.crystalGlass([0.48, 1.32, 0.24], { k: 1.3 });
  const violet = MAT_FN.crystalGlass([0.86, 0.34, 1.35], { k: 1.25 });

  b.clearGrass(0, 0, 11);
  b.box(12.2, 0.34, 9.6, 0, 0.17, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 5.8, 4.6, 0.34, 0.34);
  b.stairRun(0, 5.6, 3.4, 1.6, 0.0, 0.34, 3, 0);

  // Main Timber & Stone Cottage Body (`W=8.0, D=7.2`) + Chimney
  for (const sx of [-1, 1]) {
    b.box(0.55, 4.8, 7.2, sx * 3.8, 2.74, 0, stone);
    b.wallCol(sx * 3.8, 0, 0.4, 3.6, 0, 'alch_wall');
  }
  b.box(8.0, 5.0, 0.55, 0, 2.84, -3.4, plaster);
  b.wallCol(0, -3.4, 4.0, 0.4, 0, 'alch_back');
  b.box(1.3, 8.6, 1.2, 2.2, 4.6, -2.5, stone);

  // Lower Front Entrance Walls + Golden Alchemical Sigil Arch + Upper Bay in 'roof'
  for (const sx of [-1, 1]) {
    b.box(2.5, 2.0, 0.55, sx * 2.75, 1.34, 3.4, stone);
    b.box(2.5, 2.8, 0.55, sx * 2.75, 3.74, 3.4, plaster, { bucket: 'roof' });
    b.wallCol(sx * 2.75, 3.4, 1.3, 0.38, 0, 'alch_fl');
    b.banner(sx * 1.9, 2.6, 3.82, 0.65, 1.65, 0, { col: [0.34, 0.16, 0.42] });
  }
  b.gothicPortal(0, 0.34, 3.4, 2.4, 3.6, 0.65, 0, { doors: 'open' });
  b.roseWheel(0, 4.8, 3.8, 0.72, 0, { glow: false, col: [0.88, 0.66, 0.24], bucket: 'roof' });

  // Outdoor Potion Counter Left (`lx = -5.4`) + Copper Alembic Retort Dome Right (`lx = +5.2`)
  b.box(2.8, 0.85, 2.6, -5.4, 0.76, 1.2, wood);
  b.wallCol(-5.4, 1.2, 1.4, 1.3, 0, 'alch_counter', { minY: 0, maxY: 2.2 });
  b.cyl(0.24, 0.14, 0.65, 8, -5.2, 1.5, 1.2, lime, { bucket: 'glow' });
  b.cyl(0.22, 0.12, 0.58, 8, -5.8, 1.46, 0.9, violet, { bucket: 'glow' });
  b.cyl(0.68, 0.55, 1.85, 8, 5.1, 1.65, 0.5, copper);
  b.cyl(0.55, 0.55, 0.75, 10, 5.1, 2.95, 1.8, lime, { bucket: 'glow' });
  b.wallCol(5.1, 1.1, 1.1, 1.4, 0, 'alch_alembic', { minY: 0, maxY: 3.5 });

  b.interactable({
    id,
    kind: 'alchemyStation',
    lx: -5.4, ly: 0.34, lz: 2.95,
    label: 'Drink Alchemical Ember Tonic (30 Echoes · Stamina & Edge Boost)',
  });
  b.light(-5.4, 2.2, 1.2, [0.46, 1.25, 0.32], 1.55, 9.5, 0.18);
  b.light(5.1, 2.8, 1.8, [0.75, 0.38, 1.25], 1.45, 9.0, 0.14);

  b.gableRoof(8.4, 7.6, 5.15, 3.3, 0, 0, { bucket: 'roof', col: [0.18, 0.12, 0.22] });
  registerRoofZone(out, roofBucket, x, z, 3.8, 3.6, yaw, scale);
}

/** #21. Medieval Fortress Barracks & Training Yard (`Medieval Fortress Barracks Training Yard.png`). */
export function buildBarracksTrainingYard(rng, x, z, yaw, scale, out, { regionId = 'refuge' } = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneAshlar(pal.stone, { moss: pal.moss * 0.4, H: 8 });
  const wood = MAT_FN.woodPlank(pal.wood);
  const roof = MAT_FN.roofTile(pal.roof);
  const straw = MAT_FN.fabricBanner([0.58, 0.46, 0.22]);

  b.clearGrass(0, 0, 15.5);
  // Wide Stone Barracks Hall (`lx = -4.5, lz = -2`) + Adjoining Fenced Dirt Training Yard (`lx = +5.5, lz = +1.5`)
  b.box(22.0, 0.16, 15.0, 0, 0.08, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 10.6, 7.2, 0.16, 0.16);

  // Main Guardhouse Keep Block (`W = 10.5, D = 9.0, lx = -4.5, lz = -2.2`) + Watchtower (`lx = +2.2, lz = -4.8`)
  for (const sx of [-1, 1]) {
    b.box(0.68, 4.8, 9.0, -4.5 + sx * 4.8, 2.56, -2.2, stone);
    b.wallCol(-4.5 + sx * 4.8, -2.2, 0.45, 4.5, 0, 'barracks_side');
  }
  b.box(10.2, 5.0, 0.68, -4.5, 2.66, -6.5, stone);
  b.wallCol(-4.5, -6.5, 5.1, 0.45, 0, 'barracks_back');
  for (const sx of [-1, 1]) {
    b.box(3.2, 2.2, 0.68, -4.5 + sx * 3.2, 1.26, 2.2, stone);
    b.box(3.2, 2.6, 0.68, -4.5 + sx * 3.2, 3.66, 2.2, stone, { bucket: 'roof' });
    b.wallCol(-4.5 + sx * 3.2, 2.2, 1.6, 0.42, 0, 'barracks_front');
    b.banner(-4.5 + sx * 2.2, 2.8, 2.62, 0.85, 2.2, 0, { col: pal.accent });
  }
  b.gothicPortal(-4.5, 0.16, 2.2, 3.0, 4.0, 0.72, 0, { doors: 'open', bucket: 'roof' });
  b.brazier(-6.5, 0.16, 2.9, 0.75);
  b.brazier(-2.5, 0.16, 2.9, 0.75);
  b.tower(2.2, 0.16, -4.8, 1.95, 8.8, { sides: 4, spire: true, hoarding: true, banner: true });

  // Open Training Yard Fence Enclosure (`lx = 1.5 .. 10.2, lz = -1.5 .. +5.8`)
  b.box(0.24, 1.05, 7.2, 10.0, 0.68, 2.1, wood);
  b.wallCol(10.0, 2.1, 0.28, 3.6, 0, 'yard_fence_e');
  b.box(4.8, 1.05, 0.24, 7.6, 0.68, 5.6, wood);
  b.wallCol(7.6, 5.6, 2.4, 0.28, 0, 'yard_fence_s');
  // Covered Spear & Shield Shelter (`lx = +5.8, lz = -1.2`)
  b.box(7.2, 0.18, 2.4, 5.8, 3.1, -1.2, roof, { rx: 0.26, bucket: 'roof' });
  for (const dx of [3.5, 5.8, 8.2]) b.box(0.22, 2.8, 0.22, dx, 1.56, -2.1, wood);

  // 3 Interactive Strikeable Combat Training Dummies in the Dirt Yard!
  for (let i = 0; i < 3; i++) {
    const dx = 3.2 + i * 2.4;
    const dz = 2.4 + (i % 2) * 0.9;
    b.cyl(0.14, 0.14, 1.85, 6, dx, 0.16 + 0.92, dz, wood);
    b.box(1.35, 0.18, 0.18, dx, 1.62, dz, wood);
    b.cyl(0.28, 0.24, 0.85, 6, dx, 1.42, dz, straw);
    b.cyl(0.22, 0.20, 0.38, 6, dx, 2.02, dz, straw);
    b.wallCol(dx, dz, 0.38, 0.38, 0, 'training_dummy', { minY: 0, maxY: 2.4 });
    b.dummy(`${regionId}_dummy_${i}`, dx, 0.16, dz, 0, `Training Dummy #${i + 1}`);
  }
  b.light(-4.5, 2.6, 3.0, pal.glow, 1.6, 11.0, 0.18);
  b.gableRoof(10.4, 9.4, 5.05, 3.2, -4.5, -2.2, { bucket: 'roof' });
  const [rx, , rz] = b.toWorld(-4.5, 0, -2.2);
  registerRoofZone(out, roofBucket, rx, rz, 4.8, 4.6, yaw, scale);
}

/** #22. Tudor Fantasy Cottage Cutaway (`Tudor Fantasy Cottage Cutaway.png`). */
export function buildTudorCottage(rng, x, z, yaw, scale, out, {
  regionId = 'refuge',
  lootId = null,
} = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneAshlar(pal.stone, { moss: pal.moss * 0.35, H: 6 });
  const plaster = MAT_FN.plasterCracked(pal.plaster, pal.stoneDark);
  const wood = MAT_FN.woodPlank(pal.wood);
  const roof = MAT_FN.roofTile(pal.roof);

  b.clearGrass(0, 0, 8.8);
  b.box(9.6, 0.36, 7.8, 0, 0.18, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 4.5, 3.7, 0.36, 0.36);
  b.stairRun(-0.8, 4.6, 2.6, 1.4, 0.0, 0.36, 3, 0);

  // Lower Fieldstone Story + Side Woodshed Lean-To (`lx = -5.6`)
  for (const sx of [-1, 1]) {
    b.box(0.52, 2.6, 7.2, sx * 4.4, 1.66, 0, stone);
    b.box(0.55, 2.4, 7.4, sx * 4.55, 4.16, 0, plaster, { bucket: 'roof' });
    b.wallCol(sx * 4.4, 0, 0.38, 3.6, 0, 'tudor_side');
  }
  b.box(9.2, 5.0, 0.52, 0, 2.86, -3.5, stone);
  b.wallCol(0, -3.5, 4.6, 0.38, 0, 'tudor_back');
  b.box(1.25, 7.8, 1.15, 2.4, 4.2, -2.8, stone); // stone chimney

  // Lower South Jambs + Jetted Upper Balcony Storey (`bucket: 'roof'` hides smoothly upon entry!)
  b.box(2.4, 2.0, 0.52, -3.3, 1.36, 3.5, stone);
  b.box(4.4, 2.0, 0.52, 2.2, 1.36, 3.5, stone);
  b.box(2.4, 2.6, 0.52, -3.3, 3.66, 3.65, plaster, { bucket: 'roof' });
  b.box(4.4, 2.6, 0.52, 2.2, 3.66, 3.65, plaster, { bucket: 'roof' });
  b.wallCol(-3.3, 3.5, 1.2, 0.35, 0, 'tudor_fl');
  b.wallCol(2.2, 3.5, 2.2, 0.35, 0, 'tudor_fr');
  b.gothicPortal(-0.8, 0.36, 3.5, 2.1, 2.9, 0.62, 0, { doors: 'ajar' });
  b.lancetWindow(-3.1, 3.9, 3.95, 1.1, 1.35, 0, { glow: true, glassCol: pal.glow, bucket: 'roof' });
  b.lancetWindow(2.0, 1.65, 3.82, 1.2, 1.25, 0, { glow: true, glassCol: pal.glow });
  b.banner(3.1, 3.2, 4.2, 0.72, 1.2, 0, { col: pal.accent });
  b.lantern(-2.1, 2.2, 4.2, 0.8, 0);

  // Firewood Shed Lean-To Left (`lx = -5.6`)
  b.box(2.2, 1.4, 2.4, -5.6, 1.05, 0.5, wood);
  b.box(2.6, 0.16, 2.8, -5.6, 2.65, 0.5, roof, { rz: 0.32 });

  // Interior Fireplace, Table & Optional Chest
  b.box(1.9, 1.5, 0.9, 2.2, 1.1, -2.7, stone);
  b.box(1.7, 0.78, 1.0, -1.6, 0.75, -0.4, wood);
  if (lootId) b.chest(1.2, 0.36, -1.6, 0, { id: lootId, label: 'Open Cottage Wardrobe Chest', echoes: 105, exp: 70 });

  b.gableRoof(9.6, 7.8, 5.2, 3.1, 0, 0, { bucket: 'roof' });
  registerRoofZone(out, roofBucket, x, z, 4.2, 3.5, yaw, scale);
}

/** #23. Ornate Gothic Fantasy Water Well (`Ornate Gothic Fantasy Water Well.png`). */
export function buildGothicWaterWell(rng, x, z, yaw, scale, out, {
  regionId = 'refuge',
  id = null,
} = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneRuined(pal.stone, { moss: pal.moss + 0.18, H: 4 });
  const wood = MAT_FN.woodPlank(pal.wood);
  const roof = MAT_FN.roofTile(pal.roof);
  const water = MAT_FN.waterSurface([0.22, 0.68, 0.86], { k: 1.05 });

  b.clearGrass(0, 0, 2.6);
  b.cyl(1.45, 1.38, 1.05, 10, 0, 0.52, 0, stone);
  b.cyl(1.12, 1.12, 0.14, 10, 0, 0.92, 0, water, { bucket: 'glow' });
  for (const sx of [-1.18, 1.18]) b.box(0.24, 1.95, 0.24, sx, 1.85, 0, wood);
  b.cyl(0.14, 0.14, 2.2, 8, 0, 2.35, 0, wood, { rz: Math.PI * 0.5 });
  b.cyl(0.26, 0.22, 0.42, 8, 0, 1.38, 0, wood); // hanging bucket
  b.torus(0.55, 0.06, 5, 10, 1.38, 2.35, 0, wood, { ry: Math.PI * 0.5 }); // winch wheel
  b.box(2.1, 0.16, 1.75, -0.78, 3.15, 0, roof, { rz: 0.48 });
  b.box(2.1, 0.16, 1.75, 0.78, 3.15, 0, roof, { rz: -0.48 });
  b.lantern(-1.35, 2.45, 0.4, 0.75, -1);
  if (id) {
    b.interactable({
      id,
      kind: 'lore',
      lx: 0, ly: 0.2, lz: 1.7,
      label: 'Inspect Ornate Stone Well',
      title: 'WELLSPRING OF THE WARD',
      text: 'Cold spring waters mirror the pale moon above—even when storm clouds choke the sky.',
    });
  }
  b.wallCol(0, 0, 1.48, 1.48, 0, 'water_well', { minY: 0, maxY: 3.5 });
}

/** #24. Mossclad Fantasy Watermill Cutaway (`Mossclad Fantasy Watermill Cutaway.png`). */
export function buildWatermill(rng, x, z, yaw, scale, out, {
  regionId = 'veil',
  id = 'watermill',
  lootId = null,
} = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneRuined(pal.stone, { moss: pal.moss + 0.22, H: 8 });
  const plaster = MAT_FN.plasterCracked(pal.plaster, pal.stoneDark);
  const wood = MAT_FN.woodPlank(pal.wood, { rotGrain: true });
  const water = MAT_FN.waterSurface([0.36, 0.76, 0.96], { k: 1.15 });

  b.clearGrass(0, 0, 10.5);
  b.box(9.6, 0.42, 10.0, 0, 0.21, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 4.6, 4.8, 0.42, 0.42);
  b.stairRun(-1.2, 5.8, 3.2, 1.5, 0.0, 0.42, 3, 0);

  // Masonry Mill Base + Half-Timber Upper Loft + River-Side Water Wheel Sluice
  b.box(0.62, 5.0, 9.2, -4.4, 2.92, 0, stone);
  b.wallCol(-4.4, 0, 0.42, 4.6, 0, 'mill_w');
  b.box(0.62, 5.0, 9.2, 4.0, 2.92, 0, stone);
  b.wallCol(4.0, 0, 0.42, 4.6, 0, 'mill_e');
  b.box(8.8, 5.0, 0.62, -0.2, 2.92, -4.4, stone);
  b.wallCol(-0.2, -4.4, 4.4, 0.42, 0, 'mill_back');
  b.box(1.4, 8.2, 1.3, -3.2, 4.5, -2.5, stone);

  b.box(2.4, 2.0, 0.55, -3.3, 1.42, 4.4, stone);
  b.box(4.0, 2.0, 0.55, 2.0, 1.42, 4.4, stone);
  b.box(8.8, 2.4, 0.55, -0.2, 4.12, 4.4, plaster, { bucket: 'roof' });
  b.wallCol(-3.3, 4.4, 1.2, 0.38, 0, 'mill_fl');
  b.wallCol(2.0, 4.4, 2.0, 0.38, 0, 'mill_fr');
  b.gothicPortal(-1.2, 0.42, 4.4, 2.2, 3.1, 0.65, 0, { doors: 'open' });
  b.banner(-1.2, 3.6, 4.85, 0.85, 1.45, 0, { col: pal.accent });
  b.lantern(-2.6, 2.3, 4.9, 0.85, 0);

  // Giant Animated Rotating Wooden Paddle Waterwheel (`lx = +5.25`) + Flume Spray Chute!
  if (out.animBatches) {
    b.beginAnimGroup(`${id}_wheel`, 'waterwheel', 5.25, 2.8, 0.4, Math.PI * 0.5, { speed: 0.75 });
    b.torus(2.65, 0.22, 6, 18, 0, 0, 0, wood);
    b.cyl(0.45, 0.45, 1.35, 8, 0, 0, 0, wood, { rx: Math.PI * 0.5 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      b.box(0.22, 5.2, 0.16, 0, 0, 0, wood, { rz: a });
      b.box(0.85, 0.14, 1.15, Math.cos(a) * 2.55, Math.sin(a) * 2.55, 0, wood, { rz: a });
    }
    b.endAnimGroup();
  }
  // Overhead Wooden Water Flume Feeding Top of Wheel
  b.box(1.25, 0.38, 6.2, 5.25, 5.65, -2.4, wood);
  b.box(0.85, 1.85, 0.45, 5.25, 4.25, 0.4, water, { rx: 0.22, bucket: 'glow' });
  b.wallCol(5.25, 0.4, 0.85, 3.0, 0, 'waterwheel_box');

  if (lootId) b.chest(1.8, 0.42, -2.5, -0.4, { id: lootId, label: 'Open Grain Mill Strongbox', echoes: 165, exp: 110 });
  b.gableRoof(9.4, 9.8, 5.3, 3.2, -0.2, 0, { bucket: 'roof' });
  registerRoofZone(out, roofBucket, x - 0.2, z, 4.2, 4.5, yaw, scale);
}

/** #25. Gothic Dungeon Entrance with Blue Braziers (`Gothic Dungeon Entrance with Blue Braziers.png`). */
export function buildDungeonEntrance(rng, x, z, yaw, scale, out, {
  regionId = 'wilds',
  loreId = null,
} = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneRuined(pal.stoneDark, { moss: pal.moss + 0.15, H: 10 });
  const iron = MAT_FN.metalTrim(pal.metal);
  const blueFlame = MAT_FN.emberRunes([0.28, 0.92, 1.48], { k: 1.4 });

  b.clearGrass(0, 0, 10.5);
  // Wide Stone Portal Approach Steps (`y: 0 -> 0.55m`) leading cleanly into Portal Arch (`z = -1`)
  b.box(11.4, 0.55, 8.5, 0, 0.28, 1.5, stone, { bucket: 'slab' });
  b.deck(0, 1.5, 5.4, 4.1, 0.55, 0.55);
  b.stairRun(0, 6.4, 4.6, 2.2, 0.0, 0.55, 4, 0);

  // Heavy Flanking Portal Pylons + Cloaked Knight Statue Niches + Raised Portcullis + Skull Arch Keystone
  for (const sx of [-1, 1]) {
    b.box(2.4, 8.8, 3.2, sx * 4.2, 4.95, 0, stone);
    b.wallCol(sx * 4.2, 0, 1.3, 1.7, 0, 'dung_pylon');
    // Cloaked Guardian Statue in Niche (`sx * 3.4, lz = 1.65`)
    b.cyl(0.55, 0.45, 2.4, 7, sx * 3.8, 2.2, 1.75, stone);
    b.banner(sx * 3.4, 4.8, 1.75, 0.85, 2.4, 0, { col: pal.accent });
    // Twin Pedestal Braziers burning Spectral Blue Flames
    b.box(1.15, 1.25, 1.15, sx * 3.1, 1.15, 5.2, stone);
    b.cyl(0.58, 0.35, 0.42, 6, sx * 3.1, 1.95, 5.2, iron);
    b.cone(0.42, 0.95, 5, sx * 3.1, 2.55, 5.2, blueFlame, { bucket: 'glow' });
    b.wallCol(sx * 3.1, 5.2, 0.65, 0.65, 0, 'blue_brazier');
  }
  b.gothicPortal(0, 0.55, 0, 4.6, 5.6, 2.8, 0, { portcullis: true, doors: 'none' });
  // Skull keystone ornament + iron chains
  b.box(1.1, 1.3, 0.65, 0, 6.45, 1.45, stone);
  b.box(7.8, 2.4, 2.4, 0, 7.6, 0, stone);
  b.light(0, 2.6, 4.8, [0.28, 0.92, 1.48], 2.0, 13.5, 0.16);
  if (loreId) {
    b.lorePlaque(-2.8, 0.55, 2.8, 0.3, {
      id: loreId,
      title: 'SEAL OF THE SUNKEN CATACOMBS',
      text: 'The blue braziers never consume wood—only the oath-bound vigil of those entombed below.',
    });
  }
}

/** #26. Gothic Mausoleum with Emerald Flames (`Gothic Mausoleum with Emerald Flames.png`). */
export function buildGothicMausoleum(rng, x, z, yaw, scale, out, {
  regionId = 'wilds',
  lootId = null,
  loreId = null,
} = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneRuined(pal.stone, { moss: pal.moss + 0.22, H: 12 });
  const iron = MAT_FN.metalTrim(pal.metal);
  const emerald = MAT_FN.emberRunes([0.22, 1.35, 0.56], { k: 1.38 });

  b.clearGrass(0, 0, 12);
  b.box(12.8, 0.45, 13.6, 0, 0.22, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 6.0, 6.4, 0.45, 0.45);
  b.stairRun(0, 7.8, 4.4, 2.2, 0.0, 0.45, 4, 0);

  // Side Cloister Arcade Walls + Back Apse + Exterior Sarcophagi
  for (const sx of [-1, 1]) {
    b.box(0.85, 5.0, 12.2, sx * 5.6, 2.95, 0, stone);
    b.wallCol(sx * 5.6, 0, 0.5, 6.2, 0, 'maus_side');
    b.lancetWindow(sx * 6.08, 3.0, 0, 1.4, 2.8, Math.PI * 0.5, { glow: true, glassCol: [0.20, 1.25, 0.54] });
    // Emerald brazier flanking steps
    b.box(1.05, 1.25, 1.05, sx * 2.9, 1.05, 6.8, stone);
    b.cone(0.38, 0.92, 5, sx * 2.9, 2.25, 6.8, emerald, { bucket: 'glow' });
    b.banner(sx * 4.4, 3.8, 6.2, 0.85, 2.4, 0, { col: pal.accent });
  }
  b.box(11.8, 5.4, 0.88, 0, 3.15, -5.8, stone);
  b.wallCol(0, -5.8, 5.9, 0.52, 0, 'maus_back');

  // Lower Front Entrance Piers + Upper Trefoil Gable & Domed Rotunda Drum (`bucket: 'roof'`)
  for (const sx of [-1, 1]) {
    b.box(3.4, 2.1, 0.85, sx * 3.8, 1.5, 5.8, stone);
    b.box(3.4, 2.9, 0.85, sx * 3.8, 4.0, 5.8, stone, { bucket: 'roof' });
    b.wallCol(sx * 3.8, 5.8, 1.75, 0.48, 0, 'maus_front');
  }
  b.gothicPortal(0, 0.45, 5.8, 3.2, 4.6, 0.92, 0, { doors: 'open' });
  b.roseWheel(0, 6.2, 6.2, 1.15, 0, { glow: false, col: pal.stoneDark, bucket: 'roof' });
  b.cyl(3.8, 3.5, 2.2, 12, 0, 6.6, -0.5, stone, { bucket: 'roof' });
  b.cone(3.7, 2.8, 12, 0, 9.1, -0.5, stone, { bucket: 'roof' });
  b.box(0.22, 1.35, 0.22, 0, 11.1, -0.5, iron, { bucket: 'roof' });

  // Interior Crypt Centerpiece: Crowned Knight Sarcophagus + Chest!
  b.box(1.5, 0.95, 2.8, 0, 0.92, -1.8, stone);
  b.wallCol(0, -1.8, 0.85, 1.45, 0, 'maus_tomb', { minY: 0, maxY: 2.2 });
  if (lootId) b.chest(0, 0.45, -4.4, 0, { id: lootId, label: 'Open Emerald Vault Chest', echoes: 210, exp: 160 });
  if (loreId) b.lorePlaque(-2.5, 0.45, -3.5, 0.4, { id: loreId, title: 'EMERALD MAUSOLEUM INSCRIPTION', text: 'Here sleeps the High Confessor who sealed emerald blight beneath living stone.' });
  b.light(0, 2.8, 5.5, [0.22, 1.3, 0.56], 1.85, 12.0, 0.16);
  registerRoofZone(out, roofBucket, x, z, 5.2, 5.6, yaw, scale);
}

/** #27. Moss-Crowned Knight Monument (`Moss-Crowned Knight Monument.png`). */
export function buildKnightMonument(rng, x, z, yaw, scale, out, {
  regionId = 'wilds',
  loreId = null,
} = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneRuined(pal.stone, { moss: pal.moss + 0.25, H: 14 });
  const gold = MAT_FN.metalTrim(pal.metal);
  const runeGlow = MAT_FN.emberRunes([1.15, 0.82, 0.28], { k: 1.25 });

  b.clearGrass(0, 0, 7.2);
  // Tiered Shrine Plinth w/ Braziers & Crimson Banners
  b.box(7.8, 2.6, 5.4, 0, 1.3, 0, stone);
  b.wallCol(0, 0, 4.0, 2.8, 0, 'knight_plinth', { minY: 0, maxY: 12 });
  for (const sx of [-1, 1]) {
    b.brazier(sx * 3.1, 2.6, 2.1, 0.9);
    b.banner(sx * 3.1, 1.3, 2.8, 0.85, 2.0, 0, { col: pal.accent });
  }
  b.gothicPortal(0, 0.0, 2.45, 2.2, 2.6, 0.65, 0, { doors: 'none' });

  // Colossal Armored Stone Knight Standing on Plinth (`y = 2.6 -> 11.4m`) Leaning on Greatsword
  b.box(2.2, 3.8, 1.5, 0, 4.5, -0.2, stone);
  b.box(2.8, 2.8, 1.8, 0, 7.6, -0.2, stone);
  b.cyl(0.62, 0.56, 1.15, 8, 0, 9.6, 0.1, stone); // helm
  b.torus(0.58, 0.08, 5, 8, 0, 10.22, 0.1, gold, { rx: Math.PI * 0.5 }); // crown
  // Giant Two-Handed Sword Resting Down Across Pedestal
  b.box(0.32, 6.2, 0.16, 0, 5.6, 0.95, stone);
  b.box(0.08, 5.4, 0.19, 0, 5.5, 0.98, runeGlow, { bucket: 'glow' });
  b.box(1.9, 0.24, 0.24, 0, 8.2, 0.95, gold);
  if (loreId) {
    b.lorePlaque(0, 0, 3.6, 0, {
      id: loreId,
      title: 'MONUMENT TO THE FIRST GUARDIAN',
      text: 'When twilight swallowed the kingdom roads, he drove his greatsword through the ash to anchor the last watch.',
    });
  }
  b.light(0, 3.8, 3.2, pal.glow, 1.45, 11.0, 0.14);
}

/** #28. Mossy Crystal-Glow Cave Entrance (`Mossy Crystal-Glow Cave Entrance.png`). */
export function buildCrystalCaveEntrance(rng, x, z, yaw, scale, out, {
  regionId = 'wilds',
  lootId = null,
  crystalId = null,
} = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const rock = MAT_FN.stoneRuined(pal.stoneDark, { moss: pal.moss + 0.28, H: 9 });
  const wood = MAT_FN.woodPlank(pal.wood);
  const cyan = MAT_FN.crystalGlass([0.28, 0.98, 1.38], { k: 1.35 });

  b.clearGrass(0, 0, 8.5);
  b.box(9.6, 0.24, 9.8, 0, 0.12, 0, rock, { bucket: 'slab' });
  b.deck(0, 0, 4.4, 4.6, 0.24, 0.24);

  // Natural Jagged Rock Cavern Sides + Interior Vault + Framed Gothic Stone Entrance Arch
  for (const sx of [-1, 1]) {
    b.box(2.2, 5.2, 9.2, sx * 3.8, 2.7, -0.4, rock);
    b.wallCol(sx * 3.8, -0.4, 1.2, 4.6, 0, 'cave_rock');
    // Cyan Crystal Clusters flanking mouth
    b.cyl(0.32, 0.16, 1.85, 6, sx * 3.2, 1.2, 4.5, cyan, { rz: -sx * 0.25, bucket: 'glow' });
    b.cone(0.22, 0.72, 6, sx * 3.35, 2.25, 4.5, cyan, { rz: -sx * 0.25, bucket: 'glow' });
  }
  b.box(9.2, 5.4, 1.8, 0, 2.8, -4.6, rock);
  b.wallCol(0, -4.6, 4.6, 1.0, 0, 'cave_back');
  b.gothicPortal(0, 0.24, 4.2, 3.8, 4.5, 1.2, 0, { doors: 'none' });
  b.lantern(2.3, 2.65, 4.85, 0.9, 1);
  b.box(5.6, 2.4, 8.8, 0, 5.8, -0.5, rock, { bucket: 'roof' });

  if (crystalId) {
    b.interactable({
      id: crystalId,
      kind: 'crystal',
      lx: -1.8, ly: 0.24, lz: -2.2,
      label: 'Harvest Cavern Quartz Cluster',
      echoes: 120,
      exp: 85,
    });
    b.cyl(0.42, 0.20, 2.2, 6, -1.8, 1.3, -2.2, cyan, { bucket: 'glow' });
  }
  if (lootId) {
    b.chest(0.8, 0.24, -2.8, -0.25, { id: lootId, label: 'Open Hidden Cave Grotto Chest', echoes: 195, exp: 135 });
  }
  b.light(0, 2.5, 3.2, [0.32, 0.96, 1.32], 1.75, 11.5, 0.12);
  registerRoofZone(out, roofBucket, x, z, 3.2, 4.2, yaw, scale);
}

/** #29. Ruined Bonfire Sanctuary with Greatsword (`Ruined Bonfire Sanctuary with Greatsword.png`). */
export function buildBonfireSanctuaryRing(rng, x, z, yaw, scale, out, { regionId = 'wilds' } = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneRuined(pal.stone, { moss: pal.moss + 0.16, H: 6 });
  const gold = MAT_FN.metalTrim(pal.metal);
  const ember = MAT_FN.emberRunes([1.28, 0.56, 0.12], { k: 1.4 });

  b.clearGrass(0, 0, 7.5);
  // Circular Stepped Dais + Inlaid Roman Clock Circle
  b.cyl(5.6, 6.2, 0.35, 16, 0, 0.18, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 5.2, 5.2, 0.35, 0.35);
  b.torus(3.4, 0.09, 5, 24, 0, 0.38, 0, ember, { rx: Math.PI * 0.5, bucket: 'glow' });

  // 4 Corner Perimeter Braziers + Ruined Gothic Colonnade Arcs Behind
  for (const a of [0.7, 2.4, -2.4, -0.7]) {
    const bx = Math.sin(a) * 4.8, bz = Math.cos(a) * 4.8;
    b.brazier(bx, 0.35, bz, 0.85);
    b.wallCol(bx, bz, 0.55, 0.55, 0, 'sanctuary_brazier', { minY: 0, maxY: 2.2 });
  }
  for (const a of [-0.55, 0.55]) {
    const px = Math.sin(a) * 5.2, pz = -Math.cos(a) * 5.2;
    b.box(0.85, 4.2, 0.85, px, 2.45, pz, stone);
    b.banner(px, 3.0, pz + 0.48, 0.72, 1.85, 0, { col: pal.accent });
  }
  // Center Greatsword Piercing Charred Pyre!
  b.cyl(1.15, 0.75, 0.55, 8, 0, 0.62, 0, stone);
  b.cone(0.75, 1.35, 6, 0, 1.15, 0, ember, { bucket: 'glow' });
  b.box(0.18, 3.4, 0.12, 0, 2.2, 0, gold, { rz: 0.14 });
  b.box(1.15, 0.18, 0.18, -0.22, 3.05, 0, gold, { rz: 0.14 });
  b.light(0, 1.6, 0, [1.22, 0.55, 0.16], 1.9, 13.0, 0.22);
}

/** #30. Ruined Gothic Aqueduct with Cascading Waterfalls (`Ruined Gothic Aqueduct with Cascading Waterfalls.png`). */
export function buildGothicAqueduct(rng, x, z, yaw, scale, out, {
  regionId = 'cinderwood',
  len = 46,
} = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneRuined(pal.stone, { moss: pal.moss + 0.22, H: 18 });
  const water = MAT_FN.waterSurface([0.42, 0.82, 1.08], { k: 1.25 });

  const spans = 4;
  const halfL = len * 0.5;
  const spanW = len / spans;
  // Walkable Lower/Mid Bridge Crossway Deck (`y = 4.6m`) + Flanking Stair Ramps!
  b.box(len, 0.55, 4.8, 0, 4.35, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, halfL - 1.0, 2.3, 4.6, 4.6);
  b.stairRun(-halfL - 4.8, 0, 4.6, 9.6, 0.0, 4.6, 12, -Math.PI * 0.5);
  b.stairRun(halfL + 4.8, 0, 4.6, 9.6, 0.0, 4.6, 12, Math.PI * 0.5);

  for (let i = 0; i <= spans; i++) {
    const px = -halfL + i * spanW;
    b.box(2.2, 13.5, 4.6, px, 6.75, 0, stone);
    b.wallCol(px, 0, 1.25, 2.4, 0, 'aq_pier', { minY: 0, maxY: 4.5 });
    if (i < spans) {
      const mx = px + spanW * 0.5;
      // Upper Aqueduct Water Conduit Tier (`y = 12.6m`) + Waterfall Spillway Sheets!
      b.box(spanW - 1.6, 1.35, 3.8, mx, 12.2, 0, stone);
      b.box(spanW - 1.8, 0.22, 2.6, mx, 13.0, 0, water, { bucket: 'glow' });
      if (i === 1 || i === 2) {
        b.box(2.2, 12.6, 0.28, mx, 6.3, 2.1, water, { bucket: 'glow' });
      }
      b.banner(px, 7.6, 2.4, 0.85, 2.6, 0, { col: pal.accent });
      b.lantern(px, 6.2, 2.55, 0.9, 0);
    }
  }
  // Mid Crossway Parapet Guard Colliders
  for (const sz of [-2.35, 2.35]) {
    b.wallCol(0, sz, halfL, 0.28, 0, 'aq_parapet', { minY: 4.4, maxY: 7.0 });
    b.box(len, 0.85, 0.35, 0, 5.05, sz, stone);
  }
}
