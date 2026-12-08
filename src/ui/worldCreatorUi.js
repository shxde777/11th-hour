import { CREATOR_TEMPLATES } from '../world/creator/worldCreator.js';
import { PROTECTED_ARENAS } from '../world/creator/worldValidator.js';
import { SHARED_ASSET_REGISTRY, listAssets } from '../world/assets/assetRegistry.js';
import { BIOME_IDS, SURFACE_TYPES } from '../world/nature/biomeRegistry.js';
import { OPEN_REGIONS } from '../world/openWorldLayout.js';
import { button, el } from './dom.js';

/**
 * Open World Creator Fullscreen Editor Workspace (`src/ui/worldCreatorUi.js`).
 * Provides Top Toolbar (New/Save/Undo/Redo/Validate/Playtest/Export/Exit), Categorized
 * Placement Browser, Live Minimap with Click-to-Jump & Protected Boss Arena boundaries,
 * Layer Visibility/Lock Hierarchy, Multi-Select Prefabs, Spline Road Tool & Inspector.
 */
export class WorldCreatorUi {
  constructor(game, parent, { onExit, onOpenEngine3d = null } = {}) {
    this.game = game;
    this.onExit = onExit;
    this.onOpenEngine3d = onOpenEngine3d;
    this.on = false;
    this.assetQuery = '';
    this.assetCat = 'all';
    this.selectedPaletteAsset = 'medieval_tavern_inn';
    this.brushMode = 'place'; // 'place' | 'road' | 'surface'
    this.roadPtsDraft = [];
    this.roadSurface = 'dirt';
    this.paintSurface = 'forest_floor';

    this.root = el('div', 'ab-wc-root', null, parent);
    this._buildTopBar();
    this.mid = el('div', 'ab-wc-mid', null, this.root);
    this._buildLeftPanel();
    this._buildRightPanel();
    this._buildBottomBar();
  }

  _wc() {
    return this.game?.dragon?.getOrCreateCreator?.() ?? this.game?.dragon?.creator ?? null;
  }

  open(templateId = 'original_grass') {
    const wc = this._wc();
    if (!wc) return false;
    wc.enter(templateId);
    this.on = true;
    this.root.classList.add('on');
    globalThis.document?.body?.classList?.add?.('wc-open');
    this.refresh();
    return true;
  }

  close() {
    const wc = this._wc();
    wc?.exit?.();
    this.on = false;
    this.root.classList.remove('on');
    globalThis.document?.body?.classList?.remove?.('wc-open');
    this.onExit?.();
    return true;
  }

  _buildTopBar() {
    const top = el('div', 'ab-wc-top', null, this.root);
    el('span', 'ab-wc-title', '11TH HOUR · WORLD CREATOR', top);

    this.tplSelect = el('select', 'ab-sbx-input', null, top);
    this.tplSelect.style.width = '230px';
    this.tplSelect.dataset.wc = 'templateSelect';
    for (const tpl of CREATOR_TEMPLATES) {
      const opt = el('option', null, tpl.name, this.tplSelect);
      opt.value = tpl.id;
    }

    const mkBtn = (lbl, fn, cls = 'ab-sbx-btn', key = null) => {
      const b = button(top, cls, () => { fn(); b.blur?.(); this.refresh(); });
      b.textContent = lbl;
      b.style.width = 'auto';
      if (key) b.dataset.wc = key;
      return b;
    };

    mkBtn('NEW', () => this._wc()?.newFromTemplate?.(this.tplSelect.value || 'original_grass'), 'ab-sbx-btn', 'newWorld');
    mkBtn('SAVE', () => { this._wc()?.saveProject?.(false); }, 'ab-sbx-btn', 'saveWorld');
    mkBtn('UNDO', () => this._wc()?.undo?.(), 'ab-sbx-btn', 'undo');
    mkBtn('REDO', () => this._wc()?.redo?.(), 'ab-sbx-btn', 'redo');
    this.playBtn = mkBtn('PLAYTEST', () => {
      const w = this._wc();
      if (w) w.setPlaytest(!w.playtest);
    }, 'ab-sbx-btn', 'playtest');
    mkBtn('VALIDATE', () => {
      const rep = this._wc()?.validateWorld?.();
      if (rep && this.valOutEl) {
        this.valOutEl.textContent = `${rep.summary}\n${rep.errors.slice(0, 3).join('\n')}`;
      }
    }, 'ab-sbx-btn', 'validate');

    this._camBtns = [];
    for (const [cid, lbl] of [['gameplay', 'CAM:GAME'], ['orbit', 'CAM:ORBIT'], ['freefly', 'CAM:FLY'], ['topdown', 'CAM:MAP']]) {
      const cb = mkBtn(lbl, () => this._wc()?.setCameraMode?.(cid), 'ab-sbx-btn', `cam_${cid}`);
      this._camBtns.push([cid, cb]);
    }

    mkBtn('3D ENGINE [Y]', () => this.onOpenEngine3d?.(), 'ab-sbx-btn on', 'openEngine3d');

    mkBtn('EXIT CREATOR', () => this.close(), 'ab-sbx-btn warn', 'exitCreator');
  }

