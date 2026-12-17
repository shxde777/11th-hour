import * as THREE from 'three';
import { range, fbm2 } from '../core/rng.js';
import { TAU } from '../core/math.js';
import { FLAG } from '../render/materials.js';
import {
  prep, carve, paint, slabGeometry, mul, STONE,
  buildDeadTree, buildStandingStone, buildBoulder, buildFlagstone, buildBonfire, buildStump,
} from './forest.js';
import {
  buildElderWyrm, buildCinderTree, buildCinderStump,
  buildSectGate, buildCauldron, buildSpike, buildGreatFox, buildSpiritGate,
} from './landmarks.js';
import { buildPillar, buildLantern } from './courtyard.js';
import {
  buildAncientRuinedChapel,
  buildBlacksmithWorkshop,
  buildAbandonedHouse,
  buildFortifiedGatehouse,
  buildGrandGothicCastle,
  buildRuinedWatchtower,
  buildAncientGothicBridge,
} from './architecture/benchmarks.js';
import {
  buildClocktowerMonument,
  buildMedievalTavernInn,
  buildFoxfireTemple,
  buildArcaneLibrary,
  buildObsidianFortress,
  buildSkybreakCitadel,
  buildHalcyonPalace,
  buildCathedralOfGlass,
  buildDimensionalGateway,
  buildSubterraneanCrypt,
} from './architecture/monuments.js';
import {
  buildTreasureChest,
  buildStreetLantern,
  buildMerchantWagon,
  buildGravestoneMonument,
  buildGargoyleFountain,
  buildRunicObelisk,
  buildWoodenBarricade,
  buildWeaponRack,
  buildKnightSarcophagus,
  buildHarborDock,
  buildFishingBoat,
  buildCrystalFormation,
  buildSiegeBallista,
  buildAstralWaystone,
  buildRoadSignpost,
  buildAdventurerCamp,
  buildMechanicalLift,
  buildBrokenClockMechanism,
  buildTerrainPlateau,
} from './architecture/props.js';
import {
  buildStableBarn,
  buildMerchantStall,
  buildHealersSanctuary,
  buildAlchemistWorkshop,
  buildBarracksTrainingYard,
  buildTudorCottage,
  buildGothicWaterWell,
  buildWatermill,
  buildDungeonEntrance,
  buildGothicMausoleum,
  buildKnightMonument,
  buildCrystalCaveEntrance,
  buildBonfireSanctuaryRing,
  buildGothicAqueduct,
} from './architecture/newStructures.js';
import {
  buildObsidianThroneHall,
  buildTavernGreatHallInterior,
  buildCryptDungeonComplex,
  buildCathedralGlassInterior,
  buildPrisonDungeonInterior,
  buildAstralLibraryInterior,
} from './architecture/interiors.js';
import {
  OPEN_PONDS, roadTangentAt, nearestRoadPoint, isOnOpenRoad, isInWaterway, isInPond,
} from './openWorldLayout.js';

/**
 * Modular 3D Kingdom, Castle, House, Village, Mountain, Pond, Bridge & Biome Builder
 * (`src/world/openWorldStructures.js`).
 */

const SAFE_COL = (c, k = 1) => [c[0] * k, c[1] * k, c[2] * k];
const pushGeo = (arr, v) => {
  if (Array.isArray(v)) {
    for (const item of v) if (item) arr.push(item);
  } else if (v) arr.push(v);
};

/** Ensure a dry grassy coordinate clear of highways, rivers, and ponds (never traps interiors in roads or water). */
function resolveDrySpot(x, z, clearR = 7.0, { avoidRoad = true, avoidWater = true } = {}) {
  const ok = (px, pz) => (
    (!avoidRoad || !isOnOpenRoad(px, pz, clearR))
    && (!avoidWater || (!isInWaterway(px, pz, Math.max(2.0, clearR * 0.5)) && !isInPond(px, pz, clearR * 0.6)))
  );
  if (ok(x, z)) return { x, z };
  for (let step = 4; step <= 72; step += 4) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      const cx = x + Math.cos(a) * step;
      const cz = z + Math.sin(a) * step;
      if (ok(cx, cz)) return { x: Math.round(cx * 10) / 10, z: Math.round(cz * 10) / 10 };
    }
  }
  return { x, z };
}

/** Orient a building's `+Z` doorway porch smoothly toward the closest passing highway segment. */
function yawTowardRoad(x, z, fallbackYaw = 0) {
  const nr = nearestRoadPoint(x, z);
  if (!nr || nr.dist > 140) return fallbackYaw;
  return Math.atan2(nr.x - x, nr.z - z);
}

/** Lay a short stepping-stone entrance path connecting a doorstep `(x, z, yaw)` toward nearby turf/road. */
function addDoorwaySteppingPath(rng, x, z, yaw, startDist, count, out) {
  if (!out?.slabGeos) return;
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  for (let i = 0; i < count; i++) {
    const d = startDist + i * 2.15;
    const sx = x + sin * d + (i % 2 === 0 ? 0.16 : -0.16) * cos;
    const sz = z + cos * d - (i % 2 === 0 ? 0.16 : -0.16) * sin;
    const s = buildFlagstone(rng, sx, sz, range(rng, 1.05, 1.45), range(rng, 0.85, 1.25), yaw + range(rng, -0.18, 0.18));
    out.slabGeos.push(s.geo);
  }
}

function boxGeo(w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = prep(new THREE.BoxGeometry(w, h, d));
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}

function coneGeo(r, h, segs, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = prep(new THREE.ConeGeometry(r, h, segs));
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}

function torusGeo(r, tube, radSegs, tubSegs, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = prep(new THREE.TorusGeometry(r, tube, radSegs, tubSegs));
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}

function stoneBox(rng, w, h, d, x, y, z, col, { ry = 0, rx = 0, rz = 0, ink = 0.9, moss = 0 } = {}) {
  const g = boxGeo(w, h, d, x, y, z, rx, ry, rz);
  carve(g, {
    col: (px, py, pz) => mul(col, 0.72 + 0.42 * fbm2(px * 0.65, pz * 0.65 + py * 0.3, 2)),
    moss,
    ink,
    ao: (_px, py) => 0.48 + 0.52 * Math.min(1, Math.max(0, (py - (y - h * 0.5)) / Math.max(0.4, h))),
  });
  return g;
}

/** Brick & Timber Medieval House/Cottage with gable roof & doorway stone plinth. */
export function buildBrickCottage(rng, x, z, yaw = 0, scale = 1.0, { stoneGeos, woodGeos, colliders, wallCol = [0.22, 0.14, 0.12] }) {
  const w = 5.6 * scale, h = 3.4 * scale, d = 6.8 * scale;
  const addPart = (gw, gh, gd, lx, ly, lz, col, list, rx = 0, rz = 0) => {
    const g = boxGeo(gw, gh, gd, 0, 0, 0, rx, 0, rz);
    g.translate(lx, ly, lz);
    g.rotateY(yaw);
    g.translate(x, 0, z);
    carve(g, {
      col: (px, py, pz) => mul(col, 0.75 + 0.4 * fbm2(px * 0.9, pz * 0.9 + py * 0.5, 2)),
      moss: 0.08,
      ink: 0.95,
      ao: () => 0.85,
    });
    list.push(g);
  };
  // Brick/stone body + timber corner beams + pitched dark slate gable roof + chimney
  addPart(w, h, d, 0, h * 0.5, 0, wallCol, stoneGeos);
  addPart(w * 0.56, 0.35 * scale, d + 0.7 * scale, -w * 0.24, h + 1.05 * scale, 0, [0.10, 0.11, 0.15], woodGeos, 0, 0.62);
  addPart(w * 0.56, 0.35 * scale, d + 0.7 * scale, w * 0.24, h + 1.05 * scale, 0, [0.10, 0.11, 0.15], woodGeos, 0, -0.62);
  addPart(0.85 * scale, 2.6 * scale, 0.85 * scale, w * 0.28, h + 1.3 * scale, -d * 0.25, [0.15, 0.13, 0.14], stoneGeos);
  colliders?.add?.(x, z, Math.max(w, d) * 0.46, 'stone');
}

/** Towering Medieval Castle Keep Bastion with merlons & brick buttresses. */
export function buildCastleTower(rng, x, z, r = 3.2, h = 13.5, col = [0.18, 0.19, 0.23], { stoneGeos, colliders }) {
  stoneGeos.push(stoneBox(rng, r * 2, h, r * 2, x, h * 0.5, z, col, { moss: 0.12 }));
  stoneGeos.push(stoneBox(rng, r * 2.25, 1.4, r * 2.25, x, h + 0.7, z, mul(col, 1.1)));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      stoneGeos.push(stoneBox(rng, 1.1, 1.3, 1.1, x + sx * r * 0.9, h + 1.9, z + sz * r * 0.9, mul(col, 1.18)));
    }
  }
  colliders?.add?.(x, z, r * 1.1, 'stone');
}

/** Dramatic Faceted Mountain Peak / Hillside Crag Cluster. */
export function buildMountainCrag(rng, x, z, radius = 14, height = 26, col = [0.15, 0.16, 0.20], { stoneGeos, colliders, collide = true }) {
  const main = coneGeo(radius, height, 6, x, height * 0.46, z, 0, range(rng, 0, TAU), 0);
  carve(main, {
    col: (px, py, pz) => mul(col, 0.72 + 0.5 * fbm2(px * 0.18, pz * 0.18 + py * 0.12, 2)),
    moss: py => (py < 4 ? 0.28 : 0),
    ink: 0.9,
    ao: (_px, py) => 0.42 + 0.58 * Math.min(1, py / height),
  });
  stoneGeos.push(main);
  for (let k = 0; k < 2; k++) {
    const a = range(rng, 0, TAU);
    const sx = x + Math.cos(a) * radius * 0.55;
    const sz = z + Math.sin(a) * radius * 0.55;
    const sub = coneGeo(radius * 0.58, height * 0.62, 6, sx, height * 0.3, sz, 0, a, 0);
    carve(sub, { col: mul(col, 0.88), moss: 0.2, ink: 0.85, ao: () => 0.7 });
    stoneGeos.push(sub);
  }
  if (collide) colliders?.add?.(x, z, radius * 0.72, 'stone');
}

export function buildPlazaApron(rng, cx, cz, r, count, col = STONE, { slabGeos, bare }) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + range(rng, -0.1, 0.1);
    const rad = range(rng, Math.max(2.5, r * 0.22), r * 0.88);
    const px = cx + Math.cos(a) * rad;
    const pz = cz + Math.sin(a) * rad;
    const s = buildFlagstone(rng, px, pz, range(rng, 1.4, 2.5), range(rng, 1.1, 2.0), a + range(rng, -0.4, 0.4));
    slabGeos.push(s.geo);
  }
  const center = prep(slabGeometry([[-1.4, -1.4], [1.4, -1.4], [1.4, 1.4], [-1.4, 1.4]], { top: 0.03, inset: 0.06, drop: 0.025 }));
  center.translate(cx, 0, cz);
  carve(center, { col: mul(col, 1.15), ao: 0.9, ink: 1.0 });
  slabGeos.push(center);
  bare?.push?.({ x: cx, z: cz, r: r * 0.95 });
}

