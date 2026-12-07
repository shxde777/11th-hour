import { range } from '../../core/rng.js';
import { TAU } from '../../core/math.js';
import { mul } from '../forest.js';
import { MAT_FN } from './archMaterials.js';
import { StructBuilder } from './archModules.js';
import { getPalette } from './archRegistry.js';

/**
 * Remaining Regional Landmarks, Citadels, Settlement Hub Buildings & Underground Crypts
 * (`src/world/architecture/monuments.js`).
 * Covers the curated local architectural reference sheet collection
 * plus the Ghostly/Flooded Monastery, Docks, Market Stalls, Barracks, Healer & Subterranean Crypts.
 */

function makeRoofSplit(out) {
  const roofBucket = [];
  return { wrapped: { ...out, roofGeos: roofBucket }, roofBucket };
}

function addRoofZone(out, roofGeos, cx, cz, hw, hd, yaw, scale = 1) {
  if (!out.physics || !roofGeos.length) return;
  out.roofBatches ??= [];
  out.roofBatches.push({ cx, cz, hw: hw * scale, hd: hd * scale, yaw, geos: roofGeos });
}

/**
 * THE LAST REFUGE — ANCIENT CLOCKTOWER OF THE ELEVENTH HOUR (`Gothic Clocktower of Golden Gears.png`).
 * Placed as the monumental central spire (`(0, -44)`): soaring gothic clocktower with golden gears,
 * orbiting slanted celestial rings, Roman-numeral Emberclock (hands at 11), stepped brazier terrace & sanctuary shrine.
 */
export function buildClocktowerMonument(rng, x, z, yaw, scale, out, { regionId = 'refuge', loreId = 'refuge_clock_lore', lootId = 'refuge_clock_chest' } = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneAshlar(pal.stone, { moss: 0.08, H: 24 });
  const trim = MAT_FN.stoneAshlar(mul(pal.stone, 1.2));
  const gold = MAT_FN.metalTrim(pal.metal);
  const roof = MAT_FN.roofTile([0.11, 0.14, 0.19]);

  b.clearGrass(0, 0, 14);

  // Raised Stepped Clocktower Terrace (`12.4 x 12.4m`, `y = 1.1m`) + Broad Front Ceremonial Stair
  b.box(12.4, 1.1, 12.4, 0, 0.55, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 5.8, 5.8, 1.1, 1.1);
  b.stairRun(0, 7.8, 5.0, 3.2, 0.0, 1.1, 6, 0, { braziers: true });

  // Open Vaulted Base Chamber (`y = 1.1 -> 7.8m`) with 4 Corner Masonry Piers & Pointed Gothic Entry Portal
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.box(2.2, 7.2, 2.2, sx * 3.8, 1.1 + 3.6, sz * 3.8, stone);
      b.wallCol(sx * 3.8, sz * 3.8, 1.2, 1.2, 0, 'clock_pier');
    }
  }
  b.box(10.2, 1.2, 2.0, 0, 7.8, -4.1, stone);
  b.wallCol(0, -4.1, 4.8, 1.0, 0, 'clock_back');
  b.gothicPortal(0, 1.1, 4.4, 4.2, 5.8, 1.1, 0, { doors: 'open', roseAbove: false });
  // Flanking Ground Pinnacles & Flying Buttress Wings
  for (const sx of [-1, 1]) {
    b.tower(sx * 6.4, 1.1, 0, 1.45, 11.2, { sides: 8, spire: true, slits: 2 });
    b.banner(sx * 6.4, 8.2, 1.5, 0.9, 2.8, 0);
    b.buttress(sx * 4.8, 1.1, 0, 11.5, 1.8, sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, { flyingToY: 16.5 });
  }

  // Mid Shaft with Exposed Interlocking Golden Clockwork Gears (`y = 8.4 -> 18.8m`)
  b.box(7.6, 10.6, 7.6, 0, 13.7, 0, stone);
  for (const gy of [11.2, 14.8]) {
    b.torus(1.95, 0.20, 6, 16, 0, gy, 3.85, gold);
    b.torus(1.05, 0.14, 5, 12, 0.4, gy + 0.3, 3.88, gold);
    for (let k = 0; k < 6; k++) {
      b.box(3.7, 0.12, 0.12, 0, gy, 3.85, gold, { rz: (k / 6) * Math.PI });
    }
  }

  // Grand Emberclock Dial Ring (`y = 22.8m`, hands fixed near 11:00 XI!)
  b.box(7.2, 8.4, 7.2, 0, 23.0, 0, stone);
  b.roseWheel(0, 23.2, 3.72, 3.25, 0, { clockHands: true, glow: true, col: pal.metal });
  b.roseWheel(0, 23.2, -3.72, 3.0, 0, { clockHands: true, glow: true, col: pal.metal });

  // Belfry Lantern Crown, Cluster Needles & Orbiting Tilted Celestial Golden Halo Rings (`y = 27.5 -> 38.5m`)
  b.tower(0, 27.2, 0, 3.4, 7.4, { sides: 8, spire: true, col: pal.stone, slits: 2 });
  b.cone(3.6, 6.2, 8, 0, 36.2, 0, roof);
  b.box(0.24, 1.6, 0.22, 0, 39.8, 0, gold);
  b.box(0.85, 0.22, 0.22, 0, 40.1, 0, gold);
  b.torus(5.8, 0.18, 6, 28, 0, 29.8, 0, gold, { rx: 0.44, rz: 0.34, bucket: 'glow' });
  b.torus(5.0, 0.15, 6, 24, 0, 30.8, 0, gold, { rx: -0.38, rz: -0.42, bucket: 'glow' });

  // Inside Clocktower Sanctum Chamber: Lore Stele + Vault Chest
  if (loreId) {
    b.lorePlaque(0, 1.1, -2.0, 0, {
      id: loreId,
      title: 'THE ELEVENTH HOUR DIAL',
      text: 'Eleven chimes herald the awakening of the Keepers; the twelfth bell will never strike until all dominions fall.',
    });
  }
  if (lootId) {
    b.chest(-2.1, 1.1, -2.1, 0.4, {
      id: lootId,
      label: 'Open Sanctuary Timekeeper Coffer',
      echoes: 180,
      exp: 110,
    });
  }
}

