import * as THREE from 'three';
import { clamp, wrapAngle } from '../../../core/math.js';
import { TELL, TELL_STYLE, POSTURE } from '../../../combat/rules.js';
import { buildSkeletonModel, SKELETON_SCALE } from './skeletonModel.js';

// Weak Skeleton Mob (`skirmisher` | `warrior` Shieldbearer):
// Designed as a readable, shatterable enemy for combat, weapon, skill, and ability testing in the
// Testing Sandbox. Implements enemy-contract surfaces (`hurtSpheres`, `bodyCircles`, `takeHit`,
// `addPosture`, `onParried`, `onExecute`, `lockPoint`, `parryContact`, `isTargetable`) without copying
// boss rigs or Boss AI code.

export const SKELETON_VARIANTS = Object.freeze({
  skirmisher: { name: 'Risen Skeleton', hp: 180, posture: 45, speed: 2.9, scale: 1.06, hasShield: false, ranged: false, dmgMult: 1.0, baseExp: 24 },
  warrior: { name: 'Bone Shieldbearer', hp: 420, posture: 85, speed: 2.4, scale: 1.14, hasShield: true, ranged: false, dmgMult: 1.15, baseExp: 44 },
  dummy: { name: 'Sturdy Bone Dummy', hp: 1500, posture: 120, speed: 2.2, scale: 1.10, hasShield: false, ranged: false, dmgMult: 0.9, baseExp: 32 },
  champion: { name: 'Skeleton Champion', hp: 780, posture: 145, speed: 2.6, scale: 1.30, hasShield: false, ranged: false, dmgMult: 1.38, baseExp: 90 },
  caster: { name: 'Skeleton Bone Mage', hp: 220, posture: 52, speed: 2.25, scale: 1.05, hasShield: false, ranged: true, dmgMult: 1.05, baseExp: 40 },
});

export const SKEL_MOVES = Object.freeze([
  { name: 'Bone Chop', tell: TELL.NORMAL, windup: 0.62, active: 0.16, recover: 0.56, damage: 14, poise: 14, range: 2.45, pose: 'chop' },
  { name: 'Rust Slash', tell: TELL.NORMAL, windup: 0.54, active: 0.18, recover: 0.50, damage: 12, poise: 12, range: 2.50, pose: 'slash' },
  { name: 'Tomb Lunge', tell: TELL.BLUE, windup: 0.66, active: 0.16, recover: 0.62, damage: 18, poise: 18, range: 2.95, flare: true, pose: 'lunge' },
  { name: 'Gravebreaker Slam', tell: TELL.RED, windup: 0.86, active: 0.18, recover: 0.78, damage: 24, poise: 28, range: 2.75, pose: 'slam' },
]);

export const CHAMP_MOVES = Object.freeze([
  { name: 'Champion Greatslash', tell: TELL.NORMAL, windup: 0.68, active: 0.20, recover: 0.60, damage: 22, poise: 22, range: 3.15, pose: 'slash' },
  { name: 'Gravebreaker Overhead', tell: TELL.RED, windup: 0.90, active: 0.20, recover: 0.82, damage: 30, poise: 34, range: 3.25, pose: 'slam' },
  { name: 'Horncrown Rush', tell: TELL.BLUE, windup: 0.64, active: 0.18, recover: 0.62, damage: 24, poise: 24, range: 3.55, flare: true, pose: 'lunge' },
]);

export const CASTER_MOVES = Object.freeze([
  { name: 'Soulfire Bolt', tell: TELL.BLUE, windup: 0.72, active: 0.16, recover: 0.75, damage: 16, poise: 14, range: 14.0, bolt: true, pose: 'cast' },
]);

