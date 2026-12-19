import { SLOTS, SWORD_PARAM, getItem } from '../entities/player/gear/index.js';
import { DEFAULT_LOOK, HERO_LOOKS } from '../entities/player/gear/looks.js';
import { MAGE_LOOKS } from '../entities/player/gear/mage.js';
import { ELDEN_LOOKS, ELDEN_ITEMS } from '../entities/player/gear/eldenSets.js';
import { LEGENDARY_LOOKS, LEGENDARY_ITEMS } from '../entities/player/gear/legendarySets.js';
import { GRAND_LOOKS, GRAND_ITEMS } from '../entities/player/gear/grandLooks.js';
import { GRAND_WEAPON_ITEMS } from '../entities/player/gear/grandWeapons.js';
import { REF11_LOOKS } from '../entities/player/gear/ref11.js';
import { SAMURAI_V1_ITEMS, SAMURAI_V1_COSTUME_ID, KATANA_V1_WEAPON_ID } from '../entities/player/gear/samuraiV1.js';
import { getWeaponSpec } from '../entities/player/gear/arsenal.js';
import { ARMOR_METALS, METAL_IDS, DEFAULT_METAL } from '../entities/player/gear/metals.js';
import { ACTIVE_TECHNIQUES, ACTIVE_TECHNIQUE_IDS, DEFAULT_TECHNIQUE, PASSIVE_TECHNIQUES, getTechnique } from './techniques.js';
import { DEFAULT_SUB_WEAPON, SUB_WEAPONS, SUB_WEAPON_IDS, getSubWeapon } from './subWeapons.js';

const ALL_LOOKS = Object.freeze({ ...HERO_LOOKS, ...MAGE_LOOKS, ...ELDEN_LOOKS, ...LEGENDARY_LOOKS, ...GRAND_LOOKS, ...REF11_LOOKS });
const ALL_LOOK_IDS = Object.freeze(Object.keys(ALL_LOOKS));

// Progression-gated cosmetics & technique loadout (Armory). Evaluates unlocks dynamically from
// Records & Unlocks, and persists the chosen outfit preset, modular gear slots, weapon, armor
// metal coating, and active technique in localStorage (`gcd.cosmetics.v1`). Explicit URL switches
// (`?heroLook=`, `?sword=`, `?metal=`, `?technique=`) override for the active page load only.

export const COSMETICS_KEY = 'gcd.cosmetics.v1';
export const DEFAULT_SWORD = 'today';
export { DEFAULT_TECHNIQUE };
export const FREE_ARMORY = true; // temporary free-preview mode so all outfits, pieces, blades, metals & techniques can be tried immediately

export const CRAFT_TABS = Object.freeze([
  Object.freeze({ id: 'look', label: 'Look' }),
  Object.freeze({ id: 'weapon', label: 'Weapon' }),
  Object.freeze({ id: 'head', label: 'Helm' }),
  Object.freeze({ id: 'shoulders', label: 'Shoulders' }),
  Object.freeze({ id: 'chest', label: 'Chest' }),
  Object.freeze({ id: 'arms', label: 'Gloves' }),
  Object.freeze({ id: 'waist', label: 'Waist' }),
  Object.freeze({ id: 'legs', label: 'Boots' }),
  Object.freeze({ id: 'back', label: 'Cloak' }),
  Object.freeze({ id: 'technique', label: 'Technique' }),
]);

