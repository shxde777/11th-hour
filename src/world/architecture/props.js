import { range } from '../../core/rng.js';
import { TAU } from '../../core/math.js';
import { mul } from '../forest.js';
import { MAT_FN } from './archMaterials.js';
import { StructBuilder } from './archModules.js';
import { getPalette } from './archRegistry.js';

/**
 * Environmental Props, Interactive Exploration Landmarks & Stepped Terrain Elevation (#37–54)
 * (`src/world/architecture/props.js`).
 */

/** #37. Enchanted Gothic Treasure Chest (with iron straps, gold tracery, lid runes & hinge animation). */
export function buildTreasureChest(rng, x, z, yaw, scale, out, {
  regionId = 'wilds',
  id = 'chest_relic',
  y = 0,
  label = 'Open Enchanted Gothic Chest',
  echoes = 150,
  exp = 100,
  flaskBonus = 0,
  loreNote = null,
} = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y, z, yaw, scale, regionId });
  b.chest(0, 0, 0, 0, { id, label, echoes, exp, flaskBonus, loreNote });
}

/** #38. Medieval Street Lantern with Crimson Banner (`Gothic Lantern with Crimson Banner.png`). */
export function buildStreetLantern(rng, x, z, yaw, scale, out, { regionId = 'refuge', banner = true, y = 0 } = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneAshlar(pal.stone, { moss: pal.moss * 0.4 });
  const iron = MAT_FN.metalTrim(pal.metal);

  b.box(0.85, 0.24, 0.85, 0, 0.12, 0, stone);
  b.box(0.64, 0.65, 0.64, 0, 0.56, 0, stone);
  b.cyl(0.11, 0.08, 3.3, 6, 0, 2.48, 0, iron);
  // Scrolled gothic bracket arm right + crimson banner jib left
  b.box(1.15, 0.10, 0.10, 0.52, 4.05, 0, iron);
  b.torus(0.22, 0.04, 5, 10, 0.35, 3.82, 0, iron);
  b.lantern(0.95, 3.55, 0, 1.15, 0);
  if (banner) {
    b.box(0.75, 0.07, 0.07, -0.42, 3.72, 0, iron);
    b.banner(-0.55, 2.95, 0, 0.52, 1.35, 0, { col: pal.accent });
  }
  b.light(0.95, 3.55, 0, pal.glow, 1.45, 9.5, 0.16);
  b.wallCol(0, 0, 0.38, 0.38, 0, 'lantern_post', { minY: 0, maxY: 4.5 });
}

/** #39. Abandoned Medieval Merchant Wagon (`Abandoned Medieval Merchant Wagon.png`). */
export function buildMerchantWagon(rng, x, z, yaw, scale, out, {
  regionId = 'wilds',
  wrecked = true,
  lootId = null,
} = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const wood = MAT_FN.woodPlank(pal.wood, { rotGrain: true });
  const iron = MAT_FN.metalTrim(pal.metal);
  const cloth = MAT_FN.fabricBanner([0.38, 0.34, 0.26]);
  const accent = MAT_FN.fabricBanner(pal.accent);
  const tilt = wrecked ? 0.14 : 0;

  b.clearGrass(0, 0, 4.5);
  // 4 Spoked Carriage Wheels (back-right shattered when wrecked)
  for (const sx of [-1.25, 1.25]) {
    for (const sz of [-1.45, 1.45]) {
      const broken = wrecked && sx > 0 && sz < 0;
      const r = broken ? 0.56 : 0.78;
      b.torus(r, 0.08, 6, 12, sx, r, sz, wood, { ry: Math.PI * 0.5, rz: broken ? 0.35 : 0 });
      b.cyl(0.14, 0.14, 0.24, 6, sx, r, sz, iron, { rz: Math.PI * 0.5 });
      for (let sp = 0; sp < 4; sp++) {
        b.box(0.08, r * 1.85, 0.08, sx, r, sz, wood, { rx: (sp / 4) * Math.PI });
      }
    }
  }
  // Bed, Side Planks & Harness Shafts
  b.box(2.2, 0.22, 3.8, 0, 0.85, 0, wood, { rz: tilt });
  b.box(0.14, 0.88, 3.8, -1.08, 1.38, 0, wood, { rz: tilt });
  b.box(0.14, 0.88, 3.8, 1.08, 1.38, 0, wood, { rz: tilt });
  b.box(2.2, 0.85, 0.14, 0, 1.35, -1.85, wood);
  b.box(2.2, 0.68, 0.14, 0, 1.25, 1.85, wood);
  for (const sx of [-0.52, 0.52]) {
    b.box(0.14, 0.14, 2.2, sx, 0.62, 2.85, wood, { rx: 0.18 });
  }
  // Hooped Arched Tattered Canvas Roof Ribs & Red Fleur-de-lis Side Banner
  for (const hz of [-1.6, -0.5, 0.6, 1.6]) {
    b.torus(1.12, 0.06, 5, 10, 0, 1.82, hz, wood, { rz: tilt });
  }
  b.box(2.28, 0.14, 3.55, 0, 2.88, 0, cloth, { rz: tilt });
  b.banner(1.18, 2.1, -0.2, 1.2, 1.4, Math.PI * 0.5, { col: pal.accent });
  b.banner(-1.18, 2.1, -0.2, 1.2, 1.4, -Math.PI * 0.5, { col: accent });
  // Cargo Crates, Barrel & Hanging Front Lantern
  b.box(0.85, 0.78, 0.85, -0.4, 1.35, 0.6, wood);
  b.cyl(0.36, 0.36, 0.82, 8, 0.45, 1.35, 0.4, wood);
  b.lantern(-0.85, 2.25, 1.72, 0.85, 0);
  if (lootId) {
    b.chest(0, 0.0, 2.95, 0, {
      id: lootId,
      label: 'Loot Caravan Lockbox',
      echoes: 115,
      exp: 75,
    });
  }
  b.wallCol(0, 0, 1.35, 2.1, 0, 'merchant_wagon', { minY: 0, maxY: 3.2 });
}

