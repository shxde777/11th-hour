import * as THREE from 'three';
import { mulberry32, range } from '../../core/rng.js';
import { TAU } from '../../core/math.js';
import { ArchitecturePhysics } from '../architecture/archPhysics.js';
import { OpenWorldAnimator } from '../architecture/archAnimated.js';
import {
  OPEN_REGIONS, OPEN_WORLD_BOUNDS, buildOpenWorldAtlasTexture, buildOpenWorldSurfaceAtlasTexture,
  resolveOpenWater, openWorldOuterBoundAt,
} from '../openWorldLayout.js';
import { Colliders } from '../colliders.js';
import { Edge } from '../edge.js';
import { OpenWorldArenaStreamer } from '../openWorldArenas.js';
import { createDragonObjectMaterial, createPropArtMaterial } from '../../render/materials.js';
import { biomeForRegion, pickWeighted } from '../nature/biomeRegistry.js';
import { getAssetDef } from '../assets/assetRegistry.js';
import { spawnSharedAsset } from '../assets/assetFactory.js';
import {
  ensureHydratedCustomObjects, collectCustomObjectsForIds, hydrateCustomObjectsFromPayload,
} from './customObjectStore.js';
import { CreatorStorage } from './creatorStorage.js';
import { SplineRoad } from './roadSpline.js';
import { PROTECTED_ARENAS, findViolatedProtectedArena, validateCreatorWorld } from './worldValidator.js';

/**
 * Full 2400 × 1800 m Open World Creator Workspace Engine (`src/world/creator/worldCreator.js`).
 * Separates freeform World Authoring completely from Testing Grounds & live Campaign Open World,
 * defaulting to `Original Grass World + Boss Arenas`, strictly locking all 11 Canonical Boss
 * Arenas, and providing Layer Hierarchy, Prefabs, Spline Roads, 4 Camera Modes, Playtest,
 * Validation, and IndexedDB/JSON persistence.
 */

export const CREATOR_TEMPLATES = Object.freeze([
  { id: 'original_grass', name: '1. Original Grass World + Boss Arenas (Default)', desc: 'Original open grass continent with all 11 Protected Boss Arenas mounted & ready to sculpt.' },
  { id: 'current_openworld', name: '2. Copy of Current Open World', desc: 'Editable continental starter with hubs, roads & biomes (campaign files remain untouched).' },
  { id: 'saved_custom', name: '3. Open Saved Custom World', desc: 'Resume a saved IndexedDB/localStorage project or imported world JSON.' },
  { id: 'biome_preset', name: '4. Custom Biome Preset Canvas', desc: 'Start with a themed regional biome surface & ecosystem starter layout.' },
]);

export class WorldCreatorSession {
  constructor(game, { storage = null } = {}) {
    this.game = game;
    this.store = new CreatorStorage(storage);
    this.physics = new ArchitecturePhysics();
    this.animator = new OpenWorldAnimator(this.physics);
    this.interactables = [];

    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'openWorldCreatorRoot';
    this.protectedGroup = new THREE.Group();
    this.protectedGroup.name = 'creatorProtectedBoundaries';
    this.arenasGroup = new THREE.Group();
    this.arenasGroup.name = 'creatorBossArenas';
    this.roadsGroup = new THREE.Group();
    this.roadsGroup.name = 'creatorRoads';
    this.assetsGroup = new THREE.Group();
    this.assetsGroup.name = 'creatorAssets';
    this.rootGroup.add(this.arenasGroup, this.roadsGroup, this.assetsGroup, this.protectedGroup);

    const U = game?.U;
    this.treeMat = createDragonObjectMaterial(U, { fadeNearPlayer: true, side: THREE.DoubleSide });
    this.stoneMat = createPropArtMaterial(U, { fadeNearPlayer: true });
    this.arenaColliders = new Colliders();
    this.arenas = new OpenWorldArenaStreamer(U, this.arenaColliders, this.arenasGroup, this.treeMat, this.stoneMat, 3);

    this.active = false;
    this.playtest = false;
    this.cameraMode = 'gameplay'; // 'gameplay' | 'orbit' | 'freefly' | 'topdown'
    this.camFocus = new THREE.Vector3(0, 0, 42);
    this.orbitYaw = 0.4;
    this.orbitDist = 38;
    this.topdownAlt = 135;

    this.layers = {
      architecture: { label: 'Architecture & Props', visible: true, locked: false },
      nature: { label: 'Trees, Rocks & Flora', visible: true, locked: false },
      roads: { label: 'Roads & Surface Paint', visible: true, locked: false },
      npcs_spawns: { label: 'NPCs, Enemies & Spawns', visible: true, locked: false },
      protected_arenas: { label: '11 Canonical Boss Arenas', visible: true, locked: true },
    };

    this.project = this._makeEmptyProject('original_grass', 'Custom 11th Hour Continent');
    this.instances = [];
    this.roads = [];
    this.activeRoadDraft = null;
    this.selectedIds = new Set();
    this.history = [];
    this.future = [];
    this._seq = 1;
    this._seed = 0x4129b7;
    this._atlas = null;
    this._surfAtlas = null;
    this._savedBounds = null;
    this._savedEdge = null;
    this._keysDown = new Set();
    this.lastStatus = 'World Creator ready.';
    ensureHydratedCustomObjects(this.store.storage);
  }

