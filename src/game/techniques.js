// Martial technique catalog and Spirit gauge rules (pure data + helpers; no Three.js dependencies).
// Covers both active equippable Spirit techniques (triggered via the dedicated 'technique' action)
// and passive stance upgrades unlocked alongside boss keepers.

export const TECHNIQUE_TUNE = Object.freeze({
  max: 100,
  start: 0,
  gain: Object.freeze({
    parry: 18,
    perfectParry: 32,
    parryBullet: 10,
    parryBulletPerfect: 18,
    perfectDodge: 28,
    mikiri: 38,
    clash: 15,
    hit: 4,
  }),
});

export const DEFAULT_TECHNIQUE = 'paperDouble';

export const ACTIVE_TECHNIQUES = Object.freeze([
  Object.freeze({
    id: 'paperDouble',
    name: 'Paper Double',
    keeper: 'Wen Yao',
    levelId: 'fox',
    cost: 50,
    cooldown: 1.0,
    duration: 4.5,
    damage: 28,
    posture: 45,
    radius: 2.6,
    aggroRange: 18,
    hitRadius: 1.25,
    hopDist: 1.2,
    iframes: 0.18,
    sigil: '*',
    hint: 'Clear Foxfire Terrace',
    note: 'YOU LEARNED PAPER DOUBLE',
    line: 'Summon a paper decoy that draws enemy strikes before bursting in foxfire.',
  }),
  Object.freeze({
    id: 'skybreakCut',
    name: 'Skybreak Cut',
    keeper: 'Halcyon',
    levelId: 'halcyon',
    cost: 65,
    cooldown: 0.8,
    duration: 0.58,
    damage: 95,
    posture: 90,
    radius: 2.6,
    dashDist: 7.5,
    iframes: 0.24,
    sigil: '^',
    hint: 'Clear Halcyon Plaza',
    note: 'YOU LEARNED SKYBREAK CUT',
    line: 'Flash across the arena in an aerial slash that severs projectiles.',
  }),
  Object.freeze({
    id: 'veiledWard',
    name: 'Veiled Shell',
    keeper: 'Bai Wuji',
    levelId: 'veil',
    cost: 55,
    cooldown: 1.0,
    duration: 3.2,
    damage: 45,
    posture: 85,
    radius: 3.2,
    guardGain: 15,
    iframes: 0.24,
    streamReduction: 0.75,
    streamCost: 0.55,
    sigil: 'O',
    hint: 'Clear The Veiled Crossing',
    note: 'YOU LEARNED VEILED SHELL',
    line: 'Wrap in a rotating barrier that absorbs one blow and blasts enemies back.',
  }),
]);

export const PASSIVE_TECHNIQUES = Object.freeze([
  Object.freeze({
    id: 'oneBreath',
    name: 'One Breath',
    keeper: 'Lu Wusheng',
    levelId: 'sheathed',
    passive: true,
    cue: 'Guard + Hold Heavy',
    hint: 'Clear Cinderwood Hollow',
    note: 'YOU LEARNED ONE BREATH',
    line: 'Sheathe behind the guard and release a blink draw-slash.',
  }),
  Object.freeze({
    id: 'longSecond',
    name: 'The Long Second',
    keeper: 'Xin Yi',
    levelId: 'grove',
    passive: true,
    cue: 'Guard + Dodge',
    hint: 'Clear Windless Grove',
    note: 'YOU LEARNED THE LONG SECOND',
    line: 'Lean back in place under a strike without losing reach.',
  }),
]);

export const ACTIVE_TECHNIQUE_IDS = Object.freeze(ACTIVE_TECHNIQUES.map((t) => t.id));
export const TECHNIQUE_BY_ID = Object.freeze(
  Object.fromEntries([...ACTIVE_TECHNIQUES, ...PASSIVE_TECHNIQUES].map((t) => [t.id, t])),
);

export const getTechnique = (id) => (typeof id === 'string' && Object.hasOwn(TECHNIQUE_BY_ID, id) ? TECHNIQUE_BY_ID[id] : null);
export const isActiveTechnique = (id) => typeof id === 'string' && ACTIVE_TECHNIQUE_IDS.includes(id);
