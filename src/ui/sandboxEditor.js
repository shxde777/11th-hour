import {
  SHARED_ASSET_REGISTRY, SHARED_ASSET_CATEGORIES, REFERENCE_ASSETS_54, getAssetDef, listAssets,
} from '../world/assets/assetRegistry.js';
import {
  BIOME_IDS, SURFACE_TYPES,
} from '../world/nature/biomeRegistry.js';
import { OPEN_REGIONS } from '../world/openWorldLayout.js';
import { button, el } from './dom.js';

/**
 * Interactive Sandbox Studio & Asset Verification UI (`src/ui/sandboxEditor.js`).
 * Mounted directly inside `TestingPanel` (`?level=testing`) to inspect all 54 architectural,
 * interior & prop references + 18 trees + 20 geological formations + 22 vegetation types + modular kit,
 * spawn/move/rotate/scale objects with snapping & undo/redo, run brush & biome tools,
 * toggle un-ASCII diagnostic shading & OBB/deck/roof overlays, generate paginated galleries,
 * and open the dedicated Open World Creator Workspace.
 */
export class SandboxEditorUi {
  constructor(game, parentBody, onOpenCreator, onOpenEngine3d = null) {
    this.game = game;
    this.parentBody = parentBody;
    this.onOpenCreator = onOpenCreator;
    this.onOpenEngine3d = onOpenEngine3d;
    this.subTab = 'studio'; // 'studio' | 'brushes' | 'gallery'
    this.query = '';
    this.category = 'all';
    this.regionFilter = 'all';
    this.onlyRefs = false;
    this.onlyFavs = false;
    this.selectedAssetId = 'ancient_ruined_chapel';
    this._galleryKind = 'refs';

    this.root = el('div', 'ab-sbx-studio', null, parentBody);
    this._buildToolbar();
    this._buildSubTabs();
    this.studioPane = el('div', 'ab-sbx-sec', null, this.root);
    this.brushPane = el('div', 'ab-sbx-sec', null, this.root);
    this.galleryPane = el('div', 'ab-sbx-sec', null, this.root);

    this._buildStudioPane();
    this._buildBrushPane();
    this._buildGalleryPane();
    this._bindCanvasClick();

    this.refresh();
  }

  _sess() {
    return this.game?.dragon?.getOrCreateSandbox?.() ?? this.game?.dragon?.sandbox ?? null;
  }

  _buildToolbar() {
    const bar = el('div', 'ab-sbx-sec', null, this.root);
    this.statusEl = el('div', 'ab-sbx-status', 'Studio ready (campaign isolated)', bar);

    const row = el('div', 'ab-sbx-grid cols3', null, bar);
    this.modeBtn = button(row, 'ab-sbx-btn', () => {
      const s = this._sess();
      if (s) s.setMode(s.mode === 'build' ? 'playtest' : 'build');
      this.modeBtn.blur?.();
      this.refresh();
    });
    this.modeBtn.dataset.sbxStudio = 'modeToggle';

    this.unlitBtn = button(row, 'ab-sbx-btn', () => {
      const s = this._sess();
      if (s) s.setUnlitDiagnostic(!s.unlitDiagnostic);
      this.unlitBtn.blur?.();
      this.refresh();
    });
    this.unlitBtn.dataset.sbxStudio = 'unlitToggle';

    const creatorBtn = button(row, 'ab-sbx-btn on', () => {
      creatorBtn.blur?.();
      this.onOpenCreator?.();
    });
    creatorBtn.textContent = 'WORLD CREATOR';
    creatorBtn.dataset.sbxStudio = 'launchCreator';

    const row2 = el('div', 'ab-sbx-grid cols4', null, bar);
    this.undoBtn = button(row2, 'ab-sbx-btn', () => {
      this._sess()?.undo?.();
      this.undoBtn.blur?.();
      this.refresh();
    });
    this.undoBtn.textContent = 'UNDO';
    this.undoBtn.dataset.sbxStudio = 'undo';

    this.redoBtn = button(row2, 'ab-sbx-btn', () => {
      this._sess()?.redo?.();
      this.redoBtn.blur?.();
      this.refresh();
    });
    this.redoBtn.textContent = 'REDO';
    this.redoBtn.dataset.sbxStudio = 'redo';

    const frameBtn = button(row2, 'ab-sbx-btn', () => {
      this._frameSelectedOrStage();
      frameBtn.blur?.();
    });
    frameBtn.textContent = 'FRAME VIEW';
    frameBtn.dataset.sbxStudio = 'frameView';

    const e3dBtn = button(row2, 'ab-sbx-btn on', () => {
      e3dBtn.blur?.();
      this.onOpenEngine3d?.();
    });
    e3dBtn.textContent = '3D ENGINE [Y]';
    e3dBtn.dataset.sbxStudio = 'launchEngine3d';
  }