/**
 * THE LAST REFUGE — MEDIEVAL TAVERN & INN (`Rustic Medieval Tavern Inn.png`).
 * Warm half-timber inn with covered entry porch, crossed-sword banner, outdoor beer-garden pergola tables,
 * upper flower-box balcony, lit diamond windows, stone chimney & enterable interior taproom.
 */
export function buildMedievalTavernInn(rng, x, z, yaw, scale, out, { regionId = 'refuge', lootId = 'refuge_tavern_chest' } = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneAshlar(pal.stone, { moss: 0.08, H: 8 });
  const plaster = MAT_FN.plasterCracked(pal.plaster, pal.stoneDark);
  const wood = MAT_FN.woodPlank(pal.wood);
  const roof = MAT_FN.roofTile([0.28, 0.11, 0.08], { moss: 0.06 });

  b.clearGrass(0, 0, 11.5);

  // Raised Stone Cellar Plinth (`11.2 x 8.2m`) + Front Stone Entry Steps + Left Beer-Garden Apron
  b.box(11.4, 0.55, 8.2, 0.6, 0.275, 0, stone, { bucket: 'slab' });
  b.box(5.6, 0.28, 6.2, -7.8, 0.14, 0.8, stone, { bucket: 'slab' });
  b.deck(0.6, 0, 5.5, 4.0, 0.55, 0.55);
  b.deck(-7.8, 0.8, 2.7, 3.0, 0.28, 0.28);
  b.stairRun(0.0, 5.05, 3.0, 1.85, 0.0, 0.55, 4, 0);

  // Main Taproom Walls (`W=10.6, D=7.6`) with Front Arch Entry Open (`lx = 0.0, lz = 3.8`)
  b.box(0.55, 3.3, 7.6, -4.6, 0.55 + 1.65, 0, stone);
  b.wallCol(-4.6, 0, 0.35, 3.8, 0, 'tavern_west');
  b.box(0.55, 3.3, 7.6, 5.8, 0.55 + 1.65, 0, stone);
  b.wallCol(5.8, 0, 0.35, 3.8, 0, 'tavern_east');
  b.box(10.6, 3.3, 0.55, 0.6, 0.55 + 1.65, -3.7, stone);
  b.wallCol(0.6, -3.7, 5.2, 0.35, 0, 'tavern_back');
  // Front wall left/right of central entry doorway (`lx = 0.0` open!)
  b.box(3.4, 3.3, 0.55, -2.9, 0.55 + 1.65, 3.7, stone);
  b.wallCol(-2.9, 3.7, 1.7, 0.35, 0, 'tavern_front_l');
  b.box(4.6, 3.3, 0.55, 3.6, 0.55 + 1.65, 3.7, stone);
  b.wallCol(3.6, 3.7, 2.3, 0.35, 0, 'tavern_front_r');

  // Arched Front Timber Porch + Hanging Lanterns + Crossed-Swords Tavern Banner
  for (const sx of [-1, 1]) {
    b.box(0.32, 3.1, 0.32, sx * 1.45, 2.1, 4.85, wood);
    b.lantern(sx * 1.45, 2.75, 4.95, 0.85, 0);
  }
  b.gothicPortal(0, 0.55, 3.7, 2.2, 2.9, 0.55, 0, { doors: 'open' });
  b.box(3.4, 0.20, 2.1, 0, 3.85, 4.35, roof, { rx: 0.25, bucket: 'roof' });
  b.banner(0, 5.2, 4.15, 1.15, 1.85, 0, { col: pal.accent });

  // Second-Storey Jetty Plaster + Timber Balcony with Flower Boxes & Lit Windows (`roofBucket` hides inside)
  b.box(10.8, 2.8, 7.8, 0.6, 5.25, 0, plaster, { bucket: 'roof' });
  b.box(5.0, 0.22, 1.5, 3.2, 3.85, 4.55, wood, { bucket: 'roof' });
  b.box(5.0, 0.95, 0.16, 3.2, 4.35, 5.25, wood, { bucket: 'roof' });
  for (const wx of [-2.8, 0.2, 3.2]) {
    b.lancetWindow(wx, 5.35, 3.95, 1.15, 1.25, 0, { glow: true, glassCol: pal.glow });
  }
  for (const wx of [2.6, 4.4]) {
    b.lancetWindow(wx, 2.25, 4.02, 1.15, 1.35, 0, { glow: true, glassCol: pal.glow });
  }

  // Huge Stone East Chimney (`lx = 6.4, lz = -0.8`) + Pitched Terra-Cotta Roof & Front Gable Dormer
  b.box(1.9, 10.6, 1.9, 6.4, 5.3, -0.8, stone);
  b.gableRoof(11.4, 8.2, 6.65, 3.4, 0.6, 0, { bucket: 'roof', col: roof });
  b.gableRoof(3.8, 4.6, 6.65, 2.1, -2.4, 2.4, { bucket: 'roof', col: roof });

  // Outdoor Left Beer-Garden Covered Pergola (`lx = -7.8`) with Trestle Tables, Benches & Barrels!
  for (const px of [-10.2, -5.4]) {
    for (const pz of [-1.8, 3.4]) {
      b.box(0.28, 3.0, 0.28, px, 1.78, pz, wood);
    }
  }
  b.gableRoof(5.4, 5.8, 3.25, 1.4, -7.8, 0.8, { bucket: 'roof', col: roof });
  for (const tz of [-0.6, 2.0]) {
    b.box(2.4, 0.78, 1.05, -7.8, 0.67, tz, wood);
    b.wallCol(-7.8, tz, 1.25, 0.55, 0, 'tavern_table', { minY: 0, maxY: 1.8 });
    b.lantern(-7.8, 2.6, tz, 0.75, 0);
  }
  // Oak Keg Barrels beside Porch
  b.cyl(0.45, 0.45, 0.88, 8, 2.35, 0.99, 4.2, wood);
  b.cyl(0.45, 0.45, 0.88, 8, -2.35, 0.99, 4.2, wood);

  // Inside Taproom: Bar Counter, Hearth Fire, Tables & Attic Chest
  b.box(4.8, 1.05, 0.95, 2.2, 1.08, -2.2, wood);
  b.wallCol(2.2, -2.2, 2.4, 0.52, 0, 'tavern_bar', { minY: 0, maxY: 2.0 });
  b.box(1.9, 1.45, 1.05, 4.8, 1.28, -0.8, MAT_FN.crystalGlass([1.25, 0.48, 0.12], { k: 1.2 }), { bucket: 'glow' });
  if (lootId) {
    b.chest(-3.4, 0.55, -2.6, 0.25, {
      id: lootId,
      label: 'Open Tavern Innkeeper Strongbox',
      echoes: 120,
      exp: 70,
    });
  }
  addRoofZone(out, roofBucket, x, z, 5.4, 3.8, yaw, scale);
}

