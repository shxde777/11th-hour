import { BESTIARY_IDS, BESTIARY_SPECS } from '../entities/enemies/openWorld/bestiaryCatalog.js';
import { REMEMBRANCE_BY_ID } from './remembrances.js';
import { normalizeTechniqueLevelId } from './techniques.js';

// Living Bestiary & Regional Chronicle Codex (`src/game/codex.js`).
// Unifies Open World monsters/elites/minibosses/duelists/spectrals (`bestiaryCatalog.js`),
// all 11 Sanctuary Keepers, and collected Open World Lore Plaques + Echo Memories.
// Tier thresholds unlock lore, tactical tell breakdowns, and a capped archetype Bane (+4% DMG / +6% Poise).

export const CODEX_KEY = 'gcd.codex.v1';

const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

const KEEPER_ORDER = Object.freeze([
  'cinderwood', 'ash', 'starless', 'ring', 'fox', 'grove', 'code', 'city', 'veil', 'foundry', 'interchange',
]);

function computeTier(entry, isBoss) {
  if (!entry) return 0;
  const k = entry.kills ?? 0;
  const p = entry.parries ?? 0;
  const br = entry.postureBreaks ?? 0;
  if (isBoss) {
    if (k >= 3 || (k >= 1 && br >= 3 && p >= 12)) return 3;
    if (k >= 1 || p >= 6) return 2;
    if (entry.seen > 0) return 1;
    return 0;
  }
  if (k >= 15 || (k >= 6 && (p >= 8 || br >= 3))) return 3;
  if (k >= 5 || p >= 10) return 2;
  if (k >= 1 || entry.seen > 0) return 1;
  return 0;
}

function defaultState() {
  return { v: 1, entries: {}, lore: {} };
}

function sanitizeState(raw) {
  const out = defaultState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  if (raw.entries && typeof raw.entries === 'object' && !Array.isArray(raw.entries)) {
    for (const [id, val] of Object.entries(raw.entries)) {
      if (!val || typeof val !== 'object') continue;
      out.entries[id] = {
        seen: Math.max(0, Math.round(fin(val.seen, 0))),
        kills: Math.max(0, Math.round(fin(val.kills, 0))),
        parries: Math.max(0, Math.round(fin(val.parries, 0))),
        perfectDodges: Math.max(0, Math.round(fin(val.perfectDodges, 0))),
        postureBreaks: Math.max(0, Math.round(fin(val.postureBreaks, 0))),
        fastestClearS: Number.isFinite(val.fastestClearS) && val.fastestClearS > 0 ? val.fastestClearS : null,
      };
    }
  }
  if (raw.lore && typeof raw.lore === 'object' && !Array.isArray(raw.lore)) {
    for (const [id, text] of Object.entries(raw.lore)) {
      if (typeof id === 'string' && typeof text === 'string' && text) out.lore[id] = text.slice(0, 480);
    }
  }
  return out;
}

export class BestiaryCodex {
  constructor(storage = globalThis.localStorage ?? null, events = null) {
    this.storage = storage;
    this.events = events;
    this.state = this._load();
  }

  _load() {
    try {
      const raw = this.storage?.getItem?.(CODEX_KEY);
      if (typeof raw === 'string' && raw) return sanitizeState(JSON.parse(raw));
    } catch { /* fallback clean */ }
    return defaultState();
  }

  _save() {
    try {
      this.storage?.setItem?.(CODEX_KEY, JSON.stringify(this.state));
    } catch { /* ignore */ }
  }

  reload() { this.state = this._load(); }
  reset() { this.state = defaultState(); this._save(); }
  exportState() { return JSON.parse(JSON.stringify(this.state)); }
  importState(raw) { this.state = sanitizeState(raw); this._save(); }

  _ensure(id) {
    return (this.state.entries[id] ??= {
      seen: 0, kills: 0, parries: 0, perfectDodges: 0, postureBreaks: 0, fastestClearS: null,
    });
  }

  recordEncounter(id) {
    if (!id) return 0;
    const key = normalizeTechniqueLevelId(id) ?? id;
    const e = this._ensure(key);
    if (e.seen === 0) {
      e.seen = 1;
      this._save();
    }
    return computeTier(e, Boolean(REMEMBRANCE_BY_ID[key]));
  }

