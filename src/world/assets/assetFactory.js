import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../core/rng.js';
import { COMMON_GLSL } from '../../render/shaderLib.js';
import {
  FLAG, createDragonObjectMaterial, createCarvedGlyphMaterial, createPropArtMaterial,
} from '../../render/materials.js';
import { prep, paint, carve, mul, buildBonfire } from '../forest.js';
import { MAT_FN } from '../architecture/archMaterials.js';
import { StructBuilder } from '../architecture/archModules.js';
import { getPalette } from '../architecture/archRegistry.js';
import {
  buildAncientRuinedChapel, buildBlacksmithWorkshop, buildAbandonedHouse,
  buildFortifiedGatehouse, buildGrandGothicCastle, buildRuinedWatchtower, buildAncientGothicBridge,
} from '../architecture/benchmarks.js';
import {
  buildClocktowerMonument, buildMedievalTavernInn, buildFoxfireTemple,
  buildArcaneLibrary, buildObsidianFortress, buildSkybreakCitadel,
  buildHalcyonPalace, buildCathedralOfGlass, buildDimensionalGateway, buildSubterraneanCrypt,
} from '../architecture/monuments.js';
import {
  buildStableBarn, buildMerchantStall, buildHealersSanctuary, buildAlchemistWorkshop,
  buildBarracksTrainingYard, buildTudorCottage, buildGothicWaterWell, buildWatermill,
  buildDungeonEntrance, buildGothicMausoleum, buildKnightMonument, buildCrystalCaveEntrance,
  buildBonfireSanctuaryRing, buildGothicAqueduct,
} from '../architecture/newStructures.js';
import {
  buildObsidianThroneHall, buildTavernGreatHallInterior, buildCryptDungeonComplex,
  buildCathedralGlassInterior, buildPrisonDungeonInterior, buildAstralLibraryInterior,
} from '../architecture/interiors.js';
import {
  buildTreasureChest, buildStreetLantern, buildMerchantWagon, buildGravestoneMonument,
  buildGargoyleFountain, buildRunicObelisk, buildWoodenBarricade, buildWeaponRack,
  buildKnightSarcophagus, buildHarborDock, buildFishingBoat, buildCrystalFormation,
  buildSiegeBallista, buildAstralWaystone, buildRoadSignpost, buildAdventurerCamp,
  buildMechanicalLift, buildBrokenClockMechanism, buildTerrainPlateau,
} from '../architecture/props.js';
import { buildArmorStandPavilion } from '../openWorldStructures.js';
import { buildTreeByType, TREE_BY_ID } from '../nature/trees.js';
import { buildGeologyByType, GEOLOGY_BY_ID } from '../nature/geology.js';
import { buildVegetationByType } from '../nature/vegetation.js';
import { buildWaterAssetById } from './waterAssets.js';
import { JAPANESE_ARCH_BUILDERS } from '../architecture/japaneseStructures.js';
import { getAssetDef, getCustomObjectSpec } from './assetRegistry.js';
import { buildCustomObjectAsset } from '../creator/engine3dCore.js';

/**
 * Shared Asset Spawner & Transform/Physics Lifecycle Factory (`src/world/assets/assetFactory.js`).
 * Instantiates any registry item (`#01-#54`, Modular Parts, 18 Trees, 20 Geology formations,
 * 22 Vegetation types, Plateaus & Anchors) with synchronized OBB walls, walkable decks, interior
 * roof cutaways, animated groups, colliders, cleanup, and Sandbox-only unlit diagnostic shading.
 */