  _makeEmptyProject(templateId = 'original_grass', name = 'Custom 11th Hour World', biomeId = 'wilds') {
    return {
      id: `wc_${Date.now().toString(36)}`,
      name,
      templateId,
      biomeId,
      preserveOriginalGrass: templateId === 'original_grass',
      playerSpawn: { x: 0, z: 42 },
      placedAssets: [],
      roads: [],
      surfaceBrushes: [],
      encounters: [],
      interactables: [],
      prefabs: [],
    };
  }

  enter(templateId = 'original_grass', opts = {}) {
    const g = this.game;
    if (!g) return false;
    if (!this.active) {
      // Save TestingArena bounds & hide original testing props cleanly
      this._savedEdge = g.world?.edge ?? null;
      this._savedBounds = g.CONFIG?.world
        ? {
            ...g.CONFIG.world,
            playerBound: g.CONFIG.world.playerBound ?? g.level?.world?.playerBound ?? 28,
            arenaRadius: g.CONFIG.world.arenaRadius ?? g.level?.world?.arenaRadius ?? 28,
            dragonBound: g.CONFIG.world.dragonBound ?? g.level?.world?.dragonBound ?? 22,
          }
        : null;
      if (g.world?.forest?.group) g.world.forest.group.visible = false;
      if (g.dragon?.sandbox?.group) g.dragon.sandbox.group.visible = false;
      g.dragon?.npcs?.setVisible?.(false);
      if (g.world) g.world.edge = new Edge([], { base: 1180, walk: { exact: true, at: openWorldOuterBoundAt } }, g);
      if (g.CONFIG?.world) {
        Object.assign(g.CONFIG.world, { arenaRadius: 1200, playerBound: 1200, dragonBound: 1200 });
      }
      g.scene?.add?.(this.rootGroup);
      this.active = true;
      this._bindCameraKeys();
    }
    this._buildProtectedBoundaryRings();
    this.newFromTemplate(templateId, opts);
    this.setCameraMode('orbit');
    this.jumpToRegion('refuge');
    this.lastStatus = `Entered Creator (${CREATOR_TEMPLATES.find((t) => t.id === templateId)?.name ?? templateId})`;
    return true;
  }