/**
 * FOXFIRE TERRACE — GRAND FOXFIRE TEMPLE (`Grand Foxfire Temple Shrine.png`).
 */
export function buildFoxfireTemple(rng, x, z, yaw, scale, out, { regionId = 'fox', lootId = 'fox_temple_chest', loreId = 'fox_temple_lore' } = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneAshlar(pal.stone, { moss: 0.18, H: 10 });
  const lacquer = MAT_FN.woodPlank(pal.wood, { rotGrain: true });
  const gold = MAT_FN.metalTrim(pal.metal);

  b.clearGrass(0, 0, 16);

  // Megalithic Stone Temple Podium (`22 x 16m, y = 2.0m`) + Grand Stone Staircase flanked by Stone Lanterns
  b.box(22, 2.0, 16, 0, 1.0, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 10.6, 7.6, 2.0, 2.0);
  b.stairRun(0, 10.6, 5.4, 5.4, 0.0, 2.0, 9, 0, { braziers: false });
  for (const sx of [-1, 1]) {
    for (const [lx, ly, lz] of [[sx * 3.6, 1.1, 12.8], [sx * 3.6, 2.4, 8.2]]) {
      b.box(0.75, 1.15, 0.75, lx, ly + 0.55, lz, stone);
      b.box(0.55, 0.48, 0.55, lx, ly + 1.35, lz, MAT_FN.crystalGlass(pal.glow, { k: 1.2 }), { bucket: 'glow' });
      b.cone(0.65, 0.35, 4, lx, ly + 1.75, lz, stone, { ry: Math.PI * 0.25 });
    }
    // Seated Guardian Kitsune Statues with Fiery Tails at Stair Top!
    b.box(1.15, 1.85, 1.45, sx * 4.2, 2.92, 6.2, stone, { ry: -sx * 0.3 });
    b.cone(0.42, 0.95, 5, sx * 4.2, 4.15, 6.3, stone); // fox head/ears
    b.cone(0.55, 1.8, 5, sx * 5.05, 3.2, 5.2, MAT_FN.crystalGlass(pal.glow, { k: 1.25 }), { rz: -sx * 0.45, bucket: 'glow' });
    b.banner(sx * 6.2, 4.5, 6.2, 1.1, 3.2, 0, { col: pal.accent });
    b.wallCol(sx * 4.2, 6.2, 0.9, 1.0, 0, 'fox_statue');
  }

  // Crimson Lacquer Colonnade Portico + Side Pagoda Pavilions (`open portico` enterable inside!)
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const pz = -5.5 + i * 3.6;
      b.cyl(0.32, 0.30, 4.4, 8, sx * 5.2, 4.2, pz, lacquer);
      b.wallCol(sx * 5.2, pz, 0.42, 0.42, 0, 'fox_pillar');
    }
    // Flanking Minor Side Pagodas
    b.box(4.2, 3.4, 4.2, sx * 8.4, 3.7, -1.5, lacquer);
    b.wallCol(sx * 8.4, -1.5, 2.2, 2.2, 0, 'fox_side_pagoda');
    b.pagodaEave(6.4, 6.4, 5.6, 2.6, sx * 8.4, -1.5, { bucket: 'ext' });
    b.cyl(0.12, 0.04, 2.2, 6, sx * 8.4, 8.8, -1.5, gold);
  }
  b.box(10.8, 4.4, 0.75, 0, 4.2, -5.8, lacquer);
  b.wallCol(0, -5.8, 5.4, 0.5, 0, 'fox_backwall');

  // Grand Triple-Tiered Pagoda Roofs + Radiant Golden Fox Crest Gable
  b.pagodaEave(13.8, 12.2, 6.6, 3.2, 0, 0, { bucket: 'roof' });
  b.pagodaEave(10.6, 9.6, 9.6, 2.8, 0, -0.5, { bucket: 'ext' });
  b.pagodaEave(7.8, 7.2, 12.2, 2.4, 0, -1.0, { bucket: 'ext' });
  b.cyl(0.18, 0.05, 2.8, 6, 0, 14.8, -1.0, gold);
  b.roseWheel(0, 6.2, 5.6, 1.35, 0, { glow: true, col: pal.metal });

  if (lootId) {
    b.chest(-2.6, 2.0, -3.5, 0.3, {
      id: lootId,
      label: 'Open Shrine Offerings Box',
      echoes: 220,
      exp: 160,
    });
  }
  if (loreId) {
    b.lorePlaque(2.6, 2.0, -3.5, -0.3, {
      id: loreId,
      title: 'SUTRA OF THE THOUSAND-BODY FOX',
      text: 'Each painted mask reflects a separate memory Wen Yao severed to survive the twilight hour.',
    });
  }
  addRoofZone(out, roofBucket, x, z, 5.4, 5.6, yaw, scale);
}

/**
 * HALL OF FALLING SCRIPT — GRAND ARCANE LIBRARY (`Arcane Observatory Library Citadel.png`).
 */