export function addBridgeGeometry(b, ctx) {
  buildAncientGothicBridge(ctx.rng, b, ctx);
}

/**
 * Gothic Fantasy Armory Pavilion (`assets/armouy stand/Gothic Fantasy Armory Pavilion.png`):
 * Stepped stone dais, corner pillars, crimson tented gable canopy with crossed-swords crest,
 * full display plate Armor Stand + shield, lantern-lit counter & wall sword/halberd/axe racks.
 */
export function buildArmorStandPavilion(rng, x, z, yaw = 0.48, { stoneGeos, woodGeos, glowGeos, slabGeos, bare, colliders }) {
  const addLocal = (w, h, d, lx, ly, lz, col, target, { rx = 0, ry = 0, rz = 0, glow = false } = {}) => {
    const g = boxGeo(w, h, d, lx, ly, lz, rx, ry, rz);
    g.rotateY(yaw);
    g.translate(x, 0, z);
    if (glow && glowGeos && target === glowGeos) {
      paint(g, { col: SAFE_COL(col, 1), flag: FLAG.ART_PROP, ao: () => 0.95 });
    } else {
      carve(g, {
        col: (px, py, pz) => mul(col, glow ? 1.15 : (0.86 + 0.26 * fbm2(px * 0.7, pz * 0.7, 2))),
        ink: glow ? 1.45 : 0.95,
        ao: () => 0.92,
      });
    }
    target.push(g);
  };

  // Grass-free stone pavilion footprint
  bare?.push?.({ x, z, r: 4.5 });

  // Stepped Stone Dais & Front Approach Steps
  addLocal(5.8, 0.32, 4.2, 0, 0.16, 0, [0.21, 0.20, 0.23], slabGeos ?? stoneGeos);
  addLocal(3.2, 0.16, 0.85, 0, 0.08, 2.35, [0.24, 0.23, 0.26], slabGeos ?? stoneGeos);

  // Four Stone Pillars with Gold Capitals & Side Arch Trims
  const gold = [0.85, 0.64, 0.24];
  const stone = [0.22, 0.20, 0.24];
  for (const sx of [-2.35, 2.35]) {
    for (const sz of [-1.65, 1.65]) {
      addLocal(0.46, 3.0, 0.46, sx, 1.82, sz, stone, stoneGeos);
      addLocal(0.60, 0.34, 0.60, sx, 0.48, sz, stone, stoneGeos);
      addLocal(0.56, 0.22, 0.56, sx, 3.36, sz, gold, stoneGeos);
      if (sz > 0) addLocal(0.18, 0.48, 0.18, sx, 4.15, sz, gold, stoneGeos);
    }
  }

  // Crimson Tattered Peaked Canopy Roof + Back Wall Panel + Hanging Scallop Banners
  const crimson = [0.46, 0.11, 0.12];
  const timber = [0.16, 0.11, 0.08];
  addLocal(3.5, 0.18, 4.5, -1.35, 3.85, 0, crimson, woodGeos, { rz: 0.44 });
  addLocal(3.5, 0.18, 4.5, 1.35, 3.85, 0, crimson, woodGeos, { rz: -0.44 });
  addLocal(0.32, 0.95, 0.32, 0, 4.95, 0, gold, stoneGeos); // Roof apex spire
  addLocal(4.6, 2.75, 0.22, 0, 1.72, -1.68, timber, woodGeos); // Back wall rackboard
  for (const bx of [-1.15, 0, 1.15]) {
    addLocal(0.58, 0.92, 0.06, bx, 2.55, -1.42, crimson, woodGeos);
  }

  // Front Gable Crossed-Swords Heater Shield Crest
  const lampList = glowGeos ?? stoneGeos;
  addLocal(1.05, 1.15, 0.16, 0, 3.72, 1.86, [0.18, 0.15, 0.18], stoneGeos);
  addLocal(0.12, 0.92, 0.08, 0, 3.74, 1.98, gold, lampList, { rz: 0.72, glow: true });
  addLocal(0.12, 0.92, 0.08, 0, 3.74, 1.98, gold, lampList, { rz: -0.72, glow: true });

  // Center Armory Counter + Back Helm Shelves + Warm Glowing Lanterns
  addLocal(2.2, 0.92, 0.78, 0.15, 0.78, 0.12, timber, woodGeos);
  addLocal(0.68, 0.72, 0.08, 0.15, 0.76, 0.54, crimson, woodGeos);
  addLocal(1.85, 0.08, 0.36, -0.35, 1.75, -1.38, timber, woodGeos);
  addLocal(1.85, 0.08, 0.36, -0.35, 2.25, -1.38, timber, woodGeos);
  for (const hx of [-0.72, -0.22]) {
    addLocal(0.24, 0.28, 0.24, hx, 1.94, -1.36, [0.42, 0.44, 0.48], stoneGeos);
    addLocal(0.22, 0.26, 0.22, hx + 0.1, 2.44, -1.36, [0.38, 0.40, 0.44], stoneGeos);
  }
  addLocal(0.20, 0.30, 0.20, -0.58, 2.90, 1.48, [1.45, 0.95, 0.32], lampList, { glow: true });
  addLocal(0.20, 0.30, 0.20, 0.58, 2.90, 1.48, [1.45, 0.95, 0.32], lampList, { glow: true });
  addLocal(0.18, 0.26, 0.18, 0.85, 1.38, 0.22, [1.55, 0.98, 0.34], lampList, { glow: true });

  // Showcase Full Plate Armor Stand (Left Foreground) + Round Leaned Buckler
  const plate = [0.34, 0.36, 0.42];
  addLocal(0.62, 0.14, 0.62, -1.55, 0.38, 0.62, [0.16, 0.15, 0.18], stoneGeos);
  addLocal(0.16, 0.72, 0.16, -1.70, 0.82, 0.62, plate, stoneGeos);
  addLocal(0.16, 0.72, 0.16, -1.40, 0.82, 0.62, plate, stoneGeos);
  addLocal(0.56, 0.68, 0.32, -1.55, 1.48, 0.62, plate, stoneGeos);
  addLocal(0.26, 0.42, 0.08, -1.55, 1.15, 0.80, crimson, woodGeos);
  addLocal(0.26, 0.24, 0.26, -1.86, 1.68, 0.62, gold, stoneGeos, { rz: 0.24 });
  addLocal(0.26, 0.24, 0.26, -1.24, 1.68, 0.62, gold, stoneGeos, { rz: -0.24 });
  addLocal(0.26, 0.30, 0.26, -1.55, 1.98, 0.62, [0.46, 0.48, 0.54], stoneGeos);
  addLocal(0.58, 0.58, 0.10, -2.02, 0.68, 1.12, gold, stoneGeos, { rx: -0.22, ry: 0.35 });

  // Wall Weapon Rack (5 Graduated Swords Right Back) + Outside Halberds (Left) + Great Axe & Banner (Right)
  for (let i = 0; i < 5; i++) {
    const sx = 0.65 + i * 0.28;
    const len = 0.78 + (i % 3) * 0.18;
    addLocal(0.06, len, 0.04, sx, 2.05, -1.48, i === 4 ? [0.82, 0.58, 1.35] : [0.72, 0.74, 0.80], lampList, { glow: true });
    addLocal(0.22, 0.05, 0.05, sx, 2.05 + len * 0.46, -1.46, gold, stoneGeos);
  }
  for (let i = 0; i < 4; i++) {
    const lx = -3.15 - i * 0.22;
    addLocal(0.06, 2.15, 0.06, lx, 1.15, -0.35 + i * 0.22, timber, woodGeos);
    addLocal(0.16, 0.42, 0.04, lx, 2.25, -0.35 + i * 0.22, [0.58, 0.60, 0.66], stoneGeos);
  }
  addLocal(0.08, 1.75, 0.08, 2.95, 0.98, 0.65, timber, woodGeos);
  addLocal(0.46, 0.52, 0.06, 2.95, 1.62, 0.65, [0.54, 0.56, 0.62], stoneGeos);
  addLocal(0.08, 3.05, 0.08, 3.45, 1.52, 0.15, gold, woodGeos);
  addLocal(0.75, 1.35, 0.06, 3.45, 2.18, 0.15, crimson, woodGeos);

  colliders?.add?.(x, z, 2.45, 'stone');
}

