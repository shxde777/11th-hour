// Dynamic World Mutators & Cursed Oath Chalices (`src/game/oaths.js`).
// Opt-in challenge vows toggleable at Sanctum Campfires (Altar of Oaths).
// Combine up to 5 Cursed Oaths + Ascension NG+ Tier for up to Heat H=10,
// boosting enemy lethality in return for Echoes, EXP, and Relic drops (bounded at <=3.0x Echoes).
// Cursed Oaths strictly raise enemy threat and never grant un-earned player cheats.

export const OATHS_KEY = 'gcd.oaths.v1';

export const CURSED_OATHS = Object.freeze([
  Object.freeze({
    id: 'oath_ash',
    name: 'Oath of Ash',
    sigil: '◈',
    heat: 2,
    echoWeight: 0.35,
    expWeight: 0.15,
    desc: 'Non-parried blocks bleed 22% chip HP damage and drain +25% Guard stamina.',
    mods: Object.freeze({ chipBlockFrac: 0.22, guardCostDelta: 0.25 }),
  }),
  Object.freeze({
    id: 'oath_razor',
    name: 'Oath of the Razor',
    sigil: '⚔',
    heat: 3,
    echoWeight: 0.45,
    expWeight: 0.20,
    desc: 'Strict Perfect-Parry window only (-35% width); enemy posture recovers 25% faster.',
    mods: Object.freeze({ perfectParryOnly: true, parryWindowMult: 0.65, enemyPostureRegenMult: 1.25 }),
  }),
  Object.freeze({
    id: 'oath_drought',
    name: 'Oath of Crimson Drought',
    sigil: '💧',
    heat: 2,
    echoWeight: 0.35,
    expWeight: 0.15,
    desc: 'Start with half Crimson Flasks; every Execution restores 1 Flask charge.',
    mods: Object.freeze({ flaskCapMult: 0.50, execFlaskRestore: 1 }),
  }),
  Object.freeze({
    id: 'oath_bloodlust',
    name: 'Oath of Bloodlust',
    sigil: '☽',
    heat: 2,
    echoWeight: 0.40,
    expWeight: 0.20,
    desc: 'Foes strike 15% faster with +25% Vitality and emboldened elite cadence.',
    mods: Object.freeze({ enemySpeedMult: 1.15, enemyHpMult: 1.25 }),
  }),
  Object.freeze({
    id: 'oath_fragility',
    name: 'Oath of Fragility',
    sigil: '✧',
    heat: 1,
    echoWeight: 0.25,
    expWeight: 0.15,
    desc: 'Glass edge: take +35% damage, deal +20% posture & stagger damage.',
    mods: Object.freeze({ enemyDmgMult: 1.35, playerPostureMult: 1.20 }),
  }),
]);

export const OATH_BY_ID = Object.freeze(Object.fromEntries(CURSED_OATHS.map((o) => [o.id, o])));
const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

function defaultState() {
  return { v: 1, active: [], bestHeatCleared: 0 };
}

function sanitizeState(raw) {
  const out = defaultState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  if (Array.isArray(raw.active)) {
    const s = new Set();
    for (const id of raw.active) if (OATH_BY_ID[id]) s.add(id);
    out.active = [...s];
  }
  out.bestHeatCleared = Math.max(0, Math.min(10, Math.round(fin(raw.bestHeatCleared, 0))));
  return out;
}

export class CursedOaths {
  constructor(storage = globalThis.localStorage ?? null, events = null) {
    this.storage = storage;
    this.events = events;
    this.state = this._load();
  }

  _load() {
    try {
      const raw = this.storage?.getItem?.(OATHS_KEY);
      if (typeof raw === 'string' && raw) return sanitizeState(JSON.parse(raw));
    } catch { /* ignore */ }
    return defaultState();
  }

  _save() {
    try {
      this.storage?.setItem?.(OATHS_KEY, JSON.stringify(this.state));
    } catch { /* ignore */ }
  }

