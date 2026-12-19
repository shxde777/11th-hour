import { TAU } from '../../core/math.js';
import { mul } from '../forest.js';
import { MAT_FN } from './archMaterials.js';
import { StructBuilder, makeRoofSplit, registerRoofZone } from './archModules.js';
import { getPalette } from './archRegistry.js';

/**
 * Dedicated Explorable Multi-Level Interiors (#31–36) (`src/world/architecture/interiors.js`).
 * Every interior features genuine walkable multi-level stairs, upper mezzanine balconies,
 * accurate OBB walls, interactive shrines/levers/chests/NPC anchors & seamless roof+south cutaway zones.
 */

/** #31. Gothic Obsidian Throne Hall (`Gothic Obsidian Throne Hall.png`). */
export function buildObsidianThroneHall(rng, x, z, yaw, scale, out, {
  regionId = 'starless',
  lootId = 'starless_throne_chest',
  loreId = 'starless_throne_lore',
} = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const obs = MAT_FN.stoneAshlar(pal.stone, { moss: 0, H: 18 });
  const dark = MAT_FN.stoneAshlar(pal.stoneDark, { H: 18 });
  const gold = MAT_FN.metalTrim(pal.metal);
  const crimson = MAT_FN.fabricBanner(pal.accent);
  const magma = MAT_FN.emberRunes([1.35, 0.40, 0.08], { k: 1.4 });

  b.clearGrass(0, 0, 18.5);
  // Vast Black Obsidian Nave Floor (`W = 22m, D = 28m, y = 0.45m`) + Crimson Royal Carpet Runner
  b.box(22.0, 0.45, 28.0, 0, 0.225, 0, dark, { bucket: 'slab' });
  b.deck(0, 0, 10.6, 13.6, 0.45, 0.45);
  b.stairRun(0, 15.6, 6.2, 3.2, 0.0, 0.45, 4, 0, { carpet: true, braziers: true });
  b.box(4.2, 0.04, 18.0, 0, 0.47, 3.0, crimson, { bucket: 'ext' });
  b.torus(4.2, 0.08, 5, 24, 0, 0.49, 2.5, magma, { rx: Math.PI * 0.5, bucket: 'glow' });

  // Vaulted Side Arcade Columns + Crimson Banners + Side Gallery Walls
  for (const sx of [-1, 1]) {
    b.box(1.1, 14.0, 27.6, sx * 10.6, 7.45, 0, obs);
    b.wallCol(sx * 10.6, 0, 0.72, 13.8, 0, 'throne_wall');
    for (const pz of [-8.5, -2.5, 3.5, 9.5]) {
      b.cyl(0.85, 0.72, 12.5, 8, sx * 6.8, 6.7, pz, obs);
      b.wallCol(sx * 6.8, pz, 0.9, 0.9, 0, 'throne_pillar');
      b.banner(sx * 6.8, 6.5, pz + 0.92, 1.05, 3.8, 0, { col: pal.accent });
      b.brazier(sx * 4.6, 0.45, pz, 0.9);
    }
    // Flanking Colossal Crowned Armored Knight Guardians framing Dais
    b.box(2.0, 7.2, 1.8, sx * 5.2, 4.05, -7.8, dark);
    b.cyl(0.55, 0.55, 1.1, 8, sx * 5.2, 8.2, -7.8, gold);
    b.box(0.24, 5.2, 0.14, sx * 5.2, 3.5, -6.7, gold);
    b.wallCol(sx * 5.2, -7.8, 1.1, 1.0, 0, 'throne_statue');
  }

  // Rear Choir Wall (`z = -13.6`) + Towering Molten Stained-Glass Cross Backdrop (`z = -13.1`)
  b.box(22.0, 15.0, 1.2, 0, 7.95, -13.6, obs);
  b.wallCol(0, -13.6, 11.0, 0.75, 0, 'throne_back');
  b.box(1.4, 9.8, 0.25, 0, 8.2, -12.95, magma, { bucket: 'glow' });
  b.box(5.6, 1.15, 0.25, 0, 9.6, -12.95, magma, { bucket: 'glow' });

  // Elevated Obsidian Royal Throne Dais (`y = 0.45 -> 2.45m`, `lz = -9.6`) + Crimson Carpeted Steps
  b.box(8.8, 2.0, 6.8, 0, 1.45, -10.2, dark, { bucket: 'slab' });
  b.deck(0, -10.2, 4.2, 3.2, 2.45, 2.45);
  b.stairRun(0, -5.2, 4.8, 3.2, 0.45, 2.45, 8, 0, { carpet: true, braziers: true });
  // Spiked Obsidian Throne Seat
  b.box(2.8, 0.85, 2.0, 0, 2.88, -11.4, obs);
  b.box(2.6, 5.2, 0.48, 0, 5.4, -12.2, obs);
  b.cone(0.32, 1.8, 4, -1.0, 8.4, -12.2, gold);
  b.cone(0.55, 2.6, 4, 0, 8.9, -12.2, gold);
  b.cone(0.32, 1.8, 4, 1.0, 8.4, -12.2, gold);

  // Camera-Facing South Entrance Jambs + Removable Upper Facade & Vaulted Roof!
  for (const sx of [-1, 1]) {
    b.box(7.8, 2.2, 1.1, sx * 6.8, 1.55, 13.6, obs);
    b.box(7.8, 11.8, 1.1, sx * 6.8, 8.55, 13.6, obs, { bucket: 'roof' });
    b.wallCol(sx * 6.8, 13.6, 4.0, 0.65, 0, 'throne_front');
  }
  b.gothicPortal(0, 0.45, 13.6, 5.2, 6.8, 1.25, 0, { doors: 'open', bucket: 'roof' });
  b.gableRoof(22.6, 28.0, 14.5, 5.8, 0, 0, { bucket: 'roof', col: pal.roof });
  registerRoofZone(out, roofBucket, x, z, 10.2, 13.2, yaw, scale);

  if (lootId) b.chest(3.2, 2.45, -10.8, -0.5, { id: lootId, label: 'Open Sovereign Obsidian Coffer', echoes: 480, exp: 360, flaskBonus: 1 });
  if (loreId) b.lorePlaque(-3.2, 2.45, -10.8, 0.5, { id: loreId, title: 'OBSIDIAN THRONE EDICT', text: 'Here sat Varr Nihil before darkness claimed the eleventh hour and sealed the volcanic crown.' });
  b.light(0, 6.5, -11.0, [1.28, 0.46, 0.14], 2.2, 16.0, 0.18);
  b.light(0, 4.2, 0.0, [1.15, 0.48, 0.18], 1.7, 14.0, 0.14);
}

