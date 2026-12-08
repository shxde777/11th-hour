import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import {
  ENGINE3D_PRIMITIVES,
  ENGINE3D_MAT_KINDS,
  ENGINE3D_COLLISION_MODES,
  ENGINE3D_LATHE_PRESETS,
  ENGINE3D_EXTRUDE_PRESETS,
  Engine3dModelerSession,
  buildPartGeometry,
  buildPartWorldMatrix,
  computeModelBounds,
  exportModelToObjText,
} from '../world/creator/engine3dCore.js';
import {
  saveAndRegisterCustomObject,
  deleteCustomObject,
  listCustomObjectSpecs,
  ensureHydratedCustomObjects,
} from '../world/creator/customObjectStore.js';
import { button, el } from './dom.js';

const DEG = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const SCULPT_MODES = [
  ['inflate', 'INFLATE'],
  ['flatten', 'FLATTEN'],
  ['crag', 'CRAG'],
  ['pinch', 'PINCH'],
  ['smooth', 'SMOOTH'],
];
const QUICK_SWATCHES = ['#475569', '#64748b', '#785a3c', '#384f3c', '#94a3b8', '#38bdf8', '#f59e0b', '#fb7185'];

function downloadBlob(data, filename, mime = 'application/octet-stream') {
  if (typeof URL?.createObjectURL !== 'function' || typeof document === 'undefined') return;
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove?.();
  }, 500);
}

/**
 * Interactive 3D Engine Maker Modal (`src/ui/engine3dMakerModal.js`).
 * Fullscreen Three.js 3D modeling studio with OrbitControls, TransformControls gizmos,
 * direct raycasted vertex sculpting, procedural deformers, ASCII & lit shaders,
 * .GLB/.OBJ/.JSON export/import, and 1-click "Convert -> Game Object -> Place in World".
 */
export class Engine3dMakerModal {
  constructor(game, parent, { onPlaceTesting = null, onPlaceCreator = null, onClose = null } = {}) {
    this.game = game;
    this.parent = parent;
    this.onPlaceTesting = onPlaceTesting;
    this.onPlaceCreator = onPlaceCreator;
    this.onClose = onClose;

    this.on = false;
    this.rightTab = 'shape'; // 'shape' | 'material' | 'convert'
    this.session = new Engine3dModelerSession('runic_obelisk');
    ensureHydratedCustomObjects();

    this._renderer = null;
    this._scene = null;
    this._camera = null;
    this._orbit = null;
    this._transform = null;
    this._modelRoot = null;
    this._bboxHelper = null;
    this._brushRing = null;
    this._meshByPartId = new Map();
    this._partByMesh = new WeakMap();
    this._rafId = 0;
    this._lastFrameMs = 0;
    this._sculptDragging = false;
    this._transformDragging = false;
    this._resizeObs = null;

    this.root = el('div', 'ab-e3d-root', null, parent);
    this._buildTopBar();
    this.mainRow = el('div', 'ab-e3d-main', null, this.root);
    this._buildLeftPanel();
    this._buildViewportPanel();
    this._buildRightPanel();
    this._buildBottomBar();

    this._onKey = (e) => {
      if (!this.on) {
        if (e.code === 'KeyY' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const tag = e.target?.tagName;
          if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
          const st = this.game?.state;
          if (st === 'title' || st === 'paused' || st === 'dead') return;
          if (this.game?.hud?.settingsUi?.on || this.game?.hud?.remapUi?.on) return;
          e.preventDefault();
          this.open();
        }
        return;
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        this.close();
        return;
      }
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.ctrlKey && e.code === 'KeyZ') {
        e.preventDefault();
        this.session.undo();
        this.rebuildViewportMeshes();
        this.refresh();
      } else if (e.ctrlKey && e.code === 'KeyY') {
        e.preventDefault();
        this.session.redo();
        this.rebuildViewportMeshes();
        this.refresh();
      } else if (e.code === 'KeyW') this._setTool('move');
      else if (e.code === 'KeyE') this._setTool('rotate');
      else if (e.code === 'KeyR') this._setTool('scale');
      else if (e.code === 'KeyB') this._setTool('sculpt');
    };
    globalThis.addEventListener?.('keydown', this._onKey);

