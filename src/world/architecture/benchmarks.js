import { range } from '../../core/rng.js';
import { TAU } from '../../core/math.js';
import { mul } from '../forest.js';
import { MAT_FN } from './archMaterials.js';
import { StructBuilder } from './archModules.js';
import { getPalette } from './archRegistry.js';

/**
 * Five Mandatory Benchmark Structures + Core Infrastructure (`src/world/architecture/benchmarks.js`).
 * Reconstructs genuine 3D navigable & enterable ASCII architecture matched directly to:
 *   1. Ancient Ruined Chapel (`ChatGPT Image Dec 7, 2026, 09_14_54 AM-1.png`)
 *   2. Medieval Blacksmith Workshop (`ChatGPT Image Dec 7, 2026, 09_14_55 AM-2.png`)
 *   3. Abandoned Medieval House (`ChatGPT Image Dec 7, 2026, 09_15_03 AM-6.png`)
 *   4. Fortified Gatehouse (`ChatGPT Image Dec 7, 2026, 09_14_58 AM-3.png`)
 *   5. Grand Gothic Castle (`Gothic Fortress of Emberlight.png`)
 *   + Ruined Watchtower (`09_15_00 AM-4.png`) & Ancient Gothic Stone Bridge (`09_15_02 AM-5.png`).
 */

function makeOutRoofSplit(out) {
  const roofBucket = [];
  const wrapped = { ...out, roofGeos: roofBucket };
  return { wrapped, roofBucket };
}

function registerRoofZone(out, roofGeos, cx, cz, hw, hd, yaw, scale = 1) {
  if (!out.physics || !roofGeos.length) return;
  out.roofBatches ??= [];
  const rec = { cx, cz, hw: hw * scale, hd: hd * scale, yaw, geos: roofGeos };
  out.roofBatches.push(rec);
}