  exit() {
    if (!this.active) return false;
    const g = this.game;
    this._unbindCameraKeys();
    this.setPlaytest(false);
    this.setCameraMode('gameplay');
    this._clearRuntimeObjects();
    this.rootGroup.parent?.remove?.(this.rootGroup);

    if (g?.world?.forest?.group) g.world.forest.group.visible = true;
    if (g?.dragon?.sandbox?.group) g.dragon.sandbox.group.visible = true;
    g?.dragon?.npcs?.setVisible?.(true);
    if (g?.world) g.world.edge = this._savedEdge;
    if (this._savedBounds && g?.CONFIG?.world) Object.assign(g.CONFIG.world, this._savedBounds);

    // Disable open world atlas uniforms back to Testing Arena glade
    const gMat = g?.world?.ground?.material;
    if (gMat?.uniforms?.uOpenOn) gMat.uniforms.uOpenOn.value = 0;
    const grassMat = g?.world?.grass?.mesh?.material;
    if (grassMat?.uniforms?.uOpenOn) grassMat.uniforms.uOpenOn.value = 0;

    if (g?.player?.position) {
      g.player.position.set(0.6, 0, 18.2);
      g.cameraRig?.snap?.(g.player.position);
    }
    g.viewOverride = null;
    this.active = false;
    this.lastStatus = 'Returned cleanly to Testing Grounds';
    return true;
  }

  _buildProtectedBoundaryRings() {
    while (this.protectedGroup.children.length) {
      const c = this.protectedGroup.children.pop();
      c.geometry?.dispose?.();
      c.material?.dispose?.();
    }
    for (const a of PROTECTED_ARENAS) {
      const pts = [];
      const segs = 40;
      for (let i = 0; i < segs; i++) {
        const t0 = (i / segs) * TAU;
        const t1 = ((i + 1) / segs) * TAU;
        pts.push(a.x + Math.cos(t0) * a.r, 0.25, a.z + Math.sin(t0) * a.r);
        pts.push(a.x + Math.cos(t1) * a.r, 0.25, a.z + Math.sin(t1) * a.r);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const mat = new THREE.LineBasicMaterial({ color: 0xffc84a, transparent: true, opacity: 0.85 });
      const ring = new THREE.LineSegments(geo, mat);
      ring.name = `protected_ring_${a.id}`;
      this.protectedGroup.add(ring);
    }
  }

  rebuildWorldAtlas() {
    const overrides = {
      preserveOriginalGrass: !!this.project.preserveOriginalGrass,
      roads: this.roads.map((r) => ({ width: r.width, pts: r.sampleSmoothPoints(12) })),
      surfaceBrushes: this.project.surfaceBrushes ?? [],
    };
    this._atlas?.dispose?.();
    this._surfAtlas?.dispose?.();
    this._atlas = buildOpenWorldAtlasTexture(overrides);
    this._surfAtlas = buildOpenWorldSurfaceAtlasTexture(overrides);
    const w = this.game?.world;
    if (w?.ground?.userData?.setOpenWorldAtlas) {
      w.ground.userData.setOpenWorldAtlas(this._atlas, OPEN_WORLD_BOUNDS.spanX, OPEN_WORLD_BOUNDS.spanZ, this._surfAtlas);
    }
    if (w?.grass?.mesh?.material?.uniforms?.uOpenAtlas) {
      const gu = w.grass.mesh.material.uniforms;
      gu.uOpenAtlas.value = this._atlas;
      gu.uOpenSpan.value.set(OPEN_WORLD_BOUNDS.spanX, OPEN_WORLD_BOUNDS.spanZ);
      gu.uOpenExt.value = 200;
      gu.uOpenOn.value = 1;
    }
  }

  newFromTemplate(templateId = 'original_grass', { name = null, biomeId = 'cinderwood', customProject = null } = {}) {
    this._clearRuntimeObjects();
    this.history.length = 0;
    this.future.length = 0;

    if (templateId === 'saved_custom' && customProject) {
      hydrateCustomObjectsFromPayload(customProject.customObjects, this.store.storage);
      this.project = this.store.importProjectJson(customProject);
    } else {
      const label = name || CREATOR_TEMPLATES.find((t) => t.id === templateId)?.name || 'Custom World';
      this.project = this._makeEmptyProject(templateId, label, biomeId);
      if (templateId === 'current_openworld') {
        this._populateCurrentOpenWorldStarter();
      } else if (templateId === 'biome_preset') {
        this._populateBiomeStarter(biomeId);
      } else {
        // Default: Template #1 Original Grass World + Boss Arenas (clean starter bonfire near center)
        this._spawnAssetInternal({ assetId: 'spawner_bonfire_checkpoint', x: 0, z: 32, layer: 'npcs_spawns' }, false);
      }
    }

    // Hydrate runtime meshes from project data
    if (templateId === 'saved_custom' && customProject) {
      for (const spec of this.project.placedAssets) {
        this._hydrateAssetInstance(spec);
      }
      for (const rs of this.project.roads) {
        const road = new SplineRoad(rs);
        this.roads.push(road);
        const m = road.buildPreviewMesh();
        if (m) this.roadsGroup.add(m);
      }
    }

    this.rebuildWorldAtlas();
    return this.project;
  }

  _populateCurrentOpenWorldStarter() {
    this._spawnAssetInternal({ assetId: 'spawner_bonfire_checkpoint', x: 0, z: 32, layer: 'npcs_spawns' }, false);
    this._spawnAssetInternal({ assetId: 'clocktower_eleventh_hour', x: 0, z: -26, yaw: 0, layer: 'architecture' }, false);
    this._spawnAssetInternal({ assetId: 'medieval_blacksmith_workshop', x: -30, z: -14, yaw: 0.42, layer: 'architecture' }, false);
    this._spawnAssetInternal({ assetId: 'medieval_tavern_inn', x: 38, z: 22, yaw: -0.52, layer: 'architecture' }, false);
    this._spawnAssetInternal({ assetId: 'fortified_gatehouse', x: 0, z: 66, yaw: 0, layer: 'architecture' }, false);
    this._spawnAssetInternal({ assetId: 'ancient_ruined_chapel', x: -860, z: 500, yaw: 0, layer: 'architecture' }, false);
    this.addSplineRoad('stone_pavement', [[0, 42], [-220, 140], [-560, 335], [-858, 566]], 6.4, false);
  }

  _populateBiomeStarter(biomeId) {
    this._spawnAssetInternal({ assetId: 'spawner_bonfire_checkpoint', x: 0, z: 32, layer: 'npcs_spawns' }, false);
    const biome = biomeForRegion(biomeId);
    const rng = mulberry32(8831 + biomeId.length * 73);
    this.project.surfaceBrushes.push({ x: 0, z: 0, r: 120, surfaceId: biome.primarySurfaces[0] ?? 'dirt' });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      const d = range(rng, 22, 62);
      const px = Math.cos(a) * d, pz = Math.sin(a) * d;
      if (findViolatedProtectedArena(px, pz, 4)) continue;
      this._spawnAssetInternal({ assetId: `tree_${pickWeighted(rng, biome.treeMix)}`, x: px, z: pz, yaw: rng() * TAU, layer: 'nature' }, false);
    }
    for (let i = 0; i < 8; i++) {
      const a = rng() * TAU;
      const d = range(rng, 18, 55);
      this._spawnAssetInternal({ assetId: `rock_${pickWeighted(rng, biome.geologyMix)}`, x: Math.cos(a) * d, z: Math.sin(a) * d, yaw: rng() * TAU, layer: 'nature' }, false);
    }
  }