/** #32. Candlelit Medieval Tavern Great Hall Interior (`Candlelit Medieval Tavern Great Hall.png`). */
export function buildTavernGreatHallInterior(rng, x, z, yaw, scale, out, {
  regionId = 'refuge',
  lootId = 'refuge_tavern_upstairs_chest',
  loreId = 'refuge_tavern_lore',
} = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneAshlar(pal.stone, { moss: pal.moss * 0.25, H: 9 });
  const plaster = MAT_FN.plasterCracked(pal.plaster, pal.stoneDark);
  const wood = MAT_FN.woodPlank(pal.wood);
  const crimson = MAT_FN.fabricBanner(pal.accent);
  const candle = MAT_FN.emberRunes([1.2, 0.78, 0.28], { k: 1.3 });
  const brass = MAT_FN.metalTrim(pal.metal);

  b.clearGrass(0, 0, 12.5);
  // Great Hall Stone Floor (`W = 16m, D = 14m, y = 0.55m`) + Porch Entry Steps
  b.box(16.0, 0.55, 14.0, 0, 0.275, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 7.6, 6.6, 0.55, 0.55);
  b.stairRun(0, 8.1, 4.0, 2.2, 0.0, 0.55, 4, 0);
  b.box(2.4, 0.04, 10.5, 0, 0.57, 1.0, crimson, { bucket: 'ext' });

  // Ground Side & Back Walls
  for (const sx of [-1, 1]) {
    b.box(0.65, 7.4, 13.6, sx * 7.7, 4.25, 0, plaster);
    b.wallCol(sx * 7.7, 0, 0.42, 6.8, 0, 'tav_hall_side');
    b.lancetWindow(sx * 8.05, 4.8, 0, 1.5, 2.2, Math.PI * 0.5, { glow: true, glassCol: pal.glow });
  }
  b.box(16.0, 7.8, 0.65, 0, 4.45, -6.7, plaster);
  b.wallCol(0, -6.7, 8.0, 0.42, 0, 'tav_hall_back');

  // Huge Left Blazing Stone Hearth (`lx = -6.8, lz = -1.5`) w/ Shields & Banner
  b.box(2.2, 7.6, 4.2, -6.6, 4.35, -1.5, stone);
  b.wallCol(-6.6, -1.5, 1.2, 2.1, 0, 'tav_hearth');
  b.cone(0.85, 1.35, 6, -5.6, 1.25, -1.5, candle, { bucket: 'glow' });
  b.banner(-5.42, 5.0, -1.5, 1.4, 2.6, Math.PI * 0.5, { col: pal.accent });

  // Right Oak Bar Taproom Counter (`lx = +5.6`) & Bottle Shelves
  b.box(1.1, 1.08, 6.8, 4.8, 1.09, -0.5, wood);
  b.wallCol(4.8, -0.5, 0.65, 3.4, 0, 'tav_bar', { minY: 0, maxY: 2.2 });
  b.box(0.75, 2.8, 6.8, 7.1, 1.95, -0.5, wood);

  // Dining Tables + Benches + Glowing Table Candles (`walkable around!`)
  for (const [tx, tz] of [[-2.4, 2.5], [-2.4, -1.8], [1.8, 1.8]]) {
    b.box(2.2, 0.78, 1.2, tx, 0.94, tz, wood);
    b.cyl(0.08, 0.08, 0.25, 5, tx, 1.45, tz, candle, { bucket: 'glow' });
    b.wallCol(tx, tz, 1.2, 0.7, 0, 'tav_table', { minY: 0, maxY: 1.8 });
  }

  // Timber Staircase (`lx = -0.2, lz = -3.8 -> -5.5`) Ascending to Walkable Upper Mezzanine Balcony (`y = 3.6m`)!
  b.box(15.2, 0.28, 3.2, 0, 3.46, -5.0, wood, { bucket: 'slab' });
  b.deck(0, -5.0, 7.4, 1.5, 3.6, 3.6);
  b.box(15.2, 0.9, 0.16, 0, 4.05, -3.45, wood); // balcony railing
  b.stairRun(-1.8, -1.2, 2.4, 4.4, 0.55, 3.6, 8, 0);

  // Suspended Spoked Candle Chandeliers & Upper South Cutaway Facade
  b.torus(1.45, 0.10, 6, 14, 0, 6.5, 0.5, brass, { rx: Math.PI * 0.5, bucket: 'roof' });
  for (const sx of [-1, 1]) {
    b.box(6.0, 2.1, 0.65, sx * 4.8, 1.6, 6.7, stone);
    b.box(6.0, 5.4, 0.65, sx * 4.8, 5.3, 6.7, plaster, { bucket: 'roof' });
    b.wallCol(sx * 4.8, 6.7, 3.0, 0.42, 0, 'tav_front');
  }
  b.gothicPortal(0, 0.55, 6.7, 3.4, 4.2, 0.75, 0, { doors: 'open', bucket: 'roof' });
  b.gableRoof(16.6, 14.4, 8.0, 4.2, 0, 0, { bucket: 'roof' });
  registerRoofZone(out, roofBucket, x, z, 7.4, 6.6, yaw, scale);

  if (lootId) b.chest(5.6, 3.6, -5.2, -0.35, { id: lootId, label: 'Open Upstairs Innkeeper Safe', echoes: 165, exp: 120 });
  if (loreId) b.lorePlaque(4.4, 0.55, 4.2, -0.4, { id: loreId, title: 'REFUGE INN GUEST BOOK', text: 'Travelers from Oakvale and Halcyon scratched their warnings before the bridges fell.' });
  b.light(-5.0, 2.2, -1.5, [1.18, 0.58, 0.18], 1.9, 13.0, 0.22);
  b.light(0, 6.0, 0.5, [1.15, 0.68, 0.26], 1.75, 13.0, 0.16);
}