/** 1. ANCIENT RUINED CHAPEL (`ChatGPT Image Dec 7, 2026, 09_14_54 AM-1.png`) */
export function buildAncientRuinedChapel(rng, x, z, yaw, scale, out, { regionId = 'wilds', lootId = 'wilds_chapel_chest', loreId = 'wilds_chapel_lore' } = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeOutRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneRuined(pal.stone, { moss: pal.moss + 0.14, H: 8 });
  const trim = MAT_FN.stoneAshlar(mul(pal.stone, 1.18), { moss: pal.moss * 0.6 });
  const wood = MAT_FN.woodPlank(pal.wood);

  b.clearGrass(0, 0, 9.5);

  // Raised Nave Flagstone Plinth + Walkable Deck + Front 3-Step Approach
  b.box(9.4, 0.42, 12.2, 0, 0.21, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 4.3, 5.7, 0.42, 0.42);
  b.stairRun(0, 6.75, 3.4, 1.35, 0.0, 0.42, 3, 0);

  // Side Nave Walls with Buttresses & Twin Shattered Stained-Glass Lancet Windows
  for (const sx of [-1, 1]) {
    const wx = sx * 4.2;
    b.box(0.68, 5.2, 11.4, wx, 0.42 + 2.6, 0, stone);
    b.wallCol(wx, 0, 0.48, 5.8, 0, 'chapel_wall');
    for (const bz of [-5.2, -1.8, 1.8, 5.2]) {
      b.buttress(wx + sx * 0.48, 0.42, bz, 5.6, 1.15, sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, { spire: Math.abs(bz) > 4.5 });
    }
    for (const wz of [-2.8, 2.2]) {
      b.lancetWindow(wx + sx * 0.36, 2.8, wz, 1.45, 3.0, Math.PI * 0.5, {
        glow: true,
        glassCol: wz > 0 ? [0.68, 0.32, 0.28] : [0.34, 0.56, 0.92],
        damaged: true,
      });
    }
  }

  // Rear Apse Wall (with Tall Triple Lancet Choir Window)
  b.box(8.8, 6.0, 0.72, 0, 0.42 + 3.0, -5.6, stone);
  b.wallCol(0, -5.6, 4.4, 0.50, 0, 'chapel_apse');
  b.lancetWindow(0, 3.4, -5.22, 1.9, 3.6, 0, { glow: true, glassCol: [0.46, 0.62, 0.96], damaged: true });

  // Front Gable Pediment + Open Pointed Gothic Portal + Flanking Twin Cruciform Relief Niches
  for (const sx of [-1, 1]) {
    b.box(2.55, 1.85, 0.75, sx * 3.05, 0.42 + 0.92, 5.55, stone);
    b.box(2.55, 3.35, 0.75, sx * 3.05, 0.42 + 3.52, 5.55, stone, { bucket: 'roof' });
    b.wallCol(sx * 3.05, 5.55, 1.32, 0.48, 0, 'chapel_front');
    // Flanking miniature cruciform shrines & lancet windows matching reference front elevation
    b.box(1.15, 2.1, 0.48, sx * 2.55, 1.48, 5.95, trim);
    b.box(0.16, 1.05, 0.14, sx * 2.55, 1.62, 6.22, trim);
    b.box(0.58, 0.14, 0.14, sx * 2.55, 1.82, 6.22, trim);
    b.lancetWindow(sx * 3.15, 3.35, 5.96, 1.25, 2.5, 0, { glow: true, glassCol: [0.76, 0.34, 0.26], damaged: true, bucket: 'roof' });
    // Corner gothic pinnacles + crosses
    b.box(0.56, 1.4, 0.56, sx * 4.35, 6.3, 5.55, trim, { bucket: 'roof' });
    b.cone(0.38, 1.25, 4, sx * 4.35, 7.6, 5.55, trim, { ry: Math.PI * 0.25, bucket: 'roof' });
  }
  b.gothicPortal(0, 0.42, 5.55, 2.85, 4.4, 0.85, 0, { doors: 'none', roseAbove: false });

  // Pediment Gable & Quatrefoil Medallion & Open Bell-Gable Belfry with Brass Bell & Cross (hides cleanly when inside!)
  b.box(6.4, 1.4, 0.68, 0, 5.8, 5.55, stone, { bucket: 'roof' });
  b.roseWheel(0, 6.0, 5.92, 0.62, 0, { glow: false, col: pal.stoneDark, bucket: 'roof' });
  for (const sx of [-1, 1]) {
    b.box(0.62, 2.6, 0.68, sx * 1.15, 7.75, 5.55, trim, { bucket: 'roof' });
  }
  b.box(3.1, 0.42, 0.72, 0, 9.15, 5.55, trim, { rz: 0.42, bucket: 'roof' });
  b.box(2.7, 0.42, 0.72, 0, 9.15, 5.55, trim, { rz: -0.42, bucket: 'roof' });
  b.box(1.9, 0.16, 0.18, 0, 8.35, 5.55, wood, { bucket: 'roof' });
  b.cyl(0.46, 0.24, 0.82, 8, 0, 7.82, 5.55, MAT_FN.metalTrim(pal.metal), { bucket: 'roof' });
  b.box(0.20, 1.15, 0.18, 0, 10.35, 5.55, trim, { bucket: 'roof' });
  b.box(0.68, 0.18, 0.18, 0, 10.52, 5.55, trim, { bucket: 'roof' });

  // Twisting Root-Vine Tendrils climbing the NW corner buttress
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    b.cyl(0.18 - t * 0.08, 0.12 - t * 0.05, 1.45, 5, -4.55 + Math.sin(t * 2.5) * 0.35, 0.7 + t * 4.4, 4.9 - t * 1.8, wood, { rz: 0.22 - t * 0.15, rx: 0.18 });
  }

  // Interior Furnishings (Stone Altar + Candelabra + 4 Rotten Pews + Relic Chest + Lore)
  b.box(2.4, 1.05, 1.15, 0, 0.42 + 0.52, -3.7, trim);
  b.wallCol(0, -3.7, 1.25, 0.62, 0, 'altar', { minY: 0, maxY: 2.5 });
  b.brazier(-1.55, 0.42, -3.85, 0.55);
  b.brazier(1.55, 0.42, -3.85, 0.55);
  for (const pz of [-1.2, 1.2]) {
    for (const sx of [-1, 1]) {
      b.box(1.85, 0.52, 0.62, sx * 2.05, 0.42 + 0.26, pz, wood);
    }
  }
  if (lootId) {
    b.chest(2.55, 0.42, -4.35, -0.5, {
      id: lootId,
      label: 'Open Chapel Reliquary Chest',
      echoes: 160,
      exp: 120,
      loreNote: 'Recovered an Ashen Reliquary from the Ruined Awakening Chapel.',
    });
  }
  if (loreId) {
    b.lorePlaque(-2.55, 0.42, -4.15, 0.42, {
      id: loreId,
      title: 'CHAPEL OF THE FIRST RINGING',
      text: 'The Eleventh Bell cracked when the System claimed the Keepers. Only an Awakened Wanderer may silence the hour.',
    });
  }

  // Half-Collapsed Slate Roof (`bucket: 'roof'` hides automatically when entering!)
  b.gableRoof(9.0, 11.4, 5.4, 3.2, 0, 0, { bucket: 'roof', ruinedCorner: true });
  registerRoofZone(out, roofBucket, x, z, 4.1, 5.4, yaw, scale);
}

