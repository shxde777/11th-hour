import { clamp, lerp } from '../../core/math.js';
import { mageSynergy } from './gear/mage.js';
import {
  ELDER_SPELLS, ELDER_SPELL_IDS, resolveWeaponMoveset, castElderSpell, triggerWeaponAbility, updateWeaponAbilities, clearWeaponAbilities, spawnSwingStyleFx, spawnNovaBurst,
} from './weaponAbilities.js';

// Combat effects, status engines, and pooled ASCII spell projectiles driven by the equipped
// weapon and Mage gear synergy. Uses private PRNG streams and pre-allocated pools so combat stays
// deterministic and allocation-free per frame.

let wseed = 0x62a9d417;
const rnd = () => (wseed = (Math.imul(wseed, 1664525) + 1013904223) >>> 0) / 4294967296;
const R = (a, b) => a + rnd() * (b - a);
const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

const MAX_PROJ = 24;
const POISON_GLYPHS = ['·', '~', '*', '+'];
const BLOOD_GLYPHS = ['+', '*', '·', "'"];

const DEFAULT_STATS = Object.freeze({
  id: null,
  category: 'sword',
  style: 'sword',
  speedMult: 1,
  dmgMult: 1,
  poiseMult: 1,
  parryPostureBonus: 0,
  parrySpiritBonus: 0,
  critMultBonus: 0,
  spiritMult: 1,
  guardCrushBonus: 0,
  thrustMult: 1,
  magePieces: 0,
  spellDmgMult: 1,
  poison: null,
  lifesteal: null,
  caster: null,
  bolt: null,
  wave: null,
  slamAoE: null,
  faithScaling: false,
  offhandStrike: false,
  trailColor: null,
  palette: null,
  summary: '',
});

export class PlayerWeaponEffects {
  constructor(player) {
    this.p = player;
    this.poison = { active: false, stacks: 0, t: 0, acc: 0, tickRate: 0.5, baseTick: 6, perStack: 4, part: 'body', cfg: null };
    const V3 = player?.game?.THREE?.Vector3;
    this._hitPt = { x: 0, y: 1, z: 0 };
    this._hitDir = { x: 0, z: 1 };
    this._chest = V3 ? new V3(0, 1, 0) : { x: 0, y: 1, z: 0 };
    this._proj = Array.from({ length: MAX_PROJ }, () => ({
      active: false,
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      life: 0, maxLife: 1,
      damage: 20, poise: 10,
      heavy: false, crit: false,
      splash: 0, piercing: false,
      spiritBonus: 4, combo: 1,
      size: 0.24,
      fxT: 0,
      hitSet: new Set(),
      glyphs: '*+~·',
      color: [0.65, 1.45, 3.0],
      colorEnd: [0.35, 0.18, 1.4],
      gravity: 0,
      homing: 0,
      explodeColor: null,
      spawnZone: null,
    }));
    this.activeSpell = 'auto';
    this._stats = { ...DEFAULT_STATS };
    this.syncRig();
  }

  /** Set or cycle the memorized Elden Ring spell for Wands, Staves & Sacred Seals (`auto` = native combo). */
  setActiveSpell(spellId = 'auto') {
    const id = ELDER_SPELL_IDS.includes(spellId) ? spellId : 'auto';
    this.activeSpell = id;
    return this.activeSpell;
  }

  cycleSpell(step = 1) {
    const idx = ELDER_SPELL_IDS.indexOf(this.activeSpell);
    const next = ELDER_SPELL_IDS[((idx < 0 ? 0 : idx) + step + ELDER_SPELL_IDS.length) % ELDER_SPELL_IDS.length];
    return this.setActiveSpell(next);
  }