  reload() { this.state = this._load(); }
  reset() { this.state = defaultState(); this._save(); }
  exportState() { return JSON.parse(JSON.stringify(this.state)); }
  importState(raw) { this.state = sanitizeState(raw); this._save(); }

  has(id) { return this.state.active.includes(id); }

  toggle(id, force) {
    if (!OATH_BY_ID[id]) return false;
    const on = typeof force === 'boolean' ? force : !this.has(id);
    if (on && !this.has(id)) this.state.active.push(id);
    else if (!on) this.state.active = this.state.active.filter((x) => x !== id);
    this._save();
    const snap = this.snapshot();
    this.events?.emit?.('oath:changed', snap);
    return on;
  }

  clearAllOaths() {
    this.state.active = [];
    this._save();
    this.events?.emit?.('oath:changed', this.snapshot());
  }

  noteHeatClear(ascensionTier = 0) {
    const h = this.derived(ascensionTier).heat;
    if (h > this.state.bestHeatCleared) {
      this.state.bestHeatCleared = h;
      this._save();
    }
    return this.state.bestHeatCleared;
  }

  /** Computes combined Cursed Oath + Ascension Tier modifiers (zero mutators when idle & tier 0). */
  derived(ascensionTier = 0) {
    const asc = Math.max(0, Math.min(3, Math.round(fin(ascensionTier, 0))));
    let heat = 0;
    let echoAdd = asc * 0.35;
    let expAdd = asc * 0.20;
    let chipBlockFrac = 0;
    let guardCostDelta = 0;
    let parryWindowMult = 1;
    let perfectParryOnly = false;
    let enemyPostureRegenMult = 1;
    let flaskCapMult = 1;
    let execFlaskRestore = 0;
    let enemyHpMult = 1 + asc * 0.28;
    let enemyDmgMult = 1 + asc * 0.16;
    let enemySpeedMult = 1 + asc * 0.04;
    let playerPostureMult = 1;

    for (const id of this.state.active) {
      const def = OATH_BY_ID[id];
      if (!def) continue;
      heat += def.heat;
      echoAdd += def.echoWeight;
      expAdd += def.expWeight;
      const m = def.mods;
      if (m.chipBlockFrac) chipBlockFrac += m.chipBlockFrac;
      if (m.guardCostDelta) guardCostDelta += m.guardCostDelta;
      if (m.parryWindowMult) parryWindowMult *= m.parryWindowMult;
      if (m.perfectParryOnly) perfectParryOnly = true;
      if (m.enemyPostureRegenMult) enemyPostureRegenMult *= m.enemyPostureRegenMult;
      if (m.flaskCapMult) flaskCapMult *= m.flaskCapMult;
      if (m.execFlaskRestore) execFlaskRestore += m.execFlaskRestore;
      if (m.enemySpeedMult) enemySpeedMult *= m.enemySpeedMult;
      if (m.enemyHpMult) enemyHpMult *= m.enemyHpMult;
      if (m.enemyDmgMult) enemyDmgMult *= m.enemyDmgMult;
      if (m.playerPostureMult) playerPostureMult *= m.playerPostureMult;
    }

    const totalHeat = Math.min(10, heat);
    return {
      heat: totalHeat,
      ascensionTier: asc,
      activeCount: this.state.active.length,
      echoMult: Math.min(3.0, 1 + echoAdd),
      expMult: Math.min(1.75, 1 + expAdd),
      dropBonus: Math.min(0.60, 0.08 * totalHeat),
      chipBlockFrac: Math.min(0.45, chipBlockFrac),
      guardCostDelta,
      parryWindowMult,
      perfectParryOnly,
      enemyPostureRegenMult,
      flaskCapMult,
      execFlaskRestore,
      enemyHpMult,
      enemyDmgMult,
      enemySpeedMult,
      playerPostureMult,
    };
  }

  snapshot(ascensionTier = 0) {
    const d = this.derived(ascensionTier);
    return {
      active: [...this.state.active],
      bestHeatCleared: this.state.bestHeatCleared,
      ...d,
    };
  }
}
