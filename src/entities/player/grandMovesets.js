// Elden Ring Spellbook & 52 Unique Moveset Specifications for the Grand Arsenal (`grand.*`)
// Every weapon resolves an individually distinct combo chain, clip sequence, cadence, reach, and signature ability.

const BASE_HIT = {
  kind: 'light',
  guardable: true,
  parryable: true,
  bite: 1.0,
};

const mkHit = (combo, def) => ({ ...BASE_HIT, combo, ...def });

/** Elden Ring-inspired Spellbook (`[V]` cycles active spell for all Wands, Staves & Sacred Seals). */
export const ELDER_SPELLS = Object.freeze({
  auto: Object.freeze({ id: 'auto', name: 'Auto (Weapon)', short: 'Auto', summary: 'Use equipped catalyst signature spell rotation' }),
  fireball: Object.freeze({
    id: 'fireball', name: "Giantsflame Take Thee", short: 'Fireball', mode: 'arcBurst',
    damage: 48, poise: 34, speed: 18.5, splash: 2.35, count: 1, spread: 0, gravity: 13.5, vyAdd: 4.8,
    zone: 'firePool', glyphs: '*#@O', color: [2.55, 0.96, 0.20], colorEnd: [0.95, 0.22, 0.04],
    summary: 'Hurls a blazing Giantsflame orb that detonates and scorches the ground.',
  }),
  catchFlame: Object.freeze({
    id: 'catchFlame', name: 'Catch Flame Burst', short: 'Catch Flame', mode: 'coneBurst',
    damage: 38, poise: 26, radius: 3.4, zone: 'firePool',
    glyphs: '^#*~', color: [2.65, 1.15, 0.25], colorEnd: [0.92, 0.24, 0.04],
    summary: 'Instant close-range combustion blast leaving burning embers.',
  }),
  blackflame: Object.freeze({
    id: 'blackflame', name: 'Scouring Blackflame', short: 'Blackflame', mode: 'arcBurst',
    damage: 46, poise: 32, speed: 19.5, splash: 2.05, count: 2, spread: 0.24, gravity: 11.0, vyAdd: 3.6,
    zone: 'blackflamePool', glyphs: '#*@~', color: [2.15, 2.05, 2.45], colorEnd: [0.32, 0.16, 0.48],
    summary: 'Twin white-rimmed Godskin blackflame fireballs sapping health over time.',
  }),
  glintstoneComet: Object.freeze({
    id: 'glintstoneComet', name: 'Glintstone Cometshard', short: 'Glintstone', mode: 'bolt',
    damage: 36, poise: 22, speed: 30, range: 26, splash: 0.85, piercing: true, homing: 2.2, size: 0.42,
    glyphs: 'o*=>', color: [0.55, 1.85, 2.85], colorEnd: [0.16, 0.52, 1.35],
    summary: 'High-velocity piercing cerulean glintstone spear with subtle tracking.',
  }),
  carianSlicer: Object.freeze({
    id: 'carianSlicer', name: 'Carian Greatsword Moonblade', short: 'Carian Blade', mode: 'bladeWave',
    damage: 42, poise: 30, speed: 24, range: 17.5, splash: 1.45, piercing: true, size: 0.54,
    glyphs: ')*+C', color: [0.65, 1.45, 2.95], colorEnd: [0.18, 0.42, 1.45],
    summary: 'Sweeps a giant conjured Carian sapphire sword arc through enemies.',
  }),
  rockSling: Object.freeze({
    id: 'rockSling', name: 'Gravity Rock Sling', short: 'Rock Sling', mode: 'boulderFan',
    damage: 28, poise: 30, speed: 22, count: 3, spread: 0.38, splash: 1.15, size: 0.44, gravity: 9.2, vyAdd: 2.6,
    glyphs: '@#O*', color: [1.55, 0.72, 2.75], colorEnd: [0.46, 0.18, 1.15],
    summary: 'Wrenches 3 violet gravity boulders from earth to stagger bosses fast.',
  }),
  starsOfRuin: Object.freeze({
    id: 'starsOfRuin', name: 'Stars of Ruin Barrage', short: 'Stars of Ruin', mode: 'homingFan',
    damage: 18, poise: 14, speed: 22, count: 6, spread: 0.58, splash: 0.72, homing: 4.4, size: 0.30,
    glyphs: '*·+o', color: [0.75, 2.25, 2.65], colorEnd: [0.18, 0.65, 1.25],
    summary: 'Volley of 6 relentless homing glintstone stars.',
  }),
  ranniDarkMoon: Object.freeze({
    id: 'ranniDarkMoon', name: "Ranni's Dark Moon", short: 'Dark Moon', mode: 'moonOrb',
    damage: 58, poise: 44, speed: 12.5, splash: 2.85, homing: 1.8, size: 0.68,
    glyphs: 'O°*·', color: [0.95, 1.95, 2.85], colorEnd: [0.32, 0.85, 1.65],
    summary: 'Launches a drifting frost-moon orb that detonates in an icy shockwave.',
  }),
  cometAzur: Object.freeze({
    id: 'cometAzur', name: 'Comet Azur Ray', short: 'Comet Azur', mode: 'azurRay',
    damage: 24, poise: 18, speed: 36, count: 5, splash: 1.05, size: 0.50,
    glyphs: '=>*O', color: [0.45, 2.35, 2.75], colorEnd: [0.12, 0.75, 1.25],
    summary: 'Channels a piercing torrent of primeval emerald-cyan starlight.',
  }),
  lightningSpear: Object.freeze({
    id: 'lightningSpear', name: 'Sunlight Lightning Spear', short: 'Lightning Spear', mode: 'bolt',
    damage: 40, poise: 30, speed: 34, range: 26, splash: 0.85, piercing: false, homing: 1.4, size: 0.40,
    glyphs: '!|*+', color: [2.55, 2.05, 0.55], colorEnd: [1.15, 0.58, 0.12],
    summary: 'Hurls a crackling spear of golden ancient dragon lightning.',
  }),
  ancientLightning: Object.freeze({
    id: 'ancientLightning', name: "Ancient Dragons' Lightning", short: 'Dragon Storm', mode: 'skyStorm',
    damage: 30, poise: 26, strikes: 4,
    glyphs: '!|*+', color: [2.45, 0.58, 0.35], colorEnd: [1.25, 0.22, 0.12],
    summary: 'Calls down 4 crimson dragon lightning pillars around the target.',
  }),
  bloodboon: Object.freeze({
    id: 'bloodboon', name: 'Bloodboon Sacred Flame', short: 'Bloodboon', mode: 'arcBurst',
    damage: 34, poise: 22, speed: 19, splash: 1.85, count: 3, spread: 0.42, gravity: 11.5, vyAdd: 3.4,
    zone: 'bloodPool', glyphs: "+*.'", color: [2.35, 0.28, 0.32], colorEnd: [0.75, 0.04, 0.08],
    summary: 'Scatters searing Formless Mother bloodflame arcs leaving burning pools.',
  }),
  lorettaBow: Object.freeze({
    id: 'lorettaBow', name: "Loretta's Greatbow Rain", short: 'Greatbow Rain', mode: 'skyRain',
    damage: 24, poise: 20, count: 6,
    glyphs: '=>*O', color: [0.78, 1.75, 2.75], colorEnd: [0.22, 0.65, 1.45],
    summary: 'Drops a celestial barrage of glintstone greatarrows from above.',
  }),
  dragonfire: Object.freeze({
    id: 'dragonfire', name: 'Agheel Dragonfire Breath', short: 'Dragonfire', mode: 'coneBurst',
    damage: 50, poise: 36, radius: 4.8, zone: 'firePool',
    glyphs: '^#@*', color: [2.55, 0.85, 0.22], colorEnd: [0.95, 0.16, 0.04],
    summary: 'Exhales a broad sea of dragon flame igniting the battlefield.',
  }),
});

