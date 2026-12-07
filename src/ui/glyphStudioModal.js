import {
  GLYPH_MATERIAL_IDS,
  GLYPH_MATERIALS,
  convertImageToGlyphAsset,
  convertPixelsToGlyphAsset,
  eraseGlyphCell,
  exportOptimizedAssetCode,
  paintGlyphCell,
  parseGlyphAsset,
  parseObjToGlyphAsset,
  serializeGlyphAsset,
} from '../render/glyphStudio.js';
import { FONT_STACK } from '../render/glyphs.js';
import { buildGlyphStudioPresets } from '../world/cinemaAssets.js';
import { buildCypressTree } from '../world/cinemaArena.js';
import { button, el } from './dom.js';

const BRUSH_GLYPHS = ['@', '#', '*', '^', '/', '\\', '|', 'o', '.', '~'];
const BRUSH_SWATCHES = [
  ['Moss Green', [0.16, 0.36, 0.18], '#2d7a3c', 'foliage'],
  ['Silver Foliage', [0.34, 0.48, 0.50], '#7bb4bc', 'foliage'],
  ['Dark Bark', [0.24, 0.17, 0.12], '#6d4b36', 'bark'],
  ['Ancient Stone', [0.38, 0.43, 0.46], '#7a8a92', 'stone'],
  ['Runic Cyan', [0.38, 0.84, 1.0], '#5ce1ff', 'crystal'],
  ['Ember Gold', [0.96, 0.62, 0.24], '#ff9c3d', 'crystal'],
];
const VIEW_MODES = [
  ['ascii', 'ASCII + LIGHT'],
  ['normals', 'NORMAL MAP'],
  ['depth', 'DEPTH BUFFER'],
  ['wind', 'WIND + FOOTPRINT'],
];

function cloneAsset(a) {
  return JSON.parse(JSON.stringify(a));
}

/**
 * Phase 2 — 11th Hour Glyph Studio (`KeyU`, isolated inside Cinema Grove `?level=cinema`).
 * Supports preset library, PNG / 3D .OBJ / JSON import, manual glyph painting,
 * normal/depth/wind/lighting previews, live spawning in Cinema Grove, and asset export.
 */
