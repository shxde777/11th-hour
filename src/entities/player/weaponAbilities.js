// Per-Weapon Combat Styles, Movesets & Active Special Abilities
// (Venom Miasma Cloud, Crimson Bloodflame Wave, Moonveil / Iai Air-Wave, Moonlight Lance Gust,
//  Glintstone Phalanx Salvo, Earthshatter Slam Nova, Golden Lightning Spear & Wrath of Gold).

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

/**
 * Per-category combat movesets (return null for 'sword' base weapons so default LIGHT/HEAVY/CLEAVE remain exact).
 */
export const CATEGORY_MOVESETS = Object.freeze({
  greatsword: Object.freeze({
    light: [
      mkHit(1, { name: 'Colossus Cleave', anim: { kind: 'clip', clip: 'gsCleave' }, windup: 0.22, active: 0.16, recovery: 0.34, chain: 0.42, damage: 46, poise: 34, reach: 0.72, lunge: 0.48, heavy: true, contact: 'sweep' }),
      mkHit(2, { name: 'Upward Great Slash', anim: { kind: 'clip', clip: 'gsRise' }, windup: 0.20, active: 0.16, recovery: 0.32, chain: 0.42, damage: 50, poise: 38, reach: 0.76, lunge: 0.46, heavy: true, contact: 'sweep' }),
      mkHit(3, { name: 'Colossal Horizon', anim: { kind: 'clip', clip: 'gsSweep' }, windup: 0.22, active: 0.18, recovery: 0.36, chain: 0.45, damage: 56, poise: 44, reach: 0.85, lunge: 0.56, heavy: true, contact: 'sweep' }),
      mkHit(4, { name: 'Earthshatter Guillotine', kind: 'slam', special: 'earthshatter', anim: { kind: 'clip', clip: 'gsOverhead', hop: 0.22 }, windup: 0.34, active: 0.16, recovery: 0.50, chain: 0.52, damage: 74, poise: 58, reach: 0.90, lunge: 0.72, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy',
      name: 'Lion Claw Earthshatter',
      special: 'earthshatter',
      anim: { kind: 'clip', clip: 'gsOverhead', hop: 0.34, tuck: 1.1 },
      windup: 0.36,
      active: 0.18,
      recovery: 0.52,
      chain: 0.50,
      damage: 82,
      poise: 66,
      reach: 0.95,
      lunge: 0.85,
      dash: 4.5,
      heavy: true,
      bite: 1.35,
      contact: 'sweep',
    },
    cleave: {
      kind: 'heavy',
      name: 'Charged Earthshatter',
      special: 'earthshatter',
      anim: { kind: 'clip', clip: 'gsOverhead', hop: 0.28 },
      windup: 0.32,
      active: 0.18,
      recovery: 0.52,
      chain: 0.50,
      damage: 64,
      damageMax: 120,
      poise: 46,
      poiseMax: 90,
      reach: 1.05,
      lunge: 0.6,
      travel: 3.4,
      travelMax: 6.2,
      dash: 6.0,
      heavy: true,
      contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Charging Great Sweep', anim: { kind: 'clip', clip: 'gsCleave' }, windup: 0.16, active: 0.17, recovery: 0.34, chain: 0.38, damage: 52, poise: 40, reach: 0.82, lunge: 0.85, heavy: true, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Crouch Poke', anim: { kind: 'clip', clip: 'lunge' }, windup: 0.11, active: 0.13, recovery: 0.26, chain: 0.32, damage: 42, poise: 30, reach: 0.85, lunge: 0.58, contact: 'thrust' }),
  }),

  spear: Object.freeze({
    light: [
      mkHit(1, { name: 'Vanguard Spear Thrust', anim: { kind: 'clip', clip: 'spearJab' }, windup: 0.10, active: 0.13, recovery: 0.22, chain: 0.26, damage: 28, poise: 20, reach: 0.85, lunge: 0.55, contact: 'thrust' }),
      mkHit(2, { name: 'Twin Pike Snap', anim: { kind: 'clip', clip: 'spearHighJab' }, windup: 0.09, active: 0.12, recovery: 0.22, chain: 0.26, damage: 30, poise: 22, reach: 0.90, lunge: 0.50, contact: 'thrust' }),
      mkHit(3, { name: 'Reaping Haft Sweep', anim: { kind: 'clip', clip: 'spearSweep' }, windup: 0.12, active: 0.14, recovery: 0.25, chain: 0.30, damage: 34, poise: 26, reach: 0.82, lunge: 0.42, contact: 'sweep' }),
      mkHit(4, { name: 'Moonlight Skewer', special: 'wave', anim: { kind: 'clip', clip: 'spearCharge' }, windup: 0.16, active: 0.14, recovery: 0.32, chain: 0.38, damage: 44, poise: 34, reach: 1.05, lunge: 0.92, heavy: true, contact: 'thrust' }),
    ],
    heavy: {
      kind: 'heavy',
      name: 'Moonlight Piercing Gust',
      special: 'wave',
      anim: { kind: 'clip', clip: 'spearCharge' },
      windup: 0.22,
      active: 0.15,
      recovery: 0.38,
      chain: 0.42,
      damage: 54,
      poise: 42,
      reach: 1.12,
      lunge: 1.15,
      dash: 6.2,
      heavy: true,
      bite: 1.2,
      contact: 'thrust',
    },
    cleave: {
      kind: 'heavy',
      name: 'Repeating Impale',
      special: 'wave',
      anim: { kind: 'clip', clip: 'spearCharge' },
      windup: 0.24,
      active: 0.16,
      recovery: 0.42,
      chain: 0.46,
      damage: 48,
      damageMax: 92,
      poise: 36,
      poiseMax: 72,
      reach: 1.18,
      lunge: 0.8,
      travel: 4.0,
      travelMax: 7.4,
      dash: 7.0,
      heavy: true,
      contact: 'thrust',
    },
    sprint: mkHit(1, { name: 'Running Pike Lance', anim: { kind: 'clip', clip: 'spearCharge' }, windup: 0.10, active: 0.15, recovery: 0.26, chain: 0.32, damage: 38, poise: 28, reach: 1.02, lunge: 1.05, contact: 'thrust' }),
    roll: mkHit(1, { name: 'Low Pike Jab', anim: { kind: 'clip', clip: 'spearJab' }, windup: 0.08, active: 0.12, recovery: 0.20, chain: 0.25, damage: 29, poise: 20, reach: 0.88, lunge: 0.62, contact: 'thrust' }),
  }),

  dual: Object.freeze({
    light: [
      mkHit(1, { name: 'Shadowfang Right', anim: { kind: 'clip', clip: 'dualCrossR' }, windup: 0.06, active: 0.10, recovery: 0.14, chain: 0.18, damage: 22, poise: 13, reach: 0.25, lunge: 0.46, contact: 'sweep' }),
      mkHit(2, { name: 'Offhand Riposte Slice', offhandStrike: true, anim: { kind: 'clip', clip: 'dualOffhandL' }, windup: 0.06, active: 0.10, recovery: 0.14, chain: 0.18, damage: 24, poise: 14, reach: 0.28, lunge: 0.44, contact: 'sweep' }),
      mkHit(3, { name: 'Whirling Twin Fang', offhandStrike: true, anim: { kind: 'clip', clip: 'whirl', spin: -1, spinFeet: 'hop' }, windup: 0.08, active: 0.13, recovery: 0.18, chain: 0.22, damage: 28, poise: 18, reach: 0.32, lunge: 0.48, contact: 'sweep' }),
      mkHit(4, { name: 'Twin X-Rending Finish', offhandStrike: true, special: 'flurryCross', anim: { kind: 'clip', clip: 'dualXCut', turn: -0.25 }, windup: 0.12, active: 0.13, recovery: 0.24, chain: 0.28, damage: 38, poise: 26, reach: 0.36, lunge: 0.68, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy',
      name: 'Bloodhound X-Cleave',
      offhandStrike: true,
      special: 'flurryCross',
      anim: { kind: 'clip', clip: 'dualXCut', hop: 0.18 },
      windup: 0.15,
      active: 0.14,
      recovery: 0.28,
      chain: 0.34,
      damage: 46,
      poise: 32,
      reach: 0.42,
      lunge: 0.85,
      dash: 6.4,
      heavy: true,
      contact: 'sweep',
    },
    cleave: {
      kind: 'heavy',
      name: 'Charged Twin Tempest',
      offhandStrike: true,
      special: 'flurryCross',
      anim: { kind: 'clip', clip: 'dualXCut', hop: 0.22 },
      windup: 0.18,
      active: 0.15,
      recovery: 0.32,
      chain: 0.36,
      damage: 42,
      damageMax: 84,
      poise: 28,
      poiseMax: 58,
      reach: 0.55,
      lunge: 0.65,
      travel: 4.0,
      travelMax: 7.0,
      dash: 7.2,
      heavy: true,
      contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Leaping Twin Rake', offhandStrike: true, anim: { kind: 'clip', clip: 'dualXCut' }, windup: 0.08, active: 0.13, recovery: 0.18, chain: 0.24, damage: 30, poise: 20, reach: 0.40, lunge: 0.90, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Step-In Viper Cut', anim: { kind: 'clip', clip: 'dualCrossR' }, windup: 0.06, active: 0.11, recovery: 0.16, chain: 0.20, damage: 24, poise: 15, reach: 0.32, lunge: 0.55, contact: 'sweep' }),
  }),

  katana: Object.freeze({
    light: [
      mkHit(1, { name: 'Iai Unsheathe Draw', anim: { kind: 'clip', clip: 'iaiDraw', turn: 0.25 }, windup: 0.08, active: 0.10, recovery: 0.20, chain: 0.24, damage: 31, poise: 20, reach: 0.58, lunge: 0.52, contact: 'sweep' }),
      mkHit(2, { name: 'Swallow Return', anim: { kind: 'clip', clip: 'risingBackhand' }, windup: 0.08, active: 0.10, recovery: 0.20, chain: 0.24, damage: 33, poise: 22, reach: 0.58, lunge: 0.48, contact: 'sweep' }),
      mkHit(3, { name: 'Autumn Odachi Sweep', anim: { kind: 'clip', clip: 'odachiSweep', turn: -0.35 }, windup: 0.10, active: 0.12, recovery: 0.24, chain: 0.28, damage: 38, poise: 26, reach: 0.66, lunge: 0.52, contact: 'sweep' }),
      mkHit(4, { name: 'Piercing Cloud Thrust', anim: { kind: 'clip', clip: 'lunge' }, windup: 0.09, active: 0.10, recovery: 0.24, chain: 0.28, damage: 40, poise: 28, reach: 0.72, lunge: 0.64, contact: 'thrust' }),
      mkHit(5, { name: 'Transient Moon Slash', special: 'wave', anim: { kind: 'clip', clip: 'heavyCrush' }, windup: 0.20, active: 0.13, recovery: 0.38, chain: 0.36, damage: 52, poise: 38, reach: 0.75, lunge: 0.68, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy',
      name: 'Moonveil Transient Wave',
      special: 'wave',
      anim: { kind: 'clip', clip: 'iaiDraw', turn: 0.22 },
      windup: 0.18,
      active: 0.13,
      recovery: 0.36,
      chain: 0.38,
      damage: 58,
      poise: 44,
      reach: 0.78,
      lunge: 0.88,
      dash: 6.2,
      heavy: true,
      bite: 1.15,
      contact: 'sweep',
    },
    cleave: {
      kind: 'heavy',
      name: 'Unsheathe Sever',
      special: 'wave',
      anim: { kind: 'clip', clip: 'heavyCrush' },
      windup: 0.20,
      active: 0.13,
      recovery: 0.40,
      chain: 0.42,
      damage: 50,
      damageMax: 98,
      poise: 38,
      poiseMax: 74,
      reach: 0.82,
      lunge: 0.6,
      travel: 3.8,
      travelMax: 6.8,
      dash: 7.0,
      heavy: true,
      contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Gale Step Draw', anim: { kind: 'clip', clip: 'iaiDraw' }, windup: 0.08, active: 0.11, recovery: 0.22, chain: 0.26, damage: 36, poise: 24, reach: 0.68, lunge: 0.88, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Rising Edge Cut', anim: { kind: 'clip', clip: 'risingSlash' }, windup: 0.08, active: 0.11, recovery: 0.20, chain: 0.24, damage: 32, poise: 22, reach: 0.60, lunge: 0.56, contact: 'sweep' }),
  }),

  mage: Object.freeze({
    light: [
      mkHit(1, { name: 'Glintstone Pebble', spell: 'bolt', anim: { kind: 'clip', clip: 'castBolt' }, windup: 0.10, active: 0.12, recovery: 0.20, chain: 0.24, damage: 18, poise: 12, reach: 0.2, lunge: 0.2, contact: 'sweep' }),
      mkHit(2, { name: 'Arcane Sweep', spell: 'bolt', anim: { kind: 'clip', clip: 'castArc' }, windup: 0.10, active: 0.12, recovery: 0.20, chain: 0.24, damage: 20, poise: 14, reach: 0.25, lunge: 0.2, contact: 'sweep' }),
      mkHit(3, { name: 'Comet Shard', spell: 'bolt', anim: { kind: 'clip', clip: 'castBolt' }, windup: 0.11, active: 0.12, recovery: 0.22, chain: 0.26, damage: 22, poise: 16, reach: 0.2, lunge: 0.2, contact: 'sweep' }),
      mkHit(4, { name: 'Carian Phalanx Salvo', spell: 'salvo', special: 'salvo', anim: { kind: 'clip', clip: 'castSlam' }, windup: 0.18, active: 0.14, recovery: 0.34, chain: 0.34, damage: 30, poise: 24, reach: 0.3, lunge: 0.25, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy',
      name: 'Stars of Ruin / Meteor Nova',
      spell: 'heavyCast',
      special: 'heavyCast',
      anim: { kind: 'clip', clip: 'castSlam', hop: 0.15 },
      windup: 0.24,
      active: 0.15,
      recovery: 0.38,
      chain: 0.40,
      damage: 36,
      poise: 30,
      reach: 0.4,
      lunge: 0.25,
      dash: 2.0,
      heavy: true,
      contact: 'sweep',
    },
    cleave: {
      kind: 'heavy',
      name: 'Full Moon Release',
      spell: 'heavyCast',
      special: 'heavyCast',
      anim: { kind: 'clip', clip: 'castSlam', hop: 0.2 },
      windup: 0.26,
      active: 0.15,
      recovery: 0.40,
      chain: 0.42,
      damage: 38,
      damageMax: 72,
      poise: 32,
      poiseMax: 60,
      reach: 0.4,
      lunge: 0.25,
      travel: 1.5,
      travelMax: 2.8,
      dash: 3.0,
      heavy: true,
      contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Swift Glintstone Shard', spell: 'bolt', anim: { kind: 'clip', clip: 'castBolt' }, windup: 0.08, active: 0.12, recovery: 0.18, chain: 0.22, damage: 20, poise: 14, reach: 0.2, lunge: 0.3, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Carian Snap Bolt', spell: 'bolt', anim: { kind: 'clip', clip: 'castArc' }, windup: 0.08, active: 0.11, recovery: 0.18, chain: 0.22, damage: 20, poise: 14, reach: 0.2, lunge: 0.25, contact: 'sweep' }),
  }),

  faith: Object.freeze({
    light: [
      mkHit(1, { name: 'Lightning Spear', spell: 'bolt', anim: { kind: 'clip', clip: 'castBolt' }, windup: 0.10, active: 0.12, recovery: 0.20, chain: 0.24, damage: 22, poise: 18, reach: 0.25, lunge: 0.25, contact: 'sweep' }),
      mkHit(2, { name: 'Discus of Light', spell: 'bolt', anim: { kind: 'clip', clip: 'castArc' }, windup: 0.10, active: 0.12, recovery: 0.20, chain: 0.24, damage: 24, poise: 20, reach: 0.25, lunge: 0.25, contact: 'sweep' }),
      mkHit(3, { name: 'Honed Bolt', spell: 'bolt', anim: { kind: 'clip', clip: 'castBolt' }, windup: 0.11, active: 0.12, recovery: 0.22, chain: 0.26, damage: 26, poise: 22, reach: 0.25, lunge: 0.25, contact: 'sweep' }),
      mkHit(4, { name: 'Wrath of Gold', special: 'wrath', anim: { kind: 'clip', clip: 'castSlam', hop: 0.18 }, windup: 0.20, active: 0.15, recovery: 0.36, chain: 0.36, damage: 34, poise: 34, reach: 0.5, lunge: 0.3, heavy: true, contact: 'sweep' }),
    ],
    heavy: {
      kind: 'heavy',
      name: 'Wrath of Gold',
      special: 'wrath',
      anim: { kind: 'clip', clip: 'castSlam', hop: 0.22 },
      windup: 0.24,
      active: 0.16,
      recovery: 0.38,
      chain: 0.40,
      damage: 42,
      poise: 42,
      reach: 0.55,
      lunge: 0.3,
      dash: 2.0,
      heavy: true,
      contact: 'sweep',
    },
    cleave: {
      kind: 'heavy',
      name: 'Golden Order Pulse',
      special: 'wrath',
      anim: { kind: 'clip', clip: 'castSlam', hop: 0.26 },
      windup: 0.26,
      active: 0.16,
      recovery: 0.42,
      chain: 0.42,
      damage: 46,
      damageMax: 84,
      poise: 40,
      poiseMax: 78,
      reach: 0.55,
      lunge: 0.3,
      travel: 1.6,
      travelMax: 3.0,
      dash: 3.0,
      heavy: true,
      contact: 'sweep',
    },
    sprint: mkHit(1, { name: 'Swift Lightning Spear', spell: 'bolt', anim: { kind: 'clip', clip: 'castBolt' }, windup: 0.08, active: 0.12, recovery: 0.18, chain: 0.22, damage: 24, poise: 18, reach: 0.25, lunge: 0.3, contact: 'sweep' }),
    roll: mkHit(1, { name: 'Snap Incantation', spell: 'bolt', anim: { kind: 'clip', clip: 'castArc' }, windup: 0.08, active: 0.11, recovery: 0.18, chain: 0.22, damage: 22, poise: 18, reach: 0.25, lunge: 0.25, contact: 'sweep' }),
  }),
});

/** Resolve per-weapon category moveset (`null` keeps classic longsword moveset unchanged). */
export function getCategoryMoveset(category) {
  if (!category || category === 'sword') return null;
  if (category === 'dagger') return CATEGORY_MOVESETS.dual;
  return CATEGORY_MOVESETS[category] ?? null;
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

/** Trigger signature weapon special effects (Toxic Cloud, Bloodflame Wave, Phalanx Salvo, Earthshatter, Wrath of Gold, Waves). */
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

  // 1. Faith Sacred Seal Light Bolt (Golden Lightning Spear)
  if (S.category === 'faith' && !isHeavyOrFinisher && S.bolt) {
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

  // 2. Faith Wrath of Gold / Greatsword Earthshatter radial shockwave
  if ((def?.special === 'wrath' || S.slamAoE) && isHeavyOrFinisher) {
    const aoe = S.slamAoE ?? { radius: 3.2, damage: 44, poise: 38, kind: 'wrath', color: [1.9, 1.45, 0.35] };
    const rad = aoe.radius * (1 + splashAdd);
    const cx = aoe.kind === 'earthshatter' ? aheadX : basePos.x + Math.sin(yaw) * 0.5;
    const cz = aoe.kind === 'earthshatter' ? aheadZ : basePos.z + Math.cos(yaw) * 0.5;
    const col = aoe.color ?? [1.8, 1.35, 0.45];
    spawnNovaBurst(fx, cx, basePos.y + 0.15, cz, col, rad, aoe.kind === 'earthshatter' ? '^#/*+' : '+*oO·');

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
          heavy: true,
          crit,
          kind: aoe.kind,
          swing: false,
        });
        if (dealt > 0) {
          g.events?.emit?.('player:hitDragon', {
            damage: dealt,
            part: t.sphere.part || 'body',
            point: { x: t.sphere.x, y: t.sphere.y, z: t.sphere.z },
            heavy: true,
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

  // 4. Blade Wave Projectiles (Katana Moonveil/Vacuum, Bloodflame Wave, Moonlight Spear Gust)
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
