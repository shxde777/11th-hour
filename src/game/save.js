import { CONFIG } from '../core/config.js';

// Unified versioned save & settings store (docs/ARCHITECTURE.md → Saves & settings; ADR-067/179).
// Sits in front of all browser localStorage keys so settings, records, unlocks, cosmetics, keybinds,
// touch layout, changelog read state, and move telemetry can be loaded, migrated, exported as one
// versioned JSON backup, imported safely, or cleared cleanly without breaking private mode or
// unit tests that inject a mock storage.

export const SAVE_FORMAT = '11th-hour.save';
export const SAVE_VERSION = 1;
export const SETTINGS_KEY = 'gcd.settings.v1';

export const SAVE_KEYS = Object.freeze({
  settings: SETTINGS_KEY,
  records: 'gcd.records.v1',
  unlocks: 'gcd.unlocks.v1',
  cosmetics: 'gcd.cosmetics.v1',
  bindings: 'gcd.bindings.v2',
  touch: 'gcd.touchPad',
  whatsNew: 'gcd.whatsnew.seen',
  telemetry: 'gcd.telemetry.v1',
  progression: 'gcd.progression.v1',
});

export const SHAKE_PRESETS = Object.freeze([
  { id: 'full', label: 'FULL (100%)', scale: 1 },
  { id: 'reduced', label: 'REDUCED (50%)', scale: 0.5 },
  { id: 'off', label: 'OFF (0%)', scale: 0 },
]);

const clamp01 = (v, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fallback;
};