  _inferLayer(def) {
    if (def.category === 'tree' || def.category === 'rock' || def.category === 'vegetation') return 'nature';
    if (def.category === 'npc' || def.category === 'enemy' || def.category === 'miniboss' || def.category === 'spawner') return 'npcs_spawns';
    if (def.category === 'road') return 'roads';
    return 'architecture';
  }

  _hydrateAssetInstance(spec) {
    const def = getAssetDef(spec.assetId);
    if (!def) return null;
    const handle = spawnSharedAsset({
      assetId: spec.assetId,
      instanceId: spec.id,
      x: spec.x,
      y: spec.y ?? 0,
      z: spec.z,
      yaw: spec.yaw ?? 0,
      scale: spec.scale ?? 1,
      regionId: spec.regionId ?? 'refuge',
      seed: spec.seed ?? 1337,
      U: this.game?.U,
      physics: this.physics,
      animator: this.animator,
      interactablesOut: this.interactables,
      highlight: !this.playtest && this.selectedIds.has(spec.id),
      custom: spec.custom ?? null,
      pipeline: this.game?.pipeline ?? null,
    });
    if (!handle) return null;
    this.assetsGroup.add(handle.group);
    const layer = spec.layer ?? this._inferLayer(def);
    handle.setVisible(this.layers[layer]?.visible !== false);
    const rec = { id: spec.id, spec, def, handle, layer };
    this.instances.push(rec);
    return rec;
  }

