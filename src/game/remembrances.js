import { normalizeTechniqueLevelId } from './techniques.js';

// Boss Remembrances (`src/game/remembrances.js`).
// Every vanquished Keeper grants their Remembrance, which can either be consumed for Echoes
// + 1 Skill Point or transmuted into 1 of 2 unique rewards (Boss Talismans or Sacred Seals).
// Repeating conquered Keepers via Rematch Seals or Cursed Oaths grants duplicate Remembrances
// so dedicated players can unlock both halves of every Keeper's legacy.

export const REMEMBRANCE_KEY = 'gcd.remembrances.v1';

export const REMEMBRANCES = Object.freeze([
  Object.freeze({
    id: 'cinderwood',
    name: 'Remembrance of the Cinder Wyrm',
    boss: 'Vaelgrim, the Cinder Wyrm',
    realm: 'Cinderwood Hollow',
    echoValue: 800,
    skillPointValue: 1,
    lore: 'An ember core cooled into obsidian filigree, still pulsing with ancient wing-beats.',
    transmutes: Object.freeze([
      Object.freeze({ kind: 'talisman', id: 'cinderHeart', name: 'Heart of the Wyrm', desc: '+18% Fire/Heavy DMG · +10% Max Guard' }),
      Object.freeze({ kind: 'seal', id: 'cinderOathSeal', name: 'Cinder Oath Seal', desc: 'Sub-Weapons deal +25% Posture DMG & burn foes' }),
    ]),
  }),
  Object.freeze({
    id: 'ash',
    name: 'Remembrance of the Lamplighter',
    boss: 'Shen Hui, the Ash Disciple',
    realm: 'Ashfall Courtyard',
    echoValue: 900,
    skillPointValue: 1,
    lore: 'Black ash suspended inside a cracked bronze censer; every grain turns like sword steel.',
    transmutes: Object.freeze([
      Object.freeze({ kind: 'talisman', id: 'ashCounterCrest', name: 'Kindled Riposte Crest', desc: '+0.25s Counter-Cut Window · +18% Counter DMG' }),
      Object.freeze({ kind: 'seal', id: 'ashBladeSeal', name: 'Ashwind Edge Seal', desc: 'Sub-Weapon hits refund +12 Spirit & sharpen deflects' }),
    ]),
  }),
  Object.freeze({
    id: 'starless',
    name: 'Remembrance of the Void Sovereign',
    boss: 'Varr Nihil, the Starless Lord',
    realm: 'The Obsidian Throne',
    echoValue: 1100,
    skillPointValue: 1,
    lore: 'A sliver of collapsed starlight sealed behind smoked iron ribs.',
    transmutes: Object.freeze([
      Object.freeze({ kind: 'talisman', id: 'voidDirgeRelic', name: 'Obsidian Dirge Bead', desc: '+16% Posture Break DMG · +8 Parry Posture' }),
      Object.freeze({ kind: 'talisman', id: 'starlessEye', name: 'Eye of the Unseen Moon', desc: '+20% Crit DMG & +15% Crit Window' }),
    ]),
  }),
  Object.freeze({
    id: 'ring',
    name: 'Remembrance of the Eighth Peal',
    boss: 'Tian Lei, Thunder Ascendant',
    realm: 'The Skybreak Ring',
    echoValue: 1200,
    skillPointValue: 1,
    lore: 'Frozen lightning suspended above a jade bell clapper.',
    transmutes: Object.freeze([
      Object.freeze({ kind: 'talisman', id: 'ascendantStormRing', name: 'Ring of Eight Peals', desc: '-15% Technique Spirit Cost · +14% Posture DMG' }),
      Object.freeze({ kind: 'talisman', id: 'thunderStepAmulet', name: 'Tempest Step Amulet', desc: '+22% Ghostep/Dodged Crit Window · +0.03s I-Frames' }),
    ]),
  }),
  Object.freeze({
    id: 'fox',
    name: 'Remembrance of Nine Mirrors',
    boss: 'Wen Yao, the Thousand-Body Fox',
    realm: 'The Foxfire Terrace',
    echoValue: 1300,
    skillPointValue: 1,
    lore: 'Nine scorched paper talismans bound by foxfire thread.',
    transmutes: Object.freeze([
      Object.freeze({ kind: 'talisman', id: 'foxfireMirrorCharm', name: 'Foxfire Mirror Charm', desc: '+20% Spirit Gain · +12% Spell/Technique DMG' }),
      Object.freeze({ kind: 'seal', id: 'crimsonLotusSeal', name: 'Scarlet Trickster Seal', desc: '-12% Technique Spirit Cost · +15% Counter DMG' }),
    ]),
  }),
  Object.freeze({
    id: 'grove',
    name: 'Remembrance of Unstruck Jade',
    boss: 'Lu Wusheng, the Sheathed',
    realm: 'The Windless Grove',
    echoValue: 1400,
    skillPointValue: 1,
    lore: 'A bamboo culm severed so cleanly the dew along its rim never fell.',
    transmutes: Object.freeze([
      Object.freeze({ kind: 'talisman', id: 'sheathedStillness', name: 'Still Culm Medallion', desc: '+25% Guard Regen · +0.20s Counter-Cut Window' }),
      Object.freeze({ kind: 'talisman', id: 'greenFlameScabbard', name: 'Emerald Scabbard Knot', desc: '+10% Overall Blade DMG · +10% Posture DMG' }),
    ]),
  }),
  Object.freeze({
    id: 'code',
    name: 'Remembrance of the Iron Script',
    boss: 'Xin Yi, the Woken One',
    realm: 'The Hall of Falling Script',
    echoValue: 1500,
    skillPointValue: 1,
    lore: 'Half a parchment seal inscribed with leaden glyphs that hum at sword-draw.',
    transmutes: Object.freeze([
      Object.freeze({ kind: 'talisman', id: 'scriptwardSignet', name: 'Leaden Script Signet', desc: '+14% Parry Window · +6 Poise Resist' }),
      Object.freeze({ kind: 'talisman', id: 'salvoCatalyst', name: 'Salvo Inkstone', desc: '+1 Sub-Weapon Charge · +15% Spell/Status DMG' }),
    ]),
  }),
  Object.freeze({
    id: 'city',
    name: 'Remembrance of the Dawn Spire',
    boss: 'Halcyon, Architect of Tomorrow',
    realm: 'Halcyon Plaza',
    echoValue: 1650,
    skillPointValue: 1,
    lore: 'Prismatic glass reflecting a skyline no mortal calendar remembers.',
    transmutes: Object.freeze([
      Object.freeze({ kind: 'talisman', id: 'halcyonPrismCore', name: 'Dawn-Break Prism', desc: '+20% Flask Restore · +15% Guard Regen' }),
      Object.freeze({ kind: 'talisman', id: 'skylineAegis', name: 'Architect Gilded Aegis', desc: '+18% Max Guard · -12% Guard Block Cost' }),
    ]),
  }),
  Object.freeze({
    id: 'veil',
    name: 'Remembrance of the Blank Barrier',
    boss: 'Bai Wuji, the Untouched',
    realm: 'The Veiled Crossing',
    echoValue: 1800,
    skillPointValue: 1,
    lore: 'Clear ceramic dust held in a weightless geometric orbit.',
    transmutes: Object.freeze([
      Object.freeze({ kind: 'talisman', id: 'untouchedVeilShard', name: 'Untouched Lattice Shard', desc: '-16% Guard Block Cost · +6 Parry Posture' }),
      Object.freeze({ kind: 'seal', id: 'moonlitOracleSeal', name: 'Veiled Oracle Seal', desc: 'Restores +6 HP on Perfect Parry · +15% Spirit Gain' }),
    ]),
  }),
  Object.freeze({
    id: 'foundry',
    name: 'Remembrance of the Pendulum',
    boss: 'Anselm, the False Saint',
    realm: 'The Last Foundry',
    echoValue: 2000,
    skillPointValue: 1,
    lore: 'A molten brass escapement ticking cleanly through cold iron.',
    transmutes: Object.freeze([
      Object.freeze({ kind: 'talisman', id: 'saintGlassCrucible', name: 'Reliquary of Brass', desc: '+16% Heavy & Finisher DMG · +10 Poise Resist' }),
      Object.freeze({ kind: 'seal', id: 'foundrySaintSeal', name: 'Pendulum Vow Seal', desc: 'Guard Stakes Restore +8 · +18% Flask Healing' }),
    ]),
  }),
  Object.freeze({
    id: 'interchange',
    name: 'Remembrance of the Eleventh Chime',
    boss: 'The Hauler',
    realm: 'The Interchange',
    echoValue: 2400,
    skillPointValue: 2,
    lore: 'A cracked bronze keystone torn straight from the Astral Terminus clock-axle.',
    transmutes: Object.freeze([
      Object.freeze({ kind: 'talisman', id: 'chronoHaulerGear', name: 'Eleventh Escapement Gear', desc: '+14% All DMG · +12% Mount DMG & HP' }),
      Object.freeze({ kind: 'seal', id: 'interchangeChronoSeal', name: 'Chrono-Anchor Seal', desc: '+0.04s Dodge I-Frames · +25% Crit Window' }),
    ]),
  }),
]);

