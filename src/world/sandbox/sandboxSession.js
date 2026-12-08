import * as THREE from 'three';
import { mulberry32, range } from '../../core/rng.js';
import { TAU } from '../../core/math.js';
import { ArchitecturePhysics } from '../architecture/archPhysics.js';
import { OpenWorldAnimator } from '../architecture/archAnimated.js';
import { evaluateNaturalZone, biomeForRegion, pickWeighted, BIOME_IDS } from '../nature/biomeRegistry.js';
import { TREE_TYPES } from '../nature/trees.js';
import { GEOLOGY_TYPES } from '../nature/geology.js';
import { VEGETATION_TYPES } from '../nature/vegetation.js';
import {
  SHARED_ASSET_REGISTRY, REFERENCE_ASSETS_54, getAssetDef, listAssets,
} from '../assets/assetRegistry.js';
import {
  ensureHydratedCustomObjects, collectCustomObjectsForIds, hydrateCustomObjectsFromPayload,
} from '../creator/customObjectStore.js';
import { spawnSharedAsset } from '../assets/assetFactory.js';
import { STORY_NPCS } from '../../entities/npc/npcs.js';

const SANDBOX_STORAGE_KEY = 'eleventhHour.sandboxLayout.v1';
const SANDBOX_FAV_KEY = 'eleventhHour.sandboxFavs.v1';

/**
 * Isolated Sandbox Studio Session (`src/world/sandbox/sandboxSession.js`).
 * Powers Testing Sandbox (`?level=testing`) asset inspection, reference verification,
 * transform gizmo/numeric editing, brush painting, biome preset generation, showcase
 * galleries, diagnostic OBB/deck/roof overlays, and isolated JSON save/load.
 */
export class SandboxSession {
  constructor(game, { storage = null } = {}) {
    this.game = game;
    this.storage = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    this.physics = new ArchitecturePhysics();
    this.animator = new OpenWorldAnimator(this.physics);
    this.interactables = [];
    this.group = new THREE.Group();
    this.group.name = 'sandboxStudioGroup';
    this.overlayGroup = new THREE.Group();
    this.overlayGroup.name = 'sandboxDebugOverlays';
    this.group.add(this.overlayGroup);

    this.instances = [];
    this.selectedId = null;
    this._seq = 1;
    this._seed = 0x71b401;
    this.history = [];
    this.future = [];

    this.mode = 'build'; // 'build' | 'playtest'
    this.snapGrid = 0.5;
    this.snapAngleDeg = 15;
    this.snapGround = true;
    this.freePlacement = false;
    this.unlitDiagnostic = false;
    this.turntableSpin = false;
    this.galleryPage = 0;

    this.brush = {
      mode: 'none', // 'none' | 'tree' | 'rock' | 'vegetation' | 'plateau' | 'surface' | 'eraser'
      radius: 8,
      density: 4,
      biomeId: 'cinderwood',
      surfaceId: 'forest_floor',
    };

    this.debugOverlays = {
      boxes: false,
      decks: false,
      roofZones: false,
    };

    this.surfaceBrushes = [];
    this.favorites = new Set();
    this.recents = [];
    this.lastStatus = 'Sandbox Studio ready (campaign isolated).';

    this._loadFavs();
    ensureHydratedCustomObjects(this.storage);
    this._mounted = false;
  }

  ensureMounted() {
    const scene = this.game?.scene;
    if (scene && !this._mounted) {
      scene.add(this.group);
      this._mounted = true;
    }
  }

