import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FLAG, createDragonObjectMaterial, createCarvedGlyphMaterial, createPropArtMaterial } from '../render/materials.js';
import { markCaster } from '../render/pipeline.js';
import { GlyphParticles } from '../render/particles.js';
import { mulberry32, range, fbm2 } from '../core/rng.js';
import { CONFIG } from '../core/config.js';
import { TAU } from '../core/math.js';
import {
  prep, paint, carve, lumpy, mul, BARK, STONE, SLAB_LOOK,
  buildStandingStone, buildBoulder, buildFlagstone, buildBonfire,
  buildStump, buildRubble, geosHeight,
} from './forest.js';
import { buildCinemaWater, inCinemaLake, lakeNormRadius, CINEMA_LAKE } from './cinemaWater.js';
import {
  buildMoonlitWillow, buildTwistedOak, buildBlackwoodPine,
  buildWitheredTree, buildMossTower, buildStoneBridge, buildAncientShrine,
} from './cinemaAssets.js';
import { buildGlyphAssetMesh } from '../render/glyphStudio.js';

/**
 * Isolated Phase 1B showcase composition (`?level=cinema`):
 * Moonlit Reflective Sanctuary Lake, cascading NW cliff waterfall, ancient ruined archway,
 * dense cypress woodland, winding stone causeway, bonfire shrine, shoreline reeds & tall grass.
 */
export const CINEMA_ARENA = Object.freeze({
  center: { x: 0, z: 0 },
  bonfire: { x: -1.4, z: 21.6 },
  arch: { x: 2.6, z: -17.4 },
  pierLantern: { x: -1.65, z: -0.95 },
});

// Linear dark-fantasy cypress needle foliage palette (low blue so moonlight & shadow greens separate)
const CYPRESS_FOLIAGE = [
  [0.085, 0.215, 0.115],
  [0.075, 0.195, 0.105],
  [0.100, 0.235, 0.110],
  [0.070, 0.178, 0.102],
];

/** Path curve center x at longitudinal z along the clearing walk toward lake pier. */
export function cinemaPathX(z) {
  return Math.sin((22 - z) * 0.10) * 1.4;
}

/**
 * Tall dark-fantasy cypress with fluted buttress roots (FLAG.STONE -> bark) and
 * multi-tier tapered evergreen canopies (FLAG.LEAF -> organic needle tufts).
 */
