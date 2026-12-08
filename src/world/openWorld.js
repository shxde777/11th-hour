import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  FLAG, createDragonObjectMaterial, createCarvedGlyphMaterial, createPropArtMaterial,
} from '../render/materials.js';
import { gi } from '../render/glyphs.js';
import { markCaster } from '../render/pipeline.js';
import { mulberry32, range } from '../core/rng.js';
import { CONFIG } from '../core/config.js';
import { TAU } from '../core/math.js';
import { COMMON_GLSL } from '../render/shaderLib.js';
import {
  prep, lumpy, carve, paint, mul, BARK, STONE, buildDeadTree, buildBoulder, buildStump, buildOak, buildPine, growOn,
} from './forest.js';
import { fbm2, hash2 } from '../core/rng.js';
import { buildCinderTree } from './landmarks.js';
import {
  buildMoonlitWillow, buildTwistedOak, buildBlackwoodPine, buildSilverleafTree,
} from './cinemaAssets.js';
import { buildCypressTree } from './cinemaArena.js';
import { bambooStalkOf, GROVE_LOOKS } from './windlessGrove.js';
import {
  OPEN_WORLD_BOUNDS, OPEN_REGIONS, OPEN_BRIDGES, OPEN_PONDS, OPEN_LANDMARKS,
  openWorldOuterBoundAt, resolveOpenWater, isOnOpenRoad, isInPond,
  buildOpenWorldAtlasTexture, buildOpenWorldSurfaceAtlasTexture,
} from './openWorldLayout.js';
import {
  addBridgeGeometry, buildRefugeHub, buildResurrectionWilds, buildStoryLandmarks, buildDominionChunk, buildMountainCrag,
} from './openWorldStructures.js';
import { OpenWorldArenaStreamer } from './openWorldArenas.js';
import { ArchitecturePhysics } from './architecture/archPhysics.js';
import { OpenWorldAnimator } from './architecture/archAnimated.js';
import { biomeForRegion, pickWeighted } from './nature/biomeRegistry.js';
import { TREE_BY_ID, buildTreeByType } from './nature/trees.js';
import { GEOLOGY_BY_ID, buildGeologyByType } from './nature/geology.js';
import { buildVegetationByType } from './nature/vegetation.js';
import {
  isNaturalPlacementClear, composeForestCluster, composeMountainCliff,
  composeWaterfront, composeBurialGround, composeRoadsideRuin, composeSanctuaryGlade,
} from './nature/compositions.js';
import { sampleOpenWorld } from './openWorldLayout.js';
import { spawnSharedAsset } from './assets/assetFactory.js';
import { OpenWorldWeatherController } from './openWorldWeather.js';
import {
  buildCurvedWaterfallGeometry,
  buildOrganicWaterSurfaceGeo,
  createWaterfallFlowMaterial,
} from '../render/water/waterfallSystem.js';
import { createReflectiveWaterMaterial } from '../render/water/waterMaterial.js';
import { LAYER_WATER } from '../render/shaderLib.js';

/**
 * Combined Seamless Open World (`src/world/openWorld.js`).
 * Combines all 11 authentic Boss Rush arenas + The Last Refuge Royal Kingdom (Hub) + Resurrection Wilds
 * + Frontier Villages, Watchforts, Forests, Lakes & Mountains into one contiguous 2400 × 1800 m continent.
 */

const SKYLINE_SITES = Object.freeze([
  { id: 'sky_refuge', x: 0, z: -44, w: 9.2, h: 42, d: 9.2, col: [0.24, 0.26, 0.34], kind: 'spire' },
  { id: 'sky_obsidian', x: 0, z: -690, w: 38, h: 74, d: 38, col: [0.10, 0.06, 0.08], kind: 'peak' },
  { id: 'sky_ring', x: -780, z: -630, w: 42, h: 66, d: 42, col: [0.26, 0.32, 0.42], kind: 'peak' },
  { id: 'sky_cathedral', x: 560, z: -375, w: 18, h: 48, d: 18, col: [0.30, 0.38, 0.56], kind: 'spire' },
  { id: 'sky_interchange', x: 940, z: -580, w: 22, h: 38, d: 22, col: [0.58, 0.36, 0.92], kind: 'rift' },
  { id: 'sky_city', x: 720, z: -35, w: 14, h: 42, d: 14, col: [0.24, 0.25, 0.32], kind: 'spire' },
  { id: 'sky_west_range', x: -1040, z: 10, w: 36, h: 62, d: 36, col: [0.14, 0.16, 0.20], kind: 'peak' },
  { id: 'sky_east_range', x: 1040, z: 240, w: 36, h: 58, d: 36, col: [0.14, 0.15, 0.19], kind: 'peak' },
]);