const SWORD_NAMES = Object.freeze({
  today: "Wanderer's Longsword",
  sheet: 'Moonlit Sheet',
  ribbon: 'Ribbon Blade',
  crescent: 'Crescent Moonblade',
  knight: 'Knight Crystal Sword',
  'sword-dagger': 'Paired Sword & Dagger',
  daggers: 'Shadow Twin Daggers',
  poison: 'Venomfang (Poison Sword)',
  blood: 'Crimson Leech (Blood Sword)',
  greatsword: 'Colossus Greatsword',
  spear: 'Moonpiercer Spear',
  odachi: 'Ashwind Odachi',
  wand: 'Starcaller Wand',
  staff: 'Astral Greatstaff',
  ashjian: 'Ashen Jian',
  redsaber: 'Blade of Red Light',
  moonblade: 'Sleeping Blade',
  seal: 'Sovereign Chime Seal',
  voidgs: 'Abyssal Flame Greatsword',
  scythe: 'Ethereal Reaper Scythe',
  glaive: 'Emerald Moon Glaive',
  axe: 'Emerald Runecrest Double Axe',
  trident: 'Cosmic Hourglass Staff',
  bow: 'Celestial Winged Bow',
  [KATANA_V1_WEAPON_ID]: 'Katana V1',
  ...Object.fromEntries(GRAND_WEAPON_ITEMS.map((w) => [w.id.replace('grand.', '').toLowerCase(), w.name])),
});

const SWORD_BY_ITEM = Object.freeze(Object.fromEntries(Object.entries(SWORD_PARAM).map(([k, v]) => [v, k])));
const NULLABLE_SLOTS = new Set(['head', 'shoulders', 'waist', 'back']);
const NONE_LABELS = Object.freeze({ head: 'Bare Head', shoulders: 'Unarmored', waist: 'None', back: 'None' });
const SET_LABELS = Object.freeze({ shroud: 'Shroud', wanderer: 'Wanderer', base: 'Undersuit', moon: 'Moonlit', swallow: 'Swallow', warden: 'Warden', ref11: 'Costume 11', mage: 'Arcanist', elden: 'Vanguard Orders', arsenal: 'Arsenal', monarch: 'Monarch', lionKnight: 'Lion Knight', samurai: 'Samurai', samuraiV1: 'Samurai V1', ronin: 'Ronin', crimsonAssassin: 'Assassin', ranger: 'Ranger', beastcrest: 'Beastcrest', grand: 'Grand Collection' });

const eldenFor = (s) => ELDEN_ITEMS.filter((i) => i.slot === s).map((i) => i.id);
const legendaryFor = (s) => LEGENDARY_ITEMS.filter((i) => i.slot === s).map((i) => i.id);
const grandFor = (s) => GRAND_ITEMS.filter((i) => i.slot === s).map((i) => i.id);
const samuraiV1For = (s) => SAMURAI_V1_ITEMS.filter((i) => i.slot === s).map((i) => i.id);
const SLOT_IDS = Object.freeze({
  head: Object.freeze(['shroud.hood', null, 'moon.crown', 'moon.crownShaded', 'swallow.tail', 'swallow.tailShaded', 'warden.band', 'warden.bandShaded', 'ref11.hood', 'mage.hat', 'mage.hatShaded', ...eldenFor('head'), ...legendaryFor('head'), ...samuraiV1For('head'), ...grandFor('head')]),
  shoulders: Object.freeze([null, 'wanderer.pauldron', 'warden.pauldron', 'mage.pauldrons', ...eldenFor('shoulders'), ...legendaryFor('shoulders'), ...samuraiV1For('shoulders'), ...grandFor('shoulders')]),
  chest: Object.freeze(['shroud.tunic', 'wanderer.coat', 'base.chest', 'moon.robe', 'swallow.jacket', 'warden.cuirass', 'ref11.tunic', 'mage.robe', ...eldenFor('chest'), ...legendaryFor('chest'), ...samuraiV1For('chest'), ...grandFor('chest')]),
  arms: Object.freeze(['shroud.arms', 'wanderer.arms', 'base.arms', 'moon.sleeves', 'swallow.arms', 'warden.arms', 'ref11.arms', 'mage.arms', ...eldenFor('arms'), ...legendaryFor('arms'), ...samuraiV1For('arms'), ...grandFor('arms')]),
  waist: Object.freeze(['wanderer.skirt', null, 'moon.skirt', 'swallow.tails', 'warden.skirt', 'ref11.skirt', 'mage.skirt', ...eldenFor('waist'), ...legendaryFor('waist'), ...samuraiV1For('waist'), ...grandFor('waist')]),
  legs: Object.freeze(['wanderer.legs', 'base.legs', 'warden.legs', 'ref11.legs', 'mage.boots', ...eldenFor('legs'), ...legendaryFor('legs'), ...samuraiV1For('legs'), ...grandFor('legs')]),
  back: Object.freeze(['shroud.cloak', 'wanderer.cape', null, 'swallow.scarf', 'warden.mantle', 'ref11.cloak', 'mage.cape', ...eldenFor('back'), ...legendaryFor('back'), ...samuraiV1For('back'), ...grandFor('back')]),
  weapon: Object.freeze([
    'wanderer.sword', 'moon.sheet', 'moon.ribbon', 'moon.crescent', 'knight.sword', KATANA_V1_WEAPON_ID,
    'arsenal.swordDagger', 'arsenal.twinDaggers', 'arsenal.poisonSword', 'arsenal.bloodSucker',
    'arsenal.greatsword', 'arsenal.spear', 'arsenal.katana', 'arsenal.wand', 'arsenal.staff',
    'arsenal.ashJian', 'arsenal.bloodSaber', 'arsenal.moonKatana', 'arsenal.sacredSeal',
    'arsenal.purpleGreatsword', 'arsenal.reaperScythe', 'arsenal.crescentGlaive',
    'arsenal.emeraldAxe', 'arsenal.cosmicStaff', 'arsenal.celestialBow',
    ...GRAND_WEAPON_ITEMS.map((w) => w.id),
  ]),
});

