import { clamp } from '../core/math.js';

export const PROGRESSION_KEY = 'gcd.progression.v1';

export const ATTRIBUTE_DEFS = Object.freeze([
  { id: 'vigor', short: 'VIG', name: 'Vigor', base: 10, max: 60, desc: '+14 Max HP · +3 Flask Heal · +0.4 Poise Resist' },
  { id: 'strength', short: 'STR', name: 'Strength', base: 10, max: 60, desc: '+3.5% Heavy/Poise · +2.5% Physical Damage' },
  { id: 'dexterity', short: 'DEX', name: 'Dexterity', base: 10, max: 60, desc: '+2.5% Blade Damage · +1.2% Atk Speed · +0.04 Crit' },
  { id: 'intelligence', short: 'INT', name: 'Intelligence', base: 10, max: 60, desc: '+4.5% Sorcery & Wave Damage · +2.5% Spirit Gain' },
  { id: 'faith', short: 'FAI', name: 'Faith', base: 10, max: 60, desc: '+4.5% Faith/Status Damage · +2% Heal & Lifesteal' },
  { id: 'endurance', short: 'END', name: 'Endurance', base: 10, max: 60, desc: '+8 Max Guard · +3% Guard Regen · +4% Steed Stamina' },
]);

export const SKILL_BRANCHES = Object.freeze([
  { id: 'blade', name: 'BLADE & POSTURE' },
  { id: 'arcane', name: 'SORCERY & SACRED' },
  { id: 'shadow', name: 'RIDER & SHADOW' },
]);

export const SKILL_TREE = Object.freeze([
  // Branch 1: Blade & Posture
  { id: 'blade_edge', branch: 'blade', tier: 1, req: null, name: 'Honed Edge', desc: '+12% All Melee & Blade Wave Damage' },
  { id: 'blade_crush', branch: 'blade', tier: 2, req: 'blade_edge', name: 'Posture Breaker', desc: '+22% Posture & Shield Guard Crush' },
  { id: 'blade_riposte', branch: 'blade', tier: 3, req: 'blade_crush', name: "Executioner's Seal", desc: '+0.35 Crit Mult · +15 HP on Parry / Execution' },
  { id: 'blade_tempest', branch: 'blade', tier: 4, req: 'blade_riposte', name: 'Lord of Ashes', desc: '+20% Heavy & Combo Finisher Damage' },

  // Branch 2: Sorcery & Sacred Arts
  { id: 'arc_mind', branch: 'arcane', tier: 1, req: null, name: 'Starshard Acuity', desc: '+18% Magic Bolt, Sacred Seal & Poison Damage' },
  { id: 'arc_conduit', branch: 'arcane', tier: 2, req: 'arc_mind', name: 'Spirit Conduit', desc: '+28% Spirit Gain · +12% Cast/Swing Speed' },
  { id: 'arc_siphon', branch: 'arcane', tier: 3, req: 'arc_conduit', name: 'Crimson Vow', desc: 'Restore 4% Max HP on every Mob/Boss kill or Drain' },
  { id: 'arc_nova', branch: 'arcane', tier: 4, req: 'arc_siphon', name: 'Eldritch Resonance', desc: '+30% Spell Splash & Heavy Ability Power' },

  // Branch 3: Rider & Shadow
  { id: 'shd_strider', branch: 'shadow', tier: 1, req: null, name: 'Windstep Strider', desc: '+10% Sprint Speed · +18% Guard Regen' },
  { id: 'shd_ghost', branch: 'shadow', tier: 2, req: 'shd_strider', name: 'Ghostep Mastery', desc: '+25% Crit Window · +10% Roll Dodge I-Frames' },
  { id: 'shd_steed', branch: 'shadow', tier: 3, req: 'shd_ghost', name: 'Spectral Cavalier', desc: '+30% Mounted Gallop, Trample & Saddle Strike Power' },
  { id: 'shd_flask', branch: 'shadow', tier: 4, req: 'shd_steed', name: 'Crimson Flask Craft', desc: '+1 Max Flask Charge · +18 HP Flask Restore' },
]);

const SKILL_BY_ID = Object.freeze(Object.fromEntries(SKILL_TREE.map((s) => [s.id, s])));
const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export const LEDGER_RANKS = Object.freeze(['F', 'E', 'D', 'C', 'B', 'A', 'S', 'EX']);
const LEDGER_THRESHOLDS = Object.freeze([
  ['EX', 320],
  ['S', 235],
  ['A', 155],
  ['B', 95],
  ['C', 55],
  ['D', 28],
  ['E', 10],
  ['F', 0],
]);