function buildSkylineMesh(rng, U) {
  const g = new THREE.Group();
  g.name = 'openWorldSkyline';
  const geos = [];
  const riftGeos = [];
  for (const s of SKYLINE_SITES) {
    if (s.kind === 'peak') {
      const m = prep(new THREE.ConeGeometry(s.w, s.h, 7));
      m.translate(s.x, s.h * 0.48, s.z);
      carve(m, { col: s.col, ink: 0.9, ao: (_x, py) => 0.4 + 0.6 * Math.min(1, py / s.h) });
      geos.push(m);
    } else if (s.kind === 'spire') {
      const m1 = prep(new THREE.BoxGeometry(s.w, s.h * 0.45, s.d));
      m1.translate(s.x, s.h * 0.225, s.z);
      carve(m1, { col: s.col, ink: 1.0, ao: (_x, py) => 0.45 + 0.55 * Math.min(1, py / s.h) });
      const m2 = prep(new THREE.BoxGeometry(s.w * 0.62, s.h * 0.42, s.d * 0.62));
      m2.translate(s.x, s.h * 0.62, s.z);
      carve(m2, { col: mul(s.col, 1.12), ink: 1.0, ao: (_x, py) => 0.55 + 0.45 * Math.min(1, py / s.h) });
      const m3 = prep(new THREE.ConeGeometry(s.w * 0.48, s.h * 0.28, 6));
      m3.translate(s.x, s.h * 0.94, s.z);
      carve(m3, { col: mul(s.col, 1.25), ink: 1.1, ao: () => 0.9 });
      geos.push(m1, m2, m3);
    } else if (s.kind === 'rift') {
      const t = prep(new THREE.TorusGeometry(s.w, 0.85, 8, 32));
      t.translate(s.x, s.h, s.z);
      paint(t, { col: s.col, flag: FLAG.ART_PROP, ao: () => 1.0 });
      riftGeos.push(t);
    }
  }
  const matStone = createPropArtMaterial(U, { side: THREE.FrontSide });
  if (geos.length) {
    const m = new THREE.Mesh(mergeGeometries(geos), matStone);
    m.name = 'skylinePeaks';
    g.add(m);
  }
  if (riftGeos.length) {
    const rm = new THREE.Mesh(mergeGeometries(riftGeos), createDragonObjectMaterial(U, { side: THREE.DoubleSide }));
    rm.name = 'skylineRift';
    g.add(rm);
  }
  return g;
}

function addCascadeWaterfalls(U, group, colliders, rng) {
  const wfSpots = [
    // Moonlit Sanctuary Cliff Waterfall NW of The Last Refuge (#30 story landmark)
    { x: -195, z: -162, w: 8.5, h: 15.0, yaw: 0.45, col: [0.58, 0.82, 1.1] },
    // Skybreak Ring northern mountain falls
    { x: -620, z: -645, w: 10.0, h: 19.0, yaw: 0.28, col: [0.64, 0.86, 1.15] },
    // Foxfire Terrace river falls
    { x: -355, z: 155, w: 7.2, h: 11.5, yaw: 0.72, col: [0.55, 0.82, 1.05] },
    // Cathedral of Glass cliff falls
    { x: 430, z: -380, w: 8.8, h: 15.5, yaw: -0.35, col: [0.68, 0.88, 1.18] },
    // Halcyon Plaza eastern aqueduct cascade
    { x: 545, z: 105, w: 8.0, h: 13.0, yaw: -0.48, col: [0.60, 0.84, 1.12] },
  ];
  const matWfMain = createWaterfallFlowMaterial(U, { layerBias: 1.05 });
  const matWfSec = createWaterfallFlowMaterial(U, { layerBias: 1.2, isSecondary: true });
  const poolMat = createReflectiveWaterMaterial(U, { waterY: 0.05, flowSpeed: 1.0, refractEnabled: false });
  const cliffMat = createPropArtMaterial(U, { side: THREE.FrontSide });
  const cliffGeos = [];
  for (const w of wfSpots) {
    // Stepped wet crag cliffs + mid-cascade flow divider boulder (preserves collider radius & landmark location)
    const cos = Math.cos(w.yaw), sin = Math.sin(w.yaw);
    const placeStone = (lx, ly, lz, s, sy = 1.1) => {
      const b = buildBoulder(rng, 0, 0, s);
      b.scale(1, sy, 1.1);
      b.translate(lx, ly, lz);
      b.rotateY(w.yaw);
      b.translate(w.x, 0, w.z);
      carve(b, { col: [0.09, 0.12, 0.15], moss: 0.34, ink: 0.9, ao: () => 0.62 });
      cliffGeos.push(b);
    };
    placeStone(-w.w * 0.56, 0, -1.8, w.w * 0.42, 1.5);
    placeStone(w.w * 0.56, 0, -1.8, w.w * 0.42, 1.5);
    placeStone(0, w.h * 0.45, -2.5, w.w * 0.62, 1.5);
    placeStone(0, w.h * 0.96, -1.8, w.w * 0.54, 0.55);
    placeStone(-w.w * 0.14, w.h * 0.38, 0.5, 1.05, 0.85);
    colliders.add(w.x, w.z, w.w * 0.55, 'stone');

    const mainSheet = buildCurvedWaterfallGeometry({
      x: 0, zLip: -0.6, zBase: 1.8, yBottom: 0.02, yTop: w.h, width: w.w, cols: 16, rows: 18,
    });
    mainSheet.rotateY(w.yaw);
    mainSheet.translate(w.x, 0, w.z);
    const m = new THREE.Mesh(mainSheet, matWfMain);
    m.name = 'openWorldWaterfall';
    group.add(m);

    const secSheet = buildCurvedWaterfallGeometry({
      x: w.w * 0.24, zLip: -0.35, zBase: 2.1, yBottom: 0.04, yTop: w.h * 0.78, width: w.w * 0.44, cols: 10, rows: 12,
    });
    secSheet.rotateY(w.yaw);
    secSheet.translate(w.x, 0, w.z);
    const ms = new THREE.Mesh(secSheet, matWfSec);
    ms.name = 'openWorldWaterfallCascade';
    group.add(ms);

    const { geo: poolGeo } = buildOrganicWaterSurfaceGeo({
      x: 0, z: 3.4, waterY: 0.05, rx: w.w * 0.92, rz: w.w * 0.65, segs: 28, rings: 5,
    });
    poolGeo.rotateY(w.yaw);
    poolGeo.translate(w.x, 0, w.z);
    const pm = new THREE.Mesh(poolGeo, poolMat);
    pm.name = 'openWorldWaterfallPool';
    pm.layers.set(LAYER_WATER);
    group.add(pm);
    // Reference local cos/sin to avoid lint warnings cleanly
    void (cos + sin);
  }
  if (cliffGeos.length) {
    const cm = new THREE.Mesh(mergeGeometries(cliffGeos), cliffMat);
    cm.name = 'waterfallCliffs';
    markCaster(cm);
    group.add(cm);
  }
}

