// Talismans, Sacred Seals & Armor Set Resonance / Metal Tempering (`src/game/talismans.js`).
// Unlocked via Remembrance transmutation, Shrines of Trial, Bounties, or milestone discoveries.
// Equippable in 2..4 Talisman slots + 1 Sacred Seal slot inside Open World & Testing Sandbox.
// At baseline (nothing equipped), derived() returns null/neutral deltas so Boss Rush is untouched.

export const TALISMAN_KEY = 'gcd.talismans.v1';

export const TALISMANS = Object.freeze([
  // 11 Keeper Remembrance Talismans (also listed in remembrances.js)
  Object.freeze({ id: 'cinderHeart', name: 'Heart of the Wyrm', sigil: '🔥', source: 'Vaelgrim Remembrance', mods: Object.freeze({ guardMaxMult: 1.10, heavyMult: 1.18 }) }),
  Object.freeze({ id: 'ashCounterCrest', name: 'Kindled Riposte Crest', sigil: '⚔', source: 'Shen Hui Remembrance', mods: Object.freeze({ counterWindowAdd: 0.25, counterDmgBonus: 0.18 }) }),
  Object.freeze({ id: 'voidDirgeRelic', name: 'Obsidian Dirge Bead', sigil: '◉', source: 'Varr Nihil Remembrance', mods: Object.freeze({ poiseDmgMult: 1.16, parryPostureBonus: 8 }) }),
  Object.freeze({ id: 'starlessEye', name: 'Eye of the Unseen Moon', sigil: '☽', source: 'Varr Nihil Remembrance', mods: Object.freeze({ critAdd: 0.20, critWinMult: 1.15 }) }),
  Object.freeze({ id: 'ascendantStormRing', name: 'Ring of Eight Peals', sigil: '⚡', source: 'Tian Lei Remembrance', mods: Object.freeze({ techCostDelta: -0.15, poiseDmgMult: 1.14 }) }),
  Object.freeze({ id: 'thunderStepAmulet', name: 'Tempest Step Amulet', sigil: '»', source: 'Tian Lei Remembrance', mods: Object.freeze({ critWinMult: 1.22, iframeBonus: 0.03 }) }),
  Object.freeze({ id: 'foxfireMirrorCharm', name: 'Foxfire Mirror Charm', sigil: '✦', source: 'Wen Yao Remembrance', mods: Object.freeze({ spiritMult: 1.20, spellMult: 1.12 }) }),
  Object.freeze({ id: 'sheathedStillness', name: 'Still Culm Medallion', sigil: '‖', source: 'Lu Wusheng Remembrance', mods: Object.freeze({ guardRegenMult: 1.25, counterWindowAdd: 0.20 }) }),
  Object.freeze({ id: 'greenFlameScabbard', name: 'Emerald Scabbard Knot', sigil: '❖', source: 'Lu Wusheng Remembrance', mods: Object.freeze({ dmgMult: 1.10, poiseDmgMult: 1.10 }) }),
  Object.freeze({ id: 'scriptwardSignet', name: 'Leaden Script Signet', sigil: '§', source: 'Xin Yi Remembrance', mods: Object.freeze({ parryWindowMult: 1.14, poiseResistBonus: 6 }) }),
  Object.freeze({ id: 'salvoCatalyst', name: 'Salvo Inkstone', sigil: '✎', source: 'Xin Yi Remembrance', mods: Object.freeze({ subUseAdd: 1, spellMult: 1.15, statusMult: 1.15 }) }),
  Object.freeze({ id: 'halcyonPrismCore', name: 'Dawn-Break Prism', sigil: '✧', source: 'Halcyon Remembrance', mods: Object.freeze({ flaskHealMult: 1.20, guardRegenMult: 1.15 }) }),
  Object.freeze({ id: 'skylineAegis', name: 'Architect Gilded Aegis', sigil: '⊞', source: 'Halcyon Remembrance', mods: Object.freeze({ guardMaxMult: 1.18, guardCostDelta: -0.12 }) }),
  Object.freeze({ id: 'untouchedVeilShard', name: 'Untouched Lattice Shard', sigil: '◈', source: 'Bai Wuji Remembrance', mods: Object.freeze({ guardCostDelta: -0.16, parryPostureBonus: 6 }) }),
  Object.freeze({ id: 'saintGlassCrucible', name: 'Reliquary of Brass', sigil: '⏳', source: 'Anselm Remembrance', mods: Object.freeze({ heavyMult: 1.16, poiseResistBonus: 10 }) }),
  Object.freeze({ id: 'chronoHaulerGear', name: 'Eleventh Escapement Gear', sigil: '⚙', source: 'The Hauler Remembrance', mods: Object.freeze({ dmgMult: 1.14, mountDmgMult: 1.12, mountHpMult: 1.12 }) }),

  // 6 Open World Exploration / Shrine / Bounty Talismans
  Object.freeze({ id: 'wayfarerSpur', name: 'Wayfarer Spectral Spur', sigil: '♞', source: 'Resurrection Wilds Shrine', mods: Object.freeze({ mountDmgMult: 1.24, mountHpMult: 1.22, guardRegenMult: 1.10 }) }),
  Object.freeze({ id: 'pilgrimEchoBell', name: 'Pilgrim Echo Bell', sigil: '🔔', source: 'Sunken Abbey Relic', mods: Object.freeze({ echoBonus: 0.15, expBonus: 0.12 }) }),
  Object.freeze({ id: 'venomfangVial', name: 'Blighted Alchemist Vial', sigil: '☣', source: 'Whispering Woods Trial', mods: Object.freeze({ statusMult: 1.35, heavyMult: 1.06 }) }),
  Object.freeze({ id: 'redMoonFang', name: 'Crimson Stalker Fang', sigil: '☽', source: 'Nightfall Stalker Hunt', mods: Object.freeze({ execFlaskRestore: 1, counterDmgBonus: 0.14 }) }),
  Object.freeze({ id: 'stalwartIronKnot', name: 'Stalwart Bastion Knot', sigil: '🛡', source: 'Oakvale Sanctuary Chest', mods: Object.freeze({ guardStakesRestoreBonus: 10, guardMaxMult: 1.12 }) }),
  Object.freeze({ id: 'shadowveilThread', name: 'Ghostep Mist Thread', sigil: '≈', source: 'Moonlit Sanctuary Falls', mods: Object.freeze({ iframeBonus: 0.04, critWinMult: 1.20 }) }),
]);