/** 2. MEDIEVAL BLACKSMITH WORKSHOP (`ChatGPT Image Dec 7, 2026, 09_14_55 AM-2.png`) */
export function buildBlacksmithWorkshop(rng, x, z, yaw, scale, out, { regionId = 'refuge', lootId = 'refuge_smithy_chest' } = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeOutRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneAshlar(pal.stone, { moss: pal.moss * 0.5, H: 7 });
  const plaster = MAT_FN.plasterCracked(pal.plaster, pal.stoneDark);
  const wood = MAT_FN.woodPlank(pal.wood);
  const iron = MAT_FN.metalTrim([0.28, 0.28, 0.30]);

  b.clearGrass(0, 0, 10.5);

  // Continuous Stone Apron Floor (`y = 0.16` walkable)
  b.box(13.2, 0.18, 8.2, 0.4, 0.09, 0.2, stone, { bucket: 'slab' });
  b.deck(0.4, 0.2, 6.4, 3.9, 0.18, 0.18);

  // LEFT CLOSED WORKSHOP BAY (`x: -5.4 -> -0.2`, arched heavy oak double gate + half-timber gable)
  b.box(5.2, 3.2, 6.6, -2.8, 1.78, -0.2, stone);
  b.box(5.4, 2.5, 6.8, -2.8, 4.6, -0.2, plaster); // slight jetty overhang
  // Half-timber oak framing ribs & cross-braces
  for (const tx of [-5.4, -2.8, -0.2]) {
    b.box(0.24, 2.6, 6.95, tx, 4.6, -0.2, wood);
  }
  b.box(5.5, 0.24, 0.22, -2.8, 3.4, 3.15, wood);
  b.box(2.4, 0.18, 0.18, -3.9, 4.5, 3.18, wood, { rz: 0.72 });
  b.box(2.4, 0.18, 0.18, -1.7, 4.5, 3.18, wood, { rz: -0.72 });
  // Arched Double Studded Workshop Door & Hanging Iron Anvil Shop Sign
  b.gothicPortal(-2.8, 0.18, 3.15, 2.2, 2.8, 0.36, 0, { doors: 'closed' });
  b.box(1.55, 0.12, 0.12, -5.85, 3.15, 2.85, iron); // iron sign arm
  b.box(0.65, 0.42, 0.26, -6.2, 2.45, 2.85, iron);  // hanging 3D anvil sign silhouette
  b.lantern(-0.55, 2.65, 3.45, 1.15, 1);
  // Lit upper diamond dormer window with open timber shutters
  b.lancetWindow(-2.8, 4.75, 3.24, 1.15, 1.25, 0, { glow: true, glassCol: pal.glow });
  b.wallCol(-2.8, -0.2, 2.65, 3.4, 0, 'smithy_shop');

  // CENTER/EAST OPEN-AIR FORGE PAVILION (`x: -0.2 -> +5.2`) with timber posts, knee braces & tall stone chimney
  b.box(5.6, 5.4, 0.75, 2.6, 2.88, -3.2, stone); // back hearth stone wall
  b.wallCol(2.6, -3.2, 2.8, 0.5, 0, 'smithy_backwall');
  // Tall tapered masonry chimney at NE corner
  b.box(1.9, 9.4, 1.9, 4.6, 4.8, -2.4, stone);
  b.box(2.25, 0.45, 2.25, 4.6, 9.6, -2.4, stone);
  // Front heavy timber posts on stone plinths + top header beam + diagonal knee braces
  for (const px of [0.1, 4.9]) {
    b.box(0.56, 0.65, 0.56, px, 0.5, 2.85, stone);
    b.box(0.36, 3.5, 0.36, px, 2.55, 2.85, wood);
    b.box(1.25, 0.20, 0.20, px + (px < 2.5 ? 0.55 : -0.55), 3.65, 2.85, wood, { rz: px < 2.5 ? 0.72 : -0.72 });
    b.wallCol(px, 2.85, 0.36, 0.36, 0, 'smithy_post');
  }
  b.box(5.4, 0.36, 0.36, 2.5, 4.2, 2.85, wood);

  // Brick & Stone Forge Furnace Hearth + Iron Exhaust Hood + Glowing Coals inside Porch!
  b.box(2.8, 1.1, 1.65, 3.4, 0.72, -2.1, stone);
  b.box(1.7, 0.45, 1.1, 3.4, 1.32, -2.0, MAT_FN.crystalGlass([1.4, 0.52, 0.08], { k: 1.3 }), { bucket: 'glow' });
  b.cone(1.55, 2.1, 4, 3.4, 3.15, -2.1, iron, { ry: Math.PI * 0.25 });

  // Heavy Anvil on Sawed Oak Stump + Quench Tub (`z = +0.55`)
  b.cyl(0.58, 0.52, 0.76, 8, 2.0, 0.56, 0.2, wood);
  b.box(0.98, 0.38, 0.44, 2.0, 1.12, 0.2, iron);
  b.cyl(0.45, 0.48, 0.72, 8, 3.55, 0.54, 0.85, wood); // quenching barrel
  b.wallCol(2.0, 0.2, 0.65, 0.55, 0, 'smithy_anvil', { minY: 0, maxY: 2.2 });
  b.interactable({
    id: `${regionId}_blacksmith_anvil`,
    kind: 'anvil',
    lx: 2.0, ly: 0.18, lz: 1.45,
    label: 'Temper Weapon at Forge Anvil',
  });

  // FAR-RIGHT FIREWOOD & GRINDSTONE LEAN-TO SHED (`x: +5.2 -> +7.6`)
  b.box(2.5, 0.22, 4.6, 6.4, 2.65, -0.4, MAT_FN.roofTile(pal.roof), { rz: -0.35, bucket: 'roof' });
  b.box(0.24, 2.4, 0.24, 7.45, 1.38, 1.65, wood);
  b.box(0.24, 2.4, 0.24, 7.45, 1.38, -2.35, wood);
  for (let row = 0; row < 3; row++) {
    b.cyl(0.18, 0.18, 1.25, 6, 5.95, 0.42 + row * 0.34, -0.45, wood, { ry: Math.PI * 0.5 });
  }
  b.cyl(0.56, 0.56, 0.22, 10, 6.55, 1.05, 0.9, stone, { rz: Math.PI * 0.5 }); // grindstone wheel
  b.wallCol(6.4, -0.4, 1.25, 2.1, 0, 'smithy_lean');

  // Spanning Main Gable Roof over Shop + Forge Porch (`roofBucket` hides inside!)
  b.gableRoof(10.8, 7.2, 4.9, 2.9, -0.1, -0.2, { bucket: 'roof' });
  registerRoofZone(out, roofBucket, x, z, 6.2, 3.6, yaw, scale);
  void lootId;
}