export const REMEMBRANCE_BY_ID = Object.freeze(Object.fromEntries(REMEMBRANCES.map((r) => [r.id, r])));
export const REMEMBRANCE_IDS = Object.freeze(REMEMBRANCES.map((r) => r.id));

const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

function blankState() {
  const counts = {};
  for (const id of REMEMBRANCE_IDS) counts[id] = { obtained: 0, held: 0, consumed: 0 };
  return { v: 1, counts, transmuted: [] };
}

function sanitizeState(raw) {
  const out = blankState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const id of REMEMBRANCE_IDS) {
    const c = raw.counts?.[id];
    if (!c || typeof c !== 'object') continue;
    const obtained = Math.max(0, Math.round(fin(c.obtained, 0)));
    const consumed = Math.max(0, Math.round(fin(c.consumed, 0)));
    const held = Math.max(0, Math.round(fin(c.held, 0)));
    out.counts[id] = { obtained, held, consumed };
  }
  if (Array.isArray(raw.transmuted)) {
    const set = new Set();
    for (const k of raw.transmuted) if (typeof k === 'string' && k) set.add(k);
    out.transmuted = [...set];
  }
  return out;
}

export class Remembrances {
  constructor(storage = globalThis.localStorage ?? null, events = null) {
    this.storage = storage;
    this.events = events;
    this.state = this._load();
    this._previewAll = false;
  }

