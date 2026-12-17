import {
  ELDER_SPELLS, ELDER_SPELL_IDS, GRAND_MOVESETS, movesetSignature,
} from './grandMovesets.js';
import { isSamuraiV1Active } from './gear/samuraiV1.js';

let waSeed = 0x4b93d21f;
const waRnd = () => (waSeed = (Math.imul(waSeed, 1664525) + 1013904223) >>> 0) / 4294967296;

export { ELDER_SPELLS, ELDER_SPELL_IDS, movesetSignature };

// Per-Weapon Combat Styles, Movesets, Swing VFX & Signature Special Abilities + Elden Ring Spells
// Every distinct weapon (75 total: classic, Arsenal, Moonblades, Relics, Legendary & Grand Arsenal)
// resolves its own unique moveset signature and special ability / Elden Ring spellbook.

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

  // 11. Starcaller Wand — nimble Carian quick-casts: Glintblade Twin Flick, Glintstone Comet, Carian Slicer & Stars of Ruin
  wand: Object.freeze({
    light: [
      mkHit(1, { name: 'Glintstone Spark', spell: 'bolt', anim: { kind: 'clip', clip: 'wandFlickR' }, windup: 0.08, active: 0.11, recovery: 0.18, chain: 0.22, damage: 18, poise: 10, reach: 0.2, lunge: 0.18, contact: 'sweep' }),
      mkHit(2, { name: 'Glintblade Twin Flick', spell: 'glintTwin', special: 'glintTwin', anim: { kind: 'clip', clip: 'castCarianSlash' }, windup: 0.085, active: 0.11, recovery: 0.18, chain: 0.22, damage: 22, poise: 14, reach: 0.28, lunge: 0.20, contact: 'sweep' }),
      mkHit(3, { name: 'Carian Glintstone Comet', spell: 'glintstoneComet', special: 'glintstoneComet', anim: { kind: 'clip', clip: 'castBolt' }, windup: 0.095, active: 0.12, recovery: 0.20, chain: 0.24, damage: 24, poise: 16, reach: 0.2, lunge: 0.2, contact: 'sweep' }),
      mkHit(4, { name: 'Stars of Ruin Barrage', spell: 'starsOfRuin', special: 'starsOfRuin', anim: { kind: 'clip', clip: 'castSlam' }, windup: 0.16, active: 0.14, recovery: 0.30, chain: 0.32, damage: 30, poise: 24, reach: 0.3, lunge: 0.22, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Stars of Ruin Salvo', spell: 'starsOfRuin', special: 'starsOfRuin',
      anim: { kind: 'clip', clip: 'castSlam', hop: 0.12 },
      windup: 0.20, active: 0.14, recovery: 0.34, chain: 0.38,
      damage: 34, poise: 28, reach: 0.35, lunge: 0.22, dash: 1.8, heavy: true, contact: 'sweep',
    },
    cleave: {
      kind: 'heavy', name: 'Giantsflame Fireball', spell: 'fireball', special: 'fireball',
      anim: { kind: 'clip', clip: 'castFireball', hop: 0.16 },
      windup: 0.24, active: 0.15, recovery: 0.38, chain: 0.40,
      damage: 38, damageMax: 74, poise: 30, poiseMax: 56, reach: 0.38, lunge: 0.25, travel: 1.4, travelMax: 2.6, dash: 2.6, heavy: true, contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Swift Glintstone Shard', spell: 'glintstoneComet', special: 'glintstoneComet', anim: { kind: 'clip', clip: 'wandFlickR' }, windup: 0.07, active: 0.11, recovery: 0.16, chain: 0.20, damage: 20, poise: 12, reach: 0.2, lunge: 0.28, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Quickstep Carian Cut', spell: 'carianSlicer', special: 'carianSlicer', anim: { kind: 'clip', clip: 'castCarianSlash' }, windup: 0.07, active: 0.11, recovery: 0.16, chain: 0.20, damage: 20, poise: 12, reach: 0.2, lunge: 0.22, contact: 'sweep' }),
  }),

  // 12. Astral Greatstaff — Gravity Well Pulse, Comet Azur Beam, Rock Sling & Ranni Dark Moon
  staff: Object.freeze({
    light: [
      mkHit(1, { name: 'Astral Nebula Orb', spell: 'bolt', anim: { kind: 'clip', clip: 'staffSweep' }, windup: 0.12, active: 0.14, recovery: 0.24, chain: 0.28, damage: 24, poise: 18, reach: 0.3, lunge: 0.2, contact: 'sweep' }),
      mkHit(2, { name: 'Gravity Well Pulse', spell: 'bolt', special: 'gravityPulse', anim: { kind: 'clip', clip: 'castArc' }, windup: 0.14, active: 0.14, recovery: 0.26, chain: 0.30, damage: 28, poise: 26, reach: 0.45, lunge: 0.22, contact: 'sweep' }),
      mkHit(3, { name: 'Comet Azur Ray', spell: 'cometAzur', special: 'cometAzur', anim: { kind: 'clip', clip: 'castBeamHold' }, windup: 0.14, active: 0.15, recovery: 0.26, chain: 0.30, damage: 30, poise: 22, reach: 0.3, lunge: 0.2, contact: 'sweep' }),
      mkHit(4, { name: "Ranni's Dark Moon", spell: 'ranniDarkMoon', special: 'ranniDarkMoon', anim: { kind: 'clip', clip: 'castMoonRaise', hop: 0.14 }, windup: 0.22, active: 0.16, recovery: 0.38, chain: 0.40, damage: 38, poise: 34, reach: 0.4, lunge: 0.25, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Full Moon Meteor Nova', spell: 'ranniDarkMoon', special: 'ranniDarkMoon',
      anim: { kind: 'clip', clip: 'castMoonRaise', hop: 0.18 },
      windup: 0.26, active: 0.16, recovery: 0.42, chain: 0.44,
      damage: 42, poise: 36, reach: 0.45, lunge: 0.25, dash: 2.0, heavy: true, contact: 'sweep',
    },
    cleave: {
      kind: 'heavy', name: 'Comet Azur Convergence', spell: 'cometAzur', special: 'cometAzur',
      anim: { kind: 'clip', clip: 'castBeamHold', hop: 0.22 },
      windup: 0.28, active: 0.16, recovery: 0.44, chain: 0.44,
      damage: 44, damageMax: 88, poise: 36, poiseMax: 68, reach: 0.5, lunge: 0.25, travel: 1.6, travelMax: 3.0, dash: 2.8, heavy: true, contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Sweeping Star Orb', spell: 'bolt', anim: { kind: 'clip', clip: 'staffSweep' }, windup: 0.10, active: 0.13, recovery: 0.22, chain: 0.26, damage: 26, poise: 18, reach: 0.3, lunge: 0.3, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Gravity Rock Sling', spell: 'rockSling', special: 'rockSling', anim: { kind: 'clip', clip: 'castRockLift' }, windup: 0.10, active: 0.12, recovery: 0.20, chain: 0.24, damage: 24, poise: 18, reach: 0.3, lunge: 0.25, contact: 'sweep' }),
  }),

  // 13. Golden Order Seal — Lightning Spear, Discus of Light, Honed Sky Bolt & Ancient Lightning Storm
  faith: Object.freeze({
    light: [
      mkHit(1, { name: 'Lightning Spear', spell: 'lightningSpear', special: 'lightningSpear', anim: { kind: 'clip', clip: 'castBolt' }, windup: 0.10, active: 0.12, recovery: 0.20, chain: 0.24, damage: 22, poise: 18, reach: 0.25, lunge: 0.25, contact: 'sweep' }),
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
      kind: 'heavy', name: 'Ancient Lightning Storm', spell: 'ancientLightning', special: 'ancientLightning',
      anim: { kind: 'clip', clip: 'castDragonRoar', hop: 0.26 },
      windup: 0.26, active: 0.16, recovery: 0.42, chain: 0.42,
      damage: 46, damageMax: 84, poise: 40, poiseMax: 78, reach: 0.55, lunge: 0.3, travel: 1.6, travelMax: 3.0, dash: 3.0, heavy: true, contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Swift Lightning Spear', spell: 'lightningSpear', special: 'lightningSpear', anim: { kind: 'clip', clip: 'castBolt' }, windup: 0.08, active: 0.12, recovery: 0.18, chain: 0.22, damage: 24, poise: 18, reach: 0.25, lunge: 0.3, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Snap Incantation', spell: 'bolt', anim: { kind: 'clip', clip: 'faithDiscus' }, windup: 0.08, active: 0.11, recovery: 0.18, chain: 0.22, damage: 22, poise: 18, reach: 0.25, lunge: 0.25, contact: 'sweep' }),
  }),

  // 14. Abyssal Flame Greatsword (`voidgs`) — distinct abyssSweep -> heavySpin + blackflame
  purpleGreatsword: Object.freeze({
    light: [
      mkHit(1, { name: 'Abyssal Flame Sweep', anim: { kind: 'clip', clip: 'abyssSweep' }, windup: 0.13, active: 0.14, recovery: 0.26, chain: 0.28, damage: 42, poise: 34, reach: 0.72, lunge: 0.52, contact: 'sweep' }),
      mkHit(2, { name: 'Monarch Rising Slash', anim: { kind: 'clip', clip: 'gsRise' }, windup: 0.12, active: 0.13, recovery: 0.25, chain: 0.28, damage: 44, poise: 36, reach: 0.74, lunge: 0.48, contact: 'sweep' }),
      mkHit(3, { name: 'Void Vortex Whirl', anim: { kind: 'clip', clip: 'heavySpin', spin: -1, spinFeet: 'step' }, windup: 0.15, active: 0.15, recovery: 0.28, chain: 0.32, damage: 48, poise: 40, reach: 0.82, lunge: 0.56, contact: 'sweep' }),
      mkHit(4, { name: 'Obsidian Blackflame Wave', special: 'blackflame', spell: 'blackflame', anim: { kind: 'clip', clip: 'hammerCrush', hop: 0.18 }, windup: 0.20, active: 0.16, recovery: 0.38, chain: 0.40, damage: 58, poise: 50, reach: 0.86, lunge: 0.68, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Monarch Void Flame Wave', special: 'wave',
      anim: { kind: 'clip', clip: 'abyssSweep', spin: -1, spinFeet: 'step' },
      windup: 0.22, active: 0.16, recovery: 0.40, chain: 0.42,
      damage: 64, poise: 54, reach: 0.90, lunge: 0.82, dash: 5.8, heavy: true, contact: 'sweep',
    },
    cleave: {
      kind: 'heavy', name: 'Shadow Monarch Sever', special: 'blackflame', spell: 'blackflame',
      anim: { kind: 'clip', clip: 'hammerCrush', hop: 0.22 },
      windup: 0.26, active: 0.17, recovery: 0.46, chain: 0.44,
      damage: 64, damageMax: 122, poise: 52, poiseMax: 96, reach: 0.96, lunge: 0.6, travel: 3.8, travelMax: 7.0, dash: 7.0, heavy: true, contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Abyssal Dash Sweep', anim: { kind: 'clip', clip: 'abyssSweep' }, windup: 0.11, active: 0.14, recovery: 0.26, chain: 0.30, damage: 46, poise: 36, reach: 0.82, lunge: 0.88, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Violet Ember Uppercut', anim: { kind: 'clip', clip: 'gsRise' }, windup: 0.11, active: 0.13, recovery: 0.24, chain: 0.28, damage: 42, poise: 32, reach: 0.72, lunge: 0.56, contact: 'sweep' }),
  }),

  // 15. Ethereal Reaper Scythe (`scythe`) — sweeping reaping arcs & Void Soul Vortex AoE
  scythe: Object.freeze({
    light: [
      mkHit(1, { name: 'Reaper Wide Reap', anim: { kind: 'clip', clip: 'scytheReap' }, windup: 0.10, active: 0.13, recovery: 0.22, chain: 0.25, damage: 34, poise: 24, reach: 0.82, lunge: 0.56, contact: 'sweep' }),
      mkHit(2, { name: 'Amethyst Hook Rise', anim: { kind: 'clip', clip: 'scytheRise' }, windup: 0.095, active: 0.13, recovery: 0.22, chain: 0.25, damage: 36, poise: 26, reach: 0.84, lunge: 0.52, contact: 'sweep' }),
      mkHit(3, { name: 'Phantom Orbit Whirl', anim: { kind: 'clip', clip: 'heavySpin', spin: 1, spinFeet: 'hop' }, windup: 0.13, active: 0.15, recovery: 0.25, chain: 0.28, damage: 42, poise: 30, reach: 0.90, lunge: 0.56, contact: 'sweep' }),
      mkHit(4, { name: 'Soul Harvest Vortex', special: 'gravityPulse', anim: { kind: 'clip', clip: 'scytheReap', spin: -1, spinFeet: 'step', hop: 0.14 }, windup: 0.19, active: 0.15, recovery: 0.36, chain: 0.38, damage: 50, poise: 38, reach: 0.96, lunge: 0.70, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Void Soul Vortex', special: 'gravityPulse',
      anim: { kind: 'clip', clip: 'scytheReap', spin: -1, turn: 0.2 },
      windup: 0.20, active: 0.15, recovery: 0.38, chain: 0.40,
      damage: 56, poise: 42, reach: 0.96, lunge: 0.86, dash: 6.0, heavy: true, contact: 'sweep',
    },
    cleave: {
      kind: 'heavy', name: 'Eternal Reaper Harvest', special: 'gravityPulse',
      anim: { kind: 'clip', clip: 'heavySpin', spin: 1, spinFeet: 'step', hop: 0.22 },
      windup: 0.22, active: 0.16, recovery: 0.42, chain: 0.42,
      damage: 54, damageMax: 106, poise: 40, poiseMax: 78, reach: 1.0, lunge: 0.6, travel: 4.0, travelMax: 7.4, dash: 7.2, heavy: true, contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Specter Reaping Dash', anim: { kind: 'clip', clip: 'scytheReap' }, windup: 0.09, active: 0.13, recovery: 0.24, chain: 0.28, damage: 38, poise: 26, reach: 0.88, lunge: 0.92, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Low Soul Hook', anim: { kind: 'clip', clip: 'scytheRise' }, windup: 0.09, active: 0.12, recovery: 0.22, chain: 0.25, damage: 34, poise: 24, reach: 0.82, lunge: 0.58, contact: 'sweep' }),
  }),

  // 16. Emerald Moon Crescent Glaive (`glaive`) — differentiated kung-fu twinblade/glaive spins!
  glaive: Object.freeze({
    light: [
      mkHit(1, { name: 'Emerald Halberd Sweep', anim: { kind: 'clip', clip: 'glaiveTwin' }, windup: 0.095, active: 0.12, recovery: 0.21, chain: 0.24, damage: 33, poise: 24, reach: 0.86, lunge: 0.56, contact: 'sweep' }),
      mkHit(2, { name: 'Jade Spire Thrust', anim: { kind: 'clip', clip: 'spearSweep' }, windup: 0.09, active: 0.11, recovery: 0.20, chain: 0.24, damage: 35, poise: 26, reach: 0.92, lunge: 0.68, contact: 'thrust' }),
      mkHit(3, { name: 'Moon Crescent Whirl', anim: { kind: 'clip', clip: 'twinbladeWhirl', spin: 1, spinFeet: 'hop' }, windup: 0.11, active: 0.13, recovery: 0.22, chain: 0.26, damage: 40, poise: 30, reach: 0.90, lunge: 0.54, contact: 'sweep' }),
      mkHit(4, { name: 'Emerald Moon Wave', special: 'wave', anim: { kind: 'clip', clip: 'crescentHook', hop: 0.16 }, windup: 0.18, active: 0.14, recovery: 0.34, chain: 0.36, damage: 50, poise: 38, reach: 0.94, lunge: 0.72, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Emerald Crescent Wave', special: 'wave',
      anim: { kind: 'clip', clip: 'glaiveTwin', turn: 0.2 },
      windup: 0.18, active: 0.14, recovery: 0.34, chain: 0.36,
      damage: 54, poise: 42, reach: 0.96, lunge: 0.88, dash: 6.2, heavy: true, contact: 'sweep',
    },
    cleave: {
      kind: 'heavy', name: 'Full-Moon Halberd Sever', special: 'wave',
      anim: { kind: 'clip', clip: 'crescentHook', hop: 0.20 },
      windup: 0.21, active: 0.15, recovery: 0.40, chain: 0.40,
      damage: 52, damageMax: 100, poise: 40, poiseMax: 78, reach: 1.0, lunge: 0.62, travel: 4.0, travelMax: 7.4, dash: 7.2, heavy: true, contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Charging Halberd Pike', anim: { kind: 'clip', clip: 'spearCharge' }, windup: 0.085, active: 0.12, recovery: 0.22, chain: 0.26, damage: 38, poise: 28, reach: 0.96, lunge: 0.94, contact: 'thrust' }),
    roll: mkHit(1, { name: 'Rising Crescent Cut', anim: { kind: 'clip', clip: 'glaiveTwin' }, windup: 0.085, active: 0.12, recovery: 0.20, chain: 0.24, damage: 33, poise: 24, reach: 0.84, lunge: 0.56, contact: 'sweep' }),
  }),

  // 17. Emerald Runecrest Double Axe (`greataxe`) — brutal axe hew chops + earthshatter
  greataxe: Object.freeze({
    light: [
      mkHit(1, { name: 'Runecrest Axe Hew', anim: { kind: 'clip', clip: 'axeHew' }, windup: 0.14, active: 0.15, recovery: 0.28, chain: 0.30, damage: 45, poise: 40, reach: 0.74, lunge: 0.50, contact: 'sweep' }),
      mkHit(2, { name: 'Twin-Bit Upward Split', anim: { kind: 'clip', clip: 'gsRise' }, windup: 0.13, active: 0.14, recovery: 0.26, chain: 0.30, damage: 48, poise: 42, reach: 0.76, lunge: 0.48, contact: 'sweep' }),
      mkHit(3, { name: 'Verdant Crescent Whirl', anim: { kind: 'clip', clip: 'abyssSweep' }, windup: 0.15, active: 0.15, recovery: 0.28, chain: 0.32, damage: 52, poise: 46, reach: 0.80, lunge: 0.54, contact: 'sweep' }),
      mkHit(4, { name: 'Emerald Seismic Shatter', special: 'earthshatter', anim: { kind: 'clip', clip: 'axeChop', hop: 0.20 }, windup: 0.22, active: 0.16, recovery: 0.42, chain: 0.44, damage: 62, poise: 56, reach: 0.84, lunge: 0.68, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Executioner Whirlwind', special: 'earthshatter',
      anim: { kind: 'clip', clip: 'axeHew', spin: -1, spinFeet: 'step' },
      windup: 0.22, active: 0.17, recovery: 0.44, chain: 0.44,
      damage: 66, poise: 60, reach: 0.88, lunge: 0.78, dash: 5.2, heavy: true, contact: 'sweep',
    },
    cleave: {
      kind: 'heavy', name: 'Charged Runic Earthshatter', special: 'earthshatter',
      anim: { kind: 'clip', clip: 'axeChop', hop: 0.24 },
      windup: 0.26, active: 0.18, recovery: 0.48, chain: 0.46,
      damage: 66, damageMax: 128, poise: 62, poiseMax: 110, reach: 0.92, lunge: 0.58, travel: 3.6, travelMax: 6.8, dash: 6.8, heavy: true, contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Runic Rush Chop', anim: { kind: 'clip', clip: 'axeHew' }, windup: 0.12, active: 0.15, recovery: 0.28, chain: 0.32, damage: 48, poise: 42, reach: 0.80, lunge: 0.84, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Low Crescent Axe Rise', anim: { kind: 'clip', clip: 'gsRise' }, windup: 0.12, active: 0.14, recovery: 0.26, chain: 0.30, damage: 44, poise: 38, reach: 0.74, lunge: 0.54, contact: 'sweep' }),
  }),

  // 18. Cosmic Hourglass Trident Staff (`tridentStaff`) — trident thrusts + cosmic orbs & Time-Nova
  tridentStaff: Object.freeze({
    light: [
      mkHit(1, { name: 'Chrono Trident Bolt', spell: 'bolt', anim: { kind: 'clip', clip: 'spearJab' }, windup: 0.10, active: 0.12, recovery: 0.20, chain: 0.24, damage: 24, poise: 18, reach: 0.76, lunge: 0.42, contact: 'thrust' }),
      mkHit(2, { name: 'Astrolabe Cosmic Sweep', spell: 'glintTwin', special: 'glintTwin', anim: { kind: 'clip', clip: 'staffSweep' }, windup: 0.11, active: 0.13, recovery: 0.22, chain: 0.26, damage: 27, poise: 22, reach: 0.72, lunge: 0.36, contact: 'sweep' }),
      mkHit(3, { name: 'Temporal Spire Thrust', spell: 'bolt', anim: { kind: 'clip', clip: 'spearHighJab' }, windup: 0.11, active: 0.12, recovery: 0.22, chain: 0.26, damage: 29, poise: 24, reach: 0.86, lunge: 0.54, contact: 'thrust' }),
      mkHit(4, { name: 'Cosmic Hourglass Nova', spell: 'heavyCast', special: 'gravityPulse', anim: { kind: 'clip', clip: 'staffPlant', hop: 0.16 }, windup: 0.20, active: 0.15, recovery: 0.36, chain: 0.38, damage: 38, poise: 34, reach: 0.76, lunge: 0.36, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Time-Lock Meteor Salvo', spell: 'heavyCast', special: 'gravityPulse',
      anim: { kind: 'clip', clip: 'staffPlant', hop: 0.20 },
      windup: 0.22, active: 0.15, recovery: 0.40, chain: 0.42,
      damage: 42, poise: 36, reach: 0.78, lunge: 0.38, dash: 2.4, heavy: true, contact: 'sweep',
    },
    cleave: {
      kind: 'heavy', name: 'Grand Astrolabe Convergence', spell: 'heavyCast', special: 'gravityPulse',
      anim: { kind: 'clip', clip: 'castSlam', hop: 0.24 },
      windup: 0.24, active: 0.16, recovery: 0.42, chain: 0.42,
      damage: 44, damageMax: 88, poise: 38, poiseMax: 72, reach: 0.80, lunge: 0.35, travel: 2.0, travelMax: 3.8, dash: 3.4, heavy: true, contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Sliding Trident Bolt', spell: 'bolt', anim: { kind: 'clip', clip: 'spearCharge' }, windup: 0.09, active: 0.12, recovery: 0.20, chain: 0.24, damage: 26, poise: 20, reach: 0.84, lunge: 0.72, contact: 'thrust' }),
    roll: mkHit(1, { name: 'Snap Astrolabe Shot', spell: 'bolt', anim: { kind: 'clip', clip: 'castArc' }, windup: 0.09, active: 0.11, recovery: 0.19, chain: 0.24, damage: 24, poise: 18, reach: 0.66, lunge: 0.36, contact: 'sweep' }),
  }),

  // 19. Celestial Winged Crystal Bow (`bow`) — Starlight Crystal Arrows & Piercing Wing Fan Volley
  bow: Object.freeze({
    light: [
      mkHit(1, { name: 'Starlight Quickshot', spell: 'bolt', anim: { kind: 'clip', clip: 'bowQuick' }, windup: 0.08, active: 0.11, recovery: 0.18, chain: 0.22, damage: 22, poise: 16, reach: 0.28, lunge: 0.16, contact: 'thrust' }),
      mkHit(2, { name: 'Twin Seraph Arrow', spell: 'glintTwin', special: 'glintTwin', anim: { kind: 'clip', clip: 'bowQuick' }, windup: 0.085, active: 0.11, recovery: 0.18, chain: 0.22, damage: 24, poise: 18, reach: 0.28, lunge: 0.16, contact: 'thrust' }),
      mkHit(3, { name: 'Astral Piercing Shaft', spell: 'bolt', anim: { kind: 'clip', clip: 'bowDraw' }, windup: 0.10, active: 0.12, recovery: 0.20, chain: 0.24, damage: 28, poise: 22, reach: 0.32, lunge: 0.18, contact: 'thrust' }),
      mkHit(4, { name: 'Celestial Wing Volley', spell: 'salvo', special: 'salvo', anim: { kind: 'clip', clip: 'bowDraw', hop: 0.14 }, windup: 0.15, active: 0.13, recovery: 0.28, chain: 0.32, damage: 34, poise: 28, reach: 0.34, lunge: 0.18, heavy: true, contact: 'thrust' }),
    ],
    heavy: {
      kind: 'heavy', name: 'Celestial Wing Volley', spell: 'salvo', special: 'salvo',
      anim: { kind: 'clip', clip: 'bowDraw', hop: 0.16 },
      windup: 0.18, active: 0.13, recovery: 0.30, chain: 0.34,
      damage: 40, poise: 32, reach: 0.36, lunge: 0.18, dash: 1.4, heavy: true, contact: 'thrust',
    },
    cleave: {
      kind: 'heavy', name: 'Charged Seraph Arrowstorm', spell: 'salvo', special: 'salvo',
      anim: { kind: 'clip', clip: 'bowDraw', hop: 0.20 },
      windup: 0.22, active: 0.14, recovery: 0.34, chain: 0.36,
      damage: 42, damageMax: 84, poise: 34, poiseMax: 66, reach: 0.40, lunge: 0.2, travel: 1.2, travelMax: 2.2, dash: 2.2, heavy: true, contact: 'thrust',
    },
    sprint: mkHit(1, { name: 'Evasive Nock Shot', spell: 'bolt', anim: { kind: 'clip', clip: 'bowQuick' }, windup: 0.075, active: 0.11, recovery: 0.17, chain: 0.21, damage: 24, poise: 16, reach: 0.28, lunge: 0.26, contact: 'thrust' }),
    roll: mkHit(1, { name: 'Slide Bow Shot', spell: 'lorettaBow', special: 'lorettaBow', anim: { kind: 'clip', clip: 'bowQuick' }, windup: 0.075, active: 0.11, recovery: 0.17, chain: 0.21, damage: 24, poise: 16, reach: 0.28, lunge: 0.22, contact: 'thrust' }),
  }),

  // 18-20: Differentiated Moonblade Styles (`moonSheet`, `moonRibbon`, `moonCrescent`)
  moonSheet: Object.freeze({
    light: [
      mkHit(1, { name: 'Moonlit Sheet Cut', anim: { kind: 'clip', clip: 'moonArc' }, windup: 0.085, active: 0.11, recovery: 0.19, chain: 0.24, damage: 31, poise: 20, reach: 0.62, lunge: 0.54, contact: 'sweep' }),
      mkHit(2, { name: 'Silver Tide Return', anim: { kind: 'clip', clip: 'flatBackhand' }, windup: 0.085, active: 0.11, recovery: 0.19, chain: 0.24, damage: 34, poise: 22, reach: 0.62, lunge: 0.50, contact: 'sweep' }),
      mkHit(3, { name: 'Lunar Horizon Draw', anim: { kind: 'clip', clip: 'drawCut', turn: 0.25 }, windup: 0.095, active: 0.12, recovery: 0.21, chain: 0.26, damage: 37, poise: 26, reach: 0.68, lunge: 0.60, contact: 'sweep' }),
      mkHit(4, { name: 'Moonlit Crescent Sever', special: 'wave', anim: { kind: 'clip', clip: 'heavyCrush', hop: 0.14 }, windup: 0.18, active: 0.13, recovery: 0.34, chain: 0.36, damage: 50, poise: 38, reach: 0.76, lunge: 0.68, heavy: true, contact: 'sweep' }),
    ],
    heavy: { kind: 'heavy', name: 'Moonlit Cross Wave', special: 'wave', anim: { kind: 'clip', clip: 'moonArc', turn: 0.22 }, windup: 0.18, active: 0.13, recovery: 0.34, chain: 0.38, damage: 54, poise: 40, reach: 0.78, lunge: 0.86, dash: 6.0, heavy: true, contact: 'sweep' },
    cleave: { kind: 'heavy', name: 'Charged Moonlit Sever', special: 'wave', anim: { kind: 'clip', clip: 'heavyCrush', hop: 0.18 }, windup: 0.20, active: 0.14, recovery: 0.38, chain: 0.40, damage: 52, damageMax: 98, poise: 38, poiseMax: 74, reach: 0.82, lunge: 0.60, travel: 3.6, travelMax: 6.8, dash: 6.8, heavy: true, contact: 'sweep' },
    sprint: mkHit(1, { name: 'Dashing Moonlit Cut', anim: { kind: 'clip', clip: 'moonArc' }, windup: 0.08, active: 0.12, recovery: 0.20, chain: 0.25, damage: 35, poise: 24, reach: 0.68, lunge: 0.86, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Roll Lunar Slice', anim: { kind: 'clip', clip: 'flatBackhand' }, windup: 0.08, active: 0.11, recovery: 0.19, chain: 0.24, damage: 31, poise: 20, reach: 0.60, lunge: 0.56, contact: 'sweep' }),
  }),
  moonRibbon: Object.freeze({
    light: [
      mkHit(1, { name: 'fallingCut', anim: { kind: 'clip', clip: 'fallingCut' }, windup: 0.11, active: 0.12, recovery: 0.24, chain: 0.30, damage: 30, poise: 18, reach: 0.60, lunge: 0.54, contact: 'sweep' }),
      mkHit(2, { name: 'Silk Thread Thrust', anim: { kind: 'clip', clip: 'jianThread' }, windup: 0.08, active: 0.10, recovery: 0.18, chain: 0.22, damage: 32, poise: 20, reach: 0.68, lunge: 0.64, contact: 'thrust' }),
      mkHit(3, { name: 'Dancer Tempest Whirl', anim: { kind: 'clip', clip: 'risingWhirl', spin: -1, spinFeet: 'hop' }, windup: 0.10, active: 0.13, recovery: 0.20, chain: 0.25, damage: 36, poise: 24, reach: 0.66, lunge: 0.54, contact: 'sweep' }),
      mkHit(4, { name: 'Ribbon Gale Snap', special: 'wave', anim: { kind: 'clip', clip: 'swallowFlick', hop: 0.14 }, windup: 0.16, active: 0.13, recovery: 0.30, chain: 0.34, damage: 46, poise: 34, reach: 0.72, lunge: 0.66, heavy: true, contact: 'sweep' }),
    ],
    heavy: { kind: 'heavy', name: 'Silk Whirl Tempest', special: 'wave', anim: { kind: 'clip', clip: 'moonRibbonSpin', spin: -1, spinFeet: 'step' }, windup: 0.17, active: 0.13, recovery: 0.32, chain: 0.36, damage: 50, poise: 36, reach: 0.74, lunge: 0.84, dash: 6.2, heavy: true, contact: 'sweep' },
    cleave: { kind: 'heavy', name: 'Violet Ribbon Sever', special: 'wave', anim: { kind: 'clip', clip: 'swallowFlick', hop: 0.20 }, windup: 0.19, active: 0.14, recovery: 0.36, chain: 0.38, damage: 48, damageMax: 92, poise: 34, poiseMax: 68, reach: 0.78, lunge: 0.60, travel: 3.8, travelMax: 7.0, dash: 7.0, heavy: true, contact: 'sweep' },
    sprint: mkHit(1, { name: 'Ribbon Stride', anim: { kind: 'clip', clip: 'moonRibbonSpin' }, windup: 0.075, active: 0.12, recovery: 0.19, chain: 0.24, damage: 33, poise: 22, reach: 0.64, lunge: 0.88, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Dancer Low Flick', anim: { kind: 'clip', clip: 'swallowFlick' }, windup: 0.075, active: 0.11, recovery: 0.18, chain: 0.22, damage: 29, poise: 18, reach: 0.58, lunge: 0.56, contact: 'sweep' }),
  }),
  moonCrescent: Object.freeze({
    light: [
      mkHit(1, { name: 'Crescent Moon Hook', anim: { kind: 'clip', clip: 'crescentHook' }, windup: 0.09, active: 0.11, recovery: 0.20, chain: 0.24, damage: 32, poise: 22, reach: 0.64, lunge: 0.54, contact: 'sweep' }),
      mkHit(2, { name: 'Half-Moon Cross Slash', anim: { kind: 'clip', clip: 'saberFlick' }, windup: 0.09, active: 0.11, recovery: 0.20, chain: 0.24, damage: 35, poise: 24, reach: 0.66, lunge: 0.52, contact: 'sweep' }),
      mkHit(3, { name: 'Full-Moon Guillotine', anim: { kind: 'clip', clip: 'heavySpin', spin: 1, spinFeet: 'hop' }, windup: 0.12, active: 0.14, recovery: 0.24, chain: 0.28, damage: 40, poise: 30, reach: 0.72, lunge: 0.56, contact: 'sweep' }),
      mkHit(4, { name: 'Eclipse Crescent Wave', special: 'wave', anim: { kind: 'clip', clip: 'heavyCrush', hop: 0.16 }, windup: 0.19, active: 0.14, recovery: 0.36, chain: 0.38, damage: 54, poise: 40, reach: 0.78, lunge: 0.70, heavy: true, contact: 'sweep' }),
    ],
    heavy: { kind: 'heavy', name: 'Half-Moon Sever Wave', special: 'wave', anim: { kind: 'clip', clip: 'crescentHook', turn: 0.22 }, windup: 0.18, active: 0.14, recovery: 0.35, chain: 0.38, damage: 56, poise: 44, reach: 0.80, lunge: 0.88, dash: 6.2, heavy: true, contact: 'sweep' },
    cleave: { kind: 'heavy', name: 'Bloodmoon Guillotine', special: 'wave', anim: { kind: 'clip', clip: 'heavySpin', spin: 1, hop: 0.22 }, windup: 0.21, active: 0.15, recovery: 0.40, chain: 0.42, damage: 54, damageMax: 104, poise: 40, poiseMax: 78, reach: 0.84, lunge: 0.62, travel: 3.8, travelMax: 7.0, dash: 7.0, heavy: true, contact: 'sweep' },
    sprint: mkHit(1, { name: 'Scything Moon Dash', anim: { kind: 'clip', clip: 'crescentHook' }, windup: 0.085, active: 0.12, recovery: 0.21, chain: 0.26, damage: 36, poise: 26, reach: 0.70, lunge: 0.88, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Uppercut Crescent', anim: { kind: 'clip', clip: 'risingSlash' }, windup: 0.085, active: 0.11, recovery: 0.20, chain: 0.24, damage: 32, poise: 22, reach: 0.62, lunge: 0.56, contact: 'sweep' }),
  }),

  knightCrystal: Object.freeze({
    light: [
      mkHit(1, { name: 'Crystalline Edge Cut', anim: { kind: 'clip', clip: 'drawCut' }, windup: 0.095, active: 0.12, recovery: 0.21, chain: 0.25, damage: 31, poise: 23, reach: 0.63, lunge: 0.48, contact: 'sweep' }),
      mkHit(2, { name: 'Prism Guard Backhand', anim: { kind: 'clip', clip: 'flatBackhand' }, windup: 0.095, active: 0.12, recovery: 0.21, chain: 0.25, damage: 34, poise: 25, reach: 0.65, lunge: 0.50, contact: 'sweep' }),
      mkHit(3, { name: 'Faceted Rising Shear', anim: { kind: 'clip', clip: 'risingSlash', hop: 0.12 }, windup: 0.11, active: 0.13, recovery: 0.22, chain: 0.26, damage: 38, poise: 28, reach: 0.68, lunge: 0.54, contact: 'sweep' }),
      mkHit(4, { name: 'Crystal Lance Finisher', special: 'wave', anim: { kind: 'clip', clip: 'straightThrust' }, windup: 0.16, active: 0.14, recovery: 0.32, chain: 0.36, damage: 50, poise: 38, reach: 0.80, lunge: 0.78, heavy: true, contact: 'thrust' }),
    ],
    heavy: { kind: 'heavy', name: 'Prism Breaker Lunge', special: 'wave', anim: { kind: 'clip', clip: 'lunge', turn: 0.18 }, windup: 0.175, active: 0.14, recovery: 0.34, chain: 0.37, damage: 55, poise: 42, reach: 0.82, lunge: 0.90, dash: 6.4, heavy: true, contact: 'thrust' },
    cleave: { kind: 'heavy', name: 'Aegis Crystal Sunder', special: 'wave', anim: { kind: 'clip', clip: 'heavyCrush', hop: 0.20 }, windup: 0.20, active: 0.15, recovery: 0.38, chain: 0.40, damage: 52, damageMax: 98, poise: 40, poiseMax: 76, reach: 0.78, lunge: 0.60, travel: 3.6, travelMax: 6.6, dash: 6.6, heavy: true, contact: 'sweep' },
    sprint: mkHit(1, { name: 'Crystal Vault Thrust', anim: { kind: 'clip', clip: 'lunge' }, windup: 0.085, active: 0.12, recovery: 0.20, chain: 0.25, damage: 35, poise: 27, reach: 0.74, lunge: 0.92, contact: 'thrust' }),
    roll: mkHit(1, { name: 'Evade Prism Snap', anim: { kind: 'clip', clip: 'risingBackhand' }, windup: 0.082, active: 0.11, recovery: 0.19, chain: 0.23, damage: 30, poise: 21, reach: 0.61, lunge: 0.54, contact: 'sweep' }),
  }),

  katanaV1Base: Object.freeze({
    light: [
      mkHit(1, { name: 'Red Edge Iai Cut', anim: { kind: 'clip', clip: 'drawCut' }, windup: 0.088, active: 0.11, recovery: 0.19, chain: 0.23, damage: 30, poise: 20, reach: 0.68, lunge: 0.56, contact: 'sweep' }),
      mkHit(2, { name: 'Scarlet Reverse Sweep', anim: { kind: 'clip', clip: 'flatBackhand' }, windup: 0.084, active: 0.11, recovery: 0.19, chain: 0.23, damage: 33, poise: 22, reach: 0.70, lunge: 0.52, contact: 'sweep' }),
      mkHit(3, { name: 'Diagonal Gale Rise', anim: { kind: 'clip', clip: 'risingSlash' }, windup: 0.095, active: 0.12, recovery: 0.21, chain: 0.25, damage: 37, poise: 26, reach: 0.72, lunge: 0.58, contact: 'sweep' }),
      mkHit(4, { name: 'Katana V1 Crimson Rend', special: 'wave', anim: { kind: 'clip', clip: 'fallingBackhand', hop: 0.14 }, windup: 0.15, active: 0.13, recovery: 0.30, chain: 0.34, damage: 49, poise: 36, reach: 0.78, lunge: 0.72, heavy: true, contact: 'sweep' }),
    ],
    heavy: { kind: 'heavy', name: 'Katana V1 Deep Draw', special: 'wave', anim: { kind: 'clip', clip: 'drawCut', turn: 0.20 }, windup: 0.17, active: 0.13, recovery: 0.32, chain: 0.36, damage: 56, poise: 40, reach: 0.80, lunge: 0.86, dash: 6.4, heavy: true, contact: 'sweep' },
    cleave: { kind: 'heavy', name: 'Charged Ember Sever', special: 'wave', anim: { kind: 'clip', clip: 'heavyCrush', hop: 0.18 }, windup: 0.20, active: 0.15, recovery: 0.36, chain: 0.38, damage: 54, damageMax: 102, poise: 40, poiseMax: 74, reach: 0.84, lunge: 0.64, travel: 3.8, travelMax: 7.0, dash: 7.0, heavy: true, contact: 'sweep' },
    sprint: mkHit(1, { name: 'Running Katana Flash', anim: { kind: 'clip', clip: 'saberFlick' }, windup: 0.08, active: 0.12, recovery: 0.19, chain: 0.24, damage: 34, poise: 24, reach: 0.74, lunge: 0.90, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Counter Rise Katana', anim: { kind: 'clip', clip: 'risingBackhand' }, windup: 0.08, active: 0.11, recovery: 0.18, chain: 0.22, damage: 31, poise: 21, reach: 0.64, lunge: 0.56, contact: 'sweep' }),
  }),

  samuraiV1Set: Object.freeze({
    light: [
      mkHit(1, { name: 'Samurai V1 Diagonal Iai', special: 'samuraiV1Slash', anim: { kind: 'clip', clip: 'drawCut' }, windup: 0.075, active: 0.10, recovery: 0.17, chain: 0.21, damage: 34, poise: 24, reach: 0.74, lunge: 0.62, contact: 'sweep' }),
      mkHit(2, { name: 'Samurai V1 Reverse Horizon', special: 'samuraiV1Slash', anim: { kind: 'clip', clip: 'flatBackhand' }, windup: 0.072, active: 0.10, recovery: 0.17, chain: 0.21, damage: 38, poise: 26, reach: 0.76, lunge: 0.58, contact: 'sweep' }),
      mkHit(3, { name: 'Samurai V1 Advancing Strike', special: 'samuraiV1Slash', anim: { kind: 'clip', clip: 'risingSlash', hop: 0.12 }, windup: 0.082, active: 0.12, recovery: 0.19, chain: 0.23, damage: 42, poise: 30, reach: 0.80, lunge: 0.68, contact: 'sweep' }),
      mkHit(4, { name: 'Samurai V1 Finishing Sever', special: 'crimson_horizon', anim: { kind: 'clip', clip: 'fallingBackhand', hop: 0.16 }, windup: 0.14, active: 0.13, recovery: 0.28, chain: 0.32, damage: 56, poise: 42, reach: 0.86, lunge: 0.82, heavy: true, contact: 'sweep' }),
    ],
    heavy: { kind: 'heavy', name: 'Crimson Charged Strike', special: 'crimson_horizon', anim: { kind: 'clip', clip: 'drawCut', turn: 0.24 }, windup: 0.16, active: 0.13, recovery: 0.30, chain: 0.34, damage: 64, poise: 48, reach: 0.88, lunge: 0.96, dash: 7.2, heavy: true, contact: 'sweep' },
    cleave: { kind: 'heavy', name: 'Blood Moon Charged Cut', special: 'blood_moon_severance', anim: { kind: 'clip', clip: 'heavyCrush', hop: 0.22 }, windup: 0.19, active: 0.15, recovery: 0.34, chain: 0.36, damage: 62, damageMax: 118, poise: 46, poiseMax: 84, reach: 0.92, lunge: 0.72, travel: 4.2, travelMax: 7.6, dash: 7.6, heavy: true, contact: 'sweep' },
    sprint: mkHit(1, { name: 'Phantom Dash Slash', special: 'samuraiV1Slash', anim: { kind: 'clip', clip: 'lunge' }, windup: 0.072, active: 0.12, recovery: 0.18, chain: 0.22, damage: 40, poise: 28, reach: 0.82, lunge: 0.98, contact: 'thrust' }),
    roll: mkHit(1, { name: 'Iai Counter Rising Cut', special: 'samuraiV1Slash', anim: { kind: 'clip', clip: 'risingSlash' }, windup: 0.070, active: 0.10, recovery: 0.17, chain: 0.20, damage: 36, poise: 24, reach: 0.72, lunge: 0.64, contact: 'sweep' }),
  }),

  ...GRAND_MOVESETS,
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
export function resolveWeaponMoveset(stats, player = null) {
  if (!stats) return null;
  const st = stats.style ?? stats.category;
  if (!st || st === 'sword') return null;
  if (st === 'katanaV1Base' && player && isSamuraiV1Active(player)) {
    return WEAPON_MOVESETS.samuraiV1Set;
  }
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
  purpleGreatsword: { color: [1.55, 0.48, 2.75], end: [0.52, 0.12, 1.15], glyphs: '^#*+', count: 14, lift: 0.65 },
  scythe: { color: [1.45, 0.55, 2.65], end: [0.48, 0.14, 1.05], glyphs: ')*+~', count: 13, lift: 0.85 },
  glaive: { color: [0.55, 2.05, 1.05], end: [0.16, 0.72, 0.36], glyphs: ')+*/', count: 12, lift: 0.85 },
  greataxe: { color: [0.45, 2.15, 0.92], end: [0.14, 0.68, 0.28], glyphs: '^#X+', count: 14, lift: 0.55 },
  tridentStaff: { color: [0.82, 1.65, 2.75], end: [0.25, 0.55, 1.25], glyphs: 'O*@+', count: 13, lift: 1.20 },
  bow: { color: [0.95, 1.82, 2.85], end: [0.35, 0.78, 1.45], glyphs: '>-*+', count: 10, lift: 1.25 },
});

/** Emit signature weapon-styled ASCII particle flair on every swing start (zero generic clones). */
export function spawnSwingStyleFx(fx, style, def) {
  const tp = fx?._stats?.palette?.trailPal ?? fx?._stats?.trailColor;
  const spec = SWING_STYLE_FX[style] ?? (tp ? { color: tp.core ?? tp, end: tp.end ?? [0.25, 0.35, 0.55], glyphs: fx?._stats?.caster?.glyphs ?? '*+~/', count: 12, lift: 0.88 } : null);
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
    fx.p?.combatVfx?.onImpactBlast?.(tx, ty, tz, 2.4, [2.25, 1.75, 0.45], 'lightning');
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

/** Cast any Elden Ring-inspired Spell (`fireball`, `catchFlame`, `blackflame`, `glintstoneComet`, `carianSlicer`, `rockSling`, `starsOfRuin`, `ranniDarkMoon`, `cometAzur`, `lightningSpear`, `ancientLightning`, `bloodboon`, `lorettaBow`, `dragonfire`). */
export function castElderSpell(fx, spellId, charge = 0, atk = null) {
  const sp = ELDER_SPELLS[spellId];
  if (!sp || spellId === 'auto') return false;
  const p = fx.p;
  const g = p?.game;
  const S = fx._stats;
  if (!p || !g) return false;

  const dr = g.dragon;
  const yaw = p._aimYaw?.(p.yaw) ?? p.yaw;
  const sx = p.position.x + Math.sin(yaw) * 0.65;
  const sz = p.position.z + Math.cos(yaw) * 0.65;
  const sy = (p.mounted ? 2.05 : 1.24);
  const crit = !!atk?.crit || p.critTimer > 0;
  const isFaith = S?.category === 'faith';
  const mult = (S?.spellDmgMult ?? 1) * (isFaith ? (p.progMod?.faithMult ?? 1) : (p.progMod?.spellMult ?? 1)) * (1 + charge * 0.45);
  const dmg = Math.round((sp.damage ?? 36) * mult * (crit ? 1.3 : 1));
  const poise = Math.round((sp.poise ?? 24) * (1 + charge * 0.3));

  let aimY = sy;
  let aimX = sx + Math.sin(yaw) * 5.0;
  let aimZ = sz + Math.cos(yaw) * 5.0;
  let bestTarget = null;
  if (dr && (typeof dr.isTargetable !== 'function' || dr.isTargetable()) && dr.state !== 'dead' && dr.mode !== 'dead' && Array.isArray(dr.hurtSpheres) && dr.hurtSpheres.length) {
    const pt = fx._nearestAimPoint?.(dr.hurtSpheres, sx, sz);
    if (pt) {
      aimX = pt.x; aimY = pt.y; aimZ = pt.z;
      bestTarget = pt;
    }
  }

  const col = sp.color ?? [2.45, 0.95, 0.25];
  const colEnd = sp.colorEnd ?? [col[0] * 0.35, col[1] * 0.25, col[2] * 0.25];
  const glyphs = sp.glyphs ?? '*#@~';
  p.combatVfx?.onSpellCast?.(spellId, sx, sy, sz, aimX, aimY, aimZ, col, sp);

  if (sp.mode === 'arcBurst') {
    const count = sp.count ?? 1;
    const spr = sp.spread ?? 0;
    for (let i = 0; i < count; i++) {
      const ang = count === 1 ? yaw : yaw + ((i / (count - 1)) - 0.5) * spr;
      fx._spawnBolt({
        x: sx, y: sy + 0.12, z: sz, aimY: aimY + 1.1, yaw: ang,
        speed: sp.speed ?? 19,
        life: 1.5,
        damage: dmg, poise, heavy: true, crit,
        splash: sp.splash ?? 1.75,
        piercing: false,
        spiritBonus: 5,
        combo: atk?.def?.combo ?? 1,
        size: count > 1 ? 0.34 : 0.46,
        glyphs,
        color: col,
        colorEnd: colEnd,
        gravity: sp.gravity ?? 13.5,
        vyAdd: sp.vyAdd ?? 4.8,
        explodeColor: col,
        spawnZone: sp.zone ?? 'firePool',
        kind: 'spell',
      });
    }
    g.lights?.add?.({ x: sx, y: sy, z: sz, color: [col[0] * 0.45, col[1] * 0.45, col[2] * 0.45], intensity: 2.3, radius: 6.0, life: 0.26, fade: 0.18 });
    return true;
  }

  if (sp.mode === 'coneBurst') {
    const rad = (sp.radius ?? 3.4) * (1 + (p.progMod?.splashBonus ?? 0));
    const cx = p.position.x + Math.sin(yaw) * (rad * 0.72);
    const cz = p.position.z + Math.cos(yaw) * (rad * 0.72);
    spawnNovaBurst(fx, cx, p.position.y + 0.45, cz, col, rad, glyphs);
    p.combatVfx?.onImpactBlast?.(cx, p.position.y + 0.35, cz, rad, col, sp.zone ?? spellId);
    fx._abilityZones = fx._abilityZones ?? [];
    fx._abilityZones.push({
      kind: sp.zone ?? 'firePool',
      x: cx, y: p.position.y + 0.35, z: cz,
      radius: rad * 0.82,
      life: 2.8,
      tickRate: 0.45,
      acc: 0.35,
      damage: Math.max(8, Math.round(dmg * 0.32)),
      color: col,
      colorEnd: colEnd,
      glyphs,
    });
    if (dr && typeof dr.isTargetable === 'function' && dr.isTargetable()) {
      for (const t of collectRadiusTargets(dr, cx, cz, rad)) {
        const dealt = dr.takeHit({
          damage: dmg, part: t.sphere.part || 'body', mob: t.mob,
          point: { x: t.sphere.x, y: t.sphere.y, z: t.sphere.z },
          dir: { x: Math.sin(yaw), z: Math.cos(yaw) },
          poise, heavy: true, crit, kind: 'spell', swing: false,
        });
        if (dealt > 0) g.events?.emit?.('player:hitDragon', { damage: dealt, part: t.sphere.part || 'body', point: { x: t.sphere.x, y: t.sphere.y, z: t.sphere.z }, heavy: true, crit, kind: 'spell', guarded: false, combo: atk?.def?.combo ?? 1, weight: null, shards: false });
      }
    }
    return true;
  }

  if (sp.mode === 'bladeWave' || sp.mode === 'bolt' || sp.mode === 'moonOrb') {
    fx._spawnBolt({
      x: sx, y: sy, z: sz, aimY, yaw,
      speed: sp.speed ?? 24,
      life: sp.mode === 'moonOrb' ? 2.4 : (sp.range ?? 20) / (sp.speed ?? 24),
      damage: dmg, poise, heavy: sp.mode !== 'bolt', crit,
      splash: sp.splash ?? 1.25,
      piercing: sp.piercing !== false && sp.mode !== 'moonOrb',
      spiritBonus: 5,
      combo: atk?.def?.combo ?? 1,
      size: sp.size ?? 0.46,
      glyphs,
      color: col,
      colorEnd: colEnd,
      homing: sp.homing ?? 0,
      explodeColor: sp.mode === 'moonOrb' ? col : null,
      kind: 'spell',
    });
    return true;
  }

  if (sp.mode === 'boulderFan' || sp.mode === 'homingFan') {
    const count = sp.count ?? 3;
    const spr = sp.spread ?? 0.34;
    for (let i = 0; i < count; i++) {
      const f = count === 1 ? 0.5 : i / (count - 1);
      const ang = yaw + (f - 0.5) * spr;
      const sideX = Math.cos(yaw) * (f - 0.5) * (sp.mode === 'boulderFan' ? 1.15 : 0.45);
      const sideZ = -Math.sin(yaw) * (f - 0.5) * (sp.mode === 'boulderFan' ? 1.15 : 0.45);
      fx._spawnBolt({
        x: sx + sideX,
        y: sy + (sp.mode === 'boulderFan' ? 0.55 : 0.2),
        z: sz + sideZ,
        aimY, yaw: ang,
        speed: sp.speed ?? 22,
        life: 1.8,
        damage: dmg, poise, heavy: sp.mode === 'boulderFan', crit,
        splash: sp.splash ?? 0.75,
        piercing: false,
        spiritBonus: 4,
        combo: atk?.def?.combo ?? 1,
        size: sp.size ?? 0.36,
        glyphs,
        color: col,
        colorEnd: colEnd,
        gravity: sp.gravity ?? 0,
        vyAdd: sp.vyAdd ?? 0,
        homing: sp.homing ?? 0,
        kind: 'spell',
      });
    }
    return true;
  }

  if (sp.mode === 'azurRay') {
    const n = sp.count ?? 5;
    for (let i = 0; i < n; i++) {
      fx._spawnBolt({
        x: sx + Math.sin(yaw) * (i * 0.75),
        y: sy,
        z: sz + Math.cos(yaw) * (i * 0.75),
        aimY, yaw,
        speed: sp.speed ?? 36,
        life: 0.72,
        damage: dmg, poise, heavy: true, crit,
        splash: sp.splash ?? 1.05,
        piercing: true,
        spiritBonus: 4,
        combo: atk?.def?.combo ?? 1,
        size: sp.size ?? 0.50,
        glyphs,
        color: col,
        colorEnd: colEnd,
        kind: 'spell',
      });
    }
    g.lights?.add?.({ x: sx, y: sy, z: sz, color: [0.35, 0.95, 1.45], intensity: 2.8, radius: 7.5, life: 0.32, fade: 0.22 });
    return true;
  }

  if (sp.mode === 'skyStorm' || sp.mode === 'skyRain') {
    const isRain = sp.mode === 'skyRain';
    const n = isRain ? (sp.count ?? 6) : (sp.strikes ?? 4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rad = i === 0 ? 0 : (isRain ? 1.4 : 1.8);
      const tx = aimX + Math.cos(a) * rad;
      const tz = aimZ + Math.sin(a) * rad;
      if (isRain) {
        fx._spawnBolt({
          x: tx, y: aimY + 7.5 + (i % 2) * 1.4, z: tz,
          aimY: aimY - 0.5, yaw,
          speed: 24, life: 0.55,
          damage: dmg, poise, heavy: true, crit,
          splash: 0.85, piercing: false, spiritBonus: 3,
          combo: atk?.def?.combo ?? 1, size: 0.34, glyphs, color: col, colorEnd: colEnd,
          gravity: 16, vyAdd: -12, kind: 'spell',
        });
      } else {
        castHonedSkyBolt(fx, tx - Math.sin(yaw) * 4.5, tz - Math.cos(yaw) * 4.5, aimY, S, mult, crit, { damage: dmg, poise, combo: i + 1 });
      }
    }
    return true;
  }

  return false;
}

/** Trigger signature weapon special effects (Toxic Cloud, Bloodflame/Moonveil/Vacuum Waves, Earthshatter, Honed Bolt, Wrath of Gold, & Elden Ring Spells). */
export function triggerWeaponAbility(fx, def, charge = 0, atk = null) {
  const p = fx.p;
  const g = p?.game;
  const S = fx._stats;
  if (!p || !g || !S) return;

  // Resolve memorized Elden Ring spell override (when casting with Wand/Staff/Seal) OR signature move spell
  const isCaster = !!(S.caster || S.category === 'mage' || S.category === 'faith');
  const activeSpell = fx.activeSpell && fx.activeSpell !== 'auto' ? fx.activeSpell : null;
  const moveSpell = def?.spell || def?.special;
  const spellToCast = (isCaster && activeSpell && ELDER_SPELLS[activeSpell])
    ? activeSpell
    : (ELDER_SPELLS[moveSpell] && moveSpell !== 'auto' ? moveSpell : null);

  if (spellToCast && castElderSpell(fx, spellToCast, charge, atk)) {
    return;
  }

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
    p.combatVfx?.onImpactBlast?.(cx, basePos.y + 0.15, cz, rad, col, aoe.kind);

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
    p.combatVfx?.onImpactBlast?.(aheadX, basePos.y + 0.35, aheadZ, 2.4, [0.35, 1.55, 0.55], 'poisonCloud');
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
    if (add?.spawn && waRnd() < Math.min(1, dt * 16)) {
      const a = waRnd() * Math.PI * 2;
      const r = waRnd() * z.radius * 0.88;
      const isPoison = z.kind === 'poisonCloud';
      const defaultCol = isPoison ? [0.35, 1.55, 0.55] : z.kind === 'blackflamePool' ? [2.15, 2.05, 2.45] : z.kind === 'bloodPool' ? [2.25, 0.28, 0.30] : [2.55, 0.92, 0.22];
      const defaultEnd = isPoison ? [0.12, 0.65, 0.22] : z.kind === 'blackflamePool' ? [0.32, 0.16, 0.48] : z.kind === 'bloodPool' ? [0.65, 0.04, 0.08] : [0.95, 0.18, 0.04];
      const glyphs = z.glyphs ?? (isPoison ? '~*·+' : '^#*@');
      add.spawn({
        x: z.x + Math.cos(a) * r,
        y: z.y + (waRnd() - 0.35) * 0.7,
        z: z.z + Math.sin(a) * r,
        vx: (waRnd() - 0.5) * 0.6,
        vy: 0.45 + waRnd() * 0.65,
        vz: (waRnd() - 0.5) * 0.6,
        life: 0.42,
        size: 0.28,
        sizeEnd: 0.10,
        glyph: glyphs[Math.floor(waRnd() * glyphs.length)],
        color: z.color ?? defaultCol,
        colorEnd: z.colorEnd ?? defaultEnd,
        alpha: 0.82,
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