  _buildSubTabs() {
    this._tabBtns = [];
    const tabs = el('div', 'ab-sbx-grid cols3', null, this.root);
    for (const [id, lbl] of [['studio', 'ASSETS & XFORM'], ['brushes', 'BRUSH & BIOME'], ['gallery', 'GALLERY & QA']]) {
      const b = button(tabs, 'ab-sbx-btn', () => {
        this.subTab = id;
        b.blur?.();
        this.refresh();
      });
      b.textContent = lbl;
      b.dataset.sbxSubtab = id;
      this._tabBtns.push([id, b]);
    }
  }

  _buildStudioPane() {
    el('div', 'ab-sbx-stitle', `ASSET BROWSER (${SHARED_ASSET_REGISTRY.length} ITEMS)`, this.studioPane);

    const searchRow = el('div', 'ab-sbx-grid', null, this.studioPane);
    this.searchInput = el('input', 'ab-sbx-input', null, searchRow);
    this.searchInput.type = 'text';
    this.searchInput.placeholder = 'Search 54 refs, trees, rocks, veg...';
    this.searchInput.dataset.sbxStudio = 'search';
    this.searchInput.addEventListener('input', () => {
      this.query = this.searchInput.value ?? '';
      this._renderAssetList();
    });

    this.catSelect = el('select', 'ab-sbx-input', null, searchRow);
    this.catSelect.dataset.sbxStudio = 'category';
    for (const c of SHARED_ASSET_CATEGORIES) {
      const opt = el('option', null, c.label, this.catSelect);
      opt.value = c.id;
    }
    this.catSelect.addEventListener('change', () => {
      this.category = this.catSelect.value || 'all';
      this._renderAssetList();
    });

    const fRow = el('div', 'ab-sbx-grid cols3', null, this.studioPane);
    this.refOnlyBtn = button(fRow, 'ab-sbx-btn', () => {
      this.onlyRefs = !this.onlyRefs;
      this.refOnlyBtn.blur?.();
      this._renderAssetList();
      this.refresh();
    });
    this.refOnlyBtn.textContent = '54 REFS ONLY';

    this.favOnlyBtn = button(fRow, 'ab-sbx-btn', () => {
      this.onlyFavs = !this.onlyFavs;
      this.favOnlyBtn.blur?.();
      this._renderAssetList();
      this.refresh();
    });
    this.favOnlyBtn.textContent = 'FAVORITES ★';

    this.regSelect = el('select', 'ab-sbx-input', null, fRow);
    const allOpt = el('option', null, 'All Regions', this.regSelect);
    allOpt.value = 'all';
    for (const reg of OPEN_REGIONS) {
      const opt = el('option', null, reg.id.toUpperCase(), this.regSelect);
      opt.value = reg.id;
    }
    this.regSelect.addEventListener('change', () => {
      this.regionFilter = this.regSelect.value || 'all';
      this._renderAssetList();
    });

    this.assetScroll = el('div', 'ab-sbx-scroll', null, this.studioPane);
    this.assetScroll.style.maxHeight = '145px';
    this.assetGrid = el('div', 'ab-sbx-list', null, this.assetScroll);

    // Reference Specification & Blueprint Preview Card
    this.refCard = el('div', 'ab-sbx-refcard', null, this.studioPane);
    this.refHeader = el('div', 'ab-sbx-stitle', 'REFERENCE PREVIEW', this.refCard);
    const prevFlex = el('div', 'ab-sbx-prevrow', null, this.refCard);
    this.blueprintCanvas = el('canvas', 'ab-sbx-blueprint', null, prevFlex);
    this.blueprintCanvas.width = 112;
    this.blueprintCanvas.height = 88;
    this.refMetaEl = el('div', 'ab-sbx-refmeta', '', prevFlex);

    const spawnRow = el('div', 'ab-sbx-grid cols3', null, this.refCard);
    const spawnBtn = button(spawnRow, 'ab-sbx-btn on', () => {
      this._sess()?.spawnAsset?.(this.selectedAssetId);
      spawnBtn.blur?.();
      this.refresh();
    });
    spawnBtn.textContent = '+ SPAWN HERE';
    spawnBtn.dataset.sbxStudio = 'spawnSelected';

    const stageBtn = button(spawnRow, 'ab-sbx-btn', () => {
      this._sess()?.spawnAsset?.(this.selectedAssetId, { x: 0, z: -12, yaw: 0, rawCoords: true });
      stageBtn.blur?.();
      this.refresh();
    });
    stageBtn.textContent = 'STAGE (0,-12)';

    this.favCurBtn = button(spawnRow, 'ab-sbx-btn', () => {
      this._sess()?.toggleFavorite?.(this.selectedAssetId);
      this.favCurBtn.blur?.();
      this._renderAssetList();
      this.refresh();
    });
    this.favCurBtn.textContent = '★ FAV';

    // Selected Placed Object Transform & Hierarchy
    el('div', 'ab-sbx-stitle', 'TRANSFORM & SNAP INSPECTOR', this.studioPane);
    this.selTitleEl = el('div', 'ab-sbx-sub', 'Selected: None', this.studioPane);

    const xformGrid = el('div', 'ab-sbx-xform', null, this.studioPane);
    this._xfInputs = {};
    for (const [k, label, step] of [
      ['x', 'X (m)', '0.5'],
      ['y', 'Y (m)', '0.5'],
      ['z', 'Z (m)', '0.5'],
      ['yawDeg', 'ROT°', '15'],
      ['scale', 'SCALE', '0.1'],
    ]) {
      const box = el('label', 'ab-sbx-xfcell', null, xformGrid);
      el('span', 'k', label, box);
      const inp = el('input', 'ab-sbx-input', null, box);
      inp.type = 'number';
      inp.step = step;
      inp.dataset.sbxXform = k;
      inp.addEventListener('change', () => this._applyXformInputs());
      this._xfInputs[k] = inp;
    }

    const actRow = el('div', 'ab-sbx-grid cols3', null, this.studioPane);
    const dupBtn = button(actRow, 'ab-sbx-btn', () => {
      this._sess()?.duplicateSelected?.();
      dupBtn.blur?.();
      this.refresh();
    });
    dupBtn.textContent = 'DUPLICATE';
    dupBtn.dataset.sbxStudio = 'duplicate';

    const delBtn = button(actRow, 'ab-sbx-btn warn', () => {
      this._sess()?.deleteSelected?.();
      delBtn.blur?.();
      this.refresh();
    });
    delBtn.textContent = 'DELETE';
    delBtn.dataset.sbxStudio = 'delete';

    this.spinBtn = button(actRow, 'ab-sbx-btn', () => {
      const s = this._sess();
      if (s) s.turntableSpin = !s.turntableSpin;
      this.spinBtn.blur?.();
      this.refresh();
    });
    this.spinBtn.textContent = 'TURNTABLE';

    const snapRow = el('div', 'ab-sbx-grid cols3', null, this.studioPane);
    this.gridSnapBtn = button(snapRow, 'ab-sbx-btn', () => {
      const s = this._sess();
      if (s) s.snapGrid = s.snapGrid ? 0 : 1.0;
      this.gridSnapBtn.blur?.();
      this.refresh();
    });
    this.groundSnapBtn = button(snapRow, 'ab-sbx-btn', () => {
      const s = this._sess();
      if (s) s.snapGround = !s.snapGround;
      this.groundSnapBtn.blur?.();
      this.refresh();
    });
    this.freePlaceBtn = button(snapRow, 'ab-sbx-btn', () => {
      const s = this._sess();
      if (s) s.freePlacement = !s.freePlacement;
      this.freePlaceBtn.blur?.();
      this.refresh();
    });

    el('div', 'ab-sbx-sub', 'PLACED HIERARCHY', this.studioPane);
    this.hierScroll = el('div', 'ab-sbx-scroll', null, this.studioPane);
    this.hierScroll.style.maxHeight = '100px';
    this.hierList = el('div', 'ab-sbx-list', null, this.hierScroll);
  }