export function buildArcaneLibrary(rng, x, z, yaw, scale, out, { regionId = 'code', lootId = 'code_library_chest', loreId = 'code_library_lore' } = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneAshlar(pal.stone, { moss: pal.moss * 0.5, H: 16 });
  const trim = MAT_FN.stoneAshlar(mul(pal.stone, 1.15));
  const gold = MAT_FN.metalTrim(pal.metal);
  const domeMat = MAT_FN.crystalGlass([0.22, 0.38, 0.82], { k: 0.95 });

  b.clearGrass(0, 0, 22);

  // Stepped Archive Terrace (`28 x 22m, y = 1.6m`) + Ceremonial Front Library Stair
  b.box(28, 1.6, 22, 0, 0.8, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 13.4, 10.6, 1.6, 1.6);
  b.stairRun(0, 14.2, 6.4, 6.2, 0.0, 1.6, 9, 0, { braziers: true });

  // Open Library Colonnade Walls lined with Illuminated Golden Bookshelves!
  for (const sx of [-1, 1]) {
    b.box(1.1, 10.2, 18.0, sx * 12.2, 1.6 + 5.1, -1.0, stone);
    b.wallCol(sx * 12.2, -1.0, 0.7, 9.2, 0, 'lib_side');
    // Illuminated Bookshelf Tiers inside Reading Hall + Exterior Wing Colonades
    for (const bz of [-6.0, -1.5, 3.0]) {
      b.box(0.55, 7.4, 3.6, sx * 11.4, 1.6 + 3.8, bz, MAT_FN.crystalGlass(pal.glow, { k: 0.86 }), { bucket: 'glow' });
      b.lancetWindow(sx * 12.82, 6.8, bz, 2.0, 5.6, Math.PI * 0.5, { glow: true, glassCol: pal.glow });
    }
    // Flanking Domed Observatory Pavilions with Golden Armillary Spheres
    b.tower(sx * 10.5, 1.6, 8.2, 2.6, 12.5, { sides: 8, spire: true, slits: 2, banner: true });
    b.torus(2.2, 0.14, 6, 18, sx * 13.8, 4.8, 7.2, gold, { rx: 0.55, ry: 0.4, bucket: 'glow' });
    b.torus(1.8, 0.12, 6, 16, sx * 13.8, 4.8, 7.2, gold, { rx: -0.45, rz: 0.6, bucket: 'glow' });
  }
  b.box(24.0, 11.4, 1.2, 0, 1.6 + 5.7, -9.8, stone);
  b.wallCol(0, -9.8, 12.0, 0.75, 0, 'lib_back');
  b.box(16.0, 8.2, 0.6, 0, 1.6 + 4.1, -9.0, MAT_FN.crystalGlass(pal.glow, { k: 0.85 }), { bucket: 'glow' });

  // Monumental Front Entry Arch + Giant Celestial Rose Clock + Twin Indigo-Gold Banners
  for (const sx of [-1, 1]) {
    b.box(5.4, 11.2, 1.2, sx * 6.8, 1.6 + 5.6, 9.8, stone);
    b.wallCol(sx * 6.8, 9.8, 2.8, 0.7, 0, 'lib_front_wing');
    b.banner(sx * 3.8, 7.8, 10.5, 1.1, 3.6, 0, { col: pal.accent });
  }
  b.gothicPortal(0, 1.6, 9.8, 5.2, 7.6, 1.3, 0, { doors: 'open', roseAbove: true });

  // Central Sapphire-Blue Constellation Observatory Dome + Protruding Brass Telescope + Orbiting Gold Rings!
  b.gableRoof(24.4, 19.6, 11.8, 2.6, 0, -0.5, { bucket: 'roof' });
  b.cyl(5.8, 4.6, 5.4, 12, 0, 16.5, -1.0, trim);
  b.cone(5.2, 4.2, 12, 0, 21.2, -1.0, domeMat, { bucket: 'glow' });
  b.cyl(0.68, 0.56, 7.8, 8, 3.2, 22.8, 1.8, gold, { rz: -0.78, rx: 0.42 }); // Protruding giant telescope!
  b.torus(6.8, 0.16, 6, 24, 0, 21.5, -1.0, gold, { rx: 0.52, rz: -0.35, bucket: 'glow' });

  if (lootId) {
    b.chest(-4.6, 1.6, -6.2, 0.2, {
      id: lootId,
      label: 'Unlock Restricted Script Archive Chest',
      echoes: 280,
      exp: 200,
    });
  }
  if (loreId) {
    b.lorePlaque(4.6, 1.6, -6.2, -0.2, {
      id: loreId,
      title: 'TABLET OF FALLING SCRIPT',
      text: 'We measured every glyph drifting through the upper sky until Xin Yi proved the sky itself was source code.',
    });
  }
  addRoofZone(out, roofBucket, x, z, 11.2, 9.0, yaw, scale);
}

/**
 * OBSIDIAN THRONE — GRAND OBSIDIAN CASTLE (`Obsidian Fortress of Molten Crowns.png`).
 */
export function buildObsidianFortress(rng, x, z, yaw, scale, out, { regionId = 'starless', lootId = 'starless_vault_chest', loreId = 'starless_vault_lore' } = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const obsidian = MAT_FN.stoneAshlar(pal.stone, { moss: 0, crack: 0.3, H: 18 });
  const magma = MAT_FN.crystalGlass([1.45, 0.40, 0.06], { k: 1.35 });
  const gold = MAT_FN.metalTrim(pal.metal);

  b.clearGrass(0, 0, 24);

  // Craggy Lava-Seamed Volcanic Promontory (`y = 2.0m`) + Ceremonial Basalt Approach Stair
  b.box(32, 2.0, 28, 0, 1.0, 0, obsidian, { bucket: 'slab' });
  b.deck(0, 0, 15.2, 13.5, 2.0, 2.0);
  b.stairRun(0, 17.5, 6.8, 7.0, 0.0, 2.0, 11, 0, { braziers: true });
  // Molten lava veins splitting the basalt apron
  for (const sx of [-1, 1]) {
    b.box(1.1, 0.14, 18.0, sx * 10.5, 2.05, 1.0, magma, { ry: sx * 0.25, bucket: 'glow' });
  }

  // Twin Colossal Armored Knight Statues Leaning on Greatswords Flanking Gate!
  for (const sx of [-1, 1]) {
    const kx = sx * 5.8, kz = 11.5;
    b.box(2.4, 2.2, 2.4, kx, 3.1, kz, obsidian); // pedestal
    b.box(1.5, 3.2, 1.1, kx, 5.8, kz, gold); // armored legs & cuirass
    b.box(2.1, 1.2, 1.3, kx, 7.6, kz, gold); // pauldrons & cloak
    b.cone(0.55, 1.1, 6, kx, 8.6, kz, gold); // helm
    b.box(0.24, 4.4, 0.14, kx - sx * 0.45, 6.2, kz + 0.9, gold); // grounded greatsword!
    b.box(1.1, 0.18, 0.18, kx - sx * 0.45, 7.8, kz + 0.9, gold); // crossguard
    b.wallCol(kx, kz, 1.4, 1.4, 0, 'knight_statue');
  }

  // Massive Obsidian Spiked Gatehouse & Jagged Citadel Spires Behind
  b.gothicPortal(0, 2.0, 11.0, 5.0, 7.2, 2.2, 0, { portcullis: true, doors: 'open' });
  for (const sx of [-1, 1]) {
    b.tower(sx * 6.5, 2.0, 7.5, 3.2, 19.0, { sides: 6, spire: true, slits: 3, banner: true });
    // Outer Chained Flame Towers + Heavy Catenary Iron Chains
    b.tower(sx * 14.5, 2.0, 4.0, 2.9, 13.5, { sides: 8, spire: true, slits: 2 });
    b.brazier(sx * 14.5, 15.6, 4.0, 1.25);
    b.box(8.8, 0.28, 0.28, sx * 10.5, 13.5, 5.8, gold, { rz: -sx * 0.22, ry: sx * 0.35 });
    // Courtyard walls
    b.box(1.6, 11.0, 20.0, sx * 14.0, 7.5, -2.5, obsidian);
    b.wallCol(sx * 14.0, -2.5, 0.9, 10.0, 0, 'obs_side');
  }
  b.box(24.0, 18.0, 5.5, 0, 11.0, -9.5, obsidian);
  b.wallCol(0, -9.5, 12.0, 2.9, 0, 'obs_keep');
  b.lancetWindow(0, 13.5, -6.7, 3.8, 8.2, 0, { glow: true, glassCol: pal.glass });
  b.cone(2.6, 8.5, 6, 0, 24.2, -9.5, obsidian);
  b.cone(1.9, 7.2, 6, -5.2, 23.0, -9.5, obsidian);
  b.cone(1.9, 7.2, 6, 5.2, 23.0, -9.5, obsidian);

  if (lootId) {
    b.chest(-7.8, 2.0, -2.5, 0.4, {
      id: lootId,
      label: 'Claim Obsidian War-Vault Chest',
      echoes: 420,
      exp: 320,
      flaskBonus: 1,
      loreNote: 'Unlocked the Obsidian Throne Foundry Strongbox (+1 Max Flask & 420 Echoes).',
    });
  }
  if (loreId) {
    b.lorePlaque(7.8, 2.0, -2.5, -0.4, {
      id: loreId,
      title: 'DECREE OF THE STARLESS CROWN',
      text: 'Varr Nihil forged chains to shackle even falling stars; only lightless steel breaks them.',
    });
  }
}