/** 3. ABANDONED MEDIEVAL HOUSE (`ChatGPT Image Dec 7, 2026, 09_15_03 AM-6.png`) */
export function buildAbandonedHouse(rng, x, z, yaw, scale, out, { regionId = 'wilds', lootId = null, ruined = true } = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeOutRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneRuined(pal.stone, { moss: pal.moss + 0.12, H: 6 });
  const plaster = MAT_FN.plasterCracked(pal.plaster, pal.stoneDark);
  const wood = MAT_FN.woodPlank(pal.wood);
  const redShutter = MAT_FN.woodPlank([0.34, 0.10, 0.09], { rotGrain: true });

  b.clearGrass(0, 0, 7.2);

  // Raised Stone Plinth + Interior Timber Floor (`y = 0.45`) + Front 3-Step Approach (`z = 3.65 -> 4.95`)
  b.box(8.4, 0.45, 7.2, 0, 0.225, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 3.9, 3.4, 0.45, 0.45);
  b.stairRun(-1.8, 4.3, 2.2, 1.35, 0.0, 0.45, 3, 0);

  // Front Gabled Covered Porch (Open Doorway at lx = -1.8, lz = 3.45!)
  for (const sx of [-1, 1]) {
    b.box(0.26, 2.6, 0.26, -1.8 + sx * 1.15, 1.75, 4.15, wood);
  }
  b.box(2.7, 0.18, 1.65, -1.8, 3.05, 4.0, MAT_FN.roofTile(pal.roof), { rx: 0.28, bucket: 'roof' });
  b.lantern(-2.95, 2.45, 4.25, 0.85, 0);

  // Perimeter Walls (Leaving Wide Doorway Open at Front `lx: -2.7 .. -0.9`, Collapsed NE Wing when `ruined`)
  // West Wall (`lx = -4.0`) + Upper Half-Timber Bay
  b.box(0.55, 2.8, 6.8, -4.0, 1.85, 0, stone);
  b.box(0.48, 2.5, 6.8, -4.0, 4.45, 0, plaster);
  b.wallCol(-4.0, 0, 0.40, 3.5, 0, 'house_west');
  // South/Front Wall Left & Right of Doorway (`lx = -1.8` open!) — upper walls fold into 'roof' for clear interior view
  b.box(1.5, 2.2, 0.52, -3.45, 1.55, 3.35, stone);
  b.box(1.5, 3.0, 0.52, -3.45, 4.15, 3.35, plaster, { bucket: 'roof' });
  b.wallCol(-3.45, 3.35, 0.78, 0.35, 0, 'house_front_l');
  b.box(4.7, 2.2, 0.52, 1.55, 1.55, 3.35, stone);
  if (!ruined) {
    b.box(4.7, 3.0, 0.52, 1.55, 4.15, 3.35, plaster, { bucket: 'roof' });
  } else {
    b.box(2.6, 3.0, 0.52, 0.45, 4.15, 3.35, plaster, { bucket: 'roof' });
  }
  b.wallCol(1.55, 3.35, 2.4, 0.35, 0, 'house_front_r');
  // Door Frame + Ajar Weathered Red Door
  b.gothicPortal(-1.8, 0.45, 3.35, 1.75, 2.65, 0.52, 0, { doors: 'ajar' });

  // Red Shuttered Diamond-Pane Windows (Upper Front Left in 'roof', Ground Front Right)
  for (const [wx, wy, up] of [[-1.95, 4.4, true], [1.75, 1.95, false]]) {
    const bk = up ? 'roof' : 'ext';
    b.lancetWindow(wx, wy, 3.62, 1.15, 1.35, 0, { glow: false, bucket: bk });
    b.box(0.44, 1.35, 0.10, wx - 0.85, wy, 3.66, redShutter, { bucket: bk });
    b.box(0.44, 1.35, 0.10, wx + 0.85, wy, 3.66, redShutter, { bucket: bk });
  }

  // Rear & East Walls (Partial Collapsed East Corner exposing Joists & Rubble!)
  const eastH = ruined ? 1.85 : 5.2;
  b.box(0.55, eastH, 6.8, 4.0, 0.45 + eastH * 0.5, 0, stone);
  b.wallCol(4.0, 0, 0.40, 3.5, 0, 'house_east');
  b.box(8.0, ruined ? 3.2 : 5.2, 0.55, 0, 0.45 + (ruined ? 1.6 : 2.6), -3.35, stone);
  b.wallCol(0, -3.35, 4.1, 0.40, 0, 'house_back');

  // Stone Chimney Stack (`lx = 0.2, lz = -3.1`) + Collapsed Fallen Rubble on East Corner
  b.box(1.35, 8.2, 1.25, -0.4, 4.55, -2.85, stone);
  if (ruined) {
    for (let k = 0; k < 5; k++) {
      b.box(range(rng, 0.65, 1.1), range(rng, 0.35, 0.65), range(rng, 0.55, 1.0), 3.4 + range(rng, -0.9, 1.1), 0.72 + k * 0.15, 1.6 + range(rng, -2.2, 1.5), stone, { ry: range(rng, 0, TAU), rz: range(rng, -0.3, 0.3) });
    }
    b.box(3.4, 0.18, 0.22, 2.2, 3.5, 0.5, wood, { rz: -0.48, ry: 0.25 });
  }

  // Interior Fireplace + Table + Optional Chest
  b.box(1.8, 1.35, 0.95, -0.4, 1.12, -2.55, stone);
  b.box(1.5, 0.76, 0.9, 1.4, 0.82, 0.2, wood);
  if (lootId) {
    b.chest(2.6, 0.45, -1.8, -0.6, {
      id: lootId,
      label: 'Loot Ransacked House Chest',
      echoes: 85,
      exp: 60,
    });
  }

  // Mossy Pitched Roof (splits open over collapsed east wing when `ruined: true`)
  b.gableRoof(8.2, 7.0, 5.4, 2.75, 0, 0, { bucket: 'roof', ruinedCorner: ruined });
  registerRoofZone(out, roofBucket, x, z, 3.85, 3.25, yaw, scale);
}

