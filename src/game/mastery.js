// Weapon, Weapon-Family & Technique/Sub-Weapon Mastery Ranks (`src/game/mastery.js`).
// Driven deterministically by landed combat events (hits, kills, parries, executions, skill casts)
// and persisted in gcd.mastery.v1. At rank 0 (fresh save / clean rush), derived() is strictly 1.0/0.

export const MASTERY_KEY = 'gcd.mastery.v1';
export const MAX_WEAPON_RANK = 5;
export const MAX_SKILL_RANK = 3;

export function masteryXpForRank(rank) {
  const r = Math.max(1, Math.round(Number(rank) || 1));
  return Math.floor(120 * Math.pow(1.65, r - 1));
}

/** Deterministic weapon family mapping from gear item/sword ID. */
export function inferWeaponFamily(weaponId = 'today') {
  const id = String(weaponId || 'today').toLowerCase();
  if (id.includes('katana') || id.includes('odachi') || id.includes('rivers') || id.includes('malenia') || id.includes('serpentbone') || id.includes('dragonscale') || id.includes('meteoric') || id.includes('dadao')) return 'katana';
  if (id.includes('bow') || id.includes('arbalest') || id.includes('crossbow')) return 'bow';
  if (id.includes('wand') || id.includes('staff') || id.includes('seal') || id.includes('scepter') || id.includes('torch') || id.includes('azur') || id.includes('lusat') || id.includes('academy') || id.includes('frenzied') || id.includes('gravel') || id.includes('briar') || id.includes('carian')) return 'catalyst';
  if (id.includes('spear') || id.includes('glaive') || id.includes('scythe') || id.includes('trident') || id.includes('gransax') || id.includes('vyke') || id.includes('sickle')) return 'polearm';
  if (id.includes('greatsword') || id.includes('voidgs') || id.includes('axe') || id.includes('hammer') || id.includes('crusher') || id.includes('flail') || id.includes('star') || id.includes('blasphemous') || id.includes('darkmoon') || id.includes('maliketh') || id.includes('starscourge') || id.includes('godslayer') || id.includes('fang')) return 'heavy';
  if (id.includes('dagger') || id.includes('twinblade') || id.includes('poleblade') || id.includes('peeler') || id.includes('euporia') || id.includes('claws') || id.includes('pata') || id.includes('ornamental')) return 'twinblade';
  if (id.includes('whip') || id.includes('urumi') || id.includes('shotel') || id.includes('chakram') || id.includes('mantis') || id.includes('needle')) return 'exotic';
  return 'sword';
}

const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

function blankState() {
  return { v: 1, weapons: {}, families: {}, skills: {} };
}

function cleanBucket(obj, maxRank) {
  const out = {};
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
  for (const [k, val] of Object.entries(obj)) {
    if (typeof k !== 'string' || !k || !val || typeof val !== 'object') continue;
    const rank = Math.max(0, Math.min(maxRank, Math.round(fin(val.rank, 0))));
    const xp = Math.max(0, Math.round(fin(val.xp, 0)));
    out[k] = { rank, xp };
  }
  return out;
}

function sanitizeState(raw) {
  const out = blankState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  out.weapons = cleanBucket(raw.weapons, MAX_WEAPON_RANK);
  out.families = cleanBucket(raw.families, MAX_WEAPON_RANK);
  out.skills = cleanBucket(raw.skills, MAX_SKILL_RANK);
  return out;
}

function addXp(bucket, id, gain, maxRank) {
  if (!id || !(gain > 0)) return { leveled: false, rank: 0, xp: 0 };
  const cur = (bucket[id] ??= { rank: 0, xp: 0 });
  if (cur.rank >= maxRank) return { leveled: false, rank: cur.rank, xp: cur.xp };
  cur.xp += Math.round(gain);
  let leveled = false;
  while (cur.rank < maxRank && cur.xp >= masteryXpForRank(cur.rank + 1)) {
    cur.xp -= masteryXpForRank(cur.rank + 1);
    cur.rank += 1;
    leveled = true;
  }
  return { leveled, rank: cur.rank, xp: cur.xp };
}