  _spawnAssetInternal(spec, record = true) {
    const protectedHit = findViolatedProtectedArena(spec.x, spec.z, 2.0);
    if (protectedHit) {
      this.lastStatus = `BLOCKED: '${protectedHit.name}' is a Protected Canonical Boss Arena!`;
      return null;
    }
    const layer = spec.layer ?? this._inferLayer(getAssetDef(spec.assetId) ?? {});
    if (this.layers[layer]?.locked) {
      this.lastStatus = `Layer '${layer}' is locked.`;
      return null;
    }

    const fullSpec = {
      id: spec.id ?? `wc_${this._seq++}`,
      assetId: spec.assetId,
      x: spec.x ?? 0,
      y: spec.y ?? 0,
      z: spec.z ?? 0,
      yaw: spec.yaw ?? 0,
      scale: spec.scale ?? 1,
      regionId: spec.regionId ?? 'refuge',
      seed: spec.seed ?? (this._seed = (Math.imul(this._seed, 1664525) + 1013904223) >>> 0),
      layer,
      interiorTarget: spec.interiorTarget ?? null,
      encounterSpec: spec.encounterSpec ?? null,
    };

    const rec = this._hydrateAssetInstance(fullSpec);
    if (!rec) return null;
    this.project.placedAssets.push(fullSpec);
    this.selectOnly(fullSpec.id);

    if (record) {
      const snap = { ...fullSpec };
      this.history.push({
        label: `Place ${rec.def.name}`,
        undo: () => this.deleteById(snap.id, false),
        redo: () => this._spawnAssetInternal(snap, false),
      });
      this.future.length = 0;
    }
    this.lastStatus = `Placed ${rec.def.name} at (${Math.round(fullSpec.x)}, ${Math.round(fullSpec.z)})`;
    return rec;
  }

  spawnAsset(assetId, opts = {}) {
    const def = getAssetDef(assetId);
    if (!def) return null;
    const x = opts.x ?? this.camFocus.x;
    const z = opts.z ?? this.camFocus.z;
    if (def.category === 'road') {
      return this.addSplineRoad(def.builderId, [[x - 16, z], [x, z], [x + 16, z]], def.footprint?.w ?? 5.6);
    }
    return this._spawnAssetInternal({ ...opts, assetId, x, z }, true);
  }

  deleteById(id, record = true) {
    const idx = this.instances.findIndex((i) => i.id === id);
    if (idx < 0) return false;
    const rec = this.instances[idx];
    if (rec.spec.protectedSystem || this.layers[rec.layer]?.locked) {
      this.lastStatus = 'Cannot delete locked or Protected Arena object!';
      return false;
    }
    const snap = { ...rec.spec };
    rec.handle.dispose(this.game?.scene);
    this.instances.splice(idx, 1);
    const pIdx = this.project.placedAssets.findIndex((p) => p.id === id);
    if (pIdx >= 0) this.project.placedAssets.splice(pIdx, 1);
    this.selectedIds.delete(id);

    if (record) {
      this.history.push({
        label: `Remove ${rec.def.name}`,
        undo: () => this._spawnAssetInternal(snap, false),
        redo: () => this.deleteById(snap.id, false),
      });
      this.future.length = 0;
    }
    return true;
  }

  transformInstance(id, next = {}) {
    const rec = this.instances.find((i) => i.id === id);
    if (!rec) return false;
    if (rec.spec.protectedSystem || this.layers[rec.layer]?.locked) {
      this.lastStatus = 'Blocked: object layer is locked';
      return false;
    }
    const tx = Number.isFinite(next.x) ? next.x : rec.spec.x;
    const tz = Number.isFinite(next.z) ? next.z : rec.spec.z;
    const hit = findViolatedProtectedArena(tx, tz, 2.0);
    if (hit) {
      this.lastStatus = `BLOCKED: Cannot move inside Protected Boss Arena '${hit.name}'`;
      return false;
    }
    Object.assign(rec.spec, {
      x: tx,
      y: Number.isFinite(next.y) ? next.y : rec.spec.y,
      z: tz,
      yaw: Number.isFinite(next.yaw) ? next.yaw : rec.spec.yaw,
      scale: Number.isFinite(next.scale) ? next.scale : rec.spec.scale,
      interiorTarget: next.interiorTarget !== undefined ? next.interiorTarget : rec.spec.interiorTarget,
    });
    rec.handle.setTransform(rec.spec);
    return true;
  }