const clears = (r, id) => Number(r?.best?.(id)?.clears ?? 0) > 0;
const levelEntries = (r) => Object.values(r?.data?.levels ?? {});
const clearedCount = (r) => levelEntries(r).filter((e) => Number(e?.clears ?? 0) > 0).length;
const hasGrade = (r, grades) => {
  const rushG = r?.rushBest?.()?.bestGrade?.grade;
  if (rushG && grades.includes(rushG)) return true;
  return levelEntries(r).some((e) => grades.includes(e?.bestGrade?.grade));
};
const rushOrRankS = (r) => Number(r?.rushBest?.()?.clears ?? 0) > 0 || hasGrade(r, ['S']);

const OUTFIT_RULES = Object.freeze({
  shroud: { hint: '', check: () => true },
  robe: { hint: 'Clear Cinderwood Hollow or Ashfall Courtyard', check: (r) => clears(r, 'cinderwood') || clears(r, 'ash') },
  'robe-shade': { hint: 'Clear Cinderwood Hollow or Ashfall Courtyard', check: (r) => clears(r, 'cinderwood') || clears(r, 'ash') },
  swallow: { hint: 'Clear Foxfire Terrace or Windless Grove', check: (r) => clears(r, 'fox') || clears(r, 'grove') },
  'swallow-shade': { hint: 'Clear Foxfire Terrace or Windless Grove', check: (r) => clears(r, 'fox') || clears(r, 'grove') },
  warden: { hint: 'Clear Obsidian Throne or Veiled Crossing', check: (r) => clears(r, 'starless') || clears(r, 'veil') },
  'warden-shade': { hint: 'Clear Obsidian Throne or Veiled Crossing', check: (r) => clears(r, 'starless') || clears(r, 'veil') },
  arcanist: { hint: 'Clear Hall of Falling Script or Veiled Crossing', check: (r) => clears(r, 'code') || clears(r, 'veil') },
  'arcanist-shade': { hint: 'Clear Hall of Falling Script or Veiled Crossing', check: (r) => clears(r, 'code') || clears(r, 'veil') },
  carian: { hint: '', check: () => true },
  wolf: { hint: '', check: () => true },
  confessor: { hint: '', check: () => true },
  crucible: { hint: '', check: () => true },
  monarch: { hint: '', check: () => true },
  'lion-knight': { hint: '', check: () => true },
  samurai: { hint: '', check: () => true },
  ronin: { hint: '', check: () => true },
  'crimson-assassin': { hint: '', check: () => true },
  ranger: { hint: '', check: () => true },
  beastcrest: { hint: '', check: () => true },
  ref11: { hint: 'Clear The Last Foundry or any 3 worlds', check: (r) => clearedCount(r) >= 3 || clears(r, 'foundry') },
  tripo: { hint: '', check: () => true },
  [SAMURAI_V1_COSTUME_ID]: { hint: '', check: () => true },
});