export const SACRED_SEALS = Object.freeze([
  Object.freeze({ id: 'cinderOathSeal', name: 'Cinder Oath Seal', desc: '+25% Sub-Weapon Guard Return · +18% Posture DMG', mods: Object.freeze({ subGuardBonus: 8, poiseDmgMult: 1.18 }) }),
  Object.freeze({ id: 'ashBladeSeal', name: 'Ashwind Edge Seal', desc: '+15% Spirit Gain · +12% Parry Window', mods: Object.freeze({ spiritMult: 1.15, parryWindowMult: 1.12 }) }),
  Object.freeze({ id: 'crimsonLotusSeal', name: 'Scarlet Trickster Seal', desc: '-12% Technique Spirit Cost · +15% Counter DMG', mods: Object.freeze({ techCostDelta: -0.12, counterDmgBonus: 0.15 }) }),
  Object.freeze({ id: 'moonlitOracleSeal', name: 'Veiled Oracle Seal', desc: '+6 HP on Perfect Parry · +15% Spirit Gain', mods: Object.freeze({ parryHealBonus: 6, spiritMult: 1.15 }) }),
  Object.freeze({ id: 'foundrySaintSeal', name: 'Pendulum Vow Seal', desc: '+8 Guard Stakes Restore · +18% Flask Healing', mods: Object.freeze({ guardStakesRestoreBonus: 8, flaskHealMult: 1.18 }) }),
  Object.freeze({ id: 'interchangeChronoSeal', name: 'Chrono-Anchor Seal', desc: '+0.04s Dodge I-Frames · +25% Crit Window', mods: Object.freeze({ iframeBonus: 0.04, critWinMult: 1.25 }) }),
]);

export const TALISMAN_BY_ID = Object.freeze(Object.fromEntries(TALISMANS.map((t) => [t.id, t])));
export const SEAL_BY_ID = Object.freeze(Object.fromEntries(SACRED_SEALS.map((s) => [s.id, s])));