export class GlyphStudioModal {
  constructor(game, parent) {
    this.game = game;
    this.on = false;
    this.presets = [];
    this.activeAsset = null;
    this.viewMode = 'ascii';
    this.moonAzimuthDeg = -35;
    this.brushChar = '@';
    this.brushColor = BRUSH_SWATCHES[0][1];
    this.brushMaterial = 'foliage';
    this.brushLayer = 0;
    this.eraseMode = false;
    this.mirrorPaint = false;
    this.gridCols = 28;
    this.gridRows = 32;
    this.materialOverride = 'auto';
    this._painting = false;
    this._lastSourceRgba = null;
    this._animHandle = 0;

    this.launchBtn = button(parent, 'ab-gs-launch ab-play', () => {
      this.toggle();
      this.launchBtn.blur?.();
    });
    this.launchBtn.textContent = 'GLYPH STUDIO [U]';
    this.launchBtn.dataset.studioAction = 'openGlyphStudio';

    this.modal = el('div', 'ab-gs-modal', null, parent);
    this._buildHeader();
    const grid = el('div', 'ab-gs-grid', null, this.modal);
    this.leftCol = el('div', 'ab-gs-col', null, grid);
    this.stageCol = el('div', 'ab-gs-stage', null, grid);
    this.rightCol = el('div', 'ab-gs-col', null, grid);

    this._buildLeft();
    this._buildCenter();
    this._buildRight();
    this._ensurePresets();

    this._onKey = (e) => {
      if (e.repeat) return;
      if (e.code === 'Escape' && this.on) {
        e.preventDefault();
        this.close();
        return;
      }
      if (e.code !== 'KeyU' || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const st = this.game?.state;
      if (st === 'title' || st === 'paused' || st === 'dead') return;
      e.preventDefault();
      this.toggle();
    };
    globalThis.addEventListener?.('keydown', this._onKey);
  }

  _ensurePresets() {
    if (this.presets.length) return;
    this.presets = buildGlyphStudioPresets(buildCypressTree);
    this._presetGrid.innerHTML = '';
    this._presetButtons = [];
    for (const p of this.presets) {
      const b = button(this._presetGrid, 'ab-sbx-btn', () => {
        this.loadAsset(cloneAsset(p));
        b.blur?.();
      });
      b.textContent = p.name;
      b.dataset.glyphPreset = p.id;
      this._presetButtons.push([p.id, b]);
    }
    if (this.presets[0]) this.loadAsset(cloneAsset(this.presets[0]));
  }

  _buildHeader() {
    const head = el('div', 'ab-gs-head', null, this.modal);
    el('span', 't', '11TH HOUR · GLYPH STUDIO (PHASE 2 ASSET PIPELINE)', head);
    const closeBtn = button(head, 'ab-sbx-close', () => this.close());
    closeBtn.textContent = 'CLOSE [U]';
    closeBtn.dataset.glyphStudio = 'close';
  }

  _buildLeft() {
    el('div', 'ab-sbx-stitle', 'ENVIRONMENT ARCHETYPES', this.leftCol);
    this._presetGrid = el('div', 'ab-sbx-grid cols2', null, this.leftCol);

    el('div', 'ab-sbx-stitle', 'IMPORT & CONVERSION', this.leftCol);
    const impGrid = el('div', 'ab-sbx-grid cols2', null, this.leftCol);

    const pngInput = el('input', '', null, null);
    pngInput.type = 'file';
    pngInput.accept = 'image/png,image/webp,image/jpeg';
    pngInput.style.display = 'none';
    pngInput.addEventListener('change', () => {
      const f = pngInput.files?.[0];
      if (!f) return;
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => {
        const asset = convertImageToGlyphAsset(img, {
          id: f.name.replace(/\.[^.]+$/, ''),
          name: f.name.replace(/\.[^.]+$/, ''),
          width: this.gridCols,
          height: this.gridRows,
          material: this.materialOverride,
        });
        this.loadAsset(asset);
        URL.revokeObjectURL(url);
      };
      img.src = url;
      pngInput.value = '';
    });
    this.leftCol.appendChild(pngInput);

    const pngBtn = button(impGrid, 'ab-sbx-btn', () => pngInput.click());
    pngBtn.textContent = 'IMPORT PNG';
    pngBtn.dataset.glyphStudio = 'importPng';

    const objInput = el('input', '', null, null);
    objInput.type = 'file';
    objInput.accept = '.obj,text/plain';
    objInput.style.display = 'none';
    objInput.addEventListener('change', async () => {
      const f = objInput.files?.[0];
      if (!f) return;
      const text = await f.text();
      const asset = parseObjToGlyphAsset(text, {
        id: f.name.replace(/\.[^.]+$/, ''),
        name: f.name.replace(/\.[^.]+$/, ''),
        width: this.gridCols,
        height: this.gridRows,
        material: this.materialOverride,
      });
      this.loadAsset(asset);
      objInput.value = '';
    });
    this.leftCol.appendChild(objInput);

    const objBtn = button(impGrid, 'ab-sbx-btn', () => objInput.click());
    objBtn.textContent = 'IMPORT .OBJ';
    objBtn.dataset.glyphStudio = 'importObj';

    const jsonInput = el('input', '', null, null);
    jsonInput.type = 'file';
    jsonInput.accept = '.json,application/json';
    jsonInput.style.display = 'none';
    jsonInput.addEventListener('change', async () => {
      const f = jsonInput.files?.[0];
      if (!f) return;
      try {
        const asset = parseGlyphAsset(await f.text());
        this.loadAsset(asset);
      } catch (err) {
        this.exportBox.value = `Import error: ${err.message}`;
      }
      jsonInput.value = '';
    });
    this.leftCol.appendChild(jsonInput);

    const jsonBtn = button(impGrid, 'ab-sbx-btn', () => jsonInput.click());
    jsonBtn.textContent = 'IMPORT JSON';
    jsonBtn.dataset.glyphStudio = 'importJson';

    const demoSpriteBtn = button(impGrid, 'ab-sbx-btn', () => this._generateSamplePngAsset());
    demoSpriteBtn.textContent = 'DEMO PNG->GLYPH';
    demoSpriteBtn.dataset.glyphStudio = 'demoPng';

    el('div', 'ab-sbx-sub', 'MATERIAL SYMBOL SET', this.leftCol);
    const matRow = el('div', 'ab-sbx-grid cols3', null, this.leftCol);
    this._matBtns = [];
    for (const mid of GLYPH_MATERIAL_IDS) {
      const b = button(matRow, 'ab-sbx-btn', () => {
        this.materialOverride = mid;
        if (this.activeAsset) {
          for (const c of this.activeAsset.cells) {
            if (mid !== 'auto') c.material = mid;
          }
          this.activeAsset.defaultMaterial = mid;
          this._renderPreview();
        }
        this._syncControls();
      });
      b.textContent = mid.toUpperCase();
      b.dataset.glyphMat = mid;
      this._matBtns.push([mid, b]);
    }

    el('div', 'ab-sbx-sub', 'WIND & COLLISION FOOTPRINT', this.leftCol);
    const windRow = el('div', 'ab-gs-range', null, this.leftCol);
    el('span', '', 'WIND SWAY', windRow);
    this.windSlider = el('input', '', null, windRow);
    this.windSlider.type = 'range';
    this.windSlider.min = '0';
    this.windSlider.max = '2.0';
    this.windSlider.step = '0.05';
    this.windSlider.addEventListener('input', () => {
      if (!this.activeAsset) return;
      const prev = Math.max(0.05, this.activeAsset.windResponse || 0.5);
      const next = parseFloat(this.windSlider.value);
      const scale = next / prev;
      this.activeAsset.windResponse = +next.toFixed(2);
      for (const c of this.activeAsset.cells) c.wind = +Math.min(1.5, (c.wind || 0) * scale).toFixed(3);
      this._renderPreview();
      this._syncMeta();
    });

    const colRow = el('div', 'ab-gs-range', null, this.leftCol);
    el('span', '', 'COLLIDER R (m)', colRow);
    this.colSlider = el('input', '', null, colRow);
    this.colSlider.type = 'range';
    this.colSlider.min = '0.2';
    this.colSlider.max = '2.4';
    this.colSlider.step = '0.05';
    this.colSlider.addEventListener('input', () => {
      if (!this.activeAsset) return;
      const r = +parseFloat(this.colSlider.value).toFixed(2);
      this.activeAsset.collisionRadius = r;
      this.activeAsset.footprint = [{ x: 0, z: 0, r }];
      this._renderPreview();
      this._syncMeta();
    });
  }

  _buildCenter() {
    const viewBar = el('div', 'ab-sbx-grid cols2', null, this.stageCol);
    viewBar.style.width = '100%';
    this._viewBtns = [];
    for (const [vid, label] of VIEW_MODES) {
      const b = button(viewBar, 'ab-sbx-btn', () => {
        this.viewMode = vid;
        this._syncControls();
        this._renderPreview();
      });
      b.textContent = label;
      b.dataset.glyphView = vid;
      this._viewBtns.push([vid, b]);
    }

    const lightRow = el('div', 'ab-gs-range', null, this.stageCol);
    lightRow.style.width = '100%';
    el('span', '', 'MOONLIGHT PREVIEW ANGLE', lightRow);
    this.moonSlider = el('input', '', null, lightRow);
    this.moonSlider.type = 'range';
    this.moonSlider.min = '-180';
    this.moonSlider.max = '180';
    this.moonSlider.value = String(this.moonAzimuthDeg);
    this.moonSlider.addEventListener('input', () => {
      this.moonAzimuthDeg = parseFloat(this.moonSlider.value) || 0;
      this._renderPreview();
    });

    this.canvas = el('canvas', 'ab-gs-canvas', null, this.stageCol);
    this.canvas.width = 420;
    this.canvas.height = 448;
    const paintAtEvent = (e) => {
      if (!this.activeAsset) return;
      const rect = this.canvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
      const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
      const gx = Math.floor(nx * this.activeAsset.width);
      const gy = Math.floor(ny * this.activeAsset.height);
      const mirrorX = this.activeAsset.width - 1 - gx;
      if (this.eraseMode) {
        eraseGlyphCell(this.activeAsset, gx, gy);
        if (this.mirrorPaint) eraseGlyphCell(this.activeAsset, mirrorX, gy);
      } else {
        const opts = {
          ch: this.brushChar,
          color: this.brushColor,
          material: this.brushMaterial,
          wind: this.brushMaterial === 'foliage' ? Math.max(0.25, 1 - gy / Math.max(1, this.activeAsset.height)) * (this.activeAsset.windResponse || 0.7) : 0.05,
          layer: this.brushLayer,
        };
        paintGlyphCell(this.activeAsset, gx, gy, opts);
        if (this.mirrorPaint && mirrorX !== gx) paintGlyphCell(this.activeAsset, mirrorX, gy, opts);
      }
      this._renderPreview();
      this._syncMeta();
    };
    this.canvas.addEventListener('mousedown', (e) => { this._painting = true; paintAtEvent(e); });
    this.canvas.addEventListener('mousemove', (e) => { if (this._painting) paintAtEvent(e); });
    globalThis.addEventListener?.('mouseup', () => { this._painting = false; });

    this.metaLabel = el('div', 'ab-sbx-sub', '', this.stageCol);
  }

  _buildRight() {
    el('div', 'ab-sbx-stitle', 'MANUAL GLYPH PAINTER', this.rightCol);
    const glyphGrid = el('div', 'ab-sbx-grid cols3', null, this.rightCol);
    this._glyphBtns = [];
    for (const ch of BRUSH_GLYPHS) {
      const b = button(glyphGrid, 'ab-sbx-btn', () => {
        this.eraseMode = false;
        this.brushChar = ch;
        this._syncControls();
      });
      b.textContent = ch;
      this._glyphBtns.push([ch, b]);
    }
    this.eraseBtn = button(glyphGrid, 'ab-sbx-btn warn', () => {
      this.eraseMode = !this.eraseMode;
      this._syncControls();
    });
    this.eraseBtn.textContent = 'ERASER';

    el('div', 'ab-sbx-sub', 'CELL COLOR SWATCH', this.rightCol);
    const swRow = el('div', '', null, this.rightCol);
    swRow.style.display = 'flex';
    swRow.style.gap = '6px';
    this._swatchBtns = [];
    for (const [label, col, hex, matId] of BRUSH_SWATCHES) {
      const b = el('button', 'ab-gs-swatch', null, swRow);
      b.type = 'button';
      b.title = label;
      b.style.background = hex;
      b.addEventListener('click', () => {
        this.eraseMode = false;
        this.brushColor = col;
        this.brushMaterial = matId;
        this._syncControls();
      });
      this._swatchBtns.push([col, b]);
    }

    const optRow = el('div', 'ab-sbx-grid cols2', null, this.rightCol);
    this.layerBtn = button(optRow, 'ab-sbx-btn', () => {
      this.brushLayer = this.brushLayer ? 0 : 1;
      this._syncControls();
    });
    this.mirrorBtn = button(optRow, 'ab-sbx-btn', () => {
      this.mirrorPaint = !this.mirrorPaint;
      this._syncControls();
    });

    el('div', 'ab-sbx-stitle', 'CINEMA GROVE DEPLOY & EXPORT', this.rightCol);
    const actGrid = el('div', 'ab-sbx-grid cols2', null, this.rightCol);
    const spawnBtn = button(actGrid, 'ab-sbx-btn', () => {
      if (!this.activeAsset) return;
      this.game?.spawnStudioAsset?.(cloneAsset(this.activeAsset));
      this._syncMeta();
      this.close();
    });
    spawnBtn.textContent = 'SPAWN IN CINEMA';
    spawnBtn.dataset.glyphStudio = 'spawn';

    const clearBtn = button(actGrid, 'ab-sbx-btn warn', () => {
      this.game?.clearStudioAssets?.();
      this._syncMeta();
    });
    clearBtn.textContent = 'CLEAR SPAWNED';
    clearBtn.dataset.glyphStudio = 'clearSpawned';

    const expJsonBtn = button(actGrid, 'ab-sbx-btn', () => {
      if (!this.activeAsset) return;
      const json = serializeGlyphAsset(this.activeAsset);
      this.exportBox.value = json;
      this._download(`${this.activeAsset.id}.glyph.json`, json);
    });
    expJsonBtn.textContent = 'EXPORT .JSON';
    expJsonBtn.dataset.glyphStudio = 'exportJson';

    const expJsBtn = button(actGrid, 'ab-sbx-btn', () => {
      if (!this.activeAsset) return;
      this.exportBox.value = exportOptimizedAssetCode(this.activeAsset);
    });
    expJsBtn.textContent = 'EXPORT .JS CODE';
    expJsBtn.dataset.glyphStudio = 'exportJs';

    this.exportBox = el('textarea', 'ab-gs-code', null, this.rightCol);
    this.exportBox.readOnly = true;
    this.exportBox.placeholder = 'Exported .glyph.json or ES module code appears here...';
  }

  _generateSamplePngAsset() {
    // Draw a synthetic procedural rune obelisk / crystal tree PNG in memory and run convertPixelsToGlyphAsset
    const w = 64, h = 64;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = (x - w * 0.5) / 14;
        const dy = (y - h * 0.45) / 22;
        const trunk = Math.abs(x - w * 0.5) < 4 && y > h * 0.55 && y < h * 0.94;
        const canopy = dx * dx + dy * dy < 1.0 && y < h * 0.68;
        const rune = Math.abs(x - w * 0.5) < 2 && y > 16 && y < 34 && (y % 4 === 0);
        if (!trunk && !canopy) continue;
        const i = (y * w + x) * 4;
        if (rune) {
          rgba[i] = 110; rgba[i + 1] = 230; rgba[i + 2] = 255; rgba[i + 3] = 255;
        } else if (canopy) {
          rgba[i] = 72; rgba[i + 1] = 172; rgba[i + 2] = 104; rgba[i + 3] = 245;
        } else {
          rgba[i] = 108; rgba[i + 1] = 82; rgba[i + 2] = 62; rgba[i + 3] = 255;
        }
      }
    }
    const asset = convertPixelsToGlyphAsset(rgba, w, h, {
      id: 'demo_png_runetree',
      name: 'PNG Runic Willow',
      width: this.gridCols,
      height: this.gridRows,
      windResponse: 0.78,
      animateTips: true,
    });
    this.loadAsset(asset);
  }

  _download(filename, text) {
    try {
      const blob = new Blob([text], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 500);
    } catch { /* ignore headless download */ }
  }

  loadAsset(asset) {
    this.activeAsset = asset;
    if (this.windSlider) this.windSlider.value = String(asset.windResponse ?? 0.6);
    if (this.colSlider) this.colSlider.value = String(asset.collisionRadius ?? 0.55);
    this._syncControls();
    this._syncMeta();
    this._renderPreview();
  }

  _syncMeta() {
    if (!this.activeAsset || !this.metaLabel) return;
    const a = this.activeAsset;
    const nPlaced = this.game?.world?.forest?.placedStudioCount?.() ?? 0;
    this.metaLabel.textContent =
      `${a.name.toUpperCase()} · ${a.cells.length} CELLS (${a.width}×${a.height}) · COLLIDER R ${a.collisionRadius}m · WIND ${a.windResponse}× · PLACED ${nPlaced}`;
  }

  _syncControls() {
    for (const [id, b] of this._presetButtons ?? []) b.classList.toggle('on', id === this.activeAsset?.id);
    for (const [id, b] of this._viewBtns ?? []) b.classList.toggle('on', id === this.viewMode);
    for (const [id, b] of this._matBtns ?? []) b.classList.toggle('on', id === this.materialOverride);
    for (const [ch, b] of this._glyphBtns ?? []) b.classList.toggle('on', !this.eraseMode && ch === this.brushChar);
    this.eraseBtn?.classList.toggle('on', this.eraseMode);
    for (const [col, b] of this._swatchBtns ?? []) b.classList.toggle('on', !this.eraseMode && col === this.brushColor);
    if (this.layerBtn) {
      this.layerBtn.textContent = this.brushLayer ? 'LAYER: SHIMMER' : 'LAYER: WIND/BASE';
      this.layerBtn.classList.toggle('on', !!this.brushLayer);
    }
    if (this.mirrorBtn) {
      this.mirrorBtn.textContent = `MIRROR X: ${this.mirrorPaint ? 'ON' : 'OFF'}`;
      this.mirrorBtn.classList.toggle('on', this.mirrorPaint);
    }
  }

  _renderPreview() {
    const a = this.activeAsset;
    if (!a || !this.canvas) return;
    const ctx = this.canvas.getContext('2d');
    const W = this.canvas.width, H = this.canvas.height;
    ctx.fillStyle = '#04070b';
    ctx.fillRect(0, 0, W, H);

    const cw = W / a.width;
    const ch = H / a.height;
    const rad = (this.moonAzimuthDeg * Math.PI) / 180;
    const mx = Math.sin(rad), my = 0.65, mz = Math.cos(rad);
    const ml = Math.hypot(mx, my, mz) || 1;
    const lx = mx / ml, ly = my / ml, lz = mz / ml;
    const pulse = 0.85 + 0.15 * Math.sin(performance.now() * 0.005);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.max(8, Math.floor(ch * 0.92))}px ${FONT_STACK}`;

    for (const cell of a.cells) {
      const px = (cell.x + 0.5) * cw;
      const py = (cell.y + 0.5) * ch;
      if (this.viewMode === 'normals') {
        const n = cell.normal ?? [0, 0.35, 0.94];
        ctx.fillStyle = `rgb(${Math.round((n[0] * 0.5 + 0.5) * 255)}, ${Math.round((n[1] * 0.5 + 0.5) * 255)}, ${Math.round((n[2] * 0.5 + 0.5) * 255)})`;
        ctx.fillRect(cell.x * cw, cell.y * ch, cw - 0.5, ch - 0.5);
        continue;
      }
      if (this.viewMode === 'depth') {
        const v = Math.round((cell.depth ?? 0.5) * 255);
        ctx.fillStyle = `rgb(${v}, ${Math.min(255, v + 18)}, ${Math.min(255, v + 32)})`;
        ctx.fillRect(cell.x * cw, cell.y * ch, cw - 0.5, ch - 0.5);
        continue;
      }
      if (this.viewMode === 'wind') {
        const w = Math.min(1, cell.wind ?? 0);
        ctx.fillStyle = `rgba(${Math.round(w * 255)}, ${Math.round(90 + w * 140)}, ${Math.round(255 - w * 180)}, 0.85)`;
        ctx.fillRect(cell.x * cw, cell.y * ch, cw - 0.5, ch - 0.5);
      }

      const n = cell.normal ?? [0, 0.35, 0.94];
      const ndl = Math.max(0.18, (n[0] * lx + n[1] * ly + n[2] * lz + 0.35) / 1.35);
      const gain = cell.layer ? 1.4 * pulse : 1.0;
      const [r, g, b] = cell.color ?? [0.4, 0.5, 0.45];
      const sr = Math.min(255, Math.round(Math.pow(r * ndl * gain, 0.45) * 255));
      const sg = Math.min(255, Math.round(Math.pow(g * ndl * gain, 0.45) * 255));
      const sb = Math.min(255, Math.round(Math.pow(b * ndl * gain, 0.45) * 255));
      ctx.fillStyle = `rgb(${sr}, ${sg}, ${sb})`;
      ctx.fillText(cell.ch, px, py);
    }

    if (this.viewMode === 'wind') {
      ctx.strokeStyle = 'rgba(255, 186, 82, 0.85)';
      ctx.lineWidth = 2;
      const radPx = Math.max(10, (a.collisionRadius / Math.max(1, a.worldWidth)) * W);
      ctx.beginPath();
      ctx.ellipse(W * 0.5, H * 0.92, radPx, radPx * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  toggle(force) {
    const next = force === undefined ? !this.on : !!force;
    if (next === this.on) return this.on;
    this.on = next;
    this.modal.classList.toggle('on', next);
    this.launchBtn.classList.toggle('on', next);
    if (this.game?.input) this.game.input.enabled = !next;
    if (next) {
      this._ensurePresets();
      this._syncControls();
      this._syncMeta();
      this._renderPreview();
    }
    return next;
  }

  open() { return this.toggle(true); }
  close() { return this.toggle(false); }

  dispose() {
    globalThis.removeEventListener?.('keydown', this._onKey);
    if (this.game?.input) this.game.input.enabled = true;
    this.launchBtn?.remove?.();
    this.modal?.remove?.();
  }
}
