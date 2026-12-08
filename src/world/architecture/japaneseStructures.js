import * as THREE from 'three';
import { prep } from '../forest.js';
import { MAT_FN } from './archMaterials.js';
import { StructBuilder, makeRoofSplit, registerRoofZone } from './archModules.js';
import { getPalette } from './archRegistry.js';

/**
 * 20 Modular Japanese Architecture & Courtyard Assets (`src/world/architecture/japaneseStructures.js`).
 * Compatible with Open World Creator, Testing Sandbox (`assetRegistry` / `assetFactory`),
 * OBB wall physics, walkable decks/bridges/ramps, interior roof cutaways, and dynamic wind cloth banners.
 */

const PAL_JP = Object.freeze({
  timber: [0.16, 0.10, 0.06],
  timberDark: [0.10, 0.06, 0.04],
  lacquer: [0.56, 0.11, 0.09],
  plaster: [0.76, 0.72, 0.65],
  plasterAged: [0.58, 0.54, 0.48],
  roofTile: [0.09, 0.10, 0.12],
  roofRidge: [0.15, 0.16, 0.19],
  stone: [0.22, 0.23, 0.24],
  stoneDark: [0.13, 0.14, 0.15],
  metal: [0.76, 0.58, 0.24],
  iron: [0.18, 0.19, 0.21],
  shojiGlow: [1.35, 0.92, 0.46],
  lanternGlow: [1.55, 1.05, 0.48],
  bannerCrimson: [0.64, 0.12, 0.11],
  bannerAzure: [0.22, 0.46, 0.72],
  bannerIvory: [0.74, 0.70, 0.62],
  bamboo: [0.34, 0.38, 0.18],
});

function jpMats(pal) {
  const moss = pal?.moss ?? 0.16;
  return {
    wood: MAT_FN.woodPlank(PAL_JP.timber, { rotGrain: true }),
    woodH: MAT_FN.woodPlank(PAL_JP.timber, { rotGrain: false }),
    woodDark: MAT_FN.woodPlank(PAL_JP.timberDark, { rotGrain: false }),
    lacquer: MAT_FN.woodPlank(PAL_JP.lacquer, { rotGrain: true }),
    plaster: MAT_FN.plasterCracked(PAL_JP.plaster, PAL_JP.stone),
    stone: MAT_FN.stoneAshlar(PAL_JP.stone, { moss }),
    stoneDark: MAT_FN.stoneAshlar(PAL_JP.stoneDark, { moss: moss * 0.5 }),
    stoneFloor: MAT_FN.stoneAshlar(PAL_JP.stoneDark, { moss: moss * 0.4 }),
    roof: MAT_FN.roofTile(PAL_JP.roofTile, { moss: moss * 0.65 }),
    ridge: MAT_FN.roofTile(PAL_JP.roofRidge, { k: 1.1, moss: 0 }),
    gold: MAT_FN.metalTrim(PAL_JP.metal),
    iron: MAT_FN.metalTrim(PAL_JP.iron),
    shoji: MAT_FN.crystalGlass(PAL_JP.shojiGlow, { k: 1.05 }),
    lantern: MAT_FN.crystalGlass(PAL_JP.lanternGlow, { k: 1.15 }),
    bamboo: MAT_FN.woodPlank(PAL_JP.bamboo, { rotGrain: true }),
    bannerRed: MAT_FN.fabricBanner(PAL_JP.bannerCrimson),
    bannerBlue: MAT_FN.fabricBanner(PAL_JP.bannerAzure),
    bannerCream: MAT_FN.fabricBanner(PAL_JP.bannerIvory),
  };
}

/**
 * Curved multi-segment Japanese Kawara tiled roof with upturned eaves, repeating cylindrical tile ribs,
 * prominent munegawara ridge beam, golden onigawara/chigi accents, and clean interior cutaway support.
 */
function buildKawaraRoof(b, m, { cx = 0, baseY = 3.2, cz = 0, w = 8.0, d = 6.4, rise = 2.0, tiers = 1, curveLift = 0.34 } = {}) {
  for (let t = 0; t < tiers; t++) {
    const s = 1 - t * 0.24;
    const tw = w * s;
    const td = d * s;
    const tr = rise * (1 - t * 0.16);
    const ty = baseY + t * (rise * 0.85 + 0.72);
    const steps = 4;

    // Two pitched curved slopes (front/back in Z) with upturned eave outer ring
    for (const side of [-1, 1]) {
      for (let k = 0; k < steps; k++) {
        const u0 = k / steps;
        const u1 = (k + 1) / steps;
        const uM = (u0 + u1) * 0.5;
        // Concave sori curve: steeper near ridge, swooping flatter & upturned at eave
        const y0 = tr * Math.pow(1 - u0, 1.48) + curveLift * Math.pow(u0, 2.2);
        const y1 = tr * Math.pow(1 - u1, 1.48) + curveLift * Math.pow(u1, 2.2);
        const segD = (td * 0.5) / steps;
        const ang = Math.atan2(y0 - y1, segD);
        const segLen = Math.hypot(segD, y0 - y1) * 1.08;
        const spanW = tw * (1 + uM * 0.08);
        b.box(spanW, 0.16, segLen, cx, ty + (y0 + y1) * 0.5, cz + side * (uM * td * 0.5), m.roof, {
          rx: side * ang,
          bucket: 'roof',
        });
      }

      // Upturned side-eave flaring tip & corner swept horn (hanegi)
      b.box(tw * 1.12, 0.11, 0.42, cx, ty + curveLift * 1.05, cz + side * (td * 0.52), m.ridge, {
        rx: -side * 0.18,
        bucket: 'roof',
      });
      for (const sx of [-1, 1]) {
        b.box(0.55, 0.14, 0.62, cx + sx * (tw * 0.52), ty + curveLift * 1.28, cz + side * (td * 0.51), m.ridge, {
          rx: -side * 0.24,
          rz: -sx * 0.26,
          bucket: 'roof',
        });
      }

      // Repeating kawara vertical tile ribs across the slope
      const ribCount = Math.max(5, Math.min(13, Math.floor(tw / 0.72)));
      for (let r = 0; r < ribCount; r++) {
        const rx = cx + ((r / Math.max(1, ribCount - 1)) - 0.5) * tw * 0.94;
        const ribLen = Math.hypot(td * 0.48, tr);
        const ribPitch = Math.atan2(tr, td * 0.48);
        b.box(0.11, 0.10, ribLen, rx, ty + tr * 0.48 + 0.09, cz + side * (td * 0.24), m.ridge, {
          rx: side * ribPitch,
          bucket: 'roof',
        });
      }
    }

    // Gable ends & bargeboards (irimi / hafu triangles)
    for (const sx of [-1, 1]) {
      b.box(0.24, tr * 0.78, td * 0.44, cx + sx * (tw * 0.45), ty + tr * 0.42, cz, m.plaster, { bucket: 'roof' });
      b.box(0.26, 0.18, td * 0.62, cx + sx * (tw * 0.50), ty + curveLift * 0.78 + 0.08, cz, m.woodH, { bucket: 'roof' });
    }

    // Ornate main ridge (mune) with upturned finials
    b.box(tw * 1.06, 0.28, 0.34, cx, ty + tr + 0.12, cz, m.ridge, { bucket: 'roof' });
    b.box(tw * 1.08, 0.10, 0.14, cx, ty + tr + 0.28, cz, m.gold, { bucket: 'roof' });
    for (const sx of [-1, 1]) {
      b.box(0.32, 0.44, 0.42, cx + sx * (tw * 0.54), ty + tr + 0.24, cz, m.gold, { rz: -sx * 0.22, bucket: 'roof' });
    }

    // Exposed wood rafter beams (taruki) tucked under eave overhang
    const rCount = Math.max(4, Math.floor(tw / 1.1));
    for (let i = 0; i < rCount; i++) {
      const lx = cx + ((i / Math.max(1, rCount - 1)) - 0.5) * tw * 0.88;
      b.box(0.12, 0.14, td * 0.96, lx, ty + 0.12, cz, m.woodH, { bucket: 'roof' });
    }
  }
}

