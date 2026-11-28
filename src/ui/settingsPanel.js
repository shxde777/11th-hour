import { CONFIG } from '../core/config.js';
import { fpsCapOn, qualityLabel } from '../render/autoQuality.js';
import { shakeLabel } from '../game/save.js';
import { button, el } from './dom.js';

// Settings & Save panel (pause menu -> SETTINGS & SAVE, and title screen -> SETTINGS; ADR-067/179).
// Controls live audio volumes (music / sfx / mute), quality & 60 fps cap, screen shake strength,
// keybind shortcut, and unified versioned JSON save backup / restore / two-step wipe.

const RESET_CONFIRM = 3;
const SHAKE_CYCLE = [1, 0.5, 0];

const pct = (v) => `${Math.round(Math.min(1, Math.max(0, Number(v) || 0)) * 100)}%`;

export class SettingsPanel {
  constructor(game, parent) {
    this.game = game;
    this.on = false;
    this.rows = [];
    this.ioOn = false;
    this._resetArmed = 0;
    this._msg = '';
    this._msgWarn = false;

    this.root = el('div', 'ab-settings', null, parent);
    this.root.addEventListener?.('click', (e) => {
      if (e?.target === this.root) this.close();
    });

    const panel = el('div', 'ab-settings-panel ab-panel', null, this.root);
    el('div', 'ab-pause-title', 'SETTINGS & SAVE', panel);

    this.list = el('div', 'ab-remap-list ab-settings-list', null, panel);
    this._buildRows();

    const saveFoot = el('div', 'ab-remap-foot ab-settings-save', null, panel);
    this.btnExport = button(saveFoot, '', () => this.exportSave());
    this.btnExport.dataset.settingAction = 'export';
    this.btnExport.textContent = 'EXPORT SAVE';

    this.btnImport = button(saveFoot, '', () => this._toggleImport());
    this.btnImport.dataset.settingAction = 'import';
    this.btnImport.textContent = 'IMPORT SAVE';

    this.btnReset = button(saveFoot, '', () => this._resetSave());
    this.btnReset.dataset.settingAction = 'reset';
    this.btnReset.textContent = 'RESET SAVE';

    this.ioWrap = el('div', 'ab-settings-tray', null, panel);
    this.ioArea = el('textarea', 'ab-settings-io', null, this.ioWrap);
    this.ioArea.placeholder = 'Paste exported 11th-hour.save JSON here…';
    const ioBar = el('div', 'ab-remap-foot ab-settings-iobar', null, this.ioWrap);
    this.btnApplyImport = button(ioBar, 'primary', () => this.importJson(this.ioArea.value));
    this.btnApplyImport.dataset.settingAction = 'apply-import';
    this.btnApplyImport.textContent = 'APPLY IMPORT';

    this.btnChooseFile = button(ioBar, '', () => this.fileInput?.click?.());
    this.btnChooseFile.dataset.settingAction = 'choose-file';
    this.btnChooseFile.textContent = 'LOAD FILE';

    this.fileInput = el('input', 'ab-settings-file', null, ioBar);
    this.fileInput.type = 'file';
    this.fileInput.accept = '.json,application/json';
    this.fileInput.style.display = 'none';
    this.fileInput.addEventListener?.('change', (e) => this._onFile(e));

    this.hint = el('div', 'ab-remap-hint', '', panel);
    const foot = el('div', 'ab-remap-foot', null, panel);
    this.btnBack = button(foot, 'primary', () => this.close());
    this.btnBack.textContent = 'BACK';

    if (typeof addEventListener === 'function') {
      addEventListener('keydown', (e) => this._guard(() => this._onKey(e)), true);
    }
    this.refresh();
  }

  _buildRows() {
    const addRow = (id, label, onClick, cls = '') => {
      const btn = button(this.list, `ab-remap-row${cls ? ` ${cls}` : ''}`, () => {
        this._disarmReset();
        onClick();
        this.refresh();
      });
      btn.dataset.setting = id;
      el('span', 'n', label, btn);
      const v = el('span', 'v', '', btn);
      this.rows.push({ id, btn, v });
    };

    addRow('sound', 'SOUND', () => this.game.flow?.toggleMute?.());
    addRow('musicVol', 'MUSIC VOLUME', () => this._cycleVol('musicVol'));
    addRow('sfxVol', 'SFX VOLUME', () => this._cycleVol('sfxVol'));
    addRow('quality', 'GRAPHICS QUALITY', () => this.game.flow?.cycleQuality?.());
    addRow('fpsCap', `${CONFIG.fpsCap?.fps ?? 60} FPS CAP`, () => this.game.flow?.toggleFpsCap?.());
    addRow('shakeScale', 'SCREEN SHAKE', () => this._cycleShake());
    addRow('showFps', 'SHOW FPS [F3]', () => this.game.flow?.toggleShowFps?.());
    addRow('controls', 'CONTROLS & KEYBINDS', () => {
      this.close();
      this.game.hud?.remapUi?.open?.();
    }, 'ab-nontouch');
  }