const ARCH_BUILDERS = {
  ruinedChapel: (r, x, z, y, s, o, opt) => buildAncientRuinedChapel(r, x, z, y, s, o, opt),
  blacksmithWorkshop: (r, x, z, y, s, o, opt) => buildBlacksmithWorkshop(r, x, z, y, s, o, opt),
  abandonedHouse: (r, x, z, y, s, o, opt) => buildAbandonedHouse(r, x, z, y, s, o, opt),
  fortifiedGatehouse: (r, x, z, y, s, o, opt) => buildFortifiedGatehouse(r, x, z, y, s, o, opt),
  grandGothicCastle: (r, x, z, y, s, o, opt) => buildGrandGothicCastle(r, x, z, y, s, o, opt),
  ruinedWatchtower: (r, x, z, y, s, o, opt) => buildRuinedWatchtower(r, x, z, y, s, o, opt),
  gothicBridge: (r, x, z, y, s, o, opt) => buildAncientGothicBridge(r, { x, z, yaw: y, len: 22 * s, wid: 6.2 * s, kind: 'stone', regionId: opt.regionId }, o),
  clocktowerMonument: (r, x, z, y, s, o, opt) => buildClocktowerMonument(r, x, z, y, s, o, opt),
  medievalTavern: (r, x, z, y, s, o, opt) => buildMedievalTavernInn(r, x, z, y, s, o, opt),
  foxfireTemple: (r, x, z, y, s, o, opt) => buildFoxfireTemple(r, x, z, y, s, o, opt),
  obsidianFortress: (r, x, z, y, s, o, opt) => buildObsidianFortress(r, x, z, y, s, o, opt),
  skybreakCitadel: (r, x, z, y, s, o, opt) => buildSkybreakCitadel(r, x, z, y, s, o, opt),
  arcaneLibrary: (r, x, z, y, s, o, opt) => buildArcaneLibrary(r, x, z, y, s, o, opt),
  halcyonPalace: (r, x, z, y, s, o, opt) => buildHalcyonPalace(r, x, z, y, s, o, opt),
  cathedralOfGlass: (r, x, z, y, s, o, opt) => buildCathedralOfGlass(r, x, z, y, s, o, opt),
  dimensionalGateway: (r, x, z, y, s, o, opt) => buildDimensionalGateway(r, x, z, y, s, o, opt),
  armorStandPavilion: (r, x, z, y, _s, o) => buildArmorStandPavilion(r, x, z, y, o),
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
  buildObsidianThroneHall,
  buildTavernGreatHallInterior,
  buildCryptDungeonComplex,
  buildCathedralGlassInterior,
  buildPrisonDungeonInterior,
  buildAstralLibraryInterior,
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
};