/** #40. Gothic Ivy-Crowned Tombstone Monument (`Gothic Ivy-Crowned Tombstone Monument.png`). */
export function buildGravestoneMonument(rng, x, z, yaw, scale, out, {
  regionId = 'wilds',
  loreId = null,
  title = 'FALLEN GRAVE EPITAPH',
  text = 'No name survives the eleventh stroke—only cold iron.',
} = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneRuined(pal.stone, { moss: pal.moss + 0.25, H: 4 });
  const glow = MAT_FN.emberRunes(pal.glow, { k: 1.05 });

  b.box(2.2, 0.32, 1.4, 0, 0.16, 0, stone);
  b.box(1.5, 2.25, 0.45, 0, 1.42, 0, stone);
  b.cone(0.95, 0.95, 4, 0, 2.95, 0, stone, { ry: Math.PI * 0.25 });
  for (const sx of [-0.95, 0.95]) {
    b.box(0.45, 1.85, 0.45, sx, 1.25, 0, stone);
    b.cone(0.32, 0.65, 4, sx, 2.48, 0, stone, { ry: Math.PI * 0.25 });
    // Melted wax pillar candles
    b.cyl(0.08, 0.07, 0.32, 6, sx, 2.35, 0.22, glow, { bucket: 'glow' });
  }
  // Carved cross & fracture gold vein
  b.box(0.14, 1.15, 0.12, 0, 1.65, 0.24, MAT_FN.metalTrim(pal.metal));
  b.box(0.75, 0.14, 0.12, 0, 1.85, 0.24, MAT_FN.metalTrim(pal.metal));
  b.box(0.08, 0.65, 0.10, -0.35, 1.15, 0.24, glow, { rz: 0.42, bucket: 'glow' });
  if (loreId) {
    b.lorePlaque(0, 0, 0.65, 0, { id: loreId, title, text, label: 'Inspect Tombstone Epitaph' });
  }
  b.wallCol(0, 0, 1.05, 0.65, 0, 'gravestone', { minY: 0, maxY: 3.4 });
}

/** #41. Gothic Gargoyle Fountain with Cascading Waters (`Gothic Gargoyle Fountain with Cascading Waters.png`). */
export function buildGargoyleFountain(rng, x, z, yaw, scale, out, { regionId = 'refuge' } = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneAshlar(pal.stone, { moss: pal.moss + 0.12, H: 6 });
  const trim = MAT_FN.metalTrim(pal.metal);
  const water = MAT_FN.waterSurface([0.28, 0.72, 0.96], { k: 1.15 });

  b.clearGrass(0, 0, 6.2);
  // Octagonal Gothic Traceried Outer Basin (`r = 4.2m`)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const wx = Math.sin(a) * 4.05, wz = Math.cos(a) * 4.05;
    b.box(3.35, 1.15, 0.48, wx, 0.58, wz, stone, { ry: a });
    b.box(0.46, 1.48, 0.56, Math.sin(a + Math.PI / 8) * 4.18, 0.74, Math.cos(a + Math.PI / 8) * 4.18, trim, { ry: a });
  }
  // Shimmering Pool Water Disc + Tiered Bowl Pedestals
  b.cyl(3.85, 3.85, 0.18, 16, 0, 0.85, 0, water, { bucket: 'glow' });
  b.cyl(1.45, 2.05, 1.45, 8, 0, 1.42, 0, stone);
  b.cyl(2.15, 1.85, 0.35, 8, 0, 2.25, 0, trim);
  b.cyl(1.9, 1.9, 0.14, 12, 0, 2.38, 0, water, { bucket: 'glow' });
  b.cyl(0.75, 1.15, 1.25, 8, 0, 3.05, 0, stone);
  b.cyl(1.22, 1.05, 0.28, 8, 0, 3.72, 0, trim);
  // Central Crystal Finial Pinnacle + 4 Winged Gargoyle Water Jets
  b.box(0.68, 1.15, 0.68, 0, 4.35, 0, trim);
  b.cone(0.45, 0.95, 4, 0, 5.35, 0, MAT_FN.crystalGlass(pal.glow, { k: 1.25 }), { bucket: 'glow' });
  for (let g = 0; g < 3; g++) {
    const a = (g / 3) * TAU + 0.3;
    const gx = Math.sin(a) * 1.95, gz = Math.cos(a) * 1.95;
    b.box(0.75, 0.95, 0.95, gx, 2.15, gz, stone, { ry: a });
    b.box(1.55, 0.65, 0.16, gx - Math.sin(a) * 0.25, 2.48, gz - Math.cos(a) * 0.25, stone, { ry: a });
    // Pouring water stream sheet
    b.box(0.28, 1.35, 0.28, gx + Math.sin(a) * 0.85, 1.55, gz + Math.cos(a) * 0.85, water, { ry: a, rx: 0.35, bucket: 'glow' });
  }
  b.light(0, 4.5, 0, pal.glow, 1.5, 11.0, 0.08);
  b.wallCol(0, 0, 4.2, 4.2, 0, 'fountain', { minY: 0, maxY: 3.5 });
}