  _buildLeftPanel() {
    const left = el('div', 'ab-wc-side', null, this.mid);
    el('div', 'ab-sbx-stitle', 'WORLD PALETTE & TOOLS', left);

    const toolRow = el('div', 'ab-sbx-grid cols3', null, left);
    this._toolBtns = [];
    for (const [tid, lbl] of [['place', 'PLACE ASSET'], ['road', 'SPLINE ROAD'], ['surface', 'SURFACE PAINT']]) {
      const b = button(toolRow, 'ab-sbx-btn', () => {
        this.brushMode = tid;
        b.blur?.();
        this.refresh();
      });
      b.textContent = lbl;
      this._toolBtns.push([tid, b]);
    }

    this.searchInp = el('input', 'ab-sbx-input', null, left);
    this.searchInp.placeholder = `Filter ${SHARED_ASSET_REGISTRY.length} assets...`;
    this.searchInp.addEventListener('input', () => {
      this.assetQuery = this.searchInp.value ?? '';
      this._renderAssetList();
    });

    this.catSel = el('select', 'ab-sbx-input', null, left);
    for (const [cid, lbl] of [
      ['all', 'All Categories'],
      ['custom_3d', '3D Engine Objects'],
      ['structure', 'Buildings'],
      ['japanese_arch', 'Japanese Arch (20)'],
      ['interior', 'Interiors'],
      ['monument', 'Monuments'],
      ['prop', 'Props'],
      ['infrastructure', 'Bridges/Plateaus'],
      ['modular_part', 'Modular Parts'],
      ['tree', 'Trees (18)'],
      ['rock', 'Rocks (20)'],
      ['vegetation', 'Vegetation (22)'],
      ['water', 'Water & Waterfalls'],
      ['npc', 'NPCs'],
      ['enemy', 'Monsters'],
      ['miniboss', 'Mini Bosses'],
      ['spawner', 'Checkpoints'],
    ]) {
      const opt = el('option', null, lbl, this.catSel);
      opt.value = cid;
    }
    this.catSel.addEventListener('change', () => {
      this.assetCat = this.catSel.value;
      this._renderAssetList();
    });

    this.leftScroll = el('div', 'ab-sbx-scroll', null, left);
    this.leftScroll.style.maxHeight = '165px';
    this.leftList = el('div', 'ab-sbx-list', null, this.leftScroll);

    const spawnBtn = button(left, 'ab-sbx-btn on', () => {
      const w = this._wc();
      if (w) w.spawnAsset(this.selectedPaletteAsset);
      spawnBtn.blur?.();
      this.refresh();
    });
    spawnBtn.textContent = '+ PLACE SELECTED AT FOCUS';
    spawnBtn.dataset.wc = 'placeSelected';

    el('div', 'ab-sbx-stitle', 'SPLINE ROAD & SURFACE PAINTER', left);
    const roadSel = el('select', 'ab-sbx-input', null, left);
    for (const sid of ['dirt', 'stone_pavement', 'gravel', 'forest_floor', 'rocky_soil', 'wood_plank']) {
      const opt = el('option', null, `Road: ${sid}`, roadSel);
      opt.value = sid;
    }
    roadSel.addEventListener('change', () => { this.roadSurface = roadSel.value; });

    const rAct = el('div', 'ab-sbx-grid', null, left);
    const addPtB = button(rAct, 'ab-sbx-btn', () => {
      const w = this._wc();
      if (w) this.roadPtsDraft.push([Math.round(w.camFocus.x), Math.round(w.camFocus.z)]);
      addPtB.blur?.();
      this.refresh();
    });
    addPtB.textContent = '+ ROAD POINT';

    const finRoadB = button(rAct, 'ab-sbx-btn on', () => {
      const w = this._wc();
      if (w && this.roadPtsDraft.length >= 2) {
        w.addSplineRoad(this.roadSurface, this.roadPtsDraft, 6.0);
        this.roadPtsDraft = [];
      }
      finRoadB.blur?.();
      this.refresh();
    });
    finRoadB.textContent = 'BUILD ROAD';

    const surfSel = el('select', 'ab-sbx-input', null, left);
    for (const s of SURFACE_TYPES) {
      const opt = el('option', null, `Surface: ${s.label}`, surfSel);
      opt.value = s.id;
    }
    surfSel.addEventListener('change', () => { this.paintSurface = surfSel.value; });
    const paintB = button(left, 'ab-sbx-btn', () => {
      const w = this._wc();
      if (w) w.paintSurface(w.camFocus.x, w.camFocus.z, 18, this.paintSurface);
      paintB.blur?.();
      this.refresh();
    });
    paintB.textContent = 'PAINT SURFACE AT FOCUS';

    el('div', 'ab-sbx-stitle', 'JSON EXPORT / IMPORT & PREFABS', left);
    const pRow = el('div', 'ab-sbx-grid', null, left);
    const savePf = button(pRow, 'ab-sbx-btn', () => {
      this._wc()?.saveSelectionAsPrefab?.();
      savePf.blur?.();
      this.refresh();
    });
    savePf.textContent = 'SAVE PREFAB';

    const spawnPf = button(pRow, 'ab-sbx-btn', () => {
      const w = this._wc();
      const firstPf = w?.project?.prefabs?.[0];
      if (w && firstPf) w.spawnPrefab(firstPf.id);
      spawnPf.blur?.();
      this.refresh();
    });
    spawnPf.textContent = 'STAMP PREFAB';

    this.jsonBox = el('textarea', 'ab-sbx-input', null, left);
    this.jsonBox.rows = 2;
    this.jsonBox.placeholder = 'Creator Project JSON (Export / Import)';
    const jRow = el('div', 'ab-sbx-grid', null, left);
    const expB = button(jRow, 'ab-sbx-btn', () => {
      this.jsonBox.value = this._wc()?.exportJson?.() ?? '';
      expB.blur?.();
    });
    expB.textContent = 'EXPORT JSON';
    const impB = button(jRow, 'ab-sbx-btn', () => {
      try {
        this._wc()?.importJson?.(this.jsonBox.value);
      } catch (err) {
        if (this.valOutEl) this.valOutEl.textContent = `Import failed: ${err.message}`;
      }
      impB.blur?.();
      this.refresh();
    });
    impB.textContent = 'IMPORT JSON';
  }