function buildModularPart(partId, rng, x, z, yaw, scale, out, regionId) {
  const pal = getPalette(regionId);
  const b = new StructBuilder(rng, pal, out, { x, y: 0, z, yaw, scale, regionId });
  const stone = MAT_FN.stoneAshlar(pal.stone, { moss: pal.moss });
  const wood = MAT_FN.woodPlank(pal.wood);
  const roof = MAT_FN.roofTile(pal.roof);
  const trim = MAT_FN.metalTrim(pal.metal);

  switch (partId) {
    case 'part_stone_wall':
      b.box(4.4, 4.0, 0.85, 0, 2.0, 0, stone);
      b.wallCol(0, 0, 2.2, 0.45, 0, 'mod_wall');
      break;
    case 'part_crenellated_wall':
      b.box(6.0, 4.6, 1.25, 0, 2.3, 0, stone);
      for (let mx = -2.4; mx <= 2.45; mx += 1.6) b.box(0.85, 0.95, 1.32, mx, 5.05, 0, stone);
      b.wallCol(0, 0, 3.0, 0.65, 0, 'mod_curtain');
      break;
    case 'part_arched_doorway':
      b.box(1.5, 4.2, 0.9, -1.75, 2.1, 0, stone);
      b.box(1.5, 4.2, 0.9, 1.75, 2.1, 0, stone);
      b.wallCol(-1.75, 0, 0.75, 0.45, 0, 'mod_door_l');
      b.wallCol(1.75, 0, 0.75, 0.45, 0, 'mod_door_r');
      b.gothicPortal(0, 0, 0, 2.2, 3.4, 0.95, 0, { doors: 'open' });
      break;
    case 'part_lancet_window':
      b.box(2.8, 4.2, 0.75, 0, 2.1, 0, stone);
      b.lancetWindow(0, 2.3, 0.39, 1.1, 2.2, 0, { glow: true, glassCol: pal.glass });
      b.wallCol(0, 0, 1.4, 0.4, 0, 'mod_window');
      break;
    case 'part_floor_deck':
      b.box(6.0, 0.36, 6.0, 0, 0.18, 0, stone, { bucket: 'slab' });
      b.deck(0, 0, 3.0, 3.0, 0.36, 0.36);
      break;
    case 'part_stone_stair':
      b.stairRun(0, 0, 3.6, 5.6, 0.0, 3.0, 9, 0);
      break;
    case 'part_roof_gable':
      b.box(3.4, 0.34, 5.2, -1.45, 1.0, 0, roof, { rz: 0.56 });
      b.box(3.4, 0.34, 5.2, 1.45, 1.0, 0, roof, { rz: -0.56 });
      b.box(0.55, 0.55, 5.3, 0, 1.95, 0, stone);
      break;
    case 'part_stone_pillar':
      b.cyl(0.52, 0.44, 5.2, 8, 0, 2.6, 0, stone);
      b.box(1.25, 0.38, 1.25, 0, 0.19, 0, stone);
      b.wallCol(0, 0, 0.55, 0.55, 0, 'mod_pillar');
      break;
    case 'part_iron_railing':
      b.box(4.0, 0.14, 0.16, 0, 1.12, 0, trim);
      for (let ix = -1.8; ix <= 1.85; ix += 0.6) b.box(0.1, 1.1, 0.1, ix, 0.55, 0, trim);
      b.wallCol(0, 0, 2.0, 0.2, 0, 'mod_rail');
      break;
    case 'part_wooden_balcony':
      b.box(5.0, 0.3, 2.6, 0, 0.15, 0, wood, { bucket: 'slab' });
      b.deck(0, 0, 2.5, 1.3, 0.3, 0.3);
      break;
    case 'part_brazier_stand':
      b.brazier(0, 0, 0, 1.0, pal.glow);
      b.wallCol(0, 0, 0.45, 0.45, 0, 'mod_brazier');
      break;
    case 'part_wooden_plank_bridge':
      b.box(3.6, 0.32, 6.0, 0, 0.16, 0, wood, { bucket: 'slab' });
      b.deck(0, 0, 1.8, 3.0, 0.32, 0.32);
      break;
    case 'part_banner_pole':
      b.cyl(0.06, 0.05, 3.8, 6, 0, 1.9, 0, trim);
      b.banner(0, 2.6, 0.08, 0.85, 1.8, 0, { col: pal.accent });
      break;
    default:
      b.box(3.0, 3.0, 0.8, 0, 1.5, 0, stone);
  }
}

/**
 * Sandbox-only Smooth Lit Non-ASCII Material (`alpha = 0.0` skips screen ASCII grid cleanly).
 * Leaves all core game hybrid ASCII shaders untouched!
 */