  /** Recompute weapon + Mage armor synergy stats cleanly whenever rig/loadout rebuilds. */
  syncRig() {
    const rig = this.p?.rig;
    const item = rig?.weaponItem ?? null;
    const w = item?.weapon ?? null;
    const mage = mageSynergy(rig?.loadout);
    const s = this._stats;
    s.id = item?.id ?? null;
    s.category = w?.category ?? 'sword';
    s.style = w?.style ?? s.category;
    s.speedMult = fin(w?.speedMult, 1);
    s.dmgMult = fin(w?.dmgMult, 1);
    s.poiseMult = fin(w?.poiseMult, 1);
    s.parryPostureBonus = fin(w?.parryPostureBonus, 0);
    s.parrySpiritBonus = fin(w?.parrySpiritBonus, 0);
    s.critMultBonus = fin(w?.critMultBonus, 0);
    const allowed = this.p?.isBuildcraftAllowed?.() ?? true;
    const prog = allowed ? this.p?.progMod : null;
    const bm = allowed ? this.p?.buildMod : null;
    const mageSpiritBase = Math.max(0.01, 1 + mage.pieces * 0.12);
    const mageSpellBase = Math.max(0.01, 1 + mage.pieces * 0.08);
    s.spiritMult = fin(w?.spiritMult, 1) * mage.spiritMult * (bm?.spiritGainMult ? bm.spiritGainMult / mageSpiritBase : (prog?.spiritMult ?? 1));
    s.guardCrushBonus = fin(w?.guardCrushBonus, 0);
    s.thrustMult = fin(w?.thrustMult, 1);
    s.magePieces = mage.pieces;
    s.spellDmgMult = mage.spellDmgMult * (bm?.spellMult ? bm.spellMult / mageSpellBase : (prog?.spellMult ?? 1));
    s.poison = w?.poison ?? null;
    s.lifesteal = w?.lifesteal ?? null;
    s.caster = w?.caster ?? null;
    s.bolt = w?.bolt ?? null;
    s.wave = w?.wave ?? null;
    s.slamAoE = w?.slamAoE ?? null;
    s.faithScaling = !!w?.faithScaling;
    s.offhandStrike = !!w?.offhandStrike;
    s.trailColor = w?.trailColor ?? null;
    s.palette = w?.palette ?? null;
    s.summary = w?.summary ?? '';
    this._moveset = resolveWeaponMoveset(s, this.p);
    if (this.p?.fx) {
      const tp = w?.trailPal ?? w?.palette?.trailPal ?? null;
      if (tp && Array.isArray(tp.core)) {
        this.p.fx.weaponTrail = {
          core: tp.core,
          veil: tp.veil ?? [tp.core[0] * 0.45, tp.core[1] * 0.45, tp.core[2] * 0.45],
          end: tp.end ?? [tp.core[0] * 0.22, tp.core[1] * 0.22, tp.core[2] * 0.22],
        };
      } else if (Array.isArray(s.trailColor) && s.trailColor.length >= 3) {
        const [r, g, b] = s.trailColor;
        this.p.fx.weaponTrail = {
          core: [r, g, b],
          veil: [r * 0.45, g * 0.45, b * 0.45],
          end: [r * 0.22, g * 0.22, b * 0.22],
        };
      } else {
        this.p.fx.weaponTrail = null;
      }
    }
    return s;
  }

  get stats() { return this._stats; }
  get speedMult() { return this._stats.speedMult; }
  get dmgMult() { return this._stats.dmgMult; }
  get poiseMult() { return this._stats.poiseMult; }
  get spiritMult() { return this._stats.spiritMult; }
  get parryPostureBonus() { return this._stats.parryPostureBonus; }
  get parrySpiritBonus() { return this._stats.parrySpiritBonus; }
  get critMultBonus() { return this._stats.critMultBonus; }
  get guardCrushBonus() { return this._stats.guardCrushBonus; }
  get thrustMult() { return this._stats.thrustMult; }
  get spellDmgMult() { return this._stats.spellDmgMult; }
  get palette() { return this._stats.palette; }
  get caster() { return this._stats.caster; }

  reset() {
    const P = this.poison;
    P.active = false;
    P.stacks = 0;
    P.t = 0;
    P.acc = 0;
    P.cfg = null;
    for (const pr of this._proj) {
      pr.active = false;
      pr.hitSet.clear();
    }
    clearWeaponAbilities(this);
  }