const SWORD_RULES = Object.freeze({
  today: { hint: '', check: () => true },
  knight: { hint: '', check: () => true },
  [KATANA_V1_WEAPON_ID]: { hint: '', check: () => true },
  sheet: { hint: 'Clear any 3 worlds', check: (r) => clearedCount(r) >= 3 },
  ribbon: { hint: 'Earn Rank A or S on any boss', check: (r) => hasGrade(r, ['A', 'S']) },
  crescent: { hint: 'Earn Rank S on any boss or clear Boss Rush', check: rushOrRankS },
  'sword-dagger': { hint: 'Earn Rank A or S on any boss', check: (r) => hasGrade(r, ['A', 'S']) },
  daggers: { hint: 'Clear Foxfire Terrace or Windless Grove', check: (r) => clears(r, 'fox') || clears(r, 'grove') },
  poison: { hint: 'Clear Windless Grove or Foxfire Terrace', check: (r) => clears(r, 'grove') || clears(r, 'fox') },
  blood: { hint: 'Clear Ashfall Courtyard or Obsidian Throne', check: (r) => clears(r, 'ash') || clears(r, 'starless') },
  greatsword: { hint: 'Clear Obsidian Throne', check: (r) => clears(r, 'starless') },
  spear: { hint: 'Clear Skybreak Ring or Cinderwood Hollow', check: (r) => clears(r, 'ring') || clears(r, 'cinderwood') },
  odachi: { hint: 'Clear Windless Grove', check: (r) => clears(r, 'grove') },
  wand: { hint: 'Clear Hall of Falling Script', check: (r) => clears(r, 'code') },
  staff: { hint: 'Clear Halcyon Plaza or Veiled Crossing', check: (r) => clears(r, 'city') || clears(r, 'veil') },
  ashjian: { hint: '', check: () => true },
  redsaber: { hint: '', check: () => true },
  moonblade: { hint: '', check: () => true },
  seal: { hint: '', check: () => true },
  voidgs: { hint: '', check: () => true },
  scythe: { hint: '', check: () => true },
  glaive: { hint: '', check: () => true },
  axe: { hint: '', check: () => true },
  trident: { hint: '', check: () => true },
  bow: { hint: '', check: () => true },
});

const FREE_RULE = Object.freeze({ hint: '', check: () => true });

const METAL_RULES = Object.freeze({
  'as-forged': FREE_RULE,
  iron: FREE_RULE,
  steel: FREE_RULE,
  bronze: FREE_RULE,
  silver: { hint: 'Clear any 1 world', check: (r) => clearedCount(r) >= 1 },
  gold: { hint: 'Clear any 2 worlds', check: (r) => clearedCount(r) >= 2 },
  moonsteel: OUTFIT_RULES.robe,
  nightglass: { hint: 'Earn Rank A or S on any boss', check: (r) => hasGrade(r, ['A', 'S']) },
  bloodiron: { hint: 'Earn Rank A or S on any boss', check: (r) => hasGrade(r, ['A', 'S']) },
  ossite: { hint: 'Clear any 3 worlds', check: (r) => clearedCount(r) >= 3 },
  emberstone: { hint: 'Earn Rank S on any boss or clear Boss Rush', check: rushOrRankS },
  dragonscale: { hint: 'Earn Rank S on any boss or clear Boss Rush', check: rushOrRankS },
});

function ruleForSlotItem(slot, itemId) {
  if (itemId == null) return FREE_RULE;
  if (slot === 'weapon') return SWORD_RULES[SWORD_BY_ITEM[itemId]] ?? FREE_RULE;
  if (itemId.startsWith('moon.')) return itemId === 'moon.crownShaded' ? OUTFIT_RULES['robe-shade'] : OUTFIT_RULES.robe;
  if (itemId.startsWith('swallow.')) return itemId === 'swallow.tailShaded' ? OUTFIT_RULES['swallow-shade'] : OUTFIT_RULES.swallow;
  if (itemId.startsWith('warden.')) return itemId === 'warden.bandShaded' ? OUTFIT_RULES['warden-shade'] : OUTFIT_RULES.warden;
  if (itemId.startsWith('mage.')) return itemId === 'mage.hatShaded' ? OUTFIT_RULES['arcanist-shade'] : OUTFIT_RULES.arcanist;
  return FREE_RULE;
}

