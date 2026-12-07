import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG } from '../core/config.js';
import { Colliders } from './colliders.js';
import { markCaster } from '../render/pipeline.js';
import { createDragonObjectMaterial, createPropArtMaterial } from '../render/materials.js';
import { createForest } from './forest.js';
import { createCourtyard } from './courtyard.js';
import { createThroneHall } from './throneHall.js';
import { createSkybreakRing } from './skybreakRing.js';
import { createFoxTerrace } from './foxTerrace.js';
import { createWindlessGrove } from './windlessGrove.js';
import { createScriptHall } from './scriptHall.js';
import { createHalcyonPlaza } from './halcyonPlaza.js';
import { createVeiledCrossing } from './veiledCrossing.js';
import { createLastFoundry } from './lastFoundry.js';
import { createInterchange } from './interchange.js';
import { CINDERWOOD } from '../levels/cinderwood.js';
import { ASHFALL } from '../levels/ashfall.js';
import { STARLESS } from '../levels/starless.js';
import { SKYBREAK } from '../levels/skybreak.js';
import { FOXFIRE } from '../levels/foxfire.js';
import { WINDLESS } from '../levels/grove.js';
import { SCRIPTHALL } from '../levels/scripthall.js';
import { HALCYON } from '../levels/halcyon.js';
import { VEIL } from '../levels/veil.js';
import { FOUNDRY_LEVEL } from '../levels/foundry.js';
import { INTERCHANGE } from '../levels/interchange.js';
import { isOnOpenRoad } from './openWorldLayout.js';

/**
 * Authentic Boss Rush Biome & Arena Streamer (`src/world/openWorldArenas.js`).
 * Lazily instantiates each Keeper's exact standalone Boss Rush arena (`createForest`,
 * `createCourtyard`, `createFoxTerrace`, etc.) translated cleanly to `(reg.x, 0, reg.z)`
 * when the player approaches (`<= 215 m`), while maintaining a strict LRU cap (`<= 3` heavy
 * arenas resident) so RAM and VRAM remain well below desktop safety limits.
 */

export const ARENA_SPECS = Object.freeze({
  cinderwood: { buildSet: createForest, level: CINDERWOOD },
  ash: { buildSet: createCourtyard, level: ASHFALL },
  starless: { buildSet: createThroneHall, level: STARLESS },
  ring: { buildSet: createSkybreakRing, level: SKYBREAK },
  fox: { buildSet: createFoxTerrace, level: FOXFIRE },
  grove: { buildSet: createWindlessGrove, level: WINDLESS },
  code: { buildSet: createScriptHall, level: SCRIPTHALL },
  city: { buildSet: createHalcyonPlaza, level: HALCYON },
  veil: { buildSet: createVeiledCrossing, level: VEIL },
  foundry: { buildSet: createLastFoundry, level: FOUNDRY_LEVEL },
  interchange: { buildSet: createInterchange, level: INTERCHANGE },
});

function disposeObject3D(root) {
  if (!root) return;
  root.traverse((o) => {
    if (o.isMesh && o.geometry) {
      o.geometry.dispose?.();
    }
  });
}

function mergeAttributeBuckets(geos, U, treeMat, stoneMat, fallbackMat) {
  const buckets = new Map();
  for (let i = 0; i < geos.length; i++) {
    let g = geos[i];
    if (!g?.attributes?.position) continue;
    if (g.index) g = g.toNonIndexed();
    if (!g.attributes.normal) g.computeVertexNormals();
    const keys = Object.keys(g.attributes).sort().join(',');
    let arr = buckets.get(keys);
    if (!arr) {
      arr = [];
      buckets.set(keys, arr);
    }
    arr.push(g);
  }
  const meshes = [];
  let idx = 0;
  for (const [keys, list] of buckets.entries()) {
    const merged = mergeGeometries(list);
    if (!merged) continue;
    const mat = keys.includes('aFlag') ? treeMat : keys.includes('aInk') ? stoneMat : fallbackMat;
    const m = new THREE.Mesh(merged, mat);
    m.name = `arenaBreakProp_${idx++}`;
    markCaster(m);
    meshes.push(m);
  }
  return meshes;
}

function createOffsetFxGame(game, ox, oz) {
  if (!game?.fx) return game;
  const wrapSpawner = (pool) => (pool?.spawn ? {
    ...pool,
    spawn(rec) {
      if (rec && Number.isFinite(rec.x) && Number.isFinite(rec.z)) {
        return pool.spawn({ ...rec, x: rec.x + ox, z: rec.z + oz });
      }
      return pool.spawn(rec);
    },
  } : pool);
  const f = game.U?.uFocus?.value;
  const localU = f
    ? { ...game.U, uFocus: { value: { x: f.x - ox, y: f.y ?? 0, z: f.z - oz } } }
    : game.U;
  return {
    ...game,
    U: localU,
    fx: {
      ...game.fx,
      add: wrapSpawner(game.fx.add),
      alpha: wrapSpawner(game.fx.alpha),
      fire: wrapSpawner(game.fx.fire),
    },
  };
}