  _load() {
    try {
      const raw = this.storage?.getItem?.(REMEMBRANCE_KEY);
      if (typeof raw === 'string' && raw) return sanitizeState(JSON.parse(raw));
    } catch { /* fallback clean */ }
    return blankState();
  }

  _save() {
    try {
      this.storage?.setItem?.(REMEMBRANCE_KEY, JSON.stringify(this.state));
    } catch { /* ignore quota/private */ }
  }

  reload() { this.state = this._load(); }
  reset() { this.state = blankState(); this._save(); }
  exportState() { return JSON.parse(JSON.stringify(this.state)); }
  importState(raw) {
    this.state = sanitizeState(raw);
    this._save();
  }

  testingUnlockAll(on = true) {
    this._previewAll = !!on;
  }

  /** Record winning a Remembrance from a vanquished Keeper levelId. Returns { isFirst, held }. */
  obtain(levelId, { allowRepeat = true } = {}) {
    const id = normalizeTechniqueLevelId(levelId);
    if (!id || !REMEMBRANCE_BY_ID[id]) return { ok: false, reason: 'unknown' };
    const slot = (this.state.counts[id] ??= { obtained: 0, held: 0, consumed: 0 });
    const isFirst = slot.obtained === 0;
    if (!isFirst && !allowRepeat) return { ok: false, reason: 'duplicate', isFirst: false, held: slot.held };
    slot.obtained += 1;
    slot.held += 1;
    this._save();
    this.events?.emit?.('remembrance:obtained', { id, isFirst, held: slot.held, def: REMEMBRANCE_BY_ID[id] });
    return { ok: true, id, isFirst, held: slot.held };
  }

  /** Consume 1 held Remembrance for Echoes + Skill Point(s). */
  consume(levelId, progression = null) {
    const id = normalizeTechniqueLevelId(levelId);
    const def = id ? REMEMBRANCE_BY_ID[id] : null;
    if (!def) return { ok: false, reason: 'unknown' };
    const slot = this.state.counts[id];
    if (!slot || slot.held < 1) return { ok: false, reason: 'none-held' };
    slot.held -= 1;
    slot.consumed += 1;
    this._save();
    progression?.addEchoes?.(def.echoValue, `remembrance:${id}`);
    progression?.addSkillPoints?.(def.skillPointValue, `remembrance:${id}`);
    this.events?.emit?.('relic:chime', { kind: 'remembrance', id });
    return { ok: true, id, echoes: def.echoValue, skillPoints: def.skillPointValue, held: slot.held };
  }

  /** Transmute 1 held Remembrance into option 0 or 1 (unlocking into `talismans`). */
  transmute(levelId, choiceIdx = 0, talismans = null) {
    const id = normalizeTechniqueLevelId(levelId);
    const def = id ? REMEMBRANCE_BY_ID[id] : null;
    const option = def?.transmutes?.[choiceIdx === 1 ? 1 : 0];
    if (!def || !option) return { ok: false, reason: 'invalid-choice' };
    const key = `${id}:${choiceIdx === 1 ? 1 : 0}`;
    if (this.state.transmuted.includes(key)) return { ok: false, reason: 'already-transmuted', reward: option };
    const slot = this.state.counts[id];
    if (!this._previewAll && (!slot || slot.held < 1)) return { ok: false, reason: 'none-held' };
    if (!this._previewAll && slot) slot.held -= 1;
    this.state.transmuted.push(key);
    this._save();
    if (option.kind === 'talisman') talismans?.unlockTalisman?.(option.id);
    else if (option.kind === 'seal') talismans?.unlockSeal?.(option.id);
    this.events?.emit?.('relic:chime', { kind: 'transmute', id, reward: option.id });
    return { ok: true, id, reward: option, held: slot?.held ?? 0 };
  }

  isTransmuted(levelId, choiceIdx) {
    const id = normalizeTechniqueLevelId(levelId);
    return id ? this.state.transmuted.includes(`${id}:${choiceIdx === 1 ? 1 : 0}`) : false;
  }

  entry(levelId) {
    const id = normalizeTechniqueLevelId(levelId);
    const def = id ? REMEMBRANCE_BY_ID[id] : null;
    if (!def) return null;
    const c = this.state.counts[id] ?? { obtained: 0, held: 0, consumed: 0 };
    return {
      ...def,
      obtained: c.obtained,
      held: c.held,
      consumed: c.consumed,
      transmuted0: this.isTransmuted(id, 0),
      transmuted1: this.isTransmuted(id, 1),
    };
  }

  allEntries() {
    return REMEMBRANCE_IDS.map((id) => this.entry(id));
  }
}
