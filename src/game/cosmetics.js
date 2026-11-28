import { DEFAULT_LOOK, HERO_LOOKS, LOOK_IDS } from '../entities/player/gear/looks.js';
import { SWORD_PARAM } from '../entities/player/gear/moonblade.js';

// Progression-gated cosmetics & saved selection (Armory). Evaluates unlocks dynamically from
// Records and persists the player's chosen outfit and sword in localStorage (`gcd.cosmetics.v1`).
// Explicit URL switches (`?heroLook=` / `?sword=`) override for the active page load without
// overwriting stored preferences.

export const COSMETICS_KEY = 'gcd.cosmetics.v1';
export const DEFAULT_SWORD = 'today';
export const FREE_ARMORY = true; // temporary free-preview mode so all outfits & blades can be tried immediately

const SWORD_NAMES = Object.freeze({
  today: "Wanderer's Longsword",
  sheet: 'Moonlit Sheet',
  ribbon: 'Ribbon Blade',
  crescent: 'Crescent Moonblade',
});

const clears = (r, id) => Number(r?.best?.(id)?.clears ?? 0) > 0;
const levelEntries = (r) => Object.values(r?.data?.levels ?? {});
const clearedCount = (r) => levelEntries(r).filter((e) => Number(e?.clears ?? 0) > 0).length;
const hasGrade = (r, grades) => {
  const rushG = r?.rushBest?.()?.bestGrade?.grade;
  if (rushG && grades.includes(rushG)) return true;
  return levelEntries(r).some((e) => grades.includes(e?.bestGrade?.grade));
};

const OUTFIT_RULES = Object.freeze({
  shroud: { hint: '', check: () => true },
  robe: { hint: 'Clear Cinderwood Hollow or Ashfall Courtyard', check: (r) => clears(r, 'cinderwood') || clears(r, 'ash') },
  'robe-shade': { hint: 'Clear Cinderwood Hollow or Ashfall Courtyard', check: (r) => clears(r, 'cinderwood') || clears(r, 'ash') },
  swallow: { hint: 'Clear Foxfire Terrace or Windless Grove', check: (r) => clears(r, 'fox') || clears(r, 'grove') },
  'swallow-shade': { hint: 'Clear Foxfire Terrace or Windless Grove', check: (r) => clears(r, 'fox') || clears(r, 'grove') },
  warden: { hint: 'Clear Obsidian Throne or Veiled Crossing', check: (r) => clears(r, 'starless') || clears(r, 'veil') },
  'warden-shade': { hint: 'Clear Obsidian Throne or Veiled Crossing', check: (r) => clears(r, 'starless') || clears(r, 'veil') },
});

const SWORD_RULES = Object.freeze({
  today: { hint: '', check: () => true },
  sheet: { hint: 'Clear any 3 worlds', check: (r) => clearedCount(r) >= 3 },
  ribbon: { hint: 'Earn Rank A or S on any boss', check: (r) => hasGrade(r, ['A', 'S']) },
  crescent: { hint: 'Earn Rank S on any boss or clear Boss Rush', check: (r) => Number(r?.rushBest?.()?.clears ?? 0) > 0 || hasGrade(r, ['S']) },
});

function parseUrlOverrides(search) {
  let q = null;
  try {
    q = new URLSearchParams(search ?? '');
  } catch {
    return { urlLook: null, urlSword: null };
  }
  const rawLook = (q.get('heroLook') ?? q.get('herolook') ?? '').trim().toLowerCase();
  const rawSword = (q.get('sword') ?? '').trim().toLowerCase();
  return {
    urlLook: Object.hasOwn(HERO_LOOKS, rawLook) ? rawLook : null,
    urlSword: Object.hasOwn(SWORD_PARAM, rawSword) ? rawSword : null,
  };
}

function loadSaved(storage) {
  try {
    const raw = storage?.getItem?.(COSMETICS_KEY);
    if (!raw) return { look: DEFAULT_LOOK, sword: DEFAULT_SWORD };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { look: DEFAULT_LOOK, sword: DEFAULT_SWORD };
    const look = typeof parsed.look === 'string' && Object.hasOwn(HERO_LOOKS, parsed.look) ? parsed.look : DEFAULT_LOOK;
    const sword = typeof parsed.sword === 'string' && Object.hasOwn(SWORD_PARAM, parsed.sword) ? parsed.sword : DEFAULT_SWORD;
    return { look, sword };
  } catch {
    return { look: DEFAULT_LOOK, sword: DEFAULT_SWORD };
  }
}

/** Manages unlocked outfits and blades alongside saved player cosmetic preferences. */
export class Cosmetics {
  constructor(storage = globalThis.localStorage ?? null, records = null, search = globalThis.location?.search ?? '', opts = {}) {
    this.storage = storage;
    this.records = records;
    this.free = Boolean(opts?.free ?? FREE_ARMORY);
    const saved = loadSaved(storage);
    this.look = saved.look;
    this.sword = saved.sword;
    const { urlLook, urlSword } = parseUrlOverrides(search);
    this.urlLook = urlLook;
    this.urlSword = urlSword;
  }

  isLookUnlocked(id) {
    if (!Object.hasOwn(HERO_LOOKS, id)) return false;
    return this.free || !!OUTFIT_RULES[id]?.check(this.records);
  }

  isSwordUnlocked(id) {
    if (!Object.hasOwn(SWORD_PARAM, id)) return false;
    return this.free || !!SWORD_RULES[id]?.check(this.records);
  }

  activeLook() {
    if (this.urlLook) return this.urlLook;
    return this.isLookUnlocked(this.look) ? this.look : DEFAULT_LOOK;
  }

  activeSword() {
    if (this.urlSword) return this.urlSword;
    return this.isSwordUnlocked(this.sword) ? this.sword : DEFAULT_SWORD;
  }

  selectLook(id) {
    if (!this.isLookUnlocked(id)) return false;
    this.look = id;
    this.urlLook = null;
    this._save();
    return true;
  }

  selectSword(id) {
    if (!this.isSwordUnlocked(id)) return false;
    this.sword = id;
    this.urlSword = null;
    this._save();
    return true;
  }

  outfits() {
    const active = this.activeLook();
    return LOOK_IDS.map((id) => ({
      id,
      name: id === DEFAULT_LOOK ? 'Wanderer' : HERO_LOOKS[id].name,
      unlocked: this.isLookUnlocked(id),
      hint: OUTFIT_RULES[id]?.hint ?? '',
      active: id === active,
    }));
  }

  swords() {
    const active = this.activeSword();
    return Object.keys(SWORD_PARAM).map((id) => ({
      id,
      itemId: SWORD_PARAM[id],
      name: SWORD_NAMES[id] ?? id,
      unlocked: this.isSwordUnlocked(id),
      hint: SWORD_RULES[id]?.hint ?? '',
      active: id === active,
    }));
  }

  snapshot() {
    return {
      look: this.activeLook(),
      sword: this.activeSword(),
      outfits: this.outfits(),
      swords: this.swords(),
    };
  }

  _save() {
    try {
      this.storage?.setItem?.(COSMETICS_KEY, JSON.stringify({ look: this.look, sword: this.sword }));
    } catch {
      // blocked or full storage: kept in memory for this session
    }
  }
}