/** Manages on-demand mounting and LRU eviction of the 11 real Boss Rush arena biomes. */
export class OpenWorldArenaStreamer {
  constructor(U, worldColliders, parentGroup, treeMat, stoneMat, maxResident = 3) {
    this.U = U;
    this.worldColliders = worldColliders;
    this.parentGroup = parentGroup;
    this.treeMat = treeMat ?? createDragonObjectMaterial(U, { fadeNearPlayer: true, side: THREE.DoubleSide });
    this.stoneMat = stoneMat ?? createPropArtMaterial(U, { fadeNearPlayer: true });
    this.maxResident = maxResident;
    this.mounted = new Map();
  }

  has(regionId) {
    return this.mounted.has(regionId);
  }

  get(regionId) {
    return this.mounted.get(regionId) ?? null;
  }

  ensureMounted(reg, activeBossRegionId = null) {
    if (!reg || !ARENA_SPECS[reg.id]) return null;
    const existing = this.mounted.get(reg.id);
    if (existing) {
      // Touch LRU order
      this.mounted.delete(reg.id);
      this.mounted.set(reg.id, existing);
      return existing;
    }

    // Evict oldest distant resident arena beyond LRU cap
    while (this.mounted.size >= this.maxResident) {
      let evictKey = null;
      for (const k of this.mounted.keys()) {
        if (k !== activeBossRegionId) {
          evictKey = k;
          break;
        }
      }
      if (!evictKey) break;
      this.unmount(evictKey);
    }

    const spec = ARENA_SPECS[reg.id];
    const savedWorld = { ...CONFIG.world };
    if (spec.level?.world) {
      for (const [k, v] of Object.entries(spec.level.world)) {
        CONFIG.world[k] = v && typeof v === 'object' ? { ...v } : v;
      }
    }

    const localCols = new Colliders();
    let set = null;
    try {
      set = spec.buildSet(this.U, localCols);
    } finally {
      for (const k of Object.keys(CONFIG.world)) {
        if (!(k in savedWorld)) delete CONFIG.world[k];
      }
      Object.assign(CONFIG.world, savedWorld);
    }
    if (!set?.group) return null;

    // Transfer generated local colliders into world coordinates, filtering road corridors & bonfire overlaps
    const handles = [];
    for (let i = 0; i < localCols.circles.length; i++) {
      const c = localCols.circles[i];
      if (!c || c.tag === 'bonfire') continue;
      const wx = reg.x + c.x;
      const wz = reg.z + c.z;
      if (Math.hypot(c.x, c.z) > 20 && isOnOpenRoad(wx, wz, 2.2)) continue;
      const h = this.worldColliders.add(wx, wz, c.r, c.tag);
      if (h) handles.push(h);
    }

    // Hide standalone Boss Rush horizon backdrops so adjacent Open World regions stay unobstructed
    set.group.traverse((o) => {
      if (o.isMesh && /skyline|deepTrees/i.test(o.name || '')) {
        o.visible = false;
      }
    });

    // Materialize non-range breakables (pillars, fox statues, skyscrapers, lanterns, etc.) statically
    const propGeos = [];
    if (Array.isArray(set.breakables)) {
      for (let i = 0; i < set.breakables.length; i++) {
        const b = set.breakables[i];
        if (!b || b.look === 'range' || !b.geos?.length) continue;
        if (Math.hypot(b.x || 0, b.z || 0) > 20 && isOnOpenRoad(reg.x + (b.x || 0), reg.z + (b.z || 0), 2.4)) continue;
        for (const g of b.geos) propGeos.push(g);
      }
    }
    if (propGeos.length) {
      const propMeshes = mergeAttributeBuckets(propGeos, this.U, this.treeMat, this.stoneMat, set.stoneMaterial ?? this.stoneMat);
      for (const m of propMeshes) set.group.add(m);
    }

    set.group.position.set(reg.x, 0, reg.z);
    this.parentGroup.add(set.group);

    const entry = {
      id: reg.id,
      region: reg,
      set,
      group: set.group,
      sky: set.sky ?? null,
      ambience: set.ambience ?? null,
      handles,
    };
    this.mounted.set(reg.id, entry);
    return entry;
  }

  unmount(regionId) {
    const entry = this.mounted.get(regionId);
    if (!entry) return false;
    this.mounted.delete(regionId);
    try { entry.ambience?.dispose?.(); } catch { /* ignore ambience dispose errors */ }
    for (const h of entry.handles) this.worldColliders.remove(h);
    entry.group.parent?.remove?.(entry.group);
    disposeObject3D(entry.group);
    return true;
  }

  updateAmbience(regionId, dt, game) {
    const entry = this.mounted.get(regionId);
    if (!entry?.ambience) return;
    const reg = entry.region;
    const proxy = createOffsetFxGame(game, reg.x, reg.z);
    if (!entry._ambienceSetup && typeof entry.ambience.setup === 'function') {
      entry._ambienceSetup = true;
      entry.ambience.setup(proxy);
    }
    entry.ambience.update?.(dt, proxy);
  }

  dispose() {
    for (const id of [...this.mounted.keys()]) this.unmount(id);
  }
}