  _buildBrushPane() {
    el('div', 'ab-sbx-stitle', 'BRUSH PAINT & SCATTER TOOLS', this.brushPane);
    const bGrid = el('div', 'ab-sbx-grid cols3', null, this.brushPane);
    this._brushBtns = [];
    for (const [id, lbl] of [
      ['none', 'OFF'],
      ['tree', 'TREE BRUSH'],
      ['rock', 'ROCK BRUSH'],
      ['vegetation', 'VEG BRUSH'],
      ['plateau', 'PLATEAU'],
      ['surface', 'SURFACE'],
      ['eraser', 'ERASER'],
    ]) {
      const b = button(bGrid, 'ab-sbx-btn', () => {
        const s = this._sess();
        if (s) s.brush.mode = id;
        b.blur?.();
        this.refresh();
      });
      b.textContent = lbl;
      b.dataset.sbxBrush = id;
      this._brushBtns.push([id, b]);
    }

    const row = el('div', 'ab-sbx-grid', null, this.brushPane);
    this.biomeSelect = el('select', 'ab-sbx-input', null, row);
    for (const bid of BIOME_IDS) {
      const opt = el('option', null, `Biome: ${bid.toUpperCase()}`, this.biomeSelect);
      opt.value = bid;
    }
    this.biomeSelect.addEventListener('change', () => {
      const s = this._sess();
      if (s) s.brush.biomeId = this.biomeSelect.value;
    });

    this.surfSelect = el('select', 'ab-sbx-input', null, row);
    for (const sf of SURFACE_TYPES) {
      const opt = el('option', null, `Surf: ${sf.label}`, this.surfSelect);
      opt.value = sf.id;
    }
    this.surfSelect.addEventListener('change', () => {
      const s = this._sess();
      if (s) s.brush.surfaceId = this.surfSelect.value;
    });

    const act = el('div', 'ab-sbx-grid', null, this.brushPane);
    const stampHere = button(act, 'ab-sbx-btn on', () => {
      const p = this.game?.player?.position;
      this._sess()?.applyBrushAt?.(p ? p.x : 0, p ? p.z - 12 : -12);
      stampHere.blur?.();
      this.refresh();
    });
    stampHere.textContent = 'STAMP BRUSH AHEAD';
    stampHere.dataset.sbxBrushAct = 'stampAhead';

    const genBiome = button(act, 'ab-sbx-btn', () => {
      const s = this._sess();
      const p = this.game?.player?.position;
      if (s) s.generateBiomePreset(s.brush.biomeId, { centerX: p ? p.x : 0, centerZ: (p ? p.z : 0) - 24 });
      genBiome.blur?.();
      this.refresh();
    });
    genBiome.textContent = 'BIOME DIORAMA';
    genBiome.dataset.sbxBrushAct = 'biomeDiorama';
  }