  selectOnly(id) {
    this.selectedIds.clear();
    if (id) this.selectedIds.add(id);
    for (const inst of this.instances) inst.handle.setHighlight(!this.playtest && this.selectedIds.has(inst.id));
  }

  toggleSelect(id) {
    if (this.selectedIds.has(id)) this.selectedIds.delete(id);
    else this.selectedIds.add(id);
    for (const inst of this.instances) inst.handle.setHighlight(!this.playtest && this.selectedIds.has(inst.id));
  }

  saveSelectionAsPrefab(name = null) {
    const picks = this.instances.filter((i) => this.selectedIds.has(i.id));
    if (!picks.length) return null;
    const cx = picks.reduce((s, i) => s + i.spec.x, 0) / picks.length;
    const cz = picks.reduce((s, i) => s + i.spec.z, 0) / picks.length;
    const prefab = {
      id: `prefab_${Date.now().toString(36)}`,
      name: name || `Prefab (${picks.length} items)`,
      items: picks.map((i) => ({
        assetId: i.spec.assetId,
        dx: +(i.spec.x - cx).toFixed(2),
        dy: +(i.spec.y ?? 0).toFixed(2),
        dz: +(i.spec.z - cz).toFixed(2),
        yaw: i.spec.yaw ?? 0,
        scale: i.spec.scale ?? 1,
        layer: i.layer,
      })),
    };
    this.project.prefabs.push(prefab);
    this.lastStatus = `Saved Prefab '${prefab.name}'`;
    return prefab;
  }

  spawnPrefab(prefabId, x = this.camFocus.x, z = this.camFocus.z) {
    const pf = this.project.prefabs.find((p) => p.id === prefabId);
    if (!pf) return 0;
    let count = 0;
    for (const it of pf.items) {
      if (this._spawnAssetInternal({
        assetId: it.assetId,
        x: x + it.dx,
        y: it.dy,
        z: z + it.dz,
        yaw: it.yaw,
        scale: it.scale,
        layer: it.layer,
      }, true)) count++;
    }
    return count;
  }

  addSplineRoad(surfaceId = 'dirt', pts = [], width = 5.6, rebake = true) {
    for (const pt of pts) {
      const hit = findViolatedProtectedArena(pt[0], pt[1], -1.0);
      if (hit) {
        this.lastStatus = `BLOCKED: Road point enters Protected Boss Arena '${hit.name}'`;
        return null;
      }
    }
    const road = new SplineRoad({ surfaceId, width, pts });
    this.roads.push(road);
    this.project.roads.push(road.toJSON());
    const m = road.buildPreviewMesh();
    if (m) {
      m.visible = !this.playtest && this.layers.roads.visible;
      this.roadsGroup.add(m);
    }
    if (rebake) this.rebuildWorldAtlas();
    this.lastStatus = `Added ${surfaceId} spline road (${pts.length} control pts)`;
    return road;
  }

  paintSurface(x, z, r = 14, surfaceId = 'dirt') {
    const hit = findViolatedProtectedArena(x, z, 0);
    if (hit) {
      this.lastStatus = `BLOCKED: Cannot paint inside Protected Boss Arena '${hit.name}'`;
      return false;
    }
    this.project.surfaceBrushes.push({ x, z, r, surfaceId });
    this.rebuildWorldAtlas();
    this.lastStatus = `Painted ${surfaceId} at (${Math.round(x)}, ${Math.round(z)})`;
    return true;
  }