export function buildCypressTree(rng, x, z, s = 1) {
  const parts = [];
  const seed = rng() * 120;
  const trunkH = range(rng, 5.2, 7.6) * s;
  const leanX = range(rng, -0.04, 0.04);
  const leanZ = range(rng, -0.04, 0.04);

  const trunk = prep(new THREE.CylinderGeometry(0.11 * s, 0.34 * s, trunkH, 7, 5));
  trunk.translate(0, trunkH * 0.5, 0);
  {
    const p = trunk.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const rootFlare = y < 0.9 * s ? Math.pow(1 - y / (0.9 * s), 1.8) * 0.18 * s : 0;
      const vx = p.getX(i), vz = p.getZ(i);
      const ang = Math.atan2(vz, vx);
      const flute = 1 + rootFlare * (0.65 + 0.55 * Math.cos(ang * 4 + seed));
      p.setX(i, vx * flute + leanX * y);
      p.setZ(i, vz * flute + leanZ * y);
    }
  }
  lumpy(trunk, 0.055 * s, 1.8, seed + 1.3, new THREE.Vector3(0, trunkH * 0.5, 0));
  paint(trunk, {
    col: (px, py, pz) => {
      const g = fbm2(px * 4.5 + x, pz * 4.5 + py * 0.4, 2);
      const rootDim = py < 0.7 ? 0.68 + 0.32 * (py / 0.7) : 1.0;
      return mul(BARK, (0.72 + 0.48 * g) * rootDim);
    },
    flag: FLAG.STONE,
    sway: (_px, py) => (py / trunkH) * 0.14,
    ao: (_px, py) => 0.48 + 0.52 * Math.min(1, py / Math.max(trunkH * 0.6, 0.1)),
  });
  parts.push(trunk);

  // Exposed surface roots anchoring around base
  const nRoots = 3 + Math.floor(rng() * 3);
  for (let r = 0; r < nRoots; r++) {
    const a = (r / nRoots) * TAU + range(rng, -0.35, 0.35);
    const len = range(rng, 0.85, 1.55) * s;
    const root = prep(new THREE.CylinderGeometry(0.05 * s, 0.14 * s, len, 5, 2));
    root.translate(0, len * 0.5, 0);
    root.rotateZ(Math.PI * 0.5 - 0.14);
    root.rotateY(a);
    root.translate(Math.cos(a) * 0.18 * s, 0.11 * s, Math.sin(a) * 0.18 * s);
    lumpy(root, 0.04 * s, 3.2, seed + r * 3.1);
    paint(root, {
      col: (px, py, pz) => mul(BARK, 0.65 + 0.35 * fbm2(px * 5 + pz, py * 4, 2)),
      flag: FLAG.STONE,
      sway: 0,
      ao: (_px, py) => 0.45 + 0.45 * Math.min(1, py / 0.4),
    });
    parts.push(root);
  }

  // Multi-tier slender cypress foliage boughs with deep interior pockets
  const col = CYPRESS_FOLIAGE[Math.floor(rng() * CYPRESS_FOLIAGE.length)];
  const crownBase = range(rng, 1.85, 2.35) * s;
  const tiers = 8;
  const topY = crownBase + trunkH * 0.94;
  for (let t = 0; t < tiers; t++) {
    const u = t / (tiers - 1);
    const rad = (1.02 * Math.pow(1 - u * 0.80, 0.90) + 0.22) * s;
    const h = (1.55 - u * 0.38) * s;
    const y0 = crownBase + u * (trunkH * 0.78);
    const cone = prep(new THREE.ConeGeometry(rad, h, 7, 3, false));
    cone.rotateY(rng() * TAU);
    cone.translate(leanX * y0, y0 + h * 0.5, leanZ * y0);
    lumpy(cone, rad * 0.44, 2.35 / Math.max(s, 0.3), seed + t * 4.7, new THREE.Vector3(leanX * y0, y0 + h * 0.5, leanZ * y0));
    paint(cone, {
      col: (px, py, pz) => {
        const tuft = fbm2(px * 1.85 + seed, pz * 1.85 + py * 1.05, 2);
        return mul(col, 0.58 + 0.68 * tuft + u * 0.14);
      },
      flag: FLAG.LEAF,
      sway: (_px, py) => 0.30 + 0.82 * Math.max(0, (py - crownBase) / Math.max(topY - crownBase, 1)),
      ao: (_px, py, _pz, nx, ny) => {
        const upK = 0.40 + 0.60 * Math.max(0, ny * 0.5 + 0.5);
        const tierK = 0.45 + 0.55 * Math.min(1, Math.max(0, (py - y0) / Math.max(h, 0.2)));
        const sideR = 0.80 + 0.20 * Math.hypot(nx, ny);
        return upK * tierK * sideR;
      },
    });
    parts.push(cone);
  }

  for (const g of parts) g.translate(x, 0, z);
  return parts;
}

/** Build broken moonlit stone archway ruin at north clearing edge (Reference 01 composition). */
function buildRuinedArch(rng, x, z) {
  const parts = [];
  const colOff = 3.2;
  for (const side of [-1, 1]) {
    const h = side < 0 ? 4.3 : 3.9;
    const col = prep(new THREE.CylinderGeometry(0.46, 0.58, h, 7, 4));
    col.translate(side * colOff, h * 0.5, 0);
    lumpy(col, 0.08, 1.6, side * 19 + 5);
    carve(col, {
      col: (px, py, pz) => mul(STONE, 0.8 + 0.4 * fbm2(px * 1.6, pz * 1.6 + py, 2)),
      moss: (_px, py, _pz, _nx, ny) => (py < 0.7 ? 0.65 : ny > 0.55 ? 0.75 : 0.15),
      ao: (_px, py) => 0.55 + 0.45 * Math.min(1, py / 2.2),
    });
    parts.push(col);

    // Pedestal base
    const ped = prep(new THREE.BoxGeometry(1.55, 0.55, 1.55));
    ped.translate(side * colOff, 0.275, 0);
    carve(ped, {
      col: mul(STONE, 0.92),
      moss: (_px, _py, _pz, _nx, ny) => (ny > 0.6 ? 0.55 : 0.4),
      ao: 0.9,
    });
    parts.push(ped);
  }

  // Cracked spanning lintel resting primarily over west pillar + cantilevered center
  const lintel = prep(new THREE.BoxGeometry(5.6, 0.72, 1.15, 4, 2, 2));
  lumpy(lintel, 0.11, 1.9, rng() * 50);
  lintel.rotateZ(0.06);
  lintel.translate(-0.75, 4.35, 0);
  carve(lintel, {
    col: (px, py, pz) => mul(STONE, 0.85 + 0.35 * fbm2(px * 1.3, pz * 1.3 + py, 2)),
    moss: (_px, _py, _pz, _nx, ny) => (ny > 0.45 ? 0.75 : 0.12),
    ao: 0.85,
  });
  parts.push(lintel);

  for (const g of parts) g.translate(x, 0, z);
  return parts;
}