/** #42. Glowing Gothic Runic Obelisk (`Glowing Gothic Runic Obelisk.png`). */
export function buildRunicObelisk(rng, x, z, yaw, scale, out, {
  regionId = 'grove',
  id = 'runic_obelisk',
  title = 'ANCIENT RUNIC MONUMENT',
  text = 'Carved astronomical sigils hum with the pulse of the Eleventh Hour.',
} = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneRuined(pal.stone, { moss: pal.moss + 0.15, H: 8 });
  const runes = MAT_FN.emberRunes(pal.glow, { k: 1.3 });

  b.clearGrass(0, 0, 4.8);
  b.box(4.6, 0.35, 4.6, 0, 0.18, 0, stone, { bucket: 'slab' });
  b.box(3.4, 0.55, 3.4, 0, 0.62, 0, stone, { bucket: 'slab' });
  // Central Fractured Monolith + Flanking Spirelets + Luminous Vertical Rune Vein
  b.box(1.45, 5.4, 1.15, 0, 3.55, 0, stone);
  b.cone(0.95, 1.6, 4, 0, 7.05, 0, stone, { ry: Math.PI * 0.25 });
  b.box(0.24, 3.8, 0.12, 0, 3.8, 0.60, runes, { bucket: 'glow' });
  b.box(0.88, 0.20, 0.12, 0, 4.7, 0.60, runes, { bucket: 'glow' });
  for (const sx of [-1, 1]) {
    b.box(0.55, 2.8, 0.65, sx * 1.35, 2.2, 0, stone);
    b.cone(0.38, 0.85, 4, sx * 1.35, 4.02, 0, runes, { ry: Math.PI * 0.25, bucket: 'glow' });
  }
  // Orbiting Broken Stone Halo Ring
  if (out.animBatches) {
    b.beginAnimGroup(id, 'runeHalo', 0, 4.8, 0, 0, { phase: x * 0.03 });
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU;
      b.box(0.55, 0.42, 0.32, Math.cos(a) * 2.15, Math.sin(a) * 1.5, 0, stone);
      b.box(0.32, 0.24, 0.36, Math.cos(a) * 2.15, Math.sin(a) * 1.5, 0, runes);
    }
    b.endAnimGroup();
  }
  b.interactable({
    id,
    kind: 'rune',
    lx: 0, ly: 0.9, lz: 1.9,
    label: `Attune ${title}`,
    title,
    text,
    exp: 110,
    echoes: 85,
  });
  b.light(0, 4.2, 0.8, pal.glow, 1.65, 10.5, 0.14);
  b.wallCol(0, 0, 1.75, 1.5, 0, 'runic_obelisk', { minY: 0, maxY: 7 });
}

/** #43. Medieval Wooden Stockade Barricade (`Weathered Medieval Wooden Stockade Asset.png`). */
export function buildWoodenBarricade(rng, x, z, yaw, scale, out, { regionId = 'ash' } = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const wood = MAT_FN.woodPlank(pal.wood, { rotGrain: true });
  const iron = MAT_FN.metalTrim(pal.metal);

  for (let i = -3; i <= 3; i++) {
    const h = 2.05 + (Math.abs(i) % 2) * 0.45;
    b.cyl(0.18, 0.14, h, 6, i * 0.58, h * 0.5, 0, wood);
    b.cone(0.15, 0.42, 5, i * 0.58, h + 0.21, 0, wood);
  }
  b.box(4.2, 0.22, 0.24, 0, 1.45, 0.15, wood);
  b.box(4.2, 0.22, 0.24, 0, 0.65, 0.15, wood);
  for (const sx of [-1.4, -0.45, 0.45, 1.4]) {
    b.box(0.16, 1.45, 0.16, sx, 0.55, 0.72, wood, { rx: 0.75 });
    b.cone(0.08, 0.28, 4, sx, 1.05, 1.15, iron, { rx: 0.75 });
  }
  b.banner(1.5, 1.6, 0.28, 0.72, 1.35, 0, { col: pal.accent });
  b.wallCol(0, 0.2, 2.2, 0.75, 0, 'barricade', { minY: 0, maxY: 2.8 });
}

/** #44. Ornate Medieval Weapon Rack Arsenal (`Ornate Medieval Weapon Rack Arsenal.png`). */
export function buildWeaponRack(rng, x, z, yaw, scale, out, { regionId = 'refuge' } = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const wood = MAT_FN.woodPlank(pal.wood);
  const iron = MAT_FN.metalTrim(pal.metal);

  for (const sx of [-1.2, 1.2]) b.box(0.18, 2.15, 0.65, sx, 1.08, 0, wood);
  b.box(2.7, 0.22, 0.25, 0, 2.08, 0, wood);
  b.box(2.5, 0.18, 0.55, 0, 0.35, 0, wood);
  // 4 Belted Longswords + Leaning Shield
  for (let i = -1; i <= 2; i++) {
    b.box(0.08, 1.35, 0.04, i * 0.45 - 0.15, 1.05, 0.12, iron);
    b.box(0.32, 0.07, 0.07, i * 0.45 - 0.15, 1.48, 0.12, iron);
  }
  b.cyl(0.45, 0.45, 0.09, 10, -1.45, 0.48, 0.28, MAT_FN.fabricBanner(pal.accent), { rx: Math.PI * 0.42, rz: 0.32 });
  b.wallCol(0, 0, 1.35, 0.45, 0, 'weapon_rack', { minY: 0, maxY: 2.4 });
}