  setLayerVisibility(layerId, visible) {
    if (!this.layers[layerId]) return;
    this.layers[layerId].visible = !!visible;
    for (const inst of this.instances) {
      if (inst.layer === layerId) inst.handle.setVisible(visible);
    }
    if (layerId === 'roads') this.roadsGroup.visible = !!visible && !this.playtest;
    if (layerId === 'protected_arenas') this.protectedGroup.visible = !!visible && !this.playtest;
  }

  setLayerLocked(layerId, locked) {
    if (layerId === 'protected_arenas' || !this.layers[layerId]) return;
    this.layers[layerId].locked = !!locked;
  }

  setPlaytest(on) {
    this.playtest = !!on;
    this.protectedGroup.visible = !this.playtest && this.layers.protected_arenas.visible;
    this.roadsGroup.visible = !this.playtest && this.layers.roads.visible;
    for (const inst of this.instances) inst.handle.setHighlight(!this.playtest && this.selectedIds.has(inst.id));
    if (this.playtest) {
      this.setCameraMode('gameplay');
      const sp = this.project.playerSpawn ?? { x: 0, z: 42 };
      if (this.game?.player?.position) {
        this.game.player.position.set(sp.x, this.groundHeightAt(sp.x, sp.z, 0), sp.z);
        this.game.cameraRig?.snap?.(this.game.player.position);
      }
      this.lastStatus = 'PLAYTEST LIVE — Explore your Custom World!';
    } else {
      this.lastStatus = 'Editor Build Mode active';
    }
    return this.playtest;
  }

  setCameraMode(mode) {
    this.cameraMode = ['gameplay', 'orbit', 'freefly', 'topdown'].includes(mode) ? mode : 'gameplay';
    if (this.cameraMode === 'gameplay' && this.game) {
      this.game.viewOverride = null;
    } else {
      this._syncCameraOverride();
    }
    return this.cameraMode;
  }

  jumpToRegion(regionId) {
    const reg = OPEN_REGIONS.find((r) => r.id === regionId) ?? OPEN_REGIONS[0];
    this.camFocus.set(reg.x, 0, reg.z + (reg.kind === 'boss' ? reg.r + 12 : 28));
    if (this.cameraMode === 'gameplay' && this.game?.player?.position) {
      this.game.player.position.set(this.camFocus.x, 0, this.camFocus.z);
      this.game.cameraRig?.snap?.(this.game.player.position);
    } else {
      this._syncCameraOverride();
    }
    this.lastStatus = `Jumped to ${reg.name}`;
    return reg;
  }

  _syncCameraOverride() {
    const g = this.game;
    if (!g || this.cameraMode === 'gameplay') return;
    if (this.cameraMode === 'topdown') {
      g.viewOverride = {
        pos: { x: this.camFocus.x, y: this.topdownAlt, z: this.camFocus.z + 18 },
        target: { x: this.camFocus.x, y: 0, z: this.camFocus.z },
        focus: { x: this.camFocus.x, y: 0, z: this.camFocus.z },
      };
    } else if (this.cameraMode === 'freefly') {
      g.viewOverride = {
        pos: { x: this.camFocus.x, y: 34, z: this.camFocus.z + 42 },
        target: { x: this.camFocus.x, y: 1.5, z: this.camFocus.z },
        focus: { x: this.camFocus.x, y: 0, z: this.camFocus.z },
      };
    } else if (this.cameraMode === 'orbit') {
      const cx = this.camFocus.x + Math.sin(this.orbitYaw) * this.orbitDist;
      const cz = this.camFocus.z + Math.cos(this.orbitYaw) * this.orbitDist;
      g.viewOverride = {
        pos: { x: cx, y: 22, z: cz },
        target: { x: this.camFocus.x, y: 2.0, z: this.camFocus.z },
        focus: { x: this.camFocus.x, y: 0, z: this.camFocus.z },
      };
    }
  }

  _bindCameraKeys() {
    this._onKeyDown = (e) => this._keysDown.add(e.code);
    this._onKeyUp = (e) => this._keysDown.delete(e.code);
    globalThis.addEventListener?.('keydown', this._onKeyDown);
    globalThis.addEventListener?.('keyup', this._onKeyUp);
  }

