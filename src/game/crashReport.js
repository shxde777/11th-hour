/**
 * Opt-in Client Crash & Error Telemetry Buffer (`src/game/crashReport.js`, Roadmap S6).
 * Disabled from external network transmission by default; captures local error traces safely
 * for support/debug export in wrapper & browser builds.
 */

const STORAGE_KEY = '11th-hour.crashOptIn.v1';
const MAX_EVENTS = 25;

export class CrashReporter {
  constructor({ storage = globalThis.localStorage ?? null } = {}) {
    this.storage = storage;
    this.enabled = this._readOptIn();
    this.events = [];
    this._bound = false;
  }

  _readOptIn() {
    try {
      return this.storage?.getItem?.(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  setEnabled(on) {
    this.enabled = !!on;
    try {
      this.storage?.setItem?.(STORAGE_KEY, this.enabled ? '1' : '0');
    } catch {
      /* ignore */
    }
    return this.enabled;
  }

  record(source, err) {
    if (!this.enabled) return null;
    const rec = {
      at: new Date().toISOString(),
      source: String(source ?? 'runtime'),
      message: String(err?.message ?? err ?? 'Unknown error').slice(0, 320),
      stack: String(err?.stack ?? '').slice(0, 800),
    };
    this.events.push(rec);
    if (this.events.length > MAX_EVENTS) this.events.shift();
    return rec;
  }

  attachGlobalListeners() {
    if (this._bound || typeof globalThis.addEventListener !== 'function') return;
    this._bound = true;
    globalThis.addEventListener('error', (ev) => this.record('window.error', ev?.error ?? ev?.message));
    globalThis.addEventListener('unhandledrejection', (ev) => this.record('unhandledrejection', ev?.reason));
  }

  exportJson(meta = {}) {
    return JSON.stringify({
      optIn: this.enabled,
      exportedAt: new Date().toISOString(),
      meta,
      events: this.events,
    }, null, 2);
  }
}