/** #45. Gothic Rune Knight Sarcophagus (`Gothic Rune Knight Sarcophagus.png`). */
export function buildKnightSarcophagus(rng, x, z, yaw, scale, out, {
  regionId = 'wilds',
  y = 0,
  loreId = null,
} = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneRuined(pal.stone, { moss: pal.moss + 0.18 });
  const gold = MAT_FN.metalTrim(pal.metal);
  const runes = MAT_FN.emberRunes([0.28, 1.15, 0.62], { k: 1.15 });

  b.box(1.55, 0.92, 3.05, 0, 0.46, 0, stone);
  b.box(1.68, 0.18, 3.18, 0, 0.96, 0, stone);
  for (const sx of [-0.80, 0.80]) {
    for (const pz of [-0.9, 0.0, 0.9]) b.box(0.06, 0.55, 0.36, sx, 0.48, pz, runes, { bucket: 'glow' });
  }
  // Recumbent Crowned Stone Knight Effigy + Broadsword
  b.box(0.68, 0.26, 1.65, 0, 1.16, 0.05, stone);
  b.cyl(0.22, 0.22, 0.36, 8, 0, 1.24, -0.95, stone, { rx: Math.PI * 0.5 });
  b.box(0.12, 0.09, 1.55, 0, 1.32, 0.15, gold);
  if (loreId) {
    b.lorePlaque(0, 0, 1.75, 0, {
      id: loreId,
      title: 'SEALED KNIGHT SARCOPHAGUS',
      text: 'The effigy depicts a nameless warden who bound the Undying Legion before the hour struck eleven.',
    });
  }
  b.wallCol(0, 0, 0.88, 1.6, 0, 'sarcophagus', { minY: 0, maxY: 1.8 });
}

/** #46. Weathered Fantasy Harbor Dock (`Weathered Fantasy Harbor Dock.png`). */
export function buildHarborDock(rng, x, z, yaw, scale, out, { regionId = 'veil', lootId = null } = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const wood = MAT_FN.woodPlank(pal.wood, { rotGrain: true });
  const canvas = MAT_FN.fabricBanner([0.34, 0.30, 0.24]);
  const glass = MAT_FN.crystalGlass([0.36, 0.88, 0.92], { k: 1.1 });

  b.clearGrass(0, 0, 8.5);
  // Wide Walkable Dock Deck (`W = 4.8m, D = 13.5m, y = 0.92m`) + Front 4-Step Timber Stair (`lz = 7.6`)
  b.box(4.8, 0.28, 13.5, 0, 0.80, 0, wood, { bucket: 'slab' });
  b.deck(0, 0, 2.35, 6.7, 0.94, 0.94);
  b.stairRun(0, 7.6, 3.6, 2.2, 0.0, 0.94, 4, 0);

  // Support Pilings & Cross-Braces into Marsh/River Water
  for (const sx of [-2.15, 2.15]) {
    for (let pz = -6.0; pz <= 6.0; pz += 3.0) {
      b.box(0.36, 2.8, 0.36, sx, 0.35, pz, wood);
      b.box(0.28, 0.55, 0.28, sx, 1.25, pz, wood);
      if (pz === -6.0 || pz === 0.0) b.lantern(sx, 2.65, pz, 0.85, 0);
    }
  }
  // Cargo Canopy Shelter + Barrels + Hanging Turquoise Glass Net Floats
  for (const sx of [-1.95, 1.95]) {
    for (const sz of [1.2, 4.6]) b.box(0.24, 2.65, 0.24, sx, 2.25, sz, wood);
  }
  b.box(4.3, 0.14, 4.0, 0, 3.62, 2.9, canvas, { rx: 0.16 });
  b.cyl(0.36, 0.36, 0.85, 8, -1.2, 1.38, 2.8, wood);
  b.box(0.82, 0.72, 0.82, -1.1, 1.32, 3.8, wood);
  b.cyl(0.18, 0.18, 0.24, 6, 1.95, 2.15, 2.0, glass, { bucket: 'glow' });
  if (lootId) {
    b.chest(0.2, 0.94, -4.8, 0, {
      id: lootId,
      label: 'Open Harbor Smuggler Chest',
      echoes: 180,
      exp: 120,
    });
  }
}

/** #47. Abandoned Moss-Covered Fishing Boat (`Abandoned Moss-Covered Fishing Boat.png`). */
export function buildFishingBoat(rng, x, z, yaw, scale, out, { regionId = 'veil', id = 'boat' } = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const wood = MAT_FN.woodPlank(mul(pal.wood, 0.95));
  const net = MAT_FN.fabricBanner([0.30, 0.32, 0.28]);

  b.beginAnimGroup(id, 'boatBob', 0, 0.18, 0, 0, { phase: x * 0.05 });
  b.box(1.55, 0.22, 3.8, 0, 0.12, 0, wood);
  for (const sx of [-0.78, 0.78]) b.box(0.14, 0.65, 3.8, sx, 0.42, 0, wood, { rz: -sx * 0.24 });
  b.cone(0.75, 1.1, 4, 0, 0.42, 2.2, wood, { rx: Math.PI * 0.5, ry: Math.PI * 0.25 });
  b.cone(0.75, 1.1, 4, 0, 0.42, -2.2, wood, { rx: -Math.PI * 0.5, ry: Math.PI * 0.25 });
  b.box(1.55, 0.10, 0.35, 0, 0.52, -0.5, wood);
  b.box(1.55, 0.10, 0.35, 0, 0.52, 0.7, wood);
  b.cyl(0.28, 0.28, 0.65, 8, -0.35, 0.52, -1.2, wood);
  b.box(0.5, 0.06, 2.2, 0.25, 0.64, 0.2, net, { rz: 0.18 });
  b.lantern(-0.45, 1.45, -1.75, 0.72, 0);
  b.endAnimGroup();
}