/** Compare Ledger Rank order ('F'=0 .. 'EX'=7). */
export function ledgerRankIndex(rank) {
  const idx = LEDGER_RANKS.indexOf(rank);
  return idx < 0 ? 0 : idx;
}

/**
 * Compute Wanderer Ledger Rank ('F' | 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'EX')
 * from level, total kills, conquered Keepers, weapon upgrades, and skills.
 */
export function computeLedgerRank(state = {}, conqueredCount = 0) {
  const lv = Math.max(1, Math.round(fin(state.level, 1)));
  const wLv = Math.max(0, Math.round(fin(state.weaponLevel, 0)));
  const kills = state.kills ?? {};
  const mobs = Math.max(0, fin(kills.mobs, 0));
  const elites = Math.max(0, fin(kills.elites, 0));
  const minibosses = Math.max(0, fin(kills.minibosses, 0));
  const bosses = Math.max(0, fin(kills.bosses, 0), fin(conqueredCount, 0), fin(state.conqueredCount, 0));
  const skills = Array.isArray(state.skills) ? state.skills.length : 0;

  const levelScore = (lv - 1) * 2;
  const weaponScore = wLv * 4;
  const killScore = Math.min(60, mobs * 0.4 + elites * 2 + minibosses * 5);
  const bossScore = bosses * 12;
  const skillScore = skills * 2;
  const total = levelScore + weaponScore + killScore + bossScore + skillScore;

  for (const [rank, minScore] of LEDGER_THRESHOLDS) {
    if (total >= minScore) return rank;
  }
  return 'F';
}

export function xpForLevel(level) {
  const lv = Math.max(1, Math.round(fin(level, 1)));
  if (lv <= 10) return Math.round(110 * Math.pow(1.26, lv - 1));
  const at10 = 110 * Math.pow(1.26, 9);
  return Math.round(at10 * (1 + Math.pow(lv - 10, 1.55) * 0.22));
}

/**
 * Dynamic Open World foe scaling: creatures stay dangerous as the Wanderer levels up,
 * scaling above their zone floor with elite (+3) and mini-boss (+6) tier offsets.
 */
export function scaledEnemyLevel(playerLevel, zoneBaseLevel = 1, tierOffset = 0) {
  const plv = Math.max(1, Math.round(fin(playerLevel, 1)));
  const zlv = Math.max(1, Math.round(fin(zoneBaseLevel, 1)));
  const off = Math.round(fin(tierOffset, 0));
  // Match the area's floor, then follow five of every six levels earned
  // above it. Apply rank and ascension only once, after the regional curve.
  const aboveFloor = Math.max(0, plv - zlv);
  return clamp(zlv + Math.round(aboveFloor * 5 / 6) + off, 1, 100);
}

/**
 * Grind-resistant EXP scaling: full/bonus EXP against equal-or-stronger foes,
 * diminishing returns when farming far below your current level.
 */
export function effectiveExpReward(baseExp, foeLevel, playerLevel) {
  const base = Math.max(1, Math.round(fin(baseExp, 10)));
  const flv = Math.max(1, Math.round(fin(foeLevel, 1)));
  const plv = Math.max(1, Math.round(fin(playerLevel, 1)));
  const diff = flv - plv;
  if (diff >= 0) return Math.round(base * Math.min(1.85, 1 + diff * 0.08));
  const penalty = Math.max(0.32, 1 - Math.max(0, -diff - 2) * 0.12);
  return Math.max(1, Math.round(base * penalty));
}

export const MAX_WEAPON_LEVEL = 10;
export function weaponUpgradeCost(weaponLevel) {
  const lv = Math.max(0, Math.round(fin(weaponLevel, 0)));
  if (lv >= MAX_WEAPON_LEVEL) return null;
  return Math.round(75 * Math.pow(1.42, lv));
}

function defaultState() {
  const attrs = {};
  for (const a of ATTRIBUTE_DEFS) attrs[a.id] = a.base;
  return {
    v: 1,
    level: 1,
    exp: 0,
    totalExp: 0,
    echoes: 0,
    weaponLevel: 0,
    mountUnlocked: false,
    statPoints: 0,
    skillPoints: 0,
    bonusSkillPoints: 0,
    conqueredCount: 0,
    attrs,
    skills: [],
    kills: { mobs: 0, elites: 0, minibosses: 0, bosses: 0 },
  };
}