  _buildGalleryPane() {
    el('div', 'ab-sbx-stitle', 'PAGINATED SHOWCASE GALLERY', this.galleryPane);
    const gRow = el('div', 'ab-sbx-grid cols3', null, this.galleryPane);
    for (const [kind, lbl] of [
      ['refs', '54 REFS GRID'],
      ['trees', '18 TREES GRID'],
      ['rocks', '20 ROCKS GRID'],
      ['veg', '22 VEG GRID'],
      ['modular', 'MODULAR KIT'],
    ]) {
      const b = button(gRow, 'ab-sbx-btn', () => {
        this._galleryKind = kind;
        this._sess()?.spawnShowcaseGallery?.(kind, 0, 8);
        b.blur?.();
        this.refresh();
      });
      b.textContent = lbl;
      b.dataset.sbxGallery = kind;
    }
    const clrG = button(gRow, 'ab-sbx-btn warn', () => {
      this._sess()?.clearAll?.(true);
      clrG.blur?.();
      this.refresh();
    });
    clrG.textContent = 'CLEAR PLACED';

    const pageRow = el('div', 'ab-sbx-grid', null, this.galleryPane);
    const prevP = button(pageRow, 'ab-sbx-btn', () => {
      const s = this._sess();
      if (s) s.spawnShowcaseGallery(this._galleryKind, s.galleryPage - 1, 8);
      prevP.blur?.();
      this.refresh();
    });
    prevP.textContent = '< PREV PAGE';
    const nextP = button(pageRow, 'ab-sbx-btn', () => {
      const s = this._sess();
      if (s) s.spawnShowcaseGallery(this._galleryKind, s.galleryPage + 1, 8);
      nextP.blur?.();
      this.refresh();
    });
    nextP.textContent = 'NEXT PAGE >';

    el('div', 'ab-sbx-stitle', 'DIAGNOSTIC OVERLAYS & COVERAGE MATRIX', this.galleryPane);
    const oRow = el('div', 'ab-sbx-grid cols3', null, this.galleryPane);
    this._ovBtns = {};
    for (const [k, lbl] of [['boxes', 'OBB WALLS'], ['decks', 'WALK DECKS'], ['roofZones', 'ROOF ZONES']]) {
      const b = button(oRow, 'ab-sbx-btn', () => {
        this._sess()?.toggleOverlay?.(k);
        b.blur?.();
        this.refresh();
      });
      b.textContent = lbl;
      b.dataset.sbxOverlay = k;
      this._ovBtns[k] = b;
    }

    this.diagStatsEl = el('div', 'ab-sbx-status', '', this.galleryPane);
    this.matrixEl = el('div', 'ab-sbx-sub', `Reference Coverage: ${REFERENCE_ASSETS_54.length}/54 Verified Implemented`, this.galleryPane);

    el('div', 'ab-sbx-stitle', 'SANDBOX ISOLATED SAVE / JSON', this.galleryPane);
    const ioRow = el('div', 'ab-sbx-grid cols2', null, this.galleryPane);
    const saveB = button(ioRow, 'ab-sbx-btn', () => {
      this._sess()?.saveToLocalStorage?.();
      saveB.blur?.();
      this.refresh();
    });
    saveB.textContent = 'SAVE LOCAL';
    const loadB = button(ioRow, 'ab-sbx-btn', () => {
      this._sess()?.loadFromLocalStorage?.();
      loadB.blur?.();
      this.refresh();
    });
    loadB.textContent = 'LOAD LOCAL';

    this.jsonArea = el('textarea', 'ab-sbx-input', null, this.galleryPane);
    this.jsonArea.rows = 3;
    this.jsonArea.placeholder = 'Sandbox layout JSON (isolated from Open World & Campaign)';
    const ioRow2 = el('div', 'ab-sbx-grid', null, this.galleryPane);
    const expB = button(ioRow2, 'ab-sbx-btn', () => {
      this.jsonArea.value = this._sess()?.exportJson?.() ?? '';
      expB.blur?.();
      this.refresh();
    });
    expB.textContent = 'EXPORT JSON';
    const impB = button(ioRow2, 'ab-sbx-btn', () => {
      try {
        this._sess()?.importJson?.(this.jsonArea.value);
      } catch (err) {
        const s = this._sess();
        if (s) s.lastStatus = `Import error: ${err.message}`;
      }
      impB.blur?.();
      this.refresh();
    });
    impB.textContent = 'IMPORT JSON';
  }

