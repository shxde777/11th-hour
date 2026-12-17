import { CONFIG } from '../core/config.js';
import { formatCreditsText } from '../game/credits.js';
import { fpsCapOn, qualityLabel } from '../render/autoQuality.js';
import { introTrackLabel, shakeLabel } from '../game/save.js';
import { button, el } from './dom.js';

// Settings & Save panel (pause menu -> SETTINGS & SAVE, and title screen -> SETTINGS; ADR-067/179).
// Controls live audio volumes (music / sfx / mute), quality & 60 fps cap, screen shake strength,
// keybind shortcut, and unified versioned JSON save backup / restore / two-step wipe.

const RESET_CONFIRM = 3;
const SHAKE_CYCLE = [1, 0.5, 0];

const pct = (v) => `${Math.round(Math.min(2, Math.max(0, Number(v) || 0)) * 100)}%`;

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
    el('div', 'ab-pause-title', 'SETTINGS', panel);

    this.tab = 'basic';
    const tabs = el('div', 'ab-remap-tabs ab-settings-tabs', null, panel);
    this.tabBasicBtn = button(tabs, '', () => this.setTab('basic'));
    this.tabBasicBtn.dataset.settingsTab = 'basic';
    this.tabBasicBtn.textContent = 'ESSENTIALS';
    this.tabGameplayBtn = button(tabs, '', () => this.setTab('gameplay'));
    this.tabGameplayBtn.dataset.settingsTab = 'gameplay';
    this.tabGameplayBtn.textContent = 'GAMEPLAY';
    this.tabSaveBtn = button(tabs, '', () => this.setTab('save'));
    this.tabSaveBtn.dataset.settingsTab = 'save';
    this.tabSaveBtn.textContent = 'SAVE & INFO';

    this.list = el('div', 'ab-remap-list ab-settings-list', null, panel);
    this.basicPane = el('div', 'ab-settings-pane on', null, this.list);
    this.gameplayPane = el('div', 'ab-settings-pane', null, this.list);
    this._buildRows();

    this.savePane = el('div', 'ab-settings-pane ab-settings-savepane', null, panel);
    const saveFoot = el('div', 'ab-remap-foot ab-settings-save', null, this.savePane);
    this.btnExport = button(saveFoot, '', () => this.exportSave());
    this.btnExport.dataset.settingAction = 'export';
    this.btnExport.textContent = 'EXPORT SAVE';

    this.btnImport = button(saveFoot, '', () => this._toggleImport());
    this.btnImport.dataset.settingAction = 'import';
    this.btnImport.textContent = 'IMPORT SAVE';

    this.btnCredits = button(saveFoot, '', () => this._toggleCredits());
    this.btnCredits.dataset.settingAction = 'credits';
    this.btnCredits.textContent = 'CREDITS';

    this.btnReset = button(saveFoot, '', () => this._resetSave());
    this.btnReset.dataset.settingAction = 'reset';
    this.btnReset.textContent = 'RESET SAVE';

    this.creditsWrap = el('div', 'ab-settings-tray ab-credits-tray', null, this.savePane);
    this.creditsArea = el('pre', 'ab-credits-box', formatCreditsText(), this.creditsWrap);

    this.ioWrap = el('div', 'ab-settings-tray', null, this.savePane);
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
    this.setTab('basic');
  }

  _buildRows() {
    const addRow = (id, label, onClick, tab = 'basic', cls = '', steppers = false) => {
      const host = tab === 'gameplay' ? this.gameplayPane : this.basicPane;
      const btn = button(host, `ab-remap-row${cls ? ` ${cls}` : ''}`, () => {
        this._disarmReset();
        onClick();
        this.refresh();
      });
      btn.dataset.setting = id;
      el('span', 'n', label, btn);
      if (steppers) {
        const cfg = typeof steppers === 'object' ? steppers : {};
        const wrap = el('span', 'ab-vol-ctrl', null, btn);
        const dec = el('span', 'ab-vol-btn', cfg.decLabel ?? '−', wrap);
        dec.dataset.volStep = `${id}:-1`;
        dec.title = cfg.decTitle ?? 'Decrease volume';
        dec.addEventListener?.('click', (e) => {
          e?.stopPropagation?.();
          this.stepValue(id, -1);
        });
        const v = el('span', 'v', '', wrap);
        const inc = el('span', 'ab-vol-btn', cfg.incLabel ?? '+', wrap);
        inc.dataset.volStep = `${id}:1`;
        inc.title = cfg.incTitle ?? 'Increase volume';
        inc.addEventListener?.('click', (e) => {
          e?.stopPropagation?.();
          this.stepValue(id, 1);
        });
        this.rows.push({ id, btn, v, dec, inc, tab });
        return;
      }
      const v = el('span', 'v', '', btn);
      this.rows.push({ id, btn, v, tab });
    };

    // Tab 1: Essentials (clean, concise default screen; preserves [0]=sound, [1]=musicVol, [2]=sfxVol)
    addRow('sound', 'SOUND', () => this.game.flow?.toggleMute?.(), 'basic');
    addRow('musicVol', 'MUSIC VOLUME', () => this._cycleVol('musicVol', 1), 'basic', '', true);
    addRow('sfxVol', 'SFX VOLUME', () => this._cycleVol('sfxVol', 1), 'basic', '', true);
    addRow('inGameMusic', 'IN-GAME MUSIC', () => this.game.flow?.toggleInGameMusic?.(), 'basic');
    addRow('menuMusic', 'INTRO MUSIC (HOME/TEST)', () => this.game.flow?.toggleMenuMusic?.(), 'basic');
    addRow('introTrack', 'INTRO SONG', () => this.game.flow?.cycleIntroTrack?.(1), 'basic', '', {
      decLabel: '‹',
      incLabel: '›',
      decTitle: 'Previous intro song',
      incTitle: 'Next intro song',
    });
    addRow('quality', 'GRAPHICS QUALITY', () => this.game.flow?.cycleQuality?.(), 'basic');
    addRow('fpsCap', `${CONFIG.fpsCap?.fps ?? 60} FPS CAP`, () => this.game.flow?.toggleFpsCap?.(), 'basic');
    addRow('ecoMode', 'BATTERY ECO (30 FPS)', () => this.game.flow?.toggleEcoMode?.(), 'basic');
    addRow('shakeScale', 'SCREEN SHAKE', () => this._cycleShake(), 'basic');
    addRow('controls', 'CONTROLS & KEYBINDS', () => {
      this.close();
      this.game.hud?.remapUi?.open?.();
    }, 'basic', 'ab-nontouch');

    // Tab 2: Gameplay & Accessibility
    addRow('camera', 'CAMERA DISTANCE', () => this.game.prefs?.step?.('camera', 1), 'gameplay');
    addRow('hud', 'HUD SIZE', () => this.game.prefs?.step?.('hud', 1), 'gameplay');
    addRow('guard', 'GUARD INPUT', () => this.game.prefs?.step?.('guard', 1), 'gameplay');
    addRow('lock', 'LOCK-ON', () => this.game.prefs?.step?.('lock', 1), 'gameplay');
    addRow('sprint', 'SPRINT', () => this.game.prefs?.step?.('sprint', 1), 'gameplay');
    addRow('flash', 'FLASHES (ACCESSIBILITY)', () => this.game.prefs?.step?.('flash', 1), 'gameplay');
    addRow('tellLabels', 'TELL LABELS (COLOUR-BLIND)', () => this.game.prefs?.step?.('tellLabels', 1), 'gameplay');
    addRow('subtitles', 'SUBTITLES & CAPTIONS', () => this.game.prefs?.step?.('subtitles', 1), 'gameplay');
    addRow('deathblowCam', 'DEATHBLOW CAMERA', () => this.game.prefs?.step?.('deathblowCam', 1), 'gameplay');
    addRow('lockOnRing', 'LOCK-ON RETICLE RING', () => this.game.prefs?.step?.('lockOnRing', 1), 'gameplay');
    addRow('cinemaHud', 'MINIMAL EXPLORE HUD', () => this.game.prefs?.step?.('cinemaHud', 1), 'gameplay');
    addRow('reverb', 'REVERB', () => this._cycleReverb(), 'gameplay');
    addRow('showFps', 'SHOW FPS [F3]', () => this.game.flow?.toggleShowFps?.(), 'gameplay');
  }

  setTab(tab = 'basic') {
    this.tab = tab === 'gameplay' || tab === 'save' ? tab : 'basic';
    this.refresh();
  }

  /** Buttons walkable by gamepad navigation in visible order (starts with sound[0], musicVol[1] on default tab). */
  get navButtons() {
    const touch = !!this.game.touch?.active;
    const activeTab = this.tab || 'basic';
    if (activeTab === 'save') {
      return [
        this.btnExport,
        this.btnImport,
        ...(this.ioOn ? [this.btnApplyImport, this.btnChooseFile] : []),
        this.btnCredits,
        this.btnReset,
        this.tabBasicBtn,
        this.tabGameplayBtn,
        this.tabSaveBtn,
        this.btnBack,
      ].filter(Boolean);
    }
    const rowBtns = this.rows
      .filter((r) => r.tab === activeTab && (!touch || !r.btn.classList?.contains('ab-nontouch')))
      .map((r) => r.btn);
    return [...rowBtns, this.tabBasicBtn, this.tabGameplayBtn, this.tabSaveBtn, this.btnBack].filter(Boolean);
  }

  open(tab = 'basic') {
    this.ioOn = false;
    this.creditsOn = false;
    this._resetArmed = 0;
    this._msg = '';
    this._msgWarn = false;
    this.on = true;
    this.tab = tab === 'gameplay' || tab === 'save' ? tab : 'basic';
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
      const next = Math.min(20, Math.max(0, cur + step)) / 10;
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
    if (id === 'inGameMusic') {
      g.flow?.toggleInGameMusic?.();
      this.refresh();
      return true;
    }
    if (id === 'menuMusic') {
      g.flow?.toggleMenuMusic?.();
      this.refresh();
      return true;
    }
    if (id === 'introTrack') {
      g.flow?.cycleIntroTrack?.(step);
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
    if (id === 'ecoMode') {
      g.flow?.toggleEcoMode?.();
      this.refresh();
      return true;
    }
    if (id === 'showFps') {
      g.flow?.toggleShowFps?.();
      this.refresh();
      return true;
    }
    if (id === 'reverb') {
      this._cycleReverb(step);
      this.refresh();
      return true;
    }
    if (id === 'flash' || id === 'camera' || id === 'hud' || id === 'tellLabels' || id === 'subtitles' || id === 'guard' || id === 'lock' || id === 'sprint') {
      g.prefs?.step?.(id, step);
      this.refresh();
      return true;
    }
    return false;
  }

  _cycleReverb(dir = 1) {
    const modes = ['full', 'lite', 'off'];
    const a = this.game.audio;
    if (!a?.setReverb) return;
    const i = modes.indexOf(a.reverbMode);
    a.setReverb(modes[((i < 0 ? 0 : i) + (dir < 0 ? -1 : 1) + modes.length) % modes.length]);
  }

  _cycleVol(key, dir = 1) {
    const g = this.game;
    const isMusic = key === 'musicVol';
    const maxStep = isMusic ? 20 : 10;
    const cur = isMusic ? (g.audio?.musicVol ?? g.settings?.musicVol ?? 1) : (g.audio?.sfxVol ?? g.settings?.sfxVol ?? 1);
    const step10 = Math.round(cur * 10);
    const next = (dir < 0 ? (step10 <= 0 ? maxStep : step10 - 1) : (step10 >= maxStep ? 0 : step10 + 1)) / 10;
    if (isMusic) g.flow?.setMusicVolume?.(next);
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
    this.tab = 'save';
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
    this.tab = 'save';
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
    this.tab = 'save';
    this.creditsOn = false;
    this.ioOn = !this.ioOn;
    if (this.ioOn) {
      this._setMsg('Paste JSON or pick a backup .json file, then press APPLY IMPORT.');
    } else {
      this._setMsg('');
    }
    this.refresh();
  }

  _toggleCredits() {
    this._disarmReset();
    this.tab = 'save';
    this.ioOn = false;
    this.creditsOn = !this.creditsOn;
    this._setMsg(this.creditsOn ? 'Open-source licenses (MIT / SIL OFL) and CC0 audio attributions.' : '');
    this.refresh();
    if (this.creditsOn) this.creditsWrap?.scrollIntoView?.({ block: 'end' });
  }

  _onFile(e) {
    const file = e?.target?.files?.[0];
    if (!file || typeof file.text !== 'function') return;
    file.text().then((txt) => {
      this.tab = 'save';
      this.ioOn = true;
      this.ioArea.value = txt;
      this.importJson(txt);
    }).catch(() => {
      this._setMsg('Could not read selected file.', true);
      this.refresh();
    });
  }

  _resetSave() {
    this.tab = 'save';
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

    const P = g.prefs;
    const vals = {
      sound: muted ? 'MUTED' : 'ON',
      musicVol: `${pct(mVol)}`,
      sfxVol: `${pct(sVol)}`,
      inGameMusic: (g.settings?.inGameMusic ?? g.audio?.inGameMusic) ? 'ON' : 'OFF',
      menuMusic: (g.settings?.menuMusic ?? g.audio?.menuMusic) !== false ? 'ON' : 'OFF',
      introTrack: introTrackLabel(g.settings?.introTrack ?? g.audio?.introTrack ?? 0),
      quality: q,
      fpsCap: cap ? 'ON' : 'OFF',
      ecoMode: g.settings?.ecoMode ? 'ON · 30 FPS' : 'OFF',
      shakeScale: `< ${shakeLabel(shake)} >`,
      camera: P?.text?.('camera') || 'NORMAL',
      flash: P?.text?.('flash') || 'FULL',
      hud: P?.text?.('hud') || 'NORMAL',
      tellLabels: P?.text?.('tellLabels') || 'OFF',
      subtitles: P?.text?.('subtitles') || 'OFF',
      deathblowCam: P?.text?.('deathblowCam') || 'CLASSIC',
      lockOnRing: P?.text?.('lockOnRing') || 'OFF',
      cinemaHud: P?.text?.('cinemaHud') || 'OFF',
      guard: P?.text?.('guard') || 'HOLD',
      lock: P?.text?.('lock') || 'TOGGLE',
      sprint: P?.text?.('sprint') || 'HOLD',
      reverb: String(g.audio?.reverbMode ?? 'full').toUpperCase(),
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

    this.basicPane?.classList?.toggle?.('on', this.tab === 'basic');
    this.gameplayPane?.classList?.toggle?.('on', this.tab === 'gameplay');
    this.savePane?.classList?.toggle?.('on', this.tab === 'save');
    this.tabBasicBtn?.classList?.toggle?.('on', this.tab === 'basic');
    this.tabGameplayBtn?.classList?.toggle?.('on', this.tab === 'gameplay');
    this.tabSaveBtn?.classList?.toggle?.('on', this.tab === 'save');

    this.ioWrap.classList.toggle('on', !!this.ioOn);
    this.creditsWrap?.classList?.toggle?.('on', !!this.creditsOn);
    this.hint.textContent = this._msg || (this.tab === 'save' ? 'Export, import, or reset save data and inspect credits.' : 'Clean, essential settings. Switch tabs for more.');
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