  /** Apply on-hit Poison DoT stacks & Blood Lifesteal healing when a melee or spell blow lands. */
  onHit(dealt, point, dir, heavy = false, def = null, boss = null) {
    if (!(dealt > 0)) return;
    const S = this._stats;
    const p = this.p;
    const g = p.game;
    const dr = boss ?? g.dragon;

    // Poison DoT infusion (Venomfang) — skipped on per-mob directors so each Skeleton ticks independently
    if (S.poison && dr && dr.state !== 'dead' && dr.mode !== 'dead') {
      if (!dr.perMobPoison) {
        const C = S.poison;
        const P = this.poison;
        const statusMult = p?.isBuildcraftAllowed?.() ? fin(p?.buildMod?.statusMult, 1) : 1;
        P.active = true;
        P.stacks = Math.min(C.maxStacks, (P.stacks || 0) + (C.stacksPerHit ?? 1));
        P.t = C.dur * Math.min(1.5, 0.85 + 0.15 * statusMult);
        P.tickRate = C.tickRate;
        P.baseTick = C.baseTick * statusMult;
        P.perStack = C.perStack * statusMult;
        P.cfg = C;
      }
      this._spawnPoisonFx(point?.x ?? p.position.x, fin(point?.y, 1.1), point?.z ?? p.position.z, 8);
    }

    // Vampiric Lifesteal drain (Crimson Leech & Faith/Vow scaling)
    if (S.lifesteal && p.alive) {
      const L = S.lifesteal;
      const bonus = dr && (dr.hp <= 0 || dr.state === 'dead' || dr.mode === 'dead') ? fin(L.killBonus, 0) : 0;
      const healMult = p?.isBuildcraftAllowed?.() ? (p.progMod?.healMult ?? 1) * (p.buildMod?.flaskHealMult ?? 1) : (p.progMod?.healMult ?? 1);
      const rawHeal = Math.round(dealt * L.ratio * healMult) + bonus;
      const heal = clamp(rawHeal, L.min, L.max + bonus);
      if (heal > 0) {
        const bonusHeal = p.progMod?.killHealFrac ? Math.round(p.maxHp * 0.015) : 0;
        const prevHp = p.hp;
        p.hp = clamp(p.hp + heal + bonusHeal, 0, p.maxHp);
        const gainedHp = Math.round(p.hp - prevHp);
        if (gainedHp >= 3) p.game?.hud?.calls?.note?.(`+${gainedHp}`, 'heal', p.position);
        this._spawnBloodDrain(point?.x ?? p.position.x, fin(point?.y, 1.1), point?.z ?? p.position.z, heavy ? 10 : 6);
      }
    }
  }