  _bindCanvasClick() {
    const dom = this.game?.renderer?.domElement;
    if (!dom?.addEventListener) return;
    this._onCanvasClick = (ev) => {
      if (ev.button !== 0) return;
      const s = this._sess();
      if (!s || s.mode !== 'build' || !s.brush?.mode || s.brush.mode === 'none') return;
      const mg = this.game?.mouseGround;
      if (mg) {
        s.applyBrushAt(mg.x, mg.z);
        this.refresh();
      }
    };
    dom.addEventListener('click', this._onCanvasClick);
  }

  _applyXformInputs() {
    const s = this._sess();
    if (!s?.selected) return;
    const x = parseFloat(this._xfInputs.x.value);
    const y = parseFloat(this._xfInputs.y.value);
    const z = parseFloat(this._xfInputs.z.value);
    const yawDeg = parseFloat(this._xfInputs.yawDeg.value);
    const scale = parseFloat(this._xfInputs.scale.value);
    s.setSelectedTransform({
      x: Number.isFinite(x) ? x : undefined,
      y: Number.isFinite(y) ? y : undefined,
      z: Number.isFinite(z) ? z : undefined,
      yaw: Number.isFinite(yawDeg) ? (yawDeg * Math.PI) / 180 : undefined,
      scale: Number.isFinite(scale) ? scale : undefined,
    });
    this.refresh();
  }