/** Build The Last Refuge Royal Kingdom & Castle `(0, 0)`: Gatehouses, Curtain walls, Blacksmith Workshop, Tavern/Inn, Stables, Barracks, Market, Pond & Clocktower of the Eleventh Hour. */
export function buildRefugeHub(rng, region, out) {
  const { stoneGeos, woodGeos, glowGeos, slabGeos, bare, colliders, physics } = out;
  const { x: cx, z: cz, bonfire } = region;
  const wallR = 66.0;
  // Open only the 4 aligned N/S/E/W Highway Gatehouses so the perimeter curtain wall never seals or clips highways!
  const gateAngles = [Math.PI * 0.5, -Math.PI * 0.5, 0, Math.PI];
  const nearGate = (a) => gateAngles.some((ga) => Math.abs(Math.atan2(Math.sin(a - ga), Math.cos(a - ga))) < 0.24);

  // Localized courtyard cobble plazas around center crossroads + Clocktower stair apron + bonfire hearth
  buildPlazaApron(rng, cx, cz, 14.5, 22, [0.18, 0.19, 0.23], { slabGeos, bare });
  buildPlazaApron(rng, cx, cz - 33.5, 8.5, 12, [0.18, 0.19, 0.23], { slabGeos, bare });
  buildPlazaApron(rng, bonfire.x, bonfire.z, 8.5, 12, [0.18, 0.19, 0.23], { slabGeos, bare });

  // Kingdom Outer Curtain Walls + Battlements + OBB Wall Collision (4 clean N/S/E/W highway gateways)
  const segments = 44;
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * TAU;
    if (nearGate(a)) continue;
    const wx = cx + Math.sin(a) * wallR;
    const wz = cz + Math.cos(a) * wallR;
    const yaw = a;
    stoneGeos.push(stoneBox(rng, 7.6, 5.8, 1.9, wx, 2.9, wz, [0.18, 0.18, 0.22], { ry: yaw, moss: 0.14 }));
    stoneGeos.push(stoneBox(rng, 1.6, 1.1, 2.0, wx + Math.cos(a) * 1.9, 6.3, wz - Math.sin(a) * 1.9, [0.23, 0.23, 0.28], { ry: yaw }));
    stoneGeos.push(stoneBox(rng, 1.6, 1.1, 2.0, wx - Math.cos(a) * 1.9, 6.3, wz + Math.sin(a) * 1.9, [0.23, 0.23, 0.28], { ry: yaw }));
    if (physics) physics.addBox(wx, wz, 3.8, 1.0, yaw, 'refuge_curtain');
    else colliders.add(wx, wz, 2.4, 'stone');
  }

  // 4 Fortified Gatehouses aligned strictly with N/S/E/W Highway Thresholds (passable by mounted Warhorse!)
  buildFortifiedGatehouse(rng, cx, cz + wallR, 0, 1.0, out, { regionId: 'refuge' });
  buildFortifiedGatehouse(rng, cx, cz - wallR, Math.PI, 1.0, out, { regionId: 'refuge' });
  buildFortifiedGatehouse(rng, cx + wallR, cz, Math.PI * 0.5, 1.0, out, { regionId: 'refuge' });
  buildFortifiedGatehouse(rng, cx - wallR, cz, -Math.PI * 0.5, 1.0, out, { regionId: 'refuge' });

  // Diagonal Bastion Corner Watchtowers along Kingdom Perimeter
  for (const ga of [Math.PI * 0.25, -Math.PI * 0.32, Math.PI * 0.72, -Math.PI * 0.75]) {
    const bx = cx + Math.sin(ga) * wallR;
    const bz = cz + Math.cos(ga) * wallR;
    stoneGeos.push(buildLantern(rng, bx * 0.92, bz * 0.92, ga));
    buildCastleTower(rng, bx, bz, 2.5, 11.5, [0.20, 0.21, 0.26], { stoneGeos, colliders });
  }

  // Monumental BENCHMARK #2: Medieval Blacksmith Workshop (NW grass ward beside Forgotten Blacksmith NPC at (-30, -14))
  buildBlacksmithWorkshop(rng, -34.5, -18.5, 0.36, 1.0, out, { regionId: 'refuge' });
  addDoorwaySteppingPath(rng, -34.5, -18.5, 0.36, 5.2, 3, out);

  // Reference Hub Landmark: Medieval Tavern & Inn (SE grass ward)
  buildMedievalTavernInn(rng, 39.5, 24.5, -0.52, 1.0, out, { regionId: 'refuge' });

  // Residential Half-Timber Townhouses on quiet green lawns + East Suburb Cottage cleanly South of East Road
  buildAbandonedHouse(rng, -39.0, 17.5, 0.55, 0.92, out, { regionId: 'refuge', ruined: false, lootId: null });
  buildAbandonedHouse(rng, 38.5, -36.5, -2.4, 0.95, out, { regionId: 'refuge', ruined: false, lootId: null });
  buildTudorCottage(rng, 92.0, 32.0, -2.85, 0.92, out, { regionId: 'refuge', lootId: 'refuge_cottage_chest' });
  addDoorwaySteppingPath(rng, 92.0, 32.0, -2.85, 5.0, 4, out);

  // #17-23 + #32 Citadel District Settlement Services on landscaped green lawns clear of N/S & E/W avenues
  buildStableBarn(rng, -19.5, -37.5, 0.24, 0.92, out, { regionId: 'refuge', loreId: 'refuge_stable_lore' });
  buildMerchantStall(rng, 17.5, 13.5, 0.32, 0.92, out, { regionId: 'refuge', clothCol: [0.68, 0.14, 0.12], lootId: 'refuge_market_chest' });
  buildMerchantStall(rng, 26.5, 12.5, -0.35, 0.92, out, { regionId: 'refuge', clothCol: [0.14, 0.36, 0.56] });
  buildMerchantStall(rng, 20.5, 22.5, 0.25, 0.88, out, { regionId: 'refuge', clothCol: [0.56, 0.42, 0.14] });
  buildHealersSanctuary(rng, -44.0, -33.5, 0.44, 0.90, out, { regionId: 'refuge', id: 'refuge_healer_shrine' });
  buildAlchemistWorkshop(rng, 22.0, -37.5, -0.35, 0.90, out, { regionId: 'refuge', id: 'refuge_alchemist_table' });
  buildBarracksTrainingYard(rng, -34.5, 39.5, 0, 0.90, out, { regionId: 'refuge' });
  buildTavernGreatHallInterior(rng, 37.5, 43.0, 0, 0.80, out, {
    regionId: 'refuge',
    lootId: 'refuge_tavern_upstairs_chest',
    loreId: 'refuge_tavern_lore',
  });
  buildGothicWaterWell(rng, -24.5, 11.5, 0.2, 0.95, out, { regionId: 'refuge', id: 'refuge_west_well' });
  buildGargoyleFountain(rng, 14.5, -14.5, 0, 0.92, out, { regionId: 'refuge' });
  buildWeaponRack(rng, -11.5, 16.5, -0.45, 0.95, out, { regionId: 'refuge' });
  buildAstralWaystone(rng, -13.0, -14.5, 0.35, 0.92, out, {
    regionId: 'refuge',
    targetRegionId: 'refuge',
    id: 'waystone_refuge',
    label: 'Attune Last Refuge Waystone',
  });
  for (const [lx, lz, lyaw] of [[9.5, 9.5, 0.2], [-9.5, 9.5, -0.2], [9.5, -9.5, 2.9], [-9.5, -9.5, -2.9]]) {
    buildStreetLantern(rng, lx, lz, lyaw, 0.96, out, { regionId: 'refuge', banner: true });
  }
  buildRoadSignpost(rng, 8.5, 55.0, 0, 0.95, out, {
    regionId: 'refuge',
    id: 'refuge_south_sign',
    title: 'SOUTH GATE HIGHWAYS',
    arms: [
      { dirYaw: -2.2, label: 'Foxfire & Wilds SW' },
      { dirYaw: 1.5, label: 'Falling Script S' },
      { dirYaw: 0.0, label: 'Halcyon Plaza E' },
    ],
  });
  buildRoadSignpost(rng, -8.5, -55.0, Math.PI, 0.95, out, {
    regionId: 'refuge',
    id: 'refuge_north_sign',
    title: 'NORTHERN CRUSADE GATES',
    arms: [
      { dirYaw: -1.5, label: 'Obsidian Throne N' },
      { dirYaw: -2.5, label: 'Ashfall & Skybreak NW' },
      { dirYaw: -0.6, label: 'Cathedral & Interchange NE' },
    ],
  });

  // Royal Courtyard Pond Rim (+30, -14, r: 10)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const rx = 30 + Math.cos(a) * 10.6;
    const rz = -14 + Math.sin(a) * 10.6;
    stoneGeos.push(buildBoulder(rng, rx, rz, range(rng, 0.85, 1.45)));
    colliders.add(rx, rz, 0.95, 'stone');
  }

  // Monumental Centerpiece: Ancient Clocktower of the Eleventh Hour at Northern Sanctuary Plateau (`0, -48`)
  // North highway stops at the North Gatehouse (`z = -64`), keeping Clocktower seated cleanly off roads!
  buildClocktowerMonument(rng, cx, cz - 48, 0, 1.0, out, { regionId: 'refuge' });

  stoneGeos.push(...buildBonfire(rng, bonfire.x, bonfire.z));
  buildBonfireSanctuaryRing(rng, bonfire.x, bonfire.z, 0, 1.12, out, { regionId: 'refuge' });
  colliders.add(bonfire.x, bonfire.z, 0.85, 'bonfire');

  // Gothic Fantasy Armory Pavilion (`OPEN_ARMOR_STANDS[0]`: -16, 14) facing Courtyard Bonfire
  buildArmorStandPavilion(rng, -16.0, 14.0, 0.48, { stoneGeos, woodGeos, glowGeos, slabGeos, bare, colliders });

  // M2 Interactive 3D Bonfire Realm Shrine (+8.5, -14.5) & Citadel Arena Trial Post (-25.5, 31.5)
  const shX = cx + 8.5, shZ = cz - 14.5;
  const shBase = prep(new THREE.CylinderGeometry(1.15, 1.45, 0.34, 8));
  shBase.translate(shX, 0.17, shZ);
  carve(shBase, { col: [0.22, 0.21, 0.26], ink: 1.0, ao: () => 0.9 });
  stoneGeos.push(shBase);
  const shPillar = prep(new THREE.CylinderGeometry(0.32, 0.48, 1.85, 6));
  shPillar.translate(shX, 1.15, shZ);
  carve(shPillar, { col: [0.26, 0.24, 0.30], ink: 1.05, ao: () => 0.92 });
  stoneGeos.push(shPillar);
  const shOrb = prep(new THREE.OctahedronGeometry(0.42, 0));
  shOrb.translate(shX, 2.55, shZ);
  paint(shOrb, { col: [1.95, 1.38, 0.45], flag: FLAG.ART_PROP, ao: () => 1.0 });
  glowGeos.push(shOrb);
  colliders?.add?.(shX, shZ, 0.85, 'stone');
  out.interactables?.push?.({
    id: 'refuge_realm_shrine',
    kind: 'realmShrine',
    regionId: 'refuge',
    x: shX,
    z: shZ,
    label: 'Commune with Bonfire Realms Shrine',
  });

  const arX = cx - 25.5, arZ = cz + 31.5;
  const arPost = prep(new THREE.BoxGeometry(0.65, 2.1, 0.65));
  arPost.translate(arX, 1.05, arZ);
  carve(arPost, { col: [0.34, 0.16, 0.18], ink: 1.0, ao: () => 0.92 });
  stoneGeos.push(arPost);
  const arSword = prep(new THREE.BoxGeometry(0.14, 1.45, 0.08));
  arSword.translate(arX, 2.35, arZ);
  paint(arSword, { col: [1.65, 0.62, 0.34], flag: FLAG.ART_PROP, ao: () => 1.0 });
  glowGeos.push(arSword);
  colliders?.add?.(arX, arZ, 0.6, 'stone');
  out.interactables?.push?.({
    id: 'citadel_arena_post',
    kind: 'arenaTrial',
    regionId: 'refuge',
    x: arX,
    z: arZ,
    label: 'Citadel Arena Trials · Challenge Duelist',
  });
}