/** #33. Gothic Crypt Dungeon Complex (`Gothic Crypt Dungeon Map.png`). */
export function buildCryptDungeonComplex(rng, x, z, yaw, scale, out, {
  regionId = 'wilds',
  gateId = 'shortcut_crypt_vault',
  lootId = 'wilds_crypt_vault_chest',
  loreId = 'wilds_crypt_lore',
} = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneRuined(pal.stoneDark, { moss: pal.moss + 0.15, H: 10 });
  const trim = MAT_FN.stoneAshlar(pal.stone, { moss: pal.moss * 0.25 });
  const water = MAT_FN.waterSurface([0.22, 0.72, 0.94], { k: 1.15 });
  const blueFlame = MAT_FN.emberRunes([0.26, 0.92, 1.48], { k: 1.4 });

  b.clearGrass(0, 0, 17);
  // Central Arena Terrace (`W = 16m, D = 20m, y = 0.55m`) + Flooded Cyan Canal Right (`lx = +8.2..+12.2`)
  b.box(16.0, 0.55, 20.0, -1.5, 0.275, 0, stone, { bucket: 'slab' });
  b.deck(-1.5, 0, 7.8, 9.8, 0.55, 0.55);
  b.stairRun(-1.5, 11.4, 4.4, 2.6, 0.0, 0.55, 4, 0);
  b.box(5.6, 0.12, 18.0, 9.2, 0.08, 0, water, { bucket: 'glow' });
  // Navigable Vaulted Bridge over Canal into Treasure Wing (`lx = +9.2, lz = -3.0, y = 1.65m`)!
  b.box(6.2, 0.35, 3.8, 9.2, 1.48, -3.0, trim, { bucket: 'slab' });
  b.deck(9.2, -3.0, 3.0, 1.8, 1.65, 1.65);
  b.stairRun(5.0, -3.0, 3.4, 2.8, 0.55, 1.65, 5, -Math.PI * 0.5);

  // Cloaked Sentinel Pillars + Blue Flame Braziers + Compass Floor Medallion
  b.torus(3.4, 0.08, 5, 24, -1.5, 0.58, 0, blueFlame, { rx: Math.PI * 0.5, bucket: 'glow' });
  for (const [px, pz] of [[-6.5, -5.0], [3.5, -5.0], [-6.5, 5.0], [3.5, 5.0]]) {
    b.box(1.5, 8.2, 1.5, px, 4.6, pz, stone);
    b.wallCol(px, pz, 0.85, 0.85, 0, 'crypt_col');
    b.cone(0.38, 0.88, 5, px, 2.35, pz + 0.95, blueFlame, { bucket: 'glow' });
  }

  // Tomb Alcove Left (`lx = -7.8`) + Locked Iron Vault Gate Wing Right (`lx = +12.5, lz = -3.0`)
  b.box(1.2, 6.2, 20.0, -9.8, 3.65, 0, stone);
  b.wallCol(-9.8, 0, 0.72, 10.0, 0, 'crypt_w');
  b.box(1.4, 0.88, 2.8, -7.8, 1.0, -2.5, trim);
  b.wallCol(-7.8, -2.5, 0.8, 1.45, 0, 'crypt_sarcophagus');

  b.box(24.0, 7.5, 1.1, 2.0, 4.3, -10.2, stone);
  b.wallCol(2.0, -10.2, 12.0, 0.65, 0, 'crypt_back');
  // Eastern Vault Room behind Locked Portcullis (`gateId`) + Pull Lever Inside Arena
  b.box(5.4, 1.65, 7.6, 14.5, 0.82, -3.0, trim, { bucket: 'slab' });
  b.deck(14.5, -3.0, 2.6, 3.6, 1.65, 1.65);
  b.gothicPortal(11.6, 1.65, -3.0, 3.4, 4.2, 0.8, Math.PI * 0.5, { portcullis: true, doors: 'closed', gateId });
  b.box(0.55, 1.05, 0.55, 6.2, 1.05, -0.5, stone);
  b.interactable({
    id: `${gateId}_lever`,
    gateId,
    kind: 'gateLever',
    lx: 6.2, ly: 0.55, lz: -0.5,
    label: 'Pull Rusted Crypt Vault Gate Chain',
  });
  b.chest(15.2, 1.65, -3.2, -Math.PI * 0.5, { id: lootId, label: 'Open Crypt Reliquary Hoard', echoes: 280, exp: 210, flaskBonus: 1 });
  if (loreId) b.lorePlaque(-4.2, 0.55, -7.2, 0.25, { id: loreId, title: 'SUBTERRANEAN CRYPT TABLET', text: 'Beneath the sunken canals rest the vanguard who stood at the gate before daybreak failed.' });

  // Cutaway South Front Jambs + Vaulted Stone Roof
  for (const sx of [-1, 1]) {
    b.box(5.2, 2.0, 0.9, -1.5 + sx * 5.2, 1.55, 9.8, stone);
    b.box(5.2, 5.2, 0.9, -1.5 + sx * 5.2, 5.15, 9.8, stone, { bucket: 'roof' });
    b.wallCol(-1.5 + sx * 5.2, 9.8, 2.6, 0.55, 0, 'crypt_front');
  }
  b.gothicPortal(-1.5, 0.55, 9.8, 4.4, 5.2, 1.0, 0, { doors: 'open', bucket: 'roof' });
  b.gableRoof(25.0, 21.0, 7.6, 4.5, 2.0, 0, { bucket: 'roof', col: pal.stoneDark });
  registerRoofZone(out, roofBucket, x + 1.5, z, 11.8, 9.8, yaw, scale);
  b.light(-1.5, 3.8, 0, [0.28, 0.88, 1.45], 2.0, 15.0, 0.16);
}