function addShojiWall(b, m, lx, ly, lz, w, h, ry = 0, grid = 3) {
  b.box(w, h, 0.10, lx, ly, lz, m.shoji, { ry, bucket: 'glow' });
  const cos = Math.cos(ry), sin = Math.sin(ry);
  for (let i = 0; i <= grid; i++) {
    const off = ((i / grid) - 0.5) * w;
    b.box(0.08, h + 0.04, 0.14, lx + off * cos, ly, lz - off * sin, m.wood, { ry });
  }
  b.box(w + 0.08, 0.09, 0.16, lx, ly + h * 0.5, lz, m.woodH, { ry });
  b.box(w + 0.08, 0.09, 0.16, lx, ly - h * 0.5, lz, m.woodH, { ry });
  b.box(w + 0.04, 0.06, 0.13, lx, ly, lz, m.woodH, { ry });
}

function addFlutterBanner(b, m, id, lx, ly, lz, { w = 0.72, h = 1.65, phase = 0, color = 'red', localYaw = 0 } = {}) {
  const mat = color === 'blue' ? m.bannerBlue : color === 'cream' ? m.bannerCream : m.bannerRed;
  // Cross rod (rigid at attach)
  b.box(w + 0.18, 0.06, 0.06, lx, ly, lz, m.woodH, { ry: localYaw });
  b.beginAnimGroup(id, 'clothBanner', lx, ly - 0.04, lz, localYaw, { phase, amp: 0.24 });
  b.box(w, h * 0.55, 0.05, 0, -h * 0.28, 0, mat, { bucket: 'wood' });
  b.box(w * 0.88, h * 0.45, 0.04, 0, -h * 0.76, 0.03, mat, { rx: 0.08, bucket: 'wood' });
  b.endAnimGroup();
}

// ---------------------------------------------------------------------------
// 1. Japanese House (jp_house)
// ---------------------------------------------------------------------------
export function buildJpHouse(rng, x, z, yaw, scale, out, opts = {}) {
  const pal = opts.pal ?? getPalette(opts.regionId ?? 'fox');
  const m = jpMats(pal);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: opts.y ?? 0, z, yaw, scale, regionId: opts.regionId ?? 'wilds' });
  b.clearGrass(0, 0, 7.2);

  // Raised stone + engawa wood platform & front entrance steps
  b.box(8.8, 0.42, 7.2, 0, 0.21, 0, m.stoneFloor, { bucket: 'slab' });
  b.box(8.2, 0.16, 6.6, 0, 0.48, 0, m.woodH, { bucket: 'slab' });
  b.deck(0, 0, 4.1, 3.3, 0.56, 0.56);
  b.stairRun(0, 3.85, 2.2, 1.4, 0, 0.56, 3, 0);

  // Perimeter corner & bay cedar columns
  for (const px of [-3.4, -1.1, 1.1, 3.4]) {
    for (const pz of [-2.6, 2.6]) {
      b.box(0.24, 2.8, 0.24, px, 1.9, pz, m.wood);
    }
  }
  // Back & side walls (plaster + shoji glow bays + open doorway on +Z)
  b.box(7.0, 2.6, 0.22, 0, 1.86, -2.6, m.plaster);
  b.wallCol(0, -2.6, 3.5, 0.2, 0, 'jp_house_back');
  for (const sx of [-1, 1]) {
    b.box(0.22, 2.6, 5.2, sx * 3.4, 1.86, 0, m.plaster);
    addShojiWall(b, m, sx * 3.42, 1.95, 0, 2.4, 1.7, Math.PI * 0.5, 4);
    b.wallCol(sx * 3.4, 0, 0.2, 2.6, 0, 'jp_house_side');
  }
  // Front shoji flanking wings around center doorway
  addShojiWall(b, m, -2.25, 1.86, 2.6, 2.1, 2.2, 0, 3);
  addShojiWall(b, m, 2.25, 1.86, 2.6, 2.1, 2.2, 0, 3);
  b.wallCol(-2.25, 2.6, 1.1, 0.2, 0, 'jp_house_fl');
  b.wallCol(2.25, 2.6, 1.1, 0.2, 0, 'jp_house_fr');

  // Noren cloth curtain over entrance & warm lantern glow
  addFlutterBanner(b, m, `${opts.id ?? 'jp_house'}_noren`, 0, 3.05, 2.68, { w: 1.5, h: 0.85, phase: 0.3, color: 'blue' });
  b.light(0, 2.3, 0, [1.0, 0.72, 0.35], 1.7, 9.0, 0.12);

  buildKawaraRoof(b, m, { cx: 0, baseY: 3.3, cz: 0, w: 9.2, d: 7.4, rise: 2.15, tiers: 1 });
  registerRoofZone(out, roofBucket, x, z, 4.1, 3.2, yaw, scale);
}

// ---------------------------------------------------------------------------
// 2. Japanese Temple (jp_temple)
// ---------------------------------------------------------------------------
export function buildJpTemple(rng, x, z, yaw, scale, out, opts = {}) {
  const pal = opts.pal ?? getPalette(opts.regionId ?? 'fox');
  const m = jpMats(pal);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: opts.y ?? 0, z, yaw, scale, regionId: opts.regionId ?? 'fox' });
  b.clearGrass(0, 0, 10.5);

  b.box(13.2, 0.9, 10.8, 0, 0.45, 0, m.stone, { bucket: 'slab' });
  b.box(12.2, 0.22, 9.8, 0, 1.0, 0, m.lacquer, { bucket: 'slab' });
  b.deck(0, 0, 6.2, 4.9, 1.12, 1.12);
  b.stairRun(0, 6.2, 3.8, 2.4, 0, 1.12, 5, 0, { carpet: true, braziers: true });

  // Vermilion temple colonnade (veranda + inner sanctum)
  for (const px of [-5.2, -2.6, 2.6, 5.2]) {
    b.cyl(0.24, 0.22, 4.0, 8, px, 3.1, 4.1, m.lacquer);
    b.cyl(0.24, 0.22, 4.0, 8, px, 3.1, -4.1, m.lacquer);
    b.box(0.56, 0.22, 0.56, px, 1.22, 4.1, m.stone);
  }
  b.box(9.6, 3.6, 0.34, 0, 2.9, -3.5, m.plaster);
  b.wallCol(0, -3.5, 4.8, 0.25, 0, 'jp_temple_back');
  for (const sx of [-1, 1]) {
    b.box(0.32, 3.6, 6.2, sx * 4.7, 2.9, -0.4, m.plaster);
    addShojiWall(b, m, sx * 4.72, 2.95, -0.4, 3.2, 2.2, Math.PI * 0.5, 4);
    b.wallCol(sx * 4.7, -0.4, 0.25, 3.1, 0, 'jp_temple_side');
  }
  // Golden sanctuary altar + offering lanterns
  b.box(2.4, 1.0, 1.1, 0, 1.62, -2.1, m.lacquer);
  b.box(0.55, 0.8, 0.55, 0, 2.52, -2.1, m.gold, { bucket: 'glow' });
  b.wallCol(0, -2.1, 1.2, 0.6, 0, 'jp_temple_altar');
  b.light(0, 3.2, -1.6, [1.1, 0.72, 0.32], 2.2, 13, 0.14);

  addFlutterBanner(b, m, `${opts.id ?? 'jp_temple'}_bl`, -2.6, 4.8, 4.25, { w: 0.72, h: 1.85, phase: 0.2, color: 'red' });
  addFlutterBanner(b, m, `${opts.id ?? 'jp_temple'}_br`, 2.6, 4.8, 4.25, { w: 0.72, h: 1.85, phase: 1.7, color: 'red' });

  buildKawaraRoof(b, m, { cx: 0, baseY: 5.1, cz: 0, w: 13.8, d: 10.6, rise: 2.9, tiers: 2 });
  registerRoofZone(out, roofBucket, x, z, 5.4, 4.2, yaw, scale);
}