/** Build Resurrection Wilds & Ashbourne Graveyard (`-860, +525`): Grass-seated Ruined Chapel, Hamlet Houses, Crypt, Elevated Knight Ridge & Watchpost overlooking NE Road. */
export function buildResurrectionWilds(rng, region, out) {
  const { stoneGeos, woodGeos, slabGeos, bare, colliders, treeSpots } = out;
  const { x: cx, z: cz, bonfire } = region;
  // Compact stone apron under the awakening bonfire only so grass surrounds the chapel & hamlet cottages naturally!
  buildPlazaApron(rng, bonfire.x, bonfire.z, 8.5, 14, [0.12, 0.15, 0.13], { slabGeos, bare });

  // Colossal Fallen Elder Skeleton Ribs along SW Meadow Ridge
  const rx = cx - 44, rz = cz + 28;
  stoneGeos.push(...buildElderWyrm(rng, rx, rz, 0.85, 1.75));
  colliders.add(rx, rz, 2.8, 'bone');

  // BENCHMARK #1: Ancient Ruined Chapel seated on grassy churchyard mound facing NE highway bend!
  const chapPt = resolveDrySpot(cx + 12, cz - 14, 10.5);
  const chapYaw = yawTowardRoad(chapPt.x, chapPt.z, 0.65);
  buildAncientRuinedChapel(rng, chapPt.x, chapPt.z, chapYaw, 1.0, out, {
    regionId: 'wilds',
    lootId: 'wilds_chapel_chest',
    loreId: 'wilds_chapel_lore',
  });
  addDoorwaySteppingPath(rng, chapPt.x, chapPt.z, chapYaw, 7.2, 4, out);

  // BENCHMARK #3: Abandoned Medieval Village Hamlet seated cleanly on grassy valley meadows!
  const h1 = resolveDrySpot(cx - 32, cz + 14, 8.0);
  const h1Yaw = yawTowardRoad(h1.x, h1.z, 0.55);
  buildAbandonedHouse(rng, h1.x, h1.z, h1Yaw, 0.96, out, {
    regionId: 'wilds',
    ruined: true,
    lootId: 'wilds_hamlet_house1',
  });
  const h2 = resolveDrySpot(cx - 38, cz - 30, 8.0);
  buildAbandonedHouse(rng, h2.x, h2.z, yawTowardRoad(h2.x, h2.z, 0.18), 0.90, out, {
    regionId: 'wilds',
    ruined: true,
    lootId: null,
  });
  const h3 = resolveDrySpot(cx + 18, cz + 26, 8.0);
  buildAbandonedHouse(rng, h3.x, h3.z, yawTowardRoad(h3.x, h3.z, -0.72), 0.92, out, {
    regionId: 'wilds',
    ruined: false,
    lootId: 'wilds_hamlet_house2',
  });

  // Underground Ashbourne Burial Crypt (`cx - 46, cz + 42`) & Mausoleum (`cx - 68, cz - 14`)
  const crPt = resolveDrySpot(cx - 46, cz + 42, 8.0);
  buildSubterraneanCrypt(rng, crPt.x, crPt.z, 0.62, 0.92, out, {
    regionId: 'wilds',
    lootId: 'wilds_crypt_chest',
    loreId: 'wilds_crypt_lore',
  });

  // Merchant Caravan Wreck, Well, Dungeon Entrance & Elevated Knight Monument Ridge (well off all highways!)
  const wagPt = resolveDrySpot(cx - 2, cz + 14, 7.0);
  buildMerchantWagon(rng, wagPt.x, wagPt.z, 0.72, 0.92, out, { regionId: 'wilds', wrecked: true, lootId: 'wilds_wagon_chest' });
  const wellPt = resolveDrySpot(cx - 12, cz + 30, 5.5);
  buildGothicWaterWell(rng, wellPt.x, wellPt.z, 0.35, 0.92, out, { regionId: 'wilds', id: 'wilds_hamlet_well' });
  const mauPt = resolveDrySpot(cx - 68, cz - 14, 9.0);
  buildGothicMausoleum(rng, mauPt.x, mauPt.z, 0.55, 0.95, out, { regionId: 'wilds', lootId: 'wilds_mausoleum_chest', loreId: 'wilds_mausoleum_lore' });

  const dunPt = resolveDrySpot(cx - 58, cz - 58, 8.0);
  buildDungeonEntrance(rng, dunPt.x, dunPt.z, 0.45, 0.92, out, { regionId: 'wilds', loreId: 'wilds_catacomb_lore' });
  const complexPt = resolveDrySpot(cx - 96, cz - 46, 13.0);
  buildCryptDungeonComplex(rng, complexPt.x, complexPt.z, 0, 0.90, out, {
    regionId: 'wilds',
    gateId: 'shortcut_wilds_crypt',
    lootId: 'wilds_crypt_vault_chest',
    loreId: 'wilds_crypt_deep_lore',
  });

  const monPt = resolveDrySpot(cx - 16, cz - 68, 12.0);
  buildTerrainPlateau(rng, monPt.x, monPt.z, 16, 16, 2.8, 0, out, { regionId: 'wilds', rampSide: 'south', crownRuins: true });
  buildKnightMonument(rng, monPt.x, monPt.z, 0, 0.95, out, { regionId: 'wilds', loreId: 'wilds_knight_monument_lore' });

  const cavePt = resolveDrySpot(cx - 62, cz + 70, 9.0);
  buildCrystalCaveEntrance(rng, cavePt.x, cavePt.z, 2.35, 0.92, out, { regionId: 'wilds', lootId: 'wilds_grotto_chest', crystalId: 'wilds_crystal_1' });
  const campPt = resolveDrySpot(cx + 42, cz + 42, 8.0);
  buildAdventurerCamp(rng, campPt.x, campPt.z, -0.8, 0.95, out, { regionId: 'wilds', lootId: 'wilds_camp_chest', loreId: 'wilds_camp_lore' });

  // Crossroads Waystone & Signpost standing neatly beside (NOT inside!) the SW Crossroads (`-820, 502`)
  const wsPt = resolveDrySpot(-804, 514, 6.5);
  buildAstralWaystone(rng, wsPt.x, wsPt.z, 0.55, 0.90, out, { regionId: 'wilds', targetRegionId: 'wilds', id: 'waystone_wilds', label: 'Attune Ashbourne Waystone' });
  const signPt = resolveDrySpot(-808, 490, 5.5);
  buildRoadSignpost(rng, signPt.x, signPt.z, 0.55, 0.95, out, {
    regionId: 'wilds',
    id: 'wilds_signpost',
    title: 'ASHBOURNE CROSSROADS',
    arms: [
      { dirYaw: 0.68, label: 'Oakvale & Last Refuge NE' },
      { dirYaw: 1.55, label: 'Cinderwood Hollow N' },
      { dirYaw: -0.25, label: 'Windless Grove E' },
    ],
  });
  for (const [gxOff, gzOff, gyaw, idx] of [[-18, -22, 0.25, 1], [6, 10, -0.4, 2], [-22, 42, 0.8, 3]]) {
    const gp = resolveDrySpot(cx + gxOff, cz + gzOff, 5.0);
    buildGravestoneMonument(rng, gp.x, gp.z, gyaw, 0.95, out, {
      regionId: 'wilds',
      loreId: `wilds_epitaph_${idx}`,
      title: `ASHBOURNE TOMB #${idx}`,
      text: idx === 1 ? 'First Watch Captain — felled before the eleventh bell tolled.' : idx === 2 ? 'Unnamed Penitent of the Ashbourne Parish.' : 'Squire of the Silver Lance — awaited his mount in vain.',
    });
  }

  // Graveyard Iron/Stone Crosses & Headstones seated off pathways
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU + range(rng, -0.15, 0.15);
    const rad = range(rng, 18, 72);
    const gx = cx + Math.cos(a) * rad;
    const gz = cz + Math.sin(a) * rad;
    if (isOnOpenRoad(gx, gz, 5.0)) continue;
    if (Math.hypot(gx - bonfire.x, gz - bonfire.z) < 8.5) continue;
    if (Math.hypot(gx - chapPt.x, gz - chapPt.z) < 14) continue;
    if (Math.hypot(gx - h1.x, gz - h1.z) < 11) continue;
    if (Math.hypot(gx - crPt.x, gz - crPt.z) < 12) continue;
    if (Math.hypot(gx - mauPt.x, gz - mauPt.z) < 12) continue;
    if (Math.hypot(gx - complexPt.x, gz - complexPt.z) < 20) continue;
    if (Math.hypot(gx - monPt.x, gz - monPt.z) < 16) continue;
    const col = [0.16, 0.17, 0.19];
    const lean = range(rng, -0.22, 0.22);
    stoneGeos.push(stoneBox(rng, 0.28, 2.4, 0.24, gx, 1.15, gz, col, { rz: lean, ry: a }));
    stoneGeos.push(stoneBox(rng, 1.1, 0.24, 0.22, gx, 1.65, gz, col, { rz: lean, ry: a }));
    colliders.add(gx, gz, 0.58, 'stone');
  }

  // Ashbourne Ruined Outpost (`-758, +472`): Grassy Outpost Hill beside NE Road (`wilds_oakvale_fox` runs north at `(-772, 444)`)
  const kx = -758, kz = 472;
  const watchYaw = yawTowardRoad(kx, kz, -0.65);
  buildStreetLantern(rng, kx - 4.2, kz - 2.6, watchYaw, 0.9, out, { regionId: 'wilds', banner: true });
  const towPt = resolveDrySpot(kx + 8.5, kz + 6.5, 9.0);
  buildRuinedWatchtower(rng, towPt.x, towPt.z, yawTowardRoad(towPt.x, towPt.z, -0.65), 1.0, out, {
    regionId: 'wilds',
    lootId: 'wilds_watchtower_chest',
  });
  addDoorwaySteppingPath(rng, towPt.x, towPt.z, yawTowardRoad(towPt.x, towPt.z, -0.65), 6.2, 4, out);

  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * TAU + range(rng, -0.06, 0.06);
    const rad = range(rng, 46, 90);
    const tx = cx + Math.cos(a) * rad;
    const tz = cz + Math.sin(a) * rad;
    if (isOnOpenRoad(tx, tz, 5.5)) continue;
    if (Math.hypot(tx - kx, tz - kz) < 16) continue;
    if (Math.hypot(tx - complexPt.x, tz - complexPt.z) < 22) continue;
    if (Math.hypot(tx - monPt.x, tz - monPt.z) < 18) continue;
    woodGeos.push(...buildDeadTree(rng, tx, tz, range(rng, 0.9, 1.45)));
    colliders.add(tx, tz, 0.52, 'trunk');
    treeSpots?.push?.({ x: tx, z: tz, r: 1.9 });
  }

  stoneGeos.push(...buildBonfire(rng, bonfire.x, bonfire.z));
  buildBonfireSanctuaryRing(rng, bonfire.x, bonfire.z, 0, 0.95, out, { regionId: 'wilds' });
  colliders.add(bonfire.x, bonfire.z, 0.8, 'bonfire');
}