export const ELDER_SPELL_IDS = Object.freeze(Object.keys(ELDER_SPELLS));

/** Canonical structural signature verifying every weapon moveset is measurably distinct. */
export function movesetSignature(set, stats = null) {
  const fmt = (m) => {
    if (!m) return '-';
    const c = m.anim?.clip ?? 'base';
    const d = (m.windup ?? 0).toFixed(3);
    const dmg = `${m.damage ?? 0}/${m.poise ?? 0}`;
    const sp = `${m.special ?? ''}:${m.spell ?? ''}:${m.contact ?? ''}:${c}:${d}:${dmg}:${(m.reach ?? 0).toFixed(2)}`;
    return `${m.name ?? ''}|${sp}`;
  };
  const base = set
    ? [...(set.light ?? []).map(fmt), fmt(set.heavy), fmt(set.cleave), fmt(set.sprint), fmt(set.roll)].join(';')
    : 'CLASSIC_LONGSWORD_DEFAULT';
  const sm = stats ? `${(stats.speedMult ?? 1).toFixed(2)}:${(stats.dmgMult ?? 1).toFixed(2)}:${stats.caster?.defaultSpell ?? ''}` : '';
  return `${base}#${sm}`;
}

function buildMoveset({
  c, clips, w = 0.11, dmg = 34, poise = 24, reach = 0.68, lunge = 0.52,
  heavySpec = 'wave', finisherSpell = null, contact = 'sweep', heavyClip = null, cleaveClip = null, sprintClip = null, rollClip = null,
  two = 0, hop = 0.16, spellMode = false, boltSpell = null,
}) {
  const [n0, n1, n2, n3, nh, nc, ns, nr] = c;
  const [c0, c1, c2, c3] = clips;
  const spTag = (i) => (spellMode ? (Array.isArray(boltSpell) ? boltSpell[i] : boltSpell) : null);
  const animOf = (clip, ex = {}) => ({ kind: 'clip', clip, ...(two ? { two: 1, hs: 0 } : {}), ...ex });
  return Object.freeze({
    light: [
      mkHit(1, { name: n0, ...(spTag(0) ? { spell: spTag(0), special: spTag(0) } : {}), anim: animOf(c0), windup: +w.toFixed(3), active: 0.12, recovery: +(w + 0.10).toFixed(3), chain: +(w + 0.14).toFixed(3), damage: dmg, poise, reach, lunge, contact }),
      mkHit(2, { name: n1, ...(spTag(1) ? { spell: spTag(1), special: spTag(1) } : {}), anim: animOf(c1), windup: +(w * 0.95).toFixed(3), active: 0.12, recovery: +(w + 0.10).toFixed(3), chain: +(w + 0.14).toFixed(3), damage: Math.round(dmg * 1.08), poise: Math.round(poise * 1.08), reach: +(reach + 0.04).toFixed(2), lunge: +(lunge * 0.94).toFixed(2), contact }),
      mkHit(3, { name: n2, ...(spTag(2) ? { spell: spTag(2), special: spTag(2) } : {}), anim: animOf(c2, { spin: 1, spinFeet: 'hop' }), windup: +(w * 1.15).toFixed(3), active: 0.14, recovery: +(w + 0.13).toFixed(3), chain: +(w + 0.17).toFixed(3), damage: Math.round(dmg * 1.18), poise: Math.round(poise * 1.18), reach: +(reach + 0.08).toFixed(2), lunge: +(lunge * 1.08).toFixed(2), contact }),
      mkHit(4, { name: n3, special: heavySpec, ...(finisherSpell ? { spell: finisherSpell } : {}), anim: animOf(c3, { hop }), windup: +(w * 1.65).toFixed(3), active: 0.15, recovery: +(w + 0.24).toFixed(3), chain: +(w + 0.28).toFixed(3), damage: Math.round(dmg * 1.46), poise: Math.round(poise * 1.48), reach: +(reach + 0.14).toFixed(2), lunge: +(lunge * 1.28).toFixed(2), heavy: true, contact }),
    ],
    heavy: {
      kind: 'heavy', name: nh, special: heavySpec, ...(finisherSpell ? { spell: finisherSpell } : {}),
      anim: animOf(heavyClip ?? c3, { hop: hop + 0.04, turn: 0.22 }),
      windup: +(w * 1.85).toFixed(3), active: 0.16, recovery: +(w + 0.26).toFixed(3), chain: +(w + 0.30).toFixed(3),
      damage: Math.round(dmg * 1.62), poise: Math.round(poise * 1.64), reach: +(reach + 0.16).toFixed(2), lunge: +(lunge * 1.45).toFixed(2), dash: spellMode ? 2.0 : 5.6, heavy: true, contact,
    },
    cleave: {
      kind: 'heavy', name: nc, special: heavySpec, ...(finisherSpell ? { spell: finisherSpell } : {}),
      anim: animOf(cleaveClip ?? heavyClip ?? c2, { hop: hop + 0.08 }),
      windup: +(w * 2.1).toFixed(3), active: 0.17, recovery: +(w + 0.30).toFixed(3), chain: +(w + 0.32).toFixed(3),
      damage: Math.round(dmg * 1.56), damageMax: Math.round(dmg * 3.05), poise: Math.round(poise * 1.55), poiseMax: Math.round(poise * 2.95),
      reach: +(reach + 0.20).toFixed(2), lunge: +(lunge * 1.15).toFixed(2), travel: spellMode ? 1.5 : 3.6, travelMax: spellMode ? 2.8 : 6.8, dash: spellMode ? 2.8 : 6.8, heavy: true, contact,
    },
    sprint: mkHit(1, { name: ns, ...(spTag(0) ? { spell: spTag(0), special: spTag(0) } : {}), anim: animOf(sprintClip ?? c0), windup: +(w * 0.85).toFixed(3), active: 0.13, recovery: +(w + 0.11).toFixed(3), chain: +(w + 0.16).toFixed(3), damage: Math.round(dmg * 1.12), poise: Math.round(poise * 1.10), reach: +(reach + 0.08).toFixed(2), lunge: +(lunge * 1.55).toFixed(2), contact }),
    roll: mkHit(1, { name: nr, ...(spTag(1) ? { spell: spTag(1), special: spTag(1) } : {}), anim: animOf(rollClip ?? c1), windup: +(w * 0.82).toFixed(3), active: 0.11, recovery: +(w + 0.09).toFixed(3), chain: +(w + 0.13).toFixed(3), damage: dmg, poise, reach, lunge: +(lunge * 1.05).toFixed(2), contact }),
  });
}

