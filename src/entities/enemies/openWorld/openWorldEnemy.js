import * as THREE from 'three';
import { clamp, damp, wrapAngle } from '../../../core/math.js';
import { TELL, TELL_STYLE, POSTURE } from '../../../combat/rules.js';
import { getBestiarySpec } from './bestiaryCatalog.js';
import { buildCreatureModel } from './creatureRig.js';

const WARN_COLORS = {
  [TELL.NORMAL]: TELL_STYLE[TELL.NORMAL]?.warn?.color ?? [1.0, 0.95, 0.85],
  [TELL.RED]: TELL_STYLE[TELL.RED]?.warn?.color ?? [1.45, 0.18, 0.1],
  [TELL.BLUE]: TELL_STYLE[TELL.BLUE]?.warn?.color ?? [0.22, 0.88, 1.55],
};
const SPARK_GLYPHS = ['*', '+', '/', '\\', '|', '^'];
const ORB_GLYPHS = ['*', '+', 'o', '~'];
const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/**
 * Unified Open World Bestiary Combat Actor (`src/entities/enemies/openWorld/openWorldEnemy.js`).
 * Drives all 6 Normal Monsters, 6 Elite Monsters, and 8 Roaming Mini Bosses with
 * dynamic player-scaled stats, shield deflection, roaming patrol routes, projectile volleys,
 * shockwave rings, ground rune seals, shadow blinks, and full parry/posture/execution contracts.
 */
export class OpenWorldEnemy {
  constructor(game, opts = {}) {
    this.game = game;
    this.spec = getBestiarySpec(opts.variant ?? opts.id);
    this.id = this.spec.id;
    this.speciesId = this.spec.id;
    this.variant = this.spec.id;
    this.tier = this.spec.tier;
    this.kind = this.spec.tier;
    this.isElite = this.tier === 'elite';
    this.isMiniBoss = this.tier === 'miniboss';

    this.level = clamp(Math.round(fin(opts.level, 1)), 1, 100);
    const bm = game?.player?.isBuildcraftAllowed?.() ? game.player.buildMod : null;
    const hpMult = (1 + (this.level - 1) * 0.145) * (bm?.enemyHpMult ?? 1);
    const postMult = 1 + (this.level - 1) * 0.085;
    this.dmgScale = 1 + (this.level - 1) * 0.055;
    this.expReward = Math.round((this.spec.baseExp ?? 32) * (1 + (this.level - 1) * 0.18));
    this.echoReward = Math.round((this.spec.baseEchoes ?? 26) * (1 + (this.level - 1) * 0.14));

    const prefix = this.isMiniBoss ? '[MINI BOSS] ' : this.isElite ? '[ELITE] ' : '';
    this.name = `${prefix}Lv.${this.level} ${this.spec.name}`;
    this.aiMode = opts.aiMode ?? 'spar';
    this.radius = (this.spec.radius ?? 0.55) * (opts.scaleMult ?? 1);
    this.execRange = this.radius * 3.8 + 1.4;
    this.ghostepBehind = this.radius * 2.4 + 1.0;

    this.maxHp = Math.max(40, Math.round(fin(opts.hp, this.spec.hp) * hpMult));
    this.hp = this.maxHp;
    this.posture = 0;
    this.maxPosture = Math.max(25, Math.round(fin(opts.posture, this.spec.posture) * postMult));
    this.postureTimer = 0;
    this.broken = false;
    this.brokenT = 0;
    this._codexSeen = false;
    this.state = 'explore';
    this.mode = 'idle';
    this.stateT = 0;
    this.time = 0;
    this.flash = 0;
    this.dissolve = 0;
    this.warn = 0;
    this.warnTell = TELL.NORMAL;
    this.jolt = 0;
    this._seed = (opts.seed ?? 0x71b3091f) >>> 0;
    this.yaw = fin(opts.yaw, 0);
    this._act = null;
    this._cooldown = this.isMiniBoss ? 0.85 : this.isElite ? 0.95 : 1.15;
    this._moveIdx = 0;
    this._projectiles = [];
    this._seals = [];
    this._rings = [];
    this.poison = { active: false, stacks: 0, t: 0, acc: 0, tickRate: 0.5, baseTick: 6, perStack: 4 };
    this.lastHitDmg = 0;

    const U = opts.U ?? game?.U ?? null;
    this.rig = buildCreatureModel(U, this.spec);
    this.object3d = this.rig.root;
    this.position = this.object3d.position;
    this.home = { x: fin(opts.x, 0), z: fin(opts.z, -6) };
    this.position.set(this.home.x, fin(opts.y, 0), this.home.z);
    this.object3d.rotation.y = this.yaw;

    const sc = this.spec.scale ?? 1.1;
    this.hurtSpheres = [
      { x: 0, y: 1.50 * sc, z: 0, r: 0.38 * sc, part: 'head', mult: 1.25, _mob: this },
      { x: 0, y: 1.04 * sc, z: 0, r: 0.50 * sc, part: 'body', mult: 1.0, _mob: this },
      { x: 0, y: 0.46 * sc, z: 0, r: 0.42 * sc, part: 'leg', mult: 0.9, _mob: this },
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
    const sc = this.spec.scale ?? 1.1;
    out.set(this.position.x, this.position.y + 1.12 * sc, this.position.z);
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
    } else if (m === 'idle' || m === 'roam') {
      this._act = null;
      this.state = 'explore';
    } else {
      this.state = 'combat';
    }
  }