// ---------------------------------------------------------------------------
// 3. Japanese Tiled Gate (jp_tiled_gate)
// ---------------------------------------------------------------------------
export function buildJpTiledGate(rng, x, z, yaw, scale, out, opts = {}) {
  const pal = opts.pal ?? getPalette(opts.regionId ?? 'fox');
  const m = jpMats(pal);
  const b = new StructBuilder(rng, pal, out, { x, y: opts.y ?? 0, z, yaw, scale, regionId: opts.regionId ?? 'wilds' });
  b.clearGrass(0, 0, 5.5);

  b.box(8.8, 0.26, 3.6, 0, 0.13, 0, m.stoneFloor, { bucket: 'slab' });
  for (const sx of [-1, 1]) {
    const px = sx * 2.85;
    b.box(1.5, 0.6, 2.2, px, 0.42, 0, m.stone);
    b.cyl(0.24, 0.22, 3.8, 8, px - 0.35, 2.4, -0.75, m.wood);
    b.cyl(0.24, 0.22, 3.8, 8, px + 0.35, 2.4, -0.75, m.wood);
    b.cyl(0.24, 0.22, 3.8, 8, px - 0.35, 2.4, 0.75, m.wood);
    b.cyl(0.24, 0.22, 3.8, 8, px + 0.35, 2.4, 0.75, m.wood);
    b.box(1.3, 2.8, 1.5, px, 2.1, 0, m.plaster);
    b.wallCol(px, 0, 0.8, 1.1, 0, 'jp_gate_pier');
  }
  // Open passable central lintel beams
  b.box(7.8, 0.42, 1.9, 0, 4.15, 0, m.woodH);
  b.box(1.4, 0.75, 0.24, 0, 3.7, 0.96, m.gold);
  addFlutterBanner(b, m, `${opts.id ?? 'jp_gate'}_b1`, -2.85, 3.6, 1.05, { w: 0.62, h: 1.75, phase: 0.4, color: 'red' });
  addFlutterBanner(b, m, `${opts.id ?? 'jp_gate'}_b2`, 2.85, 3.6, 1.05, { w: 0.62, h: 1.75, phase: 1.9, color: 'red' });
  buildKawaraRoof(b, m, { cx: 0, baseY: 4.35, cz: 0, w: 9.2, d: 4.2, rise: 1.75, tiers: 1 });
}

// ---------------------------------------------------------------------------
// 4. Japanese Timber Pavilion (jp_timber_pavilion)
// ---------------------------------------------------------------------------
export function buildJpTimberPavilion(rng, x, z, yaw, scale, out, opts = {}) {
  const pal = opts.pal ?? getPalette(opts.regionId ?? 'fox');
  const m = jpMats(pal);
  const b = new StructBuilder(rng, pal, out, { x, y: opts.y ?? 0, z, yaw, scale, regionId: opts.regionId ?? 'wilds' });
  b.clearGrass(0, 0, 5.2);

  b.box(6.4, 0.46, 6.4, 0, 0.23, 0, m.stoneFloor, { bucket: 'slab' });
  b.box(5.8, 0.14, 5.8, 0, 0.52, 0, m.woodH, { bucket: 'slab' });
  b.deck(0, 0, 3.1, 3.1, 0.60, 0.60);
  b.stairRun(0, 3.65, 2.4, 1.1, 0, 0.60, 3, 0);

  for (const sx of [-2.4, 2.4]) {
    for (const sz of [-2.4, 2.4]) {
      b.box(0.46, 0.24, 0.46, sx, 0.68, sz, m.stone);
      b.cyl(0.16, 0.15, 3.0, 8, sx, 2.25, sz, m.wood);
      b.wallCol(sx, sz, 0.24, 0.24, 0, 'jp_pav_col');
    }
  }
  // Low timber railings on 3 sides (open front)
  b.box(4.6, 0.14, 0.14, 0, 1.18, -2.4, m.woodH);
  b.box(0.14, 0.14, 4.6, -2.4, 1.18, 0, m.woodH);
  b.box(0.14, 0.14, 4.6, 2.4, 1.18, 0, m.woodH);
  b.light(0, 2.8, 0, [1.0, 0.74, 0.36], 1.4, 8.5, 0.15);
  buildKawaraRoof(b, m, { cx: 0, baseY: 3.65, cz: 0, w: 7.4, d: 7.4, rise: 1.95, tiers: 1 });
}

// ---------------------------------------------------------------------------
// 5. Japanese Wooden Lantern (jp_wooden_lantern)
// ---------------------------------------------------------------------------
export function buildJpWoodenLantern(rng, x, z, yaw, scale, out, opts = {}) {
  const pal = opts.pal ?? getPalette(opts.regionId ?? 'fox');
  const m = jpMats(pal);
  const b = new StructBuilder(rng, pal, out, { x, y: opts.y ?? 0, z, yaw, scale, regionId: opts.regionId ?? 'wilds' });
  b.box(0.75, 0.22, 0.75, 0, 0.11, 0, m.stone);
  b.box(0.22, 1.85, 0.22, 0, 1.12, 0, m.wood);
  b.box(0.72, 0.12, 0.72, 0, 2.08, 0, m.woodH);
  b.box(0.46, 0.58, 0.46, 0, 2.42, 0, m.lantern, { bucket: 'glow' });
  // Lattice ribs around paper core
  for (const sx of [-0.24, 0.24]) {
    for (const sz of [-0.24, 0.24]) {
      b.box(0.06, 0.62, 0.06, sx, 2.42, sz, m.woodDark);
    }
  }
  b.box(0.95, 0.12, 0.95, 0, 2.78, 0, m.roof);
  b.cone(0.55, 0.28, 4, 0, 2.98, 0, m.ridge, { ry: Math.PI * 0.25 });
  b.box(0.14, 0.16, 0.14, 0, 3.16, 0, m.gold);
  b.wallCol(0, 0, 0.38, 0.38, 0, 'jp_wood_lantern');
  b.light(0, 2.42, 0, [1.1, 0.72, 0.30], 1.4, 7.2, 0.22);
}