    this.refresh();
  }

  _buildTopBar() {
    const top = el('div', 'ab-e3d-bar', null, this.root);
    el('span', 'ab-e3d-title', '11TH HOUR · 3D ENGINE MAKER', top);

    this.nameInp = el('input', 'ab-sbx-input ab-e3d-name', null, top);
    this.nameInp.placeholder = 'Model / Object Name';
    this.nameInp.dataset.e3d = 'modelName';
    this.nameInp.addEventListener('change', () => {
      this.session.model.name = this.nameInp.value.trim() || 'Custom 3D Model';
      this.refresh();
    });

    this.tplSel = el('select', 'ab-sbx-input', null, top);
    this.tplSel.style.width = '145px';
    this.tplSel.dataset.e3d = 'templateSelect';
    for (const [id, lbl] of [
      ['runic_obelisk', 'Template: Runic Obelisk'],
      ['pagoda_shrine', 'Template: Pagoda Shrine'],
      ['gothic_arch_gate', 'Template: Arch Gate'],
      ['crystal_cluster', 'Template: Crystal Spire'],
      ['heroic_statue', 'Template: Knight Statue'],
      ['blank', 'Template: Blank Box'],
    ]) {
      const o = el('option', null, lbl, this.tplSel);
      o.value = id;
    }
    const loadTplBtn = button(top, 'ab-sbx-btn', () => {
      this.session.loadTemplate(this.tplSel.value);
      this.rebuildViewportMeshes();
      this.refresh();
    });
    loadTplBtn.textContent = 'LOAD';
    loadTplBtn.style.width = 'auto';

    this._toolBtns = [];
    for (const [tid, lbl] of [['move', 'MOVE [W]'], ['rotate', 'ROT [E]'], ['scale', 'SCALE [R]'], ['sculpt', 'SCULPT [B]']]) {
      const b = button(top, 'ab-sbx-btn', () => this._setTool(tid));
      b.textContent = lbl;
      b.style.width = 'auto';
      b.dataset.e3dTool = tid;
      this._toolBtns.push([tid, b]);
    }

    this.snapBtn = button(top, 'ab-sbx-btn', () => {
      this.session.gridSnap = this.session.gridSnap ? 0 : 0.25;
      if (this._transform) {
        this._transform.setTranslationSnap(this.session.gridSnap || null);
        this._transform.setRotationSnap(this.session.gridSnap ? 15 * DEG : null);
      }
      this.refresh();
    });
    this.snapBtn.style.width = 'auto';

    this.shadeBtns = [];
    for (const [sid, lbl] of [['lit', 'LIT'], ['ascii', 'ASCII LOOK'], ['wire', 'WIRE']]) {
      const b = button(top, 'ab-sbx-btn', () => {
        this.session.viewShading = sid;
        this.rebuildViewportMeshes();
        this.refresh();
      });
      b.textContent = lbl;
      b.style.width = 'auto';
      this.shadeBtns.push([sid, b]);
    }

    this.undoBtn = button(top, 'ab-sbx-btn', () => {
      this.session.undo();
      this.rebuildViewportMeshes();
      this.refresh();
    });
    this.undoBtn.textContent = 'UNDO';
    this.undoBtn.style.width = 'auto';

    this.redoBtn = button(top, 'ab-sbx-btn', () => {
      this.session.redo();
      this.rebuildViewportMeshes();
      this.refresh();
    });
    this.redoBtn.textContent = 'REDO';
    this.redoBtn.style.width = 'auto';

    const convertTopBtn = button(top, 'ab-sbx-btn on', () => {
      this.rightTab = 'convert';
      this.refresh();
    });
    convertTopBtn.textContent = 'CONVERT -> OBJECT';
    convertTopBtn.style.width = 'auto';
    convertTopBtn.dataset.e3d = 'openConvertTab';

    const closeBtn = button(top, 'ab-sbx-btn warn', () => this.close());
    closeBtn.textContent = 'CLOSE [ESC]';
    closeBtn.style.width = 'auto';
    closeBtn.dataset.e3d = 'close';
  }

  _buildLeftPanel() {
    const left = el('div', 'ab-e3d-side', null, this.mainRow);

    el('div', 'ab-sbx-stitle', 'ADD 3D PRIMITIVE', left);
    const primGrid = el('div', 'ab-sbx-grid cols2', null, left);
    for (const p of ENGINE3D_PRIMITIVES) {
      const b = button(primGrid, 'ab-sbx-btn', () => {
        this.session.addPart(p.id);
        this.rebuildViewportMeshes();
        this.refresh();
      });
      b.textContent = `+ ${p.label}`;
      b.dataset.e3dAdd = p.id;
    }

    const objInp = el('input', '', null, left);
    objInp.type = 'file';
    objInp.accept = '.obj,text/plain';
    objInp.style.display = 'none';
    objInp.addEventListener('change', async () => {
      const f = objInp.files?.[0];
      if (!f) return;
      try {
        this.session.importObjText(await f.text(), f.name.replace(/\.[^.]+$/, ''));
        this.rebuildViewportMeshes();
      } catch (err) {
        this.session.lastStatus = `OBJ Error: ${err.message}`;
      }
      objInp.value = '';
      this.refresh();
    });
    const impObjBtn = button(left, 'ab-sbx-btn', () => objInp.click());
    impObjBtn.textContent = 'IMPORT .OBJ MESH';
    impObjBtn.dataset.e3d = 'importObj';

    el('div', 'ab-sbx-stitle', 'PARTS HIERARCHY', left);
    const partActs = el('div', 'ab-sbx-grid cols3', null, left);
    const dupB = button(partActs, 'ab-sbx-btn', () => {
      this.session.duplicateSelected();
      this.rebuildViewportMeshes();
      this.refresh();
    });
    dupB.textContent = 'DUP';

    const mrgB = button(partActs, 'ab-sbx-btn', () => {
      this.session.mergeVisibleParts();
      this.rebuildViewportMeshes();
      this.refresh();
    });
    mrgB.textContent = 'BAKE/MERGE';

    const delB = button(partActs, 'ab-sbx-btn warn', () => {
      this.session.deleteSelected();
      this.rebuildViewportMeshes();
      this.refresh();
    });
    delB.textContent = 'DEL';

    this.partsScroll = el('div', 'ab-sbx-scroll', null, left);
    this.partsScroll.style.maxHeight = '145px';
    this.partsList = el('div', 'ab-sbx-list', null, this.partsScroll);

    el('div', 'ab-sbx-stitle', 'CONVERTED GAME OBJECTS', left);
    this.objScroll = el('div', 'ab-sbx-scroll', null, left);
    this.objScroll.style.maxHeight = '150px';
    this.objList = el('div', 'ab-sbx-list', null, this.objScroll);
  }

  _buildViewportPanel() {
    const center = el('div', 'ab-e3d-center', null, this.mainRow);

    const camBar = el('div', 'ab-e3d-cambar', null, center);
    for (const [lbl, pos] of [
      ['CAM:ISO', [4.5, 3.6, 5.2]],
      ['CAM:FRONT', [0, 1.8, 6.4]],
      ['CAM:SIDE', [6.4, 1.8, 0]],
      ['CAM:TOP', [0, 7.6, 0.05]],
    ]) {
      const b = button(camBar, 'ab-sbx-btn', () => this._setCameraPreset(...pos));
      b.textContent = lbl;
      b.style.width = 'auto';
    }
    this.bboxBtn = button(camBar, 'ab-sbx-btn', () => {
      this.session.showColliders = !this.session.showColliders;
      if (this._bboxHelper) this._bboxHelper.visible = this.session.showColliders;
      this.refresh();
    });
    this.bboxBtn.style.width = 'auto';

    this.viewportWrap = el('div', 'ab-e3d-viewport', null, center);
    this.viewportCanvas = el('canvas', 'ab-e3d-canvas', null, this.viewportWrap);
    this.viewportFallback = el('div', 'ab-e3d-fallback', '3D WebGL Engine Viewport (Orbit: Drag · Zoom: Wheel · Select Part: Click · Gizmo: W/E/R · Sculpt: B)', this.viewportWrap);

    this.viewportCanvas.addEventListener?.('pointerdown', (e) => this._onCanvasPointerDown(e));
    this.viewportCanvas.addEventListener?.('pointermove', (e) => this._onCanvasPointerMove(e));
    globalThis.addEventListener?.('pointerup', () => {
      if (this._sculptDragging) {
        this._sculptDragging = false;
        if (this._orbit) this._orbit.enabled = true;
        this.refresh();
      }
    });
  }

  _buildRightPanel() {
    const right = el('div', 'ab-e3d-side', null, this.mainRow);
    const tabs = el('div', 'ab-sbx-grid cols3', null, right);
    this._rtabBtns = [];
    for (const [id, lbl] of [['shape', 'SHAPE & SCULPT'], ['material', 'MATERIAL & FX'], ['convert', 'OBJECT & WORLD']]) {
      const b = button(tabs, 'ab-sbx-btn', () => {
        this.rightTab = id;
        this.refresh();
      });
      b.textContent = lbl;
      b.dataset.e3dTab = id;
      this._rtabBtns.push([id, b]);
    }

    this.shapePane = el('div', 'ab-sbx-sec', null, right);
    this.matPane = el('div', 'ab-sbx-sec', null, right);
    this.convPane = el('div', 'ab-sbx-sec', null, right);

    this._buildShapePane();
    this._buildMaterialPane();
    this._buildConvertPane();
  }

  _buildShapePane() {
    el('div', 'ab-sbx-stitle', 'PART TRANSFORM (X / Y / Z)', this.shapePane);
    this._numInputs = {};
    for (const [field, labels, step] of [
      ['pos', ['PX', 'PY', 'PZ'], '0.1'],
      ['rot', ['RX°', 'RY°', 'RZ°'], '5'],
      ['scale', ['SX', 'SY', 'SZ'], '0.1'],
    ]) {
      const row = el('div', 'ab-sbx-grid cols3', null, this.shapePane);
      this._numInputs[field] = [];
      for (let ax = 0; ax < 3; ax++) {
        const cell = el('label', 'ab-sbx-xfcell', null, row);
        el('span', 'k', labels[ax], cell);
        const inp = el('input', 'ab-sbx-input', null, cell);
        inp.type = 'number';
        inp.step = step;
        inp.addEventListener('change', () => {
          const p = this.session.selectedPart;
          if (!p) return;
          const next = [...p[field]];
          const val = parseFloat(inp.value);
          if (Number.isFinite(val)) next[ax] = val;
          this.session.updateSelected({ [field]: next });
          this.rebuildViewportMeshes();
          this.refresh();
        });
        this._numInputs[field].push(inp);
      }
    }

    el('div', 'ab-sbx-sub', 'PARAMETRIC SHAPE & DEFORMERS', this.shapePane);
    this.presetRow = el('div', 'ab-sbx-row', null, this.shapePane);
    this.presetSel = el('select', 'ab-sbx-input', null, this.presetRow);
    for (const k of [...Object.keys(ENGINE3D_LATHE_PRESETS), ...Object.keys(ENGINE3D_EXTRUDE_PRESETS)]) {
      const o = el('option', null, `Preset: ${k}`, this.presetSel);
      o.value = k;
    }
    this.presetSel.addEventListener('change', () => {
      this.session.updateSelected({ preset: this.presetSel.value, customPositions: null });
      this.rebuildViewportMeshes();
      this.refresh();
    });

    this._modSliders = [];
    const addModSlider = (lbl, key, min, max, step) => {
      const r = el('div', 'ab-sbx-row', null, this.shapePane);
      r.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:9px;';
      const sp = el('span', '', `${lbl}: 0`, r);
      const inp = document.createElement('input');
      inp.type = 'range';
      inp.min = String(min);
      inp.max = String(max);
      inp.step = String(step);
      inp.style.width = '112px';
      inp.addEventListener('input', () => {
        const v = Number(inp.value);
        sp.textContent = `${lbl}: ${v.toFixed(2)}`;
        this.session.updateSelected({ [key]: v }, false);
        this.rebuildViewportMeshes();
      });
      r.appendChild(inp);
      this._modSliders.push([key, lbl, inp, sp]);
    };
    addModSlider('TWIST°', 'twist', -180, 180, 5);
    addModSlider('TAPER', 'taper', -0.8, 1.4, 0.05);
    addModSlider('BEND', 'bend', -1.5, 1.5, 0.05);
    addModSlider('CRAG ROCK', 'strata', 0, 0.85, 0.02);
    addModSlider('WAVE', 'wave', 0, 0.55, 0.02);
    addModSlider('DETAIL/SEG', 'segs', 4, 28, 1);

    const mirRow = el('div', 'ab-sbx-grid cols2', null, this.shapePane);
    this.mirrorBtn = button(mirRow, 'ab-sbx-btn', () => {
      const p = this.session.selectedPart;
      if (p) this.session.updateSelected({ mirrorX: !p.mirrorX });
      this.rebuildViewportMeshes();
      this.refresh();
    });
    this.mirrorBtn.textContent = 'MIRROR X: OFF';

    const rstSculptBtn = button(mirRow, 'ab-sbx-btn', () => {
      this.session.updateSelected({ customPositions: null });
      this.rebuildViewportMeshes();
      this.refresh();
    });
    rstSculptBtn.textContent = 'RESET SCULPT';

    el('div', 'ab-sbx-stitle', '3D VERTEX SCULPT BRUSH', this.shapePane);
    const scRow = el('div', 'ab-sbx-grid cols3', null, this.shapePane);
    this._sculptBtns = [];
    for (const [mid, lbl] of SCULPT_MODES) {
      const b = button(scRow, 'ab-sbx-btn', () => {
        this.session.sculptMode = mid;
        this._setTool('sculpt');
      });
      b.textContent = lbl;
      this._sculptBtns.push([mid, b]);
    }
  }

  _buildMaterialPane() {
    el('div', 'ab-sbx-stitle', '11TH HOUR ASCII SHADER & MATERIAL', this.matPane);
    this.matSel = el('select', 'ab-sbx-input', null, this.matPane);
    for (const m of ENGINE3D_MAT_KINDS) {
      const o = el('option', null, m.label, this.matSel);
      o.value = m.id;
    }
    this.matSel.addEventListener('change', () => {
      this.session.updateSelected({ matKind: this.matSel.value });
      this.rebuildViewportMeshes();
      this.refresh();
    });

    const colRow = el('div', 'ab-sbx-row', null, this.matPane);
    colRow.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;';
    this.colInp = el('input', '', null, colRow);
    this.colInp.type = 'color';
    this.colInp.value = '#64748b';
    this.colInp.addEventListener('input', () => {
      this.session.updateSelected({ color: this.colInp.value }, false);
      this.rebuildViewportMeshes();
    });
    for (const hex of QUICK_SWATCHES) {
      const sw = button(colRow, 'ab-sbx-btn', () => {
        this.session.updateSelected({ color: hex });
        this.rebuildViewportMeshes();
        this.refresh();
      });
      sw.style.cssText = `width:18px;height:18px;min-height:18px;padding:0;background:${hex};border:1px solid #cbd5e1;`;
      sw.title = hex;
    }

    this._matSliders = [];
    for (const [lbl, key, min, max, step] of [
      ['MOSS', 'moss', 0, 1, 0.04],
      ['EDGE RIM', 'edge', 0, 1, 0.04],
      ['AO DARK', 'ao', 0.2, 1.2, 0.04],
      ['GLOW', 'glow', 0, 1.5, 0.05],
      ['SWAY', 'sway', 0, 1, 0.04],
    ]) {
      const r = el('div', 'ab-sbx-row', null, this.matPane);
      r.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:9px;';
      const sp = el('span', '', `${lbl}: 0`, r);
      const inp = document.createElement('input');
      inp.type = 'range';
      inp.min = String(min);
      inp.max = String(max);
      inp.step = String(step);
      inp.style.width = '112px';
      inp.addEventListener('input', () => {
        const v = Number(inp.value);
        sp.textContent = `${lbl}: ${v.toFixed(2)}`;
        this.session.updateSelected({ [key]: v }, false);
        this.rebuildViewportMeshes();
      });
      r.appendChild(inp);
      this._matSliders.push([key, lbl, inp, sp]);
    }

    el('div', 'ab-sbx-sub', 'PART MOTION ANIMATION', this.matPane);
    this.animSel = el('select', 'ab-sbx-input', null, this.matPane);
    for (const [aid, lbl] of [['none', 'Static Rigid'], ['spinY', 'Spin Axis Y'], ['float', 'Hover + Spin Rune'], ['tilt', 'Tilt Orbit']]) {
      const o = el('option', null, lbl, this.animSel);
      o.value = aid;
    }
    this.animSel.addEventListener('change', () => {
      this.session.updateSelected({ anim: this.animSel.value });
      this.refresh();
    });
  }

  _buildConvertPane() {
    el('div', 'ab-sbx-stitle', 'CONVERT MODEL -> GAME OBJECT', this.convPane);

    this.objNameInp = el('input', 'ab-sbx-input', null, this.convPane);
    this.objNameInp.placeholder = 'Game Object Display Name';
    this.objNameInp.dataset.e3d = 'objectName';
    this.objNameInp.dataset.autoSynced = '1';
    this.objNameInp.addEventListener('input', () => { this.objNameInp.dataset.autoSynced = '0'; });

    this.objCatSel = el('select', 'ab-sbx-input', null, this.convPane);
    for (const [cid, lbl] of [
      ['custom_3d', 'Category: 3D Engine Objects'],
      ['structure', 'Category: Buildings & Structures'],
      ['monument', 'Category: Monuments & Portals'],
      ['prop', 'Category: Props & Interactive'],
      ['infrastructure', 'Category: Bridges & Decks'],
      ['rock', 'Category: Rocks & Cliffs'],
    ]) {
      const o = el('option', null, lbl, this.objCatSel);
      o.value = cid;
    }

    this.colModeSel = el('select', 'ab-sbx-input', null, this.convPane);
    for (const cm of ENGINE3D_COLLISION_MODES) {
      const o = el('option', null, `Physics: ${cm.label}`, this.colModeSel);
      o.value = cm.id;
    }

    this.inspectInp = el('input', 'ab-sbx-input', null, this.convPane);
    this.inspectInp.placeholder = 'Optional [E] Inspect / Lore Message...';

    const lRow = el('div', 'ab-sbx-grid cols2', null, this.convPane);
    this.lightBtn = button(lRow, 'ab-sbx-btn', () => {
      this.session.model.lightEnabled = !this.session.model.lightEnabled;
      this.refresh();
    });
    this.lightColInp = el('input', 'ab-sbx-input', null, lRow);
    this.lightColInp.type = 'color';
    this.lightColInp.value = '#38bdf8';
    this.lightColInp.addEventListener('input', () => {
      this.session.model.lightColor = this.lightColInp.value;
    });

    const convSaveBtn = button(this.convPane, 'ab-sbx-btn', () => {
      const { spec } = this._convertAndRegister();
      this.session.lastStatus = `Converted '${spec.name}' -> Game Object (${spec.id})`;
      this.refresh();
    });
    convSaveBtn.textContent = '1. CONVERT & SAVE TO OBJECT REGISTRY';
    convSaveBtn.dataset.e3d = 'convertSave';

    const placeTestBtn = button(this.convPane, 'ab-sbx-btn on', () => {
      const { spec } = this._convertAndRegister();
      this.close();
      this.onPlaceTesting?.(spec);
    });
    placeTestBtn.textContent = '2. CONVERT & PLACE IN TESTING WORLD';
    placeTestBtn.dataset.e3d = 'placeTesting';

    const placeWorldBtn = button(this.convPane, 'ab-sbx-btn on', () => {
      const { spec } = this._convertAndRegister();
      this.close();
      this.onPlaceCreator?.(spec);
    });
    placeWorldBtn.textContent = '3. CONVERT & PLACE IN OPEN WORLD';
    placeWorldBtn.dataset.e3d = 'placeCreator';

    el('div', 'ab-sbx-sub', '3D FILE EXPORT & JSON EXCHANGE', this.convPane);
    const exRow = el('div', 'ab-sbx-grid cols3', null, this.convPane);
    const glbB = button(exRow, 'ab-sbx-btn', () => this._exportGlb());
    glbB.textContent = 'EXPORT .GLB';
    const objB = button(exRow, 'ab-sbx-btn', () => {
      const txt = exportModelToObjText(this.session.model);
      downloadBlob(txt, `${(this.session.model.name || 'model').replace(/\s+/g, '_')}.obj`, 'text/plain');
      this.session.lastStatus = 'Exported Wavefront .OBJ';
      this.refresh();
    });
    objB.textContent = 'EXPORT .OBJ';
    const jsB = button(exRow, 'ab-sbx-btn', () => {
      this.modelJsonBox.value = JSON.stringify(this.session.model, null, 2);
      this.session.lastStatus = 'Exported 3D Engine Model JSON';
      this.refresh();
    });
    jsB.textContent = 'TO JSON';

    this.modelJsonBox = el('textarea', 'ab-sbx-input', null, this.convPane);
    this.modelJsonBox.rows = 2;
    this.modelJsonBox.placeholder = 'Model or .11hobj.json (Paste or Import File)';
    const jImpRow = el('div', 'ab-sbx-grid cols2', null, this.convPane);
    const loadPayload = (raw) => {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (parsed?.customObjects && typeof parsed.customObjects === 'object') {
        const first = Object.values(parsed.customObjects)[0];
        if (first?.model) {
          saveAndRegisterCustomObject(first);
          this.session.loadModelData(first.model);
          return first.name;
        }
      }
      if (parsed?.id && parsed?.model?.parts) {
        saveAndRegisterCustomObject(parsed);
        this.session.loadModelData(parsed.model);
        return parsed.name || parsed.id;
      }
      this.session.loadModelData(parsed);
      return parsed?.name || 'Model';
    };
    const impJsB = button(jImpRow, 'ab-sbx-btn', () => {
      try {
        const nm = loadPayload(this.modelJsonBox.value);
        this.rebuildViewportMeshes();
        this.session.lastStatus = `Loaded '${nm}' cleanly`;
      } catch (err) {
        this.session.lastStatus = `JSON Error: ${err.message}`;
      }
      this.refresh();
    });
    impJsB.textContent = 'LOAD PASTE JSON';

    const fileJsInp = el('input', '', null, this.convPane);
    fileJsInp.type = 'file';
    fileJsInp.accept = '.json,.11hobj.json,.11h3d.json,application/json';
    fileJsInp.style.display = 'none';
    fileJsInp.addEventListener('change', async () => {
      const f = fileJsInp.files?.[0];
      if (!f) return;
      try {
        const nm = loadPayload(await f.text());
        this.rebuildViewportMeshes();
        this.session.lastStatus = `Imported '${nm}' from Standalone Studio file`;
      } catch (err) {
        this.session.lastStatus = `Import Error: ${err.message}`;
      }
      fileJsInp.value = '';
      this.refresh();
    });
    const impFileB = button(jImpRow, 'ab-sbx-btn gold', () => fileJsInp.click());
    impFileB.textContent = 'IMPORT .11HOBJ FILE';
    impFileB.dataset.e3d = 'importJsonFile';
  }

  _buildBottomBar() {
    const bot = el('div', 'ab-e3d-bot', null, this.root);
    this.statusEl = el('span', null, '3D Engine Ready', bot);
    this.metricsEl = el('span', null, 'Parts: 0 · Size: 0×0×0 m', bot);
  }

  _convertAndRegister() {
    const spec = this.session.compileToObject({
      name: this.objNameInp?.value || this.session.model.name,
      category: this.objCatSel?.value || this.session.model.category,
      collisionMode: this.colModeSel?.value || this.session.model.collisionMode,
      inspectText: this.inspectInp?.value || '',
      lightEnabled: !!this.session.model.lightEnabled,
      lightColor: this.lightColInp?.value || this.session.model.lightColor,
    });
    return saveAndRegisterCustomObject(spec);
  }

  async _exportGlb() {
    if (!this._modelRoot) return;
    try {
      const exporter = new GLTFExporter();
      const buf = await exporter.parseAsync(this._modelRoot, { binary: true });
      downloadBlob(buf, `${(this.session.model.name || 'model').replace(/\s+/g, '_')}.glb`);
      this.session.lastStatus = 'Exported binary .GLB (glTF 2.0)';
    } catch (err) {
      this.session.lastStatus = `GLB Export error: ${err.message}`;
    }
    this.refresh();
  }

  _setTool(mode) {
    this.session.toolMode = mode;
    if (this._transform) {
      if (mode === 'sculpt') {
        this._transform.detach();
      } else {
        this._transform.setMode(mode === 'rotate' ? 'rotate' : mode === 'scale' ? 'scale' : 'translate');
        const m = this._meshByPartId.get(this.session.selectedPartId);
        if (m) this._transform.attach(m);
      }
    }
    this.refresh();
  }

  _setCameraPreset(x, y, z) {
    if (!this._camera || !this._orbit) return;
    this._camera.position.set(x, y, z);
    this._orbit.target.set(0, 1.1, 0);
    this._orbit.update();
  }

  _ensureViewport() {
    if (this._renderer || typeof window === 'undefined') return;
    try {
      const r = new THREE.WebGLRenderer({ canvas: this.viewportCanvas, antialias: true, alpha: false });
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      r.setClearColor(0x070b12, 1);
      this._renderer = r;
    } catch {
      return; // Headless/no-WebGL fallback cleanly keeps DOM functional
    }

    if (this.viewportFallback) this.viewportFallback.style.display = 'none';
    const scene = new THREE.Scene();
    scene.add(new THREE.GridHelper(16, 16, 0x38bdf8, 0x1e293b));
    scene.add(new THREE.AxesHelper(1.4));
    scene.add(new THREE.HemisphereLight(0xcbe8ff, 0x1a2232, 0.9));
    const key = new THREE.DirectionalLight(0xfff1dd, 1.9);
    key.position.set(5, 8, 6);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rim.position.set(-6, 4, -5);
    scene.add(key, rim);

    const w = Math.max(320, this.viewportWrap.clientWidth || 640);
    const h = Math.max(240, this.viewportWrap.clientHeight || 420);
    this._renderer.setSize(w, h, false);
    const camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 120);
    camera.position.set(4.5, 3.6, 5.2);

    const orbit = new OrbitControls(camera, this.viewportCanvas);
    orbit.target.set(0, 1.1, 0);
    orbit.enableDamping = true;
    orbit.update();

    const tc = new TransformControls(camera, this.viewportCanvas);
    tc.addEventListener('dragging-changed', (ev) => {
      this._transformDragging = !!ev.value;
      orbit.enabled = !ev.value;
      if (!ev.value) this._syncPartFromGizmoMesh();
    });
    tc.addEventListener('objectChange', () => this._syncPartFromGizmoMesh(false));
    scene.add(tc.getHelper?.() ?? tc);

    const modelRoot = new THREE.Group();
    scene.add(modelRoot);

    const ringGeo = new THREE.RingGeometry(0.18, 0.23, 24);
    ringGeo.rotateX(-Math.PI * 0.5);
    const brushRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }));
    brushRing.visible = false;
    scene.add(brushRing);

    this._scene = scene;
    this._camera = camera;
    this._orbit = orbit;
    this._transform = tc;
    this._modelRoot = modelRoot;
    this._brushRing = brushRing;

    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObs = new ResizeObserver(() => this._resizeViewport());
      this._resizeObs.observe(this.viewportWrap);
    }
    this.rebuildViewportMeshes();
    this._startLoop();
  }

  _resizeViewport() {
    if (!this._renderer || !this._camera || !this.viewportWrap) return;
    const w = Math.max(240, this.viewportWrap.clientWidth || 640);
    const h = Math.max(180, this.viewportWrap.clientHeight || 420);
    this._camera.aspect = w / h;
    this._camera.updateProjectionMatrix();
    this._renderer.setSize(w, h, false);
  }

  _syncPartFromGizmoMesh(pushHistory = true) {
    const p = this.session.selectedPart;
    const m = p ? this._meshByPartId.get(p.id) : null;
    if (!p || !m) return;
    const pos = [Number(m.position.x.toFixed(3)), Number(m.position.y.toFixed(3)), Number(m.position.z.toFixed(3))];
    const rot = [Number((m.rotation.x * RAD2DEG).toFixed(1)), Number((m.rotation.y * RAD2DEG).toFixed(1)), Number((m.rotation.z * RAD2DEG).toFixed(1))];
    const scale = [Number(Math.max(0.05, m.scale.x).toFixed(3)), Number(Math.max(0.05, m.scale.y).toFixed(3)), Number(Math.max(0.05, m.scale.z).toFixed(3))];
    this.session.updateSelected({ pos, rot, scale }, pushHistory);
    this._updateBboxHelper();
    if (pushHistory) this.refresh();
  }

  rebuildViewportMeshes() {
    if (!this._modelRoot || !this._scene) return;
    this._transform?.detach?.();
    while (this._modelRoot.children.length) {
      const c = this._modelRoot.children.pop();
      c.geometry?.dispose?.();
      c.material?.dispose?.();
    }
    this._meshByPartId.clear();

    const mode = this.session.viewShading;
    for (const part of this.session.model.parts) {
      const g = buildPartGeometry(part);
      let mat;
      if (mode === 'wire') {
        mat = new THREE.MeshBasicMaterial({ color: part.id === this.session.selectedPartId ? 0x38bdf8 : 0x94a3b8, wireframe: true });
      } else if (mode === 'ascii') {
        const col = new THREE.Color(part.color);
        const lum = part.matKind === 'glow' ? 1.2 : 0.65;
        mat = new THREE.MeshToonMaterial({ color: col.multiplyScalar(lum), emissive: part.matKind === 'glow' ? part.color : '#000000', emissiveIntensity: part.matKind === 'glow' ? 0.65 : 0 });
      } else {
        const isStone = part.matKind === 'stone' || part.matKind === 'slab';
        const isMetal = part.matKind === 'metal';
        const isGlow = part.matKind === 'glow';
        mat = new THREE.MeshStandardMaterial({
          color: part.color,
          roughness: isMetal ? 0.34 : isStone ? 0.85 : 0.62,
          metalness: isMetal ? 0.65 : 0.08,
          flatShading: isStone || part.type === 'icosahedron' || part.type === 'octahedron',
          emissive: isGlow ? part.color : '#000000',
          emissiveIntensity: isGlow ? (0.45 + (part.glow ?? 0.8) * 0.75) : 0,
        });
      }
      const mesh = new THREE.Mesh(g, mat);
      mesh.name = part.name;
      mesh.visible = part.visible !== false;
      mesh.rotation.order = 'YXZ';
      mesh.position.set(part.pos[0], part.pos[1], part.pos[2]);
      mesh.rotation.set(part.rot[0] * DEG, part.rot[1] * DEG, part.rot[2] * DEG);
      mesh.scale.set(part.scale[0], part.scale[1], part.scale[2]);
      this._modelRoot.add(mesh);
      this._meshByPartId.set(part.id, mesh);
      this._partByMesh.set(mesh, part);
    }

    if (this.session.toolMode !== 'sculpt') {
      const selMesh = this._meshByPartId.get(this.session.selectedPartId);
      if (selMesh) {
        this._transform?.setMode?.(this.session.toolMode === 'rotate' ? 'rotate' : this.session.toolMode === 'scale' ? 'scale' : 'translate');
        this._transform?.attach?.(selMesh);
      }
    }
    this._updateBboxHelper();
  }

  _updateBboxHelper() {
    if (!this._scene) return;
    if (this._bboxHelper) {
      this._scene.remove(this._bboxHelper);
      this._bboxHelper.geometry?.dispose?.();
      this._bboxHelper.material?.dispose?.();
      this._bboxHelper = null;
    }
    const b = computeModelBounds(this.session.model);
    const box = new THREE.Box3(new THREE.Vector3(b.minX, b.minY, b.minZ), new THREE.Vector3(b.maxX, b.maxY, b.maxZ));
    this._bboxHelper = new THREE.Box3Helper(box, 0xffc84a);
    this._bboxHelper.visible = !!this.session.showColliders;
    this._scene.add(this._bboxHelper);
  }

  _raycastPart(ev) {
    if (!this._camera || !this._modelRoot) return null;
    const rect = this.viewportCanvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      -((ev.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this._camera);
    const hits = ray.intersectObjects(this._modelRoot.children, false);
    return hits[0] ?? null;
  }

  _onCanvasPointerDown(ev) {
    if (!this.on || ev.button !== 0 || this._transformDragging) return;
    const hit = this._raycastPart(ev);
    if (!hit) return;
    const part = this._partByMesh.get(hit.object);
    if (!part) return;
    this.session.selectedPartId = part.id;
    if (this.session.toolMode === 'sculpt') {
      if (this._orbit) this._orbit.enabled = false;
      this._sculptDragging = true;
      this.session.sculptAtWorldPoint(hit.point, true);
      this.rebuildViewportMeshes();
    } else {
      this._transform?.attach?.(hit.object);
    }
    this.refresh();
  }

  _onCanvasPointerMove(ev) {
    if (!this.on || this.session.toolMode !== 'sculpt') {
      if (this._brushRing) this._brushRing.visible = false;
      return;
    }
    const hit = this._raycastPart(ev);
    if (this._brushRing) {
      if (hit) {
        this._brushRing.visible = true;
        this._brushRing.position.copy(hit.point).addScaledVector(hit.face?.normal ?? new THREE.Vector3(0, 1, 0), 0.02);
      } else {
        this._brushRing.visible = false;
      }
    }
    if (this._sculptDragging && hit) {
      this.session.sculptAtWorldPoint(hit.point, false);
      this.rebuildViewportMeshes();
    }
  }

  _startLoop() {
    if (this._rafId || !this._renderer || typeof requestAnimationFrame !== 'function') return;
    this._lastFrameMs = performance.now();
    const tick = (now) => {
      if (!this.on) { this._rafId = 0; return; }
      const dt = Math.min(0.05, (now - this._lastFrameMs) / 1000);
      this._lastFrameMs = now;
      this._orbit?.update?.();
      for (const part of this.session.model.parts) {
        if (!part.anim || part.anim === 'none' || (part.id === this.session.selectedPartId && this._transformDragging)) continue;
        const m = this._meshByPartId.get(part.id);
        if (!m) continue;
        if (part.anim === 'spinY' || part.anim === 'float') m.rotation.y += dt * 0.9;
        if (part.anim === 'float') m.position.y = part.pos[1] + Math.sin(now * 0.0025) * 0.14;
      }
      this._renderer?.render?.(this._scene, this._camera);
      this._rafId = requestAnimationFrame(tick);
    };
    this._rafId = requestAnimationFrame(tick);
  }

  _disposeViewport() {
    if (this._rafId) {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this._rafId);
      this._rafId = 0;
    }
    this._resizeObs?.disconnect?.();
    this._resizeObs = null;
    this._transform?.dispose?.();
    this._orbit?.dispose?.();
    this._transform = null;
    this._orbit = null;
    if (this._modelRoot) {
      while (this._modelRoot.children.length) {
        const c = this._modelRoot.children.pop();
        c.geometry?.dispose?.();
        c.material?.dispose?.();
      }
    }
    this._renderer?.dispose?.();
    this._renderer = null;
    this._scene = null;
    this._camera = null;
  }

  open(templateOrModel = null) {
    if (typeof templateOrModel === 'string') {
      this.session.loadTemplate(templateOrModel);
    } else if (templateOrModel && typeof templateOrModel === 'object' && Array.isArray(templateOrModel.parts)) {
      this.session.loadModelData(templateOrModel);
    }
    this.on = true;
    this.root.classList.add('on');
    globalThis.document?.body?.classList?.add?.('e3d-open');
    this._ensureViewport();
    this._resizeViewport();
    this.rebuildViewportMeshes();
    this._startLoop();
    this.refresh();
    return true;
  }

  close() {
    this.on = false;
    this.root.classList.remove('on');
    globalThis.document?.body?.classList?.remove?.('e3d-open');
    this._disposeViewport();
    this.onClose?.();
    return true;
  }

  refresh() {
    if (this.nameInp) this.nameInp.value = this.session.model.name ?? 'Custom 3D Model';
    if (this.objNameInp && (!this.objNameInp.value || this.objNameInp.dataset.autoSynced === '1')) {
      this.objNameInp.value = this.session.model.name ?? 'Custom 3D Object';
      this.objNameInp.dataset.autoSynced = '1';
    }
    for (const [tid, b] of this._toolBtns) b.classList.toggle('on', this.session.toolMode === tid);
    for (const [sid, b] of this.shadeBtns) b.classList.toggle('on', this.session.viewShading === sid);
    for (const [id, b] of this._rtabBtns) b.classList.toggle('on', this.rightTab === id);
    if (this.shapePane) this.shapePane.style.display = this.rightTab === 'shape' ? 'flex' : 'none';
    if (this.matPane) this.matPane.style.display = this.rightTab === 'material' ? 'flex' : 'none';
    if (this.convPane) this.convPane.style.display = this.rightTab === 'convert' ? 'flex' : 'none';

    if (this.snapBtn) {
      this.snapBtn.textContent = this.session.gridSnap ? 'SNAP: 0.25m' : 'SNAP: OFF';
      this.snapBtn.classList.toggle('on', !!this.session.gridSnap);
    }
    if (this.bboxBtn) {
      this.bboxBtn.textContent = `COLLIDER BBOX: ${this.session.showColliders ? 'ON' : 'OFF'}`;
      this.bboxBtn.classList.toggle('on', !!this.session.showColliders);
    }
    if (this.undoBtn) this.undoBtn.disabled = !this.session.canUndo;
    if (this.redoBtn) this.redoBtn.disabled = !this.session.canRedo;

    if (this.partsList) {
      this.partsList.textContent = '';
      for (const part of this.session.model.parts) {
        const row = el('div', 'ab-sbx-itemrow', null, this.partsList);
        const sel = button(row, `ab-sbx-btn${part.id === this.session.selectedPartId ? ' on' : ''}`, () => {
          this.session.selectedPartId = part.id;
          this.rebuildViewportMeshes();
          this.refresh();
        });
        sel.textContent = `${part.name} (${part.type})`;
        sel.style.textAlign = 'left';
        const vis = button(row, 'ab-sbx-filter', () => {
          part.visible = part.visible === false;
          this.rebuildViewportMeshes();
          this.refresh();
        });
        vis.textContent = part.visible === false ? 'H' : 'V';
      }
    }

    if (this.objList) {
      this.objList.textContent = '';
      const specs = listCustomObjectSpecs();
      if (!specs.length) {
        el('div', 'ab-sbx-sub', 'No converted objects yet', this.objList);
      } else {
        for (const sp of specs) {
          const row = el('div', 'ab-sbx-itemrow', null, this.objList);
          const loadB = button(row, 'ab-sbx-btn', () => {
            this.session.loadModelData(sp.model);
            if (this.objNameInp) { this.objNameInp.value = sp.name; this.objNameInp.dataset.autoSynced = '0'; }
            this.rebuildViewportMeshes();
            this.refresh();
          });
          loadB.textContent = `${sp.name} (${sp.footprint.w}×${sp.footprint.h}m)`;
          loadB.style.textAlign = 'left';
          const rmB = button(row, 'ab-sbx-filter', () => {
            deleteCustomObject(sp.id);
            this.refresh();
          });
          rmB.textContent = '×';
        }
      }
    }

    const p = this.session.selectedPart;
    if (p && this._numInputs) {
      for (const field of ['pos', 'rot', 'scale']) {
        for (let ax = 0; ax < 3; ax++) {
          this._numInputs[field][ax].value = String(p[field]?.[ax] ?? 0);
        }
      }
      if (this.presetRow) this.presetRow.style.display = p.type === 'lathe' || p.type === 'extrude' ? '' : 'none';
      if (this.presetSel) this.presetSel.value = p.preset ?? 'urn';
      for (const [k, lbl, inp, sp] of this._modSliders ?? []) {
        const v = Number(p[k] ?? 0);
        inp.value = String(v);
        sp.textContent = `${lbl}: ${v.toFixed(2)}`;
      }
      if (this.mirrorBtn) {
        this.mirrorBtn.textContent = `MIRROR X: ${p.mirrorX ? 'ON' : 'OFF'}`;
        this.mirrorBtn.classList.toggle('on', !!p.mirrorX);
      }
      for (const [mid, b] of this._sculptBtns ?? []) {
        b.classList.toggle('on', this.session.toolMode === 'sculpt' && this.session.sculptMode === mid);
      }
      if (this.matSel) this.matSel.value = p.matKind ?? 'stone';
      if (this.colInp) this.colInp.value = p.color ?? '#64748b';
      for (const [k, lbl, inp, sp] of this._matSliders ?? []) {
        const v = Number(p[k] ?? 0);
        inp.value = String(v);
        sp.textContent = `${lbl}: ${v.toFixed(2)}`;
      }
      if (this.animSel) this.animSel.value = p.anim ?? 'none';
    }

    if (this.objCatSel) this.objCatSel.value = this.session.model.category ?? 'custom_3d';
    if (this.colModeSel) this.colModeSel.value = this.session.model.collisionMode ?? 'auto_obb';
    if (this.lightBtn) {
      this.lightBtn.textContent = `LIGHT: ${this.session.model.lightEnabled ? 'ON' : 'OFF'}`;
      this.lightBtn.classList.toggle('on', !!this.session.model.lightEnabled);
    }
    if (this.lightColInp) this.lightColInp.value = this.session.model.lightColor ?? '#38bdf8';

    const b = computeModelBounds(this.session.model);
    if (this.statusEl) this.statusEl.textContent = this.session.lastStatus;
    if (this.metricsEl) {
      this.metricsEl.textContent = `Parts: ${this.session.model.parts.length} · Footprint: ${b.w.toFixed(1)}×${b.h.toFixed(1)}×${b.d.toFixed(1)} m`;
    }
  }

  dispose() {
    globalThis.removeEventListener?.('keydown', this._onKey);
    this._disposeViewport();
    this.root?.remove?.();
  }
}