/**
 * SKYBREAK RING — SNOWBOUND ASTROLABE CITADEL (`Snowbound Astrolabe Citadel.png`).
 */
export function buildSkybreakCitadel(rng, x, z, yaw, scale, out, { regionId = 'ring', lootId = 'ring_astrolabe_chest' } = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneRuined(pal.stone, { moss: 0, H: 16 });
  const gold = MAT_FN.metalTrim(pal.metal);
  const ice = MAT_FN.crystalGlass(pal.glow, { k: 1.25 });

  b.clearGrass(0, 0, 22);

  // Elevated Cliff Viaduct Plateau (`y = 2.4m`) + Grand Arched Mountain Stair Bridge
  b.box(26, 2.4, 22, 0, 1.2, -2.0, stone, { bucket: 'slab' });
  b.deck(0, -2.0, 12.2, 10.4, 2.4, 2.4);
  b.stairRun(0, 12.6, 5.4, 7.2, 0.0, 2.4, 12, 0, { braziers: true });

  // Outer Gatehouse + Colossal Glowing Azure Astrolabe Wheel Above Portal
  b.gothicPortal(0, 2.4, 7.5, 4.4, 5.8, 1.8, 0, { portcullis: true, doors: 'open' });
  for (const sx of [-1, 1]) {
    b.box(4.8, 9.2, 1.6, sx * 5.2, 7.0, 7.5, stone);
    b.wallCol(sx * 5.2, 7.5, 2.4, 0.9, 0, 'sky_gate_wing');
    // Storm-Lightning Conductor Spires with Floating Azure Storm Cores & Halos!
    b.tower(sx * 9.8, 2.4, 4.5, 2.6, 15.5, { sides: 8, spire: true, slits: 2, banner: true });
    b.cone(0.55, 1.5, 5, sx * 9.8, 22.8, 4.5, ice, { bucket: 'glow' });
    b.torus(1.9, 0.12, 6, 18, sx * 9.8, 23.6, 4.5, gold, { rx: Math.PI * 0.5, bucket: 'glow' });
  }

  // Giant Central Astrolabe Over Inner Keep (`y = 14.5m`) + Observatory Telescope Dome (`y = 21m`)
  b.box(14.0, 14.0, 10.0, 0, 9.4, -5.5, stone);
  b.wallCol(0, -5.5, 7.0, 5.0, 0, 'sky_keep');
  b.roseWheel(0, 14.5, -0.2, 3.6, 0, { glow: true, col: pal.metal });
  b.cyl(0.65, 0.65, 0.65, 8, 0, 14.5, -0.1, ice, { bucket: 'glow' });
  b.cone(4.6, 4.4, 10, 0, 20.5, -5.5, ice, { bucket: 'glow' });
  b.cyl(0.62, 0.52, 6.8, 8, 3.0, 21.8, -3.5, gold, { rz: -0.75, rx: 0.4 });

  if (lootId) {
    b.chest(0, 2.4, 1.5, 0, {
      id: lootId,
      label: 'Open Astrolabe Watch Chest',
      echoes: 310,
      exp: 240,
    });
  }
}

/**
 * HALCYON PLAZA — ROYAL PALACE OF HALCYON (`Ornate Celestial Royal Palace.png`).
 */