const METAL_TEMPER_BONUSES = Object.freeze({
  iron: { guardMaxMult: 1.05, label: 'Iron (+Guard)' },
  steel: { poiseResistBonus: 2, label: 'Steel (+Poise)' },
  bronze: { guardRegenMult: 1.06, label: 'Bronze (+Regen)' },
  silver: { parryWindowMult: 1.05, label: 'Silver (+Parry)' },
  gold: { spiritMult: 1.08, label: 'Gold (+Spirit)' },
  moonsteel: { counterDmgBonus: 0.08, label: 'Moonsteel (+Counter)' },
  nightglass: { techCostDelta: -0.06, iframeBonus: 0.015, label: 'Nightglass (+Veil)' },
  bloodiron: { dmgMult: 1.04, poiseDmgMult: 1.05, label: 'Bloodiron (+Crimson)' },
  ossite: { guardStakesRestoreBonus: 4, label: 'Ossite (+Stakes)' },
  emberstone: { heavyMult: 1.06, label: 'Emberstone (+Heavy)' },
  dragonscale: { poiseResistBonus: 4, poiseDmgMult: 1.06, label: 'Dragonscale (+Dragon)' },
});

const SET_TAG_RULES = [
  { match: /^(samurai|samuraiV1|ronin|swallow)\./, tag: 'Eastern', label2: 'Eastern Wind 2pc (+8% Counter)', label4: 'Eastern Wind 4pc (+8% Counter, +8% Spirit)', mod2: { counterDmgBonus: 0.08 }, mod4: { counterDmgBonus: 0.08, spiritMult: 1.08 } },
  { match: /^(warden|lionKnight|crucible|monarch|knight)\./, tag: 'Bastion', label2: 'Bastion Plate 2pc (+8% Max Guard)', label4: 'Bastion Plate 4pc (+12% Guard, +4 Poise)', mod2: { guardMaxMult: 1.08 }, mod4: { guardMaxMult: 1.12, poiseResistBonus: 4 } },
  { match: /^(shroud|crimsonAssassin|wolf|ranger|ref11)\./, tag: 'Shadow', label2: 'Nightstep 2pc (+0.02s I-Frames)', label4: 'Nightstep 4pc (+0.03s I-Frames, +10% Posture)', mod2: { iframeBonus: 0.02 }, mod4: { iframeBonus: 0.03, poiseDmgMult: 1.10 } },
];

/** Compute Armor Set Resonance (excluding mage.js 8/12% per piece) & Metal Tempering perk. */
export function armorResonanceFromLoadout(loadout = {}, metalId = 'as-forged') {
  const out = {
    guardMaxMult: 1,
    guardRegenMult: 1,
    guardCostDelta: 0,
    guardStakesRestoreBonus: 0,
    counterDmgBonus: 0,
    spiritMult: 1,
    techCostDelta: 0,
    dmgMult: 1,
    heavyMult: 1,
    poiseDmgMult: 1,
    poiseResistBonus: 0,
    parryWindowMult: 1,
    parryPostureBonus: 0,
    iframeBonus: 0,
    label: '',
  };
  const counts = new Map();
  const slots = ['head', 'shoulders', 'chest', 'arms', 'waist', 'legs', 'back'];
  for (const s of slots) {
    const item = loadout?.[s];
    if (typeof item !== 'string') continue;
    for (const r of SET_TAG_RULES) {
      if (r.match.test(item)) counts.set(r, (counts.get(r) ?? 0) + 1);
    }
  }
  const labels = [];
  for (const [rule, n] of counts.entries()) {
    if (n >= 4) {
      applyMod(out, rule.mod4);
      labels.push(rule.label4);
    } else if (n >= 2) {
      applyMod(out, rule.mod2);
      labels.push(rule.label2);
    }
  }
  const metal = METAL_TEMPER_BONUSES[metalId];
  if (metal) {
    applyMod(out, metal);
    labels.push(metal.label);
  }
  out.label = labels.join(' · ');
  return out;
}