/** 4. FORTIFIED GATEHOUSE (`ChatGPT Image Dec 7, 2026, 09_14_58 AM-3.png`) */
export function buildFortifiedGatehouse(rng, x, z, yaw, scale, out, {
  regionId = 'refuge',
  gateId = null,
  locked = false,
  leverSide = 1, // +1: lever at -Z interior, -1: +Z exterior
} = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneAshlar(pal.stone, { moss: pal.moss * 0.5, H: 11 });
  const trim = MAT_FN.stoneAshlar(mul(pal.stone, 1.16), { H: 11 });
  const wood = MAT_FN.woodPlank(pal.wood);

  b.clearGrass(0, 0, 12);

  // Broad Gate Road Cobble Apron (`walkable` through wide 4.8m carriage archway)
  b.box(14.5, 0.14, 9.6, 0, 0.07, 0, stone, { bucket: 'slab' });
  b.deck(0, 0, 3.0, 4.8, 0.14, 0.14);

  // Twin Octagonal Flanking Bastion Gate Towers (`lx = -5.4, +5.4`) with Arrow Slits & Red Sunburst Banners
  for (const sx of [-1, 1]) {
    b.tower(sx * 5.4, 0, 0, 2.75, 11.2, { sides: 8, spire: false, slits: 3, banner: true });
  }

  // Central Bridging Arch Curtain (`W = 6.6m, Passage W = 4.6m clear under y=5.2m!`)
  b.box(7.2, 4.0, 5.4, 0, 7.2, 0, stone);
  b.gothicPortal(0, 0.14, 2.45, 4.6, 5.2, 0.95, 0, {
    portcullis: true,
    doors: locked ? 'closed' : 'open',
    gateId: locked ? gateId : null,
  });
  b.gothicPortal(0, 0.14, -2.45, 4.6, 5.2, 0.95, 0, {
    portcullis: true,
    doors: 'none',
  });

  // Twin Wall Braziers flanking front archway + Arrow Slits + Covered Timber Hoarding Gallery + Merlons
  b.brazier(-3.15, 0.14, 3.1, 0.92);
  b.brazier(3.15, 0.14, 3.1, 0.92);
  b.banner(-3.15, 5.5, 2.86, 1.05, 3.0, 0);
  b.banner(3.15, 5.5, 2.86, 1.05, 3.0, 0);

  // Projecting Covered Timber Hoarding Gallery spanning across upper curtain (`y = 8.4 -> 10.2`)
  b.box(7.6, 1.55, 0.85, 0, 8.65, 2.95, wood);
  b.box(7.8, 0.25, 1.55, 0, 9.55, 3.05, MAT_FN.roofTile(pal.roof), { rx: 0.42 });
  for (let i = -3; i <= 3; i++) {
    b.box(0.55, 0.85, 0.55, i * 1.05, 9.65, -2.4, trim); // rear crenels
    b.box(0.55, 0.85, 0.55, i * 1.05, 9.65, 2.4, trim);  // front crenels
  }

  // Optional Locked Shortcut Lever positioned safely behind the gate (`-Z`)
  if (gateId) {
    const lx = 2.1;
    const lz = leverSide > 0 ? -4.2 : 4.2;
    b.box(0.45, 1.15, 0.45, lx, 0.58, lz, stone);
    b.box(0.12, 0.85, 0.12, lx, 1.35, lz, MAT_FN.metalTrim(pal.metal), { rz: 0.35 });
    b.interactable({
      id: `${gateId}_lever`,
      gateId,
      kind: 'gateLever',
      lx, ly: 0.14, lz,
      label: 'Pull Iron Portcullis Lever (Unlock Shortcut)',
    });
  }
}

