// Boss-reward Sub-Weapons & Swap Strikes (ROADMAP P4).
// Each cleared campaign boss grants a specialized secondary armament with a few uses per fight
// (restored on spawn, bonfire rest, or fight retry). Triggering Swap Strike (`KeyX` / `subweapon`)
// instantly swaps into a crisp combat strike and refills Guard, rewarding aggressive defense recovery.

export const SUB_WEAPONS = Object.freeze([
  Object.freeze({
    id: 'cinderFang',
    name: 'Cinder Fang',
    sigil: '◈',
    levelId: 'cinderwood',
    boss: 'Vaelgrim, the Cinder Wyrm',
    uses: 3,
    guardRestore: 45,
    hitGuardBonus: 15,
    cooldown: 0.65,
    color: Object.freeze([2.8, 1.35, 0.3]),
    endColor: Object.freeze([1.4, 0.25, 0.08]),
    glyphs: Object.freeze(['*', '/', '-', '+']),
    hint: 'Defeat the Cinder Wyrm (Cinderwood)',
    line: 'Snap-draw an ember fang in a wide scorching sweep that restores Guard on entry and hit.',
    attack: Object.freeze({
      name: 'swapStrikeCinder',
      label: 'Swap Strike: Cinder Fang',
      kind: 'heavy',
      combo: 0,
      damage: 46,
      poise: 34,
      heavy: true,
      windup: 0.09,
      active: 0.14,
      recovery: 0.28,
      chain: 0.25,
      lunge: 0.9,
      reach: 2.6,
      hitstop: 0.08,
      shake: 0.26,
      bite: 1.15,
      contact: 'sweep',
      swapHitGuard: 15,
      anim: Object.freeze({ kind: 'clip', clip: 'heavySweep' }),
    }),
  }),
  Object.freeze({
    id: 'ashPin',
    name: 'Ashbound Kunai',
    sigil: '†',
    levelId: 'ash',
    boss: 'Shen Hui, the Ash Disciple',
    uses: 4,
    guardRestore: 38,
    hitGuardBonus: 12,
    cooldown: 0.55,
    color: Object.freeze([2.6, 2.2, 1.7]),
    endColor: Object.freeze([1.2, 0.45, 0.25]),
    glyphs: Object.freeze(['+', '-', '>', '*']),
    hint: 'Defeat the Ash Disciple (Ashfall)',
    line: 'Dashing swap-thrust with an ash stiletto that closes gap, pierces poise, and refills Guard.',
    attack: Object.freeze({
      name: 'swapStrikeAsh',
      label: 'Swap Strike: Ashbound Kunai',
      kind: 'heavy',
      combo: 0,
      damage: 36,
      poise: 28,
      heavy: true,
      dash: true,
      windup: 0.08,
      active: 0.12,
      recovery: 0.24,
      chain: 0.2,
      lunge: 0,
      travel: 2.2,
      reach: 2.5,
      hitstop: 0.075,
      shake: 0.22,
      bite: 1.1,
      contact: 'point',
      glint: 'ridge',
      swapHitGuard: 12,
      anim: Object.freeze({ kind: 'clip', clip: 'heavyThrust', feet: 'dash' }),
    }),
  }),
  Object.freeze({
    id: 'starlessEdge',
    name: 'Starless Fang',
    sigil: '☽',
    levelId: 'starless',
    boss: 'Varr Nihil, the Starless Lord',
    uses: 2,
    guardRestore: 60,
    hitGuardBonus: 20,
    cooldown: 0.75,
    color: Object.freeze([2.2, 1.5, 3.8]),
    endColor: Object.freeze([0.55, 0.15, 1.4]),
    glyphs: Object.freeze(['|', '*', '+', '/']),
    hint: 'Defeat the Starless Lord (Shattered Star)',
    line: 'Unleash a void-tempered rising fang that shatters boss posture and deeply refills Guard.',
    attack: Object.freeze({
      name: 'swapStrikeStarless',
      label: 'Swap Strike: Starless Fang',
      kind: 'heavy',
      combo: 0,
      damage: 64,
      poise: 52,
      heavy: true,
      windup: 0.11,
      active: 0.14,
      recovery: 0.3,
      chain: 0.25,
      lunge: 0.85,
      reach: 2.5,
      hitstop: 0.105,
      shake: 0.34,
      bite: 1.35,
      contact: 'slam',
      swapHitGuard: 20,
      anim: Object.freeze({ kind: 'clip', clip: 'heavyRise' }),
    }),
  }),
]);

export const DEFAULT_SUB_WEAPON = 'cinderFang';
export const SUB_WEAPON_IDS = Object.freeze(SUB_WEAPONS.map((w) => w.id));
export const SUB_WEAPON_BY_ID = Object.freeze(Object.fromEntries(SUB_WEAPONS.map((w) => [w.id, w])));

const LEVEL_ALIAS_TO_SUB = Object.freeze({
  wyrm: 'cinderwood',
  forest: 'cinderwood',
  hollow: 'cinderwood',
  ashfall: 'ash',
  disciple: 'ash',
  courtyard: 'ash',
  lord: 'starless',
  throne: 'starless',
});

/** Reward tags & metadata for Keepers whose signature bounty is a Remembrance / Talisman / Seal rather than a Swap Sub-Weapon. */
export const KEEPER_NON_SUB_TAGS = Object.freeze({
  ring: Object.freeze({ levelId: 'ring', tag: 'ascendantVow', talismanId: 'ascendantStormRing', relicId: 'grand.boltOfGransax' }),
  foundry: Object.freeze({ levelId: 'foundry', tag: 'glassCovenant', talismanId: 'saintGlassCrucible', sealId: 'foundrySaintSeal' }),
  interchange: Object.freeze({ levelId: 'interchange', tag: 'chronoOverride', talismanId: 'chronoHaulerGear', sealId: 'interchangeChronoSeal' }),
});

export const getSubWeapon = (id) => (typeof id === 'string' && Object.hasOwn(SUB_WEAPON_BY_ID, id) ? SUB_WEAPON_BY_ID[id] : null);
export const subWeaponForLevel = (levelId) => {
  if (typeof levelId !== 'string' || !levelId) return null;
  const k = levelId.trim().toLowerCase();
  const norm = LEVEL_ALIAS_TO_SUB[k] ?? k;
  return SUB_WEAPONS.find((w) => w.levelId === norm) ?? null;
};