function sanitizeState(raw) {
  const d = defaultState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return d;
  d.level = clamp(Math.round(fin(raw.level, 1)), 1, 100);
  d.exp = Math.max(0, Math.round(fin(raw.exp, 0)));
  d.totalExp = Math.max(0, Math.round(fin(raw.totalExp, 0)));
  d.echoes = Math.max(0, Math.round(fin(raw.echoes, 0)));
  d.weaponLevel = clamp(Math.round(fin(raw.weaponLevel, 0)), 0, MAX_WEAPON_LEVEL);
  d.mountUnlocked = !!raw.mountUnlocked;
  d.statPoints = Math.max(0, Math.round(fin(raw.statPoints, 0)));
  d.skillPoints = Math.max(0, Math.round(fin(raw.skillPoints, 0)));
  d.bonusSkillPoints = Math.max(0, Math.round(fin(raw.bonusSkillPoints, 0)));
  d.conqueredCount = Math.max(0, Math.round(fin(raw.conqueredCount, 0)));
  for (const a of ATTRIBUTE_DEFS) {
    d.attrs[a.id] = clamp(Math.round(fin(raw.attrs?.[a.id], a.base)), a.base, a.max);
  }
  if (Array.isArray(raw.skills)) {
    const valid = new Set();
    for (const id of raw.skills) if (SKILL_BY_ID[id]) valid.add(id);
    d.skills = [...valid];
  }
  d.kills = {
    mobs: Math.max(0, Math.round(fin(raw.kills?.mobs, 0))),
    elites: Math.max(0, Math.round(fin(raw.kills?.elites, 0))),
    minibosses: Math.max(0, Math.round(fin(raw.kills?.minibosses, 0))),
    bosses: Math.max(0, Math.round(fin(raw.kills?.bosses, 0))),
  };
  return d;
}

/**
 * Persistent RPG Progression, 6-Attribute Scaling & 3-Branch Skill Tree.
 * Guarantees 1.0x / 0-bonus identity at baseline Lv 1 with default attributes (10 each) and 0 skills.
 */
export class Progression {
  constructor(storage = globalThis.localStorage ?? null, events = null) {
    this.storage = storage;
    this.events = events;
    this._onChange = [];
    this.state = this._load();
    this._derivedCache = null;
  }

  _load() {
    try {
      if (this.storage && typeof this.storage.getItem === 'function') {
        const raw = this.storage.getItem(PROGRESSION_KEY);
        if (typeof raw === 'string' && raw) return sanitizeState(JSON.parse(raw));
      }
    } catch {
      /* fallback clean state */
    }
    return defaultState();
  }

  _save() {
    this._derivedCache = null;
    try {
      if (this.storage && typeof this.storage.setItem === 'function') {
        this.storage.setItem(PROGRESSION_KEY, JSON.stringify(this.state));
      }
    } catch {
      /* ignore private mode / quota errors */
    }
    for (const fn of this._onChange) fn(this.snapshot());
  }

  reload() {
    this.state = this._load();
    this._derivedCache = null;
    for (const fn of this._onChange) fn(this.snapshot());
  }

  onChange(fn) {
    if (typeof fn === 'function') this._onChange.push(fn);
  }

  get level() { return this.state.level; }
  get exp() { return this.state.exp; }
  get expToNext() { return xpForLevel(this.state.level); }
  get echoes() { return this.state.echoes; }
  get weaponLevel() { return this.state.weaponLevel; }
  get nextWeaponCost() { return weaponUpgradeCost(this.state.weaponLevel); }
  get mountUnlocked() { return !!this.state.mountUnlocked; }
  get statPoints() { return this.state.statPoints; }
  get skillPoints() { return this.state.skillPoints; }
  get rank() { return computeLedgerRank(this.state, this.state.conqueredCount ?? 0); }

  setConqueredCount(count) {
    const n = Math.max(0, Math.round(fin(count, 0)));
    if (n === this.state.conqueredCount) return this.rank;
    this.state.conqueredCount = n;
    this._save();
    return this.rank;
  }