  takeHit(info = {}) {
    if (!this.isTargetable()) return 0;
    const g = this.game;
    if (!this._codexSeen) {
      this._codexSeen = true;
      g?.codex?.recordEncounter?.(this.id);
    }
    let dmg = Math.max(0, fin(info.damage, 0));
    const poise = Math.max(0, fin(info.poise, 0));
    const part = typeof info.part === 'string' ? info.part : 'body';
    const mult = part === 'head' ? 1.25 : part === 'leg' ? 0.9 : 1.0;
    const isSpellOrStatus = info.kind === 'poison' || info.swing === false;

    let guarded = false;
    if (this.spec.shielded && info.swing === true && !info.heavy && !info.crit && this.mode !== 'broken' && this.mode !== 'stagger') {
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      const dx = fin(info.dir?.x, 0), dz = fin(info.dir?.z, 1);
      if (fx * dx + fz * dz < -0.18) {
        guarded = true;
        dmg = Math.max(1, Math.round(dmg * (this.isElite ? 0.28 : 0.36)));
      }
    }

    // Mini Bosses & Elites resist rapid stagger mid-heavy windup
    const armorReduction = this.isMiniBoss && this.mode === 'windup' ? 0.85 : 1.0;
    const dealt = Math.min(this.hp, Math.max(1, Math.round(dmg * mult * armorReduction)));
    this.hp = Math.max(0, this.hp - dealt);
    this.lastHitDmg = dealt;
    this.flash = Math.max(this.flash, fin(info.flash, info.heavy || info.crit ? 0.95 : 0.65));
    this.jolt = Math.max(this.jolt, guarded ? 0.25 : info.heavy ? 0.72 : 0.45);

    const hx = fin(info.point?.x, this.position.x);
    const hy = fin(info.point?.y, this.position.y + 1.2);
    const hz = fin(info.point?.z, this.position.z);
    g?.events?.emit?.('dragon:hurt', { damage: dealt, part, hp: this.hp, maxHp: this.maxHp });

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

    if (!isSpellOrStatus && info.dir && Number.isFinite(info.dir.x + info.dir.z)) {
      const resist = this.isMiniBoss ? 0.28 : this.isElite ? 0.55 : 1.0;
      const push = (info.heavy ? 0.34 : 0.15) * resist;
      this.position.x += info.dir.x * push;
      this.position.z += info.dir.z * push;
      g?.world?.resolve?.(this.position, this.radius, g.CONFIG?.world?.dragonBound ?? 1200, true);
    }

    this._spawnHitSparks(hx, hy, hz, guarded ? 5 : info.heavy ? 9 : 6, guarded);
    g?.fx?.shed?.burst?.({ point: { x: hx, y: hy, z: hz }, heavy: !!info.heavy, crit: !!info.crit, kind: info.kind ?? 'slash' });

    this.postureTimer = 3.2;
    if (poise > 0) this.addPosture(poise * (guarded ? 1.2 : 1.0));
    if (this.hp <= 0) {
      this._die();
      return dealt;
    }
    const hyperArmor = this.isMiniBoss || (this.isElite && (this.mode === 'windup' || this.mode === 'active'));
    if (!hyperArmor && this.mode !== 'broken' && this.mode !== 'executed' && !isSpellOrStatus && (info.heavy || (!guarded && this.mode !== 'windup'))) {
      this._enterMode('stagger');
    }
    return dealt;
  }

  addPosture(amount) {
    if (!this.isTargetable() || !(amount > 0) || this.broken) return false;
    this.posture = Math.min(this.maxPosture, this.posture + amount);
    this.postureTimer = 3.2;
    if (this.posture >= this.maxPosture) {
      this.broken = true;
      this.brokenT = this.isMiniBoss ? 3.2 : 2.8;
      this._enterMode('broken');
      this.game?.codex?.recordDefense?.(this.id, { postureBreak: true });
      this.game?.events?.emit?.('dragon:postureBreak', { posture: this.posture, maxPosture: this.maxPosture });
      return true;
    }
    return false;
  }

  onParried(info = {}) {
    if (!this.isTargetable()) return;
    const pBonus = this.game?.player?.weaponFx?.parryPostureBonus ?? 0;
    const post = (POSTURE.parry[info.tell] ?? POSTURE.parry.normal) + pBonus * 0.7;
    this.flash = Math.max(this.flash, 0.58);
    this.jolt = Math.max(this.jolt, 0.85);
    this.game?.codex?.recordDefense?.(this.id, { parry: true });
    this.game?.events?.emit?.('dragon:parried', { attack: info.attack ?? 'Strike', tell: info.tell ?? TELL.NORMAL, hit: 0, last: true, flare: !!info.flare });
    if (!this.addPosture(post) && !this.isMiniBoss) this._enterMode('stagger');
  }