/** Build Frontier Villages, Watchfort Gatehouses, Abbeys, Caves, Docks & Mountains across the 2400 x 1800 m map. */
export function buildStoryLandmarks(rng, out) {
  const { stoneGeos, woodGeos, glowGeos, slabGeos, bare, colliders, treeSpots } = out;

  // 1. Oakvale Brick Hamlet & Mill Pond (-545, +356): Seated cleanly on lush meadow grass south of wilds_oakvale_fox road!
  // (Road bends cleanly north along z = 308..316; houses look north toward road with stepping-stone entries.)
  const oakH1 = resolveDrySpot(-574, 348, 8.0);
  const oakH2 = resolveDrySpot(-532, 344, 8.0);
  const oakH3 = resolveDrySpot(-564, 378, 8.0);
  const oakCott = resolveDrySpot(-516, 368, 8.0);
  const oakWell = resolveDrySpot(-546, 358, 5.5);
  const oakSign = resolveDrySpot(-554, 326, 5.0);
  const oakLantern = resolveDrySpot(-542, 328, 4.5);

  buildAbandonedHouse(rng, oakH1.x, oakH1.z, yawTowardRoad(oakH1.x, oakH1.z, 0.3), 0.98, out, { regionId: 'wilds', ruined: false, lootId: 'oakvale_house_chest' });
  addDoorwaySteppingPath(rng, oakH1.x, oakH1.z, yawTowardRoad(oakH1.x, oakH1.z, 0.3), 5.2, 4, out);
  buildAbandonedHouse(rng, oakH2.x, oakH2.z, yawTowardRoad(oakH2.x, oakH2.z, -0.4), 0.94, out, { regionId: 'wilds', ruined: true, lootId: null });
  buildAbandonedHouse(rng, oakH3.x, oakH3.z, yawTowardRoad(oakH3.x, oakH3.z, 0.1), 0.92, out, { regionId: 'wilds', ruined: false, lootId: null });
  buildTudorCottage(rng, oakCott.x, oakCott.z, yawTowardRoad(oakCott.x, oakCott.z, -0.5), 0.92, out, { regionId: 'wilds', lootId: 'oakvale_cottage_chest' });
  buildGothicWaterWell(rng, oakWell.x, oakWell.z, 0.2, 0.95, out, { regionId: 'wilds', id: 'oakvale_well' });

  // Oakvale Watermill & Timber Dock seated on the dry eastern bank outside `pond_oakvale` (-628, 386, r: 16)
  const oakMill = resolveDrySpot(-602, 382, 7.5);
  buildWatermill(rng, oakMill.x, oakMill.z, -Math.PI * 0.52, 0.95, out, { regionId: 'wilds', id: 'oakvale_watermill', lootId: 'oakvale_mill_chest' });
  buildHarborDock(rng, -608, 396, -0.68, 0.9, out, { regionId: 'wilds', lootId: 'oakvale_dock_chest' });
  buildFishingBoat(rng, -622, 395, 0.45, 0.9, out, { regionId: 'wilds', id: 'oakvale_boat' });
  buildRoadSignpost(rng, oakSign.x, oakSign.z, 0.35, 0.92, out, {
    regionId: 'wilds',
    id: 'oakvale_signpost',
    title: 'OAKVALE HAMLET',
    arms: [
      { dirYaw: 0.6, label: 'Foxfire Terrace NE' },
      { dirYaw: -2.4, label: 'Ashbourne Wilds SW' },
    ],
  });
  buildStreetLantern(rng, oakLantern.x, oakLantern.z, 0, 0.9, out, { regionId: 'wilds', banner: true });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    const bx = -628 + Math.cos(a) * 16.8, bz = 386 + Math.sin(a) * 16.8;
    if (isOnOpenRoad(bx, bz, 3.0)) continue;
    stoneGeos.push(buildBoulder(rng, bx, bz, range(rng, 0.75, 1.4)));
  }

  // 2. Moonlit Sanctuary Waterfall Glade & Cliffside Shrines (-182, -124) — clear of `pond_sanctuary` (-226, -148, r: 17) and road!
  buildPlazaApron(rng, -182, -124, 10.5, 14, [0.16, 0.22, 0.28], { slabGeos, bare });
  for (const a of [0.4, 1.4, 2.2, -0.6, -1.5, -2.5]) {
    const pp = resolveDrySpot(-182 + Math.cos(a) * 13.5, -124 + Math.sin(a) * 13.5, 4.5);
    pushGeo(stoneGeos, buildPillar(rng, pp.x, pp.z, range(rng, 3.6, 5.4), { r: 0.52, yaw: a }));
    colliders.add(pp.x, pp.z, 0.62, 'stone');
  }
  // Secret Cliff Cave & Crypt perched cleanly above dry ground north/west of `pond_sanctuary`!
  const sancCrypt = resolveDrySpot(-200, -178, 8.5);
  buildSubterraneanCrypt(rng, sancCrypt.x, sancCrypt.z, 0.45, 0.76, out, {
    regionId: 'code',
    lootId: 'sanctuary_waterfall_chest',
    loreId: 'sanctuary_waterfall_lore',
  });
  const sancCave = resolveDrySpot(-252, -162, 8.0);
  buildCrystalCaveEntrance(rng, sancCave.x, sancCave.z, 0.95, 0.85, out, { regionId: 'code', lootId: 'sanctuary_grotto_chest', crystalId: 'sanctuary_crystal_1' });
  const sancOb = resolveDrySpot(-174, -142, 5.5);
  buildRunicObelisk(rng, sancOb.x, sancOb.z, -0.4, 0.9, out, { regionId: 'code', id: 'sanctuary_obelisk', title: 'SANCTUARY ASTRAL STELE' });
  const sancLan = resolveDrySpot(-164, -118, 4.5);
  buildStreetLantern(rng, sancLan.x, sancLan.z, -0.6, 0.92, out, { regionId: 'code', banner: false });

  // 3. Old Frontier Stone Watchfort (-585, -145): Gatehouse rotated EXACTLY to straddle `cinder_fort_ash` road tangent!
  const watchFrame = roadTangentAt('cinder_fort_ash', 2, 0.0);
  const wx = watchFrame.x, wz = watchFrame.z;
  const wCos = Math.cos(watchFrame.yaw), wSin = Math.sin(watchFrame.yaw);
  buildFortifiedGatehouse(rng, wx, wz, watchFrame.yaw, 0.92, out, {
    regionId: 'ash',
    gateId: 'shortcut_watchfort',
    locked: true,
    leverSide: 1,
  });
  // Elevated Siege Platforms & Camp flanking the Watchfort Gatehouse cleanly off the road!
  const wfPlat = resolveDrySpot(wx - wCos * 24, wz + wSin * 24, 11.0);
  buildTerrainPlateau(rng, wfPlat.x, wfPlat.z, 14, 14, 2.4, watchFrame.yaw, out, { regionId: 'ash', rampSide: 'south', crownRuins: true });
  buildSiegeBallista(rng, wfPlat.x, wfPlat.z, watchFrame.yaw + 0.15, 0.95, out, { regionId: 'ash' });
  const wfBal2 = resolveDrySpot(wx + wCos * 22, wz - wSin * 22, 6.5);
  buildSiegeBallista(rng, wfBal2.x, wfBal2.z, watchFrame.yaw - 0.35, 0.95, out, { regionId: 'ash' });
  const wfBarr = resolveDrySpot(wx - wCos * 14, wz + wSin * 14, 5.5);
  buildWoodenBarricade(rng, wfBarr.x, wfBarr.z, watchFrame.yaw, 1.0, out, { regionId: 'ash' });
  const wfRack = resolveDrySpot(wx + wCos * 12, wz - wSin * 12, 5.5);
  buildWeaponRack(rng, wfRack.x, wfRack.z, watchFrame.yaw, 0.95, out, { regionId: 'ash' });
  const wfCamp = resolveDrySpot(wx + wCos * 26, wz - wSin * 26, 8.0);
  buildAdventurerCamp(rng, wfCamp.x, wfCamp.z, -0.6, 0.92, out, { regionId: 'ash', lootId: 'watchfort_camp_chest' });

  // 4. Whispering Pine Forest & Ruined Watchtower Shrine (-325, +42)
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU + range(rng, -0.1, 0.1);
    const rad = range(rng, 18, 36);
    const tx = -325 + Math.cos(a) * rad, tz = 42 + Math.sin(a) * rad;
    if (isOnOpenRoad(tx, tz, 5.0) || isInWaterway(tx, tz, 4.0)) continue;
    woodGeos.push(...buildCinderTree(rng, tx, tz, a, range(rng, 0.9, 1.35)));
    colliders.add(tx, tz, 0.48, 'trunk');
    treeSpots?.push?.({ x: tx, z: tz, r: 1.9 });
  }
  const wpTow = resolveDrySpot(-325, 42, 8.0);
  buildRuinedWatchtower(rng, wpTow.x, wpTow.z, 0.35, 0.88, out, { regionId: 'wilds', lootId: 'whispering_tower_chest' });
  const wpMau = resolveDrySpot(-348, 56, 8.5);
  buildGothicMausoleum(rng, wpMau.x, wpMau.z, 0.45, 0.88, out, { regionId: 'grove', lootId: 'whispering_mausoleum_chest' });
  const wpOb = resolveDrySpot(-304, 28, 5.5);
  buildRunicObelisk(rng, wpOb.x, wpOb.z, -0.35, 0.88, out, { regionId: 'grove', id: 'whispering_obelisk', title: 'WHISPERING PINE OBELISK' });

  // 5. The Lost Caravan (+378, +274): Wrecked Merchant Wagons & Camp cleanly parked on grass beside the bend (`[352, 238]`)!
  const car1 = resolveDrySpot(378, 274, 7.0);
  const car2 = resolveDrySpot(392, 284, 7.0);
  const carCamp = resolveDrySpot(366, 288, 7.0);
  const carSign = resolveDrySpot(358, 256, 5.0);
  buildMerchantWagon(rng, car1.x, car1.z, yawTowardRoad(car1.x, car1.z, 0.42), 0.98, out, { regionId: 'city', wrecked: true, lootId: 'caravan_wagon_chest' });
  buildMerchantWagon(rng, car2.x, car2.z, -0.75, 0.90, out, { regionId: 'city', wrecked: true, lootId: null });
  buildAdventurerCamp(rng, carCamp.x, carCamp.z, 0.8, 0.92, out, { regionId: 'city', loreId: 'caravan_camp_lore' });
  buildRoadSignpost(rng, carSign.x, carSign.z, 0.2, 0.92, out, {
    regionId: 'city',
    id: 'caravan_signpost',
    title: 'LOST CARAVAN CROSSING',
    arms: [
      { dirYaw: 1.2, label: 'Hall of Falling Script W' },
      { dirYaw: -0.3, label: 'Veiled Crossing SE' },
    ],
  });

  // 6. Sunken Brick Abbey & Crypt (+332, -102): Perched cleanly on grassy rise north of `refuge_abbey_foundry` (`[322, -46]`)!
  const abChap = resolveDrySpot(328, -106, 10.5);
  const abYaw = yawTowardRoad(abChap.x, abChap.z, 0.2);
  buildAncientRuinedChapel(rng, abChap.x, abChap.z, abYaw, 1.05, out, {
    regionId: 'foundry',
    lootId: 'sunken_abbey_chest',
    loreId: 'sunken_abbey_lore',
  });
  addDoorwaySteppingPath(rng, abChap.x, abChap.z, abYaw, 7.0, 4, out);
  const abCrypt = resolveDrySpot(354, -92, 8.5);
  buildSubterraneanCrypt(rng, abCrypt.x, abCrypt.z, -0.65, 0.85, out, {
    regionId: 'foundry',
    lootId: 'sunken_abbey_crypt',
  });
  const abSarc = resolveDrySpot(344, -118, 5.5);
  buildKnightSarcophagus(rng, abSarc.x, abSarc.z, 0.2, 0.95, out, { regionId: 'foundry', loreId: 'sunken_abbey_tomb_lore' });
  const abAq = resolveDrySpot(382, -102, 12.0);
  buildGothicAqueduct(rng, abAq.x, abAq.z, -0.45, 0.92, out, { regionId: 'foundry', len: 38 });

  // 7. Obsidian Foothill Castle Gatehouse (-24, -425): Aligned strictly perpendicular to `refuge_obsidian` highway!
  const calFrame = roadTangentAt('refuge_obsidian', 3, 0.0);
  const cxG = calFrame.x, czG = calFrame.z;
  const gCos = Math.cos(calFrame.yaw), gSin = Math.sin(calFrame.yaw);
  buildFortifiedGatehouse(rng, cxG, czG, calFrame.yaw, 1.0, out, {
    regionId: 'starless',
    gateId: 'shortcut_obsidian_pass',
    locked: true,
    leverSide: -1,
  });
  const calPlat = resolveDrySpot(cxG - gCos * 28, czG + gSin * 28, 12.0);
  buildTerrainPlateau(rng, calPlat.x, calPlat.z, 16, 16, 3.2, 0, out, { regionId: 'starless', rampSide: 'south', crownRuins: true });
  buildSiegeBallista(rng, calPlat.x, calPlat.z, 0.2, 0.95, out, { regionId: 'starless' });
  const calBar = resolveDrySpot(cxG + gCos * 18, czG - gSin * 18, 6.0);
  buildWoodenBarricade(rng, calBar.x, calBar.z, calFrame.yaw, 1.0, out, { regionId: 'starless' });

  // 8. Drowned Marsh Stilted Village, Watermill, Docks & Bobbing Boats (+635, +458) cleanly between road & pond!
  const mv1 = resolveDrySpot(622, 444, 8.0);
  const mv2 = resolveDrySpot(656, 446, 8.0);
  const mv3 = resolveDrySpot(636, 474, 8.0);
  const mvTow = resolveDrySpot(666, 478, 8.0);
  buildAbandonedHouse(rng, mv1.x, mv1.z, yawTowardRoad(mv1.x, mv1.z, 0.5), 0.92, out, { regionId: 'veil', ruined: false, lootId: 'marsh_house_chest' });
  buildAbandonedHouse(rng, mv2.x, mv2.z, yawTowardRoad(mv2.x, mv2.z, -0.3), 0.96, out, { regionId: 'veil', ruined: true, lootId: null });
  buildTudorCottage(rng, mv3.x, mv3.z, yawTowardRoad(mv3.x, mv3.z, 0.22), 0.9, out, { regionId: 'veil', lootId: null });
  buildRuinedWatchtower(rng, mvTow.x, mvTow.z, 1.1, 0.84, out, { regionId: 'veil', lootId: null });
  const mvMill = resolveDrySpot(682, 454, 7.5);
  buildWatermill(rng, mvMill.x, mvMill.z, -0.55, 0.95, out, { regionId: 'veil', id: 'marsh_watermill', lootId: 'marsh_mill_chest' });
  buildHarborDock(rng, 704, 548, -0.65, 1.0, out, { regionId: 'veil', lootId: 'marsh_dock_chest' });
  buildFishingBoat(rng, 712, 558, 0.38, 0.95, out, { regionId: 'veil', id: 'marsh_boat_1' });
  buildFishingBoat(rng, 722, 576, -0.45, 0.90, out, { regionId: 'veil', id: 'marsh_boat_2' });

  // 9. Regional Elevated Overlook Plateaus & Roadside Discoveries (sited safely on grassy overlooks!)
  const pFox = resolveDrySpot(-315, 225, 11.0);
  buildTerrainPlateau(rng, pFox.x, pFox.z, 16, 16, 3.0, 0.35, out, { regionId: 'fox', rampSide: 'south', crownRuins: true });
  buildTreasureChest(rng, pFox.x, pFox.z, 0.35, 0.95, out, { regionId: 'fox', id: 'overlook_foxfire_chest', y: 3.0, echoes: 165, exp: 110 });
  const pCode = resolveDrySpot(225, 315, 11.0);
  buildTerrainPlateau(rng, pCode.x, pCode.z, 18, 16, 3.2, -0.25, out, { regionId: 'code', rampSide: 'west', crownRuins: true });
  buildRunicObelisk(rng, pCode.x, pCode.z, -0.25, 0.92, out, { regionId: 'code', id: 'caravan_ridge_obelisk', title: 'HIGHLAND ARCHIVE OBELISK' });
  const aqCity = resolveDrySpot(455, 58, 12.0);
  buildGothicAqueduct(rng, aqCity.x, aqCity.z, 0.15, 0.95, out, { regionId: 'city', len: 42 });
  const campNorth = resolveDrySpot(-235, -285, 8.0);
  buildAdventurerCamp(rng, campNorth.x, campNorth.z, 0.45, 0.92, out, { regionId: 'ash', lootId: 'northern_pass_camp_chest' });
  const campSouth = resolveDrySpot(115, 345, 8.0);
  buildAdventurerCamp(rng, campSouth.x, campSouth.z, -0.35, 0.92, out, { regionId: 'code', lootId: 'southern_library_camp_chest' });
  const foxSign = resolveDrySpot(-175, 82, 5.0);
  buildRoadSignpost(rng, foxSign.x, foxSign.z, 0.52, 0.95, out, {
    regionId: 'fox',
    id: 'fox_refuge_signpost',
    title: 'KINGDOM WEST HIGHWAY',
    arms: [
      { dirYaw: 0.42, label: 'The Last Refuge NE' },
      { dirYaw: -2.6, label: 'Foxfire Terrace SW' },
    ],
  });

  // Inland Mountain Passes & Scenic Cordillera Ranges between major Dominions
  const mtnPeaks = [
    [-585, -365, 24, 38, [0.18, 0.20, 0.26]],
    [-640, -425, 28, 44, [0.20, 0.22, 0.28]],
    [-255, -510, 26, 42, [0.12, 0.08, 0.09]],
    [255, -505, 28, 44, [0.13, 0.09, 0.11]],
    [685, -415, 26, 40, [0.19, 0.21, 0.28]],
    [-865, 195, 22, 34, [0.13, 0.14, 0.16]],
    [945, 215, 24, 36, [0.14, 0.16, 0.20]],
  ];
  for (const [mx, mz, r, h, c] of mtnPeaks) {
    const mp = resolveDrySpot(mx, mz, r * 0.75);
    buildMountainCrag(rng, mp.x, mp.z, r, h, c, { stoneGeos, colliders });
  }
}