/** #48. Luminescent Cyan-Violet Crystal Formation (`Luminescent Cyan-Violet Crystal Formation.png`). */
export function buildCrystalFormation(rng, x, z, yaw, scale, out, {
  regionId = 'foundry',
  id = 'crystal_node',
  echoes = 95,
  exp = 65,
} = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const rock = MAT_FN.stoneRuined(pal.stoneDark, { moss: pal.moss + 0.18 });
  const cyan = MAT_FN.crystalGlass([0.28, 0.96, 1.35], { k: 1.35 });
  const violet = MAT_FN.crystalGlass([0.82, 0.38, 1.35], { k: 1.25 });

  b.clearGrass(0, 0, 3.2);
  b.box(2.8, 0.95, 2.4, 0, 0.48, 0, rock);
  const shards = [
    [0, 1.85, 0, 0.48, 2.6, 0.12, -0.1, cyan],
    [-0.75, 1.45, 0.35, 0.34, 1.85, -0.35, 0.22, violet],
    [0.82, 1.50, -0.25, 0.36, 1.95, 0.38, -0.18, cyan],
    [-0.35, 1.15, -0.65, 0.28, 1.4, 0.24, 0.4, violet],
    [0.42, 1.18, 0.68, 0.25, 1.25, -0.22, -0.38, cyan],
  ];
  for (const [cx, cy, cz, cr, ch, rz, rx, mat] of shards) {
    b.cyl(cr, cr * 0.72, ch * 0.72, 6, cx, cy, cz, mat, { rz, rx, bucket: 'glow' });
    b.cone(cr * 0.74, ch * 0.45, 6, cx, cy + ch * 0.56, cz, mat, { rz, rx, bucket: 'glow' });
  }
  b.interactable({
    id,
    kind: 'crystal',
    lx: 0, ly: 0.4, lz: 1.6,
    label: 'Harvest Mana Crystal Formation',
    echoes,
    exp,
  });
  b.light(0, 2.0, 0, [0.35, 0.92, 1.25], 1.4, 8.5, 0.1);
  b.wallCol(0, 0, 1.4, 1.2, 0, 'crystal_node', { minY: 0, maxY: 3.5 });
}

/** #49. Ornate Weathered Siege Ballista (`Ornate Weathered Siege Ballista.png`). */
export function buildSiegeBallista(rng, x, z, yaw, scale, out, { regionId = 'ash' } = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const wood = MAT_FN.woodPlank(pal.wood);
  const iron = MAT_FN.metalTrim(pal.metal);

  b.box(3.4, 0.32, 3.6, 0, 0.16, 0, wood, { bucket: 'slab' });
  b.cyl(0.85, 0.85, 0.28, 10, 0, 0.42, 0, iron);
  b.box(0.55, 0.95, 2.8, 0, 1.15, 0, wood, { rx: -0.18 });
  for (const sx of [-1, 1]) {
    b.box(1.95, 0.24, 0.28, sx * 1.15, 1.38, 0.95, wood, { ry: -sx * 0.35 });
    b.banner(sx * 1.25, 0.95, 1.15, 0.65, 1.25, 0, { col: pal.accent });
  }
  b.cyl(0.28, 0.28, 0.72, 8, 0, 1.42, -1.1, iron, { rz: Math.PI * 0.5 });
  b.cyl(0.06, 0.06, 3.2, 5, 0, 1.45, 0.55, iron, { rx: Math.PI * 0.5 - 0.18 });
  b.cone(0.18, 0.52, 4, 0, 1.72, 2.15, iron, { rx: Math.PI * 0.5 - 0.18 });
  b.wallCol(0, 0, 1.75, 1.85, 0, 'ballista', { minY: 0, maxY: 2.6 });
}

/** #50. Ancient Waystone of Astral Light (`Ancient Waystone of Astral Light.png`). */
export function buildAstralWaystone(rng, x, z, yaw, scale, out, {
  regionId = 'wilds',
  targetRegionId = null,
  id = null,
  label = 'Attune Ancient Waystone',
} = {}) {
  const rid = targetRegionId ?? regionId;
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneRuined(pal.stone, { moss: pal.moss + 0.15, H: 7 });
  const brass = MAT_FN.metalTrim([0.86, 0.68, 0.26]);
  const cyan = MAT_FN.crystalGlass([0.35, 0.95, 1.32], { k: 1.35 });

  b.clearGrass(0, 0, 5.2);
  // Circular Stepped Astral Platform (`y = 0.45m`) + Compass Ring
  b.cyl(4.2, 4.5, 0.45, 12, 0, 0.22, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 3.6, 3.6, 0.45, 0.45);
  b.torus(2.65, 0.08, 5, 24, 0, 0.48, 0, cyan, { rx: Math.PI * 0.5, bucket: 'glow' });

  // Vertical Carved Monolith w/ Bronze XI Dial & Astral Seam (`z = -1.6`)
  b.box(1.85, 5.6, 1.15, 0, 3.25, -1.6, stone);
  b.cone(1.15, 1.65, 4, 0, 6.85, -1.6, stone, { ry: Math.PI * 0.25 });
  b.box(0.20, 3.4, 0.12, 0, 2.25, -1.00, cyan, { bucket: 'glow' });
  b.roseWheel(0, 4.95, -0.96, 1.05, 0, { clockHands: true, glow: true, col: [0.88, 0.72, 0.28] });
  b.lantern(1.38, 4.1, -1.15, 0.95, 1);
  b.banner(-1.45, 3.6, -1.2, 0.78, 2.2, 0, { col: pal.accent });

  // Animated Floating Crystal Shards + Orbiting Arc
  const wid = id ?? `waystone_${rid}`;
  if (out.animBatches) {
    b.beginAnimGroup(wid, 'waystoneHalo', 0, 3.4, -0.6, 0, { phase: x * 0.04 });
    b.torus(2.05, 0.05, 5, 20, 0, 0, 0, cyan, { rx: 0.45, rz: 0.28 });
    for (const sx of [-1.75, 1.75]) {
      b.cone(0.24, 0.85, 5, sx, sx * 0.25, 0.4, cyan);
    }
    b.endAnimGroup();
  }
  b.interactable({
    id: wid,
    targetRegionId: rid,
    kind: 'waystone',
    lx: 0, ly: 0.45, lz: 0.65,
    label,
  });
  b.light(0, 3.8, -0.4, [0.42, 0.92, 1.28], 1.85, 12.0, 0.09);
  b.wallCol(0, -1.6, 1.0, 0.72, 0, 'waystone', { minY: 0, maxY: 7 });
}