/** 5. GRAND GOTHIC CASTLE (`Gothic Fortress of Emberlight.png`) */
export function buildGrandGothicCastle(rng, x, z, yaw, scale, out, { regionId = 'cinderwood', lootId = 'cinder_castle_chest', loreId = 'cinder_castle_lore' } = {}) {
  const pal = getPalette(regionId);
  const { wrapped, roofBucket } = makeOutRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneAshlar(pal.stone, { moss: pal.moss * 0.4, H: 18 });
  const dark = MAT_FN.stoneAshlar(pal.stoneDark, { H: 18 });
  const crimson = MAT_FN.roofTile(pal.roof, { moss: pal.moss * 0.3 });

  b.clearGrass(0, 0, 26);

  // Monumental Stepped Castle Terrace (`W=32, D=36, y=1.4m` walkable Bailey) + Grand Approach Stair (`z=18..25`)
  b.box(32, 1.4, 36, 0, 0.7, 0, dark, { bucket: 'slab' });
  b.deck(0, 0, 15.2, 17.2, 1.4, 1.4);
  b.stairRun(0, 21.2, 6.2, 6.4, 0.0, 1.4, 10, 0, { braziers: true });

  // Outer Barbican Gatehouse at Front (`z = 16.5`, open carriage arch into Castle Forecourt!)
  for (const sx of [-1, 1]) {
    b.tower(sx * 5.2, 1.4, 16.5, 2.65, 11.8, { sides: 8, spire: false, slits: 3, banner: true });
    // Perched Winged Stone Gargoyle Guardian atop each Barbican Tower!
    b.box(0.85, 1.1, 0.95, sx * 4.5, 14.2, 17.5, dark);
    b.box(1.9, 0.85, 0.18, sx * 4.5, 14.6, 17.0, dark, { rx: 0.25 }); // spread wings silhouette
  }
  b.box(6.6, 4.2, 3.8, 0, 8.6, 16.5, stone);
  b.gothicPortal(0, 1.4, 16.5, 4.6, 5.2, 3.8, 0, { portcullis: true, doors: 'open' });

  // Outer Crenellated Curtain Walls + Hex Corner Bastions + Ivy Framing the Bailey Forecourt
  for (const sx of [-1, 1]) {
    // Front curtain linking barbican to corner bastion
    b.box(9.0, 8.2, 1.65, sx * 10.8, 1.4 + 4.1, 16.5, stone);
    b.wallCol(sx * 10.8, 16.5, 4.6, 0.95, 0, 'castle_front_wall');
    b.banner(sx * 10.2, 6.4, 17.5, 1.25, 3.6, 0);
    // Corner Front Bastion + Mid Wall Bastions + Side Curtain Walls
    b.tower(sx * 15.6, 1.4, 16.5, 2.7, 11.4, { sides: 6, spire: true, slits: 2 });
    b.box(1.65, 8.8, 30.0, sx * 15.6, 1.4 + 4.4, 1.0, stone);
    b.wallCol(sx * 15.6, 1.0, 0.95, 15.0, 0, 'castle_side_wall');
    b.tower(sx * 15.6, 1.4, 0.0, 2.6, 12.6, { sides: 6, spire: true, slits: 2 });
    b.tower(sx * 15.6, 1.4, -14.5, 2.9, 14.2, { sides: 6, spire: true, slits: 2 });
    b.banner(sx * 16.6, 6.8, 7.5, 1.25, 3.6, sx * Math.PI * 0.5);
  }
  // Rear curtain connecting back bastions
  b.box(29.0, 9.5, 1.85, 0, 1.4 + 4.75, -14.5, stone);
  b.wallCol(0, -14.5, 14.5, 1.1, 0, 'castle_back_wall');

  // Monumental Soaring Gothic Cathedral Keep Rising Behind Forecourt (`z = -5.5`)
  const keepZ = -5.5;
  const keepFloorY = 1.4;
  // Enterable Nave Walls (`W=12.4, D=16.5, H=16.0`) with Open Grand Portal facing South Courtyard (`z = +2.8`)
  for (const sx of [-1, 1]) {
    b.box(1.1, 16.0, 16.5, sx * 6.2, keepFloorY + 8.0, keepZ, stone);
    b.wallCol(sx * 6.2, keepZ, 0.72, 8.2, 0, 'keep_wall');
    // Flying Buttresses bracing upper Nave Clerestory + Twin Cluster Needle Spires!
    for (const bz of [-11.5, -6.5, -1.5]) {
      b.buttress(sx * 8.4, keepFloorY, bz, 13.5, 2.4, sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, { flyingToY: 16.5, spire: true });
    }
    // Tall Glowing Ember-Crimson Clerestory Stained-Glass Lancets
    for (const wz of [-8.8, -5.5, -2.2]) {
      b.lancetWindow(sx * 6.78, keepFloorY + 9.8, wz, 1.85, 5.2, Math.PI * 0.5, { glow: true, glassCol: pal.glass });
    }
    // Flanking Front Keep Octagonal Needle Towers
    b.tower(sx * 6.6, keepFloorY, keepZ + 8.2, 2.35, 21.0, { sides: 8, spire: true, slits: 3 });
  }
  // Keep Rear & Front Nave Portal
  b.box(13.2, 18.0, 1.2, 0, keepFloorY + 9.0, keepZ - 8.2, stone);
  b.wallCol(0, keepZ - 8.2, 6.6, 0.75, 0, 'keep_rear');
  b.lancetWindow(0, keepFloorY + 12.2, keepZ - 7.55, 3.6, 7.6, 0, { glow: true, glassCol: pal.glass });

  // Lower South Keep jambs stay solid; upper Keep South facade & transom hide inside 'roof' on entry!
  b.box(4.2, 2.8, 1.2, -4.4, keepFloorY + 1.4, keepZ + 8.2, stone);
  b.box(4.2, 2.8, 1.2, 4.4, keepFloorY + 1.4, keepZ + 8.2, stone);
  b.box(4.2, 13.7, 1.2, -4.4, keepFloorY + 9.65, keepZ + 8.2, stone, { bucket: 'roof' });
  b.box(4.2, 13.7, 1.2, 4.4, keepFloorY + 9.65, keepZ + 8.2, stone, { bucket: 'roof' });
  b.box(5.4, 9.8, 1.2, 0, keepFloorY + 12.0, keepZ + 8.2, stone, { bucket: 'roof' });
  b.gothicPortal(0, keepFloorY, keepZ + 8.2, 4.4, 6.2, 1.25, 0, { portcullis: false, doors: 'open' });
  b.lancetWindow(0, keepFloorY + 12.8, keepZ + 8.85, 3.4, 6.4, 0, { glow: true, glassCol: pal.glass, bucket: 'roof' });

  // Central Crossing Tower + Crimson Slate Stepped Keep Roof (`roofBucket` hides when entering Inner Keep!)
  b.gableRoof(13.0, 16.6, keepFloorY + 16.0, 4.8, 0, keepZ, { bucket: 'roof', col: crimson });
  b.tower(0, keepFloorY + 17.5, keepZ - 1.5, 3.1, 8.8, { sides: 8, spire: true, col: pal.stoneDark, bucket: 'roof' });
  const [kWx, , kWz] = b.toWorld(0, 0, keepZ);
  registerRoofZone(out, roofBucket, kWx, kWz, 6.4, 8.8, yaw, scale);

  // Interior Royal Altar + Guardian Chest + Castle Inscription inside Keep Nave!
  b.box(3.2, 1.25, 1.4, 0, 1.4 + 0.62, keepZ - 5.2, dark);
  b.brazier(-2.2, 1.4, keepZ - 4.8, 0.85);
  b.brazier(2.2, 1.4, keepZ - 4.8, 0.85);
  if (lootId) {
    b.chest(0, 1.4, keepZ - 3.6, 0, {
      id: lootId,
      label: 'Open Citadel Vault Chest',
      echoes: 340,
      exp: 220,
      flaskBonus: 1,
      loreNote: 'Recovered a Cinderwyrm Warden Vault Chest (+1 Max Healing Flask & 340 Echoes).',
    });
  }
  if (loreId) {
    b.lorePlaque(3.4, 1.4, keepZ + 4.2, -0.5, {
      id: loreId,
      title: 'EDICT OF THE EMBERLIGHT CITADEL',
      text: 'Before Vaelgrim scorched the timberlands, knights of the Sunburst stood vigil over the western keep.',
    });
  }
}