// ---------------------------------------------------------------------------
// 6. Japanese Entrance Platform (jp_entrance_platform)
// ---------------------------------------------------------------------------
export function buildJpEntrancePlatform(rng, x, z, yaw, scale, out, opts = {}) {
  const pal = opts.pal ?? getPalette(opts.regionId ?? 'fox');
  const m = jpMats(pal);
  const b = new StructBuilder(rng, pal, out, { x, y: opts.y ?? 0, z, yaw, scale, regionId: opts.regionId ?? 'wilds' });
  b.box(7.6, 0.72, 4.4, 0, 0.36, 0, m.stone, { bucket: 'slab' });
  b.box(7.2, 0.16, 4.0, 0, 0.80, 0, m.woodH, { bucket: 'slab' });
  b.deck(0, 0, 3.6, 2.0, 0.88, 0.88);
  b.stairRun(0, 3.0, 3.4, 1.8, 0, 0.88, 4, 0);
  for (const sx of [-3.3, 3.3]) {
    b.box(0.28, 1.15, 0.28, sx, 1.38, 1.8, m.wood);
    b.box(0.32, 0.18, 0.32, sx, 2.0, 1.8, m.gold);
  }
}

// ---------------------------------------------------------------------------
// 7. Japanese Pillar (jp_pillar)
// ---------------------------------------------------------------------------
export function buildJpPillar(rng, x, z, yaw, scale, out, opts = {}) {
  const pal = opts.pal ?? getPalette(opts.regionId ?? 'fox');
  const m = jpMats(pal);
  const b = new StructBuilder(rng, pal, out, { x, y: opts.y ?? 0, z, yaw, scale, regionId: opts.regionId ?? 'wilds' });
  b.box(0.95, 0.26, 0.95, 0, 0.13, 0, m.stone);
  b.cyl(0.24, 0.21, 4.2, 10, 0, 2.35, 0, m.lacquer);
  b.box(0.65, 0.18, 0.65, 0, 4.5, 0, m.woodH);
  b.box(1.10, 0.18, 0.42, 0, 4.68, 0, m.woodH);
  b.box(0.42, 0.18, 1.10, 0, 4.68, 0, m.woodH);
  b.box(0.36, 0.14, 0.36, 0, 0.30, 0, m.gold);
  b.wallCol(0, 0, 0.48, 0.48, 0, 'jp_pillar');
}

// ---------------------------------------------------------------------------
// 8. Japanese Tiled Roof Module (jp_tiled_roof_module)
// ---------------------------------------------------------------------------
export function buildJpTiledRoofModule(rng, x, z, yaw, scale, out, opts = {}) {
  const pal = opts.pal ?? getPalette(opts.regionId ?? 'fox');
  const m = jpMats(pal);
  const b = new StructBuilder(rng, pal, out, { x, y: opts.y ?? 0, z, yaw, scale, regionId: opts.regionId ?? 'wilds' });
  for (const sx of [-2.2, 2.2]) {
    b.box(0.22, 0.9, 0.22, sx, 0.45, -1.6, m.wood);
    b.box(0.22, 0.9, 0.22, sx, 0.45, 1.6, m.wood);
  }
  buildKawaraRoof(b, m, { cx: 0, baseY: 0.9, cz: 0, w: 6.4, d: 4.8, rise: 1.55, tiers: 1 });
}

// ---------------------------------------------------------------------------
// 9. Torii Gate (jp_torii_gate)
// ---------------------------------------------------------------------------
export function buildJpToriiGate(rng, x, z, yaw, scale, out, opts = {}) {
  const pal = opts.pal ?? getPalette(opts.regionId ?? 'fox');
  const m = jpMats(pal);
  const b = new StructBuilder(rng, pal, out, { x, y: opts.y ?? 0, z, yaw, scale, regionId: opts.regionId ?? 'fox' });
  b.clearGrass(0, 0, 4.6);

  for (const sx of [-2.35, 2.35]) {
    b.cyl(0.48, 0.42, 0.95, 10, sx, 0.47, 0, m.stoneDark);
    b.cyl(0.26, 0.23, 5.2, 10, sx * 0.96, 3.45, 0, m.lacquer, { rz: sx > 0 ? 0.04 : -0.04 });
    b.wallCol(sx, 0, 0.52, 0.52, 0, 'jp_torii_pier');
  }
  // Nuki lower tie-beam + wedges
  b.box(6.2, 0.24, 0.22, 0, 4.65, 0, m.lacquer);
  // Gakuzuka vertical center plaque
  b.box(0.55, 0.85, 0.24, 0, 5.25, 0, m.gold);
  // Swept double Kasagi + Shimaki lintel curving up at both ends
  b.box(6.6, 0.30, 0.34, 0, 5.75, 0, m.lacquer);
  b.box(7.2, 0.26, 0.42, 0, 6.02, 0, m.roof);
  for (const sx of [-1, 1]) {
    b.box(1.3, 0.24, 0.44, sx * 3.85, 6.18, 0, m.roof, { rz: sx * 0.18 });
    b.box(0.45, 0.22, 0.48, sx * 4.45, 6.32, 0, m.gold, { rz: sx * 0.22 });
  }
  // Shide prayer streamers swaying in the wind
  addFlutterBanner(b, m, `${opts.id ?? 'jp_torii'}_tl`, -1.2, 4.52, 0.18, { w: 0.36, h: 1.15, phase: 0.1, color: 'cream' });
  addFlutterBanner(b, m, `${opts.id ?? 'jp_torii'}_tr`, 1.2, 4.52, 0.18, { w: 0.36, h: 1.15, phase: 1.8, color: 'cream' });
}

// ---------------------------------------------------------------------------
// 10. Japanese Shrine (jp_shrine)
// ---------------------------------------------------------------------------
export function buildJpShrine(rng, x, z, yaw, scale, out, opts = {}) {
  const pal = opts.pal ?? getPalette(opts.regionId ?? 'fox');
  const m = jpMats(pal);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: opts.y ?? 0, z, yaw, scale, regionId: opts.regionId ?? 'fox' });
  b.clearGrass(0, 0, 6.4);

  b.box(7.0, 0.82, 6.4, 0, 0.41, 0, m.stone, { bucket: 'slab' });
  b.box(6.4, 0.16, 5.8, 0, 0.90, 0, m.lacquer, { bucket: 'slab' });
  b.deck(0, 0, 3.2, 2.9, 0.98, 0.98);
  b.stairRun(0, 3.85, 2.6, 1.7, 0, 0.98, 4, 0);

  // Inner honden sanctuary
  for (const sx of [-1.9, 1.9]) {
    for (const sz of [-1.8, 1.6]) {
      b.cyl(0.16, 0.15, 2.6, 8, sx, 2.25, sz, m.lacquer);
    }
  }
  b.box(3.8, 2.4, 3.0, 0, 2.15, -0.2, m.plaster);
  addShojiWall(b, m, 0, 2.15, 1.32, 2.2, 1.9, 0, 3);
  b.wallCol(0, -0.2, 1.95, 1.6, 0, 'jp_shrine_core');

  // Suzu rope bell + offering chest anchor + guardian lantern lights
  b.box(1.1, 0.45, 0.65, 0, 1.20, 2.0, m.wood);
  b.sphere = b.box(0.32, 0.36, 0.32, 0, 3.05, 1.85, m.gold);
  b.light(0, 2.4, 1.5, [1.25, 0.82, 0.32], 1.9, 10, 0.16);
  addFlutterBanner(b, m, `${opts.id ?? 'jp_shrine'}_s1`, -1.9, 3.3, 1.72, { w: 0.50, h: 1.45, phase: 0.7, color: 'red' });
  addFlutterBanner(b, m, `${opts.id ?? 'jp_shrine'}_s2`, 1.9, 3.3, 1.72, { w: 0.50, h: 1.45, phase: 2.2, color: 'red' });

  buildKawaraRoof(b, m, { cx: 0, baseY: 3.55, cz: 0.1, w: 7.4, d: 6.4, rise: 1.95, tiers: 1 });
  registerRoofZone(out, roofBucket, x, z, 2.6, 2.2, yaw, scale);
}