  _buildRightPanel() {
    const right = el('div', 'ab-wc-side', null, this.mid);
    el('div', 'ab-sbx-stitle', 'CONTINENT MINIMAP & JUMP', right);
    this.mapCanvas = el('canvas', 'ab-wc-map', null, right);
    this.mapCanvas.width = 276;
    this.mapCanvas.height = 165;
    this.mapCanvas.addEventListener?.('click', (ev) => {
      const rect = this.mapCanvas.getBoundingClientRect();
      const nx = (ev.clientX - rect.left) / Math.max(1, rect.width);
      const nz = (ev.clientY - rect.top) / Math.max(1, rect.height);
      const wx = (nx - 0.5) * 2400;
      const wz = (nz - 0.5) * 1800;
      const w = this._wc();
      if (w) {
        w.camFocus.set(wx, 0, wz);
        w._syncCameraOverride();
        this.refresh();
      }
    });

    this.jumpSel = el('select', 'ab-sbx-input', null, right);
    for (const r of OPEN_REGIONS) {
      const opt = el('option', null, `Jump: ${r.name}`, this.jumpSel);
      opt.value = r.id;
    }
    this.jumpSel.addEventListener('change', () => {
      this._wc()?.jumpToRegion?.(this.jumpSel.value);
      this.refresh();
    });

    el('div', 'ab-sbx-stitle', `LAYERS (${PROTECTED_ARENAS.length} BOSS ARENAS LOCKED)`, right);
    this.layersBox = el('div', 'ab-sbx-list', null, right);

    el('div', 'ab-sbx-stitle', 'INSPECTOR & HIERARCHY', right);
    this.hierScroll = el('div', 'ab-sbx-scroll', null, right);
    this.hierScroll.style.maxHeight = '140px';
    this.hierBox = el('div', 'ab-sbx-list', null, this.hierScroll);

    const selRow = el('div', 'ab-sbx-grid cols2', null, right);
    const delB = button(selRow, 'ab-sbx-btn warn', () => {
      const w = this._wc();
      if (w) {
        for (const id of [...w.selectedIds]) w.deleteById(id, true);
      }
      delB.blur?.();
      this.refresh();
    });
    delB.textContent = 'DELETE SEL';
    const rotB = button(selRow, 'ab-sbx-btn', () => {
      const w = this._wc();
      if (w) {
        for (const id of w.selectedIds) {
          const rec = w.instances.find((i) => i.id === id);
          if (rec) w.transformInstance(id, { yaw: (rec.spec.yaw ?? 0) + Math.PI * 0.25 });
        }
      }
      rotB.blur?.();
      this.refresh();
    });
    rotB.textContent = 'ROTATE +45°';

    this.valOutEl = el('div', 'ab-sbx-refmeta', 'Protected canonical Boss Arenas stay intact across all custom templates.', right);
  }