  onExecute(info = {}) {
    if (!this.isTargetable()) return 0;
    this.broken = false;
    this.posture = 0;
    this._enterMode('executed');
    this.jolt = 1.0;
    const base = fin(info?.damage, 0);
    const dmg = Math.max(base, Math.round(this.maxHp * (this.isMiniBoss ? 0.24 : this.isElite ? 0.38 : 0.55)));
    const dir = info?.dir ?? (this.game?.player ? { x: Math.sin(this.game.player.yaw ?? 0), z: Math.cos(this.game.player.yaw ?? 0) } : { x: 0, z: -1 });
    return this.takeHit({ damage: dmg, part: info?.part === 'legs' ? 'legs' : 'body', crit: true, heavy: true, swing: false, dir, point: { x: this.position.x, y: 1.25, z: this.position.z } });
  }

  nearestPoint(_from, out) {
    out.set(this.position.x, this.position.y + 1.15, this.position.z);
    return out;
  }

  parryContact() {
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const rx = -fz, rz = fx;
    const cx = this.position.x + fx * (this.radius + 0.45);
    const cz = this.position.z + fz * (this.radius + 0.45);
    return {
      ax: cx - rx * 0.32, ay: 1.0, az: cz - rz * 0.32,
      bx: cx + rx * 0.32, by: 1.55, bz: cz + rz * 0.32,
    };
  }

  _die() {
    this._enterMode('dying');
    this.poison.active = false;
    this._projectiles.length = 0;
    this._seals.length = 0;
    this._rings.length = 0;
    if (this.spec.tier === 'spectral') {
      const add = this.game?.fx?.add;
      if (add?.spawn) {
        for (let i = 0; i < 36; i++) {
          const a = this._rnd() * Math.PI * 2;
          const sp = 0.6 + this._rnd() * 2.4;
          add.spawn({
            x: this.position.x + (this._rnd() - 0.5) * 0.7,
            y: 0.4 + this._rnd() * 1.3,
            z: this.position.z + (this._rnd() - 0.5) * 0.7,
            vx: Math.cos(a) * sp,
            vy: 0.9 + this._rnd() * 2.2,
            vz: Math.sin(a) * sp,
            life: 0.55 + this._rnd() * 0.45,
            size: 0.18 + this._rnd() * 0.16,
            sizeEnd: 0.04,
            glyph: ['o', 'o', 'O', '0', '°'][i % 5],
            color: [1.85, 0.18, 0.18],
            colorEnd: [0.35, 0.02, 0.04],
            alpha: 0.95,
            alphaEnd: 0,
            gravity: -1.2,
            drag: 1.8,
          });
        }
      }
    } else {
      this._spawnHitSparks(this.position.x, 1.3, this.position.z, this.isMiniBoss ? 30 : 20, false);
    }
    this.game?.events?.emit?.('dragon:death', {
      killer: 'player',
      kind: this.tier,
      variant: this.id,
      level: this.level,
      exp: this.expReward,
    });
  }

  update(dt) {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    this.time += dt;
    this.stateT += dt;
    this.flash = Math.max(0, this.flash - dt * 4.2);
    this.jolt = Math.max(0, this.jolt - dt * 5.0);

    if (this.poison.active && this.isTargetable()) {
      const P = this.poison;
      P.t -= dt;
      P.acc += dt;
      while (P.acc >= P.tickRate && P.t > -0.001) {
        P.acc -= P.tickRate;
        if (!this.isTargetable()) break;
        const dmg = Math.max(1, Math.round(P.baseTick + P.perStack * P.stacks));
        const dealt = this.takeHit({
          damage: dmg, part: 'body', kind: 'poison', swing: false, flash: 0.18,
          point: { x: this.position.x, y: 1.2, z: this.position.z },
        });
        if (dealt > 0) {
          this.game?.events?.emit?.('player:hitDragon', {
            damage: dealt, part: 'body', point: { x: this.position.x, y: 1.2, z: this.position.z },
            heavy: false, crit: false, kind: 'poison', guarded: false, combo: 0, weight: null, shards: false,
          });
        }
      }
      if (P.t <= 0) { P.active = false; P.stacks = 0; P.t = 0; }
    }

    if (this.mode === 'dying') {
      this.dissolve = clamp(this.stateT / 0.65, 0, 1);
      if (this.stateT >= 0.65) {
        this._enterMode('dead');
        this.object3d.visible = false;
      }
      this._animate(dt);
      return;
    }
    if (this.mode === 'dead') return;

    if (this.broken) {
      this.brokenT -= dt;
      if (this.brokenT <= 0) {
        this.broken = false;
        this.posture = 0;
        this._enterMode('idle');
      }
    } else if (this.posture > 0) {
      const bm = this.game?.player?.isBuildcraftAllowed?.() ? this.game.player.buildMod : null;
      if (this.postureTimer > 0) this.postureTimer -= dt;
      else this.posture = Math.max(0, this.posture - 12 * (bm?.enemyPostureRegenMult ?? 1) * dt);
    }

    this._stepAi(dt);
    const gy = this.game?.world?.groundHeightAt?.(this.position.x, this.position.z, fin(this.position.y, 0)) ?? 0;
    this.position.y = damp(fin(this.position.y, 0), Number.isFinite(gy) ? gy : 0, 18, dt);
    this._updateProjectiles(dt);
    this._updateSeals(dt);
    this._updateRings(dt);
    this._syncSpheres();
    this._animate(dt);
    this._syncMaterials();
  }