export class Mastery {
  constructor(storage = globalThis.localStorage ?? null, events = null) {
    this.storage = storage;
    this.events = events;
    this.state = this._load();
  }

  _load() {
    try {
      const raw = this.storage?.getItem?.(MASTERY_KEY);
      if (typeof raw === 'string' && raw) return sanitizeState(JSON.parse(raw));
    } catch { /* fallback clean */ }
    return blankState();
  }

  _save() {
    try {
      this.storage?.setItem?.(MASTERY_KEY, JSON.stringify(this.state));
    } catch { /* ignore */ }
  }

  reload() { this.state = this._load(); }
  reset() { this.state = blankState(); this._save(); }
  exportState() { return JSON.parse(JSON.stringify(this.state)); }
  importState(raw) { this.state = sanitizeState(raw); this._save(); }

  /** Award mastery XP to both the individual weapon and its archetype family. */
  recordCombat(weaponId = 'today', xpGain = 8, kind = 'hit') {
    const wid = String(weaponId || 'today');
    const fam = inferWeaponFamily(wid);
    const wRes = addXp(this.state.weapons, wid, xpGain, MAX_WEAPON_RANK);
    const fRes = addXp(this.state.families, fam, Math.ceil(xpGain * 0.75), MAX_WEAPON_RANK);
    this._save();
    if (wRes.leveled || fRes.leveled) {
      this.events?.emit?.('player:masteryUp', { weaponId: wid, family: fam, weaponRank: wRes.rank, familyRank: fRes.rank, kind });
    }
    return { weaponRank: wRes.rank, familyRank: fRes.rank, leveled: wRes.leveled || fRes.leveled };
  }

  recordSkillUse(skillId, xpGain = 14) {
    if (!skillId) return { rank: 0, leveled: false };
    const sRes = addXp(this.state.skills, String(skillId), xpGain, MAX_SKILL_RANK);
    this._save();
    if (sRes.leveled) {
      this.events?.emit?.('player:masteryUp', { skillId: String(skillId), skillRank: sRes.rank, kind: 'skill' });
    }
    return sRes;
  }

  getWeaponRank(weaponId = 'today') {
    return this.state.weapons[String(weaponId || 'today')]?.rank ?? 0;
  }

  getFamilyRank(weaponId = 'today') {
    const fam = inferWeaponFamily(weaponId);
    return this.state.families[fam]?.rank ?? 0;
  }

  getSkillRank(skillId) {
    return skillId ? (this.state.skills[String(skillId)]?.rank ?? 0) : 0;
  }

  weaponProgress(weaponId = 'today') {
    const cur = this.state.weapons[String(weaponId || 'today')] ?? { rank: 0, xp: 0 };
    const next = cur.rank < MAX_WEAPON_RANK ? masteryXpForRank(cur.rank + 1) : null;
    return { rank: cur.rank, xp: cur.xp, next, maxRank: MAX_WEAPON_RANK, family: inferWeaponFamily(weaponId) };
  }

  /** Derived buildModifiers slice (strictly 1.0/0 at rank 0). */
  derived(weaponId = 'today', techniqueId = null, subWeaponId = null) {
    const wR = this.getWeaponRank(weaponId);
    const fR = this.getFamilyRank(weaponId);
    const techR = this.getSkillRank(techniqueId);
    const subR = this.getSkillRank(subWeaponId);

    const effWeaponRank = Math.max(wR, Math.floor(fR * 0.6));
    const weaponDmgMult = 1 + effWeaponRank * 0.03; // up to +15%
    const heavyMult = wR >= 2 ? 1.06 : 1.0;
    const poiseDmgMult = wR >= 3 ? 1.08 : 1.0;
    const statusMult = wR >= 4 ? 1.12 : 1.0;
    const techCostDelta = techR >= 2 ? -0.10 : 0;
    const subUseAdd = subR >= 3 ? 1 : 0;

    return {
      weaponRank: wR,
      familyRank: fR,
      techRank: techR,
      subRank: subR,
      weaponDmgMult,
      heavyMult,
      poiseDmgMult,
      statusMult,
      techCostDelta,
      subUseAdd,
    };
  }
}