  _buildBottomBar() {
    const bot = el('div', 'ab-wc-bottom', null, this.root);
    this.statusEl = el('span', null, 'Creator ready', bot);
    this.hintEl = el('span', null, 'WASD/Arrows: Pan Focus · Click Minimap: Jump · Yellow Rings = Protected Boss Arenas', bot);
  }

  _renderAssetList() {
    if (!this.leftList) return;
    this.leftList.textContent = '';
    const list = listAssets({ category: this.assetCat, query: this.assetQuery });
    for (const a of list.slice(0, 60)) {
      const b = button(this.leftList, `ab-sbx-btn${a.id === this.selectedPaletteAsset ? ' on' : ''}`, () => {
        this.selectedPaletteAsset = a.id;
        this._renderAssetList();
      });
      b.textContent = `${a.refIndex ? `#${a.refIndex} ` : ''}${a.name}`;
      b.style.textAlign = 'left';
    }
  }

  _renderMinimap() {
    const ctx = this.mapCanvas?.getContext?.('2d');
    const w = this._wc();
    if (!ctx || !w) return;
    const W = 276, H = 165;
    ctx.fillStyle = '#070b12';
    ctx.fillRect(0, 0, W, H);
    const toX = (x) => ((x + 1200) / 2400) * W;
    const toY = (z) => ((z + 900) / 1800) * H;

    // Draw roads
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 2;
    for (const r of w.roads) {
      if (r.pts.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(toX(r.pts[0][0]), toY(r.pts[0][1]));
      for (let i = 1; i < r.pts.length; i++) ctx.lineTo(toX(r.pts[i][0]), toY(r.pts[i][1]));
      ctx.stroke();
    }

    // Draw Protected Boss Arenas in gold
    for (const a of PROTECTED_ARENAS) {
      ctx.strokeStyle = 'rgba(255, 200, 74, 0.9)';
      ctx.beginPath();
      ctx.arc(toX(a.x), toY(a.z), Math.max(4, (a.r / 2400) * W), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw placed assets
    ctx.fillStyle = '#7dd3fc';
    for (const inst of w.instances) {
      ctx.fillRect(toX(inst.spec.x) - 1, toY(inst.spec.z) - 1, 3, 3);
    }

    // Draw camera focus reticle
    ctx.strokeStyle = '#ff6b4a';
    ctx.strokeRect(toX(w.camFocus.x) - 4, toY(w.camFocus.z) - 4, 8, 8);
  }

  refresh() {
    const w = this._wc();
    if (this.statusEl && w) {
      this.statusEl.textContent = `${w.lastStatus} · Draft Road Pts: ${this.roadPtsDraft.length}`;
    }
    if (this.playBtn && w) {
      this.playBtn.textContent = w.playtest ? 'EXIT PLAYTEST' : 'PLAYTEST';
      this.playBtn.classList.toggle('on', w.playtest);
    }
    for (const [cid, b] of this._camBtns) b.classList.toggle('on', w?.cameraMode === cid);
    for (const [tid, b] of this._toolBtns) b.classList.toggle('on', this.brushMode === tid);

    if (this.layersBox && w) {
      this.layersBox.textContent = '';
      for (const [lid, def] of Object.entries(w.layers)) {
        const row = el('div', 'ab-sbx-itemrow', null, this.layersBox);
        const vb = button(row, `ab-sbx-btn${def.visible ? ' on' : ''}`, () => {
          w.setLayerVisibility(lid, !def.visible);
          this.refresh();
        });
        vb.textContent = `${def.label}`;
        vb.style.textAlign = 'left';
        const lb = button(row, `ab-sbx-filter${def.locked ? ' on' : ''}`, () => {
          w.setLayerLocked(lid, !def.locked);
          this.refresh();
        });
        lb.textContent = def.locked ? 'L' : 'U';
      }
    }

    if (this.hierBox && w) {
      this.hierBox.textContent = '';
      for (const inst of w.instances.slice(-30).reverse()) {
        const b = button(this.hierBox, `ab-sbx-btn${w.selectedIds.has(inst.id) ? ' on' : ''}`, () => {
          w.selectOnly(inst.id);
          this.refresh();
        });
        b.textContent = `${inst.def.name} (${Math.round(inst.spec.x)}, ${Math.round(inst.spec.z)})`;
        b.style.textAlign = 'left';
      }
    }

    this._renderAssetList();
    this._renderMinimap();
  }

  dispose() {
    this.root?.remove?.();
  }
}