  _deliverHit(p, opts) {
    const bm = this.game?.player?.isBuildcraftAllowed?.() ? this.game.player.buildMod : null;
    const dmg = opts?.damage != null ? Math.max(1, Math.round(opts.damage * (bm?.enemyDmgMult ?? 1))) : opts?.damage;
    return (p?.takeHit ?? p?.hitPlayer)?.call(p, { attacker: this, ...opts, ...(dmg !== undefined ? { damage: dmg } : null) });
  }

  _updateProjectiles(dt) {
    if (!this._projectiles.length) return;
    const g = this.game, p = g?.player, add = g?.fx?.add;
    const px = fin(p?.position?.x, 0), pz = fin(p?.position?.z, 0);
    for (let i = this._projectiles.length - 1; i >= 0; i--) {
      const b = this._projectiles[i];
      const prevX = b.x;
      const prevZ = b.z;
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      if (g?.world?.destructibles?.stop?.(prevX, prevZ, b.x, b.z, (b.size || 0.3) * 0.45, 0.35, { by: 'enemy', y: b.y })) {
        this._spawnHitSparks(b.x, b.y, b.z, 6, false);
        this._projectiles.splice(i, 1);
        continue;
      }
      if (add?.spawn && this._rnd() < Math.min(1, dt * 28)) {
        add.spawn({
          x: b.x, y: b.y, z: b.z, vx: 0, vy: 0.25, vz: 0,
          life: 0.22, size: b.size, sizeEnd: 0.05, glyph: ORB_GLYPHS[i % ORB_GLYPHS.length],
          color: b.color, colorEnd: [0.2, 0.2, 0.25], alpha: 0.92, alphaEnd: 0,
        });
      }
      if (p?.alive && Math.hypot(b.x - px, b.z - pz) < 0.85 && Math.abs(b.y - 1.15) < 1.3) {
        this._deliverHit(p, {
          attack: b.attack,
          damage: b.damage,
          poise: b.poise,
          tell: b.tell,
          flare: false,
          last: true,
          steel: false,
          melee: false,
          bullet: true,
          from: { x: b.x - b.vx * 0.12, y: b.y, z: b.z - b.vz * 0.12 },
        });
        this._projectiles.splice(i, 1);
        continue;
      }
      if (b.life <= 0) this._projectiles.splice(i, 1);
    }
  }

  _updateSeals(dt) {
    if (!this._seals.length) return;
    const g = this.game, p = g?.player, add = g?.fx?.add;
    const px = fin(p?.position?.x, 0), pz = fin(p?.position?.z, 0);
    for (let i = this._seals.length - 1; i >= 0; i--) {
      const s = this._seals[i];
      s.t += dt;
      if (add?.spawn && this._rnd() < Math.min(1, dt * 36)) {
        const a = this._rnd() * Math.PI * 2;
        add.spawn({
          x: s.x + Math.cos(a) * s.radius, y: 0.18, z: s.z + Math.sin(a) * s.radius,
          vx: 0, vy: 0.65, vz: 0, life: 0.24, size: 0.26, sizeEnd: 0.06,
          glyph: '+', color: s.color, colorEnd: [0.3, 0.1, 0.05], alpha: 0.9, alphaEnd: 0,
        });
      }
      if (s.t >= s.delay) {
        if (add?.spawn) {
          for (let k = 0; k < 18; k++) {
            const a = (k / 18) * Math.PI * 2;
            add.spawn({
              x: s.x + Math.cos(a) * (s.radius * 0.45), y: 0.3, z: s.z + Math.sin(a) * (s.radius * 0.45),
              vx: Math.cos(a) * 3.5, vy: 4.5, vz: Math.sin(a) * 3.5,
              life: 0.45, size: 0.42, sizeEnd: 0.10, glyph: '^', color: s.color, colorEnd: [0.2, 0.05, 0.05], alpha: 0.95, alphaEnd: 0,
            });
          }
        }
        if (p?.alive && Math.hypot(s.x - px, s.z - pz) <= s.radius + 0.35) {
          this._deliverHit(p, {
            attack: s.attack, damage: s.damage, poise: s.poise, tell: TELL.RED,
            flare: true, last: true, steel: false, melee: false, plunge: false, from: s,
          });
        }
        this._seals.splice(i, 1);
      }
    }
  }