export function createDiagnosticUnlitMaterial(U) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMoonDir: U?.uMoonDir ?? { value: new THREE.Vector3(0.4, 0.8, 0.4).normalize() },
      uFogColor: U?.uFogColor ?? { value: new THREE.Color(0.015, 0.02, 0.03) },
      uFogNear: U?.uFogNear ?? { value: 60 },
      uFogFar: U?.uFogFar ?? { value: 320 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aCol;
      varying vec3 vCol;
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        vCol = aCol;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${COMMON_GLSL}
      varying vec3 vCol;
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        float ndl = max(0.0, dot(normalize(vN), normalize(uMoonDir)));
        vec3 lit = vCol * (0.42 + 0.95 * ndl + 0.25 * max(0.0, vN.y));
        lit = mix(lit, lit * 1.15, 0.2);
        gl_FragColor = vec4(applyFog(lit, vW), 0.0);
      }
    `,
    side: THREE.DoubleSide,
  });
}

function buildDiagnosticWireframe(bbox) {
  const w = Math.max(0.5, bbox.maxX - bbox.minX);
  const h = Math.max(0.5, bbox.maxY - bbox.minY);
  const d = Math.max(0.5, bbox.maxZ - bbox.minZ);
  const box = new THREE.BoxGeometry(w, h, d);
  const edges = new THREE.EdgesGeometry(box);
  box.dispose();
  const mat = new THREE.LineBasicMaterial({ color: 0xf0c975, transparent: true, opacity: 0.78 });
  const line = new THREE.LineSegments(edges, mat);
  line.position.set((bbox.minX + bbox.maxX) * 0.5, (bbox.minY + bbox.maxY) * 0.5, (bbox.minZ + bbox.maxZ) * 0.5);
  line.visible = false;
  return line;
}

/**
 * Unified Asset Spawner used identically by Testing Sandbox, Open World Creator & Showcase Gallery.
 */
export function spawnSharedAsset({
  assetId,
  instanceId = null,
  x = 0,
  y = 0,
  z = 0,
  yaw = 0,
  scale = 1,
  regionId = 'refuge',
  seed = 1337,
  U,
  physics = null,
  colliders = null,
  animator = null,
  interactablesOut = null,
  diagnosticUnlit = false,
  highlight = false,
  custom = null,
  pipeline = null,
} = {}) {
  const def = getAssetDef(assetId);
  if (!def) return null;

  const group = new THREE.Group();
  group.name = `asset_${def.id}`;

  const treeMat = createDragonObjectMaterial(U, { fadeNearPlayer: true, side: THREE.DoubleSide });
  const stoneMat = createPropArtMaterial(U, { fadeNearPlayer: true });
  const slabMat = createCarvedGlyphMaterial(U, { gain: 1.5, lumScale: 2.1, edge: 0.35, inkFloor: 0.04, viewPitch: 0.65 });
  const diagMat = createDiagnosticUnlitMaterial(U);

  const tracked = {
    meshes: [],
    colliderRefs: [],
    physicsBoxes: [],
    physicsDecks: [],
    physicsRoofZones: [],
    animHandles: [],
    interactables: [],
    extraDisposables: [],
    updaters: [],
    wireframe: null,
  };

  let cur = { x, y, z, yaw, scale, regionId, diagnosticUnlit, highlight, custom: custom ?? {} };

  const removeFromArray = (arr, item) => {
    if (!arr || !item) return;
    const idx = arr.indexOf(item);
    if (idx >= 0) arr.splice(idx, 1);
  };

  const clearPhysicsAndMeshes = () => {
    for (const c of tracked.colliderRefs) colliders?.remove?.(c);
    tracked.colliderRefs.length = 0;

    if (physics) {
      for (const b of tracked.physicsBoxes) removeFromArray(physics.boxes, b);
      for (const d of tracked.physicsDecks) removeFromArray(physics.decks, d);
      for (const rz of tracked.physicsRoofZones) removeFromArray(physics.roofZones, rz);
    }
    tracked.physicsBoxes.length = 0;
    tracked.physicsDecks.length = 0;
    tracked.physicsRoofZones.length = 0;

    for (const it of tracked.interactables) removeFromArray(interactablesOut, it);
    tracked.interactables.length = 0;

    if (animator?.items && tracked.animHandles.length) {
      for (const ah of tracked.animHandles) removeFromArray(animator.items, ah);
    }
    tracked.animHandles.length = 0;

    for (const u of tracked.updaters) removeFromArray(animator?.customUpdaters, u);
    tracked.updaters.length = 0;

    for (const d of tracked.extraDisposables) {
      try { d?.dispose?.(); } catch {}
    }
    tracked.extraDisposables.length = 0;

    while (group.children.length) {
      const ch = group.children.pop();
      ch?.traverse?.((n) => {
        if (n.geometry) n.geometry.dispose?.();
        if (n.isLineSegments && n.material) n.material.dispose?.();
      });
    }
    tracked.meshes.length = 0;
    tracked.wireframe = null;
  };

  const buildAtCurrent = () => {
    clearPhysicsAndMeshes();
    const rng = mulberry32(seed >>> 0);
    const stoneGeos = [], woodGeos = [], glassGeos = [], glowGeos = [], slabGeos = [];
    const roofBatches = [], gateBatches = [], animBatches = [], bare = [], interactables = [], lightSpecs = [], dummies = [];

    // Spy wrappers capture every registered collider & physics primitive owned strictly by THIS asset
    const spyColliders = {
      add(cx, cz, cr, kind) {
        const ref = colliders?.add ? colliders.add(cx, cz, cr, kind) : { x: cx, z: cz, r: cr, kind };
        tracked.colliderRefs.push(ref);
        return ref;
      },
      remove(ref) {
        colliders?.remove?.(ref);
      },
    };
    const spyPhysics = physics
      ? {
          addBox(cx, cz, hw, hd, byaw, tag, opts) {
            const b = physics.addBox(cx, cz, hw, hd, byaw, tag, opts);
            tracked.physicsBoxes.push(b);
            return b;
          },
          addGate(gid, cx, cz, hw, hd, byaw, opts) {
            return physics.addGate(gid, cx, cz, hw, hd, byaw, opts);
          },
          addDeck(cx, cz, hw, hd, byaw, opts) {
            const d = physics.addDeck(cx, cz, hw, hd, byaw, opts);
            tracked.physicsDecks.push(d);
            return d;
          },
          addDynamicDeck(cx, cz, hw, hd, byaw, dy, margin) {
            return physics.addDynamicDeck(cx, cz, hw, hd, byaw, dy, margin);
          },
          gates: physics.gates,
        }
      : null;

    const out = {
      stoneGeos, woodGeos, glassGeos, glowGeos, slabGeos,
      roofBatches, gateBatches, animBatches, bare, interactables, lightSpecs, dummies,
      colliders: spyColliders,
      physics: spyPhysics,
    };

    const opts = {
      regionId: cur.regionId,
      id: instanceId ?? `sbx_${def.id}`,
      lootId: null,
      loreId: null,
      y: cur.y,
    };

    if (def.kind === 'arch') {
      const fn = ARCH_BUILDERS[def.builderId];
      if (fn) fn(rng, cur.x, cur.z, cur.yaw, cur.scale, out, opts);
    } else if (def.kind === 'japanese_arch') {
      const fn = JAPANESE_ARCH_BUILDERS[def.builderId];
      if (fn) fn(rng, cur.x, cur.z, cur.yaw, cur.scale, out, opts);
    } else if (def.kind === 'plateau') {
      buildTerrainPlateau(rng, cur.x, cur.z, 16 * cur.scale, 16 * cur.scale, 3.2 * cur.scale, cur.yaw, out, {
        regionId: cur.regionId, rampSide: 'south', crownRuins: true,
      });
    } else if (def.kind === 'modular') {
      buildModularPart(def.builderId, rng, cur.x, cur.z, cur.yaw, cur.scale, out, cur.regionId);
    } else if (def.kind === 'tree') {
      const res = buildTreeByType(def.builderId, rng, cur.x, cur.z, { scale: cur.scale, yaw: cur.yaw });
      woodGeos.push(...res.woods);
      stoneGeos.push(...res.stones);
      glowGeos.push(...res.glow);
      const tSpec = TREE_BY_ID[def.builderId];
      if (tSpec?.colliderR > 0) spyColliders.add(cur.x, cur.z, tSpec.colliderR * cur.scale, 'trunk');
    } else if (def.kind === 'rock') {
      const res = buildGeologyByType(def.builderId, rng, cur.x, cur.z, { scale: cur.scale, yaw: cur.yaw });
      stoneGeos.push(...res.stones);
      glowGeos.push(...res.glow);
      const gSpec = GEOLOGY_BY_ID[def.builderId];
      if (gSpec?.colliderR > 0) spyColliders.add(cur.x, cur.z, gSpec.colliderR * cur.scale, 'boulder');
    } else if (def.kind === 'vegetation') {
      const res = buildVegetationByType(def.builderId, rng, cur.x, cur.z, { scale: cur.scale, yaw: cur.yaw });
      woodGeos.push(...res.woods);
      glowGeos.push(...res.glow);
    } else if (def.kind === 'water') {
      const res = buildWaterAssetById(def.builderId, rng, U, { scale: cur.scale, custom: cur.custom });
      const xf = (g) => {
        if (cur.scale !== 1) g.scale(cur.scale, cur.scale, cur.scale);
        if (cur.yaw) g.rotateY(cur.yaw);
        g.translate(cur.x, cur.y, cur.z);
        return g;
      };
      for (const sg of res.stones) stoneGeos.push(xf(sg));
      for (const sl of res.slabs) slabGeos.push(xf(sl));
      for (const lf of res.leaves) woodGeos.push(xf(lf));
      const cos = Math.cos(cur.yaw), sin = Math.sin(cur.yaw);
      for (const c of res.colliders) {
        const rx = c.x * cur.scale, rz = c.z * cur.scale;
        spyColliders.add(cur.x + rx * cos + rz * sin, cur.z - rx * sin + rz * cos, c.r * cur.scale, c.kind);
      }
      if (res.customMeshes.length) {
        const wPivot = new THREE.Group();
        wPivot.name = `${def.id}_waterPivot`;
        wPivot.position.set(cur.x, cur.y, cur.z);
        wPivot.rotation.y = cur.yaw;
        wPivot.scale.setScalar(cur.scale);
        for (const m of res.customMeshes) {
          if (pipeline?.uWaterRefl && m.material?.uniforms?.tRefl) {
            const wr = pipeline.uWaterRefl;
            m.material.uniforms.tRefl = wr.tRefl;
            m.material.uniforms.tSceneDepth = wr.tSceneDepth;
            m.material.uniforms.tSceneColor = wr.tSceneColor;
            m.material.uniforms.uReflMatrix = wr.uReflMatrix;
            m.material.uniforms.uReflOn = wr.uReflOn;
            m.material.uniforms.uDepthReady = wr.uDepthReady;
            m.material.uniforms.uRefractReady = wr.uRefractReady;
            m.material.uniforms.uInvViewProj = wr.uInvViewProj;
            m.material.uniforms.uNear = wr.uNear;
            m.material.uniforms.uFar = wr.uFar;
            m.material.uniforms.uRes = wr.uRes;
          }
          wPivot.add(m);
        }
        group.add(wPivot);
      }
      if (res.disposables.length) tracked.extraDisposables.push(...res.disposables);
      if (res.updaters.length && animator) {
        animator.customUpdaters ??= [];
        for (const u of res.updaters) {
          tracked.updaters.push(u);
          animator.customUpdaters.push(u);
        }
      }
    } else if (def.kind === 'spawner') {
      stoneGeos.push(...buildBonfire(rng, cur.x, cur.z));
      spyColliders.add(cur.x, cur.z, 0.82 * cur.scale, 'bonfire');
    } else if (def.kind === 'custom_3d') {
      const objSpec = getCustomObjectSpec(def.builderId) ?? cur.custom?.objectSpec ?? null;
      if (objSpec) {
        buildCustomObjectAsset(objSpec, rng, cur.x, cur.z, cur.yaw, cur.scale, out, cur.regionId, opts);
        for (const ls of lightSpecs) {
          const pl = new THREE.PointLight(ls.color ?? '#ffaa55', ls.intensity ?? 1.8, ls.distance ?? 14, 1.5);
          pl.position.set(ls.x, ls.y, ls.z);
          group.add(pl);
          tracked.extraDisposables.push({ dispose: () => { pl.parent?.remove?.(pl); pl.dispose?.(); } });
        }
      }
    } else {
      // NPC / Enemy / Road marker visual plinth for Sandbox/Creator placement preview
      const col = def.category === 'miniboss' ? [0.85, 0.25, 0.22]
        : def.category === 'enemy' ? [0.65, 0.28, 0.18]
          : def.category === 'npc' ? [0.28, 0.72, 0.56]
            : [0.62, 0.52, 0.28];
      const post = prep(new THREE.CylinderGeometry(0.42 * cur.scale, 0.58 * cur.scale, 1.9 * cur.scale, 8));
      post.translate(cur.x, 0.95 * cur.scale, cur.z);
      carve(post, { col, ink: 1.0, ao: () => 0.95 });
      stoneGeos.push(post);
    }

    for (const gp of glassGeos) {
      paint(gp, { col: [0.36, 0.72, 1.15], flag: FLAG.ART_PROP, ao: () => 0.95 });
    }

    const pushBucket = (geos, suffix, defaultMat) => {
      if (!geos?.length) return;
      const painted = [], carved = [];
      for (const g of geos) {
        if (!g?.attributes?.position) continue;
        if (cur.y && def.kind !== 'plateau' && !def.hasInterior) g.translate(0, cur.y, 0);
        if (!g.attributes.normal) g.computeVertexNormals();
        if (g.attributes.aFlag) painted.push(g);
        else carved.push(g);
      }
      if (painted.length) {
        const merged = mergeGeometries(painted);
        if (merged) {
          const m = new THREE.Mesh(merged, cur.diagnosticUnlit ? diagMat : (defaultMat ?? treeMat));
          m.name = `${def.id}_${suffix}_p`;
          m.userData.origMat = defaultMat ?? treeMat;
          group.add(m);
          tracked.meshes.push(m);
        }
      }
      if (carved.length) {
        const merged = mergeGeometries(carved);
        if (merged) {
          const m = new THREE.Mesh(merged, cur.diagnosticUnlit ? diagMat : (defaultMat ?? stoneMat));
          m.name = `${def.id}_${suffix}_c`;
          m.userData.origMat = defaultMat ?? stoneMat;
          group.add(m);
          tracked.meshes.push(m);
        }
      }
    };

    pushBucket([...woodGeos, ...stoneGeos], 'body', null);
    pushBucket([...glowGeos, ...glassGeos], 'fx', null);
    pushBucket(slabGeos, 'slab', slabMat);

    for (let i = 0; i < roofBatches.length; i++) {
      const rb = roofBatches[i];
      pushBucket(rb.geos, `roof_${i}`, null);
      if (physics && rb.geos.length) {
        const lastMeshes = tracked.meshes.slice(-2);
        const rz = physics.addRoofZone(rb.cx, rb.cz, rb.hw, rb.hd, rb.yaw, lastMeshes);
        tracked.physicsRoofZones.push(rz);
      }
    }

    for (let i = 0; i < animBatches.length; i++) {
      const ab = animBatches[i];
      if (!ab?.geos?.length) continue;
      const agrp = new THREE.Group();
      agrp.name = `${def.id}_anim_${i}`;
      const painted = ab.geos.filter((g) => !!g?.attributes?.aFlag);
      const carved = ab.geos.filter((g) => g && !g.attributes?.aFlag);
      if (painted.length) {
        const gm = mergeGeometries(painted);
        if (gm) {
          const m = new THREE.Mesh(gm, cur.diagnosticUnlit ? diagMat : treeMat);
          m.userData.origMat = treeMat;
          agrp.add(m);
          tracked.meshes.push(m);
        }
      }
      if (carved.length) {
        const gm = mergeGeometries(carved);
        if (gm) {
          const m = new THREE.Mesh(gm, cur.diagnosticUnlit ? diagMat : stoneMat);
          m.userData.origMat = stoneMat;
          agrp.add(m);
          tracked.meshes.push(m);
        }
      }
      if (agrp.children.length) {
        group.add(agrp);
        if (animator) {
          const prevLen = animator.items?.length ?? 0;
          animator.register(ab, agrp);
          if (animator.items && animator.items.length > prevLen) {
            tracked.animHandles.push(animator.items[animator.items.length - 1]);
          }
        }
      }
    }

    if (interactablesOut && interactables.length) {
      for (const it of interactables) {
        interactablesOut.push(it);
        tracked.interactables.push(it);
      }
    }

    // Compute exact world bounding box + optional selection wireframe
    const box3 = new THREE.Box3().setFromObject(group);
    const empty = box3.isEmpty();
    const bbox = empty
      ? { minX: cur.x - 1, minY: 0, minZ: cur.z - 1, maxX: cur.x + 1, maxY: 2, maxZ: cur.z + 1, radius: 1.5 }
      : {
          minX: box3.min.x, minY: box3.min.y, minZ: box3.min.z,
          maxX: box3.max.x, maxY: box3.max.y, maxZ: box3.max.z,
          radius: Math.max(0.8, Math.hypot(box3.max.x - box3.min.x, box3.max.z - box3.min.z) * 0.5),
        };
    handle.bbox = bbox;

    const wf = buildDiagnosticWireframe(bbox);
    wf.visible = !!cur.highlight;
    group.add(wf);
    tracked.wireframe = wf;
  };

  const handle = {
    instanceId: instanceId ?? `inst_${Date.now().toString(36)}`,
    assetId: def.id,
    def,
    group,
    bbox: null,
    get transform() {
      return { x: cur.x, y: cur.y, z: cur.z, yaw: cur.yaw, scale: cur.scale, regionId: cur.regionId };
    },
    get physicsSummary() {
      return {
        colliders: tracked.colliderRefs.length,
        boxes: tracked.physicsBoxes.length,
        decks: tracked.physicsDecks.length,
        roofZones: tracked.physicsRoofZones.length,
        interactables: tracked.interactables.length,
        meshes: tracked.meshes.length,
      };
    },
    setTransform(next = {}) {
      cur = {
        ...cur,
        x: Number.isFinite(next.x) ? next.x : cur.x,
        y: Number.isFinite(next.y) ? next.y : cur.y,
        z: Number.isFinite(next.z) ? next.z : cur.z,
        yaw: Number.isFinite(next.yaw) ? next.yaw : cur.yaw,
        scale: Number.isFinite(next.scale) ? Math.max(0.25, Math.min(4.0, next.scale)) : cur.scale,
        regionId: next.regionId ?? cur.regionId,
      };
      buildAtCurrent();
    },
    setDiagnosticUnlit(on) {
      cur.diagnosticUnlit = !!on;
      for (const m of tracked.meshes) {
        m.material = cur.diagnosticUnlit ? diagMat : (m.userData.origMat ?? stoneMat);
      }
    },
    setHighlight(on) {
      cur.highlight = !!on;
      if (tracked.wireframe) tracked.wireframe.visible = cur.highlight;
    },
    setVisible(on) {
      group.visible = !!on;
    },
    dispose(scene = null) {
      clearPhysicsAndMeshes();
      group.parent?.remove?.(group);
      scene?.remove?.(group);
      treeMat.dispose?.();
      stoneMat.dispose?.();
      slabMat.dispose?.();
      diagMat.dispose?.();
    },
  };

  buildAtCurrent();
  return handle;
}
