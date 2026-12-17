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

export const LEVEL_ID_ALIASES = Object.freeze({
  wyrm: 'cinderwood',
  forest: 'cinderwood',
  hollow: 'cinderwood',
  ashfall: 'ash',
  disciple: 'ash',
  courtyard: 'ash',
  lord: 'starless',
  throne: 'starless',
  skybreak: 'ring',
  ascendant: 'ring',
  tianlei: 'ring',
  foxfire: 'fox',
  terrace: 'fox',
  wenyao: 'fox',
  sheathed: 'grove',
  windless: 'grove',
  bamboo: 'grove',
  wusheng: 'grove',
  one: 'code',
  script: 'code',
  scripthall: 'code',
  woke: 'code',
  xinyi: 'code',
  halcyon: 'city',
  plaza: 'city',
  neon: 'city',
  saviour: 'city',
  tomorrow: 'city',
  crossing: 'veil',
  veiled: 'veil',
  wuji: 'veil',
  untouched: 'veil',
  saint: 'foundry',
  falsesaint: 'foundry',
  anselm: 'foundry',
  mill: 'foundry',
  machine: 'foundry',
  highway: 'interchange',
  hauler: 'interchange',
  overpass: 'interchange',
});

export function normalizeTechniqueLevelId(levelId) {
  if (typeof levelId !== 'string' || !levelId) return null;
  const k = levelId.trim().toLowerCase();
  return LEVEL_ID_ALIASES[k] ?? k;
}

export const DEFAULT_TECHNIQUE = 'paperDouble';

export const ACTIVE_TECHNIQUES = Object.freeze([
  Object.freeze({
    id: 'paperDouble',
    name: 'Paper Double',
    keeper: 'Wen Yao',
    levelId: 'fox',
    levelAliases: Object.freeze(['foxfire']),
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
    levelId: 'city',
    levelAliases: Object.freeze(['halcyon']),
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
    levelAliases: Object.freeze(['crossing']),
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
    levelId: 'grove',
    levelAliases: Object.freeze(['sheathed']),
    passive: true,
    cue: 'Guard + Hold Heavy',
    hint: 'Clear The Windless Grove',
    note: 'YOU LEARNED ONE BREATH',
    line: 'Sheathe behind the guard and release a blink draw-slash.',
  }),
  Object.freeze({
    id: 'longSecond',
    name: 'The Long Second',
    keeper: 'Xin Yi',
    levelId: 'code',
    levelAliases: Object.freeze(['woke', 'scripthall']),
    passive: true,
    cue: 'Guard + Dodge',
    hint: 'Clear The Hall of Falling Script',
    note: 'YOU LEARNED THE LONG SECOND',
    line: 'Lean back in place under a strike without losing reach.',
  }),
]);

export const KEEPER_REWARD_META = Object.freeze({
  cinderwood: Object.freeze({ levelId: 'cinderwood', kind: 'subweapon', id: 'cinderFang', tag: 'cinderFang', remembranceId: 'cinderwood' }),
  ash: Object.freeze({ levelId: 'ash', kind: 'subweapon', id: 'ashPin', tag: 'ashPin', remembranceId: 'ash' }),
  starless: Object.freeze({ levelId: 'starless', kind: 'subweapon', id: 'starlessEdge', tag: 'starlessEdge', remembranceId: 'starless' }),
  ring: Object.freeze({ levelId: 'ring', kind: 'remembrance', id: 'ascendantVow', tag: 'ascendantVow', talismanId: 'ascendantStormRing', remembranceId: 'ring' }),
  fox: Object.freeze({ levelId: 'fox', kind: 'technique', id: 'paperDouble', tag: 'paperDouble', remembranceId: 'fox' }),
  grove: Object.freeze({ levelId: 'grove', kind: 'passive', id: 'oneBreath', tag: 'oneBreath', remembranceId: 'grove' }),
  code: Object.freeze({ levelId: 'code', kind: 'passive', id: 'longSecond', tag: 'longSecond', remembranceId: 'code' }),
  city: Object.freeze({ levelId: 'city', kind: 'technique', id: 'skybreakCut', tag: 'skybreakCut', remembranceId: 'city' }),
  veil: Object.freeze({ levelId: 'veil', kind: 'technique', id: 'veiledWard', tag: 'veiledWard', remembranceId: 'veil' }),
  foundry: Object.freeze({ levelId: 'foundry', kind: 'remembrance', id: 'glassCovenant', tag: 'glassCovenant', talismanId: 'saintGlassCrucible', sealId: 'foundrySaintSeal', remembranceId: 'foundry' }),
  interchange: Object.freeze({ levelId: 'interchange', kind: 'remembrance', id: 'chronoOverride', tag: 'chronoOverride', talismanId: 'chronoHaulerGear', sealId: 'interchangeChronoSeal', remembranceId: 'interchange' }),
});

export const ACTIVE_TECHNIQUE_IDS = Object.freeze(ACTIVE_TECHNIQUES.map((t) => t.id));
export const TECHNIQUE_BY_ID = Object.freeze(
  Object.fromEntries([...ACTIVE_TECHNIQUES, ...PASSIVE_TECHNIQUES].map((t) => [t.id, t])),
);

export const getTechnique = (id) => (typeof id === 'string' && Object.hasOwn(TECHNIQUE_BY_ID, id) ? TECHNIQUE_BY_ID[id] : null);
export const isActiveTechnique = (id) => typeof id === 'string' && ACTIVE_TECHNIQUE_IDS.includes(id);

export function techniqueForLevel(levelId) {
  const norm = normalizeTechniqueLevelId(levelId);
  if (!norm) return null;
  const raw = levelId.trim().toLowerCase();
  return [...ACTIVE_TECHNIQUES, ...PASSIVE_TECHNIQUES].find(
    (t) => t.levelId === norm || t.levelId === raw || t.levelAliases?.includes(raw),
  ) ?? null;
}

export function keeperRewardMeta(levelId) {
  const norm = normalizeTechniqueLevelId(levelId);
  return norm ? KEEPER_REWARD_META[norm] ?? null : null;
}