export function createOpenWorld(U, colliders) {
  const rng = mulberry32(CONFIG.seed + 1111);
  const group = new THREE.Group();
  group.name = 'openWorld';

  // Optional Playable Custom World opt-in loader (`?customWorld=<id>`) never overwriting default openworld
  let customProject = null;
  try {
    const cwId = new URLSearchParams(globalThis.location?.search ?? '').get('customWorld');
    if (cwId && typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(`eleventhHour.creatorProject.${cwId}`);
      if (raw) customProject = JSON.parse(raw);
    }
  } catch { /* ignore customWorld lookup failures */ }

  const customOverrides = customProject
    ? {
        preserveOriginalGrass: !!customProject.preserveOriginalGrass,
        roads: Array.isArray(customProject.roads) ? customProject.roads : [],
        surfaceBrushes: Array.isArray(customProject.surfaceBrushes) ? customProject.surfaceBrushes : [],
      }
    : null;

  const atlas = buildOpenWorldAtlasTexture(customOverrides);
  const surfaceAtlas = customOverrides?.surfaceBrushes?.length
    ? buildOpenWorldSurfaceAtlasTexture(customOverrides)
    : null;
  const treeSpots = [];
  const bare = [];
  const slabs = [];
  const breakables = [];
  const chunks = [];
  const physics = new ArchitecturePhysics();
  const animator = new OpenWorldAnimator(physics);
  const interactables = [];
  const lightSpecs = [];
  const dummies = [];

  const treeMat = createDragonObjectMaterial(U, { fadeNearPlayer: true, side: THREE.DoubleSide });
  const stoneMat = createPropArtMaterial(U, { fadeNearPlayer: true });
  const slabMat = createCarvedGlyphMaterial(U, {
    gain: 1.5, lumScale: 2.1, edge: 0.35, inkFloor: 0.04, viewPitch: CONFIG.camera.pitch,
  });

  const mountRoofBatches = (batches, targetGroup, label) => {
    if (!batches?.length) return;
    for (let idx = 0; idx < batches.length; idx++) {
      const rb = batches[idx];
      const painted = [], carved = [];
      for (const g of rb.geos) {
        if (!g?.attributes?.position) continue;
        if (!g.attributes.normal) g.computeVertexNormals();
        if (g.attributes.aFlag) painted.push(g);
        else carved.push(g);
      }
      const zoneMeshes = [];
      if (carved.length) {
        const gm = mergeGeometries(carved);
        if (gm) {
          const m = new THREE.Mesh(gm, stoneMat);
          m.name = `${label}_roofC_${idx}`;
          markCaster(m);
          targetGroup.add(m);
          zoneMeshes.push(m);
        }
      }
      if (painted.length) {
        const gm = mergeGeometries(painted);
        if (gm) {
          const m = new THREE.Mesh(gm, treeMat);
          m.name = `${label}_roofP_${idx}`;
          markCaster(m);
          targetGroup.add(m);
          zoneMeshes.push(m);
        }
      }
      if (zoneMeshes.length) physics.addRoofZone(rb.cx, rb.cz, rb.hw, rb.hd, rb.yaw, zoneMeshes);
    }
  };
  const mountGateBatches = (batches, targetGroup, label) => {
    if (!batches?.length) return;
    for (let idx = 0; idx < batches.length; idx++) {
      const gb = batches[idx];
      const gateRec = physics.gates.get(gb.gateId);
      if (!gateRec || !gb.geos?.length) continue;
      const painted = [], carved = [];
      for (const g of gb.geos) {
        if (!g?.attributes?.position) continue;
        if (!g.attributes.normal) g.computeVertexNormals();
        if (g.attributes.aFlag) painted.push(g);
        else carved.push(g);
      }
      if (carved.length) {
        const gm = mergeGeometries(carved);
        if (gm) {
          const m = new THREE.Mesh(gm, stoneMat);
          m.name = `${label}_gateC_${idx}`;
          markCaster(m);
          m.visible = !gateRec.opened;
          targetGroup.add(m);
          gateRec.meshes.push(m);
        }
      }
      if (painted.length) {
        const gm = mergeGeometries(painted);
        if (gm) {
          const m = new THREE.Mesh(gm, treeMat);
          m.name = `${label}_gateP_${idx}`;
          markCaster(m);
          m.visible = !gateRec.opened;
          targetGroup.add(m);
          gateRec.meshes.push(m);
        }
      }
    }
  };
  const mountAnimBatches = (batches, targetGroup, label) => {
    if (!batches?.length) return;
    const unlitKinds = new Set(['waystoneHalo', 'runeHalo', 'astralRing']);
    for (let idx = 0; idx < batches.length; idx++) {
      const ab = batches[idx];
      if (!ab?.geos?.length) continue;
      const animGrp = new THREE.Group();
      animGrp.name = `${label}_anim_${ab.id ?? idx}`;
      const painted = [], carved = [];
      for (const g of ab.geos) {
        if (!g?.attributes?.position) continue;
        if (!g.attributes.normal) g.computeVertexNormals();
        if (g.attributes.aFlag) painted.push(g);
        else carved.push(g);
      }
      const cast = !unlitKinds.has(ab.kind);
      if (carved.length) {
        const gm = mergeGeometries(carved);
        if (gm) {
          const m = new THREE.Mesh(gm, stoneMat);
          m.name = `${label}_animC_${idx}`;
          if (cast) markCaster(m);
          animGrp.add(m);
        }
      }
      if (painted.length) {
        const gm = mergeGeometries(painted);
        if (gm) {
          const m = new THREE.Mesh(gm, treeMat);
          m.name = `${label}_animP_${idx}`;
          if (cast) markCaster(m);
          animGrp.add(m);
        }
      }
      if (animGrp.children.length) {
        targetGroup.add(animGrp);
        animator.register(ab, animGrp);
      }
    }
  };

  // 1. Always-visible Continental Skyline Silhouettes
  group.add(buildSkylineMesh(rng, U));

  // 2. Waterfalls along major mountain cliffs & aqueducts
  addCascadeWaterfalls(U, group, colliders, rng);

  // 3. Per-Territory Spatial Chunks (merged per material cleanly & streamed by distance)
  for (const reg of OPEN_REGIONS) {
    const cg = new THREE.Group();
    cg.name = `chunk_${reg.id}`;
    const stoneGeos = [];
    const woodGeos = [];
    const glassGeos = [];
    const glowGeos = [];
    const slabGeos = [];
    const roofBatches = [];
    const gateBatches = [];
    const animBatches = [];
    const regOut = {
      stoneGeos, woodGeos, glassGeos, glowGeos, slabGeos,
      roofBatches, gateBatches, animBatches,
      bare, colliders, treeSpots, physics, interactables, lightSpecs, dummies,
    };

    if (reg.id === 'refuge') {
      buildRefugeHub(rng, reg, regOut);
    } else if (reg.id === 'wilds') {
      buildResurrectionWilds(rng, reg, regOut);
    } else {
      buildDominionChunk(rng, reg, regOut);
    }

    for (const gp of glassGeos) {
      paint(gp, { col: [0.36, 0.72, 1.15], flag: FLAG.ART_PROP, ao: () => 0.95 });
    }

    const pushMixed = (geos, name, cast = true) => {
      if (!geos.length) return;
      const painted = [];
      const carved = [];
      for (const g of geos) {
        if (!g?.attributes?.position) continue;
        if (!g.attributes.normal) g.computeVertexNormals();
        if (g.attributes.aFlag) painted.push(g);
        else carved.push(g);
      }
      if (painted.length) {
        const merged = mergeGeometries(painted);
        if (merged) {
          const m = new THREE.Mesh(merged, treeMat);
          m.name = `${name}_p`;
          if (cast) markCaster(m);
          cg.add(m);
        }
      }
      if (carved.length) {
        const merged = mergeGeometries(carved);
        if (merged) {
          const m = new THREE.Mesh(merged, stoneMat);
          m.name = `${name}_c`;
          if (cast) markCaster(m);
          cg.add(m);
        }
      }
    };
    pushMixed([...woodGeos, ...stoneGeos], `env_${reg.id}`, true);
    pushMixed([...glowGeos, ...glassGeos], `fx_${reg.id}`, false);
    mountRoofBatches(roofBatches, cg, reg.id);
    mountGateBatches(gateBatches, cg, reg.id);
    mountAnimBatches(animBatches, cg, reg.id);
    if (slabGeos.length) {
      const merged = mergeGeometries(slabGeos);
      if (merged) {
        const m = new THREE.Mesh(merged, slabMat);
        m.name = `slabs_${reg.id}`;
        cg.add(m);
      }
    }

    group.add(cg);
    chunks.push({ id: reg.id, x: reg.x, z: reg.z, r: Math.max(reg.outerR + 45, 165), group: cg });
  }

  // 3b. Story Landmarks (Villages, Watchforts, Abbeys, Forests, Lakes & Mountains)
  {
    const lg = new THREE.Group();
    lg.name = 'chunk_landmarks';
    const lStones = [], lWoods = [], lGlows = [], lSlabs = [], lRoofs = [], lGates = [], lAnims = [];
    buildStoryLandmarks(rng, {
      stoneGeos: lStones, woodGeos: lWoods, glowGeos: lGlows, slabGeos: lSlabs,
      roofBatches: lRoofs, gateBatches: lGates, animBatches: lAnims,
      bare, colliders, treeSpots, physics, interactables, lightSpecs, dummies,
    });
    const allProps = [...lStones, ...lWoods];
    const painted = allProps.filter((g) => !!g?.attributes?.aFlag);
    const carved = allProps.filter((g) => g && !g.attributes?.aFlag);
    const addL = (geos, mat, nm, cast = true) => {
      if (!geos.length) return;
      const g = mergeGeometries(geos);
      if (!g) return;
      const m = new THREE.Mesh(g, mat);
      m.name = nm;
      if (cast && mat !== slabMat) markCaster(m);
      lg.add(m);
    };
    addL(carved, stoneMat, 'landmarkStones');
    addL(painted, treeMat, 'landmarkWood');
    addL(lGlows.filter((g) => !!g?.attributes?.aFlag), treeMat, 'landmarkGlow', false);
    addL(lSlabs, slabMat, 'landmarkSlabs', false);
    mountRoofBatches(lRoofs, lg, 'landmark');
    mountGateBatches(lGates, lg, 'landmark');
    mountAnimBatches(lAnims, lg, 'landmark');
    group.add(lg);
    chunks.push({ id: 'landmarks', x: 0, z: 0, r: 1400, group: lg });
  }

  // 4. Ancient Gothic Stone Bridges & Walkable Arched Crossings
  const bridgeChunk = new THREE.Group();
  bridgeChunk.name = 'chunk_bridges';
  {
    const bStones = [], bWoods = [], bGlows = [], bSlabs = [];
    for (const b of OPEN_BRIDGES) {
      addBridgeGeometry(b, { stoneGeos: bStones, woodGeos: bWoods, glowGeos: bGlows, slabGeos: bSlabs, colliders, physics, rng });
    }
    if (bStones.length) {
      const bm = mergeGeometries(bStones);
      if (bm) {
        const m = new THREE.Mesh(bm, stoneMat);
        m.name = 'openWorldBridgeStone';
        markCaster(m);
        bridgeChunk.add(m);
      }
    }
    if (bWoods.length) {
      const carvedW = bWoods.filter((g) => !g.attributes?.aFlag);
      const paintedW = bWoods.filter((g) => !!g.attributes?.aFlag);
      if (carvedW.length) {
        const gm = mergeGeometries(carvedW);
        if (gm) {
          const wm = new THREE.Mesh(gm, stoneMat);
          wm.name = 'openWorldBridgeWoodC';
          markCaster(wm);
          bridgeChunk.add(wm);
        }
      }
      if (paintedW.length) {
        const gm = mergeGeometries(paintedW);
        if (gm) {
          const wm = new THREE.Mesh(gm, treeMat);
          wm.name = 'openWorldBridgeWoodP';
          markCaster(wm);
          bridgeChunk.add(wm);
        }
      }
    }
    if (bGlows.length) {
      const gm = mergeGeometries(bGlows.filter((g) => !!g?.attributes?.aFlag));
      if (gm) {
        const bm = new THREE.Mesh(gm, treeMat);
        bm.name = 'openWorldBridgeGlow';
        bridgeChunk.add(bm);
      }
    }
    if (bSlabs.length) {
      const gm = mergeGeometries(bSlabs);
      if (gm) {
        const sm = new THREE.Mesh(gm, slabMat);
        sm.name = 'openWorldBridgeDecks';
        bridgeChunk.add(sm);
      }
    }
  }
  group.add(bridgeChunk);

  // 5. Dense (~80% woodland) Leafy Boss-Realm Tree Variety Forest on Pure Grass World (48 streamed 300x300m chunks)
  const NX = 8;
  const NZ = 6;
  const cellSpanX = OPEN_WORLD_BOUNDS.spanX / NX;
  const cellSpanZ = OPEN_WORLD_BOUNDS.spanZ / NZ;
  const ecoChunks = Array.from({ length: NX * NZ }, (_, idx) => {
    const gx = idx % NX;
    const gz = Math.floor(idx / NX);
    return {
      name: `eco_${gx}_${gz}`,
      cx: -OPEN_WORLD_BOUNDS.halfX + (gx + 0.5) * cellSpanX,
      cz: -OPEN_WORLD_BOUNDS.halfZ + (gz + 0.5) * cellSpanZ,
      stones: [],
      woods: [],
      glow: [],
    };
  });
  const bucketFor = (x, z) => {
    const gx = Math.max(0, Math.min(NX - 1, Math.floor((x + OPEN_WORLD_BOUNDS.halfX) / cellSpanX)));
    const gz = Math.max(0, Math.min(NZ - 1, Math.floor((z + OPEN_WORLD_BOUNDS.halfZ) / cellSpanZ)));
    return ecoChunks[gz * NX + gx];
  };
  const mkOutFor = (x, z) => {
    const bk = bucketFor(x, z);
    return {
      stoneGeos: bk.stones,
      woodGeos: bk.woods,
      glowGeos: bk.glow,
      colliders,
      treeSpots,
    };
  };

  // Spatial structure OBB guard so dense trees hug buildings, bridges & courtyards without ever clipping inside them
  const structCells = new Map();
  const sCell = (x, z) => `${Math.floor(x / 40)},${Math.floor(z / 40)}`;
  const allObs = [
    ...(physics.boxes ?? []),
    ...(physics.decks ?? []),
    ...(physics.roofZones ?? []),
  ];
  for (let i = 0; i < allObs.length; i++) {
    const o = allObs[i];
    const rad = Math.hypot(o.hw ?? 2, o.hd ?? 2) + 4.5;
    const x0 = Math.floor((o.cx - rad) / 40), x1 = Math.floor((o.cx + rad) / 40);
    const z0 = Math.floor((o.cz - rad) / 40), z1 = Math.floor((o.cz + rad) / 40);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const k = `${cx},${cz}`;
        if (!structCells.has(k)) structCells.set(k, []);
        structCells.get(k).push(o);
      }
    }
  }
  const hitsStructure = (px, pz, pad = 3.8) => {
    const list = structCells.get(sCell(px, pz));
    if (!list) return false;
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      const dx = px - b.cx, dz = pz - b.cz;
      const cos = b.cos ?? 1, sin = b.sin ?? 0;
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) < (b.hw ?? 1) + pad && Math.abs(lz) < (b.hd ?? 1) + pad) return true;
    }
    return false;
  };

  // Broad-leaf Interchange / Cathedral-Park style multi-crown tree converted for `treeMat`
  const buildInterchangeBroadleaf = (rGen, x, z, sc) => {
    const parts = [];
    const h = 3.2 * sc;
    const trunk = prep(new THREE.CylinderGeometry(0.20 * sc, 0.28 * sc, h, 7, 2));
    trunk.translate(0, h * 0.5, 0);
    paint(trunk, {
      col: (px, py) => mul([0.09, 0.06, 0.04], 0.72 + 0.38 * fbm2(px * 6, py * 2, 2)),
      flag: FLAG.STONE,
      sway: (_px, py) => (py / Math.max(0.5, h)) * 0.08,
      ao: (_px, py) => 0.48 + 0.52 * Math.min(1, py / Math.max(0.5, h)),
    });
    parts.push(trunk);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + rGen() * 0.6;
      const d = k ? 1.1 * sc : 0;
      const rad = (k ? 1.7 : 2.2) * sc * range(rGen, 0.9, 1.1);
      const cr = prep(new THREE.IcosahedronGeometry(rad, 1));
      cr.scale(1, 0.8, 1);
      lumpy(cr, rad * 0.22, 1.2 / Math.max(0.3, sc), rGen() * 99);
      cr.translate(Math.cos(a) * d, (k ? 4.2 : 5.0) * sc, Math.sin(a) * d);
      paint(cr, {
        col: (px, py, pz) => mul([0.075, 0.175, 0.055], 0.68 + 0.45 * fbm2(px * 1.6 + pz, py * 1.6, 2)),
        flag: FLAG.LEAF,
        sway: 0.62,
        ao: (_px, py, _pz, _nx, ny) => 0.65 + 0.35 * Math.max(0, ny * 0.5 + 0.5),
      });
      parts.push(cr);
    }
    for (const g of parts) g.translate(x, 0, z);
    return parts;
  };

  // Windless Grove bamboo clump builder (`treeMat`-safe cane + swaying `FLAG.LEAF` top sprays)
  const bambooLookA = GROVE_LOOKS.a;
  const BAMBOO_VARIANTS = ['green', 'jade', 'gold', 'black'];
  const buildBambooClump = (rGen, x, z, sc) => {
    const outGeos = [];
    const canes = 3 + Math.floor(rGen() * 3);
    const sp = BAMBOO_VARIANTS[Math.floor(rGen() * BAMBOO_VARIANTS.length)];
    for (let c = 0; c < canes; c++) {
      const a = (c / canes) * TAU + range(rGen, -0.35, 0.35);
      const dist = c === 0 ? 0 : range(rGen, 0.35, 1.05) * sc;
      const h = range(rGen, 5.2, 8.6) * sc;
      const lean = [Math.cos(a) * range(rGen, 0.02, 0.07), Math.sin(a) * range(rGen, 0.02, 0.07)];
      outGeos.push(...bambooStalkOf(rGen, x + Math.cos(a) * dist, z + Math.sin(a) * dist, h, bambooLookA, sp, {
        lean,
        sides: 5,
        segK: 0.85,
        sprays: 4,
        caneFlag: FLAG.STONE,
        leafFlag: FLAG.LEAF,
      }));
    }
    return outGeos;
  };

  // Spatial spacing map for ~80% forested canopy cover with zero overlapping trunks
  const treeBuckets = new Map();
  const tCell = (x, z) => `${Math.floor(x / 14)},${Math.floor(z / 14)}`;
  const hasNearTree = (x, z, minD) => {
    const cx = Math.floor(x / 14), cz = Math.floor(z / 14);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = treeBuckets.get(`${cx + dx},${cz + dz}`);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          if (Math.hypot(list[i][0] - x, list[i][1] - z) < minD) return true;
        }
      }
    }
    return false;
  };

  const gr = mulberry32(CONFIG.seed + 5023);
  const placeBossVarietyTree = (tx, tz, sc, roll, regionId, waterSample) => {
    const outB = mkOutFor(tx, tz);
    let geos = null;
    let spotR = 2.7 * sc;
    let colR = 0.45 * sc;

    // Regional affinity bias blends neighboring boss realm trees organically while keeping every corner diverse
    const nearWater = (waterSample?.water ?? 0) > 0.005 || OPEN_PONDS.some((p) => Math.hypot(tx - p.x, tz - p.z) < p.r + 22);
    const isEastBamboo = regionId === 'grove' || regionId === 'code' || regionId === 'fox' || regionId === 'veil';
    const isNorthAlpine = regionId === 'ring' || regionId === 'starless' || regionId === 'foundry';

    if (nearWater && roll < 0.34) {
      geos = buildMoonlitWillow(rng, tx, tz, sc * 1.05);
      spotR = 3.1 * sc;
    } else if (isEastBamboo && roll < 0.24) {
      geos = buildBambooClump(rng, tx, tz, sc);
      spotR = 2.0 * sc;
      colR = 0.55 * sc;
    } else if (roll < 0.22) {
      // Cinderwood Signature Oak + Mossy Surface Roots
      geos = buildOak(rng, tx, tz, sc);
      growOn(gr, { x: tx, z: tz, s: sc }, geos);
      spotR = 3.1 * sc;
    } else if (roll < 0.38) {
      // Cinderwood Evergreen Pine
      geos = buildPine(rng, tx, tz, sc);
      spotR = 2.3 * sc;
    } else if (roll < 0.48) {
      // Dark-Fantasy Sanctuary Twisted Oak (`cinemaAssets.js`)
      geos = buildTwistedOak(rng, tx, tz, sc);
      spotR = 3.0 * sc;
    } else if (roll < 0.58) {
      // Fluted Alpine Cypress (`cinemaArena.js`)
      geos = buildCypressTree(rng, tx, tz, sc * (isNorthAlpine ? 1.12 : 0.96));
      spotR = 2.1 * sc;
    } else if (roll < 0.67) {
      // Interchange / Town Broadleaf Park Tree (`townProps.js` silhouette)
      geos = buildInterchangeBroadleaf(rng, tx, tz, sc);
      spotR = 2.8 * sc;
    } else if (roll < 0.76) {
      // Blackwood Alpine Pine (`cinemaAssets.js`)
      geos = buildBlackwoodPine(rng, tx, tz, sc);
      spotR = 2.2 * sc;
    } else if (roll < 0.84) {
      // Windless Grove Bamboo Clump (`windlessGrove.js`)
      geos = buildBambooClump(rng, tx, tz, sc);
      spotR = 2.0 * sc;
      colR = 0.55 * sc;
    } else if (roll < 0.90) {
      // Moss Woodland or Leafy Autumn / Fir (`nature/trees.js`)
      const nKind = roll < 0.86 ? 'moss_woodland' : roll < 0.88 ? 'tall_fir' : 'autumn_orange';
      const built = buildTreeByType(nKind, rng, tx, tz, { scale: sc });
      geos = built.woods;
      spotR = 2.5 * sc;
    } else if (roll < 0.95) {
      // Moonlit Willow / Silverleaf Sanctuary (`cinemaAssets.js`)
      geos = roll < 0.925 ? buildMoonlitWillow(rng, tx, tz, sc) : buildSilverleafTree(rng, tx, tz, sc);
      spotR = 2.8 * sc;
    } else {
      // Compact Amber-Leaf Cinderwood Sentinel (`landmarks.js buildCinderTree`)
      geos = buildCinderTree(rng, tx, tz, rng() * TAU, sc * 0.40);
      spotR = 3.0 * sc;
      colR = 0.85 * sc;
    }

    if (geos?.length) outB.woodGeos.push(...geos);
    colliders.add(tx, tz, colR, 'trunk');
    treeSpots.push({ x: tx, z: tz, r: spotR });
    const k = tCell(tx, tz);
    if (!treeBuckets.has(k)) treeBuckets.set(k, []);
    treeBuckets.get(k).push([tx, tz]);
  };

  // High-density Poisson-jittered woodland covering ~75-80% of open grass across all 11 Boss Realm tree families
  for (let gx = -1095; gx <= 1095; gx += 10.5) {
    for (let gz = -805; gz <= 805; gz += 10.5) {
      // Reserve ~16% organic meadows & vista clearings so exploration feels spacious yet densely forested
      const glade = Math.sin(gx * 0.017 + gz * 0.013) * Math.cos(gx * 0.011 - gz * 0.019);
      if (glade > 0.64) continue;

      const px = gx + range(rng, -4.4, 4.4);
      const pz = gz + range(rng, -4.4, 4.4);
      if (Math.hypot(px / 1135, pz / 850) > 0.96) continue;
      if (!isNaturalPlacementClear(px, pz, 5.5)) continue;
      if (hitsStructure(px, pz, 4.0)) continue;
      const s = sampleOpenWorld(px, pz);
      if ((s.water ?? 0) > 0.04 || (s.lava ?? 0) > 0.04 || s.road > 0.14) continue;
      if (hasNearTree(px, pz, 7.2)) continue;

      placeBossVarietyTree(px, pz, range(rng, 0.96, 1.48), rng(), s.regionId, s);
    }
  }

  // Occasional moss boulders alongside woodland trunks
  for (let i = 0; i < 140; i++) {
    const px = range(rng, -1060, 1060);
    const pz = range(rng, -770, 770);
    if (!isNaturalPlacementClear(px, pz, 4.5)) continue;
    if (hitsStructure(px, pz, 3.5)) continue;
    const s = sampleOpenWorld(px, pz);
    if ((s.water ?? 0) > 0.04 || (s.lava ?? 0) > 0.04 || s.road > 0.18) continue;
    const outB = mkOutFor(px, pz);
    const r = range(rng, 0.85, 1.85);
    outB.stoneGeos.push(buildBoulder(rng, px, pz, r));
    colliders.add(px, pz, r * 0.8, 'boulder');
  }

  // Continental Outer Mountain Rim & Cliff Crags (seals player cleanly inside horizon perimeter)
  for (let i = 0; i < 160; i++) {
    const a = (i / 160) * TAU;
    const rr = openWorldOuterBoundAt(a) + 7.5;
    const px = Math.cos(a) * rr, pz = Math.sin(a) * rr;
    const bk = bucketFor(px, pz);
    if (i % 2 === 0) {
      buildMountainCrag(rng, px, pz, range(rng, 12, 20), range(rng, 20, 38), [0.13, 0.14, 0.18], {
        stoneGeos: bk.stones, colliders, collide: false,
      });
    } else {
      bk.stones.push(buildBoulder(rng, px, pz, range(rng, 6.0, 10.5)));
    }
  }

  for (const bk of ecoChunks) {
    const wg = new THREE.Group();
    wg.name = bk.name;
    const addBucket = (geos, name, cast = true) => {
      const painted = geos.filter((g) => !!g?.attributes?.aFlag);
      const carved = geos.filter((g) => g && !g.attributes?.aFlag);
      if (painted.length) {
        const gm = mergeGeometries(painted);
        if (gm) {
          const m = new THREE.Mesh(gm, treeMat);
          m.name = `${name}_p`;
          if (cast) markCaster(m);
          wg.add(m);
        }
      }
      if (carved.length) {
        const gm = mergeGeometries(carved);
        if (gm) {
          const m = new THREE.Mesh(gm, stoneMat);
          m.name = `${name}_c`;
          if (cast) markCaster(m);
          wg.add(m);
        }
      }
    };
    if (bk.stones.length) addBucket(bk.stones, `${bk.name}_stones`, true);
    if (bk.woods.length) addBucket(bk.woods, `${bk.name}_woods`, true);
    if (bk.glow.length) addBucket(bk.glow, `${bk.name}_glow`, false);
    group.add(wg);
    chunks.push({ id: bk.name, x: bk.cx, z: bk.cz, r: 205, group: wg });
  }

  // Mount custom world authored assets if loaded via `?customWorld=<id>`
  if (customProject?.placedAssets?.length) {
    const cwGroup = new THREE.Group();
    cwGroup.name = 'customWorldPlaced';
    for (const spec of customProject.placedAssets) {
      const h = spawnSharedAsset({
        assetId: spec.assetId,
        instanceId: spec.id,
        x: spec.x,
        y: spec.y ?? 0,
        z: spec.z,
        yaw: spec.yaw ?? 0,
        scale: spec.scale ?? 1,
        regionId: spec.regionId ?? 'refuge',
        seed: spec.seed ?? 1337,
        U,
        physics,
        colliders,
        animator,
        interactablesOut: interactables,
      });
      if (h) cwGroup.add(h.group);
    }
    group.add(cwGroup);
  }

  const refuge = OPEN_REGIONS[0];
  const wilds = OPEN_REGIONS[1];
  const baseSky = {
    moonColor: [0.40, 0.48, 0.68],
    ambient: [0.042, 0.052, 0.078],
    fogColor: [0.010, 0.015, 0.024],
    fogNear: 48,
    fogFar: 230,
  };
  const arenas = new OpenWorldArenaStreamer(U, colliders, group, treeMat, stoneMat, 3);
  const weather = new OpenWorldWeatherController();
  const lerp3 = (dst, a, b, k) => dst?.setRGB?.(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);

  // Streaming + Authentic Boss Arena Loader + River Collision Hook consumed by World
  const openWorld = {
    atlas,
    surfaceAtlas,
    weather,
    spanX: OPEN_WORLD_BOUNDS.spanX,
    spanZ: OPEN_WORLD_BOUNDS.spanZ,
    regions: OPEN_REGIONS,
    landmarks: OPEN_LANDMARKS,
    ponds: OPEN_PONDS,
    chunks,
    arenas,
    physics,
    animator,
    interactables,
    lightSpecs,
    dummies,
    streamRadius: 240,
    ensureRegion(regionId) {
      const reg = OPEN_REGIONS.find((r) => r.id === regionId);
      return reg ? arenas.ensureMounted(reg, null) : null;
    },
    groundHeightAt(x, z, curY = 0) {
      return physics.groundHeightAt(x, z, curY);
    },
    resolve(pos, radius) {
      const wHit = resolveOpenWater(pos, radius);
      const aHit = physics.resolve(pos, radius);
      return wHit || aHit;
    },
    update(dt, game) {
      const p = game?.player?.position ?? game?.U?.uFocus?.value;
      const px = p?.x ?? 0, pz = p?.z ?? 0;
      const activeBossId = game?.dragon?.activeBossRegion?.id ?? null;

      const cp = game?.camera?.position;
      physics.updateRoofVisibility(px, pz, cp?.x ?? null, cp?.z ?? null);
      animator.update(dt, px, pz, game?.player);

      for (let i = 0; i < chunks.length; i++) {
        const c = chunks[i];
        const d = Math.hypot(px - c.x, pz - c.z);
        c.group.visible = d <= c.r + 185;
      }

      // Mount nearby Keeper Boss Rush Arenas dynamically & blend their authentic Biome sky
      let nearArena = null;
      let nearDist = Infinity;
      for (let i = 0; i < OPEN_REGIONS.length; i++) {
        const reg = OPEN_REGIONS[i];
        if (reg.kind !== 'boss') continue;
        const d = Math.hypot(px - reg.x, pz - reg.z);
        if (d <= 240) {
          const entry = arenas.ensureMounted(reg, activeBossId);
          if (entry && d < nearDist) {
            nearDist = d;
            nearArena = entry;
          }
          if (entry && d <= 75 && dt > 0 && game) {
            arenas.updateAmbience(reg.id, dt, game);
          }
        }
      }

      // Smoothly transition sky/fog/ash/groundY between dynamic Continent Day/Night/Weather & Boss Rush biome lighting
      const dynSky = dt > 0 ? weather.update(dt, game) : baseSky;
      if (U?.uMoonColor && U?.uAmbient && U?.uFogColor) {
        const k = nearArena?.sky
          ? Math.max(0, Math.min(1, 1 - (nearDist - (nearArena.region.r + 8)) / 42))
          : 0;
        const S = nearArena?.sky;
        const mc = S?.moonColor ?? dynSky.moonColor;
        const ac = S?.ambient ?? dynSky.ambient;
        const fc = S?.fogColor ?? dynSky.fogColor;
        lerp3(U.uMoonColor.value, dynSky.moonColor, mc, k);
        lerp3(U.uAmbient.value, dynSky.ambient, ac, k);
        lerp3(U.uFogColor.value, dynSky.fogColor, fc, k);
        if (U.uFogNear) U.uFogNear.value = dynSky.fogNear + ((S?.fogNear ?? dynSky.fogNear) - dynSky.fogNear) * k;
        if (U.uFogFar) U.uFogFar.value = dynSky.fogFar + ((S?.fogFar ?? dynSky.fogFar) - dynSky.fogFar) * k;
      }
      if (game?.world) {
        const arenaAsh = nearArena?.set?.grass?.ash ?? 0;
        const ak = nearArena && nearDist <= nearArena.region.r + 32
          ? Math.max(0, Math.min(1, 1 - (nearDist - nearArena.region.r) / 32))
          : 0;
        const ashVal = arenaAsh * ak;
        if (game.world.ground?.material?.uniforms?.uDry) game.world.ground.material.uniforms.uDry.value = arenaAsh * ak * 0.55;
        if (game.world.grass?.mesh?.material?.uniforms?.uAsh) game.world.grass.mesh.material.uniforms.uAsh.value = ashVal;
        const targetGY = Number.isFinite(nearArena?.set?.groundY) && nearDist <= nearArena.region.r + 14
          ? nearArena.set.groundY
          : 0;
        if (game.world.ground) game.world.ground.position.y = targetGY;
        if (game.world.grass?.mesh) game.world.grass.mesh.position.y = targetGY;
      }
    },
  };

  // Initial chunk visibility around starting territory (Resurrection Wilds)
  openWorld.update(0, { U: { uFocus: { value: { x: wilds.spawn.x, z: wilds.spawn.z } } } });

  return {
    group,
    treeSpots,
    bare,
    slabs,
    nest: { x: 0, z: -44 },
    bonfire: { x: wilds.bonfire.x, z: wilds.bonfire.z },
    refugeBonfire: { x: refuge.bonfire.x, z: refuge.bonfire.z },
    material: treeMat,
    stoneMaterial: stoneMat,
    slabMaterial: slabMat,
    breakables,
    edge: {
      base: 1180,
      walk: {
        exact: true,
        at: openWorldOuterBoundAt,
      },
    },
    sky: baseSky,
    openWorld,
  };
}