export function buildHalcyonPalace(rng, x, z, yaw, scale, out, { regionId = 'city', lootId = 'city_palace_chest' } = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const marble = MAT_FN.stoneAshlar(pal.stone, { moss: 0, H: 18 });
  const gold = MAT_FN.metalTrim(pal.metal);
  const domeMat = MAT_FN.crystalGlass([0.24, 0.44, 0.78], { k: 0.92 });

  b.clearGrass(0, 0, 24);

  // Two-Tier Marble Palace Terrace with Crimson-Carpeted Double Approach Stairs + Armillary Fountain!
  b.box(30, 1.8, 22, 0, 0.9, 0, marble, { bucket: 'slab' });
  b.deck(0, 0, 14.2, 10.4, 1.8, 1.8);
  b.stairRun(0, 14.5, 6.2, 7.0, 0.0, 1.8, 10, 0, { carpet: true, braziers: true });
  // Lower Forecourt Golden Armillary Fountain (`z = 7.2`)
  b.cyl(2.8, 2.8, 0.52, 12, 0, 2.06, 7.2, marble);
  b.torus(1.45, 0.12, 6, 18, 0, 3.9, 7.2, gold, { rx: 0.55, ry: 0.3, bucket: 'glow' });
  b.torus(1.15, 0.10, 6, 16, 0, 3.9, 7.2, gold, { rz: 0.65, bucket: 'glow' });
  b.wallCol(0, 7.2, 2.6, 2.6, 0, 'halcyon_fountain');

  // Grand Palace Facade + Solar Clock Wheel + Ribbed Sapphire-Gold Celestial Dome
  b.gothicPortal(0, 1.8, -1.2, 4.8, 6.8, 1.6, 0, { doors: 'open', roseAbove: false });
  b.roseWheel(0, 11.4, -0.2, 3.5, 0, { clockHands: true, glow: true, col: pal.metal });
  b.box(22.0, 13.5, 9.5, 0, 8.5, -6.5, marble);
  b.wallCol(0, -6.5, 11.0, 4.8, 0, 'palace_body');
  b.cone(5.8, 5.2, 12, 0, 18.2, -6.5, domeMat, { bucket: 'glow' });
  b.torus(7.2, 0.18, 6, 28, 0, 17.5, -6.5, gold, { rx: 0.42, rz: -0.35, bucket: 'glow' });
  for (const sx of [-1, 1]) {
    b.tower(sx * 11.5, 1.8, 2.0, 2.5, 14.0, { sides: 8, spire: true, slits: 2, banner: true });
    b.lancetWindow(sx * 5.6, 7.2, -1.7, 2.2, 5.2, 0, { glow: true, glassCol: pal.glow });
  }

  if (lootId) {
    b.chest(-5.2, 1.8, 1.5, 0.4, {
      id: lootId,
      label: 'Open Imperial Halcyon Treasury Chest',
      echoes: 360,
      exp: 260,
    });
  }
}

/**
 * CATHEDRAL OF GLASS — GRAND CATHEDRAL OF GLASS (`Cathedral of Glass_ Gothic Crystal Citadel.png`).
 */
export function buildCathedralOfGlass(rng, x, z, yaw, scale, out, { regionId = 'foundry', lootId = 'foundry_cathedral_chest' } = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const limestone = MAT_FN.stoneAshlar(pal.stone, { moss: 0.04, H: 22 });
  const crystal = MAT_FN.crystalGlass(pal.glass, { k: 1.25 });

  b.clearGrass(0, 0, 24);

  // Broad Western Cathedral Stair Plinth (`W=24, D=32, y = 1.6m`) + Flanking Guardian Statues & Braziers
  b.box(24, 1.6, 32, 0, 0.8, 0, limestone, { bucket: 'slab' });
  b.deck(0, 0, 11.4, 15.2, 1.6, 1.6);
  b.stairRun(0, 19.2, 7.2, 6.4, 0.0, 1.6, 10, 0, { braziers: true });
  for (const sx of [-1, 1]) {
    b.box(1.8, 3.6, 1.8, sx * 5.2, 3.4, 15.5, limestone); // statue base + cloaked watcher
    b.cyl(0.55, 0.45, 2.6, 6, sx * 5.2, 6.4, 15.5, limestone);
    b.cone(0.58, 2.8, 5, sx * 7.8, 3.0, 14.5, crystal, { bucket: 'glow' }); // erupting azure crystal cluster
  }

  // Soaring Gothic Limestone & Azure Crystal Cathedral Nave (enterable!)
  for (const sx of [-1, 1]) {
    b.box(1.1, 15.5, 26.0, sx * 7.2, 1.6 + 7.75, -1.0, limestone);
    b.wallCol(sx * 7.2, -1.0, 0.72, 13.0, 0, 'cath_wall');
    for (const bz of [-10.0, -4.0, 2.0, 8.0]) {
      b.buttress(sx * 9.8, 1.6, bz, 12.8, 2.4, sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, { flyingToY: 16.0, spire: true });
      b.lancetWindow(sx * 7.85, 8.8, bz - 1.5, 2.1, 7.4, Math.PI * 0.5, { glow: true, glassCol: pal.glass });
    }
    b.tower(sx * 7.2, 1.6, 12.5, 2.35, 22.0, { sides: 8, spire: true, slits: 3, banner: true });
    b.cone(0.85, 4.4, 5, sx * 7.2, 27.5, 12.5, crystal, { bucket: 'glow' });
  }
  b.box(15.5, 17.5, 1.2, 0, 1.6 + 8.75, -14.2, limestone);
  b.wallCol(0, -14.2, 7.8, 0.8, 0, 'cath_apse');
  b.lancetWindow(0, 10.5, -13.4, 4.2, 9.2, 0, { glow: true, glassCol: pal.glass });

  // Grand Western Rose Window + Open Pointed Cathedral Portal
  b.box(4.6, 16.0, 1.2, -5.0, 9.6, 12.5, limestone);
  b.box(4.6, 16.0, 1.2, 5.0, 9.6, 12.5, limestone);
  b.box(6.2, 9.5, 1.2, 0, 13.2, 12.5, limestone);
  b.gothicPortal(0, 1.6, 12.5, 5.2, 7.0, 1.4, 0, { doors: 'open', roseAbove: false });
  b.roseWheel(0, 12.8, 13.3, 2.95, 0, { glow: true, col: pal.metal });

  // Erupting Central Crossing Crystal Spire Cluster (`roofBucket` hides when inside nave!)
  b.gableRoof(15.2, 26.8, 17.1, 5.2, 0, -1.0, { bucket: 'roof' });
  b.cone(1.6, 9.5, 6, 0, 25.5, -1.0, crystal, { bucket: 'glow' });
  b.cone(1.0, 7.2, 5, -1.8, 24.0, -1.5, crystal, { rz: 0.22, bucket: 'glow' });
  b.cone(1.0, 7.2, 5, 1.8, 24.0, -1.5, crystal, { rz: -0.22, bucket: 'glow' });

  // High Altar + Vault Chest inside Nave
  b.box(3.8, 1.35, 1.4, 0, 1.6 + 0.68, -9.8, limestone);
  b.cone(0.65, 2.2, 5, 0, 3.8, -9.8, crystal, { bucket: 'glow' });
  if (lootId) {
    b.chest(3.2, 1.6, -11.2, -0.4, {
      id: lootId,
      label: 'Open Crystalline Nave Reliquary',
      echoes: 440,
      exp: 340,
      flaskBonus: 1,
      loreNote: 'Attuned the Crystal Nave Reliquary (+1 Max Flask & 440 Echoes).',
    });
  }
  addRoofZone(out, roofBucket, x, z, 6.8, 12.2, yaw, scale);
}

