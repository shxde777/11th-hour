// Pure zero-allocation Build Modifier aggregator (`src/game/buildModifiers.js`).
// Merges Progression, Armor Set Resonance, Metal Tempering, Talismans, Sacred Seals,
// Weapon/Skill Mastery, Cursed Oaths, Bestiary Codex Bane, Blade Stances, and World Buffs
// into a flat clamped multiplier struct used cleanly by Player & Open World combat.
//
// Invariant: at fresh boot (Lv 1, no talismans, no oaths, no mastery, base stance), every
// multiplier is 1.0 and every flat bonus is 0 so seeded Boss Rush simulations remain identical.

const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Allocate a clean neutral modifier struct (also safe as a reusable scratch target). */
export function createDefaultBuildModifiers() {
  return {
    guardMaxMult: 1,
    guardRegenMult: 1,
    guardCostMult: 1,
    guardStakesRestoreBonus: 0,
    chipBlockFrac: 0,
    parryWindowMult: 1,
    parryPostureBonus: 0,
    parryHealBonus: 0,
    perfectParryOnly: false,
    counterWindowAdd: 0,
    counterDmgMult: 1,
    spiritGainMult: 1,
    techCostMult: 1,
    subUseAdd: 0,
    subGuardBonus: 0,
    dmgMult: 1,
    heavyMult: 1,
    spellMult: 1,
    poiseDmgMult: 1,
    poiseResistBonus: 0,
    statusMult: 1,
    critAdd: 0,
    critWinMult: 1,
    iframeBonus: 0,
    flaskCapMult: 1,
    flaskHealMult: 1,
    execFlaskRestore: 0,
    mountDmgMult: 1,
    mountHpMult: 1,
    echoMult: 1,
    expMult: 1,
    dropBonus: 0,
    enemyHpMult: 1,
    enemyDmgMult: 1,
    enemySpeedMult: 1,
    enemyPostureRegenMult: 1,
    oathHeat: 0,
    resonanceLabel: '',
    sealId: null,
  };
}

/**
 * Pure aggregator: writes clamped effective build rules into `out` (zero allocations in combat).
 * Caller enforces Boss Rush vs Open World / Oath gating before feeding non-Boss-Rush layers.
 */