function validSlotValue(slot, itemId) {
  if (!SLOTS.includes(slot)) return false;
  if (itemId === null) return NULLABLE_SLOTS.has(slot);
  return typeof itemId === 'string' && SLOT_IDS[slot].includes(itemId);
}

function parseUrlOverrides(search) {
  let q = null;
  try {
    q = new URLSearchParams(search ?? '');
  } catch {
    return { urlLook: null, urlSword: null, urlMetal: null, urlTechnique: undefined, urlSubWeapon: undefined };
  }
  const rawLook = (q.get('heroLook') ?? q.get('herolook') ?? '').trim().toLowerCase();
  const rawSword = (q.get('sword') ?? '').trim().toLowerCase();
  const rawMetal = (q.get('metal') ?? '').trim().toLowerCase();
  const rawTech = (q.get('technique') ?? '').trim();
  const matchedTech = ACTIVE_TECHNIQUE_IDS.find((id) => id.toLowerCase() === rawTech.toLowerCase()) ?? null;
  const urlTechnique = rawTech.toLowerCase() === 'none' ? null : matchedTech ?? undefined;
  const rawSub = (q.get('sub') ?? q.get('subweapon') ?? '').trim();
  const matchedSub = SUB_WEAPON_IDS.find((id) => id.toLowerCase() === rawSub.toLowerCase()) ?? null;
  const urlSubWeapon = rawSub.toLowerCase() === 'none' ? null : matchedSub ?? undefined;
  return {
    urlLook: Object.hasOwn(ALL_LOOKS, rawLook) ? rawLook : null,
    urlSword: Object.hasOwn(SWORD_PARAM, rawSword) ? rawSword : null,
    urlMetal: Object.hasOwn(ARMOR_METALS, rawMetal) ? rawMetal : null,
    urlTechnique,
    urlSubWeapon,
  };
}

function sanitizeSlots(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [slot, val] of Object.entries(raw)) {
    if (validSlotValue(slot, val)) out[slot] = val;
  }
  return out;
}