/**
 * INTERCHANGE — GRAND DIMENSIONAL GATEWAY (`Gothic Celestial Portal Ruins.png`).
 */
export function buildDimensionalGateway(rng, x, z, yaw, scale, out, { regionId = 'interchange', lootId = 'interchange_rift_chest' } = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const basalt = MAT_FN.stoneRuined(pal.stone, { moss: 0, H: 18 });
  const bronze = MAT_FN.metalTrim(pal.metal);
  const violet = MAT_FN.crystalGlass(pal.glow, { k: 1.4 });

  b.clearGrass(0, 0, 22);

  // Rift Promenade & Purple-Flame Ceremonial Stair
  b.box(22, 1.8, 16, 0, 0.9, 0, basalt, { bucket: 'slab' });
  b.deck(0, 0, 10.2, 7.4, 1.8, 1.8);
  b.stairRun(0, 10.6, 6.2, 6.4, 0.0, 1.8, 10, 0, { braziers: true });

  // Titanic Circular Fractured Portal Ring + Glowing Amethyst Vortex Core (`z = -1.5`)
  b.torus(7.2, 1.25, 8, 28, 0, 10.5, -1.5, basalt);
  b.torus(5.6, 0.45, 6, 24, 0, 10.5, -1.5, bronze, { bucket: 'glow' });
  b.cyl(4.8, 4.8, 0.14, 18, 0, 10.5, -1.5, violet, { rx: Math.PI * 0.5, bucket: 'glow' });
  // Offset Interlocking Brass Astrolabe Dial (`x = 4.2, y = 13.8`) + Floating Star Shards
  b.roseWheel(4.2, 13.8, -0.5, 3.2, 0, { clockHands: true, glow: true, col: pal.metal });
  for (const [fx, fy, fz, fr] of [[-9.8, 9.2, 0.5, 2.2], [9.8, 10.8, 0.2, 2.4], [-11.5, 14.5, -2.0, 1.6], [11.5, 15.2, -1.8, 1.8]]) {
    b.cone(fr, fr * 1.4, 5, fx, fy, fz, basalt, { rx: Math.PI });
    b.box(fr * 1.2, 0.45, fr * 1.2, fx, fy + fr * 0.72, fz, basalt);
  }
  for (const sx of [-1, 1]) {
    b.banner(sx * 7.8, 5.2, 6.2, 1.15, 3.4, 0, { col: pal.accent });
    b.wallCol(sx * 6.8, -1.5, 1.5, 1.5, 0, 'gateway_pier');
  }

  if (lootId) {
    b.chest(0, 1.8, 3.8, 0, {
      id: lootId,
      label: 'Open Rift Chronometer Chest',
      echoes: 520,
      exp: 420,
    });
  }
}

/**
 * ASHBOUND / SUNKEN UNDERGROUND CRYPT & DUNGEON VAULT (Resurrection Wilds & Frontier Abbeys).
 * Enterable sunken stone stair descending into a dark stone chamber (`vault`) guarded by sarcophagi & chest!
 */
export function buildSubterraneanCrypt(rng, x, z, yaw, scale, out, { regionId = 'wilds', lootId = 'wilds_crypt_chest', loreId = null } = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneRuined(pal.stoneDark, { moss: pal.moss + 0.1, H: 5 });
  const trim = MAT_FN.stoneAshlar(mul(pal.stone, 1.05));

  b.clearGrass(0, 0, 10.5);

  // Outer Graveyard Portal Hood & Sunken Vault Floor (`W=10, D=14`)
  b.box(10.6, 0.24, 13.6, 0, 0.12, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 4.9, 6.5, 0.24, 0.24);
  b.gothicPortal(0, 0.24, 6.4, 2.8, 3.8, 1.1, 0, { doors: 'open' });
  b.brazier(-2.1, 0.24, 7.2, 0.7);
  b.brazier(2.1, 0.24, 7.2, 0.7);

  // Thick Vault Walls (front flanked around arch, side/back encloses vault cleanly!)
  b.box(3.4, 3.8, 0.85, -3.2, 2.1, 6.4, stone);
  b.wallCol(-3.2, 6.4, 1.7, 0.5, 0, 'crypt_fl');
  b.box(3.4, 3.8, 0.85, 3.2, 2.1, 6.4, stone);
  b.wallCol(3.2, 6.4, 1.7, 0.5, 0, 'crypt_fr');
  for (const sx of [-1, 1]) {
    b.box(0.85, 3.8, 12.8, sx * 4.8, 2.1, 0, stone);
    b.wallCol(sx * 4.8, 0, 0.5, 6.4, 0, 'crypt_side');
    // Interior Stone Sarcophagi / Coffins
    b.box(1.15, 0.85, 2.4, sx * 2.8, 0.65, -2.5, trim);
    b.wallCol(sx * 2.8, -2.5, 0.65, 1.25, 0, 'sarcophagus', { minY: 0, maxY: 1.8 });
    b.brazier(sx * 2.8, 0.24, 0.5, 0.55);
  }
  b.box(10.2, 4.2, 0.9, 0, 2.3, -6.2, stone);
  b.wallCol(0, -6.2, 5.1, 0.5, 0, 'crypt_back');

  if (lootId) {
    b.chest(0, 0.24, -4.6, 0, {
      id: lootId,
      label: 'Open Sealed Crypt Sarcophagus Chest',
      echoes: 190,
      exp: 140,
      flaskBonus: regionId === 'foundry' ? 1 : 0,
      loreNote: 'Claimed ancient burial offerings from the Underground Crypt.',
    });
  }
  if (loreId) {
    b.lorePlaque(-1.8, 0.24, -4.8, 0.35, {
      id: loreId,
      title: 'ASHBOURNE CRYPT LEDGER',
      text: 'Beneath these mossy slabs lie the knights who refused the Conqueror when the Eleventh Hour began.',
    });
  }

  // Heavy Vaulted Stone & Turf Roof (`roofBucket` hides immediately as player descends through crypt gate!)
  b.gableRoof(10.2, 13.0, 4.1, 2.1, 0, 0, { bucket: 'roof', ruinedCorner: false });
  addRoofZone(out, roofBucket, x, z, 4.5, 6.0, yaw, scale);
}