/** #51. Enchanted Moss-Covered Wayfinding Signpost (`Enchanted Moss-Covered Wayfinding Signpost.png`). */
export function buildRoadSignpost(rng, x, z, yaw, scale, out, {
  regionId = 'wilds',
  id = 'signpost',
  title = 'CROSSROADS SIGNPOST',
  arms = [
    { dirYaw: 0.5, label: 'The Last Refuge NE' },
    { dirYaw: -2.4, label: 'Resurrection Wilds SW' },
    { dirYaw: -0.4, label: 'Cinderwood & Foxfire N' },
  ],
} = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneRuined(pal.stone, { moss: pal.moss + 0.2 });
  const wood = MAT_FN.woodPlank(pal.wood);
  const iron = MAT_FN.metalTrim(pal.metal);

  b.cyl(0.65, 0.58, 0.65, 8, 0, 0.32, 0, stone);
  b.cyl(0.16, 0.14, 3.3, 6, 0, 2.15, 0, wood);
  b.box(0.28, 0.38, 0.28, 0, 3.92, 0, iron);
  for (let i = 0; i < Math.min(4, arms.length); i++) {
    const a = arms[i];
    const ay = 1.65 + i * 0.48;
    const dx = Math.cos(a.dirYaw), dz = -Math.sin(a.dirYaw);
    b.box(1.35, 0.28, 0.10, dx * 0.62, ay, dz * 0.62, wood, { ry: a.dirYaw });
    b.box(0.26, 0.24, 0.12, dx * 1.25, ay, dz * 1.25, iron, { ry: a.dirYaw, rz: Math.PI * 0.25 });
  }
  b.box(0.85, 0.08, 0.08, -0.45, 3.45, 0, iron);
  b.lantern(-0.78, 3.05, 0, 0.85, 0);
  b.banner(0.45, 3.05, 0, 0.55, 0.95, 0, { col: pal.accent });
  b.interactable({
    id,
    kind: 'lore',
    lx: 0, ly: 0.2, lz: 0.95,
    label: `Read ${title}`,
    title,
    text: arms.map((a) => `→ ${a.label}`).join(' · '),
  });
  b.light(-0.78, 3.05, 0, pal.glow, 1.25, 7.5, 0.14);
  b.wallCol(0, 0, 0.42, 0.42, 0, 'signpost', { minY: 0, maxY: 3.5 });
}

/** #52. Weathered Adventurer Campsite (`Weathered Adventurer Campsite Cutout.png`). */
export function buildAdventurerCamp(rng, x, z, yaw, scale, out, {
  regionId = 'wilds',
  lootId = null,
  loreId = null,
} = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const wood = MAT_FN.woodPlank(pal.wood);
  const tentCloth = MAT_FN.fabricBanner([0.36, 0.30, 0.22]);
  const stone = MAT_FN.stoneRuined(pal.stone);
  const flame = MAT_FN.emberRunes([1.25, 0.45, 0.10], { k: 1.3 });

  b.clearGrass(0, 0, 5.5);
  // A-Frame Lashed Canvas Ridge Tent + Crimson Star Emblem Drape (`z = -1.2`)
  b.box(2.5, 0.10, 3.2, -0.78, 1.05, -1.2, tentCloth, { rz: 0.68 });
  b.box(2.5, 0.10, 3.2, 0.78, 1.05, -1.2, tentCloth, { rz: -0.68 });
  b.box(0.16, 0.16, 3.6, 0, 2.02, -1.2, wood);
  b.banner(0.65, 1.35, -0.6, 0.95, 1.35, 0, { col: pal.accent });
  b.box(1.1, 0.35, 1.8, -0.35, 0.18, -1.2, MAT_FN.fabricBanner([0.28, 0.20, 0.14]));

  // Stone Ring Campfire + Tripod Kettle + Light + Leaned Shield & Sword
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    b.box(0.32, 0.24, 0.28, Math.cos(a) * 0.65, 0.12, 1.8 + Math.sin(a) * 0.65, stone, { ry: a });
  }
  b.cone(0.38, 0.55, 5, 0, 0.36, 1.8, flame, { bucket: 'glow' });
  b.cyl(0.24, 0.20, 0.36, 8, 0, 0.75, 1.8, MAT_FN.metalTrim(pal.metal));
  b.lantern(-1.35, 2.25, 1.4, 0.85, 0);
  if (lootId) {
    b.chest(1.65, 0, 0.85, -0.5, { id: lootId, label: 'Loot Explorer Supply Chest', echoes: 95, exp: 70 });
  }
  if (loreId) {
    b.lorePlaque(-1.45, 0, 0.45, 0.4, {
      id: loreId,
      title: 'ABANDONED CAMPSITE JOURNAL',
      text: 'The scouts fled before midnight when the horizon clock sounded the eleventh chime.',
    });
  }
  b.light(0, 0.9, 1.8, [1.1, 0.52, 0.16], 1.75, 9.5, 0.22);
  b.wallCol(0, -1.2, 1.4, 1.55, 0, 'camp_tent', { minY: 0, maxY: 2.5 });
}