export function createCinemaArena(U, colliders) {
  const rng = mulberry32(CONFIG.seed + 9187);
  const group = new THREE.Group();
  group.name = 'cinemaArena';

  const treeGeos = [];
  const stoneGeos = [];
  const slabGeos = [];
  const propGeos = [];
  const treeSpots = [];
  const bare = [];
  const slabs = [];
  const breakables = [];
  const pathPoints = [];

  // 1. Winding ancient flagstone trail from south bonfire north onto raised lake pier causeway
  for (let z = 20.4; z >= -0.6; z -= 1.82) {
    const px = cinemaPathX(z) + range(rng, -0.28, 0.28);
    const w = range(rng, 1.38, 2.08);
    const d = range(rng, 1.08, 1.55);
    const yaw = range(rng, -0.32, 0.32);
    const slab = buildFlagstone(rng, px, z, w, d, yaw);
    slabGeos.push(slab.geo);
    slabs.push({ x: px, z, r: Math.max(w, d) * 0.58, outline: slab.outline });
    pathPoints.push({ x: px, z, r: 2.15 });
    bare.push({ x: px, z, r: 1.55 });
  }
  // Stone causeway pier jutting slightly out into the southern shallow lake margin (above waterY = 0.14)
  for (let z = -1.9; z >= -4.2; z -= 1.35) {
    const px = 0.65 + (z + 2.0) * 0.15;
    const slab = buildFlagstone(rng, px, z, 2.1, 1.42, range(rng, -0.14, 0.14));
    slab.geo.translate(0, 0.16, 0);
    slabGeos.push(slab.geo);
    slabs.push({ x: px, z, r: 1.15, outline: slab.outline });
  }

  // Ruined sanctuary flagstones submerged slightly along northern archway shoals
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI + range(rng, -0.15, 0.15);
    const rad = range(rng, 1.4, 3.8);
    const sx = CINEMA_ARENA.arch.x + Math.cos(ang) * rad;
    const sz = CINEMA_ARENA.arch.z + 1.5 + Math.sin(ang) * rad * 0.55;
    const slab = buildFlagstone(rng, sx, sz, range(rng, 1.2, 1.85), range(rng, 0.95, 1.4), range(rng, -0.45, 0.45));
    slab.geo.translate(0, 0.03, 0);
    slabGeos.push(slab.geo);
  }

  // 2. Northern Ruined Archway framing lake reflections + mossy sanctuary boulders
  const arch = CINEMA_ARENA.arch;
  stoneGeos.push(...buildRuinedArch(rng, arch.x, arch.z));
  colliders.add(arch.x - 3.2, arch.z, 0.9, 'stone');
  colliders.add(arch.x + 3.2, arch.z, 0.9, 'stone');
  bare.push({ x: arch.x - 3.2, z: arch.z, r: 1.3 });
  bare.push({ x: arch.x + 3.2, z: arch.z, r: 1.3 });

  // Sunken ruin colonnade & broken shrine pediment framing east shore reflections
  stoneGeos.push(buildStandingStone(rng, 10.6, -13.2, { h: 3.3, w: 0.95, d: 0.85, yaw: -0.42, fallen: false, broken: true }));
  stoneGeos.push(buildStandingStone(rng, 8.8, -15.6, { h: 2.4, w: 0.85, d: 0.78, yaw: 0.24, fallen: false, broken: true }));
  stoneGeos.push(buildStandingStone(rng, 12.1, -10.8, { h: 1.9, w: 0.76, d: 0.72, yaw: 0.85, fallen: true, broken: true }));
  colliders.add(10.6, -13.2, 0.72, 'stone');
  colliders.add(8.8, -15.6, 0.65, 'stone');

  // Weathered stone lantern plinth + glowing brazier cap overlooking the south pier
  const lp = CINEMA_ARENA.pierLantern;
  stoneGeos.push(buildStandingStone(rng, lp.x, lp.z, { h: 1.35, w: 0.56, d: 0.56, yaw: 0.15, fallen: false, broken: false }));
  const brazier = prep(new THREE.OctahedronGeometry(0.18, 0));
  brazier.translate(lp.x, 1.44, lp.z);
  paint(brazier, { col: [1.15, 0.52, 0.14], flag: FLAG.ART_PROP, sway: 0, ao: 1.0 });
  propGeos.push(brazier);
  colliders.add(lp.x, lp.z, 0.45, 'stone');
  bare.push({ x: lp.x, z: lp.z, r: 0.85 });

  // Scattered mossy boulders outside deep lake basin creating depth framing
  const ruinPlacements = [
    [-7.8, 7.5, 1.25], [8.8, 6.2, 1.15], [-10.8, 0.5, 1.38],
    [13.8, -1.8, 1.32], [14.8, -9.2, 1.25], [9.2, -16.8, 1.15],
    [-12.8, 12.5, 1.15], [12.4, 13.8, 1.08],
  ];
  for (const [bx, bz, r] of ruinPlacements) {
    stoneGeos.push(buildBoulder(rng, bx, bz, r));
    colliders.add(bx, bz, r * 0.85, 'boulder');
    bare.push({ x: bx, z: bz, r: r * 1.1 });
  }

  // Breakable flanking obelisks in southern sparring meadow (clear of lake)
  for (const [sx, sz, rot] of [[-7.6, 2.2, 0.28], [8.4, 1.6, -0.32]]) {
    const stone = buildStandingStone(rng, sx, sz, { h: 2.8, w: 1.0, d: 0.72, yaw: rot, fallen: false, broken: true });
    breakables.push({
      kind: 'stone', mat: 'stone', look: 'prop', x: sx, z: sz, r: 0.62, h: 2.8,
      geos: [stone], colliders: [colliders.add(sx, sz, 0.62, 'stone')],
      broken: { geos: buildRubble(rng, sx, sz, 0.55, { h: 0.5 }), r: 0.45 },
      lift: 1.4,
    });
  }

  // 3. Foreground/Midground/Perimeter Custom Cypress Grove (strictly outside lake basin)
  const midTrees = [
    [-6.8, 16.5, 1.05], [7.2, 15.8, 0.98], [-9.4, 10.2, 1.18], [9.6, 9.6, 1.12],
    [-6.6, 3.8, 0.96], [7.4, 3.2, 1.08], [-12.6, -1.6, 1.24], [14.6, 1.8, 1.22],
    [-13.4, -7.8, 1.26], [15.2, -5.8, 1.25], [-14.2, -14.8, 1.3], [13.8, -15.4, 1.26],
  ];
  for (let i = 0; i < midTrees.length; i++) {
    const [tx, tz, s] = midTrees[i];
    if (inCinemaLake(tx, tz, 1.04)) continue;
    const parts = buildCypressTree(rng, tx, tz, s);
    treeSpots.push({ x: tx, z: tz, r: 1.85 * s });
    bare.push({ x: tx, z: tz, r: 0.85 * s });
    if (i < 6) {
      breakables.push({
        kind: 'tree', mat: 'wood', look: 'grid', x: tx, z: tz, r: 0.52 * s, h: geosHeight(parts),
        geos: parts, colliders: [colliders.add(tx, tz, 0.48 * s, 'trunk')],
        broken: { geos: buildStump(rng, tx, tz, s * 0.92), r: 0.46 * s },
        leafy: 0.7,
      });
    } else {
      treeGeos.push(...parts);
      colliders.add(tx, tz, 0.48 * s, 'trunk');
    }
  }

  // Dense outer cypress woodland framing r = 18.5..40 m (preserving cliff waterfall, arch sightline, and lake)
  for (let i = 0; i < 68; i++) {
    const a = (i / 68) * TAU + range(rng, -0.04, 0.04);
    const rad = range(rng, 18.5, 40.0);
    const tx = Math.cos(a) * rad;
    const tz = Math.sin(a) * rad;
    if (inCinemaLake(tx, tz, 1.08)) continue;
    if (tz > 18 && Math.abs(tx) < 5.5) continue; // keep bonfire entry open
    if (tz < -14 && tx > -9.5 && tx < 6.5 && rad < 25) continue; // keep waterfall + arch sightlines clear
    const s = range(rng, 0.92, 1.48);
    treeGeos.push(...buildCypressTree(rng, tx, tz, s));
    if (rad < 30) colliders.add(tx, tz, 0.46 * s, 'trunk');
    treeSpots.push({ x: tx, z: tz, r: 1.9 * s });
    if (i % 5 === 0 && rad < 27) {
      const bx = tx * 0.89 + range(rng, -1.2, 1.2);
      const bz = tz * 0.89 + range(rng, -1.2, 1.2);
      if (!inCinemaLake(bx, bz, 1.04)) stoneGeos.push(buildBoulder(rng, bx, bz, range(rng, 0.7, 1.15)));
    }
  }

  // 3b. Phase 2 Curated Hero Environment Assets (dry banks & meadows outside Moonlit Lake)
  const phase2Trees = [
    [buildMoonlitWillow, 12.2, -5.2, 1.05],
    [buildMoonlitWillow, -8.6, -5.4, 0.96],
    [buildTwistedOak, -10.8, 5.4, 1.04],
    [buildTwistedOak, 11.8, 4.6, 1.00],
    [buildBlackwoodPine, -12.6, -11.5, 1.08],
    [buildBlackwoodPine, 14.2, -13.2, 1.14],
    [buildWitheredTree, -10.4, -13.8, 1.00],
  ];
  for (const [builder, tx, tz, s] of phase2Trees) {
    if (inCinemaLake(tx, tz, 1.04)) continue;
    treeGeos.push(...builder(rng, tx, tz, s));
    colliders.add(tx, tz, 0.48 * s, 'trunk');
    treeSpots.push({ x: tx, z: tz, r: 1.9 * s });
    bare.push({ x: tx, z: tz, r: 0.95 * s });
  }

  // Moss Watchtower overlooking NE lake skyline (reflected cleanly in water)
  stoneGeos.push(...buildMossTower(rng, 12.2, -17.6, 0.90));
  colliders.add(12.2, -17.6, 1.40, 'stone');
  bare.push({ x: 12.2, z: -17.6, r: 2.1 });

  // Ancient Stone Bridge arching over the western cove bank
  stoneGeos.push(...buildStoneBridge(rng, -8.4, -2.4, 0.90));
  colliders.add(-10.2, -2.4, 0.45, 'stone');
  colliders.add(-6.6, -2.4, 0.45, 'stone');
  bare.push({ x: -8.4, z: -2.4, r: 1.8 });

  // Ancient Moon Shrine near east pier overlook with crystal rune glow
  const shrinePos = { x: 3.9, z: -0.6 };
  const shrineParts = buildAncientShrine(rng, shrinePos.x, shrinePos.z, 0.95);
  const shrineCore = shrineParts.pop();
  stoneGeos.push(...shrineParts);
  if (shrineCore) propGeos.push(shrineCore);
  colliders.add(shrinePos.x, shrinePos.z, 0.72, 'stone');
  bare.push({ x: shrinePos.x, z: shrinePos.z, r: 1.15 });

  // 4. Bonfire Shrine at south entrance + target pad
  const bf = CINEMA_ARENA.bonfire;
  propGeos.push(...buildBonfire(rng, bf.x, bf.z));
  colliders.add(bf.x, bf.z, 0.75, 'bonfire');
  bare.push({ x: bf.x, z: bf.z, r: 1.85 });

  const pad = prep(new THREE.CylinderGeometry(0.85, 0.95, 0.06, 8));
  pad.translate(0.4, 0.02, 5.5);
  carve(pad, { col: mul(STONE, 1.08), moss: 0.18, ao: 0.9 });
  slabGeos.push(pad);

  // 5. Moonlit Sanctuary Reflective Lake, NW Waterfall & Shoreline Reeds
  const water = buildCinemaWater(rng, U, colliders, { stoneGeos, slabGeos, bare });
  if (water.reedGeo) treeGeos.push(water.reedGeo);

  const treeMat = createDragonObjectMaterial(U, { fadeNearPlayer: true, side: THREE.DoubleSide, push: true });
  treeMat.uniforms?.uPushK?.value?.set?.(1.55, 0.72, 1.75, 1.08);
  const stoneMat = createPropArtMaterial(U, { fadeNearPlayer: true });
  const slabMat = createCarvedGlyphMaterial(U, { ...SLAB_LOOK, dpFloor: '0', viewPitch: CONFIG.camera.pitch });

  const addMerged = (geos, m, name) => {
    if (!geos.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(geos), m);
    mesh.name = name;
    group.add(mesh);
  };
  addMerged(treeGeos, treeMat, 'cinemaTrees');
  addMerged(propGeos, treeMat, 'cinemaProps');
  addMerged(stoneGeos, stoneMat, 'cinemaStones');
  addMerged(slabGeos, slabMat, 'cinemaFlagstones');
  markCaster(group);
  // Water & waterfall attach AFTER markCaster so reflective pond does not cast shadow geometry
  group.add(water.group);

  // Dynamic 11th Hour Glyph Studio authored placements inside Cinema Grove
  const studioGroup = new THREE.Group();
  studioGroup.name = 'cinemaGlyphStudioPlacements';
  group.add(studioGroup);
  const studioPlaced = [];
  const spawnStudioAsset = (asset, x, z, _game, { scale = 1, yaw = 0 } = {}) => {
    if (!asset?.cells?.length) return null;
    const mesh = buildGlyphAssetMesh(asset, U, { x, y: 0, z, scale, yaw });
    studioGroup.add(mesh);
    const col = asset.collisionRadius > 0.08 ? colliders.add(x, z, asset.collisionRadius * scale, 'studio') : null;
    const entry = { id: asset.id, name: asset.name, x, z, mesh, collider: col };
    studioPlaced.push(entry);
    return entry;
  };
  const clearStudioAssets = () => {
    const count = studioPlaced.length;
    while (studioPlaced.length) {
      const item = studioPlaced.pop();
      studioGroup.remove(item.mesh);
      item.mesh.geometry?.dispose?.();
      item.mesh.material?.dispose?.();
      if (item.collider) colliders.remove(item.collider);
    }
    return count;
  };

  // Ambient fireflies, warm shrine glow & Moonlit Lake controller
  let dustSys = null;
  let dustAcc = 0;
  const shrineLights = [];
  const ambience = {
    water,
    setup(game) {
      water.setup(game);
      dustSys = new GlyphParticles(game.U, { max: 88, additive: true });
      game.pipeline?.registerParticles?.(dustSys);
      // Warm bonfire illumination (#c48640), subtle shore pier lantern ember, + cool moonlight on broken archway
      const bfLight = game.lights?.add?.({ x: bf.x, y: 1.4, z: bf.z, color: [0.96, 0.56, 0.22], intensity: 2.35, radius: 14.5, flicker: 0.15 });
      if (bfLight) shrineLights.push(bfLight);
      const lp = CINEMA_ARENA.pierLantern;
      const pierLight = game.lights?.add?.({ x: lp.x, y: 1.55, z: lp.z, color: [0.98, 0.60, 0.26], intensity: 1.35, radius: 8.2, flicker: 0.12 });
      if (pierLight) shrineLights.push(pierLight);
      const ruinLight = game.lights?.add?.({ x: arch.x, y: 3.3, z: arch.z + 1.0, color: [0.54, 0.70, 0.80], intensity: 0.82, radius: 10.5, flicker: 0.03 });
      if (ruinLight) shrineLights.push(ruinLight);
      const moonShrineLight = game.lights?.add?.({ x: shrinePos.x, y: 3.1, z: shrinePos.z, color: [0.38, 0.82, 1.0], intensity: 1.05, radius: 7.5, flicker: 0.04 });
      if (moonShrineLight) shrineLights.push(moonShrineLight);
    },
    setVisible(on) {
      water.setVisible(on);
      studioGroup.visible = !!on;
      if (dustSys?.mesh) dustSys.mesh.visible = !!on;
    },
    update(dt, game) {
      water.update(dt, game);
      dustSys?.update(dt, game.time);
      if (!dustSys) return;
      dustAcc += dt * 4.8;
      while (dustAcc >= 1) {
        dustAcc -= 1;
        const fx = (Math.random() - 0.5) * 26;
        const fz = -18 + Math.random() * 40;
        dustSys.spawn({
          x: fx,
          y: 0.38 + Math.random() * 1.45,
          z: fz,
          vx: (Math.random() - 0.5) * 0.25,
          vy: 0.12 + Math.random() * 0.22,
          vz: (Math.random() - 0.5) * 0.25,
          life: 2.2 + Math.random() * 1.6,
          size: 0.11,
          sizeEnd: 0.04,
          glyph: '*.',
          color: Math.random() < 0.35 ? [1.2, 0.78, 0.34] : [0.55, 0.88, 0.62],
          colorEnd: [0.22, 0.38, 0.25],
          alpha: 0.68,
          alphaEnd: 0,
          drag: 1.1,
        });
        if (Math.random() < 0.45) {
          dustSys.spawn({
            x: lp.x + (Math.random() - 0.5) * 0.24,
            y: 1.48,
            z: lp.z + (Math.random() - 0.5) * 0.24,
            vx: (Math.random() - 0.5) * 0.14,
            vy: 0.52 + Math.random() * 0.35,
            vz: (Math.random() - 0.5) * 0.14,
            life: 0.85 + Math.random() * 0.5,
            size: 0.12,
            sizeEnd: 0.03,
            glyph: '^*.',
            color: [1.45, 0.72, 0.22],
            colorEnd: [0.55, 0.18, 0.04],
            alpha: 0.85,
            alphaEnd: 0,
            drag: 0.9,
          });
        }
      }
    },
  };

  return {
    group,
    treeSpots,
    bare,
    slabs,
    pathPoints,
    nest: { x: 0.4, z: 5.5 },
    bonfire: { x: bf.x, z: bf.z },
    material: treeMat,
    stoneMaterial: stoneMat,
    slabMaterial: slabMat,
    breakables,
    water,
    edge: { base: 29 },
    ambience,
    spawnStudioAsset,
    clearStudioAssets,
    placedStudioCount: () => studioPlaced.length,
    // Organic forest clearing & clusters modulate standing grass naturally right up to the curved lake bank
    grass: {
      height: 1.14,
      density: (x, z) => {
        const lr = lakeNormRadius(x, z);
        if (lr < 1.0) return 0.0;
        const shoreRamp = lr < 1.14 ? (lr - 1.0) / 0.14 : 1.0;
        const px = cinemaPathX(z);
        if (z <= 21.5 && z >= -4.2) {
          const pd = Math.abs(x - px);
          if (pd < 1.15) return 0.05 * shoreRamp;
          if (pd < 2.25) return (0.34 + 0.48 * ((pd - 1.15) / 1.1)) * shoreRamp;
        }
        return shoreRamp;
      },
    },
  };
}

export const CINEMA_WORLD = Object.freeze({
  arenaRadius: 30,
  playerBound: 30,
  dragonBound: 24,
  bonfire: { ...CINEMA_ARENA.bonfire },
  playerSpawn: { x: 0.5, z: 18.2 },
  shoreView: { x: 0.5, z: -2.0 },
  waterfallView: { x: -3.2, z: -13.4 },
  lakeCenter: { x: CINEMA_LAKE.x, z: CINEMA_LAKE.z },
  dragonSleep: { x: 0.4, z: 4.0, yaw: 0 },
  bossTriggerZ: -999,
  wakeRadius: -1,
});