/**
 * HUB SETTLEMENT SERVICE STRUCTURES (Barracks, Stables, Market Stalls, Healer Apothecary).
 */
export function buildSettlementServices(rng, out, { regionId = 'refuge' } = {}) {
  const pal = getPalette(regionId);

  // 1. Hunter's Market Stalls (East Courtyard beside Tavern/Merchant `+29, +8` & `+23, +26`)
  for (const [mx, mz, myaw, cloth] of [[29.5, 9.0, -0.55, [0.54, 0.14, 0.12]], [22.0, 26.5, 0.45, [0.16, 0.34, 0.48]]]) {
    const b = new StructBuilder(rng, pal, out, { x: mx, y: 0, z: mz, yaw: myaw, scale: 1, regionId });
    const wood = MAT_FN.woodPlank(pal.wood);
    b.clearGrass(0, 0, 4.0);
    b.box(3.8, 0.95, 1.35, 0, 0.48, 0, wood);
    b.wallCol(0, 0, 1.95, 0.72, 0, 'market_stall', { minY: 0, maxY: 1.8 });
    for (const sx of [-1, 1]) {
      b.box(0.18, 2.7, 0.18, sx * 1.75, 1.35, -0.55, wood);
      b.box(0.18, 2.4, 0.18, sx * 1.75, 1.20, 0.55, wood);
    }
    b.box(4.1, 0.12, 1.9, 0, 2.55, 0, MAT_FN.fabricBanner(cloth), { rx: 0.22 });
    b.lantern(1.5, 2.1, 0.65, 0.7, 0);
  }

  // 2. Royal Warhorse Stables (`-24, +32`, shelter + water trough + hay bales)
  {
    const b = new StructBuilder(rng, pal, out, { x: -25.0, z: 32.0, yaw: 0.42, scale: 1, regionId });
    const wood = MAT_FN.woodPlank(pal.wood);
    const { wrapped, roofBucket } = makeRoofSplit(out);
    const sb = new StructBuilder(rng, pal, wrapped, { x: -25.0, y: 0, z: 32.0, yaw: 0.42, scale: 1, regionId });
    b.clearGrass(0, 0, 7.5);
    sb.box(8.8, 0.14, 5.4, 0, 0.07, 0, MAT_FN.stoneAshlar(pal.stone), { bucket: 'slab' });
    sb.deck(0, 0, 4.3, 2.6, 0.14, 0.14);
    sb.box(8.8, 3.0, 0.35, 0, 1.64, -2.5, wood);
    sb.wallCol(0, -2.5, 4.4, 0.25, 0, 'stable_back');
    for (const sx of [-4.2, 0, 4.2]) {
      sb.box(0.28, 3.0, 0.28, sx, 1.64, 2.4, wood);
      sb.wallCol(sx, 2.4, 0.22, 0.22, 0, 'stable_post');
    }
    sb.box(2.1, 0.65, 0.85, -2.2, 0.46, 2.8, wood); // water trough
    sb.wallCol(-2.2, 2.8, 1.1, 0.48, 0, 'trough');
    sb.box(1.4, 0.9, 1.1, 2.2, 0.59, -1.2, MAT_FN.fabricBanner([0.52, 0.42, 0.16])); // hay bale
    sb.gableRoof(9.2, 5.8, 3.14, 1.75, 0, 0, { bucket: 'roof' });
    addRoofZone(out, roofBucket, -25.0, 32.0, 4.2, 2.5, 0.42, 1);
  }

  // 3. Guardian Barracks & Training Courtyard (`-30, -28`, training dummies & weapon rack)
  {
    const b = new StructBuilder(rng, pal, out, { x: -30.0, z: -28.0, yaw: 0.55, scale: 1, regionId });
    const stone = MAT_FN.stoneAshlar(pal.stone);
    const wood = MAT_FN.woodPlank(pal.wood);
    b.clearGrass(0, 0, 8.5);
    b.box(9.6, 4.2, 0.75, 0, 2.1, -3.5, stone);
    b.wallCol(0, -3.5, 4.8, 0.45, 0, 'barracks_wall');
    b.banner(-2.8, 2.8, -3.05, 0.9, 2.2, 0);
    b.banner(2.8, 2.8, -3.05, 0.9, 2.2, 0);
    for (const dx of [-2.4, 0.2, 2.8]) {
      b.cyl(0.14, 0.14, 1.85, 6, dx, 0.92, 1.5, wood); // training dummy post
      b.box(1.2, 0.16, 0.16, dx, 1.48, 1.5, wood); // cross arms
      b.cyl(0.22, 0.20, 0.4, 6, dx, 1.92, 1.5, MAT_FN.fabricBanner([0.48, 0.40, 0.24]));
      b.wallCol(dx, 1.5, 0.35, 0.35, 0, 'dummy');
    }
  }

  // 4. Sanctuary Healer Chapel / Archive Shrine (`+20, -26`, open stone shrine beside Chronicler!)
  {
    const { wrapped, roofBucket } = makeRoofSplit(out);
    const b = new StructBuilder(rng, pal, wrapped, { x: 20.0, z: -26.0, yaw: -0.35, scale: 0.85, regionId });
    const stone = MAT_FN.stoneAshlar(pal.stone);
    b.clearGrass(0, 0, 7.5);
    b.box(9.0, 0.36, 9.0, 0, 0.18, 0, stone, { bucket: 'slab' });
    b.deck(0, 0, 4.2, 4.2, 0.36, 0.36);
    for (const sx of [-1, 1]) {
      b.box(0.85, 4.8, 8.0, sx * 4.0, 2.76, 0, stone);
      b.wallCol(sx * 4.0, 0, 0.5, 4.0, 0, 'archive_side');
      b.lancetWindow(sx * 4.46, 3.0, 0, 1.4, 2.6, Math.PI * 0.5, { glow: true, glassCol: pal.glow });
    }
    b.box(8.8, 5.2, 0.85, 0, 2.96, -4.0, stone);
    b.wallCol(0, -4.0, 4.4, 0.5, 0, 'archive_back');
    b.gableRoof(9.4, 8.8, 5.2, 2.5, 0, 0, { bucket: 'roof' });
    addRoofZone(out, roofBucket, 20.0, -26.0, 4.0, 4.0, -0.35, 0.85);
  }
}