/** #53. Gothic Steampunk Mechanical Elevator Lift (`Gothic Steampunk Elevator Lift.png`). */
export function buildMechanicalLift(rng, x, z, yaw, scale, out, {
  regionId = 'ring',
  id = 'lift_main',
  lowY = 0,
  highY = 5.6,
  label = 'Operate Steampunk Chain Lift',
} = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneAshlar(pal.stone, { moss: pal.moss * 0.5, H: 10 });
  const brass = MAT_FN.metalTrim([0.85, 0.64, 0.24]);
  const wood = MAT_FN.woodPlank(pal.wood);

  b.clearGrass(0, 0, 6.2);
  // Twin Heavy Masonry Gantry Pylons (`lx = -3.15, +3.15`) + Overhead Crown Arch (`H = highY + 3.8`)
  const topH = highY + 3.6;
  for (const sx of [-1, 1]) {
    b.box(1.35, topH, 1.45, sx * 3.15, topH * 0.5, 0, stone);
    b.wallCol(sx * 3.15, 0, 0.72, 0.78, 0, 'lift_pylon', { minY: 0, maxY: topH + 1 });
    b.cone(0.55, 1.25, 4, sx * 3.15, topH + 0.62, 0, brass, { ry: Math.PI * 0.25 });
    b.banner(sx * 3.15, 4.0, 0.76, 0.78, 2.6, 0, { col: pal.accent });
    b.lantern(sx * 3.85, 3.6, 0.35, 0.85, sx);
  }
  b.box(7.4, 0.95, 1.15, 0, topH - 0.55, 0, stone);

  // Rotating Geared Brass Winch Assembly on Top Arch
  if (out.animBatches) {
    b.beginAnimGroup(`${id}_gear`, 'liftGear', 0, topH + 0.35, 0, 0, { liftId: id });
    b.cyl(1.15, 1.15, 0.32, 12, 0, 0, 0, brass, { rx: Math.PI * 0.5 });
    b.cyl(0.52, 0.52, 3.8, 8, 0, 0, 0, brass, { rz: Math.PI * 0.5 });
    b.endAnimGroup();
  }

  // Movable Elevator Platform + Chains + Dynamic Physics Deck!
  const [pWx, , pWz] = b.toWorld(0, 0, 0);
  const deck = out.physics ? out.physics.addDynamicDeck(pWx, pWz, 2.05 * scale, 2.05 * scale, yaw, lowY, 0.4) : null;
  if (out.animBatches) {
    b.beginAnimGroup(id, 'liftPlatform', 0, lowY, 0, 0, { lowY, highY, deck });
    b.box(4.1, 0.28, 4.1, 0, -0.14, 0, wood);
    b.box(4.25, 0.14, 4.25, 0, 0.0, 0, brass);
    for (const sx of [-1.85, 1.85]) {
      for (const sz of [-1.85, 1.85]) {
        b.cyl(0.08, 0.08, 2.2, 6, sx, 1.1, sz, brass);
        b.lantern(sx, 1.25, sz, 0.55, 0);
      }
      b.cyl(0.06, 0.06, 4.5, 5, sx, 2.5, 0, brass);
    }
    b.endAnimGroup();
  }

  // Control Levers on BOTH Bottom (`lowY`) and Upper Cliff Approach (`highY`, `-Z` landing)!
  for (const [lzOff, lyOff] of [[2.85, lowY], [-3.15, highY]]) {
    b.box(0.55, 0.95, 0.55, 2.1, lyOff + 0.48, lzOff, stone);
    b.box(0.12, 0.85, 0.12, 2.1, lyOff + 1.15, lzOff, brass, { rz: 0.36 });
    b.interactable({
      id: `${id}_lever_${lyOff > 1 ? 'top' : 'bot'}`,
      liftId: id,
      kind: 'lift',
      lx: 2.1, ly: lyOff, lz: lzOff,
      label,
    });
  }
  b.light(0, lowY + 2.2, 2.2, pal.glow, 1.45, 9.5, 0.12);
}