function loadSaved(storage) {
  const fallback = { look: DEFAULT_LOOK, sword: DEFAULT_SWORD, metal: DEFAULT_METAL, slots: {}, technique: undefined, subWeapon: undefined };
  try {
    const raw = storage?.getItem?.(COSMETICS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const look = typeof parsed.look === 'string' && Object.hasOwn(ALL_LOOKS, parsed.look) ? parsed.look : DEFAULT_LOOK;
    const sword = typeof parsed.sword === 'string' && Object.hasOwn(SWORD_PARAM, parsed.sword) ? parsed.sword : DEFAULT_SWORD;
    const metal = typeof parsed.metal === 'string' && Object.hasOwn(ARMOR_METALS, parsed.metal) ? parsed.metal : DEFAULT_METAL;
    const slots = sanitizeSlots(parsed.slots);
    let technique = undefined;
    if (Object.hasOwn(parsed, 'technique')) {
      if (parsed.technique === null) technique = null;
      else if (typeof parsed.technique === 'string' && ACTIVE_TECHNIQUE_IDS.includes(parsed.technique)) technique = parsed.technique;
    }
    let subWeapon = undefined;
    if (Object.hasOwn(parsed, 'subWeapon')) {
      if (parsed.subWeapon === null) subWeapon = null;
      else if (typeof parsed.subWeapon === 'string' && SUB_WEAPON_IDS.includes(parsed.subWeapon)) subWeapon = parsed.subWeapon;
    }
    return { look, sword, metal, slots, technique, subWeapon };
  } catch {
    return fallback;
  }
}

/** Manages unlocked outfits, modular gear slots, blades, armor metals, active techniques & sub-weapons. */
export class Cosmetics {
  constructor(storage = globalThis.localStorage ?? null, records = null, search = globalThis.location?.search ?? '', opts = {}) {
    this.storage = storage;
    this.records = records;
    this.unlocks = opts?.unlocks ?? null;
    this.free = Boolean(opts?.free ?? FREE_ARMORY);
    const saved = loadSaved(storage);
    this.look = saved.look;
    this.sword = saved.sword;
    this.metal = saved.metal;
    this.slots = saved.slots;
    this.technique = saved.technique === undefined ? (this.free ? DEFAULT_TECHNIQUE : null) : saved.technique;
    this.subWeapon = saved.subWeapon === undefined ? (this.free ? DEFAULT_SUB_WEAPON : null) : saved.subWeapon;
    const { urlLook, urlSword, urlMetal, urlTechnique, urlSubWeapon } = parseUrlOverrides(search);
    this.urlLook = urlLook;
    this.urlSword = urlSword;
    this.urlMetal = urlMetal;
    this.urlTechnique = urlTechnique;
    this.urlSubWeapon = urlSubWeapon;
  }

  /** Re-read saved cosmetics after a save import or reset. */
  reload() {
    const saved = loadSaved(this.storage);
    this.look = saved.look;
    this.sword = saved.sword;
    this.metal = saved.metal;
    this.slots = saved.slots;
    this.technique = saved.technique === undefined ? (this.free ? DEFAULT_TECHNIQUE : null) : saved.technique;
    this.subWeapon = saved.subWeapon === undefined ? (this.free ? DEFAULT_SUB_WEAPON : null) : saved.subWeapon;
  }

  isLookUnlocked(id) {
    if (!Object.hasOwn(ALL_LOOKS, id)) return false;
    return this.free || !!OUTFIT_RULES[id]?.check(this.records);
  }

  isSwordUnlocked(id) {
    if (!Object.hasOwn(SWORD_PARAM, id)) return false;
    return this.free || !SWORD_RULES[id] || !!SWORD_RULES[id].check(this.records);
  }

  isMetalUnlocked(id) {
    if (!Object.hasOwn(ARMOR_METALS, id)) return false;
    return this.free || !!METAL_RULES[id]?.check(this.records);
  }

  isSlotUnlocked(slot, itemId) {
    if (!validSlotValue(slot, itemId)) return false;
    return this.free || !!ruleForSlotItem(slot, itemId).check(this.records);
  }

  isTechniqueUnlocked(id) {
    if (id === null) return true;
    const t = getTechnique(id);
    if (!t || t.passive) return false;
    if (this.free) return true;
    return !!this.unlocks?.has?.(id) || clears(this.records, t.levelId);
  }

  activeTechnique() {
    if (this.urlTechnique !== undefined) return this.urlTechnique;
    if (this.technique && this.isTechniqueUnlocked(this.technique)) return this.technique;
    if (this.free) return null;
    for (const id of ACTIVE_TECHNIQUE_IDS) if (this.isTechniqueUnlocked(id)) return id;
    return null;
  }

  isSubWeaponUnlocked(id) {
    if (id === null) return true;
    const s = getSubWeapon(id);
    if (!s) return false;
    if (this.free) return true;
    return !!this.unlocks?.has?.(id) || clears(this.records, s.levelId);
  }

  activeSubWeapon() {
    if (this.urlSubWeapon !== undefined) return this.urlSubWeapon;
    if (this.subWeapon && this.isSubWeaponUnlocked(this.subWeapon)) return this.subWeapon;
    if (this.free) return null;
    for (const id of SUB_WEAPON_IDS) if (this.isSubWeaponUnlocked(id)) return id;
    return null;
  }

  activeLook() {
    if (this.urlLook) return this.urlLook;
    return this.isLookUnlocked(this.look) ? this.look : DEFAULT_LOOK;
  }

  activeSword() {
    if (this.urlSword) return this.urlSword;
    const slotKey = Object.hasOwn(this.slots, 'weapon') ? SWORD_BY_ITEM[this.slots.weapon] : null;
    const id = slotKey ?? this.sword;
    return this.isSwordUnlocked(id) ? id : DEFAULT_SWORD;
  }

  activeMetal() {
    if (this.urlMetal) return this.urlMetal;
    return this.isMetalUnlocked(this.metal) ? this.metal : DEFAULT_METAL;
  }

  /** Effective 8-slot gear loadout merged from the active Look, modular slot overrides, and active sword. */
  activeLoadout() {
    const base = ALL_LOOKS[this.activeLook()]?.loadout ?? HERO_LOOKS[DEFAULT_LOOK].loadout;
    const out = {};
    for (const slot of SLOTS) {
      if (slot === 'weapon') continue;
      if (!this.urlLook && Object.hasOwn(this.slots, slot) && this.isSlotUnlocked(slot, this.slots[slot])) {
        out[slot] = this.slots[slot];
      } else {
        out[slot] = base[slot] ?? null;
      }
    }
    const weaponId = SWORD_PARAM[this.activeSword()] ?? base.weapon;
    out.weapon = this.isSlotUnlocked('weapon', weaponId) ? weaponId : base.weapon;
    return out;
  }

  selectLook(id) {
    if (!this.isLookUnlocked(id)) return false;
    this.look = id;
    for (const slot of Object.keys(this.slots)) {
      if (slot !== 'weapon') delete this.slots[slot];
    }
    this.urlLook = null;
    this._save();
    return true;
  }

  selectSword(id) {
    if (!this.isSwordUnlocked(id)) return false;
    this.sword = id;
    delete this.slots.weapon;
    this.urlSword = null;
    this._save();
    return true;
  }

  selectSlot(slot, itemId) {
    const val = itemId === undefined ? null : itemId;
    if (!this.isSlotUnlocked(slot, val)) return false;
    if (slot === 'weapon') {
      const key = SWORD_BY_ITEM[val];
      if (!key) return false;
      this.sword = key;
      this.slots.weapon = val;
      this.urlSword = null;
    } else {
      this.slots[slot] = val;
      this.urlLook = null;
    }
    this._save();
    return true;
  }

  selectMetal(id) {
    if (!this.isMetalUnlocked(id)) return false;
    this.metal = id;
    this.urlMetal = null;
    this._save();
    return true;
  }

  selectTechnique(id) {
    const val = id === undefined || id === 'none' ? null : id;
    if (!this.isTechniqueUnlocked(val)) return false;
    this.technique = val;
    this.urlTechnique = undefined;
    this._save();
    return true;
  }

  selectSubWeapon(id) {
    const val = id === undefined || id === 'none' ? null : id;
    if (!this.isSubWeaponUnlocked(val)) return false;
    this.subWeapon = val;
    this.urlSubWeapon = undefined;
    this._save();
    return true;
  }

  reset() {
    this.look = DEFAULT_LOOK;
    this.sword = DEFAULT_SWORD;
    this.metal = DEFAULT_METAL;
    this.slots = {};
    this.technique = this.free ? DEFAULT_TECHNIQUE : null;
    this.subWeapon = this.free ? DEFAULT_SUB_WEAPON : null;
    this.urlLook = null;
    this.urlSword = null;
    this.urlMetal = null;
    this.urlTechnique = undefined;
    this.urlSubWeapon = undefined;
    this._save();
  }

  outfits() {
    const active = this.activeLook();
    const hasCustomArmor = !this.urlLook && Object.keys(this.slots).some((s) => s !== 'weapon');
    return ALL_LOOK_IDS.map((id) => ({
      id,
      name: id === DEFAULT_LOOK ? 'Wanderer' : ALL_LOOKS[id].name,
      unlocked: this.isLookUnlocked(id),
      hint: OUTFIT_RULES[id]?.hint ?? '',
      active: !hasCustomArmor && id === active,
    }));
  }

  swords() {
    const active = this.activeSword();
    return Object.keys(SWORD_PARAM).map((id) => {
      const itemId = SWORD_PARAM[id];
      const spec = getWeaponSpec(itemId);
      return {
        id,
        itemId,
        name: SWORD_NAMES[id] ?? spec?.name ?? id,
        summary: spec?.summary ?? '',
        unlocked: this.isSwordUnlocked(id),
        hint: SWORD_RULES[id]?.hint ?? spec?.unlockHint ?? '',
        active: id === active,
      };
    });
  }

  metals() {
    const active = this.activeMetal();
    return METAL_IDS.map((id) => {
      const m = ARMOR_METALS[id];
      return {
        id,
        name: m.name,
        sigil: m.sigil,
        unlocked: this.isMetalUnlocked(id),
        hint: METAL_RULES[id]?.hint ?? '',
        active: id === active,
      };
    });
  }

  slotOptions(slot, currentLoadout = null) {
    if (!SLOTS.includes(slot)) return [];
    const lo = currentLoadout ?? this.activeLoadout();
    const cur = lo[slot] ?? null;
    return SLOT_IDS[slot].map((itemId) => {
      const item = itemId ? getItem(itemId) : null;
      const prefix = itemId ? itemId.split('.')[0] : null;
      const name = itemId
        ? (slot === 'weapon' ? SWORD_NAMES[SWORD_BY_ITEM[itemId]] ?? item?.name : item?.name) ?? itemId
        : NONE_LABELS[slot] ?? 'None';
      const rule = ruleForSlotItem(slot, itemId);
      const wSpec = slot === 'weapon' && itemId ? getWeaponSpec(itemId) : null;
      const summary = wSpec?.summary ?? (item?.magePerk ? '+8% Spell · +12% SP' : '');
      return {
        slot,
        id: itemId,
        name,
        summary,
        set: prefix ? SET_LABELS[prefix] ?? prefix : 'Bare',
        unlocked: this.isSlotUnlocked(slot, itemId),
        hint: rule.hint ?? '',
        active: cur === itemId,
      };
    });
  }

  techniques() {
    const active = this.activeTechnique();
    return [
      ...ACTIVE_TECHNIQUES.map((t) => ({
        ...t,
        passive: false,
        unlocked: this.isTechniqueUnlocked(t.id),
        active: active === t.id,
      })),
      {
        id: null,
        name: 'No Active Art',
        passive: false,
        cost: 0,
        sigil: '·',
        hint: '',
        line: 'Unequip active spirit techniques.',
        unlocked: true,
        active: active === null,
      },
      ...PASSIVE_TECHNIQUES.map((t) => ({
        ...t,
        passive: true,
        unlocked: this.free || !!this.unlocks?.has?.(t.id) || clears(this.records, t.levelId),
        active: false,
      })),
    ];
  }

  subWeapons() {
    const active = this.activeSubWeapon();
    return [
      ...SUB_WEAPONS.map((w) => ({
        ...w,
        unlocked: this.isSubWeaponUnlocked(w.id),
        active: active === w.id,
      })),
      {
        id: null,
        name: 'No Sub-Weapon',
        sigil: '·',
        uses: 0,
        guardRestore: 0,
        hint: '',
        line: 'Unequip boss sub-weapon swap strikes.',
        unlocked: true,
        active: active === null,
      },
    ];
  }

  snapshot() {
    const loadout = this.activeLoadout();
    const slots = {};
    for (const s of SLOTS) slots[s] = this.slotOptions(s, loadout);
    return {
      look: this.activeLook(),
      sword: this.activeSword(),
      metal: this.activeMetal(),
      technique: this.activeTechnique(),
      subWeapon: this.activeSubWeapon(),
      loadout,
      tabs: CRAFT_TABS,
      outfits: this.outfits(),
      swords: this.swords(),
      metals: this.metals(),
      techniques: this.techniques(),
      subWeapons: this.subWeapons(),
      slots,
    };
  }

  _save() {
    try {
      this.storage?.setItem?.(
        COSMETICS_KEY,
        JSON.stringify({ look: this.look, sword: this.sword, metal: this.metal, slots: this.slots, technique: this.technique, subWeapon: this.subWeapon }),
      );
    } catch {
      // blocked or full storage: kept in memory for this session
    }
  }
}