/** #34. Grand Cathedral of Glass Multi-Level Interior (`Grand Cathedral of Glass.png`). */
export function buildCathedralGlassInterior(rng, x, z, yaw, scale, out, {
  regionId = 'foundry',
  lootId = 'foundry_inner_sanctum_chest',
  loreId = 'foundry_inner_sanctum_lore',
} = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const ivory = MAT_FN.stoneAshlar(pal.stone, { moss: 0, H: 18 });
  const gold = MAT_FN.metalTrim(pal.metal);
  const sapphire = MAT_FN.crystalGlass([0.28, 0.86, 1.42], { k: 1.35 });
  const starGlow = MAT_FN.emberRunes([0.36, 0.94, 1.48], { k: 1.35 });

  b.clearGrass(0, 0, 18);
  b.box(22.0, 0.55, 26.0, 0, 0.275, 0, ivory, { bucket: 'slab' });
  b.deck(0, 0, 10.6, 12.6, 0.55, 0.55);
  b.stairRun(0, 14.8, 6.2, 3.4, 0.0, 0.55, 4, 0);
  b.torus(4.8, 0.09, 5, 28, 0, 0.58, 1.5, starGlow, { rx: Math.PI * 0.5, bucket: 'glow' });

  // Double-Tier Side Galleries (`y = 4.2m` Walkable Choir Balconies!) + Ascent Stairs
  for (const sx of [-1, 1]) {
    b.box(1.1, 15.0, 25.6, sx * 10.6, 8.05, 0, ivory);
    b.wallCol(sx * 10.6, 0, 0.65, 12.8, 0, 'cat_int_side');
    b.box(4.2, 0.35, 22.0, sx * 8.2, 4.02, -1.0, ivory, { bucket: 'slab' });
    b.deck(sx * 8.2, -1.0, 1.9, 10.8, 4.2, 4.2);
    b.box(0.18, 0.95, 22.0, sx * 6.2, 4.65, -1.0, gold);
    b.stairRun(sx * 7.8, 7.6, 2.4, 6.4, 0.55, 4.2, 10, 0);
    for (const wz of [-8.0, -2.0, 4.0]) {
      b.lancetWindow(sx * 11.1, 9.2, wz, 2.4, 7.2, Math.PI * 0.5, { glow: true, glassCol: pal.glass });
    }
    // Winged Guardian Angel Statues Flanking Crystal Altar
    b.box(1.8, 6.8, 1.6, sx * 5.2, 3.95, -8.5, ivory);
    b.box(3.2, 2.4, 0.25, sx * 5.2, 6.2, -9.1, ivory, { rz: sx * 0.28 });
    b.wallCol(sx * 5.2, -8.5, 1.0, 0.9, 0, 'cat_angel');
  }

  // Rear Rose Cathedral Apse + Erupting Sapphire Crystal High Altar
  b.box(22.0, 16.0, 1.1, 0, 8.55, -12.8, ivory);
  b.wallCol(0, -12.8, 11.0, 0.65, 0, 'cat_int_back');
  b.roseWheel(0, 11.2, -12.1, 4.2, 0, { glow: true, col: pal.metal });
  b.box(7.8, 1.85, 6.2, 0, 1.48, -9.6, ivory, { bucket: 'slab' });
  b.deck(0, -9.6, 3.7, 2.9, 2.4, 2.4);
  b.stairRun(0, -4.8, 4.6, 3.2, 0.55, 2.4, 7, 0, { braziers: true });
  b.cyl(0.85, 0.35, 3.8, 6, 0, 4.2, -10.4, sapphire, { bucket: 'glow' });
  b.cone(0.58, 1.6, 6, 0, 6.8, -10.4, sapphire, { bucket: 'glow' });

  for (const sx of [-1, 1]) {
    b.box(7.6, 2.1, 1.0, sx * 6.8, 1.6, 12.8, ivory);
    b.box(7.6, 12.2, 1.0, sx * 6.8, 8.7, 12.8, ivory, { bucket: 'roof' });
    b.wallCol(sx * 6.8, 12.8, 3.8, 0.6, 0, 'cat_int_front');
  }
  b.gothicPortal(0, 0.55, 12.8, 5.2, 6.6, 1.1, 0, { doors: 'open', bucket: 'roof' });
  b.gableRoof(22.6, 26.4, 15.6, 6.0, 0, 0, { bucket: 'roof', col: pal.roof });
  registerRoofZone(out, roofBucket, x, z, 10.0, 12.2, yaw, scale);

  if (lootId) b.chest(0, 2.4, -8.4, 0, { id: lootId, label: 'Open Azure Nave Reliquary', echoes: 420, exp: 320 });
  if (loreId) b.lorePlaque(-3.0, 2.4, -8.2, 0.35, { id: loreId, title: 'CRYSTALLINE LITANY OF ANSELM', text: 'Light fractured across glass does not fade; it waits until a blade strikes it whole.' });
  b.light(0, 6.2, -9.5, [0.38, 0.90, 1.42], 2.2, 16.0, 0.08);
}