  /** Buttons walkable by gamepad navigation in visible order. */
  get navButtons() {
    const touch = !!this.game.touch?.active;
    const rowBtns = this.rows
      .filter((r) => touch || !r.btn.classList?.contains('ab-nontouch'))
      .map((r) => r.btn);
    return [
      ...rowBtns,
      this.btnExport,
      this.btnImport,
      ...(this.ioOn ? [this.btnApplyImport, this.btnChooseFile] : []),
      this.btnReset,
      this.btnBack,
    ].filter(Boolean);
  }

  open() {
    this.ioOn = false;
    this._resetArmed = 0;
    this._msg = '';
    this._msgWarn = false;
    this.on = true;
    this.root.classList.add('on');
    this.game.hud?.pauseUi?.root?.classList?.add('settings');
    this.refresh();
  }

  close() {
    if (!this.on) return;
    this.on = false;
    this._resetArmed = 0;
    this.root.classList.remove('on');
    this.game.hud?.pauseUi?.root?.classList?.remove('settings');
    this.game.hud?.pauseUi?.refresh?.();
  }

  /** Adjust a stepped row (used by gamepad Left/Right & keyboard arrows). Returns true if handled. */
  stepValue(idOrBtn, dir) {
    const step = dir < 0 ? -1 : dir > 0 ? 1 : 0;
    if (!step) return false;
    const id = typeof idOrBtn === 'string' ? idOrBtn : idOrBtn?.dataset?.setting;
    if (!id) return false;
    const g = this.game;
    this._disarmReset();
    if (id === 'musicVol') {
      const cur = Math.round((g.audio?.musicVol ?? g.settings?.musicVol ?? 1) * 10);
      const next = Math.min(10, Math.max(0, cur + step)) / 10;
      g.flow?.setMusicVolume?.(next);
      this.refresh();
      return true;
    }
    if (id === 'sfxVol') {
      const cur = Math.round((g.audio?.sfxVol ?? g.settings?.sfxVol ?? 1) * 10);
      const next = Math.min(10, Math.max(0, cur + step)) / 10;
      g.flow?.setSfxVolume?.(next);
      this.refresh();
      return true;
    }
    if (id === 'shakeScale') {
      const cur = g.cameraRig?.shakeScale ?? g.settings?.shakeScale ?? 1;
      let idx = SHAKE_CYCLE.findIndex((x) => Math.abs(x - cur) < 0.05);
      if (idx < 0) idx = 0;
      const next = SHAKE_CYCLE[(idx + (step > 0 ? -1 : 1) + SHAKE_CYCLE.length) % SHAKE_CYCLE.length];
      g.flow?.setShakeScale?.(next);
      this.refresh();
      return true;
    }
    if (id === 'sound') {
      g.flow?.toggleMute?.();
      this.refresh();
      return true;
    }
    if (id === 'quality') {
      g.flow?.cycleQuality?.();
      this.refresh();
      return true;
    }
    if (id === 'fpsCap') {
      g.flow?.toggleFpsCap?.();
      this.refresh();
      return true;
    }
    if (id === 'showFps') {
      g.flow?.toggleShowFps?.();
      this.refresh();
      return true;
    }
    return false;
  }

  _cycleVol(key) {
    const g = this.game;
    const cur = key === 'musicVol' ? (g.audio?.musicVol ?? g.settings?.musicVol ?? 1) : (g.audio?.sfxVol ?? g.settings?.sfxVol ?? 1);
    const step10 = Math.round(cur * 10);
    const next = (step10 <= 0 ? 10 : step10 - 1) / 10;
    if (key === 'musicVol') g.flow?.setMusicVolume?.(next);
    else g.flow?.setSfxVolume?.(next);
  }

  _cycleShake() {
    const g = this.game;
    const cur = g.cameraRig?.shakeScale ?? g.settings?.shakeScale ?? 1;
    const idx = SHAKE_CYCLE.findIndex((x) => Math.abs(x - cur) < 0.05);
    const next = SHAKE_CYCLE[((idx < 0 ? 0 : idx) + 1) % SHAKE_CYCLE.length];
    g.flow?.setShakeScale?.(next);
  }

  exportSave() {
    this._disarmReset();
    const bundle = this.game.save?.exportSave?.() ?? null;
    if (!bundle) {
      this._setMsg('Save storage unavailable', true);
      return null;
    }
    const json = JSON.stringify(bundle, null, 2);
    this.ioOn = true;
    this.ioArea.value = json;
    this._downloadBackup(json);
    this._copyBackup(json);
    this._setMsg('Save bundle ready below (downloaded / copied where permitted).');
    this.refresh();
    return json;
  }

  importJson(raw) {
    this._disarmReset();
    const sv = this.game.save;
    if (!sv?.importSave) {
      this._setMsg('Save store unavailable', true);
      return { ok: false };
    }
    const res = sv.importSave(String(raw ?? '').trim());
    if (!res.ok) {
      this._setMsg(`Import failed (${res.reason ?? 'invalid json'}). Existing save kept.`, true);
      this.refresh();
      return res;
    }
    this.game.applySavedState?.();
    this._setMsg(`Imported ${res.sections.length} save section${res.sections.length === 1 ? '' : 's'}.`);
    this.refresh();
    return res;
  }