const WARN_COLORS = {
  [TELL.NORMAL]: TELL_STYLE[TELL.NORMAL]?.warn?.color ?? [1.0, 0.95, 0.85],
  [TELL.RED]: TELL_STYLE[TELL.RED]?.warn?.color ?? [1.4, 0.18, 0.1],
  [TELL.BLUE]: TELL_STYLE[TELL.BLUE]?.warn?.color ?? [0.2, 0.85, 1.5],
};
const POISON_GLYPHS = ['·', '~', '*', '+'];
const BONE_SHARDS = ['|', '/', '\\', '*', '+'];
const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export class SkeletonMob {
  constructor(game, opts = {}) {
    this.game = game;
    this.variant = SKELETON_VARIANTS[opts.variant] ? opts.variant : 'skirmisher';
    const V = SKELETON_VARIANTS[this.variant];
    this.V = V;
    this.level = clamp(Math.round(fin(opts.level, 1)), 1, 50);
    const hpMult = 1 + (this.level - 1) * 0.14;
    const postMult = 1 + (this.level - 1) * 0.08;
    this.dmgScale = 1 + (this.level - 1) * 0.06;
    this.expReward = Math.round((V.baseExp ?? 24) * (1 + (this.level - 1) * 0.25));
    this.name = this.level > 1 ? `Lv.${this.level} ${V.name}` : V.name;
    this.kind = 'skeleton';
    this.aiMode = opts.aiMode ?? 'spar'; // 'passive' | 'spar' | 'active'
    this.radius = this.variant === 'champion' ? 0.58 : 0.48;
    this.execRange = 2.6;
    this.ghostepBehind = 1.6;
    this.maxHp = Math.max(20, Math.round(fin(opts.hp, V.hp) * hpMult));
    this.hp = this.maxHp;
    this.posture = 0;
    this.maxPosture = Math.max(20, Math.round(fin(opts.posture, V.posture) * postMult));
    this._bolts = [];
    this.postureTimer = 0;
    this.broken = false;
    this.brokenT = 0;
    this.state = 'explore'; // 'explore' | 'combat' | 'staggered' | 'dying' | 'dead'
    this.mode = 'idle'; // 'idle' | 'chase' | 'windup' | 'active' | 'recover' | 'stagger' | 'broken' | 'executed' | 'dying' | 'dead'
    this.stateT = 0;
    this.time = 0;
    this.flash = 0;
    this.dissolve = 0;
    this.warn = 0;
    this.warnTell = TELL.NORMAL;
    this.jolt = 0;
    this._seed = (opts.seed ?? 0x4518a231) >>> 0;
    this.yaw = fin(opts.yaw, 0);
    this._act = null;
    this._cooldown = 1.1;
    this._moveIdx = 0;
    this.poison = { active: false, stacks: 0, t: 0, acc: 0, tickRate: 0.5, baseTick: 6, perStack: 4 };
    this.lastHitDmg = 0;

    const U = opts.U ?? game?.U ?? null;
    this.rig = buildSkeletonModel(U, {
      variant: this.variant,
      scale: V.scale ?? SKELETON_SCALE,
    });
    this.object3d = this.rig.root;
    this.position = this.object3d.position;
    this.position.set(fin(opts.x, 0), fin(opts.y, 0), fin(opts.z, -4));
    this.object3d.rotation.y = this.yaw;

    this._v = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this.hurtSpheres = [
      { x: 0, y: 1.58, z: 0, r: 0.34, part: 'head', mult: 1.25, _mob: this },
      { x: 0, y: 1.16, z: 0, r: 0.44, part: 'body', mult: 1.0, _mob: this },
      { x: 0, y: 0.52, z: 0, r: 0.36, part: 'leg', mult: 0.9, _mob: this },
    ];
    this.bodyCircles = [{ x: this.position.x, z: this.position.z, r: this.radius }];
    this._syncSpheres();
  }

  _rnd() {
    this._seed = (Math.imul(this._seed, 1664525) + 1013904223) >>> 0;
    return this._seed / 4294967296;
  }

  isTargetable() {
    return this.mode !== 'dying' && this.mode !== 'dead' && this.hp > 0;
  }

  lockPoint(out) {
    out.set(this.position.x, this.position.y + 1.22, this.position.z);
    return out;
  }

  setAiMode(mode) {
    this.aiMode = mode === 'passive' || mode === 'active' ? mode : 'spar';
    if (this.aiMode === 'passive' && (this.mode === 'chase' || this.mode === 'windup' || this.mode === 'active')) {
      this._enterMode('idle');
    }
  }

  _enterMode(m) {
    this.mode = m;
    this.stateT = 0;
    this.warn = 0;
    if (m === 'stagger' || m === 'broken' || m === 'executed') {
      this._act = null;
      this.state = 'staggered';
    } else if (m === 'dying' || m === 'dead') {
      this._act = null;
      this.broken = false;
      this.state = m;
    } else if (m === 'idle') {
      this._act = null;
      this.state = 'explore';
    } else {
      this.state = 'combat';
    }
  }

  /** Apply damage from player melee swing, Poison DoT, Magic bolt, or Riposte. */
  takeHit(info = {}) {
    if (!this.isTargetable()) return 0;
    const g = this.game;
    let dmg = Math.max(0, fin(info.damage, 0));
    const poise = Math.max(0, fin(info.poise, 0));
    const part = typeof info.part === 'string' ? info.part : 'body';
    const mult = part === 'head' ? 1.25 : part === 'leg' ? 0.9 : 1.0;
    const isSpellOrStatus = info.kind === 'poison' || info.swing === false;

    // Warrior cracked buckler mitigates light frontal melee blows while guard intact
    let guarded = false;
    if (this.V.hasShield && info.swing === true && !info.heavy && !info.crit && this.mode !== 'broken' && this.mode !== 'stagger') {
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      const dx = fin(info.dir?.x, 0), dz = fin(info.dir?.z, 1);
      if (fx * dx + fz * dz < -0.2) {
        guarded = true;
        dmg = Math.max(1, Math.round(dmg * 0.35));
      }
    }

    const dealt = Math.min(this.hp, Math.max(1, Math.round(dmg * mult)));
    this.hp = Math.max(0, this.hp - dealt);
    this.lastHitDmg = dealt;
    this.flash = Math.max(this.flash, fin(info.flash, info.heavy || info.crit ? 0.95 : 0.65));
    this.jolt = Math.max(this.jolt, guarded ? 0.35 : info.heavy ? 0.9 : 0.6);

    const hx = fin(info.point?.x, this.position.x);
    const hy = fin(info.point?.y, this.position.y + 1.2);
    const hz = fin(info.point?.z, this.position.z);
    g?.events?.emit?.('dragon:hurt', { damage: dealt, part, hp: this.hp, maxHp: this.maxHp });

    // Inflict per-skeleton Poison stack when struck by Venomfang or toxic infusion
    const wPoison = info.swing !== false ? g?.player?.weaponFx?.stats?.poison : null;
    if (wPoison && this.hp > 0) {
      const P = this.poison;
      P.active = true;
      P.stacks = Math.min(wPoison.maxStacks, P.stacks + (wPoison.stacksPerHit ?? 1));
      P.t = wPoison.dur;
      P.tickRate = wPoison.tickRate;
      P.baseTick = wPoison.baseTick;
      P.perStack = wPoison.perStack;
    }

    // Small knockback + ASCII bone/rust sparks
    if (!isSpellOrStatus && info.dir && Number.isFinite(info.dir.x + info.dir.z)) {
      const push = info.heavy ? 0.32 : 0.14;
      this.position.x += info.dir.x * push;
      this.position.z += info.dir.z * push;
      g?.world?.resolve?.(this.position, this.radius, g.CONFIG?.world?.dragonBound ?? 24, true);
    }
    this._spawnBoneSparks(hx, hy, hz, guarded ? 5 : info.heavy ? 9 : 6, guarded);
    g?.fx?.shed?.burst?.({ point: { x: hx, y: hy, z: hz }, heavy: !!info.heavy, crit: !!info.crit, kind: info.kind ?? 'slash' });

    // Posture break or light stagger
    this.postureTimer = 3.0;
    if (poise > 0) this.addPosture(poise * (guarded ? 1.25 : 1.0));
    if (this.hp <= 0) {
      this._die();
      return dealt;
    }
    if (this.mode !== 'broken' && this.mode !== 'executed' && !isSpellOrStatus && (info.heavy || guarded === false && this.mode !== 'windup')) {
      this._enterMode('stagger');
      this.stateT = 0;
    }
    return dealt;
  }

  addPosture(amount) {
    if (!this.isTargetable() || !(amount > 0) || this.broken) return false;
    this.posture = Math.min(this.maxPosture, this.posture + amount);
    this.postureTimer = 3.0;
    if (this.posture >= this.maxPosture) {
      this.broken = true;
      this.brokenT = 2.8;
      this._enterMode('broken');
      this.game?.events?.emit?.('dragon:postureBreak', { posture: this.posture, maxPosture: this.maxPosture });
      return true;
    }
    return false;
  }

  onParried(info = {}) {
    if (!this.isTargetable()) return;
    const pBonus = this.game?.player?.weaponFx?.parryPostureBonus ?? 0;
    const post = (POSTURE.parry[info.tell] ?? POSTURE.parry.normal) + pBonus * 0.7;
    this.flash = Math.max(this.flash, 0.55);
    this.jolt = Math.max(this.jolt, 0.85);
    this.game?.events?.emit?.('dragon:parried', { attack: info.attack ?? 'Bone Chop', tell: info.tell ?? TELL.NORMAL, hit: 0, last: true, flare: !!info.flare });
    if (!this.addPosture(post)) this._enterMode('stagger');
  }

  onExecute(info = {}) {
    if (!this.isTargetable()) return 0;
    this.broken = false;
    this.posture = 0;
    this._enterMode('executed');
    this.jolt = 1.0;
    const base = fin(info?.damage, 0);
    const dmg = info?.choice === 'legs' && base > 0 ? Math.max(1, Math.round(base)) : Math.max(base, Math.round(this.maxHp * 0.55));
    const dir = info?.dir ?? (this.game?.player ? { x: Math.sin(this.game.player.yaw ?? 0), z: Math.cos(this.game.player.yaw ?? 0) } : { x: 0, z: -1 });
    return this.takeHit({ damage: dmg, part: info?.part === 'legs' ? 'legs' : 'body', crit: true, heavy: true, swing: false, dir, point: { x: this.position.x, y: 1.15, z: this.position.z } });
  }

  nearestPoint(_from, out) {
    out.set(this.position.x, this.position.y + 1.1, this.position.z);
    return out;
  }

  parryContact() {
    const yaw = this.yaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const rx = -fz, rz = fx;
    const cx = this.position.x + fx * 0.68;
    const cz = this.position.z + fz * 0.68;
    return {
      ax: cx - rx * 0.28, ay: 1.05, az: cz - rz * 0.28,
      bx: cx + rx * 0.28, by: 1.48, bz: cz + rz * 0.28,
    };
  }

  _die() {
    this._enterMode('dying');
    this.poison.active = false;
    this._bolts.length = 0;
    this._spawnBoneSparks(this.position.x, 1.15, this.position.z, 18, false);
    this.game?.events?.emit?.('dragon:death', { killer: 'player', kind: 'skeleton', variant: this.variant, level: this.level, exp: this.expReward });
  }

  update(dt) {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    this.time += dt;
    this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 4.2);
    this.jolt = Math.max(0, this.jolt - dt * 5.0);

    // Per-skeleton Poison DoT tick (so packs poison independently!)
    if (this.poison.active && this.isTargetable()) {
      const P = this.poison;
      P.t -= dt;
      P.acc += dt;
      while (P.acc >= P.tickRate && P.t > -0.001) {
        P.acc -= P.tickRate;
        if (!this.isTargetable()) break;
        const dmg = Math.max(1, Math.round(P.baseTick + P.perStack * P.stacks));
        const dealt = this.takeHit({
          damage: dmg,
          part: 'body',
          kind: 'poison',
          swing: false,
          flash: 0.2,
          point: { x: this.position.x, y: 1.2, z: this.position.z },
        });
        if (dealt > 0) {
          this.game?.events?.emit?.('player:hitDragon', {
            damage: dealt, part: 'body',
            point: { x: this.position.x, y: 1.2, z: this.position.z },
            heavy: false, crit: false, kind: 'poison', guarded: false, combo: 0, weight: null, shards: false,
          });
          this._spawnPoisonTicks(this.position.x, 1.15, this.position.z, 4 + P.stacks * 2);
        }
      }
      if (P.t <= 0) { P.active = false; P.stacks = 0; P.t = 0; }
    }

    if (this.mode === 'dying') {
      this.dissolve = clamp(this.stateT / 0.55, 0, 1);
      if (this.stateT >= 0.55) {
        this._enterMode('dead');
        this.object3d.visible = false;
      }
      this._animate(dt);
      return;
    }
    if (this.mode === 'dead') return;

    // Posture cooldown regen when not pressure-broken
    if (this.broken) {
      this.brokenT -= dt;
      if (this.brokenT <= 0) {
        this.broken = false;
        this.posture = 0;
        this._enterMode('idle');
      }
    } else if (this.posture > 0) {
      if (this.postureTimer > 0) this.postureTimer -= dt;
      else this.posture = Math.max(0, this.posture - 10 * dt);
    }

    this._stepAi(dt);
    const gyTarget = this.game?.world?.groundHeightAt?.(this.position.x, this.position.z, this.position.y ?? 0) ?? 0;
    const prevY = Number.isFinite(this.position.y) ? this.position.y : 0;
    this.position.y = Number.isFinite(gyTarget) ? prevY + (gyTarget - prevY) * Math.min(1, dt * 16) : 0;
    this._updateBolts(dt);
    this._syncSpheres();
    this._animate(dt);
    this._syncMaterials();
  }

  _updateBolts(dt) {
    if (!this._bolts.length) return;
    const g = this.game, p = g?.player, add = g?.fx?.add;
    const px = fin(p?.position?.x, 0), pz = fin(p?.position?.z, 0);
    for (let i = this._bolts.length - 1; i >= 0; i--) {
      const b = this._bolts[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      if (add?.spawn && Math.random() < Math.min(1, dt * 28)) {
        add.spawn({
          x: b.x, y: b.y, z: b.z, vx: 0, vy: 0.25, vz: 0,
          life: 0.22, size: 0.26, sizeEnd: 0.06, glyph: '*+~'[i % 3],
          color: [0.35, 1.85, 0.72], colorEnd: [0.1, 0.55, 0.2], alpha: 0.9, alphaEnd: 0,
        });
      }
      if (p?.alive && Math.hypot(b.x - px, b.z - pz) < 0.75 && Math.abs(b.y - 1.15) < 1.1) {
        (p.takeHit ?? p.hitPlayer)?.call(p, {
          attacker: this,
          attack: 'Soulfire Bolt',
          damage: b.damage,
          poise: b.poise,
          tell: TELL.BLUE,
          flare: false,
          last: true,
          steel: false,
          melee: false,
          from: { x: b.x - b.vx * 0.1, y: b.y, z: b.z - b.vz * 0.1 },
        });
        this._bolts.splice(i, 1);
        continue;
      }
      if (b.life <= 0) this._bolts.splice(i, 1);
    }
  }

  _stepAi(dt) {
    const g = this.game;
    const p = g?.player;
    const tp = p?.flurry?.targetFor?.(this) ?? p?.position;
    const tx = fin(tp?.x, 0), tz = fin(tp?.z, 6);
    const dx = tx - this.position.x, dz = tz - this.position.z;
    const dist = Math.hypot(dx, dz);
    const wantYaw = dist > 0.05 ? Math.atan2(dx, dz) : this.yaw;

    if (this.mode === 'stagger' || this.mode === 'executed') {
      if (this.stateT >= (this.mode === 'executed' ? 0.55 : 0.34)) this._enterMode('idle');
      return;
    }
    if (this.mode === 'broken' || this.aiMode === 'passive') {
      this._cooldown = Math.max(0, this._cooldown - dt);
      return;
    }

    // Active / Spar AI
    const turnRate = this.mode === 'windup' ? 4.5 : this.mode === 'active' ? 1.5 : 7.0;
    const diff = wrapAngle(wantYaw - this.yaw);
    this.yaw = wrapAngle(this.yaw + clamp(diff, -turnRate * dt, turnRate * dt));
    this.object3d.rotation.y = this.yaw;

    if (this.mode === 'windup' && this._act) {
      const m = this._act.move;
      const u = this.stateT / m.windup;
      this.warnTell = m.tell;
      this.warn = m.tell === TELL.NORMAL ? 0.35 * u : 1.35 * Math.sin(clamp(u, 0, 1) * Math.PI);
      if (!this._act.flashed && (m.windup - this.stateT) <= 0.3 && m.tell !== TELL.NORMAL) {
        this._act.flashed = true;
        g?.events?.emit?.('combat:flash', { tell: m.tell, x: this.position.x, z: this.position.z, flare: !!m.flare, attacker: this });
      }
      if (this.stateT >= m.windup) {
        this._enterMode('active');
        g?.events?.emit?.('dragon:attack', { attack: m.name, tell: m.tell, weapon: 'sword', weight: m.tell === TELL.RED ? 'heavy' : 'light' });
      }
      return;
    }

    if (this.mode === 'active' && this._act) {
      const m = this._act.move;
      this.warn = 0;
      if (m.pose === 'lunge' && this.stateT < 0.1) {
        this.position.x += Math.sin(this.yaw) * 4.5 * dt;
        this.position.z += Math.cos(this.yaw) * 4.5 * dt;
        g?.world?.resolve?.(this.position, this.radius, g.CONFIG?.world?.dragonBound ?? 24, true);
      }
      if (!this._act.hitSent && this.stateT >= m.active * 0.35 && p && p.alive) {
        this._act.hitSent = true;
        if (m.bolt) {
          const aimX = fin(p.position?.x, 0) - this.position.x;
          const aimZ = fin(p.position?.z, 0) - this.position.z;
          const al = Math.hypot(aimX, aimZ) || 1;
          const sp = 11.5;
          this._bolts.push({
            x: this.position.x + Math.sin(this.yaw) * 0.65,
            y: 1.35,
            z: this.position.z + Math.cos(this.yaw) * 0.65,
            vx: (aimX / al) * sp,
            vy: 0,
            vz: (aimZ / al) * sp,
            life: 1.5,
            damage: Math.round(m.damage * this.V.dmgMult * (this.dmgScale ?? 1)),
            poise: m.poise,
          });
        } else if (dist <= m.range) {
          const res = (p.takeHit ?? p.hitPlayer)?.call(p, {
            attacker: this,
            attack: m.name,
            damage: Math.round(m.damage * this.V.dmgMult * (this.dmgScale ?? 1)),
            poise: m.poise,
            tell: m.tell,
            flare: !!m.flare,
            last: true,
            steel: true,
            melee: true,
            from: this.position,
          });
          if (res === 'parried') return;
        }
      }
      if (this.stateT >= m.active) this._enterMode('recover');
      return;
    }

    if (this.mode === 'recover') {
      const rec = this._act?.move?.recover ?? 0.55;
      if (this.stateT >= rec) {
        this._cooldown = this.aiMode === 'active' ? 0.85 : 1.75;
        this._enterMode('idle');
      }
      return;
    }

    // Idle / Chase (Bone Mage holds cast range ~7-10m)
    this._cooldown = Math.max(0, this._cooldown - dt);
    const idealMin = this.V.ranged ? 4.8 : 0;
    const idealMax = this.V.ranged ? 9.5 : 2.25;
    if (dist > idealMax) {
      this.mode = 'chase';
      this.state = 'combat';
      const nx = dx / Math.max(0.01, dist), nz = dz / Math.max(0.01, dist);
      this.position.x += nx * this.V.speed * dt;
      this.position.z += nz * this.V.speed * dt;
      g?.world?.resolve?.(this.position, this.radius, g.CONFIG?.world?.dragonBound ?? 24, true);
    } else if (dist < idealMin) {
      this.mode = 'chase';
      this.state = 'combat';
      const nx = dx / Math.max(0.01, dist), nz = dz / Math.max(0.01, dist);
      this.position.x -= nx * (this.V.speed * 0.85) * dt;
      this.position.z -= nz * (this.V.speed * 0.85) * dt;
      g?.world?.resolve?.(this.position, this.radius, g.CONFIG?.world?.dragonBound ?? 24, true);
    } else if (this._cooldown <= 0 && p && p.alive) {
      this._startAttack();
    } else {
      this.mode = 'idle';
      this.state = 'explore';
    }
  }

  _startAttack() {
    const pool = this.variant === 'champion' ? CHAMP_MOVES : this.V.ranged ? CASTER_MOVES : SKEL_MOVES;
    const move = pool[this._moveIdx % pool.length];
    this._moveIdx++;
    this._act = { move, hitSent: false, flashed: false };
    this._enterMode('windup');
    this.game?.events?.emit?.('combat:tell', {
      tell: move.tell,
      attack: move.name,
      impactIn: move.windup,
      x: this.position.x,
      z: this.position.z,
      flare: !!move.flare,
      last: true,
      attacker: this,
    });
  }

  _syncSpheres() {
    const x = this.position.x, y = this.position.y, z = this.position.z;
    const s = this.V.scale / SKELETON_SCALE;
    this.hurtSpheres[0].x = x; this.hurtSpheres[0].y = y + 1.56 * s; this.hurtSpheres[0].z = z;
    this.hurtSpheres[1].x = x; this.hurtSpheres[1].y = y + 1.14 * s; this.hurtSpheres[1].z = z;
    this.hurtSpheres[2].x = x; this.hurtSpheres[2].y = y + 0.54 * s; this.hurtSpheres[2].z = z;
    this.bodyCircles[0].x = x; this.bodyCircles[0].z = z;
  }

  _animate() {
    const r = this.rig, t = this.time;
    const j = this.jolt;
    const walk = this.mode === 'chase' ? Math.sin(t * 7.5) : 0;
    const idleBob = Math.sin(t * 2.4) * 0.025;
    // Gaunt hunched posture + death collapse
    const deadDrop = this.mode === 'dying' ? clamp(this.stateT / 0.5, 0, 1) : 0;
    const crouch = this.mode === 'broken' ? 0.34 : deadDrop * 0.85;
    r.body.position.y = 0.94 - crouch + Math.abs(walk) * 0.03 + idleBob;
    r.body.rotation.set(deadDrop * 1.35 + (this.mode === 'broken' ? 0.35 : 0), 0, deadDrop * 0.25 + walk * 0.05);

    r.spine.rotation.set(0.16 - j * 0.28 + Math.sin(t * 14) * j * 0.06, 0, 0);
    r.chest.rotation.set(0.08 - j * 0.18, 0, 0);
    r.head.rotation.set(-0.12 - j * 0.35, Math.sin(t * 1.7) * 0.09, Math.cos(t * 3.1) * 0.05);

    // Legs walk cycle vs kneeling stagger
    if (this.mode === 'broken') {
      r.legs.R.thigh.rotation.set(-0.9, 0, 0);
      r.legs.R.shin.rotation.set(1.5, 0, 0);
      r.legs.L.thigh.rotation.set(-0.6, 0, 0);
      r.legs.L.shin.rotation.set(1.1, 0, 0);
    } else {
      r.legs.R.thigh.rotation.set(walk * 0.42, 0, 0);
      r.legs.R.shin.rotation.set(Math.max(0, -walk * 0.55) + 0.12, 0, 0);
      r.legs.L.thigh.rotation.set(-walk * 0.42, 0, 0);
      r.legs.L.shin.rotation.set(Math.max(0, walk * 0.55) + 0.12, 0, 0);
    }

    // Sword arm attack pose vs gaunt idle/walk
    let rAx = -0.35 - walk * 0.28, rAz = -0.18, rAy = 0, rFx = -0.42;
    let lAx = -0.25 + walk * 0.26, lAz = 0.22, lFx = -0.45;
    if (this.V.hasShield) { lAx = -0.78; lAz = 0.38; lFx = -0.75; }

    if ((this.mode === 'windup' || this.mode === 'active' || this.mode === 'recover') && this._act) {
      const m = this._act.move;
      const u = this.mode === 'windup' ? clamp(this.stateT / m.windup, 0, 1)
        : this.mode === 'active' ? clamp(this.stateT / m.active, 0, 1)
        : clamp(1 - this.stateT / m.recover, 0, 1);
      if (this.mode === 'windup') {
        if (m.pose === 'slash') { rAx = -0.8 * u; rAy = -1.2 * u; rAz = -0.7 * u; rFx = -0.5; }
        else if (m.pose === 'lunge') { rAx = -0.2; rAy = 0.25 * u; rAz = -0.25; rFx = -1.1 * u; }
        else { rAx = -2.2 * u; rAz = -0.35 * u; rFx = -0.55 * u; }
      } else if (this.mode === 'active') {
        if (m.pose === 'slash') { rAx = -0.8; rAy = -1.2 + 2.4 * u; rAz = -0.2; rFx = -0.2; }
        else if (m.pose === 'lunge') { rAx = -1.35 * u; rFx = -0.1; }
        else { rAx = -2.2 + 2.6 * u; rAz = -0.15; rFx = -0.2; }
      } else {
        rAx = 0.3 * u - 0.35 * (1 - u);
      }
    } else if (this.mode === 'stagger' || this.mode === 'broken') {
      rAx = 0.25; rAz = -0.45; rFx = -0.3;
    }

    r.arms.R.upper.rotation.set(rAx, rAy, rAz);
    r.arms.R.fore.rotation.set(rFx, 0, 0);
    r.arms.L.upper.rotation.set(lAx, 0, lAz);
    r.arms.L.fore.rotation.set(lFx, 0, 0);
  }

  _syncMaterials() {
    const wc = WARN_COLORS[this.warnTell] ?? WARN_COLORS[TELL.NORMAL];
    for (const m of this.rig.mats) {
      const u = m.uniforms;
      if (!u) continue;
      if (u.uFlash) u.uFlash.value = this.flash;
      if (u.uDissolve) u.uDissolve.value = this.dissolve;
      if (u.uWarn?.value?.set) {
        const isLitPart = m === this.rig.M.rust || m === this.rig.M.rustEdge || m === this.rig.M.eye;
        u.uWarn.value.set(wc[0], wc[1], wc[2], isLitPart ? this.warn : 0);
      }
    }
  }

  _spawnBoneSparks(x, y, z, count, metallic) {
    const add = this.game?.fx?.add;
    if (!add) return;
    for (let i = 0; i < count; i++) {
      const a = this._rnd() * Math.PI * 2;
      const sp = 1.4 + this._rnd() * 3.2;
      add.spawn({
        x, y, z,
        vx: Math.cos(a) * sp,
        vy: 1.2 + this._rnd() * 2.8,
        vz: Math.sin(a) * sp,
        life: 0.26 + this._rnd() * 0.28,
        size: 0.16 + this._rnd() * 0.14,
        sizeEnd: 0.04,
        glyph: BONE_SHARDS[i % BONE_SHARDS.length],
        color: metallic ? [1.2, 1.1, 0.7] : [0.85, 0.80, 0.65],
        colorEnd: metallic ? [0.4, 0.2, 0.05] : [0.22, 0.20, 0.16],
        alpha: 0.95,
        alphaEnd: 0,
        gravity: -8,
        drag: 2.2,
      });
    }
  }

  _spawnPoisonTicks(x, y, z, count) {
    const add = this.game?.fx?.add;
    if (!add) return;
    for (let i = 0; i < count; i++) {
      const a = this._rnd() * Math.PI * 2;
      const sp = 0.5 + this._rnd() * 1.4;
      add.spawn({
        x, y, z,
        vx: Math.cos(a) * sp, vy: 0.7 + this._rnd() * 1.6, vz: Math.sin(a) * sp,
        life: 0.35 + this._rnd() * 0.25, size: 0.16 + this._rnd() * 0.1, sizeEnd: 0.05,
        glyph: POISON_GLYPHS[i % POISON_GLYPHS.length],
        color: [0.35, 2.2, 0.55], colorEnd: [0.05, 0.55, 0.1], alpha: 0.9, alphaEnd: 0, drag: 2.4,
      });
    }
  }

  dispose() {
    this.rig?.dispose?.();
  }
}
