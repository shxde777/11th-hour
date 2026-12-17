import { STORE_BUILD } from '../core/build.js';

// What the hero has learned (ADR-146): the fixed rewards of the bosses and techniques store.
// Saved per browser in localStorage (`gcd.unlocks.v1`); accepts optional storage for tests.
// `?tech=draw|lean|paper|skybreak|veil` enables one for testing; `?tech=none` clears all for this load.
export const UNLOCK_KEY = 'gcd.unlocks.v1';
const TECH = {
  draw: 'oneBreath',
  lean: 'longSecond',
  paper: 'paperDouble',
  skybreak: 'skybreakCut',
  veil: 'veiledWard',
  cinder: 'cinderFang',
  ash: 'ashPin',
  starless: 'starlessEdge',
};

export const LEVEL_UNLOCK_REWARDS = Object.freeze({
  cinderwood: 'cinderFang',
  ash: 'ashPin',
  starless: 'starlessEdge',
  ring: 'ascendantVow',
  fox: 'paperDouble',
  grove: 'oneBreath',
  sheathed: 'oneBreath',
  code: 'longSecond',
  woke: 'longSecond',
  city: 'skybreakCut',
  halcyon: 'skybreakCut',
  veil: 'veiledWard',
  foundry: 'glassCovenant',
  interchange: 'chronoOverride',
});

export const UNLOCK_ALIASES = Object.freeze({
  sheathed: 'oneBreath',
  halcyon: 'skybreakCut',
  woke: 'longSecond',
  foxfire: 'paperDouble',
  crossing: 'veiledWard',
  wyrm: 'cinderFang',
  disciple: 'ashPin',
  lord: 'starlessEdge',
  ...TECH,
});

export function resolveUnlockId(id) {
  if (typeof id !== 'string' || !id) return id;
  return UNLOCK_ALIASES[id] ?? LEVEL_UNLOCK_REWARDS[id] ?? id;
}

export class Unlocks {
  /** storage: a localStorage-like object, or null (nothing saved); search: the URL's query (?tech= / ?sub=). */
  constructor(storage = globalThis.localStorage ?? null, search = globalThis.location?.search ?? '') {
    this.storage = storage;
    this.set = new Set();
    try {
      const raw = storage?.getItem?.(UNLOCK_KEY);
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list)) for (const id of list) if (typeof id === 'string') this.set.add(id);
    } catch {
      // blocked or broken storage: nothing learned yet
    }
    this.forced = null; // id → true / false for this page load (?tech= / ?sub=)
    try {
      const q = new URLSearchParams(search);
      const t = STORE_BUILD ? null : (q.get('tech') ?? q.get('sub'));
      if (t === 'none') this.forced = false;
      else if (t && TECH[t]) this.forced = TECH[t];
    } catch {
      this.forced = null;
    }
  }

  has(id) {
    if (this.forced === false) return false;
    if (typeof this.forced === 'string' && this.forced === id) return true;
    return this.set.has(id);
  }

  /** Learn `id`; true if it is new. */
  grant(id) {
    if (typeof id !== 'string' || !id || this.set.has(id)) return false;
    this.set.add(id);
    this._save();
    return true;
  }

  /** Set it on or off by hand (the Lab). */
  toggle(id, on) {
    if (on) this.set.add(id);
    else this.set.delete(id);
    if (this.forced !== null) this.forced = null;
    this._save();
    return this.has(id);
  }

  /** Grant the canonical reward tag/technique/sub-weapon associated with a Keeper levelId or alias. */
  grantForLevel(levelId) {
    const key = typeof levelId === 'string' ? LEVEL_UNLOCK_REWARDS[levelId.trim().toLowerCase()] : null;
    return key ? this.grant(key) : false;
  }

  /** Canonical check accepting level aliases ('sheathed' -> 'oneBreath', 'halcyon' -> 'skybreakCut'). */
  hasCanonical(id) {
    const resolved = resolveUnlockId(id);
    return this.has(id) || (typeof resolved === 'string' && this.has(resolved));
  }

  all() {
    return [...this.set];
  }

  clear() {
    this.set.clear();
    this._save();
  }

  /** Re-read unlocks from storage (after an import or wipe). */
  reload() {
    this.set.clear();
    try {
      const raw = this.storage?.getItem?.(UNLOCK_KEY);
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list)) for (const id of list) if (typeof id === 'string') this.set.add(id);
    } catch {
      /* blocked/corrupt: empty */
    }
  }

  _save() {
    try {
      this.storage?.setItem?.(UNLOCK_KEY, JSON.stringify([...this.set]));
    } catch {
      // private mode / quota: kept for this session
    }
  }
}