/**
 * Region Campfire Hearth, Sanctum Summoning Altar & Signature Regional Citadels/Temples/Cathedrals.
 * Keeps each Boss Rush Arena `0..reg.r` completely clear for `OpenWorldArenaStreamer`,
 * and checks every outer structure against `OPEN_ROADS` and waterways via `resolveDrySpot`.
 */
export function buildDominionChunk(rng, region, out) {
  const { stoneGeos, woodGeos, glowGeos, slabGeos, bare, colliders } = out;
  const { id, x: cx, z: cz, r, bonfire } = region;

  const altarZ = cz + r * 0.48;
  const ringPts = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    ringPts.push([Math.cos(a) * 1.85, Math.sin(a) * 1.85]);
  }
  const altar = prep(slabGeometry(ringPts, { top: 0.065, inset: 0.1, drop: 0.03 }));
  altar.translate(cx, 0.02, altarZ);
  carve(altar, { col: [0.68, 0.46, 0.26], ink: 1.4, ao: () => 1.0 });
  slabGeos.push(altar);

  const glowRing = torusGeo(1.9, 0.07, 6, 24, cx, 0.08, altarZ, Math.PI * 0.5, 0, 0);
  paint(glowRing, { col: SAFE_COL([0.92, 0.60, 0.30], 1.2), flag: FLAG.ART_PROP, ao: () => 1.0 });
  glowGeos.push(glowRing);

  // Monumental Reference-Backed Regional Strongholds framing each authentic Boss Rush Arena cleanly outside `reg.r`!
  if (id === 'cinderwood') {
    const cas = resolveDrySpot(cx, cz - r - 84, 18);
    buildGrandGothicCastle(rng, cas.x, cas.z, 0, 1.0, out, { regionId: 'cinderwood', lootId: 'cinder_castle_chest', loreId: 'cinder_castle_lore' });
    bare?.push?.({ x: cas.x, z: cas.z + 28, r: 14 });
    const tow = resolveDrySpot(cx + r + 26, cz + 20, 8);
    buildRuinedWatchtower(rng, tow.x, tow.z, -0.8, 0.9, out, { regionId: 'cinderwood', lootId: 'cinder_tower_chest' });
    const hou = resolveDrySpot(cx - r - 26, cz + 28, 8);
    buildAbandonedHouse(rng, hou.x, hou.z, 0.7, 0.95, out, { regionId: 'cinderwood', ruined: true, lootId: null });
    const aq = resolveDrySpot(cx - r - 40, cz - 14, 10);
    buildGothicAqueduct(rng, aq.x, aq.z, 0.35, 0.95, out, { regionId: 'cinderwood', len: 42 });
    const mon = resolveDrySpot(cx + r + 28, cz - 24, 7);
    buildKnightMonument(rng, mon.x, mon.z, -0.65, 0.92, out, { regionId: 'cinderwood', loreId: 'cinder_knight_lore' });
    const cave = resolveDrySpot(cx - r - 28, cz - 42, 8);
    buildCrystalCaveEntrance(rng, cave.x, cave.z, 0.75, 0.88, out, { regionId: 'cinderwood', lootId: 'cinder_cave_chest', crystalId: 'cinder_crystal_1' });
    const ws = resolveDrySpot(cx - 28, cz + r + 16, 6);
    buildAstralWaystone(rng, ws.x, ws.z, 0.3, 0.9, out, { regionId: 'cinderwood', id: 'waystone_cinderwood', label: 'Attune Cinderwood Waystone' });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      if (Math.abs(Math.sin(a)) < 0.28 && Math.cos(a) > 0) continue;
      if (Math.cos(a) < -0.5) continue;
      const tx = cx + Math.sin(a) * (r + 18), tz = cz + Math.cos(a) * (r + 18);
      if (isOnOpenRoad(tx, tz, 4.5)) continue;
      woodGeos.push(...buildCinderTree(rng, tx, tz, a, 1.15));
      if (i % 3 === 0) woodGeos.push(...buildCinderStump(rng, tx * 0.97 + cx * 0.03, tz * 0.97 + cz * 0.03, a, 1));
    }
  } else if (id === 'fox') {
    stoneGeos.push(...buildSpiritGate(rng, cx, cz + r + 14, 0, 1.15));
    stoneGeos.push(...buildGreatFox(rng, cx - 22, cz + r + 12, 0.45, 0.88));
    const tem = resolveDrySpot(cx, cz - r - 40, 14);
    buildFoxfireTemple(rng, tem.x, tem.z, 0, 1.0, out, { regionId: 'fox', lootId: 'fox_temple_chest', loreId: 'fox_temple_lore' });
    // Harbor Dock & Boat along `pond_foxfire` (-522, 248, r: 14) dry NW bank (clear of south road!)
    buildHarborDock(rng, -536, 242, 0.92, 0.92, out, { regionId: 'fox', lootId: 'fox_dock_chest' });
    buildFishingBoat(rng, -526, 244, -0.4, 0.88, out, { regionId: 'fox', id: 'fox_boat' });
    const cave = resolveDrySpot(cx + r + 28, cz - 18, 8);
    buildCrystalCaveEntrance(rng, cave.x, cave.z, -0.75, 0.88, out, { regionId: 'fox', lootId: 'fox_cave_chest', crystalId: 'fox_crystal_1' });
    const plat = resolveDrySpot(cx + r + 34, cz + 18, 12);
    buildTerrainPlateau(rng, plat.x, plat.z, 16, 16, 3.2, 0, out, { regionId: 'fox', rampSide: 'west', crownRuins: true });
    buildTreasureChest(rng, plat.x, plat.z, -0.5, 0.92, out, { regionId: 'fox', id: 'fox_plateau_chest', y: 3.2, echoes: 160, exp: 120 });
    const ws = resolveDrySpot(cx + 26, cz + r + 16, 6);
    buildAstralWaystone(rng, ws.x, ws.z, -0.35, 0.9, out, { regionId: 'fox', id: 'waystone_fox', label: 'Attune Foxfire Waystone' });
  } else if (id === 'ash') {
    stoneGeos.push(...buildSectGate(rng, cx, cz + r + 14, 0, 1.15));
    const cit = resolveDrySpot(cx, cz - r - 46, 16);
    buildGrandGothicCastle(rng, cit.x, cit.z, 0, 0.92, out, { regionId: 'ash', lootId: 'ash_citadel_chest', loreId: 'ash_citadel_lore' });
    const tow = resolveDrySpot(cx - r - 24, cz + 14, 8);
    buildRuinedWatchtower(rng, tow.x, tow.z, 0.8, 0.88, out, { regionId: 'ash', lootId: null });
    const bar = resolveDrySpot(cx + r + 28, cz + 12, 10);
    buildBarracksTrainingYard(rng, bar.x, bar.z, 0, 0.88, out, { regionId: 'ash' });
    const dun = resolveDrySpot(cx - r - 24, cz - 24, 8);
    buildDungeonEntrance(rng, dun.x, dun.z, 0.35, 0.9, out, { regionId: 'ash', loreId: 'ash_prison_ent_lore' });
    const pris = resolveDrySpot(cx - r - 58, cz - 22, 12);
    buildPrisonDungeonInterior(rng, pris.x, pris.z, 0, 0.90, out, {
      regionId: 'ash',
      gateId: 'shortcut_prison_cell',
      lootId: 'ash_prison_chest',
      loreId: 'ash_prison_lore',
    });
    const bal1 = resolveDrySpot(cx - 26, cz + r + 18, 6);
    const bal2 = resolveDrySpot(cx + 26, cz + r + 18, 6);
    const brr = resolveDrySpot(cx + r + 18, cz - 24, 6);
    const ws = resolveDrySpot(cx + 28, cz + r + 28, 6);
    buildSiegeBallista(rng, bal1.x, bal1.z, 0.25, 0.95, out, { regionId: 'ash' });
    buildSiegeBallista(rng, bal2.x, bal2.z, -0.25, 0.95, out, { regionId: 'ash' });
    buildWoodenBarricade(rng, brr.x, brr.z, -0.45, 0.95, out, { regionId: 'ash' });
    buildAstralWaystone(rng, ws.x, ws.z, -0.2, 0.9, out, { regionId: 'ash', id: 'waystone_ash', label: 'Attune Ashfall Waystone' });
  } else if (id === 'grove') {
    const chp = resolveDrySpot(cx - r - 28, cz - 28, 10);
    buildAncientRuinedChapel(rng, chp.x, chp.z, 0.65, 1.05, out, { regionId: 'grove', lootId: 'grove_monastery_chest', loreId: 'grove_monastery_lore' });
    const tow = resolveDrySpot(cx + r + 26, cz - 14, 8);
    buildRuinedWatchtower(rng, tow.x, tow.z, -0.75, 0.92, out, { regionId: 'grove', lootId: null });
    const cry = resolveDrySpot(cx, cz - r - 28, 8);
    buildSubterraneanCrypt(rng, cry.x, cry.z, 0, 0.88, out, { regionId: 'grove', lootId: 'grove_crypt_chest' });
    const mau = resolveDrySpot(cx + r + 30, cz + 20, 9);
    buildGothicMausoleum(rng, mau.x, mau.z, -0.6, 0.92, out, { regionId: 'grove', lootId: 'grove_mausoleum_chest' });
    // Moved cleanly NW onto dry grassy terrace well away from `pond_grove` (-340, 626, r: 18)!
    const comp = resolveDrySpot(cx - r - 38, cz - 52, 13);
    buildCryptDungeonComplex(rng, comp.x, comp.z, 0, 0.88, out, {
      regionId: 'grove',
      gateId: 'shortcut_grove_crypt',
      lootId: 'grove_deep_crypt_chest',
      loreId: 'grove_deep_crypt_lore',
    });
    const ob = resolveDrySpot(cx - r - 18, cz + 2, 5.5);
    const sarc = resolveDrySpot(cx + r + 16, cz + 32, 5.5);
    const grav = resolveDrySpot(cx + r + 22, cz + 8, 5.5);
    const ws = resolveDrySpot(cx - 26, cz + r + 16, 6);
    buildRunicObelisk(rng, ob.x, ob.z, 0.4, 0.92, out, { regionId: 'grove', id: 'grove_obelisk_1', title: 'BAMBOO SANCTUM OBELISK' });
    buildKnightSarcophagus(rng, sarc.x, sarc.z, -0.4, 0.95, out, { regionId: 'grove', loreId: 'grove_sarcophagus_lore' });
    buildGravestoneMonument(rng, grav.x, grav.z, -0.5, 0.95, out, { regionId: 'grove', loreId: 'grove_epitaph_lore' });
    buildAstralWaystone(rng, ws.x, ws.z, 0.3, 0.9, out, { regionId: 'grove', id: 'waystone_grove', label: 'Attune Windless Waystone' });
  } else if (id === 'code') {
    const lib = resolveDrySpot(cx, cz - r - 40, 14);
    buildArcaneLibrary(rng, lib.x, lib.z, 0, 1.0, out, { regionId: 'code', lootId: 'code_library_chest', loreId: 'code_library_lore' });
    const libIn = resolveDrySpot(cx + r + 38, cz - 14, 12);
    buildAstralLibraryInterior(rng, libIn.x, libIn.z, 0, 0.88, out, { regionId: 'code', lootId: 'code_astral_balcony_chest', loreId: 'code_astral_lore' });
    const ob = resolveDrySpot(cx - r - 22, cz, 5.5);
    const cr = resolveDrySpot(cx - r - 26, cz - 24, 6);
    const ws = resolveDrySpot(cx + 26, cz + r + 16, 6);
    buildRunicObelisk(rng, ob.x, ob.z, 0.5, 0.95, out, { regionId: 'code', id: 'code_obelisk_1', title: 'SCRIPT ARCHIVE OBELISK' });
    buildCrystalFormation(rng, cr.x, cr.z, 0.4, 1.0, out, { regionId: 'code', id: 'code_crystal_1', echoes: 120, exp: 80 });
    buildAstralWaystone(rng, ws.x, ws.z, -0.35, 0.9, out, { regionId: 'code', id: 'waystone_code', label: 'Attune Archive Waystone' });
  } else if (id === 'city') {
    const pal = resolveDrySpot(cx, cz - r - 44, 16);
    buildHalcyonPalace(rng, pal.x, pal.z, 0, 1.0, out, { regionId: 'city', lootId: 'city_palace_chest' });
    const h1 = resolveDrySpot(cx - 32, cz + r + 24, 8);
    const h2 = resolveDrySpot(cx + 32, cz + r + 24, 8);
    const cott = resolveDrySpot(cx + r + 30, cz - 18, 8);
    const st = resolveDrySpot(cx + r + 22, cz + 14, 6);
    const fnt = resolveDrySpot(cx, cz + r + 30, 6);
    const aq = resolveDrySpot(cx - r - 38, cz - 16, 11);
    buildAbandonedHouse(rng, h1.x, h1.z, 0.2, 1.0, out, { regionId: 'city', ruined: false, lootId: null });
    buildAbandonedHouse(rng, h2.x, h2.z, -0.2, 1.0, out, { regionId: 'city', ruined: false, lootId: null });
    buildTudorCottage(rng, cott.x, cott.z, -0.7, 0.92, out, { regionId: 'city', lootId: 'city_villa_chest' });
    buildMerchantStall(rng, st.x, st.z, -0.5, 0.92, out, { regionId: 'city', clothCol: [0.18, 0.34, 0.58] });
    buildGargoyleFountain(rng, fnt.x, fnt.z, 0, 0.95, out, { regionId: 'city' });
    buildGothicAqueduct(rng, aq.x, aq.z, 0.2, 0.95, out, { regionId: 'city', len: 42 });
    const l1 = resolveDrySpot(cx - 18, cz + r + 22, 4.5);
    const l2 = resolveDrySpot(cx + 18, cz + r + 22, 4.5);
    const ws = resolveDrySpot(cx - 28, cz + r + 16, 6);
    buildStreetLantern(rng, l1.x, l1.z, 0.2, 0.95, out, { regionId: 'city', banner: true });
    buildStreetLantern(rng, l2.x, l2.z, -0.2, 0.95, out, { regionId: 'city', banner: true });
    buildAstralWaystone(rng, ws.x, ws.z, 0.35, 0.9, out, { regionId: 'city', id: 'waystone_city', label: 'Attune Halcyon Waystone' });
  } else if (id === 'veil') {
    const ch = resolveDrySpot(cx, cz - r - 34, 10);
    buildAncientRuinedChapel(rng, ch.x, ch.z, 0, 0.96, out, { regionId: 'veil', lootId: 'veil_sunken_church', loreId: 'veil_church_lore' });
    const h1 = resolveDrySpot(cx - 28, cz + r + 22, 8);
    const h2 = resolveDrySpot(cx + 28, cz + r + 22, 8);
    buildAbandonedHouse(rng, h1.x, h1.z, 0.3, 0.95, out, { regionId: 'veil', ruined: true, lootId: null });
    buildAbandonedHouse(rng, h2.x, h2.z, -0.3, 0.95, out, { regionId: 'veil', ruined: false, lootId: null });
    const wm = resolveDrySpot(cx - r - 34, cz - 24, 8);
    buildWatermill(rng, wm.x, wm.z, 0.45, 0.95, out, { regionId: 'veil', id: 'veil_watermill', lootId: 'veil_mill_chest' });
    buildHarborDock(rng, cx + r + 24, cz + 12, -0.65, 0.95, out, { regionId: 'veil', lootId: 'veil_dock_chest' });
    buildFishingBoat(rng, cx + r + 32, cz + 22, 0.3, 0.92, out, { regionId: 'veil', id: 'veil_boat' });
    const cav = resolveDrySpot(cx + r + 28, cz - 26, 8);
    const ws = resolveDrySpot(cx + 26, cz + r + 16, 6);
    buildCrystalCaveEntrance(rng, cav.x, cav.z, -0.65, 0.88, out, { regionId: 'veil', lootId: 'veil_cave_chest', crystalId: 'veil_crystal_1' });
    buildAstralWaystone(rng, ws.x, ws.z, -0.35, 0.9, out, { regionId: 'veil', id: 'waystone_veil', label: 'Attune Veiled Waystone' });
  } else if (id === 'ring') {
    const cit = resolveDrySpot(cx, cz - r - 42, 16);
    buildSkybreakCitadel(rng, cit.x, cit.z, 0, 1.0, out, { regionId: 'ring', lootId: 'ring_astrolabe_chest' });
    const plat = resolveDrySpot(cx + r + 34, cz - 8, 12);
    buildTerrainPlateau(rng, plat.x, plat.z, 18, 18, 5.6, 0, out, { regionId: 'ring', rampSide: 'east', openSide: 'west', crownRuins: true });
    buildMechanicalLift(rng, plat.x - 11.2, plat.z, -Math.PI * 0.5, 1.0, out, {
      regionId: 'ring',
      id: 'ring_summit_lift',
      lowY: 0,
      highY: 5.6,
      label: 'Operate Skybreak Chain Lift',
    });
    buildTreasureChest(rng, plat.x, plat.z, -Math.PI * 0.5, 1.0, out, {
      regionId: 'ring',
      id: 'ring_summit_chest',
      y: 5.6,
      label: 'Open Skybreak Summit Coffer',
      echoes: 260,
      exp: 180,
      flaskBonus: 1,
    });
    const cav = resolveDrySpot(cx - r - 28, cz - 14, 8);
    const ws = resolveDrySpot(cx + 26, cz + r + 16, 6);
    buildCrystalCaveEntrance(rng, cav.x, cav.z, 0.8, 0.9, out, { regionId: 'ring', lootId: 'ring_cave_chest', crystalId: 'ring_crystal_1' });
    buildBonfireSanctuaryRing(rng, bonfire.x, bonfire.z, 0, 0.95, out, { regionId: 'ring' });
    buildAstralWaystone(rng, ws.x, ws.z, -0.3, 0.9, out, { regionId: 'ring', id: 'waystone_ring', label: 'Attune Skybreak Waystone' });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.4;
      if (Math.abs(Math.sin(a)) < 0.3 && Math.cos(a) > 0) continue;
      if (Math.cos(a) < -0.5) continue;
      const mx = cx + Math.sin(a) * (r + 24), mz = cz + Math.cos(a) * (r + 24);
      if (Math.hypot(mx - plat.x, mz - plat.z) < 22 || isOnOpenRoad(mx, mz, 12)) continue;
      buildMountainCrag(rng, mx, mz, 14, 24, [0.24, 0.29, 0.36], { stoneGeos, colliders });
    }
  } else if (id === 'foundry') {
    const cat = resolveDrySpot(cx, cz - r - 46, 16);
    buildCathedralOfGlass(rng, cat.x, cat.z, 0, 1.0, out, { regionId: 'foundry', lootId: 'foundry_cathedral_chest' });
    const catIn = resolveDrySpot(cx - r - 38, cz - 14, 12);
    buildCathedralGlassInterior(rng, catIn.x, catIn.z, 0, 0.88, out, { regionId: 'foundry', lootId: 'foundry_inner_sanctum_chest', loreId: 'foundry_inner_sanctum_lore' });
    const cr1 = resolveDrySpot(cx + r + 24, cz - 18, 6);
    const cr2 = resolveDrySpot(cx + r + 18, cz + 18, 6);
    const dun = resolveDrySpot(cx + r + 28, cz + 36, 8);
    const ws = resolveDrySpot(cx - 26, cz + r + 16, 6);
    buildCrystalFormation(rng, cr1.x, cr1.z, -0.4, 1.05, out, { regionId: 'foundry', id: 'foundry_crystal_1', echoes: 150, exp: 95 });
    buildCrystalFormation(rng, cr2.x, cr2.z, 0.5, 0.92, out, { regionId: 'foundry', id: 'foundry_crystal_2', echoes: 130, exp: 85 });
    buildDungeonEntrance(rng, dun.x, dun.z, -0.65, 0.9, out, { regionId: 'foundry', loreId: 'foundry_under_lore' });
    buildAstralWaystone(rng, ws.x, ws.z, 0.3, 0.9, out, { regionId: 'foundry', id: 'waystone_foundry', label: 'Attune Cathedral Waystone' });
  } else if (id === 'starless') {
    const fort = resolveDrySpot(cx, cz - r - 46, 16);
    buildObsidianFortress(rng, fort.x, fort.z, 0, 1.0, out, { regionId: 'starless', lootId: 'starless_vault_chest', loreId: 'starless_vault_lore' });
    const th = resolveDrySpot(cx + r + 40, cz - 12, 14);
    buildObsidianThroneHall(rng, th.x, th.z, 0, 0.90, out, { regionId: 'starless', lootId: 'starless_throne_chest', loreId: 'starless_throne_lore' });
    const plat = resolveDrySpot(cx - r - 34, cz - 4, 12);
    buildTerrainPlateau(rng, plat.x, plat.z, 18, 18, 5.2, 0, out, { regionId: 'starless', rampSide: 'west', openSide: 'east', crownRuins: true });
    buildMechanicalLift(rng, plat.x + 11.2, plat.z, Math.PI * 0.5, 1.0, out, {
      regionId: 'starless',
      id: 'starless_caldera_lift',
      lowY: 0,
      highY: 5.2,
      label: 'Operate Caldera Chain Lift',
    });
    buildTreasureChest(rng, plat.x, plat.z, Math.PI * 0.5, 1.0, out, {
      regionId: 'starless',
      id: 'starless_summit_chest',
      y: 5.2,
      label: 'Open Caldera Overlook Reliquary',
      echoes: 320,
      exp: 220,
    });
    const bal = resolveDrySpot(cx - 28, cz + r + 16, 6);
    const ws = resolveDrySpot(cx + 26, cz + r + 16, 6);
    buildSiegeBallista(rng, bal.x, bal.z, 0.25, 0.98, out, { regionId: 'starless' });
    buildAstralWaystone(rng, ws.x, ws.z, -0.25, 0.9, out, { regionId: 'starless', id: 'waystone_starless', label: 'Attune Caldera Waystone' });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.35;
      if (Math.abs(Math.sin(a)) < 0.28 && Math.cos(a) > 0) continue;
      if (Math.cos(a) < -0.5) continue;
      const sx = cx + Math.sin(a) * (r + 18), sz = cz + Math.cos(a) * (r + 18);
      if (Math.hypot(sx - plat.x, sz - plat.z) < 20 || isOnOpenRoad(sx, sz, 6)) continue;
      stoneGeos.push(buildSpike(rng, sx, 0, sz, {
        h: range(rng, 8, 16), w: 2.2, lean: 0.18, yaw: a, col: [0.06, 0.05, 0.08],
      }));
    }
  } else if (id === 'interchange') {
    const gw = resolveDrySpot(cx, cz - r - 40, 14);
    buildDimensionalGateway(rng, gw.x, gw.z, 0, 1.0, out, { regionId: 'interchange', lootId: 'interchange_rift_chest' });
    const clk = resolveDrySpot(cx - r - 34, cz - 8, 10);
    buildBrokenClockMechanism(rng, clk.x, clk.z, 0.45, 0.95, out, { regionId: 'interchange', loreId: 'interchange_clock_lore' });
    const ob = resolveDrySpot(cx + r + 24, cz - 14, 6);
    const cr = resolveDrySpot(cx + r + 22, cz + 18, 6);
    const ws = resolveDrySpot(cx - 26, cz + r + 16, 6);
    buildRunicObelisk(rng, ob.x, ob.z, -0.5, 0.95, out, { regionId: 'interchange', id: 'interchange_obelisk_1', title: 'RIFT CHRONO OBELISK' });
    buildCrystalFormation(rng, cr.x, cr.z, 0.4, 1.08, out, { regionId: 'interchange', id: 'interchange_crystal_1', echoes: 190, exp: 130 });
    buildAstralWaystone(rng, ws.x, ws.z, 0.3, 0.92, out, { regionId: 'interchange', id: 'waystone_interchange', label: 'Attune Interchange Waystone' });
  }

  if (bonfire) {
    stoneGeos.push(...buildBonfire(rng, bonfire.x, bonfire.z));
    colliders.add(bonfire.x, bonfire.z, 0.82, 'bonfire');
    const lA = resolveDrySpot(bonfire.x - 5.4, bonfire.z + 3.2, 3.8);
    const lB = resolveDrySpot(bonfire.x + 5.4, bonfire.z + 3.2, 3.8);
    buildStreetLantern(rng, lA.x, lA.z, 0.2, 0.88, out, { regionId: id, banner: true });
    buildStreetLantern(rng, lB.x, lB.z, -0.2, 0.88, out, { regionId: id, banner: true });
    bare?.push?.({ x: bonfire.x, z: bonfire.z, r: 3.6 });
  }
}