/** #35. Torchlit Gothic Dungeon Prison (`Torchlit Gothic Dungeon Prison.png`). */
export function buildPrisonDungeonInterior(rng, x, z, yaw, scale, out, {
  regionId = 'ash',
  gateId = 'shortcut_prison_cell',
  lootId = 'ash_prison_chest',
  loreId = 'ash_prison_lore',
} = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneRuined(pal.stoneDark, { moss: 0.12, H: 10 });
  const iron = MAT_FN.metalTrim(pal.metal);
  const wood = MAT_FN.woodPlank(pal.wood);
  const flame = MAT_FN.emberRunes([1.15, 0.52, 0.14], { k: 1.3 });

  b.clearGrass(0, 0, 15.5);
  b.box(16.8, 0.45, 22.0, 0, 0.225, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 8.0, 10.6, 0.45, 0.45);
  b.stairRun(0, 12.2, 4.8, 2.4, 0.0, 0.45, 4, 0);

  // Grated Central Drainage Trench + Left/Right Arched Iron-Barred Prison Cells (Ground + Upper Tier!)
  b.box(1.8, 0.06, 17.5, 0, 0.47, 0.5, iron);
  for (const sx of [-1, 1]) {
    b.box(1.0, 8.6, 21.6, sx * 8.0, 4.75, 0, stone);
    b.wallCol(sx * 8.0, 0, 0.6, 10.8, 0, 'prison_wall');
    // Upper Walkable Iron Catwalk (`y = 3.85m`)
    b.box(2.6, 0.25, 17.5, sx * 5.8, 3.72, -1.0, stone, { bucket: 'slab' });
    b.deck(sx * 5.8, -1.0, 1.2, 8.6, 3.85, 3.85);
    b.box(0.14, 0.95, 17.5, sx * 4.55, 4.35, -1.0, iron);
    // Iron-Barred Cell Front Grates (`lx = sx * 4.4`)
    for (const cz of [-5.5, 0.0, 5.5]) {
      b.box(1.2, 3.2, 1.0, sx * 4.4, 2.05, cz - 2.2, stone);
      b.wallCol(sx * 4.4, cz - 2.2, 0.65, 0.6, 0, 'cell_pier');
      b.box(0.18, 2.8, 3.2, sx * 4.4, 1.85, cz, iron);
      if (!(sx > 0 && cz === -5.5)) b.wallCol(sx * 4.4, cz, 0.28, 1.6, 0, 'cell_bars');
      b.lantern(sx * 3.95, 2.8, cz - 2.2, 0.72, -sx);
    }
  }
  // Toggleable Prisoner Cell Gate (`lx = +4.4, cz = -5.5`) + Corridor Warden Table + Hanging Cages (`roof`)
  b.gothicPortal(4.4, 0.45, -5.5, 2.8, 3.1, 0.5, Math.PI * 0.5, { portcullis: true, doors: 'closed', gateId });
  b.box(0.45, 0.95, 0.45, 2.2, 0.92, -3.5, stone);
  b.interactable({
    id: `${gateId}_lever`,
    gateId,
    kind: 'gateLever',
    lx: 2.2, ly: 0.45, lz: -3.5,
    label: 'Unlock Iron Warden Cell Gate Lever',
  });
  b.box(2.2, 0.85, 1.35, -2.5, 0.88, 5.5, wood);
  b.wallCol(-2.5, 5.5, 1.15, 0.75, 0, 'warden_desk');
  b.lantern(-2.5, 1.65, 5.5, 0.72, 0);
  // Hanging Iron Cages Overhead in `roof` bucket
  b.cyl(0.65, 0.65, 1.5, 8, -1.8, 6.2, -1.0, iron, { bucket: 'roof' });
  b.cyl(0.65, 0.65, 1.5, 8, 2.0, 6.5, 2.5, iron, { bucket: 'roof' });

  // Rear Stairway Climbing Up to Upper Catwalk + Cutaway South Entrance!
  b.box(16.8, 8.8, 1.1, 0, 4.85, -10.5, stone);
  b.wallCol(0, -10.5, 8.4, 0.65, 0, 'prison_back');
  b.stairRun(0, -7.2, 3.6, 6.0, 0.45, 3.85, 10, 0);
  b.box(14.0, 0.35, 3.4, 0, 3.68, -9.2, stone, { bucket: 'slab' });
  b.deck(0, -9.2, 6.8, 1.6, 3.85, 3.85);

  for (const sx of [-1, 1]) {
    b.box(5.6, 2.0, 0.9, sx * 5.2, 1.45, 10.6, stone);
    b.box(5.6, 5.8, 0.9, sx * 5.2, 5.35, 10.6, stone, { bucket: 'roof' });
    b.wallCol(sx * 5.2, 10.6, 2.8, 0.55, 0, 'prison_front');
  }
  b.gothicPortal(0, 0.45, 10.6, 4.6, 5.2, 1.0, 0, { doors: 'open', bucket: 'roof' });
  b.gableRoof(17.2, 22.0, 8.6, 4.0, 0, 0, { bucket: 'roof', col: pal.stoneDark });
  registerRoofZone(out, roofBucket, x, z, 7.6, 10.2, yaw, scale);

  if (lootId) b.chest(6.2, 0.45, -5.5, -Math.PI * 0.5, { id: lootId, label: 'Open Captive Knight Strongbox', echoes: 245, exp: 190 });
  if (loreId) b.lorePlaque(-2.5, 0.45, 4.6, 0, { id: loreId, title: 'WARDEN CELL LOGBOOK', text: 'Prisoners mutter the exact seconds before every hour bell chimes—none sleep past 10:59.' });
  b.light(0, 3.6, 2.0, [1.15, 0.54, 0.16], 1.85, 13.0, 0.22);
  void flame;
}