// 52 Unique Grand Arsenal Movesets matching every entry in `grandWeapons.js`
export const GRAND_MOVESETS = Object.freeze({
  // ---- Mage / Faith Catalysts (10) ----
  pyroWand: buildMoveset({
    c: ['Ember Snap', 'Catch Flame Sweep', 'Blazing Whip-Flick', 'Giantsflame Fireball', 'Giantsflame Meteor', 'Agheel Flame Convergence', 'Running Spark Sling', 'Rolling Catch Flame'],
    clips: ['castFireball', 'wandFlickR', 'castArc', 'castFireball'], heavyClip: 'castFireball', cleaveClip: 'castDragonRoar',
    w: 0.082, dmg: 22, poise: 15, reach: 0.24, lunge: 0.20, heavySpec: 'fireball', finisherSpell: 'fireball', spellMode: true,
    boltSpell: ['catchFlame', 'catchFlame', 'fireball', 'fireball'],
  }),
  blackflameStaff: buildMoveset({
    c: ['Godskin Black Orb', 'Blackflame Sweep', 'Destined Scourge Whip', 'Scouring Blackflame', 'Blackflame Ritual', 'Godslayer Tempest', 'Advancing Obsidian Orb', 'Step Blackflame'],
    clips: ['castArc', 'staffSweep', 'scytheRise', 'castFireball'], heavyClip: 'castMoonRaise', cleaveClip: 'castDragonRoar',
    w: 0.108, dmg: 26, poise: 20, reach: 0.34, lunge: 0.22, heavySpec: 'blackflame', finisherSpell: 'blackflame', spellMode: true, two: 1,
    boltSpell: ['blackflame', 'bolt', 'blackflame', 'blackflame'],
  }),
  carianScepter: buildMoveset({
    c: ['Carian Slicer Cut', 'Glintblade Crescent', 'Piercer Moonbeam', "Carian Moonblade", 'Carian Spinning Weapon', 'Full-Moon Piercer', 'Dash Carian Slicer', 'Roll Moonblade'],
    clips: ['castCarianSlash', 'moonArc', 'castBeamHold', 'castMoonRaise'], heavyClip: 'castCarianSlash', cleaveClip: 'castMoonRaise',
    w: 0.095, dmg: 27, poise: 22, reach: 0.56, lunge: 0.32, heavySpec: 'carianSlicer', finisherSpell: 'ranniDarkMoon', spellMode: true,
    boltSpell: ['carianSlicer', 'carianSlicer', 'glintstoneComet', 'carianSlicer'],
  }),
  azurStaff: buildMoveset({
    c: ['Primeval Ray Pulse', 'Azur Twin Comet', 'Crystal Vortex Beam', 'Comet Azur Convergence', 'Eternal Azur Torrent', 'Primeval Star Beam', 'Glide Comet', 'Roll Glintstone'],
    clips: ['castBeamHold', 'castBolt', 'staffPlant', 'castBeamHold'], heavyClip: 'castBeamHold', cleaveClip: 'castBeamHold',
    w: 0.118, dmg: 28, poise: 22, reach: 0.38, lunge: 0.22, heavySpec: 'cometAzur', finisherSpell: 'cometAzur', spellMode: true, two: 1,
    boltSpell: ['glintstoneComet', 'glintstoneComet', 'cometAzur', 'cometAzur'],
  }),
  meteorStaff: buildMoveset({
    c: ['Gravity Well Pull', 'Rock Sling Shatter', 'Starcaller Meteor Drop', 'Astel Meteor Storm', 'Crushing Gravity Quake', 'Singularity Boulders', 'Lunge Rock Sling', 'Step Gravity Pulse'],
    clips: ['castRockLift', 'staffPlant', 'castRockLift', 'castSlam'], heavyClip: 'castRockLift', cleaveClip: 'hammerCrush',
    w: 0.126, dmg: 30, poise: 30, reach: 0.48, lunge: 0.24, heavySpec: 'rockSling', finisherSpell: 'rockSling', spellMode: true, two: 1,
    boltSpell: ['rockSling', 'bolt', 'rockSling', 'rockSling'],
  }),
  frostWand: buildMoveset({
    c: ['Rime Shard Snap', 'Freezing Slicer', 'Glintstone Hail', "Ranni's Dark Moon", 'Snow Witch Blizzard', 'Lunar Frost Detonation', 'Skate Frostbolt', 'Evade Rime Cut'],
    clips: ['wandFlickR', 'castCarianSlash', 'castArc', 'castMoonRaise'], heavyClip: 'castMoonRaise', cleaveClip: 'castMoonRaise',
    w: 0.078, dmg: 23, poise: 16, reach: 0.28, lunge: 0.20, heavySpec: 'ranniDarkMoon', finisherSpell: 'ranniDarkMoon', spellMode: true,
    boltSpell: ['glintstoneComet', 'carianSlicer', 'ranniDarkMoon', 'ranniDarkMoon'],
  }),
  deathPrinceStaff: buildMoveset({
    c: ['Rancorcall Wisp', 'Ancient Death Rancor', 'Specter Swarm Volley', 'Stars of Ruin Necro', 'Prince of Death Hail', 'Eclipse Spirit Deluge', 'Spectral Dash Cast', 'Roll Death Rancor'],
    clips: ['castArc', 'staffSweep', 'wandFlickR', 'castMoonRaise'], heavyClip: 'castSlam', cleaveClip: 'castDragonRoar',
    w: 0.104, dmg: 25, poise: 18, reach: 0.36, lunge: 0.22, heavySpec: 'starsOfRuin', finisherSpell: 'starsOfRuin', spellMode: true, two: 1,
    boltSpell: ['starsOfRuin', 'glintstoneComet', 'starsOfRuin', 'starsOfRuin'],
  }),
  bloodThornStaff: buildMoveset({
    c: ['Briar Thorn Lash', 'Aberrant Blood Orb', 'Scarlet Briar Rake', 'Bloodboon Sacred Flame', 'Formless Mother Rift', 'Sanguine Briar Eruption', 'Crimson Rush Thorn', 'Step Bloodboon'],
    clips: ['scytheRise', 'castArc', 'bloodHook', 'castFireball'], heavyClip: 'castFireball', cleaveClip: 'castSlam',
    w: 0.094, dmg: 25, poise: 20, reach: 0.44, lunge: 0.28, heavySpec: 'bloodboon', finisherSpell: 'bloodboon', spellMode: true,
    boltSpell: ['bloodboon', 'bloodboon', 'bloodboon', 'bloodboon'],
  }),
  frenziedSeal: buildMoveset({
    c: ['Frenzied Flame Spark', 'Unendurable Frenzy', 'Honed Dragon Bolt', "Ancient Dragons' Lightning", 'Three Fingers Storm', 'Red-Gold Lightning Deluge', 'Dash Lightning Spear', 'Snap Frenzy'],
    clips: ['castBolt', 'castDragonRoar', 'faithDiscus', 'castDragonRoar'], heavyClip: 'castDragonRoar', cleaveClip: 'castSlam',
    w: 0.088, dmg: 26, poise: 22, reach: 0.32, lunge: 0.26, heavySpec: 'ancientLightning', finisherSpell: 'ancientLightning', spellMode: true,
    boltSpell: ['lightningSpear', 'fireball', 'ancientLightning', 'ancientLightning'],
  }),
  dragonCommunionSeal: buildMoveset({
    c: ['Dragonclaw Swipe', 'Dragonmaw Crunch', 'Ekzykes Scarlet Gust', 'Agheel Dragonfire Breath', 'Elder Dragon Roar', 'Magma Wyrm Cataclysm', 'Charging Dragonclaw', 'Snap Dragonfire'],
    clips: ['clawRend', 'clawRend', 'castDragonRoar', 'castDragonRoar'], heavyClip: 'castDragonRoar', cleaveClip: 'hammerCrush',
    w: 0.102, dmg: 30, poise: 28, reach: 0.46, lunge: 0.36, heavySpec: 'dragonfire', finisherSpell: 'dragonfire', spellMode: true,
    boltSpell: ['catchFlame', 'dragonfire', 'dragonfire', 'dragonfire'],
  }),

  // ---- Colossal / Curved Greatswords (6) ----
  blasphemous: buildMoveset({
    c: ['Blasphemous Flame Sweep', 'Magma Serpent Rise', 'Rykard Abyssal Horizon', "Taker's Flames Eruption", 'Blasphemous Magma Tide', 'Charred World Sever', 'Magma Dash Cleave', 'Rising Cinder Cut'],
    clips: ['abyssSweep', 'gsRise', 'gsSweep', 'hammerCrush'], heavyClip: 'castFireball', cleaveClip: 'hammerCrush',
    w: 0.185, dmg: 44, poise: 34, reach: 0.78, lunge: 0.50, heavySpec: 'fireball', finisherSpell: 'fireball', two: 1,
  }),
  darkMoonGS: buildMoveset({
    c: ['Darkmoon Frost Sweeper', 'Glintstone Rime Rise', 'Full-Moon Wide Arc', 'Moonlight Frost Wave', 'Frostmoon Charged Beam', 'Ranni Celestial Sever', 'Glacier Dash Slash', 'Step Frost Rising'],
    clips: ['moonArc', 'gsRise', 'abyssSweep', 'heavyCrush'], heavyClip: 'castCarianSlash', cleaveClip: 'gsOverhead',
    w: 0.168, dmg: 42, poise: 34, reach: 0.80, lunge: 0.54, heavySpec: 'carianSlicer', finisherSpell: 'carianSlicer', two: 1,
  }),
  malikethBlade: buildMoveset({
    c: ['Destined Death Cleave', 'Black Blade Spin-Slash', 'Shadow Claw Guillotine', 'Destined Death Vortex', 'Shattered Rune Barrage', 'Destined Death Calamity', 'Leaping Black Slash', 'Quick Death Sweep'],
    clips: ['abyssSweep', 'heavySpin', 'gsOverhead', 'axeHew'], heavyClip: 'gsOverhead', cleaveClip: 'heavySpin',
    w: 0.172, dmg: 46, poise: 40, reach: 0.84, lunge: 0.62, heavySpec: 'blackflame', finisherSpell: 'blackflame', two: 1,
  }),
  starscourgeGS: buildMoveset({
    c: ['Starscourge Cross Cleave', 'Twin Gravity Slam', 'Radahn Whirlwind Arc', 'Starcaller Cry Explosion', 'Gravity Pull Earthshatter', 'Meteor Convergence Chop', 'Juggernaut Gravity Rush', 'Crouch Twin Crush'],
    clips: ['dualXCut', 'axeHew', 'heavySpin', 'hammerCrush'], heavyClip: 'castRockLift', cleaveClip: 'hammerCrush',
    w: 0.192, dmg: 48, poise: 44, reach: 0.86, lunge: 0.58, heavySpec: 'gravityPulse', two: 1,
  }),
  godslayerGS: buildMoveset({
    c: ['Helix Blackflame Cut', 'Colossal Flame Rise', 'Spiral Coil Sweep', "Queen's Blackflame Arc", 'Godslaying Spiral Flame', 'Destined Coil Guillotine', 'Crimson Coil Charge', 'Step Helix Slash'],
    clips: ['gsSweep', 'odachiSweep', 'abyssSweep', 'heavySpin'], heavyClip: 'abyssSweep', cleaveClip: 'gsOverhead',
    w: 0.162, dmg: 43, poise: 34, reach: 0.82, lunge: 0.56, heavySpec: 'blackflame', finisherSpell: 'blackflame', two: 1,
  }),
  bloodhoundFang: buildMoveset({
    c: ['Curved Wolf Fang', 'Backstep Finesse', 'Hound Crescent Rise', "Bloodhound's Finesse Wave", 'Sanguine Backflip Sever', 'Lupine Crimson Fang', 'Bloodhound Blitz', 'Roll Hook Cut'],
    clips: ['crescentHook', 'saberFlick', 'risingBackhand', 'heavyCrush'], heavyClip: 'crescentHook', cleaveClip: 'gsCleave',
    w: 0.136, dmg: 40, poise: 30, reach: 0.78, lunge: 0.64, heavySpec: 'wave',
  }),

  // ---- Katanas / Sabers (6) ----
  riversOfBlood: buildMoveset({
    c: ['Okina Crimson Draw', 'Corpse Piler Slash', 'Sanguine Flicker', 'Corpse Piler Bloodstorm', 'Mohg Crimson Fountain', 'Rivers of Blood Sever', 'Red-Mist Dash', 'Snap Blood Slash'],
    clips: ['iaiDraw', 'bloodHook', 'crimsonFrenzy', 'saberFlick'], heavyClip: 'crimsonFrenzy', cleaveClip: 'moonRibbonSpin',
    w: 0.088, dmg: 32, poise: 20, reach: 0.74, lunge: 0.62, heavySpec: 'bloodboon', finisherSpell: 'bloodboon',
  }),
  handOfMalenia: buildMoveset({
    c: ['Valkyrie Golden Draw', 'Lotus Petal Slash', 'Graceful Whirling Cut', 'Waterfowl Dance Tempest', 'Scarlet Lotus Flurry', 'Miquella Blade Cyclone', 'Gossamer Dash Cut', 'Step Petal Flick'],
    clips: ['swallowFlick', 'moonRibbonSpin', 'risingWhirl', 'crimsonFrenzy'], heavyClip: 'crimsonFrenzy', cleaveClip: 'twinbladeWhirl',
    w: 0.078, dmg: 31, poise: 18, reach: 0.82, lunge: 0.68, heavySpec: 'flurryStrike',
  }),
  serpentbone: buildMoveset({
    c: ['Double Viper Slash', 'Jade Fang Flick', 'Venomous Coil Cut', 'Noxious Miasma Rend', 'Deadly Adder Fang', 'Toxic Jade Cloud-Sever', 'Serpent Lunge', 'Crouch Fang Drop'],
    clips: ['viperSnap', 'serpentSweep', 'fangDrop', 'odachiSweep'], heavyClip: 'fangDrop', cleaveClip: 'serpentSweep',
    w: 0.090, dmg: 33, poise: 22, reach: 0.72, lunge: 0.56, heavySpec: 'wave',
  }),
  dragonscaleBlade: buildMoveset({
    c: ['Ice-Lightning Iai', 'Frost Dragon Slash', 'Frozen Bolt Flick', 'Frozen Lightning Strike', 'Dragonkin Cryo Storm', 'Permafrost Sky Sever', 'Cryo Spark Dash', 'Roll Frost Draw'],
    clips: ['iaiDraw', 'moonArc', 'risingSlash', 'castDragonRoar'], heavyClip: 'heavyCrush', cleaveClip: 'castDragonRoar',
    w: 0.092, dmg: 34, poise: 23, reach: 0.74, lunge: 0.58, heavySpec: 'honedBolt',
  }),
  meteoOre: buildMoveset({
    c: ['Ichimonji Draw', 'Meteor Gravity Chop', 'Obsidian Iron Cleave', 'Gravitas Shockwave', 'Iron Meteor Slam', 'Voidstone Downstroke', 'Meteor Dash Chop', 'Step Iron Upper'],
    clips: ['iaiDraw', 'axeChop', 'odachiSweep', 'hammerCrush'], heavyClip: 'hammerCrush', cleaveClip: 'axeChop',
    w: 0.114, dmg: 38, poise: 32, reach: 0.72, lunge: 0.52, heavySpec: 'gravityPulse', two: 1,
  }),
  celestialDao: buildMoveset({
    c: ['Celestial Thread Cut', 'Azure Cloud Flick', 'Wuxia Wind Sweep', 'Sky-Splitting Cloud Wave', 'Jade Dynasty Whirl', 'Astral Horizon Dadao', 'Cloud-Step Dash', 'Low Swallow Turn'],
    clips: ['jianThread', 'saberFlick', 'odachiSweep', 'swallowFlick'], heavyClip: 'moonRibbonSpin', cleaveClip: 'crescentHook',
    w: 0.096, dmg: 35, poise: 25, reach: 0.78, lunge: 0.60, heavySpec: 'wave',
  }),

  // ---- Twinblades, Claws & Dual (6) ----
  eleonoraPoleblade: buildMoveset({
    c: ['Yura Blood Spin', 'Crimson Corkscrew', 'Bloodflame Rotor', 'Bloodblade Dance', 'Sanguine Vortex Whirl', 'Eleonora Crimson Leap', 'Rotor Sprint Slash', 'Evade Pole Cut'],
    clips: ['twinbladeWhirl', 'twinbladeCorkscrew', 'crimsonFrenzy', 'moonRibbonSpin'], heavyClip: 'twinbladeCorkscrew', cleaveClip: 'bloodHook',
    w: 0.086, dmg: 30, poise: 20, reach: 0.76, lunge: 0.64, heavySpec: 'bloodboon', finisherSpell: 'bloodboon', two: 1,
  }),
  godskinPeeler: buildMoveset({
    c: ['Peeler Vortex Spin', 'Phantom Pike Thrust', 'Blackflame Helix', 'Black Flame Tornado', 'Apostle Corkscrew', 'Scouring Wind Spiral', 'Spiral Lance Charge', 'Roll Corkscrew'],
    clips: ['twinbladeCorkscrew', 'spearFlurryPoke', 'glaiveTwin', 'heavySpin'], heavyClip: 'twinbladeWhirl', cleaveClip: 'twinbladeCorkscrew',
    w: 0.092, dmg: 31, poise: 22, reach: 0.80, lunge: 0.68, heavySpec: 'blackflame', finisherSpell: 'blackflame', two: 1,
  }),
  euporiaTwin: buildMoveset({
    c: ['Euporia Dawn Rotor', 'Sacred Spire Poke', 'Solar Halo Spin', 'Vortex of Radiant Light', 'Aureole Golden Wave', 'Sunlight Twin Cyclone', 'Dawnblade Rush', 'Step Radiant Sweep'],
    clips: ['glaiveTwin', 'twinbladeWhirl', 'swallowFlick', 'heavyRise'], heavyClip: 'twinbladeWhirl', cleaveClip: 'castSlam',
    w: 0.090, dmg: 32, poise: 24, reach: 0.78, lunge: 0.62, heavySpec: 'wrath', two: 1,
  }),
  raptorTalons: buildMoveset({
    c: ['Raven Left Rend', 'Shadow Right Claw', 'Dual Talons X-Cross', 'Raptor Swoop Barrage', 'Feral Midnight Shred', 'Predator Claw Storm', 'Shadow Pounce Claws', 'Quick Talon Rip'],
    clips: ['clawRend', 'dualOffhandL', 'dualXCut', 'crimsonFrenzy'], heavyClip: 'clawRend', cleaveClip: 'dualXCut',
    w: 0.064, dmg: 24, poise: 15, reach: 0.46, lunge: 0.58, heavySpec: 'riposteBurst',
  }),
  cypherPata: buildMoveset({
    c: ['Cipher Rune Jab', 'Two-Finger Cross', 'Unblockable Light Cut', 'Unblockable Blade Thrust', 'Sacred Script Flurry', 'Holy Cipher Impaler', 'Flash Rune Dash', 'Snap Cipher Slash'],
    clips: ['lunge', 'clawRend', 'rapierFlurry', 'spearCharge'], heavyClip: 'rapierFlurry', cleaveClip: 'spearFlurryPoke',
    w: 0.072, dmg: 28, poise: 24, reach: 0.58, lunge: 0.66, heavySpec: 'wrath', contact: 'thrust',
  }),
  ornamentalPair: buildMoveset({
    c: ['Golden Straight Thrust', 'Scissor Pair Cross', 'Royal Fencer Combo', 'Golden Tempering Flurry', 'Stormveil Dual Sever', 'Aureate Twin Strike', 'Gilded Dash Pair', 'Low Scissor Parry'],
    clips: ['dualCrossR', 'dualOffhandL', 'rapierFlurry', 'dualXCut'], heavyClip: 'dualXCut', cleaveClip: 'crimsonFrenzy',
    w: 0.076, dmg: 27, poise: 20, reach: 0.56, lunge: 0.60, heavySpec: 'discus', finisherSpell: 'wrath',
  }),

  // ---- Polearms & Scythes (6) ----
  boltOfGransax: buildMoveset({
    c: ['Gransax Spear Thrust', 'Dragon Pike High', 'Red-Lightning Sweep', 'Ancient Lightning Spear', 'Capital Sky-Bolt', 'Apex Gransax Railgun', 'Lightning Lance Dash', 'Quick Dragon Jab'],
    clips: ['spearJab', 'spearHighJab', 'spearSweep', 'spearCharge'], heavyClip: 'castBolt', cleaveClip: 'spearCharge',
    w: 0.104, dmg: 36, poise: 28, reach: 0.96, lunge: 0.68, heavySpec: 'ancientLightning', finisherSpell: 'ancientLightning', contact: 'thrust',
  }),
  vykeWarSpear: buildMoveset({
    c: ['Knight Vyke Thrust', 'Frenzied Pike Sweep', 'Smoldering Haft Swing', 'Frenzyflame Thrust Slam', 'Madness Flame Eruption', 'Three Fingers Plunge', 'Madness Spear Charge', 'Roll Vyke Poke'],
    clips: ['spearHighJab', 'spearSweep', 'axeChop', 'hammerCrush'], heavyClip: 'spearCharge', cleaveClip: 'gsOverhead',
    w: 0.112, dmg: 38, poise: 32, reach: 0.92, lunge: 0.64, heavySpec: 'fireball', finisherSpell: 'fireball', contact: 'thrust', two: 1,
  }),
  mohgTrident: buildMoveset({
    c: ['Luminary Blood Thrust', 'Three-Prong Sweep', 'Dynasty Skewer', 'Bloodboon Ritual Nova', 'NIHIL Sacred Ignition', 'Formless Mother Trident', 'Sanguine Pike Charge', 'Step Prong Jab'],
    clips: ['spearFlurryPoke', 'spearSweep', 'staffPlant', 'castDragonRoar'], heavyClip: 'castDragonRoar', cleaveClip: 'staffPlant',
    w: 0.122, dmg: 40, poise: 34, reach: 0.98, lunge: 0.58, heavySpec: 'bloodboon', finisherSpell: 'bloodboon', two: 1,
  }),
  wingedScythe: buildMoveset({
    c: ['Angel Wing Reap', 'White Silver Rise', 'Seraph Orbit Sweep', 'Angelic Wings Guillotine', 'Heavenly Halting Sever', 'Radiant Seraph Harvest', 'Winged Reaper Rush', 'Low Feather Hook'],
    clips: ['scytheReap', 'scytheRise', 'moonArc', 'heavyCrush'], heavyClip: 'scytheRise', cleaveClip: 'scytheReap',
    w: 0.108, dmg: 37, poise: 28, reach: 0.88, lunge: 0.60, heavySpec: 'wrath', two: 1,
  }),
  graveScythe: buildMoveset({
    c: ['Specter Reap', 'Phantom Spinning Hook', 'Gravekeeper Orbit', 'Phantom Slash', 'Haunted Soul Tornado', 'Deathbed Grave Harvest', 'Ghostly Scythe Dash', 'Step Shade Reap'],
    clips: ['scytheRise', 'scytheReap', 'twinbladeWhirl', 'abyssSweep'], heavyClip: 'twinbladeWhirl', cleaveClip: 'scytheReap',
    w: 0.116, dmg: 39, poise: 30, reach: 0.90, lunge: 0.56, heavySpec: 'gravityPulse', two: 1,
  }),
  lorettaWarSickle: buildMoveset({
    c: ['Haligtree Sickle Arc', 'Silver Glaive Poke', 'Carian Twin-Sickle', "Loretta's Slash Double", 'Royal Magic Crescent', 'Knight of Haligtree Wave', 'Mounted Sickle Dash', 'Roll Crescent Rise'],
    clips: ['glaiveTwin', 'crescentHook', 'spearJab', 'castCarianSlash'], heavyClip: 'crescentHook', cleaveClip: 'glaiveTwin',
    w: 0.106, dmg: 37, poise: 27, reach: 0.92, lunge: 0.62, heavySpec: 'lorettaBow', finisherSpell: 'lorettaBow', two: 1,
  }),

  // ---- Heavy Axes, Hammers & Flails (6) ----
  godfreyAxe: buildMoveset({
    c: ['Hoarah Loux Hew', 'Lion King Side-Split', 'Royal Chieftain Spin', 'Regal Roar Earthshaker', 'Earthshaker Quake', 'First Elden Lord Smash', 'Chieftain Axe Charge', 'Low Lion Rise'],
    clips: ['axeHew', 'gsSweep', 'abyssSweep', 'hammerCrush'], heavyClip: 'castDragonRoar', cleaveClip: 'axeChop',
    w: 0.198, dmg: 50, poise: 50, reach: 0.86, lunge: 0.54, heavySpec: 'earthshatter', two: 1,
  }),
  marikaHammer: buildMoveset({
    c: ['Numen Hammer Crush', 'Golden Order Sweep', 'Erdtree Anvil Smash', "Gold Breaker Ascend", 'Shattered Elden Ring', 'Radagon Gold Earthshatter', 'Radiant Maul Charge', 'Step Golden Hammer'],
    clips: ['hammerCrush', 'axeHew', 'gsRise', 'castSlam'], heavyClip: 'hammerCrush', cleaveClip: 'castSlam',
    w: 0.148, dmg: 42, poise: 46, reach: 0.72, lunge: 0.54, heavySpec: 'wrath',
  }),
  giantCrusher: buildMoveset({
    c: ['Titan Overhead Maul', 'Colossal Stone Sweep', 'Mountain Crusher Slam', "Lion's Claw Cataclysm", 'Seismic Crater Shatter', 'Worldbreaker Anvil Drop', 'Juggernaut Maul Dash', 'Roll Crush Upper'],
    clips: ['axeChop', 'hammerCrush', 'gsOverhead', 'hammerCrush'], heavyClip: 'gsOverhead', cleaveClip: 'hammerCrush',
    w: 0.220, dmg: 56, poise: 62, reach: 0.82, lunge: 0.48, heavySpec: 'earthshatter', two: 1,
  }),
  bastardStars: buildMoveset({
    c: ['Astel Nebula Orbit', 'Starlight Chain Whip', 'Void Flail Whirlpool', 'Nebula Star Explosion', 'Cosmic Starfall Burst', 'Gravity Nova Flail', 'Orbiting Flail Dash', 'Roll Star Whip'],
    clips: ['flailSwing', 'moonRibbonSpin', 'whipCrack', 'castMoonRaise'], heavyClip: 'flailSwing', cleaveClip: 'castMoonRaise',
    w: 0.104, dmg: 34, poise: 28, reach: 0.74, lunge: 0.48, heavySpec: 'starsOfRuin', finisherSpell: 'starsOfRuin',
  }),
  morningStar: buildMoveset({
    c: ['Spiked Mace Crack', 'Sanguine Rib-Crush', 'Wild Strikes Smash', 'Scarlet Bleed Impact', 'Barbed Prayerful Strike', 'Gory Morning Shatter', 'Charging Greatmace', 'Crouch Spike Crush'],
    clips: ['axeHew', 'bloodHook', 'axeChop', 'hammerCrush'], heavyClip: 'axeChop', cleaveClip: 'axeHew',
    w: 0.132, dmg: 39, poise: 38, reach: 0.68, lunge: 0.50, heavySpec: 'bloodboon',
  }),
  devourerScepter: buildMoveset({
    c: ['Devourer Bludgeon', 'Serpent Crown Sweep', 'Ash Flame Crush', 'Devourer of Worlds Nova', 'Bernahl Blasphemous Drain', 'Scorched Scepter Slam', 'Lava Scepter Rush', 'Low Fire Sweep'],
    clips: ['staffSweep', 'hammerCrush', 'abyssSweep', 'castFireball'], heavyClip: 'hammerCrush', cleaveClip: 'castFireball',
    w: 0.156, dmg: 43, poise: 40, reach: 0.80, lunge: 0.52, heavySpec: 'fireball', finisherSpell: 'fireball', two: 1,
  }),

  // ---- Exotic Whips, Shotels, Chakrams & Rapiers (6) ----
  hoslowWhip: buildMoveset({
    c: ['Petal Lash Crack', 'Rose Thorn Snapback', 'Juno Hoslow Whirl', 'Telling Rose Crimson Whip', 'Barbed Thorn Flurry', 'Sanguine Lash Horizon', 'Long-Range Whip Dash', 'Step Rose Snap'],
    clips: ['whipCrack', 'whipSnapBack', 'flailSwing', 'whipCrack'], heavyClip: 'whipSnapBack', cleaveClip: 'whipCrack',
    w: 0.092, dmg: 31, poise: 22, reach: 1.05, lunge: 0.44, heavySpec: 'wave',
  }),
  urumiWhip: buildMoveset({
    c: ['Silver Ribbon Lash', 'Elastic Snap Thrust', 'Urumi Spiral Coils', 'Extending Silver Razor', 'Coiled Mirror Sever', 'Whip-Sword Horizon', 'Gliding Ribbon Whip', 'Low Elastic Snap'],
    clips: ['whipSnapBack', 'rapierFlurry', 'moonRibbonSpin', 'whipCrack'], heavyClip: 'whipCrack', cleaveClip: 'moonRibbonSpin',
    w: 0.088, dmg: 30, poise: 20, reach: 1.08, lunge: 0.48, heavySpec: 'wave',
  }),
  eclipseShotel: buildMoveset({
    c: ['Eclipse Sickle Hook', 'Deathflame Flick', 'Mausoleum Cross-Cut', 'Death Flare Ignition', 'Prince of Death Flame', 'Black Sun Guillotine', 'Shadow Shotel Dash', 'Crouch Hook Slice'],
    clips: ['crescentHook', 'viperSnap', 'bloodHook', 'scytheReap'], heavyClip: 'castFireball', cleaveClip: 'crescentHook',
    w: 0.094, dmg: 34, poise: 24, reach: 0.66, lunge: 0.56, heavySpec: 'blackflame', finisherSpell: 'blackflame',
  }),
  cipherChakram: buildMoveset({
    c: ['Moon-Ring Orbit', 'Chakram Cross-Spin', 'Radiant Halo Whirl', 'Astral Ring Boomerang', 'Luminous Discus Nova', 'Celestial Ring Tempest', 'Spinning Halo Dash', 'Roll Orbit Cut'],
    clips: ['moonRibbonSpin', 'dualCrossR', 'twinbladeWhirl', 'faithDiscus'], heavyClip: 'faithDiscus', cleaveClip: 'moonRibbonSpin',
    w: 0.084, dmg: 31, poise: 20, reach: 0.72, lunge: 0.56, heavySpec: 'discus',
  }),
  mantisBlade: buildMoveset({
    c: ['Folded Mantis Cut', 'Spring-Lock Snap', 'Extended Cleave Hook', 'Mantis Hinge Sever', 'Stealth Reaper Snap', 'Curved Saw Extension', 'Ambush Hook Rush', 'Low Spring Slash'],
    clips: ['serpentSweep', 'crescentHook', 'fangDrop', 'heavySpin'], heavyClip: 'crescentHook', cleaveClip: 'fangDrop',
    w: 0.096, dmg: 34, poise: 26, reach: 0.78, lunge: 0.58, heavySpec: 'wave',
  }),
  cipherRapier: buildMoveset({
    c: ['Needle Estoc Thrust', 'Icy Triple Pierce', 'Frozen Blade Stance', 'Glacial Needle Volley', 'Cryo Heartbreaker', 'Permafrost Estoc Lunge', 'Skating Foil Thrust', 'Step Frozen Needle'],
    clips: ['rapierFlurry', 'lunge', 'spearJab', 'castCarianSlash'], heavyClip: 'rapierFlurry', cleaveClip: 'spearFlurryPoke',
    w: 0.074, dmg: 29, poise: 18, reach: 0.78, lunge: 0.74, heavySpec: 'glintstoneComet', finisherSpell: 'glintstoneComet', contact: 'thrust',
  }),

  // ---- Greatbows, Sunbows & Crossbows (6) ----
  lionGreatbow: buildMoveset({
    c: ['Radahn Gravity Bolt', 'Colossal Spear Draw', 'Gravity Arrow Twin', "Radahn's Rain", 'Starscourge Arrow Barrage', 'Redmane Great-Salvo', 'Step Greatbow Shot', 'Crouch Arrow Snipe'],
    clips: ['bowDraw', 'bowQuick', 'bowDraw', 'castRockLift'], heavyClip: 'bowDraw', cleaveClip: 'castMoonRaise',
    w: 0.145, dmg: 36, poise: 30, reach: 0.36, lunge: 0.14, heavySpec: 'lorettaBow', finisherSpell: 'lorettaBow', contact: 'thrust', spellMode: true,
    boltSpell: ['bolt', 'glintTwin', 'bolt', 'lorettaBow'],
  }),
  erdtreeBow: buildMoveset({
    c: ['Golden Sun Arrow', 'Twin Dawn Bolt', 'Miquella Sky-Shot', 'Erdtree Golden Volley', 'Halo Sunburst Shaft', 'Aureate Sky Shower', 'Sunstride Quickshot', 'Roll Dawn Arrow'],
    clips: ['bowQuick', 'bowQuick', 'bowDraw', 'castArc'], heavyClip: 'bowDraw', cleaveClip: 'castArc',
    w: 0.088, dmg: 28, poise: 20, reach: 0.30, lunge: 0.18, heavySpec: 'lightningSpear', finisherSpell: 'lightningSpear', contact: 'thrust', spellMode: true,
    boltSpell: ['bolt', 'glintTwin', 'lightningSpear', 'lightningSpear'],
  }),
  serpentBow: buildMoveset({
    c: ['Venom Arrow Snap', 'Fang Twin-Nock', 'Toxic Miasma Shaft', 'Serpent Venom Rain', 'Viper Cloud Salvo', 'Pestilent Arrow Volley', 'Slither Quickshot', 'Roll Fang Arrow'],
    clips: ['bowQuick', 'viperSnap', 'bowDraw', 'bowDraw'], heavyClip: 'bowDraw', cleaveClip: 'bowQuick',
    w: 0.080, dmg: 25, poise: 16, reach: 0.30, lunge: 0.22, heavySpec: 'salvo', contact: 'thrust', spellMode: true,
    boltSpell: ['bolt', 'glintTwin', 'bolt', 'salvo'],
  }),
  pulleyCrossbow: buildMoveset({
    c: ['Rapid 3-Bolt Burst', 'Clockwork Snap Fire', 'Brass Repeater Fan', 'Suppressing Storm Fan', 'Gear-Driven Overdrive', 'Full-Auto Bolt Barrage', 'Tactical Slide Bolt', 'Evade Snap Shot'],
    clips: ['wandFlickR', 'bowQuick', 'wandFlickR', 'castBolt'], heavyClip: 'bowQuick', cleaveClip: 'bowDraw',
    w: 0.068, dmg: 22, poise: 14, reach: 0.28, lunge: 0.24, heavySpec: 'salvo', contact: 'thrust', spellMode: true,
    boltSpell: ['glintTwin', 'bolt', 'glintTwin', 'salvo'],
  }),
  fullMoonCrossbow: buildMoveset({
    c: ['Sapphire Bolt Shot', 'Carian Explosive Quarrel', 'Starlight Arbalest', 'Comet Meteor Barrage', 'Moonlit Quarrel Nova', 'Royal Arbalest Detonation', 'Skating Moon Bolt', 'Roll Comet Bolt'],
    clips: ['bowQuick', 'castBolt', 'bowDraw', 'castMoonRaise'], heavyClip: 'castBolt', cleaveClip: 'bowDraw',
    w: 0.092, dmg: 27, poise: 22, reach: 0.32, lunge: 0.20, heavySpec: 'glintstoneComet', finisherSpell: 'glintstoneComet', contact: 'thrust', spellMode: true,
    boltSpell: ['glintstoneComet', 'bolt', 'glintstoneComet', 'ranniDarkMoon'],
  }),
  harpBow: buildMoveset({
    c: ['Harmonic Note Shot', 'Resonant Chord Twin', 'Bardic Sonic Sweep', 'Symphony Sonic Salvo', 'Crescendo Piercing Wave', 'Sirenic Song Barrage', 'Graceful Step Note', 'Roll Lyre Shot'],
    clips: ['bowQuick', 'moonArc', 'bowDraw', 'faithDiscus'], heavyClip: 'bowDraw', cleaveClip: 'faithDiscus',
    w: 0.084, dmg: 26, poise: 18, reach: 0.32, lunge: 0.20, heavySpec: 'salvo', contact: 'thrust', spellMode: true,
    boltSpell: ['bolt', 'glintTwin', 'bolt', 'salvo'],
  }),
});