  _unbindCameraKeys() {
    globalThis.removeEventListener?.('keydown', this._onKeyDown);
    globalThis.removeEventListener?.('keyup', this._onKeyUp);
    this._keysDown.clear();
  }

  groundHeightAt(x, z, curY = 0) {
    return this.physics.groundHeightAt(x, z, curY);
  }

  resolve(pos, radius = 0.45, soft = false) {
    const wHit = resolveOpenWater(pos, radius);
    const pHit = this.physics.resolve(pos, radius);
    const aHit = this.arenaColliders?.resolve?.(pos, radius, Infinity, soft) ?? false;
    return wHit || pHit || aHit;
  }

  validateWorld() {
    const report = validateCreatorWorld(this.project);
    this.lastStatus = report.summary;
    return report;
  }

  async saveProject(autosave = false) {
    const saved = await this.store.saveProject(this.project, { autosave });
    this.lastStatus = `${autosave ? 'Autosaved' : 'Saved'} '${saved.name}'`;
    return saved;
  }

  async listSavedProjects() {
    return this.store.listProjects();
  }

  async loadSavedProject(projectId) {
    const p = await this.store.loadProject(projectId);
    if (!p) return null;
    return this.newFromTemplate('saved_custom', { customProject: p });
  }

  exportJson() {
    const customObjects = collectCustomObjectsForIds((this.project?.placedAssets ?? []).map((a) => a.assetId));
    return this.store.exportProjectJson({ ...this.project, customObjects });
  }

  importJson(raw) {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    hydrateCustomObjectsFromPayload(parsed?.customObjects, this.store.storage);
    const proj = this.store.importProjectJson(parsed);
    return this.newFromTemplate('saved_custom', { customProject: proj });
  }

  undo() {
    const cmd = this.history.pop();
    if (!cmd) return false;
    cmd.undo();
    this.future.push(cmd);
    return true;
  }

  redo() {
    const cmd = this.future.pop();
    if (!cmd) return false;
    cmd.redo();
    this.history.push(cmd);
    return true;
  }

  update(dt) {
    if (!this.active) return;
    const p = this.game?.player?.position;
    const focus = this.cameraMode === 'gameplay' ? (p ?? this.camFocus) : this.camFocus;
    const cp = this.game?.camera?.position;
    this.physics.updateRoofVisibility(focus.x, focus.z, cp?.x ?? null, cp?.z ?? null);
    this.animator.update(dt, focus.x, focus.z, this.game?.player);

    // Stream canonical Boss Rush Arenas near focal point so protected areas are always live
    for (const reg of OPEN_REGIONS) {
      if (reg.kind !== 'boss') continue;
      if (Math.hypot(focus.x - reg.x, focus.z - reg.z) <= 230) {
        this.arenas.ensureMounted(reg, null);
      }
    }

    if (this.cameraMode !== 'gameplay' && dt > 0) {
      const spd = this.cameraMode === 'topdown' ? 120 : 65;
      if (this._keysDown.has('ArrowLeft') || this._keysDown.has('KeyA')) this.camFocus.x -= spd * dt;
      if (this._keysDown.has('ArrowRight') || this._keysDown.has('KeyD')) this.camFocus.x += spd * dt;
      if (this._keysDown.has('ArrowUp') || this._keysDown.has('KeyW')) this.camFocus.z -= spd * dt;
      if (this._keysDown.has('ArrowDown') || this._keysDown.has('KeyS')) this.camFocus.z += spd * dt;
      if (this.cameraMode === 'orbit') this.orbitYaw += dt * 0.25;
      this._syncCameraOverride();
    }
  }

  _clearRuntimeObjects() {
    for (const inst of this.instances) inst.handle.dispose(this.game?.scene);
    this.instances.length = 0;
    for (const r of this.roads) r.disposeMesh();
    this.roads.length = 0;
    this.selectedIds.clear();
  }

  dispose() {
    this.exit();
    this._atlas?.dispose?.();
    this._surfAtlas?.dispose?.();
    this.treeMat.dispose?.();
    this.stoneMat.dispose?.();
  }
}