  _updateRings(dt) {
    if (!this._rings.length) return;
    const g = this.game, p = g?.player, add = g?.fx?.add;
    const px = fin(p?.position?.x, 0), pz = fin(p?.position?.z, 0);
    for (let i = this._rings.length - 1; i >= 0; i--) {
      const r = this._rings[i];
      r.t += dt;
      const frac = clamp(r.t / r.dur, 0, 1);
      const rad = frac * r.maxR;
      if (add?.spawn && this._rnd() < Math.min(1, dt * 45)) {
        const a = this._rnd() * Math.PI * 2;
        add.spawn({
          x: r.x + Math.cos(a) * rad, y: 0.25, z: r.z + Math.sin(a) * rad,
          vx: Math.cos(a) * 1.4, vy: 0.7, vz: Math.sin(a) * 1.4,
          life: 0.20, size: 0.30, sizeEnd: 0.06, glyph: '*', color: r.color, colorEnd: [0.2, 0.2, 0.2], alpha: 0.9, alphaEnd: 0,
        });
      }
      if (!r.hit && p?.alive && Math.abs(Math.hypot(r.x - px, r.z - pz) - rad) <= 1.15) {
        r.hit = true;
        this._deliverHit(p, {
          attack: r.attack, damage: r.damage, poise: r.poise, tell: TELL.RED,
          flare: true, last: true, steel: false, melee: false, plunge: false, from: r,
        });
      }
      if (frac >= 1) this._rings.splice(i, 1);
    }
  }