  /** Launch deterministic ASCII magic bolts/orbs, Elden Ring spells & signature per-weapon swing FX on swing start. */
  onSwingStarted(def, charge = 0, atk = null) {
    const C = this._stats.caster;
    if (!def) return;
    spawnSwingStyleFx(this, this._stats.style, def);

    const isCaster = !!(C || this._stats.category === 'mage' || this._stats.category === 'faith');
    const overrideSpell = isCaster && this.activeSpell && this.activeSpell !== 'auto' ? this.activeSpell : null;
    const defSpell = def.spell && ELDER_SPELLS[def.spell] && def.spell !== 'auto' ? def.spell : null;
    const pickedSpell = overrideSpell ?? defSpell;
    if (pickedSpell && castElderSpell(this, pickedSpell, charge, atk)) {
      if (def.special === 'gravityPulse') triggerWeaponAbility(this, def, charge, atk);
      return;
    }

    if (!C) {
      triggerWeaponAbility(this, def, charge, atk);
      return;
    }
    if (def.special === 'gravityPulse') triggerWeaponAbility(this, def, charge, atk);
    const p = this.p, g = p.game;
    const yaw = p._aimYaw?.(p.yaw) ?? p.yaw;
    const sx = p.position.x + Math.sin(yaw) * 0.55;
    const sz = p.position.z + Math.cos(yaw) * 0.55;
    const sy = (p.mounted ? 2.0 : 1.25);
    const crit = !!atk?.crit || p.critTimer > 0;
    const dmgScale = this._stats.spellDmgMult * (crit ? 1.35 : 1);

    // Target aim pitch toward boss chest/head height so flying wyrms get hit seamlessly
    let aimY = sy;
    const dr = g.dragon;
    if (dr && dr.state !== 'dead' && dr.mode !== 'dead' && Array.isArray(dr.hurtSpheres) && dr.hurtSpheres.length) {
      const pt = this._nearestAimPoint(dr.hurtSpheres, sx, sz);
      if (pt) aimY = pt.y;
    }

    if (def.kind === 'cleave' || def.kind === 'slam' || def.heavy) {
      const isCleave = def.kind === 'cleave' || def.damageMax != null;
      const baseDmg = isCleave && Array.isArray(C.cleaveDmg) ? lerp(C.cleaveDmg[0], C.cleaveDmg[1], clamp(charge, 0, 1)) : C.heavyDmg;
      const count = C.kind === 'staff' ? (isCleave ? 3 : 2) : C.kind === 'bow' ? (isCleave ? 5 : 3) : (def.combo >= 4 || def.special === 'salvo' || def.special === 'heavyCast' ? 3 : 1);
      const spread = count === 1 ? 0 : count === 2 ? 0.18 : count === 3 ? 0.34 : 0.48;
      for (let i = 0; i < count; i++) {
        const ang = count === 1 ? yaw : yaw + lerp(-spread, spread, i / (count - 1));
        this._spawnBolt({
          x: sx, y: sy, z: sz, aimY, yaw: ang,
          speed: C.speed * (isCleave ? 1.15 : 1),
          life: C.range / C.speed,
          damage: (baseDmg * dmgScale) / (count > 2 ? 1.6 : 1),
          poise: C.heavyPoise / (count > 2 ? 1.5 : 1),
          heavy: true, crit,
          splash: C.splash * (isCleave ? 1.35 : 1.15),
          piercing: C.piercing || isCleave,
          spiritBonus: C.spiritBonus,
          combo: def.combo ?? 1,
          size: C.kind === 'staff' ? 0.42 : C.kind === 'bow' ? 0.34 : 0.32,
          glyphs: C.glyphs,
          color: C.color,
          colorEnd: C.colorEnd,
        });
      }
      g.lights?.add?.({ x: sx, y: sy, z: sz, color: [C.color[0] * 0.45, C.color[1] * 0.45, C.color[2] * 0.45], intensity: 2.2, radius: 5.5, life: 0.25, fade: 0.18 });
      p.combatVfx?.onSpellCast?.(def.special ?? C.kind ?? 'bolt', sx, sy, sz, sx, 0.08, sz, C.color, null);
    } else {
      const combo = Math.round(Number(def.combo) || 1);
      const count = def.special === 'glintTwin' || combo === 3 ? 2 : 1;
      const spread = count === 2 ? 0.14 : 0;
      for (let i = 0; i < count; i++) {
        const ang = count === 1 ? yaw : yaw + (i === 0 ? -spread : spread);
        this._spawnBolt({
          x: sx, y: sy, z: sz, aimY, yaw: ang,
          speed: C.speed,
          life: C.range / C.speed,
          damage: C.boltDmg * dmgScale * (count === 2 ? 0.72 : 1),
          poise: C.boltPoise,
          heavy: false, crit,
          splash: C.splash,
          piercing: C.piercing,
          spiritBonus: C.spiritBonus,
          combo,
          size: C.kind === 'staff' ? 0.32 : 0.24,
          glyphs: C.glyphs,
          color: C.color,
          colorEnd: C.colorEnd,
        });
      }
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this._updatePoison(dt);
    this._updateProjectiles(dt);
    updateWeaponAbilities(this, dt);
  }

  _nearestAimPoint(spheres, x, z) {
    let best = Infinity, out = null;
    for (let i = 0; i < spheres.length; i++) {
      const s = spheres[i];
      if (!s || !(s.r > 0) || !Number.isFinite(s.x + s.y + s.z)) continue;
      const d = Math.hypot(s.x - x, s.z - z) - s.r;
      if (d < best) { best = d; out = s; }
    }
    return out;
  }

  _spawnBolt(o) {
    let slot = null;
    for (const pr of this._proj) {
      if (!pr.active) { slot = pr; break; }
    }
    if (!slot) slot = this._proj[0];
    const dist = 10;
    const dx = Math.sin(o.yaw) * dist;
    const dz = Math.cos(o.yaw) * dist;
    const dy = clamp(o.aimY - o.y, -3.5, 6.0);
    const len = Math.hypot(dx, dy, dz) || 1;
    slot.active = true;
    slot.x = o.x; slot.y = o.y; slot.z = o.z;
    slot.vx = (dx / len) * o.speed;
    slot.vy = (dy / len) * o.speed + fin(o.vyAdd, 0);
    slot.vz = (dz / len) * o.speed;
    slot.life = 0;
    slot.maxLife = o.life;
    slot.damage = o.damage;
    slot.poise = o.poise;
    slot.heavy = o.heavy;
    slot.crit = o.crit;
    slot.splash = o.splash;
    slot.piercing = o.piercing;
    slot.spiritBonus = o.spiritBonus;
    slot.combo = o.combo;
    slot.size = o.size;
    slot.fxT = 0;
    slot.hitSet.clear();
    slot.glyphs = o.glyphs;
    slot.color = o.color;
    slot.colorEnd = o.colorEnd;
    slot.lifesteal = fin(o.lifesteal, 0);
    slot.kind = o.kind ?? 'spell';
    slot.gravity = fin(o.gravity, 0);
    slot.homing = fin(o.homing, 0);
    slot.explodeColor = o.explodeColor ?? null;
    slot.spawnZone = o.spawnZone ?? null;
  }

  _updatePoison(dt) {
    const P = this.poison;
    if (!P.active || P.t <= 0) return;
    const p = this.p, g = p.game, dr = g.dragon;
    const st = g.state;
    if (!p.alive || !dr || dr.state === 'dead' || dr.state === 'dying' || dr.mode === 'dead' || dr.mode === 'dying' || st === 'title' || st === 'victory') {
      P.active = false;
      P.stacks = 0;
      P.t = 0;
      return;
    }
    P.t -= dt;
    P.acc += dt;
    while (P.acc >= P.tickRate && P.t > -0.001) {
      P.acc -= P.tickRate;
      if (dr.state === 'dead' || dr.mode === 'dead' || dr.hp <= 0) break;
      const dmg = Math.max(1, Math.round(P.baseTick + P.perStack * P.stacks));
      const spheres = dr.hurtSpheres;
      const targetS = Array.isArray(spheres) && spheres.length ? spheres[0] : null;
      const px = targetS ? targetS.x : fin(dr.position?.x, p.position.x);
      const py = targetS ? targetS.y : 1.2;
      const pz = targetS ? targetS.z : fin(dr.position?.z, p.position.z);
      this._hitPt.x = px; this._hitPt.y = py; this._hitPt.z = pz;
      const dx = px - p.position.x, dz = pz - p.position.z;
      const dl = Math.hypot(dx, dz) || 1;
      this._hitDir.x = dx / dl; this._hitDir.z = dz / dl;
      let dealt = dmg;
      try {
        const res = dr.takeHit({
          damage: dmg,
          part: typeof targetS?.part === 'string' ? targetS.part : 'body',
          exact: true,
          point: this._hitPt,
          dir: this._hitDir,
          poise: 0,
          flash: 0.2,
          heavy: false,
          crit: false,
          swing: false,
        });
        if (Number.isFinite(res)) dealt = res;
      } catch {
        dealt = 0;
      }
      if (dealt > 0) {
        p._emit('player:hitDragon', {
          damage: dealt,
          part: typeof targetS?.part === 'string' ? targetS.part : 'body',
          point: { x: px, y: py, z: pz },
          heavy: false,
          crit: false,
          kind: 'poison',
          guarded: false,
          combo: 0,
          weight: null,
          shards: false,
        });
      }
      this._spawnPoisonFx(px, py, pz, 5 + P.stacks * 2);
    }
    if (P.t <= 0) {
      P.active = false;
      P.stacks = 0;
      P.t = 0;
    }
  }

  _updateProjectiles(dt) {
    const p = this.p, g = p.game, dr = g.dragon;
    const spheres = dr && dr.state !== 'dead' && dr.state !== 'dying' && dr.mode !== 'dead' && dr.mode !== 'dying' ? dr.hurtSpheres : null;
    const add = g.fx?.add;

    for (const pr of this._proj) {
      if (!pr.active) continue;
      pr.life += dt;
      if (pr.life >= pr.maxLife) {
        pr.active = false;
        continue;
      }
      if (pr.gravity > 0) pr.vy -= pr.gravity * dt;
      if (pr.homing > 0 && Array.isArray(spheres) && spheres.length) {
        const tgt = this._nearestAimPoint(spheres, pr.x, pr.z);
        if (tgt) {
          const curSpd = Math.hypot(pr.vx, pr.vy, pr.vz) || 1;
          const tdx = tgt.x - pr.x, tdy = tgt.y - pr.y, tdz = tgt.z - pr.z;
          const tdl = Math.hypot(tdx, tdy, tdz) || 1;
          const steer = clamp(pr.homing * dt, 0, 1);
          pr.vx = lerp(pr.vx, (tdx / tdl) * curSpd, steer);
          pr.vy = lerp(pr.vy, (tdy / tdl) * curSpd, steer);
          pr.vz = lerp(pr.vz, (tdz / tdl) * curSpd, steer);
        }
      }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.z += pr.vz * dt;
      this.p?.combatVfx?.onProjectileTick?.(pr, dt);
      if (pr.gravity > 0 && pr.y <= 0.14) {
        pr.y = 0.14;
        if (pr.explodeColor) spawnNovaBurst(this, pr.x, pr.y + 0.15, pr.z, pr.explodeColor, 2.2 + pr.splash * 0.65, pr.glyphs);
        this.p?.combatVfx?.onImpactBlast?.(pr.x, pr.y, pr.z, 2.1 + (pr.splash ?? 0.6), pr.explodeColor ?? pr.color, pr.spawnZone ?? pr.kind ?? 'spell');
        if (pr.spawnZone) {
          this._abilityZones = this._abilityZones ?? [];
          this._abilityZones.push({
            kind: pr.spawnZone, x: pr.x, y: 0.25, z: pr.z,
            radius: 2.3, life: 3.0, tickRate: 0.48, acc: 0.36,
            damage: Math.max(8, Math.round(pr.damage * 0.28)),
            color: pr.color, colorEnd: pr.colorEnd, glyphs: pr.glyphs,
          });
        }
        pr.active = false;
        continue;
      }
      pr.fxT -= dt;
      if (add && pr.fxT <= 0) {
        const dense = pr.heavy || pr.explodeColor;
        pr.fxT = dense ? 0.014 : 0.025;
        const burst = dense ? 3 : 1;
        for (let b = 0; b < burst; b++) {
          const gi = Math.floor(rnd() * pr.glyphs.length);
          const jx = b === 0 ? 0 : R(-0.18, 0.18);
          const jy = b === 0 ? 0 : R(-0.18, 0.18);
          const jz = b === 0 ? 0 : R(-0.18, 0.18);
          add.spawn({
            x: pr.x + jx,
            y: pr.y + jy,
            z: pr.z + jz,
            vx: -pr.vx * 0.06 + R(-0.55, 0.55),
            vy: R(-0.25, 0.55),
            vz: -pr.vz * 0.06 + R(-0.55, 0.55),
            life: R(0.16, 0.28),
            size: pr.size * (b === 0 ? R(0.95, 1.35) : R(0.65, 1.05)),
            sizeEnd: 0.06,
            glyph: pr.glyphs[gi],
            color: pr.color,
            colorEnd: pr.colorEnd,
            alpha: 0.98,
            alphaEnd: 0,
            flicker: 0.45,
          });
        }
      }

      if (!Array.isArray(spheres) || !spheres.length) continue;
      const rad = 0.55 + pr.splash * 0.45;
      for (let i = 0; i < spheres.length; i++) {
        const s = spheres[i];
        const key = s?._mob ?? dr;
        if (!s || !(s.r > 0) || pr.hitSet.has(key)) continue;
        const d = Math.hypot(s.x - pr.x, s.y - pr.y, s.z - pr.z);
        if (d > s.r + rad) continue;
        pr.hitSet.add(key);
        const dl = Math.hypot(pr.vx, pr.vz) || 1;
        this._hitDir.x = pr.vx / dl;
        this._hitDir.z = pr.vz / dl;
        this._hitPt.x = pr.x; this._hitPt.y = pr.y; this._hitPt.z = pr.z;
        const part = typeof s.part === 'string' ? s.part : 'body';
        let dealt = pr.damage;
        try {
          const r = dr.takeHit({
            damage: pr.damage,
            part,
            mob: s._mob ?? null,
            point: this._hitPt,
            dir: this._hitDir,
            poise: pr.poise,
            heavy: pr.heavy,
            crit: pr.crit,
            kind: pr.kind ?? 'magic',
            swing: false,
          });
          if (Number.isFinite(r)) dealt = r;
        } catch {
          dealt = 0;
        }
        const guarded = dealt === 0;
        p._emit('player:hitDragon', {
          damage: dealt,
          part,
          point: { x: pr.x, y: pr.y, z: pr.z },
          heavy: pr.heavy,
          crit: pr.crit,
          kind: pr.heavy ? 'cleave' : 'spell',
          guarded,
          combo: pr.combo,
          weight: null,
          shards: false,
        });
        if (dealt > 0) {
          p._guardGain?.(pr.heavy ? 8 : 4);
          p.tech?.gain?.(pr.spiritBonus);
          if (p?.isBuildcraftAllowed?.()) p.game?.mastery?.recordCombat?.(this._stats.id, 10, pr.heavy ? 'heavy' : 'spell');
          this.onHit(dealt, this._hitPt, this._hitDir, pr.heavy, null, dr);
        }
        if (pr.explodeColor) {
          spawnNovaBurst(this, pr.x, pr.y, pr.z, pr.explodeColor, 2.1 + pr.splash * 0.65, pr.glyphs);
        }
        this.p?.combatVfx?.onImpactBlast?.(pr.x, pr.y, pr.z, 1.8 + (pr.splash ?? 0.6) * 0.85, pr.explodeColor ?? pr.color, pr.spawnZone ?? pr.kind ?? 'spell');
        if (pr.spawnZone) {
          this._abilityZones = this._abilityZones ?? [];
          this._abilityZones.push({
            kind: pr.spawnZone, x: pr.x, y: Math.max(0.25, pr.y * 0.35), z: pr.z,
            radius: 2.4, life: 3.2, tickRate: 0.48, acc: 0.36,
            damage: Math.max(8, Math.round(pr.damage * 0.28)),
            color: pr.color, colorEnd: pr.colorEnd, glyphs: pr.glyphs,
          });
        }
        if (add) {
          for (let k = 0; k < (pr.heavy ? 12 : 7); k++) {
            const a = R(0, Math.PI * 2), sp = R(1.4, 4.2);
            add.spawn({
              x: pr.x, y: pr.y, z: pr.z,
              vx: Math.cos(a) * sp, vy: R(0.4, 2.8), vz: Math.sin(a) * sp,
              life: R(0.18, 0.34), size: pr.size * R(0.7, 1.3), sizeEnd: 0.04,
              glyph: pr.glyphs[k % pr.glyphs.length],
              color: pr.color, colorEnd: pr.colorEnd, alpha: 1, alphaEnd: 0, drag: 3,
            });
          }
        }
        if (!pr.piercing) {
          pr.active = false;
          break;
        }
      }
    }
  }

  _spawnPoisonFx(x, y, z, count) {
    const add = this.p.game.fx?.add;
    if (!add) return;
    for (let i = 0; i < count; i++) {
      const a = R(0, Math.PI * 2), sp = R(0.4, 1.8);
      add.spawn({
        x: x + R(-0.35, 0.35),
        y: y + R(-0.2, 0.4),
        z: z + R(-0.35, 0.35),
        vx: Math.cos(a) * sp,
        vy: R(0.6, 1.9),
        vz: Math.sin(a) * sp,
        life: R(0.32, 0.58),
        size: R(0.14, 0.24),
        sizeEnd: 0.05,
        glyph: POISON_GLYPHS[i % POISON_GLYPHS.length],
        color: [0.35, 2.2, 0.55],
        colorEnd: [0.05, 0.55, 0.1],
        alpha: 0.9,
        alphaEnd: 0,
        drag: 2.5,
      });
    }
  }

  _spawnBloodDrain(x, y, z, count) {
    const add = this.p.game.fx?.add;
    if (!add) return;
    const ch = typeof this._chest?.setFromMatrixPosition === 'function'
      ? (this.p.getChestPos?.(this._chest, true) ?? this.p.position)
      : this.p.position;
    const dx = ch.x - x, dy = (ch.y ?? 1.2) - y, dz = ch.z - z;
    const dl = Math.hypot(dx, dy, dz) || 1;
    const sp = 5.5;
    for (let i = 0; i < count; i++) {
      add.spawn({
        x: x + R(-0.2, 0.2),
        y: y + R(-0.2, 0.2),
        z: z + R(-0.2, 0.2),
        vx: (dx / dl) * sp + R(-0.9, 0.9),
        vy: (dy / dl) * sp + R(-0.3, 0.9),
        vz: (dz / dl) * sp + R(-0.9, 0.9),
        life: R(0.24, 0.42),
        size: R(0.14, 0.24),
        sizeEnd: 0.05,
        glyph: BLOOD_GLYPHS[i % BLOOD_GLYPHS.length],
        color: [2.4, 0.35, 0.3],
        colorEnd: [0.7, 0.04, 0.08],
        alpha: 0.95,
        alphaEnd: 0,
        drag: 1.5,
      });
    }
  }
}