  recordKill(id, timeS = null) {
    if (!id) return { tier: 0, unlockedNew: false };
    const key = normalizeTechniqueLevelId(id) ?? id;
    const isBoss = Boolean(REMEMBRANCE_BY_ID[key]);
    const e = this._ensure(key);
    const prevTier = computeTier(e, isBoss);
    e.seen = Math.max(1, e.seen);
    e.kills += 1;
    if (Number.isFinite(timeS) && timeS > 0 && (e.fastestClearS === null || timeS < e.fastestClearS)) {
      e.fastestClearS = +timeS.toFixed(2);
    }
    const nextTier = computeTier(e, isBoss);
    this._save();
    if (nextTier > prevTier) {
      this.events?.emit?.('codex:unlocked', { id: key, tier: nextTier, kills: e.kills });
    }
    return { tier: nextTier, unlockedNew: nextTier > prevTier };
  }

  recordDefense(id, { parry = false, perfectDodge = false, postureBreak = false } = {}) {
    if (!id) return;
    const key = normalizeTechniqueLevelId(id) ?? id;
    const isBoss = Boolean(REMEMBRANCE_BY_ID[key]);
    const e = this._ensure(key);
    const prevTier = computeTier(e, isBoss);
    e.seen = Math.max(1, e.seen);
    if (parry) e.parries += 1;
    if (perfectDodge) e.perfectDodges += 1;
    if (postureBreak) e.postureBreaks += 1;
    const nextTier = computeTier(e, isBoss);
    this._save();
    if (nextTier > prevTier) {
      this.events?.emit?.('codex:unlocked', { id: key, tier: nextTier });
    }
  }

  recordLoreRead(id, summary = '') {
    if (!id) return false;
    const key = String(id);
    const fresh = !Object.hasOwn(this.state.lore, key);
    this.state.lore[key] = summary || key;
    this._save();
    if (fresh) this.events?.emit?.('codex:unlocked', { id: key, kind: 'lore' });
    return fresh;
  }

  tierFor(id) {
    const key = normalizeTechniqueLevelId(id) ?? id;
    const e = this.state.entries[key];
    return computeTier(e, Boolean(REMEMBRANCE_BY_ID[key]));
  }

  /** Capped combat Bane vs studied enemies (strictly 1.0 until Tier 3 is earned!). */
  baneBonusFor(id) {
    if (!id) return { dmgMult: 1, poiseDmgMult: 1 };
    const t = this.tierFor(id);
    if (t >= 3) return { dmgMult: 1.04, poiseDmgMult: 1.06 };
    return { dmgMult: 1, poiseDmgMult: 1 };
  }

  inspectCreature(id) {
    const spec = BESTIARY_SPECS[id];
    if (!spec) return null;
    const e = this.state.entries[id] ?? { seen: 0, kills: 0, parries: 0, perfectDodges: 0, postureBreaks: 0, fastestClearS: null };
    const tier = computeTier(e, false);
    const moves = Array.isArray(spec.moves) ? spec.moves.map((m) => ({
      name: m.name,
      tell: m.tell === 2 ? 'RED (Dodge/Jump)' : m.tell === 1 ? 'BLUE (Parry/Deflect)' : 'NORMAL (Block/Parry)',
      windup: m.windup,
    })) : [];
    return {
      id,
      name: spec.name,
      tierClass: spec.tier,
      archetype: spec.archetype,
      bossRef: spec.bossRef,
      stats: tier >= 1 ? { hp: spec.hp, posture: spec.posture, shielded: !!spec.shielded, ranged: !!spec.ranged } : null,
      tactics: tier >= 2 ? moves : [],
      baneUnlocked: tier >= 3,
      progress: e,
      tierUnlocked: tier,
    };
  }

  inspectKeeper(levelId) {
    const key = normalizeTechniqueLevelId(levelId);
    const rem = key ? REMEMBRANCE_BY_ID[key] : null;
    if (!rem) return null;
    const e = this.state.entries[key] ?? { seen: 0, kills: 0, parries: 0, perfectDodges: 0, postureBreaks: 0, fastestClearS: null };
    const tier = computeTier(e, true);
    return {
      id: key,
      name: rem.boss,
      realm: rem.realm,
      lore: tier >= 1 ? rem.lore : 'Confront this Sanctum Keeper to record their Chronicle.',
      baneUnlocked: tier >= 3,
      progress: e,
      tierUnlocked: tier,
    };
  }

  allCreatures() { return BESTIARY_IDS.map((id) => this.inspectCreature(id)); }
  allKeepers() { return KEEPER_ORDER.map((id) => this.inspectKeeper(id)); }
  allLoreEntries() { return Object.entries(this.state.lore).map(([id, text]) => ({ id, text })); }
}