// ---------------------------------------------------------------------------
// 11. Japanese Multi-Tier Pagoda (jp_pagoda)
// ---------------------------------------------------------------------------
export function buildJpPagoda(rng, x, z, yaw, scale, out, opts = {}) {
  const pal = opts.pal ?? getPalette(opts.regionId ?? 'fox');
  const m = jpMats(pal);
  const b = new StructBuilder(rng, pal, out, { x, y: opts.y ?? 0, z, yaw, scale, regionId: opts.regionId ?? 'fox' });
  b.clearGrass(0, 0, 7.6);

  b.box(8.4, 0.85, 8.4, 0, 0.42, 0, m.stone, { bucket: 'slab' });
  b.deck(0, 0, 4.2, 4.2, 0.85, 0.85);
  b.stairRun(0, 5.1, 2.6, 1.6, 0, 0.85, 4, 0);

  let yCur = 0.85;
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const s = 1 - i * 0.17;
    const w = 5.4 * s;
    const h = 2.6 - i * 0.16;
    b.box(w, h, w, 0, yCur + h * 0.5, 0, m.plaster);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        b.cyl(0.14 * s, 0.13 * s, h, 8, sx * (w * 0.52), yCur + h * 0.5, sz * (w * 0.52), m.lacquer);
      }
    }
    if (i === 0) b.wallCol(0, 0, w * 0.52, w * 0.52, 0, 'jp_pagoda_base');
    addShojiWall(b, m, 0, yCur + h * 0.5, w * 0.51, w * 0.56, h * 0.62, 0, 3);
    addShojiWall(b, m, 0, yCur + h * 0.5, -w * 0.51, w * 0.56, h * 0.62, 0, 3);

    buildKawaraRoof(b, m, { cx: 0, baseY: yCur + h, cz: 0, w: w * 1.48, d: w * 1.48, rise: 1.15 * s, tiers: 1 });
    yCur += h + 0.85 * s;
  }

  // Towering bronze Sorin spire with 9 sacred rings
  b.cyl(0.18, 0.08, 3.6, 8, 0, yCur + 1.8, 0, m.gold);
  for (let r = 0; r < 6; r++) {
    b.torus(0.28 - r * 0.025, 0.04, 6, 12, 0, yCur + 0.9 + r * 0.34, 0, m.gold, { rx: Math.PI * 0.5 });
  }
  addFlutterBanner(b, m, `${opts.id ?? 'jp_pagoda'}_b1`, -2.6, 3.3, 2.75, { w: 0.62, h: 1.85, phase: 0.1, color: 'blue' });
  addFlutterBanner(b, m, `${opts.id ?? 'jp_pagoda'}_b2`, 2.6, 3.3, 2.75, { w: 0.62, h: 1.85, phase: 1.6, color: 'blue' });
  b.light(0, 3.0, 0, [1.15, 0.78, 0.34], 2.0, 14, 0.12);
}

// ---------------------------------------------------------------------------
// 12. Samurai Dojo (jp_samurai_dojo)
// ---------------------------------------------------------------------------
export function buildJpSamuraiDojo(rng, x, z, yaw, scale, out, opts = {}) {
  const pal = opts.pal ?? getPalette(opts.regionId ?? 'fox');
  const m = jpMats(pal);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: opts.y ?? 0, z, yaw, scale, regionId: opts.regionId ?? 'wilds' });
  b.clearGrass(0, 0, 11.2);

  b.box(14.0, 0.56, 10.6, 0, 0.28, 0, m.stoneFloor, { bucket: 'slab' });
  b.box(13.2, 0.16, 9.8, 0, 0.64, 0, m.woodH, { bucket: 'slab' });
  b.deck(0, 0, 6.6, 4.9, 0.72, 0.72);
  b.stairRun(0, 5.8, 4.4, 1.8, 0, 0.72, 4, 0);

  for (const px of [-5.8, -2.9, 2.9, 5.8]) {
    b.box(0.28, 3.6, 0.28, px, 2.5, 4.1, m.wood);
    b.box(0.28, 3.6, 0.28, px, 2.5, -4.1, m.wood);
  }
  b.box(11.8, 3.4, 0.26, 0, 2.4, -4.1, m.plaster);
  b.wallCol(0, -4.1, 5.9, 0.22, 0, 'jp_dojo_back');
  for (const sx of [-1, 1]) {
    b.box(0.26, 3.4, 8.2, sx * 5.8, 2.4, 0, m.plaster);
    addShojiWall(b, m, sx * 5.82, 2.45, 0, 5.0, 2.3, Math.PI * 0.5, 6);
    b.wallCol(sx * 5.8, 0, 0.22, 4.1, 0, 'jp_dojo_side');
  }
  // Openable sliding front screens leaving broad central entry
  addShojiWall(b, m, -4.2, 2.4, 4.1, 3.0, 2.5, 0, 4);
  addShojiWall(b, m, 4.2, 2.4, 4.1, 3.0, 2.5, 0, 4);
  b.wallCol(-4.2, 4.1, 1.5, 0.22, 0, 'jp_dojo_fl');
  b.wallCol(4.2, 4.1, 1.5, 0.22, 0, 'jp_dojo_fr');

  // Interior Katana weapon rack & strikeable Dojo dummy
  b.box(2.4, 1.1, 0.35, -3.4, 1.26, -3.3, m.woodDark);
  b.box(1.9, 0.08, 0.08, -3.4, 1.45, -3.12, m.iron);
  b.box(1.9, 0.08, 0.08, -3.4, 1.20, -3.12, m.iron);
  b.dummy(`${opts.id ?? 'jp_dojo'}_dummy`, 0, 0.72, -1.6, 0, 'Dojo Practice Post');

  addFlutterBanner(b, m, `${opts.id ?? 'jp_dojo'}_b1`, -2.9, 4.1, 4.28, { w: 0.75, h: 1.9, phase: 0.4, color: 'red' });
  addFlutterBanner(b, m, `${opts.id ?? 'jp_dojo'}_b2`, 2.9, 4.1, 4.28, { w: 0.75, h: 1.9, phase: 2.0, color: 'red' });
  b.light(0, 3.4, 0, [1.1, 0.76, 0.36], 2.2, 13, 0.12);

  buildKawaraRoof(b, m, { cx: 0, baseY: 4.35, cz: 0, w: 14.4, d: 10.6, rise: 2.8, tiers: 1 });
  registerRoofZone(out, roofBucket, x, z, 6.2, 4.5, yaw, scale);
}