  addSkillPoints(amount = 1, source = 'remembrance') {
    const gain = Math.max(0, Math.round(fin(amount, 0)));
    if (!(gain > 0)) return { gained: 0, skillPoints: this.state.skillPoints };
    this.state.skillPoints += gain;
    this.state.bonusSkillPoints = Math.max(0, fin(this.state.bonusSkillPoints, 0)) + gain;
    this._save();
    this.events?.emit?.('player:skillPoints', { gained: gain, skillPoints: this.state.skillPoints, source });
    return { gained: gain, skillPoints: this.state.skillPoints };
  }

  unlockMount() {
    if (this.state.mountUnlocked) return false;
    this.state.mountUnlocked = true;
    this._save();
    this.events?.emit?.('player:mountUnlock', { mountUnlocked: true });
    return true;
  }

  addEchoes(amount, source = 'combat') {
    const gain = Math.max(0, Math.round(fin(amount, 0)));
    if (!(gain > 0)) return { gained: 0, echoes: this.state.echoes };
    this.state.echoes += gain;
    this._save();
    this.events?.emit?.('player:echoes', { gained: gain, echoes: this.state.echoes, source });
    return { gained: gain, echoes: this.state.echoes };
  }

  spendEchoes(amount) {
    const cost = Math.max(0, Math.round(fin(amount, 0)));
    if (!(cost > 0) || this.state.echoes < cost) return false;
    this.state.echoes -= cost;
    this._save();
    this.events?.emit?.('player:echoes', { gained: -cost, echoes: this.state.echoes, source: 'spend' });
    return true;
  }

  upgradeWeapon() {
    const cost = weaponUpgradeCost(this.state.weaponLevel);
    if (cost == null) return { ok: false, reason: 'max', weaponLevel: this.state.weaponLevel };
    if (this.state.echoes < cost) return { ok: false, reason: 'echoes', cost, echoes: this.state.echoes };
    this.state.echoes -= cost;
    this.state.weaponLevel += 1;
    this._save();
    this.events?.emit?.('player:weaponUpgrade', { weaponLevel: this.state.weaponLevel, spent: cost, echoes: this.state.echoes });
    return { ok: true, weaponLevel: this.state.weaponLevel, spent: cost, mult: 1 + this.state.weaponLevel * 0.12 };
  }

  hasSkill(id) {
    return this.state.skills.includes(id);
  }

  canUnlockSkill(id) {
    const def = SKILL_BY_ID[id];
    if (!def || this.hasSkill(id) || this.state.skillPoints < 1) return false;
    return !def.req || this.hasSkill(def.req);
  }

  unlockSkill(id) {
    if (!this.canUnlockSkill(id)) return false;
    this.state.skillPoints -= 1;
    this.state.skills.push(id);
    this._save();
    return true;
  }

  upgradeAttr(id) {
    const def = ATTRIBUTE_DEFS.find((a) => a.id === id);
    if (!def || this.state.statPoints < 1) return false;
    const cur = this.state.attrs[id] ?? def.base;
    if (cur >= def.max) return false;
    this.state.statPoints -= 1;
    this.state.attrs[id] = cur + 1;
    this._save();
    return true;
  }

  /** Award EXP and process multi-level-up rollovers cleanly. Returns { gained, leveledUp, levelsGained, level }. */
  grantExp(amount, source = 'combat') {
    const gain = Math.max(0, Math.round(fin(amount, 0)));
    if (!(gain > 0)) return { gained: 0, leveledUp: false, levelsGained: 0, level: this.state.level };
    const s = this.state;
    if (source === 'skeleton' || source === 'mob' || source === 'normal') s.kills.mobs++;
    else if (source === 'elite') { s.kills.elites++; s.kills.mobs++; }
    else if (source === 'miniboss') { s.kills.minibosses++; s.kills.mobs++; }
    else if (source === 'boss') s.kills.bosses++;

    s.exp += gain;
    s.totalExp += gain;
    let gainedLevels = 0;
    while (s.level < 100 && s.exp >= xpForLevel(s.level)) {
      s.exp -= xpForLevel(s.level);
      s.level += 1;
      s.statPoints += 1;
      s.skillPoints += 1;
      gainedLevels += 1;
    }
    this._save();
    this.events?.emit?.('player:exp', { gained: gain, exp: s.exp, next: xpForLevel(s.level), level: s.level, source });
    if (gainedLevels > 0) {
      this.events?.emit?.('player:levelUp', {
        level: s.level,
        levelsGained: gainedLevels,
        statPoints: s.statPoints,
        skillPoints: s.skillPoints,
      });
    }
    return { gained: gain, leveledUp: gainedLevels > 0, levelsGained: gainedLevels, level: s.level };
  }

