import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FLAG, createDragonObjectMaterial, createCarvedGlyphMaterial, createPropArtMaterial } from '../render/materials.js';
import { markCaster } from '../render/pipeline.js';
import { GlyphParticles } from '../render/particles.js';
import { mulberry32, range } from '../core/rng.js';
import { CONFIG } from '../core/config.js';
import { TAU } from '../core/math.js';
import {
  prep, paint, carve, slabGeometry, mul, STONE, SLAB_LOOK,
  buildDeadTree, buildStandingStone, buildBoulder, buildFlagstone,
  buildBonfire, buildStump, buildRubble, geosHeight,
} from './forest.js';
import { buildTestingWaterfall, WATERFALL_SPOT } from './testingWaterfall.js';
import { buildArmorStandPavilion } from './openWorldStructures.js';
import { buildGeologyByType } from './nature/geology.js';
import { buildVegetationByType } from './nature/vegetation.js';

/**
 * Isolated Testing Grounds arena (`?level=testing`).
 * Reuses Cinderwood stone, flagstone, bonfire, and woodland crafts around a clean
 * r = 21 m sparring glade with NO boss nest or center obstructions so weapons,
 * projectiles, weather, and summoned Skeleton mobs can be tested freely.
 */
export const TESTING_ARENA = Object.freeze({
  center: { x: 0, z: -2 },
  bonfire: { x: 0, z: 24 },
  beacons: [
    { x: -13, z: -13 },
    { x: 13, z: -13 },
    { x: -15, z: 11 },
    { x: 15, z: 11 },
  ],
});

function buildBeaconStone(rng, x, z) {
  const base = prep(new THREE.CylinderGeometry(0.42, 0.56, 2.2, 6));
  base.translate(0, 1.1, 0);
  carve(base, {
    col: mul(STONE, 0.9),
    moss: (_px, py) => (py < 0.45 ? 0.55 : 0.1),
    ao: (_px, py) => 0.6 + 0.4 * Math.min(1, py / 2.0),
  });
  base.translate(x, 0, z);
  const cap = prep(new THREE.BoxGeometry(0.82, 0.16, 0.82));
  cap.translate(x, 2.24, z);
  paint(cap, { col: mul(STONE, 1.05), flag: FLAG.ART_PROP, ao: 0.95 });
  return { stone: base, cap };
}