// ---------------------------------------------------------------------------
// 13. Japanese Courtyard (jp_courtyard)
// ---------------------------------------------------------------------------
export function buildJpCourtyard(rng, x, z, yaw, scale, out, opts = {}) {
  const pal = opts.pal ?? getPalette(opts.regionId ?? 'fox');
  const m = jpMats(pal);
  const b = new StructBuilder(rng, pal, out, { x, y: opts.y ?? 0, z, yaw, scale, regionId: opts.regionId ?? 'wilds' });
  b.clearGrass(0, 0, 9.6);

  b.box(15.0, 0.18, 15.0, 0, 0.09, 0, m.stoneFloor, { bucket: 'slab' });
  b.deck(0, 0, 7.5, 7.5, 0.18, 0.18);
  // Tiled mud courtyard walls (open center gates on Z axis)
  for (const sx of [-1, 1]) {
    b.box(0.48, 2.2, 15.0, sx * 7.3, 1.1, 0, m.plaster);
    b.box(0.86, 0.22, 15.2, sx * 7.3, 2.28, 0, m.roof);
    b.wallCol(sx * 7.3, 0, 0.45, 7.5, 0, 'jp_court_side');
    b.box(5.0, 2.2, 0.48, sx * 4.8, 1.1, 7.3, m.plaster);
    b.box(5.2, 0.22, 0.86, sx * 4.8, 2.28, 7.3, m.roof);
    b.wallCol(sx * 4.8, 7.3, 2.6, 0.45, 0, 'jp_court_front');
    b.box(5.0, 2.2, 0.48, sx * 4.8, 1.1, -7.3, m.plaster);
    b.box(5.2, 0.22, 0.86, sx * 4.8, 2.28, -7.3, m.roof);
    b.wallCol(sx * 4.8, -7.3, 2.6, 0.45, 0, 'jp_court_back');
  }
  // Central Zen rock fountain & sculpted boulders
  b.cyl(1.15, 1.05, 0.52, 10, 0, 0.36, 0, m.stone);
  b.cyl(0.85, 0.85, 0.42, 10, 0, 0.45, 0, MAT_FN.waterSurface());
  b.wallCol(0, 0, 1.1, 1.1, 0, 'jp_court_basin');
}