/** 6. RUINED WATCHTOWER (`ChatGPT Image Dec 7, 2026, 09_15_00 AM-4.png`) */
export function buildRuinedWatchtower(rng, x, z, yaw, scale, out, { regionId = 'wilds', lootId = null } = {}) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneRuined(pal.stone, { moss: pal.moss + 0.16, H: 14 });
  b.clearGrass(0, 0, 7.5);

  // Craggy rocky hill plinth (`y = 1.6m` platform) + Stepped Stone Approach Stair
  b.cyl(5.8, 4.4, 1.6, 7, 0, 0.8, 0, stone);
  b.deck(0, 0, 3.6, 3.6, 1.6, 1.6);
  b.stairRun(0, 5.1, 2.4, 3.4, 0.0, 1.6, 7, 0);

  // Hollow Walkable Watchtower Drum? Keep battered cylindrical tower + arched portal niche & chest on porch
  b.tower(0, 1.6, -0.4, 3.1, 13.0, { sides: 8, ruined: true, hoarding: true, slits: 3 });
  b.gothicPortal(0, 1.6, 2.55, 1.9, 3.2, 0.85, 0, { doors: 'none' });
  if (lootId) {
    b.chest(0, 1.6, 1.45, 0, {
      id: lootId,
      label: 'Search Watchtower Cache',
      echoes: 110,
      exp: 80,
    });
  }
}