  /** Refund spent Attribute & Skill points while preserving Level & EXP (for experimentation / builds). */
  respec() {
    const s = this.state;
    const earned = Math.max(0, s.level - 1);
    for (const a of ATTRIBUTE_DEFS) s.attrs[a.id] = a.base;
    s.skills = [];
    s.statPoints = earned;
    s.skillPoints = earned + Math.max(0, fin(s.bonusSkillPoints, 0));
    this._save();
    return true;
  }

  /** Reset full progression back to fresh Lv 1 (used in Sandbox Reset / Wipe Save). */
  resetAll() {
    this.state = defaultState();
    this._save();
    return true;
  }

  /** Compute active combat modifiers (all neutral at base Lv 1). */
  derived() {
    if (this._derivedCache) return this._derivedCache;
    const a = this.state.attrs;
    const vig = Math.max(0, (a.vigor ?? 10) - 10);
    const str = Math.max(0, (a.strength ?? 10) - 10);
    const dex = Math.max(0, (a.dexterity ?? 10) - 10);
    const intg = Math.max(0, (a.intelligence ?? 10) - 10);
    const fai = Math.max(0, (a.faith ?? 10) - 10);
    const end = Math.max(0, (a.endurance ?? 10) - 10);
    const has = (id) => this.state.skills.includes(id);
    const wLv = Math.max(0, fin(this.state.weaponLevel, 0));

    const out = Object.freeze({
      weaponLevel: wLv,
      weaponMult: 1 + wLv * 0.12,
      weaponPoiseMult: 1 + wLv * 0.03,
      maxHpBonus: vig * 14,
      poiseResist: vig * 0.4,
      maxGuardBonus: end * 8,
      flaskBonus: has('shd_flask') ? 1 : 0,
      flaskHealBonus: vig * 3 + (has('shd_flask') ? 18 : 0),
      meleeMult: (1 + str * 0.025 + dex * 0.025) * (has('blade_edge') ? 1.12 : 1),
      heavyMult: (1 + str * 0.035) * (has('blade_tempest') ? 1.20 : 1),
      spellMult: (1 + intg * 0.045) * (has('arc_mind') ? 1.18 : 1) * (has('arc_nova') ? 1.22 : 1),
      faithMult: (1 + fai * 0.045) * (has('arc_mind') ? 1.18 : 1) * (has('arc_nova') ? 1.22 : 1),
      statusMult: 1 + fai * 0.035,
      healMult: 1 + fai * 0.02,
      poiseMult: (1 + str * 0.025) * (has('blade_crush') ? 1.22 : 1),
      atkSpeedMult: Math.min(1.42, 1 + dex * 0.012 + (has('arc_conduit') ? 0.12 : 0)),
      critAdd: dex * 0.04 + (has('blade_riposte') ? 0.35 : 0),
      spiritMult: 1 + intg * 0.025 + (has('arc_conduit') ? 0.28 : 0),
      guardRegenMult: 1 + end * 0.03 + (has('shd_strider') ? 0.18 : 0),
      sprintMult: has('shd_strider') ? 1.10 : 1.0,
      critWinMult: has('shd_ghost') ? 1.25 : 1.0,
      iframeBonus: has('shd_ghost') ? 0.05 : 0,
      parryHeal: has('blade_riposte') ? 15 : 0,
      killHealFrac: has('arc_siphon') ? 0.04 : 0,
      mountMult: 1 + end * 0.04 + (has('shd_steed') ? 0.30 : 0),
      splashBonus: has('arc_nova') ? 0.30 : 0,
    });
    this._derivedCache = out;
    return out;
  }

  snapshot() {
    const s = this.state;
    return {
      level: s.level,
      exp: s.exp,
      next: xpForLevel(s.level),
      totalExp: s.totalExp,
      echoes: s.echoes,
      weaponLevel: s.weaponLevel,
      nextWeaponCost: weaponUpgradeCost(s.weaponLevel),
      mountUnlocked: !!s.mountUnlocked,
      statPoints: s.statPoints,
      skillPoints: s.skillPoints,
      rank: this.rank,
      attrs: { ...s.attrs },
      skills: [...s.skills],
      kills: { ...s.kills },
      derived: this.derived(),
    };
  }
}