  _toggleImport() {
    this._disarmReset();
    this.ioOn = !this.ioOn;
    if (this.ioOn) {
      this._setMsg('Paste JSON or pick a backup .json file, then press APPLY IMPORT.');
    } else {
      this._setMsg('');
    }
    this.refresh();
  }

  _onFile(e) {
    const file = e?.target?.files?.[0];
    if (!file || typeof file.text !== 'function') return;
    file.text().then((txt) => {
      this.ioOn = true;
      this.ioArea.value = txt;
      this.importJson(txt);
    }).catch(() => {
      this._setMsg('Could not read selected file.', true);
      this.refresh();
    });
  }

  _resetSave() {
    const now = Number(globalThis.performance?.now?.() ?? Date.now()) / 1000;
    if (this._resetArmed > 0 && now - this._resetArmed <= RESET_CONFIRM) {
      this._resetArmed = 0;
      this.game.save?.clearAll?.('all');
      this.game.applySavedState?.();
      this.ioArea.value = '';
      this._setMsg('All saved progress and settings reset to defaults.');
      this.refresh();
      return;
    }
    this._resetArmed = now;
    this._setMsg('Press RESET SAVE again within 3s to erase all progress & settings.', true);
    this.refresh();
  }

  _disarmReset() {
    if (!this._resetArmed) return;
    this._resetArmed = 0;
  }

  _setMsg(text, warn = false) {
    this._msg = text;
    this._msgWarn = !!warn;
  }

  _downloadBackup(json) {
    try {
      const doc = globalThis.document;
      if (typeof Blob !== 'function' || typeof URL?.createObjectURL !== 'function' || !doc?.createElement) return;
      const blob = new Blob([json], { type: 'application/json' });
      const href = URL.createObjectURL(blob);
      const a = doc.createElement('a');
      a.href = href;
      a.download = `11th-hour-save-${new Date().toISOString().slice(0, 10)}.json`;
      a.click?.();
      URL.revokeObjectURL?.(href);
    } catch {
      /* headless or blocked download */
    }
  }

  _copyBackup(json) {
    try {
      globalThis.navigator?.clipboard?.writeText?.(json)?.catch?.(() => {});
    } catch {
      /* clipboard optional */
    }
  }

  refresh() {
    const g = this.game;
    const muted = !!(g.audio?.muted ?? g.settings?.muted);
    const mVol = g.audio?.musicVol ?? g.settings?.musicVol ?? 1;
    const sVol = g.audio?.sfxVol ?? g.settings?.sfxVol ?? 1;
    const q = qualityLabel(g.settings, g.autoQ, CONFIG.quality);
    const cap = fpsCapOn(g);
    const shake = g.cameraRig?.shakeScale ?? g.settings?.shakeScale ?? 1;
    const fpsOn = !!g.settings?.showFps;

    const vals = {
      sound: muted ? 'MUTED' : 'ON',
      musicVol: `< ${pct(mVol)} >`,
      sfxVol: `< ${pct(sVol)} >`,
      quality: q,
      fpsCap: cap ? 'ON' : 'OFF',
      shakeScale: `< ${shakeLabel(shake)} >`,
      showFps: fpsOn ? 'ON' : 'OFF',
      controls: 'REMAP >',
    };
    for (const r of this.rows) {
      if (r.id === 'controls') {
        r.btn.style.display = g.hud?.remapUi ? '' : 'none';
      }
      r.v.textContent = vals[r.id] ?? '';
    }

    const armed = this._resetArmed > 0 && (Number(globalThis.performance?.now?.() ?? Date.now()) / 1000 - this._resetArmed) <= RESET_CONFIRM;
    if (!armed) this._resetArmed = 0;
    this.btnReset.classList.toggle('confirm', armed);
    this.btnReset.textContent = armed ? 'SURE? RESET ALL' : 'RESET SAVE';

    this.ioWrap.classList.toggle('on', !!this.ioOn);
    this.hint.textContent = this._msg || 'Adjust audio, visuals, screen shake, or back up your save.';
    this.hint.classList.toggle('warn', !!this._msg && this._msgWarn);
  }

  _onKey(e) {
    if (!this.on) return;
    const code = e?.code;
    if (code === 'Escape') {
      e.preventDefault?.();
      e.stopImmediatePropagation?.();
      e.stopPropagation?.();
      this.close();
      return;
    }
    const tag = e?.target?.tagName;
    if (tag === 'TEXTAREA' || tag === 'INPUT') return;
    if (code === 'ArrowLeft' || code === 'ArrowRight') {
      const active = globalThis.document?.activeElement;
      const row = this.rows.find((r) => r.btn === active);
      if (row && this.stepValue(row.id, code === 'ArrowRight' ? 1 : -1)) {
        e.preventDefault?.();
        e.stopImmediatePropagation?.();
        e.stopPropagation?.();
      }
    }
  }

  _guard(fn) {
    try {
      fn();
    } catch (err) {
      console.error('[hud] settings panel failed', err);
    }
  }
}