  _frameSelectedOrStage() {
    const g = this.game;
    const s = this._sess();
    if (!g) return;
    if (g.viewOverride) {
      g.viewOverride = null;
      if (s) s.lastStatus = 'Camera restored to Player Follow';
      return;
    }
    const target = s?.selected?.handle?.transform ?? { x: 0, y: 1, z: -12 };
    const r = Math.max(8, (s?.selected?.bbox?.radius ?? 5) * 1.65);
    g.viewOverride = {
      pos: { x: target.x + r * 0.45, y: (target.y ?? 0) + r * 0.85, z: target.z + r * 1.15 },
      target: { x: target.x, y: (target.y ?? 0) + 1.5, z: target.z },
      focus: { x: target.x, y: 0, z: target.z },
    };
    if (s) s.lastStatus = 'Camera framed on selected object (click FRAME VIEW again to exit)';
  }

  _renderAssetList() {
    if (!this.assetGrid) return;
    this.assetGrid.textContent = '';
    const s = this._sess();
    let items = listAssets({
      category: this.category,
      region: this.regionFilter,
      query: this.query,
      referenceOnly: this.onlyRefs,
    });
    if (this.onlyFavs && s) {
      items = items.filter((it) => s.favorites.has(it.id));
    }
    for (const item of items.slice(0, 72)) {
      const row = el('div', 'ab-sbx-itemrow', null, this.assetGrid);
      const isSel = item.id === this.selectedAssetId;
      const b = button(row, `ab-sbx-btn${isSel ? ' on' : ''}`, () => {
        this.selectedAssetId = item.id;
        this._renderAssetList();
        this._renderRefCard();
      });
      const prefix = item.refIndex ? `#${String(item.refIndex).padStart(2, '0')} ` : '';
      b.textContent = `${prefix}${item.name}`;
      b.style.textAlign = 'left';
      b.dataset.sbxAsset = item.id;

      const qSpawn = button(row, 'ab-sbx-filter', () => {
        this.selectedAssetId = item.id;
        this._sess()?.spawnAsset?.(item.id);
        qSpawn.blur?.();
        this.refresh();
      });
      qSpawn.textContent = '+';
      qSpawn.title = `Quick Spawn ${item.name}`;
    }
  }