/** #54. Colossal Broken Clockwork Mechanism (`Ruinous Clockwork Time Portal.png`). */
export function buildBrokenClockMechanism(rng, x, z, yaw, scale, out, {
  regionId = 'interchange',
  loreId = 'interchange_clock_lore',
} = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneRuined(pal.stone, { moss: 0.12, H: 20 });
  const brass = MAT_FN.metalTrim(pal.metal);
  const violet = MAT_FN.emberRunes([0.92, 0.38, 1.45], { k: 1.4 });
  const goldGlow = MAT_FN.emberRunes([1.25, 0.82, 0.24], { k: 1.3 });

  b.clearGrass(0, 0, 15);
  // Circular Stepped Temporal Stone Dais (`W = 14m, y = 1.2m`)
  b.cyl(7.6, 8.4, 0.6, 12, 0, 0.3, 0, stone, { bucket: 'slab' });
  b.cyl(6.2, 6.8, 0.6, 12, 0, 0.9, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 6.0, 6.0, 1.2, 1.2);
  b.stairRun(0, 7.6, 4.4, 3.0, 0.0, 1.2, 6, 0);

  // Flanking Shattered Gothic Clock Piers (`lx = -5.6, +5.6`)
  for (const sx of [-1, 1]) {
    b.box(2.2, 16.5, 2.4, sx * 5.6, 9.4, -1.2, stone);
    b.cone(1.1, 2.4, 4, sx * 5.6, 18.8, -1.2, stone, { ry: Math.PI * 0.25 });
    b.lantern(sx * 4.4, 4.2, 0.5, 1.0, sx);
    b.wallCol(sx * 5.6, -1.2, 1.2, 1.3, 0, 'clock_pier');
  }

  // Towering Cracked Roman-Numeral Clock Dial (`H = 14.5m`, hands permanently locked at 11:00!)
  b.roseWheel(0, 14.5, -1.2, 4.8, 0, { clockHands: true, glow: true, col: pal.metal });
  b.torus(5.3, 0.45, 7, 24, 0, 14.5, -1.2, stone);
  b.box(0.55, 8.8, 0.22, 0, 9.2, -1.0, violet, { bucket: 'glow' });

  // Animated Spinning Brass Gearwork + Triple Orbiting Astral Armillary Core + Floating Debris!
  if (out.animBatches) {
    for (const [gx, gy, gr, spd] of [[-2.6, 8.6, 1.85, 0.45], [2.8, 7.8, 1.45, -0.62], [-2.2, 5.2, 1.15, -0.75]]) {
      b.beginAnimGroup(`clock_gear_${gx}`, 'gear', gx, gy, -1.6, 0, { speed: spd });
      b.torus(gr, 0.18, 6, 16, 0, 0, 0, brass);
      for (let k = 0; k < 6; k++) b.box(gr * 1.9, 0.14, 0.14, 0, 0, 0, brass, { rz: (k / 6) * Math.PI });
      b.endAnimGroup();
    }
    b.beginAnimGroup('clock_core', 'astralRing', 0, 6.2, -0.2, 0, { speed: 0.68, tilt: 0.42 });
    b.torus(2.45, 0.10, 6, 22, 0, 0, 0, goldGlow);
    b.torus(1.65, 0.08, 6, 18, 0, 0, 0, violet, { rx: Math.PI * 0.45 });
    b.cyl(0.58, 0.58, 0.58, 8, 0, 0, 0, violet);
    b.endAnimGroup();
  }
  for (const [fx, fy, fz] of [[-7.2, 11.5, 0.4], [7.6, 12.8, -0.6], [-5.2, 19.8, -1.4], [5.8, 20.5, -1.0]]) {
    b.box(1.1, 1.6, 0.9, fx, fy, fz, stone, { rz: fx * 0.06 });
  }
  if (loreId) {
    b.lorePlaque(0, 1.2, 2.2, 0, {
      id: loreId,
      title: 'FRACTURED CHRONOMETER OF INTERCHANGE',
      text: 'Eleven strokes froze time across the continent. Only the twelfth strike remains unreckoned.',
    });
  }
  b.light(0, 6.4, 0.4, [0.85, 0.42, 1.28], 2.2, 16.0, 0.12);
}

/** Walkable Stepped Rocky Plateau / Hill Elevation (`groundHeightAt` rises cleanly across steps/ramps). */
export function buildTerrainPlateau(rng, x, z, w, d, h, yaw, out, { regionId = 'wilds', rampSide = 'south', openSide = null, crownRuins = false } = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale: 1, regionId });
  const rock = MAT_FN.stoneRuined(pal.stoneDark, { moss: pal.moss + 0.15, H: Math.max(4, h * 2) });
  const top = MAT_FN.stoneAshlar(mul(pal.stone, 0.95), { moss: pal.moss + 0.25 });

  b.clearGrass(0, 0, Math.max(w, d) * 0.65);
  // Tiered Rocky Plateau Mass + Walkable Upper Tabletop Deck
  b.box(w, h, d, 0, h * 0.5, 0, top, { bucket: 'slab' });
  b.deck(0, 0, w * 0.48, d * 0.48, h, h);

  // Steep Cliff Skirt Wall Colliders except on the Sloped Ramp Entrance Side or Open Lift Landing Side!
  const hw = w * 0.5, hd = d * 0.5;
  if (rampSide !== 'north' && openSide !== 'north') b.wallCol(0, -hd, hw, 0.6, 0, 'cliff_n', { minY: 0, maxY: h + 1.5 });
  if (rampSide !== 'south' && openSide !== 'south') b.wallCol(0, hd, hw, 0.6, 0, 'cliff_s', { minY: 0, maxY: h + 1.5 });
  if (rampSide !== 'west' && openSide !== 'west') b.wallCol(-hw, 0, 0.6, hd, 0, 'cliff_w', { minY: 0, maxY: h + 1.5 });
  if (rampSide !== 'east' && openSide !== 'east') b.wallCol(hw, 0, 0.6, hd, 0, 'cliff_e', { minY: 0, maxY: h + 1.5 });

  // Broad Walkable Stone Slope Ramp connecting terrain (`0m`) -> plateau top (`h`)
  const rampW = Math.min(w * 0.55, 8.5);
  const rampD = Math.max(5.5, h * 2.4);
  if (rampSide === 'south') b.stairRun(0, hd + rampD * 0.5, rampW, rampD, 0, h, Math.max(4, Math.round(h * 3)), 0);
  else if (rampSide === 'north') b.stairRun(0, -(hd + rampD * 0.5), rampW, rampD, 0, h, Math.max(4, Math.round(h * 3)), Math.PI);
  else if (rampSide === 'east') b.stairRun(hw + rampD * 0.5, 0, rampW, rampD, 0, h, Math.max(4, Math.round(h * 3)), Math.PI * 0.5);
  else if (rampSide === 'west') b.stairRun(-(hw + rampD * 0.5), 0, rampW, rampD, 0, h, Math.max(4, Math.round(h * 3)), -Math.PI * 0.5);

  // Natural Jagged Rock Buttress Clusters around Perimeter
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.5;
    b.box(range(rng, 2.2, 3.8), h * range(rng, 0.75, 1.15), range(rng, 2.0, 3.4), Math.cos(a) * hw * 0.92, h * 0.45, Math.sin(a) * hd * 0.92, rock, { ry: a });
  }
  if (crownRuins) {
    for (const sx of [-1, 1]) {
      b.cyl(0.45, 0.38, range(rng, 2.2, 4.2), 8, sx * hw * 0.55, h + 1.4, -hd * 0.55, rock);
    }
  }
}