/** 7. ANCIENT GOTHIC STONE BRIDGE (`ChatGPT Image Dec 7, 2026, 09_15_02 AM-5.png`) */
export function buildAncientGothicBridge(rng, spec, out) {
  const { x, z, yaw = 0, len = 24, wid = 6.2, kind = 'stone', regionId = 'refuge' } = spec;
  const pal = getPalette(regionId);
  const isTimber = kind === 'timber';
  const isLava = kind === 'stone_lava';
  const col = isTimber ? pal.wood : isLava ? [0.10, 0.08, 0.09] : pal.stone;
  const trimCol = isLava ? [0.46, 0.18, 0.10] : mul(col, 1.18);

  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale: 1, regionId });
  const stoneM = isTimber ? MAT_FN.woodPlank(col) : MAT_FN.stoneRuined(col, { moss: isLava ? 0 : 0.34, H: 6 });
  const trimM = MAT_FN.stoneAshlar(trimCol, { moss: isLava ? 0 : 0.14 });

  const archH = Math.min(2.6, Math.max(1.2, len * 0.08));
  const halfL = len * 0.5;
  const halfW = wid * 0.5;

  // Walkable Arched Parabolic Bridge Deck (`groundHeightAt` raises player & warhorse smoothly across arch!)
  b.deck(0, 0, halfW - 0.1, halfL + 1.0, 0, 0, { archH, margin: 0.35 });

  // Segmented Arched Roadway Deck + Spandrels + Molded Stringcourse Cornice
  const segs = Math.max(8, Math.ceil(len / 2.4));
  const segL = len / segs;
  for (let i = 0; i < segs; i++) {
    const lz = -halfL + (i + 0.5) * segL;
    const u = lz / Math.max(1, halfL);
    const ySurf = archH * (1 - u * u);
    const slope = Math.atan2(-2 * archH * u, halfL);
    b.box(wid, 0.44, segL + 0.22, 0, ySurf - 0.18, lz, stoneM, { rx: -slope, bucket: 'slab' });
    b.box(wid + 0.45, 0.28, segL + 0.20, 0, ySurf - 0.04, lz, trimM, { rx: -slope });
  }

  // Pierced Gothic Arcade Parapet Railings & Solid Side Wall Colliders
  const railSegs = Math.max(4, Math.floor(len / 3.0));
  const rStep = len / railSegs;
  for (const sx of [-1, 1]) {
    const px = sx * (halfW + 0.24);
    b.wallCol(px, 0, 0.32, halfL, 0, 'bridge_rail', { minY: -1, maxY: archH + 3.0 });
    for (let i = 0; i <= railSegs; i++) {
      const lz = -halfL + i * rStep;
      const u = lz / Math.max(1, halfL);
      const yBase = archH * (1 - u * u);
      const isMainPier = i === 0 || i === railSegs || i === Math.floor(railSegs / 2);
      // Coping Pier Post
      b.box(0.56, isMainPier ? 1.45 : 1.05, 0.56, px, yBase + (isMainPier ? 0.72 : 0.52), lz, trimM);
      if (isMainPier && i === Math.floor(railSegs / 2)) {
        b.lantern(px, yBase + 1.65, lz, 0.9, 0);
      }
      // Arcade Balustrade Span between piers
      if (i < railSegs) {
        const midZ = lz + rStep * 0.5;
        const mu = midZ / Math.max(1, halfL);
        const midY = archH * (1 - mu * mu);
        b.box(0.28, 0.22, rStep, px, midY + 0.88, midZ, trimM);
        for (const q of [-0.25, 0.25]) {
          b.box(0.22, 0.68, 0.22, px, midY + 0.45, midZ + q * rStep, stoneM);
        }
      }
    }
  }

  // Stepped Triangular Cutwater Masonry Piers & Pointed Arch Vault Ribs down into river bed!
  const spans = len >= 22 ? 3 : 2;
  for (let p = 0; p <= spans; p++) {
    const lz = -halfL + (p / spans) * len;
    const u = lz / Math.max(1, halfL);
    const topY = archH * (1 - u * u);
    const pierH = topY + 3.4;
    b.box(wid + 1.1, pierH, 1.75, 0, topY - pierH * 0.5, lz, stoneM);
    // Triangular Cutwater Buttresses projecting laterally on both sides of the river piers
    for (const sx of [-1, 1]) {
      b.cone(1.15, pierH * 0.78, 4, sx * (halfW + 0.85), topY - pierH * 0.55, lz, trimM, { ry: Math.PI * 0.25 });
    }
  }
  // Curved Under-Arch Masonry Voussoirs under each span
  const spanL = len / spans;
  for (let s = 0; s < spans; s++) {
    const cz = -halfL + (s + 0.5) * spanL;
    for (let k = -2; k <= 2; k++) {
      const f = k / 2.2;
      const vz = cz + f * (spanL * 0.42);
      const u = vz / Math.max(1, halfL);
      const deckY = archH * (1 - u * u);
      const drop = Math.abs(f) * 1.35;
      b.box(wid - 0.15, 0.48, spanL * 0.24, 0, deckY - 0.65 - drop, vz, trimM, { rx: f * 0.55 });
    }
  }
}