// ---------------------------------------------------------------------------
// 14. Japanese Garden Bridge (jp_garden_bridge)
// ---------------------------------------------------------------------------
export function buildJpGardenBridge(rng, x, z, yaw, scale, out, opts = {}) {
  const pal = opts.pal ?? getPalette(opts.regionId ?? 'fox');
  const m = jpMats(pal);
  const b = new StructBuilder(rng, pal, out, { x, y: opts.y ?? 0, z, yaw, scale, regionId: opts.regionId ?? 'wilds' });
  const len = 8.4, width = 2.6, archH = 1.05, segs = 12;
  b.deck(0, 0, width * 0.5, len * 0.5, 0.08, 0.08, { archH, margin: 0.3 });

  for (let i = 0; i < segs; i++) {
    const u0 = i / segs, u1 = (i + 1) / segs, uM = (u0 + u1) * 0.5;
    const z0 = (u0 - 0.5) * len, z1 = (u1 - 0.5) * len, zM = (z0 + z1) * 0.5;
    const y0 = archH * Math.sin(u0 * Math.PI), y1 = archH * Math.sin(u1 * Math.PI);
    const yM = (y0 + y1) * 0.5;
    const pitch = Math.atan2(y1 - y0, z1 - z0);
    const stepL = Math.hypot(z1 - z0, y1 - y0) * 1.05;
    b.box(width, 0.18, stepL, 0, yM + 0.09, zM, m.woodH, { rx: -pitch, bucket: 'slab' });
    for (const sx of [-1, 1]) {
      b.box(0.14, 0.14, stepL, sx * (width * 0.46), yM + 0.96, zM, m.lacquer, { rx: -pitch });
      if (i % 2 === 0 || i === segs - 1) {
        b.box(0.14, 0.96, 0.14, sx * (width * 0.46), yM + 0.52, zM, m.wood);
        if (i === 0 || i === Math.floor(segs * 0.5) || i === segs - 1) {
          b.box(0.20, 0.22, 0.20, sx * (width * 0.46), yM + 1.08, zM, m.gold);
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 15. Japanese Stone Lantern (jp_stone_lantern)
// ---------------------------------------------------------------------------
export function buildJpStoneLantern(rng, x, z, yaw, scale, out, opts = {}) {
  const pal = opts.pal ?? getPalette(opts.regionId ?? 'fox');
  const m = jpMats(pal);
  const b = new StructBuilder(rng, pal, out, { x, y: opts.y ?? 0, z, yaw, scale, regionId: opts.regionId ?? 'wilds' });
  b.cyl(0.55, 0.45, 0.26, 6, 0, 0.13, 0, m.stone);
  b.cyl(0.20, 0.18, 1.15, 6, 0, 0.82, 0, m.stone);
  b.cyl(0.44, 0.36, 0.18, 6, 0, 1.48, 0, m.stone);
  b.box(0.38, 0.44, 0.38, 0, 1.78, 0, m.lantern, { bucket: 'glow' });
  for (const sx of [-0.20, 0.20]) {
    for (const sz of [-0.20, 0.20]) {
      b.box(0.08, 0.46, 0.08, sx, 1.78, sz, m.stone);
    }
  }
  b.cone(0.72, 0.42, 6, 0, 2.22, 0, m.stone);
  b.cyl(0.12, 0.05, 0.22, 6, 0, 2.52, 0, m.stone);
  b.wallCol(0, 0, 0.42, 0.42, 0, 'jp_stone_lantern');
  b.light(0, 1.82, 0, [1.1, 0.72, 0.32], 1.3, 6.8, 0.2);
}

// ---------------------------------------------------------------------------
// 16. Japanese Wooden Fence (jp_wooden_fence)
// ---------------------------------------------------------------------------
export function buildJpWoodenFence(rng, x, z, yaw, scale, out, opts = {}) {
  const pal = opts.pal ?? getPalette(opts.regionId ?? 'fox');
  const m = jpMats(pal);
  const b = new StructBuilder(rng, pal, out, { x, y: opts.y ?? 0, z, yaw, scale, regionId: opts.regionId ?? 'wilds' });
  for (const px of [-2.4, -0.8, 0.8, 2.4]) {
    b.box(0.22, 1.75, 0.22, px, 0.87, 0, m.wood);
  }
  b.box(5.0, 0.14, 0.16, 0, 1.55, 0, m.woodH);
  b.box(5.0, 0.14, 0.16, 0, 0.38, 0, m.woodH);
  for (let kx = -2.25; kx <= 2.25; kx += 0.28) {
    b.box(0.08, 1.35, 0.08, kx, 0.95, 0, m.bamboo);
  }
  b.box(5.3, 0.14, 0.48, 0, 1.82, 0, m.roof);
  b.wallCol(0, 0, 2.55, 0.22, 0, 'jp_wood_fence');
}

// ---------------------------------------------------------------------------
// 17. Japanese Watchtower (jp_watchtower)
// ---------------------------------------------------------------------------
export function buildJpWatchtower(rng, x, z, yaw, scale, out, opts = {}) {
  const pal = opts.pal ?? getPalette(opts.regionId ?? 'fox');
  const m = jpMats(pal);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: opts.y ?? 0, z, yaw, scale, regionId: opts.regionId ?? 'wilds' });
  b.clearGrass(0, 0, 6.8);

  // Battered stone ishigaki base + side stairway to elevated deck
  b.box(6.4, 2.6, 6.4, 0, 1.3, 0, m.stone, { bucket: 'slab' });
  b.deck(0, 0, 3.2, 3.2, 2.62, 2.62);
  b.wallCol(0, 0, 3.1, 3.1, 0, 'jp_tower_base', { minY: -0.5, maxY: 2.5 });
  b.stairRun(4.1, 0, 2.0, 5.4, 0, 2.62, 9, Math.PI * 0.5);

  // Upper timber lookout deck + railings
  for (const sx of [-2.2, 2.2]) {
    for (const sz of [-2.2, 2.2]) {
      b.box(0.24, 3.4, 0.24, sx, 4.3, sz, m.wood);
      b.wallCol(sx, sz, 0.22, 0.22, 0, 'jp_tower_post', { minY: 2.5, maxY: 6.2 });
    }
  }
  b.box(4.6, 0.16, 0.16, 0, 3.62, -2.2, m.woodH);
  b.box(4.6, 0.16, 0.16, 0, 3.62, 2.2, m.woodH);
  b.box(0.16, 0.16, 4.6, -2.2, 3.62, 0, m.woodH);
  addFlutterBanner(b, m, `${opts.id ?? 'jp_tower'}_flag`, -2.35, 5.8, 2.35, { w: 0.72, h: 2.1, phase: 0.5, color: 'red' });
  b.light(0, 5.0, 0, [1.2, 0.8, 0.34], 1.9, 12, 0.18);

  buildKawaraRoof(b, m, { cx: 0, baseY: 5.95, cz: 0, w: 6.8, d: 6.8, rise: 2.1, tiers: 1 });
  registerRoofZone(out, roofBucket, x, z, 3.0, 3.0, yaw, scale);
}

// ---------------------------------------------------------------------------
// 18. Japanese Garden Pavilion (jp_garden_pavilion)
// ---------------------------------------------------------------------------
export function buildJpGardenPavilion(rng, x, z, yaw, scale, out, opts = {}) {
  const pal = opts.pal ?? getPalette(opts.regionId ?? 'fox');
  const m = jpMats(pal);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: opts.y ?? 0, z, yaw, scale, regionId: opts.regionId ?? 'wilds' });
  b.clearGrass(0, 0, 5.6);

  // Stilted tea deck overlooking pond/garden
  for (const sx of [-2.4, 2.4]) {
    for (const sz of [-2.1, 2.1]) {
      b.cyl(0.18, 0.16, 0.9, 6, sx, 0.45, sz, m.wood);
    }
  }
  b.box(5.8, 0.22, 5.2, 0, 0.85, 0, m.woodH, { bucket: 'slab' });
  b.deck(0, 0, 2.9, 2.6, 0.96, 0.96);
  b.stairRun(0, 3.3, 2.0, 1.5, 0, 0.96, 4, 0);

  for (const sx of [-2.2, 2.2]) {
    for (const sz of [-1.9, 1.9]) {
      b.box(0.20, 2.7, 0.20, sx, 2.3, sz, m.wood);
    }
  }
  addShojiWall(b, m, 0, 2.25, -1.9, 4.0, 2.1, 0, 5);
  b.wallCol(0, -1.9, 2.1, 0.18, 0, 'jp_tea_back');
  addFlutterBanner(b, m, `${opts.id ?? 'jp_tea'}_c1`, -2.25, 3.4, 0, { w: 0.72, h: 1.85, phase: 0.9, color: 'blue', localYaw: Math.PI * 0.5 });
  addFlutterBanner(b, m, `${opts.id ?? 'jp_tea'}_c2`, 2.25, 3.4, 0, { w: 0.72, h: 1.85, phase: 2.3, color: 'blue', localYaw: Math.PI * 0.5 });
  b.light(0, 2.6, 0, [1.05, 0.78, 0.36], 1.5, 9, 0.14);

  buildKawaraRoof(b, m, { cx: 0, baseY: 3.65, cz: 0, w: 6.8, d: 6.2, rise: 1.85, tiers: 1 });
  registerRoofZone(out, roofBucket, x, z, 2.7, 2.4, yaw, scale);
}

// ---------------------------------------------------------------------------
// 19. Ceremonial Hall (jp_ceremonial_hall)
// ---------------------------------------------------------------------------
export function buildJpCeremonialHall(rng, x, z, yaw, scale, out, opts = {}) {
  const pal = opts.pal ?? getPalette(opts.regionId ?? 'fox');
  const m = jpMats(pal);
  const { wrapped, roofBucket } = makeRoofSplit(out);
  const b = new StructBuilder(rng, pal, wrapped, { x, y: opts.y ?? 0, z, yaw, scale, regionId: opts.regionId ?? 'refuge' });
  b.clearGrass(0, 0, 12.6);

  b.box(16.2, 1.05, 11.4, 0, 0.52, 0, m.stone, { bucket: 'slab' });
  b.box(15.2, 0.22, 10.4, 0, 1.15, 0, m.lacquer, { bucket: 'slab' });
  b.deck(0, 0, 7.6, 5.2, 1.26, 1.26);
  b.stairRun(0, 6.9, 5.0, 2.6, 0, 1.26, 5, 0, { carpet: true, braziers: true });

  for (const px of [-6.4, -3.2, 3.2, 6.4]) {
    b.cyl(0.24, 0.22, 4.2, 8, px, 3.3, 4.4, m.lacquer);
    b.cyl(0.24, 0.22, 4.2, 8, px, 3.3, -4.4, m.lacquer);
  }
  b.box(12.8, 3.8, 0.28, 0, 3.1, -3.8, m.plaster);
  b.wallCol(0, -3.8, 6.4, 0.24, 0, 'jp_hall_back');
  for (const sx of [-1, 1]) {
    b.box(0.28, 3.8, 7.2, sx * 6.2, 3.1, -0.2, m.plaster);
    addShojiWall(b, m, sx * 6.22, 3.1, -0.2, 4.6, 2.4, Math.PI * 0.5, 5);
    b.wallCol(sx * 6.2, -0.2, 0.24, 3.6, 0, 'jp_hall_side');
  }
  // Ornate dais + sacred crest
  b.box(3.8, 0.45, 2.2, 0, 1.48, -2.2, m.lacquer);
  b.torus(0.75, 0.08, 8, 20, 0, 3.9, -3.55, m.gold);
  addFlutterBanner(b, m, `${opts.id ?? 'jp_hall'}_b1`, -3.2, 5.0, 4.6, { w: 0.85, h: 2.25, phase: 0.2, color: 'red' });
  addFlutterBanner(b, m, `${opts.id ?? 'jp_hall'}_b2`, 3.2, 5.0, 4.6, { w: 0.85, h: 2.25, phase: 1.5, color: 'red' });
  b.light(0, 3.8, 0, [1.2, 0.82, 0.34], 2.5, 16, 0.10);

  buildKawaraRoof(b, m, { cx: 0, baseY: 5.4, cz: 0, w: 16.8, d: 11.8, rise: 3.1, tiers: 2 });
  registerRoofZone(out, roofBucket, x, z, 6.8, 4.6, yaw, scale);
}

// ---------------------------------------------------------------------------
// 20. Stone Pathway (jp_stone_pathway)
// ---------------------------------------------------------------------------
export function buildJpStonePathway(rng, x, z, yaw, scale, out, opts = {}) {
  const pal = opts.pal ?? getPalette(opts.regionId ?? 'fox');
  const m = jpMats(pal);
  const b = new StructBuilder(rng, pal, out, { x, y: opts.y ?? 0, z, yaw, scale, regionId: opts.regionId ?? 'wilds' });
  const stones = 9;
  for (let i = 0; i < stones; i++) {
    const u = (i / (stones - 1)) - 0.5;
    const pz = u * 9.0;
    const px = Math.sin(u * 4.2 + i * 0.55) * 0.48;
    const w = 1.05 + (i % 3) * 0.16;
    const d = 0.82 + ((i + 1) % 2) * 0.18;
    b.box(w, 0.12, d, px, 0.06, pz, i & 1 ? m.stoneFloor : m.stone, { ry: (i % 5 - 2) * 0.14, bucket: 'slab' });
  }
  b.deck(0, 0, 1.35, 4.9, 0.10, 0.10);
}

// ---------------------------------------------------------------------------
// Unified Japanese Architecture Registry Catalog & Builder Map
// ---------------------------------------------------------------------------
export const JAPANESE_ARCH_TYPES = Object.freeze([
  { id: 'jp_house', builderId: 'jp_house', name: 'Japanese Minka House', subCategory: 'Residential Architecture', hasInterior: true, characteristics: 'Timber-framed traditional Japanese home with warm shoji glowing screens, openable entrance, hanging noren cloth & curved kawara roof.' },
  { id: 'jp_temple', builderId: 'jp_temple', name: 'Sacred Japanese Temple', subCategory: 'Sacred Architecture', hasInterior: true, characteristics: 'Elevated vermilion-column sanctuary on stone terrace with double-tiered curved tiled roofs, fluttering banners & golden altar.' },
  { id: 'jp_tiled_gate', builderId: 'jp_tiled_gate', name: 'Traditional Tiled Gatehouse (Mon)', subCategory: 'Gate & Entrance', hasInterior: true, characteristics: 'Passable twin-pier cedar gatehouse topped by an upswept ribbed kawara roof and wind-animated banners.' },
  { id: 'jp_timber_pavilion', builderId: 'jp_timber_pavilion', name: 'Japanese Timber Pavilion (Azumaya)', subCategory: 'Courtyard Structure', hasInterior: true, characteristics: 'Open-sided cedar resting pavilion with low timber railings, walkable platform deck & curved four-slope tiled roof.' },
  { id: 'jp_wooden_lantern', builderId: 'jp_wooden_lantern', name: 'Wooden Paper Lantern Post', subCategory: 'Lighting & Props', hasInterior: false, characteristics: 'Timber lantern stand with lattice framing, warm emissive washi core and upturned mini roof.' },
  { id: 'jp_entrance_platform', builderId: 'jp_entrance_platform', name: 'Stepped Entrance Engawa Platform', subCategory: 'Foundation Module', hasInterior: false, characteristics: 'Dressed ashlar stone platform with plank deck surface, finial posts & walkable staircase approach.' },
  { id: 'jp_pillar', builderId: 'jp_pillar', name: 'Lacquer Temple Pillar', subCategory: 'Modular Structure', hasInterior: false, characteristics: 'Battered stone soseki base supporting a crimson-lacquered cylindrical pillar with tokyō bracket capital.' },
  { id: 'jp_tiled_roof_module', builderId: 'jp_tiled_roof_module', name: 'Curved Kawara Tiled Roof Bay', subCategory: 'Roof Module', hasInterior: false, characteristics: 'Standalone upturned ribbed tile roof assembly with visible tile courses, ridge crest & rafters.' },
  { id: 'jp_torii_gate', builderId: 'jp_torii_gate', name: 'Vermilion Torii Gate', subCategory: 'Sacred Gate', hasInterior: false, characteristics: 'Iconic crimson torii gate with stone base pedestals, upswept kasagi lintel and fluttering cloth prayer ribbons.' },
  { id: 'jp_shrine', builderId: 'jp_shrine', name: 'Kami Sanctuary Shrine (Honden)', subCategory: 'Sacred Architecture', hasInterior: true, characteristics: 'Stepped sanctum shrine featuring warm glowing shoji doors, offering bell, swept eaves & fluttering banners.' },
  { id: 'jp_pagoda', builderId: 'jp_pagoda', name: 'Multi-Tier Japanese Pagoda', subCategory: 'Tower Landmark', hasInterior: false, characteristics: 'Four-storey diminishing timber & plaster pagoda with curved eaves per tier and soaring bronze sorin spire.' },
  { id: 'jp_samurai_dojo', builderId: 'jp_samurai_dojo', name: 'Samurai Training Dojo', subCategory: 'Martial Hall', hasInterior: true, characteristics: 'Expansive raised timber training hall with openable shoji doors, sword rack, practice target dummy & wide swept roof.' },
  { id: 'jp_courtyard', builderId: 'jp_courtyard', name: 'Enclosed Zen Garden Courtyard', subCategory: 'Courtyard Compound', hasInterior: true, characteristics: 'Tiled mud-wall compound enclosing a paved garden terrace and tranquil central stone water basin.' },
  { id: 'jp_garden_bridge', builderId: 'jp_garden_bridge', name: 'Arched Drum Garden Bridge', subCategory: 'Landscape & Path', hasInterior: false, characteristics: 'Walkable cambered taiko-bashi timber footbridge with crimson rails and bronze giboshi finial posts.' },
  { id: 'jp_stone_lantern', builderId: 'jp_stone_lantern', name: 'Carved Toro Stone Lantern', subCategory: 'Lighting & Props', hasInterior: false, characteristics: 'Mossy carved stone lantern emitting steady warm amber paper-firebox light across gardens and paths.' },
  { id: 'jp_wooden_fence', builderId: 'jp_wooden_fence', name: 'Bamboo & Cedar Garden Fence', subCategory: 'Boundary & Wall', hasInterior: false, characteristics: 'Traditional bamboo-infill cedar fence topped by a protective miniature kawara tile coping strip.' },
  { id: 'jp_watchtower', builderId: 'jp_watchtower', name: 'Yagura Castle Watchtower', subCategory: 'Fortified Structure', hasInterior: true, characteristics: 'Ishigaki stone base with ramp stair leading to a timber lookout gallery, fluttering banner & kawara cap.' },
  { id: 'jp_garden_pavilion', builderId: 'jp_garden_pavilion', name: 'Stilted Waterside Tea Pavilion', subCategory: 'Courtyard Structure', hasInterior: true, characteristics: 'Raised wooden tea veranda with glowing rear shoji screen, fluttering silk curtains & compact hipped roof.' },
  { id: 'jp_ceremonial_hall', builderId: 'jp_ceremonial_hall', name: 'Grand Shinden Ceremonial Hall', subCategory: 'Monumental Hall', hasInterior: true, characteristics: 'Monumental imperial hall on a raised stone plinth with carpet approach stairs, dais & twin tiled tiers.' },
  { id: 'jp_stone_pathway', builderId: 'jp_stone_pathway', name: 'Stepping Stone Garden Pathway', subCategory: 'Landscape & Path', hasInterior: false, characteristics: 'Irregular walkable tobi-ishi flat stone slab stepping path winding between buildings and gardens.' },
]);

export const JAPANESE_ARCH_BUILDERS = Object.freeze({
  jp_house: buildJpHouse,
  jp_temple: buildJpTemple,
  jp_tiled_gate: buildJpTiledGate,
  jp_timber_pavilion: buildJpTimberPavilion,
  jp_wooden_lantern: buildJpWoodenLantern,
  jp_entrance_platform: buildJpEntrancePlatform,
  jp_pillar: buildJpPillar,
  jp_tiled_roof_module: buildJpTiledRoofModule,
  jp_torii_gate: buildJpToriiGate,
  jp_shrine: buildJpShrine,
  jp_pagoda: buildJpPagoda,
  jp_samurai_dojo: buildJpSamuraiDojo,
  jp_courtyard: buildJpCourtyard,
  jp_garden_bridge: buildJpGardenBridge,
  jp_stone_lantern: buildJpStoneLantern,
  jp_wooden_fence: buildJpWoodenFence,
  jp_watchtower: buildJpWatchtower,
  jp_garden_pavilion: buildJpGardenPavilion,
  jp_ceremonial_hall: buildJpCeremonialHall,
  jp_stone_pathway: buildJpStonePathway,
});
