// Per-Weapon Combat Styles, Movesets, Swing VFX & Signature Special Abilities
// Every distinct Arsenal weapon (13 bespoke combat styles) owns its own fighting stance,
// procedural swing clip combo, sprint/roll/heavy/cleave tempo, per-swing ASCII trail burst,
// and special weapon arts (Venom Miasma Cloud, Crimson Bloodflame/Rift Wave, Moonveil Transient
// Wave, Ashen Vacuum Wave, Earthshatter Nova, Moonlight Lance Gust, Glintstone Twin/Salvo,
// Gravity Vortex Nova, Discus of Light, Honed Sky Lightning Bolt, and Wrath of Gold).

const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

const BASE_HIT = {
  kind: 'light',
  guardable: true,
  parryable: true,
  bite: 1.0,
};

function mkHit(combo, def) {
  return { ...BASE_HIT, combo, ...def };
}

export const WEAPON_MOVESETS = Object.freeze({
  // 1. Colossus Greatsword — sweeping two-handed heavy momentum & Earthshatter slam
  greatsword: Object.freeze({
    light: [
      mkHit(1, { name: 'Colossus Cleave', anim: { kind: 'clip', clip: 'gsCleave' }, windup: 0.22, active: 0.16, recovery: 0.34, chain: 0.42, damage: 46, poise: 34, reach: 0.72, lunge: 0.48, heavy: true, contact: 'sweep' }),
      mkHit(2, { name: 'Upward Great Slash', anim: { kind: 'clip', clip: 'gsRise' }, windup: 0.20, active: 0.16, recovery: 0.32, chain: 0.42, damage: 50, poise: 38, reach: 0.76, lunge: 0.46, heavy: true, contact: 'sweep' }),
      mkHit(3, { name: 'Colossal Horizon', anim: { kind: 'clip', clip: 'gsSweep' }, windup: 0.22, active: 0.18, recovery: 0.36, chain: 0.45, damage: 56, poise: 44, reach: 0.85, lunge: 0.56, heavy: true, contact: 'sweep' }),
      mkHit(4, { name: 'Earthshatter Guillotine', kind: 'slam', special: 'earthshatter', anim: { kind: 'clip', clip: 'gsOverhead', hop: 0.22 }, windup: 0.34, active: 0.16, recovery: 0.50, chain: 0.52, damage: 74, poise: 58, reach: 0.90, lunge: 0.72, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Lion Claw Earthshatter', special: 'earthshatter',
      anim: { kind: 'clip', clip: 'gsOverhead', hop: 0.34, tuck: 1.1 },
      windup: 0.36, active: 0.18, recovery: 0.52, chain: 0.50,
      damage: 82, poise: 66, reach: 0.95, lunge: 0.85, dash: 4.5, heavy: true, bite: 1.35, contact: 'sweep',
    },
    cleave: {
      kind: 'heavy', name: 'Charged Earthshatter', special: 'earthshatter',
      anim: { kind: 'clip', clip: 'gsOverhead', hop: 0.28 },
      windup: 0.32, active: 0.18, recovery: 0.52, chain: 0.50,
      damage: 64, damageMax: 120, poise: 46, poiseMax: 90, reach: 1.05, lunge: 0.6, travel: 3.4, travelMax: 6.2, dash: 6.0, heavy: true, contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Charging Great Sweep', anim: { kind: 'clip', clip: 'gsCleave' }, windup: 0.16, active: 0.17, recovery: 0.34, chain: 0.38, damage: 52, poise: 40, reach: 0.82, lunge: 0.85, heavy: true, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Crouch Poke', anim: { kind: 'clip', clip: 'lunge' }, windup: 0.11, active: 0.13, recovery: 0.26, chain: 0.32, damage: 42, poise: 30, reach: 0.85, lunge: 0.58, contact: 'thrust' }),
  }),

  // 2. Moonpiercer Spear — crisp linear thrusting, sweeping haft & multi-poke finisher
  spear: Object.freeze({
    light: [
      mkHit(1, { name: 'Vanguard Spear Thrust', anim: { kind: 'clip', clip: 'spearJab' }, windup: 0.10, active: 0.13, recovery: 0.22, chain: 0.26, damage: 28, poise: 20, reach: 0.85, lunge: 0.55, contact: 'thrust' }),
      mkHit(2, { name: 'Twin Pike Snap', anim: { kind: 'clip', clip: 'spearHighJab' }, windup: 0.09, active: 0.12, recovery: 0.22, chain: 0.26, damage: 30, poise: 22, reach: 0.90, lunge: 0.50, contact: 'thrust' }),
      mkHit(3, { name: 'Reaping Haft Sweep', anim: { kind: 'clip', clip: 'spearSweep' }, windup: 0.12, active: 0.14, recovery: 0.25, chain: 0.30, damage: 34, poise: 26, reach: 0.82, lunge: 0.42, contact: 'sweep' }),
      mkHit(4, { name: 'Repeating Moon Skewer', special: 'wave', anim: { kind: 'clip', clip: 'spearFlurryPoke' }, windup: 0.15, active: 0.15, recovery: 0.32, chain: 0.38, damage: 44, poise: 34, reach: 1.08, lunge: 0.92, heavy: true, contact: 'thrust' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Moonlight Piercing Gust', special: 'wave',
      anim: { kind: 'clip', clip: 'spearCharge' },
      windup: 0.22, active: 0.15, recovery: 0.38, chain: 0.42,
      damage: 54, poise: 42, reach: 1.12, lunge: 1.15, dash: 6.2, heavy: true, bite: 1.2, contact: 'thrust',
    },
    cleave: {
      kind: 'heavy', name: 'Repeating Impale', special: 'wave',
      anim: { kind: 'clip', clip: 'spearCharge' },
      windup: 0.24, active: 0.16, recovery: 0.42, chain: 0.46,
      damage: 48, damageMax: 92, poise: 36, poiseMax: 72, reach: 1.18, lunge: 0.8, travel: 4.0, travelMax: 7.4, dash: 7.0, heavy: true, contact: 'thrust',
    },
    sprint: mkHit(1, { name: 'Running Pike Lance', anim: { kind: 'clip', clip: 'spearCharge' }, windup: 0.10, active: 0.15, recovery: 0.26, chain: 0.32, damage: 38, poise: 28, reach: 1.02, lunge: 1.05, contact: 'thrust' }),
    roll: mkHit(1, { name: 'Low Pike Jab', anim: { kind: 'clip', clip: 'spearJab' }, windup: 0.08, active: 0.12, recovery: 0.20, chain: 0.25, damage: 29, poise: 20, reach: 0.88, lunge: 0.62, contact: 'thrust' }),
  }),

  // 3. Paired Sword & Dagger — fencing rapiers mixed with offhand main-gauche parrying cuts
  swordDagger: Object.freeze({
    light: [
      mkHit(1, { name: 'Fencer Thrust', anim: { kind: 'clip', clip: 'lunge' }, windup: 0.07, active: 0.11, recovery: 0.16, chain: 0.20, damage: 25, poise: 16, reach: 0.48, lunge: 0.56, contact: 'thrust' }),
      mkHit(2, { name: 'Main-Gauche Riposte', offhandStrike: true, anim: { kind: 'clip', clip: 'daggerRiposte' }, windup: 0.07, active: 0.11, recovery: 0.16, chain: 0.20, damage: 26, poise: 18, reach: 0.44, lunge: 0.48, contact: 'sweep' }),
      mkHit(3, { name: 'Cross-Guard Sweep', offhandStrike: true, anim: { kind: 'clip', clip: 'dualCrossR' }, windup: 0.08, active: 0.11, recovery: 0.18, chain: 0.22, damage: 29, poise: 20, reach: 0.48, lunge: 0.48, contact: 'sweep' }),
      mkHit(4, { name: 'Duelist Scissor Finish', offhandStrike: true, special: 'riposteBurst', anim: { kind: 'clip', clip: 'dualXCut' }, windup: 0.12, active: 0.13, recovery: 0.24, chain: 0.28, damage: 38, poise: 28, reach: 0.52, lunge: 0.68, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Parrying Cross-Riposte', offhandStrike: true, special: 'riposteBurst',
      anim: { kind: 'clip', clip: 'daggerRiposte', hop: 0.12 },
      windup: 0.16, active: 0.14, recovery: 0.28, chain: 0.34,
      damage: 46, poise: 34, reach: 0.56, lunge: 0.82, dash: 5.8, heavy: true, contact: 'thrust',
    },
    cleave: {
      kind: 'heavy', name: 'Tempest Scissor Lunge', offhandStrike: true, special: 'riposteBurst',
      anim: { kind: 'clip', clip: 'dualXCut', hop: 0.2 },
      windup: 0.18, active: 0.15, recovery: 0.32, chain: 0.36,
      damage: 44, damageMax: 84, poise: 30, poiseMax: 58, reach: 0.62, lunge: 0.65, travel: 3.8, travelMax: 6.8, dash: 6.6, heavy: true, contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Lunging Foil & Dagger', offhandStrike: true, anim: { kind: 'clip', clip: 'lunge' }, windup: 0.08, active: 0.13, recovery: 0.20, chain: 0.25, damage: 32, poise: 22, reach: 0.55, lunge: 0.90, contact: 'thrust' }),
    roll: mkHit(1, { name: 'Low Main-Gauche Hook', offhandStrike: true, anim: { kind: 'clip', clip: 'dualOffhandL' }, windup: 0.06, active: 0.11, recovery: 0.16, chain: 0.20, damage: 26, poise: 18, reach: 0.44, lunge: 0.56, contact: 'sweep' }),
  }),

  // 4. Shadow Twin Daggers — hyper-fast 5-hit reverse-grip assassin frenzy
  twinDaggers: Object.freeze({
    light: [
      mkHit(1, { name: 'Shadowfang Right', anim: { kind: 'clip', clip: 'dualCrossR' }, windup: 0.055, active: 0.10, recovery: 0.13, chain: 0.17, damage: 21, poise: 12, reach: 0.25, lunge: 0.46, contact: 'sweep' }),
      mkHit(2, { name: 'Viper Left Flash', offhandStrike: true, anim: { kind: 'clip', clip: 'dualOffhandL' }, windup: 0.055, active: 0.10, recovery: 0.13, chain: 0.17, damage: 22, poise: 13, reach: 0.26, lunge: 0.44, contact: 'sweep' }),
      mkHit(3, { name: 'Crimson Whirl Fang', offhandStrike: true, anim: { kind: 'clip', clip: 'whirl', spin: -1, spinFeet: 'hop' }, windup: 0.075, active: 0.13, recovery: 0.16, chain: 0.20, damage: 26, poise: 16, reach: 0.30, lunge: 0.50, contact: 'sweep' }),
      mkHit(4, { name: 'Shadow Snap Cut', offhandStrike: true, anim: { kind: 'clip', clip: 'dualCrossR' }, windup: 0.065, active: 0.10, recovery: 0.15, chain: 0.18, damage: 27, poise: 18, reach: 0.30, lunge: 0.52, contact: 'sweep' }),
      mkHit(5, { name: 'Twin X-Rending Finish', offhandStrike: true, special: 'flurryCross', anim: { kind: 'clip', clip: 'dualXCut', turn: -0.25 }, windup: 0.11, active: 0.13, recovery: 0.23, chain: 0.26, damage: 38, poise: 26, reach: 0.36, lunge: 0.70, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Bloodhound X-Cleave', offhandStrike: true, special: 'flurryCross',
      anim: { kind: 'clip', clip: 'dualXCut', hop: 0.18 },
      windup: 0.14, active: 0.14, recovery: 0.26, chain: 0.32,
      damage: 44, poise: 30, reach: 0.42, lunge: 0.85, dash: 6.6, heavy: true, contact: 'sweep',
    },
    cleave: {
      kind: 'heavy', name: 'Charged Shadow Tempest', offhandStrike: true, special: 'flurryCross',
      anim: { kind: 'clip', clip: 'dualXCut', hop: 0.22 },
      windup: 0.16, active: 0.15, recovery: 0.30, chain: 0.34,
      damage: 40, damageMax: 82, poise: 26, poiseMax: 56, reach: 0.55, lunge: 0.65, travel: 4.2, travelMax: 7.4, dash: 7.4, heavy: true, contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Leaping Twin Rake', offhandStrike: true, anim: { kind: 'clip', clip: 'dualXCut' }, windup: 0.07, active: 0.13, recovery: 0.17, chain: 0.22, damage: 30, poise: 20, reach: 0.40, lunge: 0.90, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Step-In Viper Cut', anim: { kind: 'clip', clip: 'dualCrossR' }, windup: 0.06, active: 0.11, recovery: 0.15, chain: 0.19, damage: 24, poise: 15, reach: 0.32, lunge: 0.55, contact: 'sweep' }),
  }),

  // 5. Venomfang (Poison Sword) — serpentine viper thrusts + Venom Miasma Cloud
  poison: Object.freeze({
    light: [
      mkHit(1, { name: 'Viper Snap Thrust', anim: { kind: 'clip', clip: 'viperSnap' }, windup: 0.08, active: 0.11, recovery: 0.18, chain: 0.22, damage: 26, poise: 16, reach: 0.52, lunge: 0.56, contact: 'thrust' }),
      mkHit(2, { name: 'Serpent Arc Sweep', anim: { kind: 'clip', clip: 'serpentSweep' }, windup: 0.09, active: 0.12, recovery: 0.20, chain: 0.24, damage: 28, poise: 18, reach: 0.50, lunge: 0.44, contact: 'sweep' }),
      mkHit(3, { name: 'Basilisk Coil Spin', anim: { kind: 'clip', clip: 'whirl', spin: 1, spinFeet: 'hop' }, windup: 0.11, active: 0.13, recovery: 0.22, chain: 0.26, damage: 32, poise: 22, reach: 0.54, lunge: 0.48, contact: 'sweep' }),
      mkHit(4, { name: 'Venom Fang Drop', special: 'venomCloud', anim: { kind: 'clip', clip: 'fangDrop', hop: 0.14 }, windup: 0.16, active: 0.14, recovery: 0.32, chain: 0.36, damage: 40, poise: 30, reach: 0.62, lunge: 0.72, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Venom Miasma Eruption', special: 'venomCloud',
      anim: { kind: 'clip', clip: 'fangDrop', hop: 0.2 },
      windup: 0.20, active: 0.15, recovery: 0.36, chain: 0.38,
      damage: 46, poise: 34, reach: 0.68, lunge: 0.78, dash: 5.4, heavy: true, contact: 'sweep',
    },
    cleave: {
      kind: 'heavy', name: 'Charged Plagued Fang', special: 'venomCloud',
      anim: { kind: 'clip', clip: 'fangDrop', hop: 0.24 },
      windup: 0.22, active: 0.16, recovery: 0.38, chain: 0.40,
      damage: 48, damageMax: 90, poise: 34, poiseMax: 66, reach: 0.74, lunge: 0.6, travel: 3.4, travelMax: 6.2, dash: 6.2, heavy: true, contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Lethal Cobra Lunge', anim: { kind: 'clip', clip: 'viperSnap' }, windup: 0.08, active: 0.13, recovery: 0.22, chain: 0.26, damage: 34, poise: 22, reach: 0.60, lunge: 0.88, contact: 'thrust' }),
    roll: mkHit(1, { name: 'Coil-Out Low Fang', anim: { kind: 'clip', clip: 'serpentSweep' }, windup: 0.07, active: 0.11, recovery: 0.18, chain: 0.22, damage: 27, poise: 18, reach: 0.52, lunge: 0.56, contact: 'sweep' }),
  }),

  // 6. Crimson Leech (Blood Sucker) — savage low-to-high tearing frenzy & Sanguine Bloodflame
  blood: Object.freeze({
    light: [
      mkHit(1, { name: 'Crimson Upward Rip', anim: { kind: 'clip', clip: 'bloodHook' }, windup: 0.09, active: 0.12, recovery: 0.19, chain: 0.24, damage: 28, poise: 20, reach: 0.54, lunge: 0.50, contact: 'sweep' }),
      mkHit(2, { name: 'Sanguine Cross Cleave', anim: { kind: 'clip', clip: 'crimsonFrenzy' }, windup: 0.09, active: 0.12, recovery: 0.20, chain: 0.25, damage: 30, poise: 22, reach: 0.58, lunge: 0.52, contact: 'sweep' }),
      mkHit(3, { name: 'Vampiric Back-Tear', anim: { kind: 'clip', clip: 'risingBackhand' }, windup: 0.09, active: 0.11, recovery: 0.20, chain: 0.25, damage: 32, poise: 24, reach: 0.56, lunge: 0.48, contact: 'sweep' }),
      mkHit(4, { name: 'Bloodboon Rend', special: 'wave', anim: { kind: 'clip', clip: 'fangDrop', hop: 0.16 }, windup: 0.18, active: 0.14, recovery: 0.34, chain: 0.38, damage: 44, poise: 34, reach: 0.66, lunge: 0.74, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Sanguine Bloodflame Wave', special: 'wave',
      anim: { kind: 'clip', clip: 'crimsonFrenzy', turn: 0.2 },
      windup: 0.20, active: 0.14, recovery: 0.36, chain: 0.40,
      damage: 52, poise: 38, reach: 0.70, lunge: 0.82, dash: 5.8, heavy: true, contact: 'sweep',
    },
    cleave: {
      kind: 'heavy', name: 'Exsanguinate Horizon', special: 'wave',
      anim: { kind: 'clip', clip: 'heavyCrush', hop: 0.2 },
      windup: 0.22, active: 0.15, recovery: 0.40, chain: 0.42,
      damage: 52, damageMax: 96, poise: 36, poiseMax: 72, reach: 0.78, lunge: 0.65, travel: 3.6, travelMax: 6.5, dash: 6.5, heavy: true, contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Bloodhound Tear', anim: { kind: 'clip', clip: 'bloodHook' }, windup: 0.09, active: 0.13, recovery: 0.22, chain: 0.28, damage: 35, poise: 24, reach: 0.62, lunge: 0.88, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Gorge Low Cut', anim: { kind: 'clip', clip: 'bloodHook' }, windup: 0.08, active: 0.12, recovery: 0.19, chain: 0.24, damage: 29, poise: 20, reach: 0.54, lunge: 0.56, contact: 'sweep' }),
  }),

  // 7. Blade of Red Light (Starless Crimson Saber) — regal arched duelist saber + Crimson Rift Wave
  bloodSaber: Object.freeze({
    light: [
      mkHit(1, { name: 'Scarlet Saber Flick', anim: { kind: 'clip', clip: 'saberFlick' }, windup: 0.09, active: 0.11, recovery: 0.19, chain: 0.24, damage: 30, poise: 22, reach: 0.62, lunge: 0.52, contact: 'sweep' }),
      mkHit(2, { name: 'Starless Rising Hook', anim: { kind: 'clip', clip: 'bloodHook' }, windup: 0.09, active: 0.12, recovery: 0.20, chain: 0.24, damage: 33, poise: 24, reach: 0.64, lunge: 0.50, contact: 'sweep' }),
      mkHit(3, { name: 'Crimson Halo Whirl', anim: { kind: 'clip', clip: 'whirl', spin: -1, spinFeet: 'hop' }, windup: 0.11, active: 0.13, recovery: 0.22, chain: 0.28, damage: 37, poise: 28, reach: 0.68, lunge: 0.54, contact: 'sweep' }),
      mkHit(4, { name: 'Red Light Piercer', anim: { kind: 'clip', clip: 'lunge' }, windup: 0.09, active: 0.10, recovery: 0.22, chain: 0.28, damage: 39, poise: 30, reach: 0.76, lunge: 0.68, contact: 'thrust' }),
      mkHit(5, { name: 'Crimson Eclipse Wave', special: 'wave', anim: { kind: 'clip', clip: 'crimsonFrenzy', hop: 0.18 }, windup: 0.19, active: 0.14, recovery: 0.36, chain: 0.38, damage: 50, poise: 38, reach: 0.80, lunge: 0.72, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Starless Crimson Rift', special: 'wave',
      anim: { kind: 'clip', clip: 'saberFlick', turn: 0.22 },
      windup: 0.18, active: 0.13, recovery: 0.34, chain: 0.38,
      damage: 56, poise: 44, reach: 0.82, lunge: 0.88, dash: 6.2, heavy: true, contact: 'sweep',
    },
    cleave: {
      kind: 'heavy', name: 'Charged Starless Sever', special: 'wave',
      anim: { kind: 'clip', clip: 'heavyCrush' },
      windup: 0.20, active: 0.14, recovery: 0.40, chain: 0.42,
      damage: 54, damageMax: 102, poise: 38, poiseMax: 76, reach: 0.86, lunge: 0.62, travel: 3.8, travelMax: 7.0, dash: 7.0, heavy: true, contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Shooting Red Star', anim: { kind: 'clip', clip: 'saberFlick' }, windup: 0.08, active: 0.12, recovery: 0.22, chain: 0.26, damage: 36, poise: 26, reach: 0.70, lunge: 0.90, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Evasive Saber Thread', anim: { kind: 'clip', clip: 'risingBackhand' }, windup: 0.08, active: 0.11, recovery: 0.19, chain: 0.24, damage: 31, poise: 22, reach: 0.62, lunge: 0.56, contact: 'sweep' }),
  }),

  // 8. Ashen Jian — agile Wuxia straight-sword dance with sword-finger mudra + Vacuum Air-Blades
  jian: Object.freeze({
    light: [
      mkHit(1, { name: 'Cloud-Parting Jian Thrust', anim: { kind: 'clip', clip: 'jianThread' }, windup: 0.075, active: 0.10, recovery: 0.18, chain: 0.22, damage: 28, poise: 18, reach: 0.64, lunge: 0.58, contact: 'thrust' }),
      mkHit(2, { name: 'Swallow Tail Flick', anim: { kind: 'clip', clip: 'swallowFlick' }, windup: 0.075, active: 0.10, recovery: 0.18, chain: 0.22, damage: 30, poise: 20, reach: 0.60, lunge: 0.48, contact: 'sweep' }),
      mkHit(3, { name: 'Nine-Petal Lotus Whirl', anim: { kind: 'clip', clip: 'risingWhirl', spin: 1, spinFeet: 'hop' }, windup: 0.10, active: 0.12, recovery: 0.20, chain: 0.25, damage: 34, poise: 24, reach: 0.64, lunge: 0.52, contact: 'sweep' }),
      mkHit(4, { name: 'Skybreak Sword-Finger Lunge', anim: { kind: 'clip', clip: 'jianThread' }, windup: 0.08, active: 0.10, recovery: 0.20, chain: 0.25, damage: 36, poise: 26, reach: 0.74, lunge: 0.68, contact: 'thrust' }),
      mkHit(5, { name: 'Ashen Vacuum Sever', special: 'wave', anim: { kind: 'clip', clip: 'heavySpin', spin: -1, hop: 0.14 }, windup: 0.17, active: 0.13, recovery: 0.34, chain: 0.36, damage: 46, poise: 34, reach: 0.76, lunge: 0.70, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Ashwind Vacuum Blade', special: 'wave',
      anim: { kind: 'clip', clip: 'swallowFlick', turn: 0.2 },
      windup: 0.16, active: 0.12, recovery: 0.32, chain: 0.36,
      damage: 50, poise: 38, reach: 0.78, lunge: 0.88, dash: 6.4, heavy: true, contact: 'sweep',
    },
    cleave: {
      kind: 'heavy', name: 'One Cloud Sever', special: 'wave',
      anim: { kind: 'clip', clip: 'heavyCrush' },
      windup: 0.18, active: 0.13, recovery: 0.36, chain: 0.40,
      damage: 48, damageMax: 92, poise: 34, poiseMax: 68, reach: 0.82, lunge: 0.6, travel: 3.8, travelMax: 6.8, dash: 7.0, heavy: true, contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Flowing Sleeve Lunge', anim: { kind: 'clip', clip: 'jianThread' }, windup: 0.075, active: 0.11, recovery: 0.20, chain: 0.24, damage: 34, poise: 24, reach: 0.72, lunge: 0.90, contact: 'thrust' }),
    roll: mkHit(1, { name: 'Crane Wing Rise', anim: { kind: 'clip', clip: 'swallowFlick' }, windup: 0.075, active: 0.11, recovery: 0.18, chain: 0.22, damage: 30, poise: 20, reach: 0.60, lunge: 0.56, contact: 'sweep' }),
  }),

  // 9. Ashwind Odachi — long wide two-handed sweeps & Gale Vacuum Waves
  odachi: Object.freeze({
    light: [
      mkHit(1, { name: 'Odachi Horizon Draw', anim: { kind: 'clip', clip: 'odachiSweep' }, windup: 0.11, active: 0.13, recovery: 0.22, chain: 0.26, damage: 33, poise: 24, reach: 0.70, lunge: 0.52, contact: 'sweep' }),
      mkHit(2, { name: 'Autumn Wind Return', anim: { kind: 'clip', clip: 'gsRise' }, windup: 0.10, active: 0.12, recovery: 0.22, chain: 0.26, damage: 35, poise: 26, reach: 0.72, lunge: 0.48, contact: 'sweep' }),
      mkHit(3, { name: 'Gale Two-Hand Split', anim: { kind: 'clip', clip: 'gsSweep' }, windup: 0.12, active: 0.14, recovery: 0.24, chain: 0.28, damage: 40, poise: 30, reach: 0.78, lunge: 0.54, contact: 'sweep' }),
      mkHit(4, { name: 'Long-Steel Lunge', anim: { kind: 'clip', clip: 'lunge' }, windup: 0.10, active: 0.11, recovery: 0.24, chain: 0.28, damage: 42, poise: 30, reach: 0.84, lunge: 0.68, contact: 'thrust' }),
      mkHit(5, { name: 'Odachi Gale Sever', special: 'wave', anim: { kind: 'clip', clip: 'heavyCrush' }, windup: 0.20, active: 0.14, recovery: 0.38, chain: 0.38, damage: 54, poise: 40, reach: 0.86, lunge: 0.70, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Ashwind Vacuum Arc', special: 'wave',
      anim: { kind: 'clip', clip: 'odachiSweep', turn: 0.2 },
      windup: 0.19, active: 0.14, recovery: 0.36, chain: 0.38,
      damage: 58, poise: 44, reach: 0.88, lunge: 0.86, dash: 6.0, heavy: true, contact: 'sweep',
    },
    cleave: {
      kind: 'heavy', name: 'Charged Windbreak', special: 'wave',
      anim: { kind: 'clip', clip: 'heavyCrush' },
      windup: 0.22, active: 0.14, recovery: 0.40, chain: 0.42,
      damage: 52, damageMax: 100, poise: 40, poiseMax: 78, reach: 0.90, lunge: 0.6, travel: 3.8, travelMax: 6.8, dash: 6.8, heavy: true, contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Sweeping Gale Stride', anim: { kind: 'clip', clip: 'odachiSweep' }, windup: 0.09, active: 0.12, recovery: 0.22, chain: 0.28, damage: 38, poise: 26, reach: 0.76, lunge: 0.88, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Rising Edge Draw', anim: { kind: 'clip', clip: 'gsRise' }, windup: 0.09, active: 0.12, recovery: 0.20, chain: 0.25, damage: 34, poise: 24, reach: 0.70, lunge: 0.56, contact: 'sweep' }),
  }),

  // 10. Sleeping Blade (Moonveil Katana) — tranquil sheath Iaijutsu draws & Transient Moon Wave
  moonKatana: Object.freeze({
    light: [
      mkHit(1, { name: 'Iai Flash Unsheathe', anim: { kind: 'clip', clip: 'iaiDraw', turn: 0.25 }, windup: 0.075, active: 0.10, recovery: 0.19, chain: 0.23, damage: 31, poise: 20, reach: 0.60, lunge: 0.54, contact: 'sweep' }),
      mkHit(2, { name: 'Lunar Crescent Arc', anim: { kind: 'clip', clip: 'moonArc' }, windup: 0.08, active: 0.10, recovery: 0.20, chain: 0.24, damage: 34, poise: 22, reach: 0.62, lunge: 0.50, contact: 'sweep' }),
      mkHit(3, { name: 'Moonlit Reverse Cut', anim: { kind: 'clip', clip: 'risingBackhand' }, windup: 0.085, active: 0.10, recovery: 0.20, chain: 0.25, damage: 36, poise: 24, reach: 0.62, lunge: 0.48, contact: 'sweep' }),
      mkHit(4, { name: 'Piercing Cloud Thrust', anim: { kind: 'clip', clip: 'lunge' }, windup: 0.085, active: 0.10, recovery: 0.22, chain: 0.26, damage: 39, poise: 26, reach: 0.72, lunge: 0.66, contact: 'thrust' }),
      mkHit(5, { name: 'Transient Moonlight Sever', special: 'wave', anim: { kind: 'clip', clip: 'heavyCrush' }, windup: 0.19, active: 0.13, recovery: 0.36, chain: 0.36, damage: 54, poise: 40, reach: 0.76, lunge: 0.68, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Moonveil Transient Wave', special: 'wave',
      anim: { kind: 'clip', clip: 'iaiDraw', turn: 0.22 },
      windup: 0.17, active: 0.13, recovery: 0.35, chain: 0.38,
      damage: 58, poise: 46, reach: 0.78, lunge: 0.90, dash: 6.4, heavy: true, bite: 1.15, contact: 'sweep',
    },
    cleave: {
      kind: 'heavy', name: 'Full-Moon Unsheathe', special: 'wave',
      anim: { kind: 'clip', clip: 'heavyCrush' },
      windup: 0.20, active: 0.13, recovery: 0.40, chain: 0.42,
      damage: 52, damageMax: 102, poise: 38, poiseMax: 76, reach: 0.84, lunge: 0.6, travel: 3.8, travelMax: 7.0, dash: 7.0, heavy: true, contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Gale Step Draw', anim: { kind: 'clip', clip: 'iaiDraw' }, windup: 0.075, active: 0.11, recovery: 0.21, chain: 0.26, damage: 36, poise: 24, reach: 0.68, lunge: 0.88, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Rising Edge Cut', anim: { kind: 'clip', clip: 'moonArc' }, windup: 0.08, active: 0.11, recovery: 0.20, chain: 0.24, damage: 32, poise: 22, reach: 0.60, lunge: 0.56, contact: 'sweep' }),
  }),

  // 11. Starcaller Wand — nimble Carian quick-cast flicks, twin shards & 3-bolt Stars of Ruin salvo
  wand: Object.freeze({
    light: [
      mkHit(1, { name: 'Carian Glintstone Pebble', spell: 'bolt', anim: { kind: 'clip', clip: 'wandFlickR' }, windup: 0.08, active: 0.11, recovery: 0.18, chain: 0.22, damage: 18, poise: 10, reach: 0.2, lunge: 0.18, contact: 'sweep' }),
      mkHit(2, { name: 'Glintblade Twin Flick', spell: 'glintTwin', special: 'glintTwin', anim: { kind: 'clip', clip: 'castArc' }, windup: 0.085, active: 0.11, recovery: 0.18, chain: 0.22, damage: 20, poise: 12, reach: 0.25, lunge: 0.18, contact: 'sweep' }),
      mkHit(3, { name: 'Comet Snap', spell: 'bolt', anim: { kind: 'clip', clip: 'castBolt' }, windup: 0.095, active: 0.12, recovery: 0.20, chain: 0.24, damage: 22, poise: 14, reach: 0.2, lunge: 0.2, contact: 'sweep' }),
      mkHit(4, { name: 'Carian Phalanx Salvo', spell: 'salvo', special: 'salvo', anim: { kind: 'clip', clip: 'castSlam' }, windup: 0.16, active: 0.14, recovery: 0.30, chain: 0.32, damage: 28, poise: 22, reach: 0.3, lunge: 0.22, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Stars of Ruin Salvo', spell: 'salvo', special: 'salvo',
      anim: { kind: 'clip', clip: 'castSlam', hop: 0.12 },
      windup: 0.20, active: 0.14, recovery: 0.34, chain: 0.38,
      damage: 34, poise: 28, reach: 0.35, lunge: 0.22, dash: 1.8, heavy: true, contact: 'sweep',
    },
    cleave: {
      kind: 'heavy', name: 'Carian Starburst Barrage', spell: 'salvo', special: 'salvo',
      anim: { kind: 'clip', clip: 'castSlam', hop: 0.16 },
      windup: 0.24, active: 0.15, recovery: 0.38, chain: 0.40,
      damage: 36, damageMax: 68, poise: 30, poiseMax: 56, reach: 0.38, lunge: 0.25, travel: 1.4, travelMax: 2.6, dash: 2.6, heavy: true, contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Swift Glintstone Shard', spell: 'bolt', anim: { kind: 'clip', clip: 'wandFlickR' }, windup: 0.07, active: 0.11, recovery: 0.16, chain: 0.20, damage: 20, poise: 12, reach: 0.2, lunge: 0.28, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Quickstep Pebble Snap', spell: 'bolt', anim: { kind: 'clip', clip: 'castArc' }, windup: 0.07, active: 0.11, recovery: 0.16, chain: 0.20, damage: 20, poise: 12, reach: 0.2, lunge: 0.22, contact: 'sweep' }),
  }),

  // 12. Astral Greatstaff — commanding two-handed archmage orbs, Gravity Pulse & triple Meteor Starfall
  staff: Object.freeze({
    light: [
      mkHit(1, { name: 'Astral Nebula Orb', spell: 'bolt', anim: { kind: 'clip', clip: 'staffSweep' }, windup: 0.12, active: 0.14, recovery: 0.24, chain: 0.28, damage: 24, poise: 18, reach: 0.3, lunge: 0.2, contact: 'sweep' }),
      mkHit(2, { name: 'Gravity Well Pulse', spell: 'gravityPulse', special: 'gravityPulse', anim: { kind: 'clip', clip: 'staffPlant' }, windup: 0.14, active: 0.14, recovery: 0.26, chain: 0.30, damage: 26, poise: 22, reach: 0.45, lunge: 0.22, contact: 'sweep' }),
      mkHit(3, { name: 'Comet Azur Ray', spell: 'bolt', anim: { kind: 'clip', clip: 'castBolt' }, windup: 0.13, active: 0.14, recovery: 0.26, chain: 0.30, damage: 28, poise: 22, reach: 0.3, lunge: 0.2, contact: 'sweep' }),
      mkHit(4, { name: 'Astral Starfall', spell: 'heavyCast', special: 'heavyCast', anim: { kind: 'clip', clip: 'castSlam', hop: 0.14 }, windup: 0.22, active: 0.16, recovery: 0.38, chain: 0.40, damage: 36, poise: 30, reach: 0.4, lunge: 0.25, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Full Moon Meteor Nova', spell: 'heavyCast', special: 'heavyCast',
      anim: { kind: 'clip', clip: 'staffPlant', hop: 0.18 },
      windup: 0.26, active: 0.16, recovery: 0.42, chain: 0.44,
      damage: 40, poise: 34, reach: 0.45, lunge: 0.25, dash: 2.0, heavy: true, contact: 'sweep',
    },
    cleave: {
      kind: 'heavy', name: 'Charged Cosmic Barrage', spell: 'heavyCast', special: 'heavyCast',
      anim: { kind: 'clip', clip: 'castSlam', hop: 0.22 },
      windup: 0.28, active: 0.16, recovery: 0.44, chain: 0.44,
      damage: 42, damageMax: 84, poise: 36, poiseMax: 68, reach: 0.5, lunge: 0.25, travel: 1.6, travelMax: 3.0, dash: 2.8, heavy: true, contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Sweeping Star Orb', spell: 'bolt', anim: { kind: 'clip', clip: 'staffSweep' }, windup: 0.10, active: 0.13, recovery: 0.22, chain: 0.26, damage: 26, poise: 18, reach: 0.3, lunge: 0.3, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Staff Plant Spark', spell: 'bolt', anim: { kind: 'clip', clip: 'castArc' }, windup: 0.10, active: 0.12, recovery: 0.20, chain: 0.24, damage: 24, poise: 16, reach: 0.3, lunge: 0.25, contact: 'sweep' }),
  }),

  // 13. Golden Order Seal — Lightning Spear, Discus of Light ring, Honed Sky Bolt & Wrath of Gold dome
  faith: Object.freeze({
    light: [
      mkHit(1, { name: 'Lightning Spear', spell: 'bolt', anim: { kind: 'clip', clip: 'castBolt' }, windup: 0.10, active: 0.12, recovery: 0.20, chain: 0.24, damage: 22, poise: 18, reach: 0.25, lunge: 0.25, contact: 'sweep' }),
      mkHit(2, { name: 'Discus of Light', spell: 'discus', special: 'discus', anim: { kind: 'clip', clip: 'faithDiscus' }, windup: 0.11, active: 0.13, recovery: 0.20, chain: 0.25, damage: 25, poise: 22, reach: 0.35, lunge: 0.25, contact: 'sweep' }),
      mkHit(3, { name: 'Honed Sky Bolt', spell: 'honedBolt', special: 'honedBolt', anim: { kind: 'clip', clip: 'castArc' }, windup: 0.12, active: 0.13, recovery: 0.22, chain: 0.28, damage: 28, poise: 26, reach: 0.30, lunge: 0.25, contact: 'sweep' }),
      mkHit(4, { name: 'Wrath of Gold', special: 'wrath', anim: { kind: 'clip', clip: 'castSlam', hop: 0.18 }, windup: 0.20, active: 0.15, recovery: 0.36, chain: 0.36, damage: 34, poise: 34, reach: 0.5, lunge: 0.3, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Wrath of Gold', special: 'wrath',
      anim: { kind: 'clip', clip: 'castSlam', hop: 0.22 },
      windup: 0.24, active: 0.16, recovery: 0.38, chain: 0.40,
      damage: 42, poise: 42, reach: 0.55, lunge: 0.3, dash: 2.0, heavy: true, contact: 'sweep',
    },
    cleave: {
      kind: 'heavy', name: 'Golden Order Pulse', special: 'wrath',
      anim: { kind: 'clip', clip: 'castSlam', hop: 0.26 },
      windup: 0.26, active: 0.16, recovery: 0.42, chain: 0.42,
      damage: 46, damageMax: 84, poise: 40, poiseMax: 78, reach: 0.55, lunge: 0.3, travel: 1.6, travelMax: 3.0, dash: 3.0, heavy: true, contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Swift Lightning Spear', spell: 'bolt', anim: { kind: 'clip', clip: 'castBolt' }, windup: 0.08, active: 0.12, recovery: 0.18, chain: 0.22, damage: 24, poise: 18, reach: 0.25, lunge: 0.3, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Snap Incantation', spell: 'bolt', anim: { kind: 'clip', clip: 'faithDiscus' }, windup: 0.08, active: 0.11, recovery: 0.18, chain: 0.22, damage: 22, poise: 18, reach: 0.25, lunge: 0.25, contact: 'sweep' }),
  }),
});

/** Backwards-compatible category table (also powers unit/integration references). */
export const CATEGORY_MOVESETS = Object.freeze({
  greatsword: WEAPON_MOVESETS.greatsword,
  spear: WEAPON_MOVESETS.spear,
  dual: WEAPON_MOVESETS.twinDaggers,
  dagger: WEAPON_MOVESETS.twinDaggers,
  katana: WEAPON_MOVESETS.moonKatana,
  mage: WEAPON_MOVESETS.wand,
  faith: WEAPON_MOVESETS.faith,
});

/** Resolve active moveset for weapon style/category (`null` keeps classic longsword moveset unchanged). */
export function resolveWeaponMoveset(stats) {
  if (!stats) return null;
  const st = stats.style ?? stats.category;
  if (!st || st === 'sword') return null;
  return WEAPON_MOVESETS[st] ?? CATEGORY_MOVESETS[st] ?? null;
}

export function getCategoryMoveset(category) {
  if (!category || category === 'sword') return null;
  return WEAPON_MOVESETS[category] ?? CATEGORY_MOVESETS[category] ?? null;
}

/** Collect unique hurt sphere targets within radius `(cx, cz)`. */
function collectRadiusTargets(dr, cx, cz, radius) {
  const spheres = dr?.hurtSpheres;
  if (!Array.isArray(spheres) || !spheres.length) return [];
  const hits = [];
  const seen = new Set();
  for (let i = 0; i < spheres.length; i++) {
    const s = spheres[i];
    if (!s || !(s.r > 0)) continue;
    const key = s._mob ?? dr;
    if (seen.has(key)) continue;
    const d = Math.hypot(s.x - cx, s.z - cz);
    if (d <= radius + s.r) {
      seen.add(key);
      hits.push({ sphere: s, mob: s._mob ?? null, dist: d });
    }
  }
  return hits;
}

/** Spawn a sweeping ASCII nova shockwave ring in world space. */
export function spawnNovaBurst(fx, x, y, z, color, radius = 3.0, glyphSet = '*+xo·') {
  const add = fx.p?.game?.fx?.add;
  if (!add?.spawn) return;
  const count = 26;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const spd = radius * (1.8 + (i % 3) * 0.45);
    add.spawn({
      x: x + Math.cos(a) * 0.35,
      y: y + 0.3 + (i % 4) * 0.22,
      z: z + Math.sin(a) * 0.35,
      vx: Math.cos(a) * spd,
      vy: 0.9 + (i % 3) * 0.55,
      vz: Math.sin(a) * spd,
      life: 0.34 + (i % 3) * 0.08,
      size: 0.32 + (i % 2) * 0.14,
      sizeEnd: 0.08,
      glyph: glyphSet[i % glyphSet.length],
      color,
      colorEnd: [color[0] * 0.45, color[1] * 0.45, color[2] * 0.45],
      alpha: 0.95,
      alphaEnd: 0,
      drag: 2.2,
    });
  }
}

const SWING_STYLE_FX = Object.freeze({
  poison: { color: [0.35, 2.05, 0.45], end: [0.06, 0.55, 0.12], glyphs: '~*+·', count: 10, lift: 0.7 },
  blood: { color: [2.25, 0.32, 0.26], end: [0.65, 0.04, 0.06], glyphs: "+*.'", count: 11, lift: 0.85 },
  bloodSaber: { color: [2.45, 0.28, 0.34], end: [0.85, 0.05, 0.12], glyphs: '=*+/', count: 12, lift: 0.9 },
  moonKatana: { color: [0.75, 1.65, 2.65], end: [0.18, 0.42, 1.15], glyphs: ')*+·', count: 12, lift: 0.8 },
  jian: { color: [1.35, 1.75, 2.25], end: [0.35, 0.55, 0.95], glyphs: "/·'*", count: 10, lift: 0.95 },
  odachi: { color: [1.45, 1.75, 2.10], end: [0.45, 0.55, 0.78], glyphs: '~)-*', count: 11, lift: 0.65 },
  greatsword: { color: [2.15, 1.35, 0.45], end: [0.75, 0.28, 0.05], glyphs: '^#*+', count: 14, lift: 0.45 },
  spear: { color: [0.75, 1.65, 2.55], end: [0.22, 0.55, 1.25], glyphs: '-+!*', count: 10, lift: 0.8 },
  twinDaggers: { color: [1.45, 0.65, 2.55], end: [0.42, 0.12, 1.05], glyphs: '*+/.', count: 11, lift: 0.85 },
  swordDagger: { color: [1.55, 2.05, 2.65], end: [0.35, 0.65, 1.35], glyphs: '+*|-', count: 10, lift: 0.85 },
  wand: { color: [0.65, 1.55, 2.95], end: [0.22, 0.38, 1.35], glyphs: '*+·~', count: 10, lift: 1.15 },
  staff: { color: [1.65, 0.95, 2.85], end: [0.55, 0.18, 1.15], glyphs: 'O*@+', count: 13, lift: 1.25 },
  faith: { color: [2.25, 1.75, 0.45], end: [0.85, 0.45, 0.08], glyphs: '!+*O', count: 13, lift: 1.15 },
});

/** Emit signature weapon-styled ASCII particle flair on every swing start (zero generic clones). */
export function spawnSwingStyleFx(fx, style, def) {
  const spec = SWING_STYLE_FX[style];
  const p = fx?.p;
  const add = p?.game?.fx?.add;
  if (!spec || !p || !add?.spawn) return;

  const yaw = p._aimYaw?.(p.yaw) ?? p.yaw ?? 0;
  const heavy = !!(def?.heavy || def?.kind === 'heavy' || def?.kind === 'slam' || def?.kind === 'cleave' || (def?.combo >= 4));
  const fxYaw = yaw + ((def?.combo ?? 1) % 2 === 0 ? -0.35 : 0.35);
  const bx = p.position.x + Math.sin(yaw) * (heavy ? 1.15 : 0.82);
  const bz = p.position.z + Math.cos(yaw) * (heavy ? 1.15 : 0.82);
  const by = (p.position.y ?? 0) + spec.lift + (p.mounted ? 0.72 : 0);
  const n = heavy ? Math.round(spec.count * 1.4) : spec.count;

  for (let i = 0; i < n; i++) {
    const f = i / Math.max(1, n - 1);
    const arcAng = fxYaw + (f - 0.5) * (heavy ? 2.2 : 1.5);
    const r = (heavy ? 0.95 : 0.65) + (i % 3) * 0.22;
    const sp = 2.0 + (i % 4) * 0.75;
    add.spawn({
      x: p.position.x + Math.sin(arcAng) * r,
      y: by + ((i % 3) - 1) * 0.18,
      z: p.position.z + Math.cos(arcAng) * r,
      vx: Math.sin(arcAng) * sp + Math.sin(yaw) * 0.8,
      vy: 0.45 + (i % 3) * 0.45,
      vz: Math.cos(arcAng) * sp + Math.cos(yaw) * 0.8,
      life: 0.24 + (i % 3) * 0.07,
      size: heavy ? 0.28 : 0.20,
      sizeEnd: 0.05,
      glyph: spec.glyphs[i % spec.glyphs.length],
      color: spec.color,
      colorEnd: spec.end,
      alpha: 0.92,
      alphaEnd: 0,
      drag: 2.8,
    });
  }
  if (heavy) {
    fx._nearestAimPoint && p.game?.lights?.add?.({
      x: bx, y: by, z: bz,
      color: [spec.color[0] * 0.42, spec.color[1] * 0.42, spec.color[2] * 0.42],
      intensity: 1.9, radius: 5.0, life: 0.22, fade: 0.16,
    });
  }
}

/** Cast vertical sky-strike lightning pillar onto nearest/locked enemy (`Honed Sky Bolt`). */
function castHonedSkyBolt(fx, sx, sz, sy, S, dmgScale, crit, def) {
  const g = fx.p?.game;
  const dr = g?.dragon;
  const add = g?.fx?.add;
  let tx = sx + Math.sin(fx.p.yaw) * 4.5;
  let tz = sz + Math.cos(fx.p.yaw) * 4.5;
  let ty = 1.1;
  let bestTarget = null;
  if (dr && typeof dr.isTargetable === 'function' && dr.isTargetable() && Array.isArray(dr.hurtSpheres) && dr.hurtSpheres.length) {
    const pt = fx._nearestAimPoint?.(dr.hurtSpheres, sx, sz);
    if (pt) {
      tx = pt.x;
      ty = pt.y;
      tz = pt.z;
      bestTarget = pt;
    }
  }
  if (add?.spawn) {
    for (let k = 0; k < 16; k++) {
      const f = k / 15;
      add.spawn({
        x: tx + (k % 2 ? 0.12 : -0.12),
        y: 0.25 + f * 6.2,
        z: tz + ((k % 3) - 1) * 0.10,
        vx: (k % 2 ? 0.4 : -0.4),
        vy: -2.5,
        vz: ((k % 3) - 1) * 0.3,
        life: 0.26 + f * 0.12,
        size: 0.34,
        sizeEnd: 0.10,
        glyph: '!|+*' [k % 4],
        color: [2.5, 2.05, 0.55],
        colorEnd: [1.1, 0.65, 0.12],
        alpha: 0.98,
        alphaEnd: 0,
        drag: 1.2,
      });
    }
    spawnNovaBurst(fx, tx, ty, tz, [2.25, 1.75, 0.45], 2.2, '!+*o');
  }
  if (bestTarget && dr) {
    const dmg = Math.round(((def?.damage ?? 28) * 1.15) * dmgScale);
    const dealt = dr.takeHit({
      damage: dmg,
      part: bestTarget.part || 'body',
      mob: bestTarget._mob ?? null,
      point: { x: tx, y: ty, z: tz },
      dir: { x: Math.sin(fx.p.yaw), z: Math.cos(fx.p.yaw) },
      poise: def?.poise ?? 26,
      heavy: false,
      crit,
      kind: 'lightning',
      swing: false,
    });
    if (dealt > 0) {
      g.events?.emit?.('player:hitDragon', {
        damage: dealt,
        part: bestTarget.part || 'body',
        point: { x: tx, y: ty, z: tz },
        heavy: false,
        crit,
        kind: 'spell',
        guarded: false,
        combo: def?.combo ?? 3,
        weight: null,
        shards: false,
      });
    }
  }
}

/** Trigger signature weapon special effects (Toxic Cloud, Bloodflame/Moonveil/Vacuum Waves, Earthshatter, Honed Bolt, Wrath of Gold). */
export function triggerWeaponAbility(fx, def, charge = 0, atk = null) {
  const p = fx.p;
  const g = p?.game;
  const S = fx._stats;
  if (!p || !g || !S) return;

  const isHeavyOrFinisher = def?.kind === 'heavy' || def?.kind === 'slam' || def?.kind === 'cleave' || def?.heavy || (def?.combo >= 4);
  const M = p.progMod;
  const dmgScale = (S.category === 'faith' ? (M?.faithMult ?? 1) : S.category === 'mage' ? (M?.spellMult ?? 1) : (M?.meleeMult ?? 1)) * (1 + charge * 0.45);
  const splashAdd = M?.splashBonus ?? 0;
  const yaw = p._aimYaw?.(p.yaw) ?? p.yaw;
  const basePos = p.position;
  const sx = basePos.x + Math.sin(yaw) * 0.65;
  const sz = basePos.z + Math.cos(yaw) * 0.65;
  const sy = (p.mounted ? 2.05 : 1.18);
  const aheadX = basePos.x + Math.sin(yaw) * 1.65;
  const aheadZ = basePos.z + Math.cos(yaw) * 1.65;
  const crit = !!atk?.crit || p.critTimer > 0;

  let aimY = sy;
  const dr = g.dragon;
  if (dr && dr.state !== 'dead' && dr.mode !== 'dead' && Array.isArray(dr.hurtSpheres) && dr.hurtSpheres.length) {
    const pt = fx._nearestAimPoint?.(dr.hurtSpheres, sx, sz);
    if (pt) aimY = pt.y;
  }

  // 1. Faith Sacred Seal Incantations (Lightning Spear / Discus of Light / Honed Sky Bolt / Wrath of Gold)
  if (S.category === 'faith') {
    if (def?.special === 'honedBolt') {
      castHonedSkyBolt(fx, sx, sz, sy, S, dmgScale, crit, def);
      return;
    }
    if (def?.special === 'discus') {
      const col = [2.35, 1.95, 0.52];
      fx._spawnBolt({
        x: sx, y: sy + 0.1, z: sz, aimY, yaw,
        speed: 19,
        life: 1.0,
        damage: Math.round((def?.damage ?? 26) * dmgScale),
        poise: def?.poise ?? 22,
        heavy: false, crit,
        splash: 0.72,
        piercing: true,
        spiritBonus: 5,
        combo: def?.combo ?? 2,
        size: 0.42,
        glyphs: ['o', 'O', '*', '+'],
        color: col,
        colorEnd: [1.25, 0.75, 0.15],
        kind: 'faith',
      });
      return;
    }
    if (!isHeavyOrFinisher && S.bolt) {
      const B = S.bolt;
      fx._spawnBolt({
        x: sx, y: sy, z: sz, aimY, yaw,
        speed: B.speed ?? 25,
        life: (B.range ?? 17) / (B.speed ?? 25),
        damage: Math.round((B.damage ?? 28) * dmgScale),
        poise: B.poise ?? 24,
        heavy: false, crit,
        splash: B.splash ?? 0.38,
        piercing: false,
        spiritBonus: 4,
        combo: def?.combo ?? 1,
        size: 0.34,
        glyphs: ['!', '|', '+', '*'],
        color: B.color ?? [1.95, 1.55, 0.42],
        colorEnd: [1.1, 0.65, 0.12],
        kind: 'faith',
      });
      return;
    }
  }

  // 2. Wrath of Gold / Greatsword Earthshatter / Gravity Well Pulse shockwaves
  if ((def?.special === 'wrath' || def?.special === 'gravityPulse' || (S.slamAoE && isHeavyOrFinisher))) {
    const isGrav = def?.special === 'gravityPulse';
    const aoe = isGrav
      ? { radius: 2.8, damage: 28, poise: 26, kind: 'gravity', color: [1.45, 0.65, 2.55] }
      : (S.slamAoE ?? { radius: 3.2, damage: 44, poise: 38, kind: 'wrath', color: [1.9, 1.45, 0.35] });
    const rad = aoe.radius * (1 + splashAdd);
    let cx = aoe.kind === 'earthshatter' ? aheadX : basePos.x + Math.sin(yaw) * (isGrav ? 2.6 : 0.5);
    let cz = aoe.kind === 'earthshatter' ? aheadZ : basePos.z + Math.cos(yaw) * (isGrav ? 2.6 : 0.5);
    if (isGrav && dr && typeof dr.isTargetable === 'function' && dr.isTargetable() && Array.isArray(dr.hurtSpheres) && dr.hurtSpheres.length) {
      const pt = fx._nearestAimPoint?.(dr.hurtSpheres, sx, sz);
      if (pt && Math.hypot(pt.x - basePos.x, pt.z - basePos.z) <= 8.5) {
        cx = pt.x;
        cz = pt.z;
      }
    }
    const col = aoe.color ?? [1.8, 1.35, 0.45];
    spawnNovaBurst(fx, cx, basePos.y + 0.15, cz, col, rad, aoe.kind === 'earthshatter' ? '^#/*+' : aoe.kind === 'gravity' ? 'O*@+' : '+*oO·');

    if (dr && typeof dr.isTargetable === 'function' && dr.isTargetable()) {
      const targets = collectRadiusTargets(dr, cx, cz, rad);
      const dmg = Math.round(aoe.damage * dmgScale);
      const poise = Math.round(aoe.poise * (1 + charge * 0.3));
      for (const t of targets) {
        const dx = (t.sphere.x - cx) || Math.sin(yaw);
        const dz = (t.sphere.z - cz) || Math.cos(yaw);
        const dl = Math.hypot(dx, dz) || 1;
        const dealt = dr.takeHit({
          damage: dmg,
          part: t.sphere.part || 'body',
          mob: t.mob,
          point: { x: t.sphere.x, y: t.sphere.y, z: t.sphere.z },
          dir: { x: dx / dl, z: dz / dl },
          poise,
          heavy: !isGrav,
          crit,
          kind: aoe.kind,
          swing: false,
        });
        if (dealt > 0) {
          g.events?.emit?.('player:hitDragon', {
            damage: dealt,
            part: t.sphere.part || 'body',
            point: { x: t.sphere.x, y: t.sphere.y, z: t.sphere.z },
            heavy: !isGrav,
            crit,
            kind: aoe.kind,
            guarded: false,
            combo: def?.combo ?? 1,
            weight: null,
            shards: false,
          });
        }
      }
    }
    return;
  }

  // 3. Poison Sword: Heavy / Finisher releases lingering Venom Miasma Cloud
  if (S.poison && isHeavyOrFinisher) {
    fx._abilityZones = fx._abilityZones ?? [];
    fx._abilityZones.push({
      kind: 'poisonCloud',
      x: aheadX,
      y: basePos.y + 0.85,
      z: aheadZ,
      radius: 2.5,
      life: 3.4,
      tickRate: 0.48,
      acc: 0.42,
      damage: Math.round(10 * dmgScale),
    });
    spawnNovaBurst(fx, aheadX, basePos.y + 0.65, aheadZ, [0.35, 1.55, 0.55], 2.4, '~*·+');
    return;
  }

  // 4. Blade Wave Projectiles (Moonveil/Vacuum, Bloodflame/Crimson Rift, Ashwind Gale, Moonlight Spear Gust)
  if (S.wave && isHeavyOrFinisher) {
    const W = S.wave;
    const spd = W.speed ?? 18;
    const col = W.color ?? [0.7, 1.25, 1.75];
    fx._spawnBolt({
      x: sx, y: sy, z: sz, aimY, yaw,
      speed: spd,
      life: (W.range ?? 13.5) / spd,
      damage: Math.round((W.damage ?? 28) * dmgScale),
      poise: W.poise ?? 22,
      heavy: true,
      crit,
      splash: W.splash ?? 0.65,
      piercing: true,
      spiritBonus: 3,
      combo: def?.combo ?? 1,
      size: 0.44,
      glyphs: [W.glyph ?? ')', '/', '-', '*'],
      color: col,
      colorEnd: [col[0] * 0.45, col[1] * 0.45, col[2] * 0.45],
      lifesteal: W.lifesteal ?? 0,
      kind: 'wave',
    });
  }
}

/** Tick lingering weapon ability clouds/zones (Venom Miasma Cloud etc.). */
export function updateWeaponAbilities(fx, dt) {
  const zones = fx._abilityZones;
  if (!Array.isArray(zones) || !zones.length) return;
  const g = fx.p?.game;
  const dr = g?.dragon;
  const add = g?.fx?.add;

  for (let i = zones.length - 1; i >= 0; i--) {
    const z = zones[i];
    z.life -= dt;
    z.acc += dt;
    if (add?.spawn && Math.random() < Math.min(1, dt * 16)) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * z.radius * 0.88;
      add.spawn({
        x: z.x + Math.cos(a) * r,
        y: z.y + (Math.random() - 0.35) * 0.7,
        z: z.z + Math.sin(a) * r,
        vx: (Math.random() - 0.5) * 0.6,
        vy: 0.35 + Math.random() * 0.45,
        vz: (Math.random() - 0.5) * 0.6,
        life: 0.42,
        size: 0.26,
        sizeEnd: 0.10,
        glyph: ['~', '*', '·', '+'][Math.floor(Math.random() * 4)],
        color: [0.35, 1.55, 0.55],
        colorEnd: [0.12, 0.65, 0.22],
        alpha: 0.78,
        alphaEnd: 0,
      });
    }
    while (z.acc >= z.tickRate) {
      z.acc -= z.tickRate;
      if (dr && typeof dr.isTargetable === 'function' && dr.isTargetable()) {
        const targets = collectRadiusTargets(dr, z.x, z.z, z.radius);
        for (const t of targets) {
          const dealt = dr.takeHit({
            damage: z.damage,
            part: t.sphere.part || 'body',
            mob: t.mob,
            point: { x: t.sphere.x, y: t.sphere.y, z: t.sphere.z },
            kind: 'poison',
            swing: false,
            flash: 0.22,
          });
          if (dealt > 0) {
            g.events?.emit?.('player:hitDragon', {
              damage: dealt,
              part: t.sphere.part || 'body',
              point: { x: t.sphere.x, y: t.sphere.y, z: t.sphere.z },
              heavy: false,
              crit: false,
              kind: 'poison',
              guarded: false,
              combo: 0,
              weight: null,
              shards: false,
            });
          }
        }
      }
    }
    if (z.life <= 0) zones.splice(i, 1);
  }
}

export function clearWeaponAbilities(fx) {
  if (fx._abilityZones) fx._abilityZones.length = 0;
}