export function computeBuildModifiers({
  progMod = null,
  magePieces = 0,
  armorResonance = null,
  talismanMods = null,
  sealMods = null,
  masteryMod = null,
  oathMod = null,
  codexMod = null,
  stanceMod = null,
  tempBuffs = null,
} = {}, out = createDefaultBuildModifiers()) {
  const pm = progMod ?? {};
  const ar = armorResonance ?? {};
  const tm = talismanMods ?? {};
  const sm = sealMods ?? {};
  const mm = masteryMod ?? {};
  const om = oathMod ?? {};
  const cm = codexMod ?? {};
  const st = stanceMod ?? {};
  const tb = tempBuffs ?? {};

  const mageN = Math.max(0, Math.round(fin(magePieces, 0)));
  const mageSpirit = 1 + mageN * 0.12;
  const mageSpell = 1 + mageN * 0.08;

  out.guardMaxMult = clamp(
    fin(ar.guardMaxMult, 1) * fin(tm.guardMaxMult, 1) * fin(sm.guardMaxMult, 1) * fin(st.guardMaxMult, 1),
    0.6,
    1.85,
  );
  out.guardRegenMult = clamp(
    fin(pm.guardRegenMult, 1) * fin(ar.guardRegenMult, 1) * fin(tm.guardRegenMult, 1) * fin(sm.guardRegenMult, 1) * fin(st.guardRegenMult, 1) * fin(tb.guardRegenMult, 1),
    0.5,
    2.5,
  );
  out.guardCostMult = clamp(
    1 + fin(ar.guardCostDelta, 0) + fin(tm.guardCostDelta, 0) + fin(sm.guardCostDelta, 0) + fin(om.guardCostDelta, 0) + fin(st.guardCostDelta, 0),
    0.45,
    2.0,
  );
  out.guardStakesRestoreBonus = clamp(fin(tm.guardStakesRestoreBonus, 0) + fin(sm.guardStakesRestoreBonus, 0), 0, 25);
  out.chipBlockFrac = clamp(fin(om.chipBlockFrac, 0) + fin(st.chipBlockFrac, 0), 0, 0.45);

  // Never allow passive infinite parry spam above 0.34s equivalent (~1.45x base)
  out.parryWindowMult = clamp(
    fin(tm.parryWindowMult, 1) * fin(sm.parryWindowMult, 1) * fin(om.parryWindowMult, 1) * fin(st.parryWindowMult, 1),
    0.55,
    1.45,
  );
  out.parryPostureBonus = clamp(
    fin(ar.parryPostureBonus, 0) + fin(tm.parryPostureBonus, 0) + fin(sm.parryPostureBonus, 0) + fin(st.parryPostureBonus, 0),
    0,
    25,
  );
  out.parryHealBonus = clamp(fin(pm.parryHeal, 0) + fin(tm.parryHealBonus, 0) + fin(sm.parryHealBonus, 0), 0, 35);
  out.perfectParryOnly = Boolean(om.perfectParryOnly);

  out.counterWindowAdd = clamp(fin(tm.counterWindowAdd, 0) + fin(st.counterWindowAdd, 0), -0.2, 0.9);
  out.counterDmgMult = clamp(
    1 + fin(ar.counterDmgBonus, 0) + fin(tm.counterDmgBonus, 0) + fin(sm.counterDmgBonus, 0) + fin(st.counterDmgBonus, 0),
    0.75,
    1.75,
  );

  out.spiritGainMult = clamp(
    fin(pm.spiritMult, 1) * mageSpirit * fin(ar.spiritMult, 1) * fin(tm.spiritMult, 1) * fin(sm.spiritMult, 1) * fin(st.spiritMult, 1) * fin(tb.spiritMult, 1),
    0.5,
    2.25,
  );
  out.techCostMult = clamp(
    (1 + fin(ar.techCostDelta, 0) + fin(tm.techCostDelta, 0) + fin(sm.techCostDelta, 0) + fin(mm.techCostDelta, 0) + fin(st.techCostDelta, 0)),
    0.60,
    1.50,
  );

  out.subUseAdd = Math.max(0, Math.min(2, Math.round(fin(tm.subUseAdd, 0) + fin(mm.subUseAdd, 0) + fin(sm.subUseAdd, 0))));
  out.subGuardBonus = clamp(fin(tm.subGuardBonus, 0) + fin(sm.subGuardBonus, 0), 0, 25);

  out.dmgMult = clamp(
    fin(mm.weaponDmgMult, 1) * fin(tm.dmgMult, 1) * fin(sm.dmgMult, 1) * fin(st.dmgMult, 1) * fin(cm.dmgMult, 1) * fin(tb.dmgMult, 1),
    0.75,
    2.1,
  );
  out.heavyMult = clamp(fin(mm.heavyMult, 1) * fin(tm.heavyMult, 1) * fin(st.heavyMult, 1), 0.75, 1.85);
  out.spellMult = clamp(mageSpell * fin(tm.spellMult, 1) * fin(sm.spellMult, 1) * fin(st.spellMult, 1), 0.75, 2.0);
  out.poiseDmgMult = clamp(
    fin(mm.poiseDmgMult, 1) * fin(ar.poiseDmgMult, 1) * fin(tm.poiseDmgMult, 1) * fin(sm.poiseDmgMult, 1) * fin(st.poiseDmgMult, 1) * fin(cm.poiseDmgMult, 1) * fin(om.playerPostureMult, 1),
    0.75,
    2.2,
  );
  out.poiseResistBonus = clamp(fin(pm.poiseResist, 0) + fin(ar.poiseResistBonus, 0) + fin(tm.poiseResistBonus, 0) + fin(st.poiseResistBonus, 0), 0, 32);
  out.statusMult = clamp(fin(pm.statusMult, 1) * fin(tm.statusMult, 1) * fin(sm.statusMult, 1) * fin(mm.statusMult, 1), 0.8, 3.0);

  out.critAdd = clamp(fin(tm.critAdd, 0) + fin(st.critAdd, 0), 0, 0.75);
  out.critWinMult = clamp(fin(pm.critWinMult, 1) * fin(tm.critWinMult, 1) * fin(st.critWinMult, 1), 0.8, 1.75);
  out.iframeBonus = clamp(fin(pm.iframeBonus, 0) + fin(ar.iframeBonus, 0) + fin(tm.iframeBonus, 0) + fin(st.iframeBonus, 0), 0, 0.14);

  out.flaskCapMult = clamp(fin(om.flaskCapMult, 1), 0.4, 1.25);
  out.flaskHealMult = clamp(fin(tm.flaskHealMult, 1) * fin(sm.flaskHealMult, 1), 0.75, 1.5);
  out.execFlaskRestore = Math.max(0, Math.min(2, Math.round(fin(om.execFlaskRestore, 0) + fin(tm.execFlaskRestore, 0))));

  out.mountDmgMult = clamp(fin(tm.mountDmgMult, 1) * fin(tb.mountDmgMult, 1), 0.8, 1.75);
  out.mountHpMult = clamp(fin(tb.mountHpMult, 1) * fin(tm.mountHpMult, 1), 0.8, 1.75);

  out.echoMult = clamp(fin(om.echoMult, 1) * fin(tb.echoMult, 1) * (1 + fin(tm.echoBonus, 0)), 1.0, 3.0);
  out.expMult = clamp(fin(om.expMult, 1) * fin(tb.expMult, 1) * (1 + fin(tm.expBonus, 0)), 1.0, 2.0);
  out.dropBonus = clamp(fin(om.dropBonus, 0) + fin(tm.dropBonus, 0), 0, 0.60);

  out.enemyHpMult = clamp(fin(om.enemyHpMult, 1), 1.0, 2.5);
  out.enemyDmgMult = clamp(fin(om.enemyDmgMult, 1), 1.0, 2.2);
  out.enemySpeedMult = clamp(fin(om.enemySpeedMult, 1), 1.0, 1.3);
  out.enemyPostureRegenMult = clamp(fin(om.enemyPostureRegenMult, 1), 1.0, 1.75);
  out.oathHeat = Math.max(0, Math.min(10, Math.round(fin(om.heat, 0))));
  out.resonanceLabel = ar.label ?? '';
  out.sealId = sm.id ?? null;

  return out;
}