function applyMod(acc, m) {
  if (!m) return;
  if (m.guardMaxMult) acc.guardMaxMult *= m.guardMaxMult;
  if (m.guardRegenMult) acc.guardRegenMult *= m.guardRegenMult;
  if (m.guardCostDelta) acc.guardCostDelta += m.guardCostDelta;
  if (m.guardStakesRestoreBonus) acc.guardStakesRestoreBonus += m.guardStakesRestoreBonus;
  if (m.parryWindowMult) acc.parryWindowMult *= m.parryWindowMult;
  if (m.parryPostureBonus) acc.parryPostureBonus += m.parryPostureBonus;
  if (m.parryHealBonus) acc.parryHealBonus += m.parryHealBonus;
  if (m.counterWindowAdd) acc.counterWindowAdd += m.counterWindowAdd;
  if (m.counterDmgBonus) acc.counterDmgBonus += m.counterDmgBonus;
  if (m.spiritMult) acc.spiritMult *= m.spiritMult;
  if (m.techCostDelta) acc.techCostDelta += m.techCostDelta;
  if (m.subUseAdd) acc.subUseAdd += m.subUseAdd;
  if (m.subGuardBonus) acc.subGuardBonus += m.subGuardBonus;
  if (m.dmgMult) acc.dmgMult *= m.dmgMult;
  if (m.heavyMult) acc.heavyMult *= m.heavyMult;
  if (m.spellMult) acc.spellMult *= m.spellMult;
  if (m.poiseDmgMult) acc.poiseDmgMult *= m.poiseDmgMult;
  if (m.poiseResistBonus) acc.poiseResistBonus += m.poiseResistBonus;
  if (m.statusMult) acc.statusMult *= m.statusMult;
  if (m.critAdd) acc.critAdd += m.critAdd;
  if (m.critWinMult) acc.critWinMult *= m.critWinMult;
  if (m.iframeBonus) acc.iframeBonus += m.iframeBonus;
  if (m.flaskHealMult) acc.flaskHealMult *= m.flaskHealMult;
  if (m.execFlaskRestore) acc.execFlaskRestore += m.execFlaskRestore;
  if (m.mountDmgMult) acc.mountDmgMult *= m.mountDmgMult;
  if (m.mountHpMult) acc.mountHpMult *= m.mountHpMult;
  if (m.echoBonus) acc.echoBonus += m.echoBonus;
  if (m.expBonus) acc.expBonus += m.expBonus;
}

function emptyMod() {
  return {
    guardMaxMult: 1, guardRegenMult: 1, guardCostDelta: 0, guardStakesRestoreBonus: 0,
    parryWindowMult: 1, parryPostureBonus: 0, parryHealBonus: 0,
    counterWindowAdd: 0, counterDmgBonus: 0, spiritMult: 1, techCostDelta: 0,
    subUseAdd: 0, subGuardBonus: 0, dmgMult: 1, heavyMult: 1, spellMult: 1,
    poiseDmgMult: 1, poiseResistBonus: 0, statusMult: 1, critAdd: 0, critWinMult: 1,
    iframeBonus: 0, flaskHealMult: 1, execFlaskRestore: 0, mountDmgMult: 1, mountHpMult: 1,
    echoBonus: 0, expBonus: 0,
  };
}

function defaultState() {
  return {
    v: 1,
    unlockedTalismans: [],
    unlockedSeals: [],
    equipped: [null, null, null, null],
    sealId: null,
  };
}

function sanitizeState(raw) {
  const out = defaultState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  if (Array.isArray(raw.unlockedTalismans)) {
    const s = new Set();
    for (const id of raw.unlockedTalismans) if (TALISMAN_BY_ID[id]) s.add(id);
    out.unlockedTalismans = [...s];
  }
  if (Array.isArray(raw.unlockedSeals)) {
    const s = new Set();
    for (const id of raw.unlockedSeals) if (SEAL_BY_ID[id]) s.add(id);
    out.unlockedSeals = [...s];
  }
  if (Array.isArray(raw.equipped)) {
    const seen = new Set();
    for (let i = 0; i < 4; i++) {
      const id = raw.equipped[i];
      if (typeof id === 'string' && TALISMAN_BY_ID[id] && !seen.has(id) && out.unlockedTalismans.includes(id)) {
        out.equipped[i] = id;
        seen.add(id);
      }
    }
  }
  if (typeof raw.sealId === 'string' && SEAL_BY_ID[raw.sealId] && out.unlockedSeals.includes(raw.sealId)) {
    out.sealId = raw.sealId;
  }
  return out;
}