  _stepAi(dt) {
    const g = this.game;
    const p = g?.player;
    const tp = p?.flurry?.targetFor?.(this) ?? p?.position;
    const tx = fin(tp?.x, this.home.x), tz = fin(tp?.z, this.home.z + 6);
    const dx = tx - this.position.x, dz = tz - this.position.z;
    const dist = Math.hypot(dx, dz);
    const distHome = Math.hypot(this.position.x - this.home.x, this.position.z - this.home.z);

    if (this.mode === 'stagger' || this.mode === 'executed') {
      if (this.stateT >= (this.mode === 'executed' ? 0.55 : 0.34)) this._enterMode('idle');
      return;
    }
    if (this.mode === 'broken' || this.aiMode === 'passive') {
      this._cooldown = Math.max(0, this._cooldown - dt * (this.coopCadenceMult ?? 1));
      return;
    }

    // Roaming Mini Boss patrol orbit when player is distant (or if pulled far outside territory)
    const aggroR = this.isMiniBoss ? 36 : this.isElite ? 28 : 24;
    if ((this.spec.roaming || dist > aggroR) && this.mode !== 'windup' && this.mode !== 'active' && this.mode !== 'recover') {
      if (dist > aggroR || distHome > 78) {
        const patrolR = this.spec.roamRadius ?? 18;
        const orbA = this.time * (this.isMiniBoss ? 0.16 : 0.22) + (this._seed % 6);
        const gx = this.home.x + Math.cos(orbA) * patrolR * 0.65;
        const gz = this.home.z + Math.sin(orbA) * patrolR * 0.65;
        const rx = gx - this.position.x, rz = gz - this.position.z;
        const rd = Math.hypot(rx, rz);
        if (rd > 0.8) {
          this.mode = 'roam';
          this.state = 'explore';
          const wantYaw = Math.atan2(rx, rz);
          this.yaw = wrapAngle(this.yaw + clamp(wrapAngle(wantYaw - this.yaw), -3.5 * dt, 3.5 * dt));
          this.object3d.rotation.y = this.yaw;
          this.position.x += (rx / rd) * (this.spec.speed * 0.55) * dt;
          this.position.z += (rz / rd) * (this.spec.speed * 0.55) * dt;
          g?.world?.resolve?.(this.position, this.radius, g.CONFIG?.world?.dragonBound ?? 1200, true);
        }
        return;
      }
    }

    const wantYaw = dist > 0.05 ? Math.atan2(dx, dz) : this.yaw;
    const turnRate = this.mode === 'windup' ? 4.8 : this.mode === 'active' ? 1.8 : 7.5;
    this.yaw = wrapAngle(this.yaw + clamp(wrapAngle(wantYaw - this.yaw), -turnRate * dt, turnRate * dt));
    this.object3d.rotation.y = this.yaw;

    if (this.mode === 'windup' && this._act) {
      const m = this._act.move;
      const u = this.stateT / m.windup;
      this.warnTell = m.tell;
      this.warn = m.tell === TELL.NORMAL ? 0.38 * u : 1.40 * Math.sin(clamp(u, 0, 1) * Math.PI);

      // Shadow/Mist blink once midway through windup
      if ((m.blinkSide || m.blinkBehind) && !this._act.blinked && u >= 0.45 && dist > 1.2) {
        this._act.blinked = true;
        this._spawnHitSparks(this.position.x, 1.2, this.position.z, 10, false);
        if (m.blinkBehind) {
          this.position.x = tx + (dx / Math.max(0.1, dist)) * 2.1;
          this.position.z = tz + (dz / Math.max(0.1, dist)) * 2.1;
        } else {
          const sx = -dz / Math.max(0.1, dist), sz = dx / Math.max(0.1, dist);
          const sign = this._moveIdx % 2 === 0 ? 1 : -1;
          this.position.x = clamp(this.position.x + sx * sign * 2.4, -1180, 1180);
          this.position.z = clamp(this.position.z + sz * sign * 2.4, -880, 880);
        }
        g?.world?.resolve?.(this.position, this.radius, g.CONFIG?.world?.dragonBound ?? 1200, true);
      }

      if (!this._act.flashed && (m.windup - this.stateT) <= 0.36 && m.tell !== TELL.NORMAL) {
        this._act.flashed = true;
        g?.events?.emit?.('combat:flash', { tell: m.tell, x: this.position.x, z: this.position.z, flare: !!m.flare, attacker: this });
      }
      if (this.stateT >= m.windup) {
        this._enterMode('active');
        g?.events?.emit?.('dragon:attack', { attack: m.name, tell: m.tell, weapon: this.spec.weaponKind ?? 'sword', weight: m.tell === TELL.RED ? 'heavy' : 'light' });
      }
      return;
    }

    if (this.mode === 'active' && this._act) {
      const m = this._act.move;
      this.warn = 0;
      if (m.dashSpeed && this.stateT < m.active * 0.7) {
        this.position.x += Math.sin(this.yaw) * m.dashSpeed * dt;
        this.position.z += Math.cos(this.yaw) * m.dashSpeed * dt;
        g?.world?.resolve?.(this.position, this.radius, g.CONFIG?.world?.dragonBound ?? 1200, true);
      } else if (m.backhop && this.stateT < 0.12 && dist > 0.1) {
        this.position.x -= (dx / dist) * 5.2 * dt;
        this.position.z -= (dz / dist) * 5.2 * dt;
        g?.world?.resolve?.(this.position, this.radius, g.CONFIG?.world?.dragonBound ?? 1200, true);
      }

      if (!this._act.hitSent && this.stateT >= m.active * 0.32 && p && p.alive) {
        this._act.hitSent = true;
        const dmg = Math.round(m.damage * this.dmgScale);

        if (m.projectile) {
          const P = m.projectile;
          const cnt = P.count ?? 1;
          const baseAng = Math.atan2(fin(p.position?.x, 0) - this.position.x, fin(p.position?.z, 0) - this.position.z);
          for (let i = 0; i < cnt; i++) {
            const off = cnt > 1 ? ((i / (cnt - 1)) - 0.5) * (P.spread ?? 0.2) : 0;
            const ang = baseAng + off;
            this._projectiles.push({
              x: this.position.x + Math.sin(ang) * 0.9,
              y: 1.35 * (this.spec.scale > 1.4 ? 1.15 : 1.0),
              z: this.position.z + Math.cos(ang) * 0.9,
              vx: Math.sin(ang) * (P.speed ?? 13),
              vy: 0,
              vz: Math.cos(ang) * (P.speed ?? 13),
              life: 1.85,
              size: P.size ?? 0.30,
              color: P.color ?? this.spec.palette.accent,
              attack: m.name,
              tell: m.tell,
              damage: dmg,
              poise: m.poise,
            });
          }
        }
        if (m.sealUnderTarget) {
          const S = m.sealUnderTarget;
          this._seals.push({
            x: fin(p.position?.x, tx),
            z: fin(p.position?.z, tz),
            radius: S.radius ?? 3.0,
            delay: S.delay ?? 0.75,
            t: 0,
            color: S.color ?? this.spec.palette.accent,
            attack: m.name,
            damage: dmg,
            poise: m.poise,
          });
        }
        if (m.ring) {
          const R = m.ring;
          this._rings.push({
            x: this.position.x,
            z: this.position.z,
            maxR: R.radius ?? 4.5,
            dur: 0.42,
            t: 0,
            hit: false,
            color: R.color ?? this.spec.palette.accent,
            attack: m.name,
            damage: dmg,
            poise: m.poise,
          });
        }
        if (!m.projectile && !m.sealUnderTarget && !m.ring && dist <= (m.range ?? 3.0)) {
          const res = this._deliverHit(p, {
            attack: m.name, damage: dmg, poise: m.poise, tell: m.tell,
            flare: !!m.flare, last: true, steel: true, melee: true, from: this.position,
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
        this._cooldown = this.aiMode === 'active' ? (this.isMiniBoss ? 0.55 : 0.75) : (this.isMiniBoss ? 1.15 : 1.55);
        this._enterMode('idle');
      }
      return;
    }

    const bm = this.game?.player?.isBuildcraftAllowed?.() ? this.game.player.buildMod : null;
    const spdMult = bm?.enemySpeedMult ?? 1;
    this._cooldown = Math.max(0, this._cooldown - dt * (this.coopCadenceMult ?? 1) * spdMult);
    const idealMin = this.spec.ranged ? (this.spec.idealMin ?? 5.5) : 0;
    const idealMax = this.spec.ranged ? (this.spec.idealMax ?? 13.0) : (this.spec.radius * 2.2 + 1.85);
    if (dist > idealMax) {
      if (!this._codexSeen) {
        this._codexSeen = true;
        g?.codex?.recordEncounter?.(this.id);
      }
      this.mode = 'chase';
      this.state = 'combat';
      const nx = dx / Math.max(0.01, dist), nz = dz / Math.max(0.01, dist);
      const sx = this.spec.strafe ? -nz * Math.sin(this.time * 2.2) * 0.45 : 0;
      const sz = this.spec.strafe ? nx * Math.sin(this.time * 2.2) * 0.45 : 0;
      this.position.x += (nx + sx) * this.spec.speed * spdMult * dt;
      this.position.z += (nz + sz) * this.spec.speed * spdMult * dt;
      this._applySquadSpacing(dt);
      g?.world?.resolve?.(this.position, this.radius, g.CONFIG?.world?.dragonBound ?? 1200, true);
    } else if (dist < idealMin) {
      this.mode = 'chase';
      this.state = 'combat';
      const nx = dx / Math.max(0.01, dist), nz = dz / Math.max(0.01, dist);
      this.position.x -= nx * (this.spec.speed * 0.85 * spdMult) * dt;
      this.position.z -= nz * (this.spec.speed * 0.85 * spdMult) * dt;
      this._applySquadSpacing(dt);
      g?.world?.resolve?.(this.position, this.radius, g.CONFIG?.world?.dragonBound ?? 1200, true);
    } else if (this._cooldown <= 0 && p && p.alive) {
      this._startAttack();
    } else {
      this.mode = 'idle';
      this.state = 'explore';
    }
  }

  _applySquadSpacing(dt) {
    const mobs = this.game?.dragon?.mobs;
    if (!Array.isArray(mobs) || mobs.length < 2) return;
    let px = 0, pz = 0;
    for (let i = 0; i < mobs.length; i++) {
      const m = mobs[i];
      if (!m || m === this || !m.isTargetable?.()) continue;
      const dx = this.position.x - m.position.x;
      const dz = this.position.z - m.position.z;
      const minD = (this.radius + fin(m.radius, 0.5)) * 1.85;
      const d = Math.hypot(dx, dz);
      if (d > 0.001 && d < minD) {
        const push = (minD - d) / minD;
        px += (dx / d) * push;
        pz += (dz / d) * push;
      }
    }
    if (px || pz) {
      this.position.x += px * 2.2 * dt;
      this.position.z += pz * 2.2 * dt;
    }
  }

  _startAttack() {
    const pool = this.spec.moves;
    const move = pool[this._moveIdx % pool.length];
    this._moveIdx++;
    this._act = { move, hitSent: false, flashed: false, blinked: false };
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
    const sc = this.spec.scale ?? 1.1;
    this.hurtSpheres[0].x = x; this.hurtSpheres[0].y = y + 1.50 * sc; this.hurtSpheres[0].z = z;
    this.hurtSpheres[1].x = x; this.hurtSpheres[1].y = y + 1.04 * sc; this.hurtSpheres[1].z = z;
    this.hurtSpheres[2].x = x; this.hurtSpheres[2].y = y + 0.46 * sc; this.hurtSpheres[2].z = z;
    this.bodyCircles[0].x = x; this.bodyCircles[0].z = z;
  }

  _animate() {
    const r = this.rig, t = this.time, j = this.jolt;
    const walking = this.mode === 'chase' || this.mode === 'roam';
    const walk = walking ? Math.sin(t * 7.2) : 0;
    const deadDrop = this.mode === 'dying' ? clamp(this.stateT / 0.55, 0, 1) : 0;
    const crouch = this.mode === 'broken' ? 0.30 : deadDrop * 0.85;

    if (r.body) {
      const floatOff = this.spec.hover ? Math.sin(t * 2.8) * 0.14 + 0.25 : 0;
      r.body.position.y = (r.quad || r.spiderLegs ? 0.72 : 0.96) + floatOff - crouch + Math.abs(walk) * 0.04;
      r.body.rotation.set(deadDrop * 1.25 + (this.mode === 'broken' ? 0.3 : 0), 0, deadDrop * 0.2 + walk * 0.05);
    }
    if (r.head) r.head.rotation.set(-j * 0.3, Math.sin(t * 1.8) * 0.12, Math.cos(t * 2.6) * 0.05);
    if (r.wings) {
      for (let i = 0; i < r.wings.length; i++) {
        const s = i === 0 ? -1 : 1;
        r.wings[i].rotation.z = s * (0.28 + Math.sin(t * 4.8) * 0.24);
      }
    }
    if (r.wheels) {
      r.wheels[0].rotation.z = t * 1.6;
      r.wheels[1].rotation.z = -t * 1.6;
    }
    if (r.tail) r.tail.rotation.y = Math.sin(t * 3.8) * 0.34;
    if (r.spiderLegs) {
      for (let i = 0; i < r.spiderLegs.length; i++) {
        const phase = t * 9.0 + i * 1.1;
        r.spiderLegs[i].rotation.y = walking ? Math.sin(phase) * 0.32 : Math.sin(t * 2.0 + i) * 0.05;
      }
    }
    if (r.quad) {
      r.quad.FL.rotation.x = walk * 0.48;
      r.quad.FR.rotation.x = -walk * 0.48;
      r.quad.BL.rotation.x = -walk * 0.48;
      r.quad.BR.rotation.x = walk * 0.48;
    }

    if (r.legs?.R?.thigh && r.legs?.L?.thigh) {
      if (this.mode === 'broken') {
        r.legs.R.thigh.rotation.x = -0.85; r.legs.R.shin.rotation.x = 1.45;
        r.legs.L.thigh.rotation.x = -0.55; r.legs.L.shin.rotation.x = 1.05;
      } else {
        r.legs.R.thigh.rotation.x = walk * 0.40;
        r.legs.R.shin.rotation.x = Math.max(0, -walk * 0.5) + 0.10;
        r.legs.L.thigh.rotation.x = -walk * 0.40;
        r.legs.L.shin.rotation.x = Math.max(0, walk * 0.5) + 0.10;
      }
    }

    if (r.arms?.R?.upper && r.arms?.L?.upper) {
      let rAx = -0.35 - walk * 0.25, rAy = 0, rAz = -0.18, rFx = -0.4;
      let lAx = -0.25 + walk * 0.22, lAz = 0.22, lFx = -0.4;
      if (this.spec.shielded) { lAx = -0.78; lAz = 0.36; lFx = -0.72; }
      if ((this.mode === 'windup' || this.mode === 'active' || this.mode === 'recover') && this._act) {
        const m = this._act.move;
        const u = this.mode === 'windup' ? clamp(this.stateT / m.windup, 0, 1)
          : this.mode === 'active' ? clamp(this.stateT / m.active, 0, 1)
          : clamp(1 - this.stateT / m.recover, 0, 1);
        if (this.mode === 'windup') {
          if (m.pose === 'slash') { rAx = -0.75 * u; rAy = -1.1 * u; rAz = -0.65 * u; }
          else if (m.pose === 'lunge') { rAx = -0.25; rAy = 0.25 * u; rFx = -1.05 * u; }
          else if (m.pose === 'cast' || m.pose === 'bow') { rAx = -1.3 * u; lAx = -1.1 * u; }
          else { rAx = -2.1 * u; rAz = -0.3 * u; }
        } else if (this.mode === 'active') {
          if (m.pose === 'slash') { rAx = -0.8; rAy = -1.1 + 2.3 * u; rAz = -0.2; }
          else if (m.pose === 'lunge') { rAx = -1.4 * u; rFx = -0.1; }
          else { rAx = -2.1 + 2.5 * u; rFx = -0.2; }
        } else {
          rAx = 0.25 * u - 0.35 * (1 - u);
        }
      }
      r.arms.R.upper.rotation.set(rAx, rAy, rAz);
      r.arms.R.fore.rotation.set(rFx, 0, 0);
      r.arms.L.upper.rotation.set(lAx, 0, lAz);
      r.arms.L.fore.rotation.set(lFx, 0, 0);
    } else if (r.torso) {
      // Quadruped / Leviathan lunge pitch during attack
      if (this.mode === 'windup') r.torso.rotation.x = -0.22 * clamp(this.stateT / (this._act?.move?.windup ?? 0.6), 0, 1);
      else if (this.mode === 'active') r.torso.rotation.x = 0.34 * clamp(this.stateT / (this._act?.move?.active ?? 0.2), 0, 1);
      else r.torso.rotation.x = 0;
    }
  }

  _syncMaterials() {
    const wc = WARN_COLORS[this.warnTell] ?? WARN_COLORS[TELL.NORMAL];
    for (const m of this.rig.mats) {
      const u = m.uniforms;
      if (!u) continue;
      if (u.uFlash) u.uFlash.value = this.flash;
      if (u.uDissolve) u.uDissolve.value = this.dissolve;
      if (u.uWarn?.value?.set) {
        const isLit = m === this.rig.M.accent || m === this.rig.M.edge;
        u.uWarn.value.set(wc[0], wc[1], wc[2], isLit ? this.warn : 0);
      }
    }
  }

  _spawnHitSparks(x, y, z, count, metallic) {
    const add = this.game?.fx?.add;
    if (!add?.spawn) return;
    const c = metallic ? [1.3, 1.15, 0.7] : this.spec.palette.accent;
    for (let i = 0; i < count; i++) {
      const a = this._rnd() * Math.PI * 2;
      const sp = 1.6 + this._rnd() * 3.2;
      add.spawn({
        x, y, z,
        vx: Math.cos(a) * sp,
        vy: 1.2 + this._rnd() * 2.8,
        vz: Math.sin(a) * sp,
        life: 0.28 + this._rnd() * 0.26,
        size: 0.20 + this._rnd() * 0.14,
        sizeEnd: 0.05,
        glyph: SPARK_GLYPHS[i % SPARK_GLYPHS.length],
        color: c,
        colorEnd: [0.22, 0.20, 0.16],
        alpha: 0.95,
        alphaEnd: 0,
        gravity: -8,
        drag: 2.2,
      });
    }
  }

  dispose() {
    this._projectiles.length = 0;
    this._seals.length = 0;
    this._rings.length = 0;
    this.rig?.dispose?.();
  }
}