  _renderRefCard() {
    const def = getAssetDef(this.selectedAssetId);
    if (!def) return;
    if (this.refHeader) {
      this.refHeader.textContent = def.refIndex
        ? `REF #${String(def.refIndex).padStart(2, '0')} · ${def.name}`
        : `${def.subCategory.toUpperCase()} · ${def.name}`;
    }
    if (this.refMetaEl) {
      this.refMetaEl.textContent = `File: ${def.refFile}\nFootprint: ${def.footprint.w}x${def.footprint.d}x${def.footprint.h}m\nCollision: ${def.collisionMode}\nRegions: ${def.regions.join(', ')}`;
    }
    if (this.favCurBtn) {
      const on = this._sess()?.favorites?.has?.(def.id);
      this.favCurBtn.textContent = on ? '★ SAVED' : '☆ FAV';
      this.favCurBtn.classList.toggle('on', !!on);
    }

    // Draw crisp orthographic schematic wireframe card on 2D canvas
    const ctx = this.blueprintCanvas?.getContext?.('2d');
    if (ctx) {
      const W = 112, H = 88;
      ctx.fillStyle = '#090d14';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(130, 175, 220, 0.25)';
      ctx.lineWidth = 1;
      for (let x = 14; x < W; x += 14) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 14; y < H; y += 14) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      const scale = Math.min(64 / Math.max(4, def.footprint.w), 56 / Math.max(4, def.footprint.d));
      const bw = Math.max(18, Math.min(72, def.footprint.w * scale));
      const bd = Math.max(18, Math.min(60, def.footprint.d * scale));
      ctx.strokeStyle = def.hasInterior ? '#ffd97d' : '#7dd3fc';
      ctx.strokeRect((W - bw) * 0.5, (H - bd) * 0.5, bw, bd);
      if (def.hasInterior) {
        ctx.strokeStyle = 'rgba(255, 138, 61, 0.75)';
        ctx.strokeRect((W - bw * 0.55) * 0.5, (H - bd * 0.55) * 0.5, bw * 0.55, bd * 0.55);
      }
      ctx.fillStyle = '#cde4ff';
      ctx.font = '8px monospace';
      ctx.fillText(def.refIndex ? `REF#${def.refIndex}` : def.category.toUpperCase(), 6, 12);
    }
  }

  _renderHierarchy() {
    if (!this.hierList) return;
    this.hierList.textContent = '';
    const s = this._sess();
    if (!s) return;
    for (const inst of s.instances) {
      const row = el('div', 'ab-sbx-itemrow', null, this.hierList);
      const isSel = inst.instanceId === s.selectedId;
      const b = button(row, `ab-sbx-btn${isSel ? ' on' : ''}`, () => {
        s.selectInstance(inst.instanceId);
        this.refresh();
      });
      const t = inst.handle.transform;
      b.textContent = `${inst.def.name} (${Math.round(t.x)},${Math.round(t.z)})`;
      b.style.textAlign = 'left';

      const vis = button(row, 'ab-sbx-filter', () => {
        inst.hidden = !inst.hidden;
        inst.handle.setVisible(!inst.hidden);
        this._renderHierarchy();
      });
      vis.textContent = inst.hidden ? 'OFF' : 'ON';
    }
  }

  refresh() {
    const s = this._sess();
    if (this.statusEl && s) this.statusEl.textContent = s.lastStatus;
    for (const [id, b] of this._tabBtns) b.classList.toggle('on', id === this.subTab);
    if (this.studioPane) this.studioPane.style.display = this.subTab === 'studio' ? 'flex' : 'none';
    if (this.brushPane) this.brushPane.style.display = this.subTab === 'brushes' ? 'flex' : 'none';
    if (this.galleryPane) this.galleryPane.style.display = this.subTab === 'gallery' ? 'flex' : 'none';

    if (s) {
      if (this.modeBtn) {
        this.modeBtn.textContent = s.mode === 'build' ? 'BUILD MODE' : 'PLAYTEST MODE';
        this.modeBtn.classList.toggle('on', s.mode === 'build');
      }
      if (this.unlitBtn) {
        this.unlitBtn.textContent = s.unlitDiagnostic ? 'UNLIT: ON' : 'SHADING: ASCII';
        this.unlitBtn.classList.toggle('on', s.unlitDiagnostic);
      }
      if (this.undoBtn) this.undoBtn.disabled = !s.canUndo;
      if (this.redoBtn) this.redoBtn.disabled = !s.canRedo;
      if (this.refOnlyBtn) this.refOnlyBtn.classList.toggle('on', this.onlyRefs);
      if (this.favOnlyBtn) this.favOnlyBtn.classList.toggle('on', this.onlyFavs);
      if (this.gridSnapBtn) {
        this.gridSnapBtn.textContent = s.snapGrid > 0 ? `GRID: ${s.snapGrid}m` : 'GRID: OFF';
        this.gridSnapBtn.classList.toggle('on', s.snapGrid > 0);
      }
      if (this.groundSnapBtn) {
        this.groundSnapBtn.textContent = `GROUND: ${s.snapGround ? 'ON' : 'OFF'}`;
        this.groundSnapBtn.classList.toggle('on', s.snapGround);
      }
      if (this.freePlaceBtn) {
        this.freePlaceBtn.textContent = `FREE PLACE: ${s.freePlacement ? 'ON' : 'OFF'}`;
        this.freePlaceBtn.classList.toggle('on', s.freePlacement);
      }
      if (this.spinBtn) this.spinBtn.classList.toggle('on', s.turntableSpin);

      const sel = s.selected;
      if (this.selTitleEl) {
        this.selTitleEl.textContent = sel ? `Selected: ${sel.def.name} (${sel.instanceId})` : 'Selected: None';
      }
      if (sel && this._xfInputs) {
        const t = sel.handle.transform;
        this._xfInputs.x.value = t.x.toFixed(1);
        this._xfInputs.y.value = t.y.toFixed(1);
        this._xfInputs.z.value = t.z.toFixed(1);
        this._xfInputs.yawDeg.value = Math.round((t.yaw * 180) / Math.PI);
        this._xfInputs.scale.value = t.scale.toFixed(2);
      }

      for (const [bid, b] of this._brushBtns) b.classList.toggle('on', s.brush.mode === bid);
      for (const [k, b] of Object.entries(this._ovBtns)) b.classList.toggle('on', !!s.debugOverlays[k]);

      if (this.diagStatsEl) {
        const d = s.getDiagnostics();
        this.diagStatsEl.textContent = `Placed: ${d.placedCount} · OBBs: ${d.boxes} · Decks: ${d.decks} · Roofs: ${d.roofZones} · FPS: ${d.fps} · Calls: ${d.drawCalls} · Tris: ${d.triangles}`;
      }
    }

    this._renderAssetList();
    this._renderRefCard();
    this._renderHierarchy();
  }

  dispose() {
    if (this._onCanvasClick && this.game?.renderer?.domElement?.removeEventListener) {
      this.game.renderer.domElement.removeEventListener('click', this._onCanvasClick);
    }
    this.root?.remove?.();
  }
}