export class Talismans {
  constructor(storage = globalThis.localStorage ?? null, events = null) {
    this.storage = storage;
    this.events = events;
    this.state = this._load();
    this._previewAll = false;
  }

  _load() {
    try {
      const raw = this.storage?.getItem?.(TALISMAN_KEY);
      if (typeof raw === 'string' && raw) return sanitizeState(JSON.parse(raw));
    } catch { /* ignore */ }
    return defaultState();
  }

  _save() {
    try {
      this.storage?.setItem?.(TALISMAN_KEY, JSON.stringify(this.state));
    } catch { /* ignore */ }
  }

  reload() { this.state = this._load(); }
  reset() { this.state = defaultState(); this._save(); }
  exportState() { return JSON.parse(JSON.stringify(this.state)); }
  importState(raw) { this.state = sanitizeState(raw); this._save(); }

  testingUnlockAll(on = true) {
    this._previewAll = !!on;
  }

  unlockedSlotCount(conqueredKeepers = 0, rank = 'F') {
    if (this._previewAll) return 4;
    let slots = 2;
    if (conqueredKeepers >= 4 || ['B', 'A', 'S', 'EX'].includes(rank)) slots = 3;
    if (conqueredKeepers >= 8 || ['A', 'S', 'EX'].includes(rank)) slots = 4;
    return slots;
  }

  hasTalisman(id) {
    return this._previewAll ? Boolean(TALISMAN_BY_ID[id]) : this.state.unlockedTalismans.includes(id);
  }

  hasSeal(id) {
    return this._previewAll ? Boolean(SEAL_BY_ID[id]) : this.state.unlockedSeals.includes(id);
  }

  unlockTalisman(id) {
    if (!TALISMAN_BY_ID[id] || this.state.unlockedTalismans.includes(id)) return false;
    this.state.unlockedTalismans.push(id);
    this._save();
    this.events?.emit?.('relic:equipped', { action: 'unlock-talisman', id });
    return true;
  }

  unlockSeal(id) {
    if (!SEAL_BY_ID[id] || this.state.unlockedSeals.includes(id)) return false;
    this.state.unlockedSeals.push(id);
    this._save();
    this.events?.emit?.('relic:equipped', { action: 'unlock-seal', id });
    return true;
  }

  equipTalisman(slotIdx, id, maxSlots = 4) {
    const idx = Math.max(0, Math.min(3, Math.round(Number(slotIdx) || 0)));
    if (idx >= maxSlots) return false;
    if (id === null) {
      this.state.equipped[idx] = null;
      this._save();
      this.events?.emit?.('relic:equipped', { slot: idx, id: null });
      return true;
    }
    if (!this.hasTalisman(id)) return false;
    const dupIdx = this.state.equipped.indexOf(id);
    if (dupIdx >= 0 && dupIdx !== idx) this.state.equipped[dupIdx] = null;
    this.state.equipped[idx] = id;
    this._save();
    this.events?.emit?.('relic:equipped', { slot: idx, id });
    return true;
  }

  equipSeal(id) {
    if (id === null) {
      this.state.sealId = null;
      this._save();
      this.events?.emit?.('relic:equipped', { sealId: null });
      return true;
    }
    if (!this.hasSeal(id)) return false;
    this.state.sealId = id;
    this._save();
    this.events?.emit?.('relic:equipped', { sealId: id });
    return true;
  }

  /** Returns { talismanMods, sealMods } ready for computeBuildModifiers. */
  derived(maxSlots = 4) {
    const tMod = emptyMod();
    const limit = Math.max(1, Math.min(4, maxSlots));
    for (let i = 0; i < limit; i++) {
      const def = TALISMAN_BY_ID[this.state.equipped[i]];
      if (def) applyMod(tMod, def.mods);
    }
    const sealDef = this.state.sealId ? SEAL_BY_ID[this.state.sealId] : null;
    const sMod = sealDef ? { ...emptyMod(), ...sealDef.mods, id: sealDef.id } : null;
    return { talismanMods: tMod, sealMods: sMod };
  }
}