  _loadFavs() {
    try {
      const raw = this.storage?.getItem?.(SANDBOX_FAV_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) parsed.forEach((id) => this.favorites.add(id));
      }
    } catch { /* ignore storage errors */ }
  }

  _saveFavs() {
    try {
      this.storage?.setItem?.(SANDBOX_FAV_KEY, JSON.stringify([...this.favorites]));
    } catch { /* ignore */ }
  }

  toggleFavorite(assetId) {
    if (this.favorites.has(assetId)) this.favorites.delete(assetId);
    else this.favorites.add(assetId);
    this._saveFavs();
    return this.favorites.has(assetId);
  }

  _pushRecent(assetId) {
    this.recents = [assetId, ...this.recents.filter((id) => id !== assetId)].slice(0, 10);
  }

  _recordCmd(cmd) {
    this.history.push(cmd);
    if (this.history.length > 60) this.history.shift();
    this.future.length = 0;
  }

  get canUndo() { return this.history.length > 0; }
  get canRedo() { return this.future.length > 0; }

  undo() {
    const cmd = this.history.pop();
    if (!cmd) return false;
    cmd.undo();
    this.future.push(cmd);
    this.lastStatus = `Undid: ${cmd.label}`;
    this.rebuildDebugOverlays();
    return true;
  }

  redo() {
    const cmd = this.future.pop();
    if (!cmd) return false;
    cmd.redo();
    this.history.push(cmd);
    this.lastStatus = `Redid: ${cmd.label}`;
    this.rebuildDebugOverlays();
    return true;
  }

  get selected() {
    return this.instances.find((i) => i.instanceId === this.selectedId) ?? null;
  }

  snapCoords(x, y, z, yaw) {
    let nx = x, ny = y, nz = z, nyaw = yaw;
    if (this.snapGrid > 0) {
      nx = Math.round(nx / this.snapGrid) * this.snapGrid;
      nz = Math.round(nz / this.snapGrid) * this.snapGrid;
    }
    if (this.snapAngleDeg > 0) {
      const step = (this.snapAngleDeg * Math.PI) / 180;
      nyaw = Math.round(nyaw / step) * step;
    }
    if (this.snapGround) {
      const gh = this.physics.groundHeightAt(nx, nz, ny);
      ny = Number.isFinite(gh) ? gh : 0;
    }
    return { x: nx, y: ny, z: nz, yaw: nyaw };
  }

  validatePlacement(assetId, x, z, ignoreInstanceId = null) {
    if (this.freePlacement) return { ok: true, warnings: [] };
    const def = getAssetDef(assetId);
    const warnings = [];
    const r = Math.max(1.0, (def?.footprint?.w ?? 2) * 0.42);

    // Avoid accidental stacking on bonfire or Story NPC dialogue pads in Testing Grounds
    if (Math.hypot(x, z - 20) < 3.2 + r * 0.4) {
      warnings.push('Near Testing Bonfire safe circle');
    }
    for (const npc of STORY_NPCS) {
      if (Math.hypot(x - npc.pos.x, z - npc.pos.z) < 2.2) {
        warnings.push(`Overlaps ${npc.name}`);
      }
    }
    for (const inst of this.instances) {
      if (inst.instanceId === ignoreInstanceId) continue;
      const t = inst.handle.transform;
      const ir = Math.max(0.8, (inst.def?.footprint?.w ?? 2) * 0.35);
      if (Math.hypot(x - t.x, z - t.z) < Math.min(3.5, (r + ir) * 0.38)) {
        warnings.push(`Close overlap with ${inst.def.name}`);
        break;
      }
    }
    return { ok: warnings.length === 0, warnings };
  }

  _spawnInternal(spec, record = true) {
    this.ensureMounted();
    const def = getAssetDef(spec.assetId);
    if (!def) return null;

    const instanceId = spec.instanceId ?? `sbx_${this._seq++}_${def.id.slice(0, 12)}`;
    const snapped = spec.rawCoords
      ? { x: spec.x ?? 0, y: spec.y ?? 0, z: spec.z ?? 0, yaw: spec.yaw ?? 0 }
      : this.snapCoords(spec.x ?? 0, spec.y ?? 0, spec.z ?? 0, spec.yaw ?? 0);

    const handle = spawnSharedAsset({
      assetId: def.id,
      instanceId,
      x: snapped.x,
      y: snapped.y,
      z: snapped.z,
      yaw: snapped.yaw,
      scale: spec.scale ?? 1.0,
      regionId: spec.regionId ?? 'refuge',
      seed: spec.seed ?? (this._seed = (Math.imul(this._seed, 1664525) + 1013904223) >>> 0),
      U: this.game?.U,
      physics: this.physics,
      colliders: this.game?.world?.colliders ?? null,
      animator: this.animator,
      interactablesOut: this.interactables,
      diagnosticUnlit: this.unlitDiagnostic,
      highlight: this.mode === 'build',
      custom: spec.custom ?? null,
      pipeline: this.game?.pipeline ?? null,
    });
    if (!handle) return null;

    this.group.add(handle.group);
    const rec = { instanceId, assetId: def.id, def, handle, hidden: false, seed: spec.seed ?? this._seed };
    this.instances.push(rec);
    this.selectInstance(instanceId);
    this._pushRecent(def.id);

    if (record) {
      const savedSpec = { ...handle.transform, assetId: def.id, instanceId, seed: rec.seed, rawCoords: true };
      this._recordCmd({
        label: `Spawn ${def.name}`,
        undo: () => this._removeById(instanceId, false),
        redo: () => this._spawnInternal(savedSpec, false),
      });
    }

    const val = this.validatePlacement(def.id, snapped.x, snapped.z, instanceId);
    this.lastStatus = val.ok
      ? `Spawned ${def.name} at (${snapped.x.toFixed(1)}, ${snapped.z.toFixed(1)})`
      : `Spawned ${def.name} [Note: ${val.warnings[0]}]`;
    this.rebuildDebugOverlays();
    return rec;
  }

  spawnAsset(assetId, opts = {}) {
    const p = this.game?.player?.position;
    const yawP = this.game?.player?.yaw ?? 0;
    const def = getAssetDef(assetId);
    const dist = Math.min(18, Math.max(5.5, (def?.footprint?.d ?? 4) * 0.65));
    const tx = opts.x ?? (p ? p.x + Math.sin(yawP) * dist : 0);
    const tz = opts.z ?? (p ? p.z + Math.cos(yawP) * dist : -6);
    return this._spawnInternal({
      assetId,
      x: tx,
      y: opts.y ?? 0,
      z: tz,
      yaw: opts.yaw ?? 0,
      scale: opts.scale ?? 1.0,
      regionId: opts.regionId ?? 'refuge',
      rawCoords: !!opts.rawCoords,
    }, true);
  }

  selectInstance(instanceId) {
    this.selectedId = instanceId;
    for (const inst of this.instances) {
      inst.handle.setHighlight(this.mode === 'build' && inst.instanceId === instanceId);
    }
    return this.selected;
  }

  setMode(mode) {
    this.mode = mode === 'playtest' ? 'playtest' : 'build';
    for (const inst of this.instances) {
      inst.handle.setHighlight(this.mode === 'build' && inst.instanceId === this.selectedId);
    }
    this.overlayGroup.visible = this.mode === 'build';
    this.lastStatus = `Mode: ${this.mode.toUpperCase()}`;
    return this.mode;
  }

  setUnlitDiagnostic(on) {
    this.unlitDiagnostic = !!on;
    for (const inst of this.instances) {
      inst.handle.setDiagnosticUnlit(this.unlitDiagnostic);
    }
    this.lastStatus = `Diagnostic Unlit Shading: ${this.unlitDiagnostic ? 'ON (Un-ASCII)' : 'OFF (Hybrid ASCII)'}`;
    return this.unlitDiagnostic;
  }

  setSelectedTransform(next = {}, record = true) {
    const rec = this.selected;
    if (!rec) return false;
    const prev = { ...rec.handle.transform };
    const snapped = {
      x: Number.isFinite(next.x) ? next.x : prev.x,
      y: Number.isFinite(next.y) ? next.y : prev.y,
      z: Number.isFinite(next.z) ? next.z : prev.z,
      yaw: Number.isFinite(next.yaw) ? next.yaw : prev.yaw,
      scale: Number.isFinite(next.scale) ? next.scale : prev.scale,
      regionId: next.regionId ?? prev.regionId,
    };
    rec.handle.setTransform(snapped);
    if (record) {
      const after = { ...rec.handle.transform };
      const id = rec.instanceId;
      this._recordCmd({
        label: `Transform ${rec.def.name}`,
        undo: () => {
          const r = this.instances.find((i) => i.instanceId === id);
          if (r) r.handle.setTransform(prev);
        },
        redo: () => {
          const r = this.instances.find((i) => i.instanceId === id);
          if (r) r.handle.setTransform(after);
        },
      });
    }
    this.rebuildDebugOverlays();
    return true;
  }

  duplicateSelected() {
    const rec = this.selected;
    if (!rec) return null;
    const t = rec.handle.transform;
    const offset = Math.max(2.5, (rec.def?.footprint?.w ?? 4) * 0.9);
    return this._spawnInternal({
      assetId: rec.assetId,
      x: t.x + offset,
      y: t.y,
      z: t.z,
      yaw: t.yaw,
      scale: t.scale,
      regionId: t.regionId,
      rawCoords: true,
    }, true);
  }

  _removeById(instanceId, record = true) {
    const idx = this.instances.findIndex((i) => i.instanceId === instanceId);
    if (idx < 0) return false;
    const rec = this.instances[idx];
    const saved = { ...rec.handle.transform, assetId: rec.assetId, instanceId: rec.instanceId, seed: rec.seed, rawCoords: true };
    rec.handle.dispose(this.game?.scene);
    this.instances.splice(idx, 1);
    if (this.selectedId === instanceId) {
      this.selectedId = this.instances[this.instances.length - 1]?.instanceId ?? null;
      this.selectInstance(this.selectedId);
    }
    if (record) {
      this._recordCmd({
        label: `Delete ${rec.def.name}`,
        undo: () => this._spawnInternal(saved, false),
        redo: () => this._removeById(saved.instanceId, false),
      });
    }
    this.rebuildDebugOverlays();
    return true;
  }

  deleteSelected() {
    return this.selectedId ? this._removeById(this.selectedId, true) : false;
  }

  applyBrushAt(x, z) {
    const m = this.brush.mode;
    if (!m || m === 'none') return 0;
    const r = this.brush.radius ?? 8;
    const n = this.brush.density ?? 4;
    if (m === 'eraser') {
      const doomed = this.instances.filter((i) => Math.hypot(i.handle.transform.x - x, i.handle.transform.z - z) <= r);
      for (const d of doomed) this._removeById(d.instanceId, true);
      this.lastStatus = `Erased ${doomed.length} objects within ${r}m`;
      return doomed.length;
    }
    if (m === 'surface') {
      this.surfaceBrushes.push({ x, z, r, surfaceId: this.brush.surfaceId });
      this.lastStatus = `Painted ${this.brush.surfaceId} (${r}m radius)`;
      return 1;
    }
    if (m === 'plateau') {
      this.spawnAsset('terrain_plateau_raise', { x, z, rawCoords: true });
      return 1;
    }

    const rng = mulberry32((Math.floor(x * 13) ^ Math.floor(z * 29) ^ Date.now()) >>> 0);
    const biome = biomeForRegion(this.brush.biomeId);
    let spawned = 0;
    for (let i = 0; i < n; i++) {
      const a = rng() * TAU;
      const d = Math.sqrt(rng()) * r;
      const px = x + Math.cos(a) * d;
      const pz = z + Math.sin(a) * d;
      const id = m === 'tree'
        ? `tree_${pickWeighted(rng, biome.treeMix)}`
        : m === 'rock'
          ? `rock_${pickWeighted(rng, biome.geologyMix)}`
          : `veg_${pickWeighted(rng, biome.vegMix)}`;
      if (this._spawnInternal({ assetId: id, x: px, z: pz, yaw: rng() * TAU, scale: range(rng, 0.85, 1.25), rawCoords: true }, true)) {
        spawned++;
      }
    }
    this.lastStatus = `Brush ${m}: placed ${spawned} around (${x.toFixed(0)}, ${z.toFixed(0)})`;
    return spawned;
  }

  generateBiomePreset(biomeId = 'cinderwood', { centerX = 0, centerZ = -34, radius = 18 } = {}) {
    const biome = biomeForRegion(biomeId);
    const rng = mulberry32((Date.now() ^ biomeId.length * 997) >>> 0);
    let count = 0;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + range(rng, -0.2, 0.2);
      const d = range(rng, 4, radius);
      const tid = `tree_${pickWeighted(rng, biome.treeMix)}`;
      if (this._spawnInternal({ assetId: tid, x: centerX + Math.cos(a) * d, z: centerZ + Math.sin(a) * d, yaw: rng() * TAU, scale: range(rng, 0.9, 1.25), regionId: biome.id, rawCoords: true }, false)) count++;
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.5;
      const d = range(rng, 3, radius * 0.85);
      const rid = `rock_${pickWeighted(rng, biome.geologyMix)}`;
      if (this._spawnInternal({ assetId: rid, x: centerX + Math.cos(a) * d, z: centerZ + Math.sin(a) * d, yaw: rng() * TAU, scale: range(rng, 0.85, 1.15), regionId: biome.id, rawCoords: true }, false)) count++;
    }
    for (let i = 0; i < 8; i++) {
      const a = rng() * TAU;
      const d = range(rng, 2, radius);
      const vid = `veg_${pickWeighted(rng, biome.vegMix)}`;
      if (this._spawnInternal({ assetId: vid, x: centerX + Math.cos(a) * d, z: centerZ + Math.sin(a) * d, yaw: rng() * TAU, scale: range(rng, 0.9, 1.3), regionId: biome.id, rawCoords: true }, false)) count++;
    }
    this.lastStatus = `Generated ${biome.name} sample diorama (${count} assets)`;
    return count;
  }

  /**
   * Paginated Showcase Gallery: spawns tidy inspection rows of the 54 References or Natural Libraries
   * north of Testing Grounds plaza without crashing WebGL budgets.
   */
  spawnShowcaseGallery(kind = 'refs', page = 0, pageSize = 8) {
    this.clearAll(false);
    let pool = REFERENCE_ASSETS_54;
    if (kind === 'trees') pool = listAssets({ category: 'tree' });
    else if (kind === 'rocks') pool = listAssets({ category: 'rock' });
    else if (kind === 'veg') pool = listAssets({ category: 'vegetation' });
    else if (kind === 'modular') pool = listAssets({ category: 'modular_part' });

    const totalPages = Math.max(1, Math.ceil(pool.length / pageSize));
    const safePage = ((page % totalPages) + totalPages) % totalPages;
    this.galleryPage = safePage;
    const slice = pool.slice(safePage * pageSize, (safePage + 1) * pageSize);

    const cols = Math.min(4, slice.length);
    let cursorX = -((cols - 1) * 0.5) * 26;
    let cursorZ = -34;
    for (let i = 0; i < slice.length; i++) {
      const def = slice[i];
      const colIdx = i % cols;
      const rowIdx = Math.floor(i / cols);
      const spacing = def.category === 'tree' || def.category === 'rock' || def.category === 'vegetation' ? 12 : 28;
      const sx = ((colIdx - (cols - 1) * 0.5)) * spacing;
      const sz = -34 - rowIdx * spacing;
      this._spawnInternal({ assetId: def.id, x: sx, y: 0, z: sz, yaw: 0, scale: 1.0, regionId: def.regions?.[0] === 'all' ? 'wilds' : (def.regions?.[0] ?? 'wilds'), rawCoords: true }, false);
    }
    this.lastStatus = `Showcase Gallery (${kind}) page ${safePage + 1}/${totalPages}: ${slice.length} assets`;
    return { page: safePage, totalPages, count: slice.length };
  }

  toggleOverlay(key) {
    if (!(key in this.debugOverlays)) return false;
    this.debugOverlays[key] = !this.debugOverlays[key];
    this.rebuildDebugOverlays();
    return this.debugOverlays[key];
  }

  rebuildDebugOverlays() {
    while (this.overlayGroup.children.length) {
      const c = this.overlayGroup.children.pop();
      c.geometry?.dispose?.();
      c.material?.dispose?.();
    }
    const addRect = (cx, y, cz, hw, hd, yaw, color) => {
      const pts = [
        [-hw, 0, -hd], [hw, 0, -hd],
        [hw, 0, -hd], [hw, 0, hd],
        [hw, 0, hd], [-hw, 0, hd],
        [-hw, 0, hd], [-hw, 0, -hd],
      ];
      const cos = Math.cos(yaw), sin = Math.sin(yaw);
      const arr = [];
      for (const [lx, , lz] of pts) {
        arr.push(cx + lx * cos + lz * sin, y, cz - lx * sin + lz * cos);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      const m = new THREE.LineBasicMaterial({ color });
      this.overlayGroup.add(new THREE.LineSegments(g, m));
    };

    if (this.debugOverlays.boxes) {
      for (const b of this.physics.boxes) {
        if (!b.enabled) continue;
        addRect(b.cx, Math.max(0.15, b.minY + 0.5), b.cz, b.hw, b.hd, b.yaw, 0xffaa33);
      }
    }
    if (this.debugOverlays.decks) {
      for (const d of this.physics.decks) {
        addRect(d.cx, Math.max(0.18, d.y0 + 0.08), d.cz, d.hw, d.hd, d.yaw, 0x33e5ff);
      }
    }
    if (this.debugOverlays.roofZones) {
      for (const r of this.physics.roofZones) {
        addRect(r.cx, 3.6, r.cz, r.hw, r.hd, r.yaw, 0xe84aff);
      }
    }
  }

  exportJson() {
    const customObjects = collectCustomObjectsForIds(this.instances.map((i) => i.assetId));
    return JSON.stringify({
      version: 1,
      kind: 'eleventh_hour_sandbox_layout',
      savedAt: new Date().toISOString(),
      instances: this.instances.map((i) => ({
        assetId: i.assetId,
        ...i.handle.transform,
        seed: i.seed,
      })),
      surfaceBrushes: this.surfaceBrushes,
      customObjects,
    }, null, 2);
  }

  importJson(raw) {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!parsed || !Array.isArray(parsed.instances)) throw new Error('Invalid sandbox JSON format');
    hydrateCustomObjectsFromPayload(parsed.customObjects, this.storage);
    this.clearAll(false);
    this.surfaceBrushes = Array.isArray(parsed.surfaceBrushes) ? [...parsed.surfaceBrushes] : [];
    for (const item of parsed.instances) {
      this._spawnInternal({ ...item, rawCoords: true }, false);
    }
    this.lastStatus = `Loaded ${this.instances.length} sandbox objects from JSON`;
    return this.instances.length;
  }

  saveToLocalStorage() {
    const json = this.exportJson();
    try {
      this.storage?.setItem?.(SANDBOX_STORAGE_KEY, json);
      this.lastStatus = `Saved ${this.instances.length} sandbox assets locally`;
      return true;
    } catch {
      return false;
    }
  }

  loadFromLocalStorage() {
    try {
      const raw = this.storage?.getItem?.(SANDBOX_STORAGE_KEY);
      if (!raw) return 0;
      return this.importJson(raw);
    } catch {
      return 0;
    }
  }

  clearAll(record = true) {
    if (record && this.instances.length) {
      const snap = this.instances.map((i) => ({ ...i.handle.transform, assetId: i.assetId, seed: i.seed, rawCoords: true }));
      this._recordCmd({
        label: 'Clear Sandbox',
        undo: () => { for (const s of snap) this._spawnInternal(s, false); },
        redo: () => this.clearAll(false),
      });
    }
    for (const inst of this.instances) {
      inst.handle.dispose(this.game?.scene);
    }
    this.instances.length = 0;
    this.selectedId = null;
    this.surfaceBrushes.length = 0;
    this.rebuildDebugOverlays();
    this.lastStatus = 'Sandbox workspace cleared.';
  }

  getDiagnostics() {
    const r = this.game?.renderer?.info?.render ?? {};
    return {
      placedCount: this.instances.length,
      registryCount: SHARED_ASSET_REGISTRY.length,
      refsCount: REFERENCE_ASSETS_54.length,
      boxes: this.physics.boxes.length,
      decks: this.physics.decks.length,
      roofZones: this.physics.roofZones.length,
      fps: this.game?.fps ?? 0,
      drawCalls: r.calls ?? 0,
      triangles: r.triangles ?? 0,
    };
  }

  update(dt) {
    const p = this.game?.player?.position;
    const cp = this.game?.camera?.position;
    this.physics.updateRoofVisibility(p?.x ?? 0, p?.z ?? 0, cp?.x ?? null, cp?.z ?? null);
    this.animator.update(dt, p?.x ?? 0, p?.z ?? 0, this.game?.player);

    if (this.turntableSpin && this.selected && this.mode === 'build') {
      const t = this.selected.handle.transform;
      this.selected.handle.setTransform({ yaw: t.yaw + dt * 0.75 });
    }
  }

  dispose() {
    this.clearAll(false);
    this.group.parent?.remove?.(this.group);
    this._mounted = false;
  }
}

export { BIOME_IDS, TREE_TYPES, GEOLOGY_TYPES, VEGETATION_TYPES };