const clampRange = (v, min, max, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

const maxQualityIndex = () => Math.max(0, (CONFIG.quality?.length ?? 3) - 1);

/** Human-readable titles matching the 3 intro tracks in trackList.js and index.html. */
export const INTRO_TRACK_NAMES = Object.freeze([
  'Before Time Falls',
  'Echoes of Eternity',
  'When Gods Fall Silent',
]);

/** Wrap or clamp an intro song index cleanly into 0..INTRO_TRACK_NAMES.length - 1. */
export function introTrackLabel(index = 0) {
  const len = INTRO_TRACK_NAMES.length;
  const n = Number(index);
  const i = Number.isFinite(n) ? ((Math.round(n) % len) + len) % len : 0;
  return `${i + 1}/${len} · ${INTRO_TRACK_NAMES[i].toUpperCase()}`;
}

/** Fresh default user preferences. */
export function defaultSettings() {
  return {
    v: SAVE_VERSION,
    quality: CONFIG.defaultQuality ?? 2,
    qualityPicked: false,
    autoQuality: !!(CONFIG.autoQuality?.on ?? true),
    fpsCap: null,
    muted: false,
    musicVol: 1,
    sfxVol: 1,
    inGameMusic: false,
    menuMusic: true,
    introTrack: 0,
    shakeScale: 1,
    showFps: false,
  };
}

/** Migrate & validate raw/legacy settings object into canonical v1 schema. */
export function sanitizeSettings(raw, base = defaultSettings()) {
  const d = base && typeof base === 'object' ? { ...defaultSettings(), ...base } : defaultSettings();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return d;

  const qRaw = Number(raw.quality);
  const quality = Number.isFinite(qRaw)
    ? Math.min(maxQualityIndex(), Math.max(0, Math.round(qRaw)))
    : d.quality;

  const fpsCap = raw.fpsCap === true || raw.fpsCap === false || raw.fpsCap === null ? raw.fpsCap : d.fpsCap;

  const musicRaw = raw.musicVol !== undefined ? raw.musicVol : raw.volumeMusic;
  const sfxRaw = raw.sfxVol !== undefined ? raw.sfxVol : raw.volumeSfx;
  const shakeRaw = raw.shakeScale !== undefined ? raw.shakeScale : raw.screenShake;

  const introTrackRaw = Number(raw.introTrack);
  const introTrack = Number.isFinite(introTrackRaw)
    ? Math.min(INTRO_TRACK_NAMES.length - 1, Math.max(0, Math.round(introTrackRaw)))
    : d.introTrack;

  return {
    v: SAVE_VERSION,
    quality,
    qualityPicked: typeof raw.qualityPicked === 'boolean' ? raw.qualityPicked : d.qualityPicked,
    autoQuality: typeof raw.autoQuality === 'boolean' ? raw.autoQuality : d.autoQuality,
    fpsCap,
    muted: typeof raw.muted === 'boolean' ? raw.muted : d.muted,
    musicVol: clampRange(musicRaw, 0, 2, d.musicVol),
    sfxVol: clamp01(sfxRaw, d.sfxVol),
    inGameMusic: typeof raw.inGameMusic === 'boolean' ? raw.inGameMusic : d.inGameMusic,
    menuMusic: typeof raw.menuMusic === 'boolean' ? raw.menuMusic : d.menuMusic,
    introTrack,
    shakeScale: clamp01(shakeRaw, d.shakeScale),
    showFps: typeof raw.showFps === 'boolean' ? raw.showFps : d.showFps,
  };
}

/** Label for a numeric shakeScale value ('FULL', 'REDUCED', 'OFF', or 'XX%'). */
export function shakeLabel(scale) {
  const n = clamp01(scale, 1);
  if (n >= 0.99) return 'FULL';
  if (n <= 0.01) return 'OFF';
  if (Math.abs(n - 0.5) < 0.02) return 'REDUCED';
  return `${Math.round(n * 100)}%`;
}

const URL_OFF = new Set(['0', 'off', 'false', 'no']);

/** Merge saved settings with explicit URL flags (?autoq=, ?fpscap=) without overwriting storage. */
export function resolveBootSettings(save, search = '') {
  const base = save?.loadSettings ? save.loadSettings() : defaultSettings();
  try {
    const q = new URLSearchParams(search ?? '');
    if (q.has('autoq')) {
      const v = String(q.get('autoq') ?? '').toLowerCase();
      base.autoQuality = !URL_OFF.has(v);
    }
    if (q.has('fpscap')) {
      const v = String(q.get('fpscap') ?? '').toLowerCase();
      base.fpsCap = !URL_OFF.has(v);
    }
  } catch {
    /* ignore malformed query */
  }
  return base;
}

export class SaveStore {
  /** storage: a localStorage-like object, or null (tests/private mode: safe in-memory fallback). */
  constructor(storage = globalThis.localStorage ?? null) {
    this.storage = storage;
    this._memSettings = null;
  }

  _readEntry(key) {
    if (!this.storage || typeof this.storage.getItem !== 'function') return { readable: false, value: null };
    try {
      const raw = this.storage.getItem(key);
      if (typeof raw !== 'string' || !raw) return { readable: true, value: null };
      try {
        return { readable: true, value: JSON.parse(raw) };
      } catch {
        return { readable: true, value: null };
      }
    } catch {
      return { readable: false, value: null };
    }
  }

  _readRaw(key) {
    return this._readEntry(key).value;
  }

  _writeRaw(key, value) {
    try {
      if (!this.storage || typeof this.storage.setItem !== 'function') return false;
      this.storage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  _removeRaw(key) {
    try {
      if (!this.storage || typeof this.storage.removeItem !== 'function') return false;
      this.storage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  }

  hasSettings() {
    return this._readRaw(SETTINGS_KEY) !== null;
  }

  loadSettings() {
    const entry = this._readEntry(SETTINGS_KEY);
    if (entry.value && typeof entry.value === 'object' && !Array.isArray(entry.value)) {
      const clean = sanitizeSettings(entry.value);
      this._memSettings = clean;
      return { ...clean };
    }
    if (entry.readable) {
      this._memSettings = null;
      return defaultSettings();
    }
    if (this._memSettings) return { ...this._memSettings };
    return defaultSettings();
  }

  saveSettings(patch = {}) {
    const cur = this.loadSettings();
    const explicitQuality =
      (Object.prototype.hasOwnProperty.call(patch, 'quality') ||
        Object.prototype.hasOwnProperty.call(patch, 'autoQuality')) &&
      patch.qualityPicked !== false;
    const merged = sanitizeSettings(
      {
        ...patch,
        qualityPicked: explicitQuality ? true : (patch.qualityPicked ?? cur.qualityPicked),
      },
      cur,
    );
    this._memSettings = merged;
    const ok = this._writeRaw(SETTINGS_KEY, merged);
    return { ok, settings: { ...merged } };
  }

  resetSettings() {
    this._memSettings = null;
    this._removeRaw(SETTINGS_KEY);
    return defaultSettings();
  }

  /** Export every known save & settings store into one versioned envelope. */
  exportSave() {
    const data = {};
    for (const [section, key] of Object.entries(SAVE_KEYS)) {
      const parsed = this._readRaw(key);
      if (parsed !== null) {
        data[section] = section === 'settings' ? sanitizeSettings(parsed) : parsed;
      }
    }
    return {
      format: SAVE_FORMAT,
      v: SAVE_VERSION,
      savedAt: new Date().toISOString(),
      data,
    };
  }

  /** Validate and import a JSON string or parsed versioned save bundle into storage. */
  importSave(input) {
    let obj = input;
    if (typeof input === 'string') {
      try {
        obj = JSON.parse(input);
      } catch {
        return { ok: false, reason: 'invalid-json', sections: [] };
      }
    }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      return { ok: false, reason: 'invalid-object', sections: [] };
    }
    if (obj.format !== SAVE_FORMAT) {
      return { ok: false, reason: 'invalid-format', sections: [] };
    }
    const ver = Number(obj.v);
    if (!Number.isInteger(ver) || ver < 1 || ver > SAVE_VERSION) {
      return { ok: false, reason: 'unsupported-version', sections: [] };
    }
    if (!obj.data || typeof obj.data !== 'object' || Array.isArray(obj.data)) {
      return { ok: false, reason: 'missing-data', sections: [] };
    }

    const staged = [];
    for (const [section, key] of Object.entries(SAVE_KEYS)) {
      if (!Object.prototype.hasOwnProperty.call(obj.data, section)) continue;
      const val = obj.data[section];
      if (val === null || val === undefined) continue;
      if (section === 'whatsNew' || section === 'unlocks') {
        if (!Array.isArray(val)) return { ok: false, reason: `invalid-${section}`, sections: [] };
        staged.push([section, key, val.filter((s) => typeof s === 'string')]);
        continue;
      }
      if (typeof val !== 'object' || Array.isArray(val)) {
        return { ok: false, reason: `invalid-${section}`, sections: [] };
      }
      staged.push([section, key, section === 'settings' ? sanitizeSettings(val) : val]);
    }

    const written = [];
    let allOk = true;
    for (const [section, key, val] of staged) {
      if (section === 'settings') this._memSettings = val;
      if (this._writeRaw(key, val)) written.push(section);
      else allOk = false;
    }
    return {
      ok: allOk,
      reason: allOk ? null : 'storage-error',
      v: SAVE_VERSION,
      sections: written,
    };
  }

  /** Clear 'settings' only or 'all' known save data keys without touching unrelated browser keys. */
  clearAll(scope = 'all') {
    if (scope === 'settings') {
      const prevMem = this._memSettings;
      this._memSettings = null;
      const had = this.storage ? true : false;
      this._removeRaw(SETTINGS_KEY);
      return { ok: had || prevMem !== null, cleared: ['settings'] };
    }
    this._memSettings = null;
    const cleared = [];
    for (const [section, key] of Object.entries(SAVE_KEYS)) {
      this._removeRaw(key);
      cleared.push(section);
    }
    return { ok: true, cleared };
  }
}