/** #36. The Astral Grand Library Interior (`The Astral Grand Library.png`). */
export function buildAstralLibraryInterior(rng, x, z, yaw, scale, out, {
  regionId = 'code',
  lootId = 'code_astral_balcony_chest',
  loreId = 'code_astral_lore',
} = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneAshlar(pal.stone, { moss: 0, H: 18 });
  const oak = MAT_FN.woodPlank(pal.wood);
  const brass = MAT_FN.metalTrim(pal.metal);
  const goldGlow = MAT_FN.emberRunes([1.22, 0.85, 0.28], { k: 1.35 });
  const violetGlow = MAT_FN.crystalGlass([0.62, 0.36, 1.35], { k: 1.3 });

  b.clearGrass(0, 0, 17);
  b.box(22.0, 0.55, 22.0, 0, 0.275, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 10.6, 10.6, 0.55, 0.55);
  b.stairRun(0, 12.6, 5.2, 2.8, 0.0, 0.55, 4, 0);

  // Double-Tiered Bookcase Perimeter Galleries (`y = 3.85m`) + Violet Stained-Glass Choir Wall (`z = -10.5`)
  for (const sx of [-1, 1]) {
    b.box(1.1, 12.5, 21.6, sx * 10.5, 6.8, 0, stone);
    b.wallCol(sx * 10.5, 0, 0.65, 10.8, 0, 'lib_wall');
    b.box(0.85, 7.6, 18.0, sx * 9.3, 4.35, -1.0, oak); // towering bookshelves
    b.box(3.4, 0.32, 18.0, sx * 8.2, 3.68, -1.0, stone, { bucket: 'slab' }); // upper balcony walkway
    b.deck(sx * 8.2, -1.0, 1.6, 8.8, 3.85, 3.85);
    b.box(0.14, 0.9, 18.0, sx * 6.5, 4.3, -1.0, brass);
  }
  b.box(21.6, 13.5, 1.1, 0, 7.3, -10.5, stone);
  b.wallCol(0, -10.5, 10.8, 0.65, 0, 'lib_back');
  b.box(14.0, 0.32, 3.2, 0, 3.68, -8.8, stone, { bucket: 'slab' });
  b.deck(0, -8.8, 6.8, 1.5, 3.85, 3.85);
  b.roseWheel(0, 9.5, -9.85, 3.6, 0, { glow: true, col: pal.metal });
  b.lancetWindow(-4.8, 8.2, -9.85, 2.0, 5.2, 0, { glow: true, glassCol: [0.58, 0.36, 1.32] });
  b.lancetWindow(4.8, 8.2, -9.85, 2.0, 5.2, 0, { glow: true, glassCol: [0.58, 0.36, 1.32] });

  // Sweeping Curved Spiral Staircase (`lx = -5.6, lz = -3.8`) climbing cleanly onto Upper Balcony (`0.55m -> 3.85m`)!
  b.spiralStair(-5.4, -4.0, 0.9, 2.8, 0.55, 3.85, 0.1, Math.PI * 1.15, 10);

  // Centerpiece Animated Brass Astronomical Armillary Sphere on Stepped Dais (`0, 0`)!
  b.cyl(3.2, 3.6, 0.45, 12, 0, 0.78, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 2.8, 2.8, 1.0, 1.0);
  if (out.animBatches) {
    b.beginAnimGroup('lib_armillary', 'astralRing', 0, 4.6, 0, 0, { speed: 0.45, tilt: 0.35 });
    b.torus(2.6, 0.12, 6, 24, 0, 0, 0, brass);
    b.torus(1.9, 0.10, 6, 20, 0, 0, 0, brass, { rx: Math.PI * 0.42 });
    b.cyl(0.62, 0.62, 0.62, 10, 0, 0, 0, goldGlow);
    b.endAnimGroup();
  }
  b.wallCol(0, 0, 1.2, 1.2, 0, 'lib_pedestal', { minY: 0.5, maxY: 6.0 });

  // Scholar Desks w/ Glowing Tomes + Amethyst Crystals + South Cutaway Wall
  for (const [dx, dz] of [[-4.2, 4.2], [4.2, 4.2]]) {
    b.box(2.2, 0.85, 1.15, dx, 0.98, dz, oak);
    b.box(0.55, 0.14, 0.42, dx, 1.48, dz, goldGlow, { bucket: 'glow' });
    b.cyl(0.18, 0.10, 0.65, 6, dx + 0.7, 1.65, dz, violetGlow, { bucket: 'glow' });
    b.wallCol(dx, dz, 1.2, 0.68, 0, 'study_desk', { minY: 0.5, maxY: 2.0 });
  }
  for (const sx of [-1, 1]) {
    b.box(7.8, 2.0, 1.0, sx * 6.8, 1.55, 10.6, stone);
    b.box(7.8, 10.2, 1.0, sx * 6.8, 7.65, 10.6, stone, { bucket: 'roof' });
    b.wallCol(sx * 6.8, 10.6, 3.9, 0.58, 0, 'lib_front');
  }
  b.gothicPortal(0, 0.55, 10.6, 4.8, 6.2, 1.1, 0, { doors: 'open', bucket: 'roof' });
  b.gableRoof(22.6, 22.4, 12.6, 5.2, 0, 0, { bucket: 'roof', col: pal.roof });
  registerRoofZone(out, roofBucket, x, z, 9.8, 10.2, yaw, scale);

  if (lootId) b.chest(-7.8, 3.85, -8.5, 0.3, { id: lootId, label: 'Open Restricted Astral Codex Vault', echoes: 310, exp: 250 });
  if (loreId) b.lorePlaque(0, 1.0, 2.4, 0, { id: loreId, title: 'CODEX OF FALLING SCRIPT', text: "Every level carved into the Conqueror's Ledger alters gravity's hold upon the Astral Sphere." });
  b.light(0, 5.2, 0, [1.18, 0.82, 0.34], 2.1, 15.0, 0.12);
}