export function createTestingArena(U, colliders) {
  const rng = mulberry32(CONFIG.seed + 7331);
  const group = new THREE.Group();
  group.name = 'testingArena';

  const treeGeos = [];
  const stoneGeos = [];
  const slabGeos = [];
  const propGeos = [];
  const treeSpots = [];
  const bare = [];
  const slabs = [];
  const breakables = [];
  const beaconFlames = [];

  // Open sparring plaza flagstones near origin (walkable, subtle spacing cues)
  const C = TESTING_ARENA.center;
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU + range(rng, -0.08, 0.08);
    const ring = i < 10 ? 4.2 + range(rng, -0.4, 0.4) : 9.4 + range(rng, -0.6, 0.6);
    const x = C.x + Math.cos(a) * ring;
    const z = C.z + Math.sin(a) * ring;
    const w = range(rng, 1.05, 1.65), d = range(rng, 0.85, 1.45);
    const slab = buildFlagstone(rng, x, z, w, d, a + Math.PI * 0.5);
    slabGeos.push(slab.geo);
    slabs.push({ x, z, r: Math.max(w, d) * 0.62, outline: slab.outline });
  }
  // Approach stepping stones from bonfire north into plaza
  for (let z = 11; z <= 21; z += 2.2) {
    const x = range(rng, -0.5, 0.5);
    const slab = buildFlagstone(rng, x, z, 1.4, 1.15, range(rng, -0.25, 0.25));
    slabGeos.push(slab.geo);
    slabs.push({ x, z, r: 0.9, outline: slab.outline });
  }

  // Carved sanctuary stone pads & grass-cleared aprons under all 5 Story NPCs
  const npcPads = [
    { x: -6.8, z: 15.8, yaw: 0.52, r: 2.55 },
    { x: -7.8, z: 8.8, yaw: 0.95, r: 2.35 },
    { x: 6.8, z: 15.8, yaw: -0.52, r: 2.45 },
    { x: 7.8, z: 8.8, yaw: -0.95, r: 2.35 },
    { x: 0.0, z: 5.2, yaw: 0.0, r: 2.4 },
  ];
  for (const np of npcPads) {
    const pad = buildFlagstone(rng, np.x, np.z, 2.55, 2.25, np.yaw);
    slabGeos.push(pad.geo);
    slabs.push({ x: np.x, z: np.z, r: 1.45, outline: pad.outline });
    bare.push({ x: np.x, z: np.z, r: np.r });
  }

  // Four carved ember beacons framing the sparring ring
  for (const b of TESTING_ARENA.beacons) {
    const { stone, cap } = buildBeaconStone(rng, b.x, b.z);
    stoneGeos.push(stone);
    propGeos.push(cap);
    colliders.add(b.x, b.z, 0.65, 'stone');
    bare.push({ x: b.x, z: b.z, r: 1.4 });
    beaconFlames.push({ x: b.x, y: 2.55, z: b.z });
  }

  // Standing stone circle around perimeter (r = 22.5 m, gap at south bonfire path & north waterfall sanctuary)
  const ringR = 22.5;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + 0.14;
    const x = Math.cos(a) * ringR;
    const z = Math.sin(a) * ringR;
    if (z > 15 && Math.abs(x) < 6.5) continue;
    if (z < -13 && Math.abs(x) < 9.5) continue;
    const broken = i % 3 === 1;
    const h = broken ? range(rng, 1.6, 2.3) : range(rng, 2.9, 4.1);
    const w = range(rng, 1.05, 1.45), d = range(rng, 0.65, 0.88);
    const yaw = -a + Math.PI / 2 + range(rng, -0.15, 0.15);
    const stone = buildStandingStone(rng, x, z, { h, w, d, yaw, fallen: false, broken });
    const r = Math.max(w, d) * 0.62;
    breakables.push({
      kind: 'stone', mat: 'stone', look: 'prop', x, z, r, h,
      geos: [stone], colliders: [colliders.add(x, z, r, 'stone')],
      broken: { geos: buildRubble(rng, x, z, r * 0.9, { h: 0.55 }), r: r * 0.68 },
      lift: 1.6,
    });
  }

  // Outer perimeter dead trees, stumps, and boulders (r = 26..44 m) leaving clean frame inside
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * TAU + range(rng, -0.05, 0.05);
    const rad = range(rng, 26.5, 42);
    const x = Math.cos(a) * rad;
    const z = Math.sin(a) * rad;
    if (z > 20 && Math.abs(x) < 7) continue;
    if (z < -14 && Math.abs(x) < 9.5) continue;
    const s = range(rng, 0.85, 1.35);
    treeGeos.push(...buildDeadTree(rng, x, z, s));
    if (rad < 31.5) colliders.add(x, z, 0.44 * s, 'trunk');
    treeSpots.push({ x, z, r: 1.8 * s });
    if (i % 3 === 0 && rad < 33) {
      const rx = x + Math.cos(a + 0.3) * 2.1;
      const rz = z + Math.sin(a + 0.3) * 2.1;
      const sz = range(rng, 0.75, 1.3);
      stoneGeos.push(buildBoulder(rng, rx, rz, sz));
      if (rad < 30.5) colliders.add(rx, rz, sz * 0.82, 'boulder');
    } else if (i % 4 === 1) {
      treeGeos.push(...buildStump(rng, x * 0.92, z * 0.92, s * 0.85));
    }
  }

  // Bonfire at south entrance
  const bf = TESTING_ARENA.bonfire;
  propGeos.push(...buildBonfire(rng, bf.x, bf.z));
  colliders.add(bf.x, bf.z, 0.75, 'bonfire');
  bare.push({ x: bf.x, z: bf.z, r: 1.8 });

  // North Cliff Waterfall & Moonlit Reflective Pond (exclusive to Testing Grounds)
  const waterfall = buildTestingWaterfall(rng, U, colliders, { stoneGeos, slabGeos, bare });

  // Natural Riverbank Geology, Mossy Outcrops, Fallen Logs/Branches, Soil Clearings, Ferns, Bushes, Roots & Reeds
  const wfS = WATERFALL_SPOT;
  const rockPlacements = [
    ['layered_sedimentary', wfS.pondX - 9.2, wfS.pondZ - 3.8, 1.25, 0.35, 0.72],
    ['layered_sedimentary', wfS.pondX + 9.4, wfS.pondZ - 3.4, 1.20, -0.45, 0.68],
    ['moss_rock', wfS.pondX - 8.4, wfS.pondZ + 2.4, 1.20, 0.8, 0.88],
    ['moss_rock', wfS.pondX + 8.8, wfS.pondZ + 2.0, 1.12, -0.7, 0.85],
    ['riverbank_rock', wfS.pondX - 5.8, wfS.pondZ + 6.0, 1.25, 0.25, 0.58],
    ['riverbank_rock', wfS.pondX + 2.8, wfS.pondZ + 6.8, 1.15, -0.55, 0.56],
    ['small_stones', wfS.pondX - 3.0, wfS.pondZ + 6.5, 1.25, 0.1, 0.38],
    ['small_stones', wfS.pondX + 7.2, wfS.pondZ - 0.6, 1.20, 0.9, 0.45],
    ['small_stones', wfS.pondX + 10.8, wfS.pondZ + 5.2, 1.35, 1.4, 0.42],
    ['small_stones', wfS.pondX + 12.6, wfS.pondZ + 8.2, 1.22, -0.8, 0.48],
  ];
  for (const [gType, gx, gz, gScale, gYaw, mossVal] of rockPlacements) {
    const res = buildGeologyByType(gType, rng, gx, gz, { scale: gScale, yaw: gYaw, mossOverride: mossVal });
    for (const st of res.stones ?? []) {
      st.translate(gx, 0, gz);
      stoneGeos.push(st);
    }
    bare.push({ x: gx, z: gz, r: 1.65 * gScale });
  }

  // Fallen moss-flecked branches & stumps resting organically near waterfall banks
  for (const [bx, bz, bl, br, yawB] of [
    [wfS.pondX - 8.2, wfS.pondZ + 0.6, 2.8, 0.16, 0.42],
    [wfS.pondX + 9.2, wfS.pondZ + 4.2, 2.4, 0.14, -0.58],
    [wfS.pondX - 6.4, wfS.pondZ + 6.4, 2.2, 0.13, 1.05],
  ]) {
    const log = prep(new THREE.CylinderGeometry(br * 0.78, br, bl, 7));
    log.rotateZ(Math.PI * 0.5);
    log.rotateY(yawB);
    log.translate(bx, br * 0.72, bz);
    carve(log, { col: [0.16, 0.12, 0.08], moss: 0.48, ao: 0.62 });
    stoneGeos.push(log);
    bare.push({ x: bx, z: bz, r: 1.45 });
  }

  // Framing gnarled trees along left/right ridges overlooking the gorge & river
  for (const [tx, tz, ts] of [
    [wfS.pondX - 11.4, wfS.pondZ - 6.2, 1.15],
    [wfS.pondX + 11.6, wfS.pondZ - 5.6, 1.10],
    [wfS.pondX - 12.2, wfS.pondZ + 2.8, 0.96],
  ]) {
    treeGeos.push(...buildDeadTree(rng, tx, tz, ts));
    colliders.add(tx, tz, 0.42 * ts, 'trunk');
    treeSpots.push({ x: tx, z: tz, r: 1.8 * ts });
  }

  // Shoreline ferns, bushes, reeds, moss carpets & twisted roots around pond & creek banks
  const floraSpots = [
    ['ferns', wfS.pondX - 7.2, wfS.pondZ - 2.6, 1.30],
    ['ferns', wfS.pondX + 7.6, wfS.pondZ - 2.2, 1.32],
    ['ferns', wfS.pondX - 6.2, wfS.pondZ + 5.2, 1.22],
    ['ferns', wfS.pondX + 5.6, wfS.pondZ + 5.9, 1.25],
    ['broad_bush', wfS.pondX - 9.8, wfS.pondZ - 0.8, 1.28],
    ['broad_bush', wfS.pondX + 10.2, wfS.pondZ - 0.5, 1.24],
    ['broad_bush', wfS.pondX - 8.6, wfS.pondZ + 5.6, 1.12],
    ['reeds', wfS.pondX - 7.4, wfS.pondZ + 3.6, 1.20],
    ['reeds', wfS.pondX + 6.8, wfS.pondZ + 4.0, 1.18],
    ['reeds', wfS.pondX + 9.6, wfS.pondZ + 5.8, 1.24],
    ['reeds', wfS.pondX + 12.4, wfS.pondZ + 9.4, 1.15],
    ['ground_moss', wfS.pondX - 4.8, wfS.pondZ + 6.7, 1.50],
    ['ground_moss', wfS.pondX + 4.2, wfS.pondZ + 7.1, 1.45],
    ['twisted_roots', wfS.pondX - 8.8, wfS.pondZ + 4.4, 1.28],
    ['twisted_roots', wfS.pondX + 9.2, wfS.pondZ - 4.4, 1.22],
  ];
  for (const [vType, vx, vz, vScale] of floraSpots) {
    const veg = buildVegetationByType(vType, rng, vx, vz, { scale: vScale });
    for (const p of veg.woods ?? []) {
      p.translate(vx, 0, vz);
      treeGeos.push(p);
    }
    for (const g of veg.glow ?? []) {
      g.translate(vx, 0, vz);
      propGeos.push(g);
    }
  }
  // Exposed rocky soil patches separating grass clumps along the pond approach & creek
  for (const [bx, bz, br] of [
    [wfS.pondX - 4.0, wfS.pondZ + 6.8, 2.5],
    [wfS.pondX + 0.8, wfS.pondZ + 7.5, 2.7],
    [wfS.pondX + 9.2, wfS.pondZ + 3.8, 2.5],
    [wfS.pondX + 11.8, wfS.pondZ + 8.6, 2.4],
    [-4.8, 18.2, 2.2],
    [5.2, 17.5, 2.3],
  ]) {
    bare.push({ x: bx, z: bz, r: br });
  }

  // Gothic Armory Pavilion (`OPEN_ARMOR_STANDS[1]`: -11.5, 19.5) for live costume & blade inspection
  buildArmorStandPavilion(rng, -11.5, 19.5, 0.56, { stoneGeos, woodGeos: stoneGeos, glowGeos: propGeos, slabGeos, bare, colliders });

  // Target center pad hint (subtle square marker stones at origin)
  const centerPad = prep(slabGeometry([[-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]], { top: 0.025, inset: 0.05, drop: 0.02 }));
  centerPad.translate(C.x, 0, C.z);
  carve(centerPad, { col: mul(STONE, 1.12), ao: 0.9, moss: 0.05 });
  slabGeos.push(centerPad);

  const treeMat = createDragonObjectMaterial(U, { fadeNearPlayer: true, side: THREE.DoubleSide });
  const stoneMat = createPropArtMaterial(U, { fadeNearPlayer: true });
  const slabMat = createCarvedGlyphMaterial(U, { ...SLAB_LOOK, viewPitch: CONFIG.camera.pitch });

  const addMerged = (geos, m, name) => {
    if (!geos.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(geos), m);
    mesh.name = name;
    group.add(mesh);
  };
  addMerged(treeGeos, treeMat, 'trees');
  addMerged(propGeos, treeMat, 'props');
  addMerged(stoneGeos, stoneMat, 'stones');
  addMerged(slabGeos, slabMat, 'flagstones');
  markCaster(group);
  // Add translucent water meshes after markCaster so they do not cast opaque rectangular moon shadows
  group.add(waterfall.group);

  // Subtle amber beacon lights & rising sparks so the glade stays atmospheric in rain/storms
  let sparkSys = null;
  let sparkAcc = 0;
  const beaconLights = [];
  const ambience = {
    setup(game) {
      waterfall.setup(game);
      sparkSys = new GlyphParticles(game.U, { max: 96, additive: true });
      game.pipeline?.registerParticles?.(sparkSys);
      for (const b of beaconFlames) {
        const l = game.lights?.add?.({ x: b.x, y: b.y + 0.3, z: b.z, color: [1.0, 0.52, 0.18], intensity: 2.1, radius: 13, flicker: 0.16 });
        if (l) beaconLights.push(l);
      }
    },
    setVisible(on) {
      waterfall.setVisible(on);
      if (sparkSys?.mesh) sparkSys.mesh.visible = !!on;
    },
    update(dt, game) {
      waterfall.update(dt, game);
      sparkSys?.update(dt, game.time);
      if (!sparkSys) return;
      sparkAcc += dt * 10;
      while (sparkAcc >= 1) {
        sparkAcc -= 1;
        const b = beaconFlames[Math.floor(Math.random() * beaconFlames.length)];
        sparkSys.spawn({
          x: b.x + (Math.random() - 0.5) * 0.28,
          y: b.y,
          z: b.z + (Math.random() - 0.5) * 0.28,
          vx: (Math.random() - 0.5) * 0.35,
          vy: 0.8 + Math.random() * 0.85,
          vz: (Math.random() - 0.5) * 0.35,
          life: 0.75 + Math.random() * 0.5,
          size: 0.16,
          sizeEnd: 0.04,
          glyph: '*+.',
          color: [2.2, 1.05, 0.32],
          colorEnd: [0.6, 0.15, 0.02],
          alpha: 0.9,
          alphaEnd: 0,
          drag: 1.8,
        });
      }
    },
  };

  const testingGrass = {
    density: (x, z) => {
      // Natural patchy meadow: thins cleanly near soil clearings & rocky waterfall banks instead of uniform blanket
      const patch = 0.5 + 0.5 * (Math.sin(x * 0.44 + Math.cos(z * 0.37)) * 0.6 + Math.cos(z * 0.52 - x * 0.28) * 0.4);
      const bankDist = Math.hypot((x - wfS.pondX) / (wfS.pondRx + 3.6), (z - wfS.pondZ) / (wfS.pondRz + 3.6));
      const bankThin = bankDist < 1.38 ? (0.28 + 0.72 * Math.max(0, (bankDist - 0.84) / 0.54)) : 1.0;
      return (0.36 + 0.64 * patch * patch) * bankThin;
    },
    height: 1.0,
  };

  return {
    group,
    treeSpots,
    bare,
    slabs,
    grass: testingGrass,
    nest: { x: C.x, z: C.z },
    bonfire: { x: bf.x, z: bf.z },
    material: treeMat,
    stoneMaterial: stoneMat,
    slabMaterial: slabMat,
    breakables,
    edge: { base: 28 },
    ambience,
    waterfall,
  };
}

export const TESTING_WORLD = Object.freeze({
  arenaRadius: 28,
  playerBound: 28,
  dragonBound: 22,
  bonfire: { ...TESTING_ARENA.bonfire },
  playerSpawn: { x: 0.6, z: TESTING_ARENA.bonfire.z - 1.8 },
  dragonSleep: { x: TESTING_ARENA.center.x, z: TESTING_ARENA.center.z, yaw: 0 },
  bossTriggerZ: -999,
  wakeRadius: -1,
});
