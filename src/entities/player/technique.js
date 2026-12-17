import { clamp } from '../../core/math.js';
import { RESULT } from '../../combat/rules.js';
import { ACTIVE_TECHNIQUE_IDS, DEFAULT_TECHNIQUE, TECHNIQUE_TUNE, getTechnique } from '../../game/techniques.js';

// Active Spirit Techniques & Meter (Paper Double, Skybreak Cut, Veiled Shell).
// Owns Spirit gauge, active technique execution, decoy target indirection, and world-atlas glyph FX.
// Uses a private LCG stream and zero Three.js object allocations so seeded boss AI stays deterministic.

let tseed = 0x71ce4b23;
const rnd = () => (tseed = (Math.imul(tseed, 1664525) + 1013904223) >>> 0) / 4294967296;
const R = (a, b) => a + rnd() * (b - a);

const PAPER_GLYPHS = ['|', '/', '\\', '*', '+'];
const SKY_GLYPHS = ['^', '*', '=', '-', '/'];
const VEIL_GLYPHS = ['O', '+', '|', '·'];

const COL = {
  paperCore: [2.8, 2.35, 1.5],
  paperEnd: [1.4, 0.35, 0.12],
  skyCore: [1.8, 3.2, 4.4],
  skyEnd: [0.15, 0.55, 1.8],
  veilCore: [2.1, 2.45, 3.8],
  veilEnd: [0.35, 0.25, 1.2],
};

const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export class PlayerTechnique {
  constructor(player) {
    this.p = player;
    this.maxSpirit = TECHNIQUE_TUNE.max;
    this.spirit = TECHNIQUE_TUNE.start;
    this.cooldown = 0;

    let full = false;
    try {
      full = new URLSearchParams(globalThis.location?.search ?? '').get('techGauge') === 'full';
    } catch {
      full = false;
    }
    this._startFull = full;

    this.decoy = { active: false, x: 0, y: 0, z: 0, yaw: 0, t: 0, dur: 4.5, fxT: 0 };
    this.ward = { active: false, t: 0, dur: 3.2, rot: 0, fxT: 0 };
    this.flash = { active: false, t: 0, dur: 0.58, hit: false, sx: 0, sz: 0, fx: 0, fz: 1 };

    this._decoyPos = { x: 0, y: 0, z: 0 };
    this._decoyVel = { x: 0, y: 0, z: 0 };
    this._decoyTarget = {
      position: this._decoyPos,
      vel: this._decoyVel,
      yaw: 0,
      decoy: true,
      getChestPos: (out) => {
        if (out?.set) out.set(this._decoyPos.x, this._decoyPos.y + 1.15, this._decoyPos.z);
        return out;
      },
      lockPoint: (out) => {
        if (out?.set) out.set(this._decoyPos.x, this._decoyPos.y + 1.15, this._decoyPos.z);
        return out;
      },
    };
    this._hitPt = { x: 0, y: 0.9, z: 0 };
    this._hitDir = { x: 0, z: 1 };
    this.reset(true);
  }

  reset(quiet = false) {
    this.cooldown = 0;
    this.decoy.active = false;
    this.decoy.t = 0;
    this.ward.active = false;
    this.ward.t = 0;
    this.flash.active = false;
    this.flash.t = 0;
    this.setSpirit(this._startFull ? this.maxSpirit : TECHNIQUE_TUNE.start, quiet);
  }

  /** Active technique id equipped via game.technique / cosmetics / unlocks, or null if none. */
  activeId() {
    const g = this.p.game;
    if (g.technique === null) return null;
    if (typeof g.technique === 'string' && ACTIVE_TECHNIQUE_IDS.includes(g.technique)) return g.technique;
    if (typeof g.cosmetics?.activeTechnique === 'function') return g.cosmetics.activeTechnique();
    if (g.cosmetics?.free) return DEFAULT_TECHNIQUE;
    const u = g.unlocks;
    if (!u) return null;
    for (const id of ACTIVE_TECHNIQUE_IDS) if (u.has?.(id)) return id;
    return null;
  }

  activeDef() {
    return getTechnique(this.activeId());
  }

  setSpirit(v, quiet = false) {
    const next = clamp(fin(v, 0), 0, this.maxSpirit);
    const prev = this.spirit;
    this.spirit = next;
    if (!quiet && Math.abs(next - prev) > 1e-4) {
      this.p._emit?.('player:spirit', { spirit: next, max: this.maxSpirit });
    }
    return next;
  }

  gain(amount) {
    if (!(amount > 0) || !this.p.alive) return 0;
    const prev = this.spirit;
    const mult = this.p?.isBuildcraftAllowed?.() ? (this.p?.buildMod?.spiritGainMult ?? this.p?.weaponFx?.spiritMult ?? 1) : (this.p?.weaponFx?.spiritMult ?? 1);
    this.setSpirit(prev + amount * mult);
    return this.spirit - prev;
  }

  costFor(def) {
    const base = fin(def?.cost, 0);
    const mult = this.p?.isBuildcraftAllowed?.() ? (this.p?.buildMod?.techCostMult ?? 1) : 1;
    return Math.max(1, Math.round(base * mult));
  }

  canTrigger() {
    const p = this.p;
    if (!p.alive || !p.control || this.cooldown > 0 || this.flash.active) return false;
    if (['dead', 'knockdown', 'guardBreak', 'plunge', 'flurry', 'lock', 'heal'].includes(p.state)) return false;
    const def = this.activeDef();
    if (!def) return false;
    if (!p.game.cosmetics?.free && p.game.unlocks && !p.game.unlocks.has?.(def.id) && p.game.technique !== def.id) {
      return false;
    }
    return this.spirit >= this.costFor(def);
  }

  trigger() {
    if (!this.canTrigger()) return false;
    const def = this.activeDef();
    if (!def) return false;
    this.setSpirit(this.spirit - this.costFor(def));
    this.cooldown = def.cooldown;
    if (this.p?.isBuildcraftAllowed?.()) this.p.game?.mastery?.recordSkillUse?.(def.id, 18);
    this.p._emit?.('player:technique', { id: def.id, phase: 'start', name: def.name });
    if (def.id === 'paperDouble') return this._startPaperDouble(def);
    if (def.id === 'skybreakCut') return this._startSkybreakCut(def);
    if (def.id === 'veiledWard') return this._startVeiledWard(def);
    return true;
  }

  /** Aggro indirection: returns pooled decoy target when Paper Double is active within pull range. */
  targetFor(attacker) {
    const D = this.decoy;
    if (!D.active) return null;
    const def = getTechnique('paperDouble');
    const ap = attacker?.position;
    if (ap && Number.isFinite(ap.x + ap.z)) {
      const dist = Math.hypot(D.x - ap.x, D.z - ap.z);
      if (dist > (def?.aggroRange ?? 18)) return null;
    }
    this._decoyPos.x = D.x;
    this._decoyPos.y = D.y;
    this._decoyPos.z = D.z;
    this._decoyTarget.yaw = D.yaw;
    return this._decoyTarget;
  }

  /** Called when an attacker's strike reaches the Paper Double decoy. Returns true if absorbed. */
  absorbDecoyBlow(attacker = null) {
    if (!this.decoy.active) return false;
    this._detonateDecoy('absorb', attacker);
    return true;
  }

  /** Veiled Shell interception in Player._takeHit (runs after parry/perfectDodge/i-frames). */
  interceptHit(hit) {
    const W = this.ward;
    if (!W.active) return null;
    const def = getTechnique('veiledWard');
    const kb = fin(hit.knockback, 0);
    const stream = !(kb > 0) && !hit.knockdown && fin(hit.damage, 0) <= 8;
    if (stream) {
      W.t = Math.max(0, W.t - (def?.streamCost ?? 0.55));
      if (W.t <= 0) W.active = false;
      this._wardSparks(0.45);
      return { handled: false, scale: 1 - (def?.streamReduction ?? 0.75) };
    }
    W.active = false;
    W.t = 0;
    const p = this.p;
    p.iframeT = Math.max(fin(p.iframeT, 0), def?.iframes ?? 0.24);
    p._guardGain?.(def?.guardGain ?? 15);
    this._wardBlast(def, hit.attacker ?? p.game.dragon ?? null);
    p._emit?.('player:technique', { id: 'veiledWard', phase: 'counter', name: def?.name ?? 'Veiled Shell' });
    return { handled: true, result: RESULT.BLOCKED };
  }

  update(dt) {
    if (!(dt > 0)) return;
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);

    // Paper Double tick + ambient paper talisman silhouette + timeout blast
    const D = this.decoy;
    if (D.active) {
      D.t -= dt;
      D.fxT -= dt;
      if (D.fxT <= 0) {
        D.fxT = 0.045;
        this._spawnDecoyFx();
      }
      if (D.t <= 0) this._detonateDecoy('expire', this.p.game.dragon ?? null);
    }

    // Skybreak Cut follow-through & arrival strike
    const F = this.flash;
    if (F.active) {
      F.t += dt;
      if (!F.hit && F.t >= 0.04) {
        F.hit = true;
        this._landSkybreak(getTechnique('skybreakCut'));
      }
      if (F.t >= F.dur) F.active = false;
    }

    // Veiled Shell orbital glyph dome
    const W = this.ward;
    if (W.active) {
      W.t -= dt;
      W.rot += dt * 3.8;
      W.fxT -= dt;
      if (W.fxT <= 0) {
        W.fxT = 0.04;
        this._spawnWardDome();
      }
      if (W.t <= 0) W.active = false;
    }
  }

  // ---------------------------------------------------------------- implementations
  _startPaperDouble(def) {
    const p = this.p, g = p.game;
    const ox = p.position.x, oz = p.position.z, oy = fin(p.position.y, 0);
    const yaw = p._aimYaw?.(p.yaw) ?? p.yaw;
    this.decoy.active = true;
    this.decoy.x = ox;
    this.decoy.y = oy;
    this.decoy.z = oz;
    this.decoy.yaw = yaw;
    this.decoy.t = def.duration;
    this.decoy.dur = def.duration;
    this.decoy.fxT = 0;

    // Step hero cleanly back out of danger
    const back = def.hopDist ?? 1.2;
    p.position.x = ox - Math.sin(yaw) * back;
    p.position.z = oz - Math.cos(yaw) * back;
    g.world?.resolve?.(p.position, 0.45, undefined, undefined, 'player');
    p.anim?.teleported?.();
    p.iframeT = Math.max(fin(p.iframeT, 0), def.iframes ?? 0.18);
    this._spawnDecoyFx(true);
    return true;
  }

  /** Nearest targetable point on `foe` (using hurtSpheres when available so giant wyrms & duelists match). */
  _foeGap(foe, x, z, outPt = null) {
    if (!foe || foe.mode === 'dead' || foe.state === 'dead') return null;
    const spheres = foe.hurtSpheres;
    let best = Infinity, part = 'body', bx = fin(foe.position?.x, x), by = 1.0, bz = fin(foe.position?.z, z);
    if (Array.isArray(spheres) && spheres.length) {
      for (const s of spheres) {
        if (!s || !Number.isFinite(s.x + s.z)) continue;
        const g = Math.max(0, Math.hypot(s.x - x, s.z - z) - fin(s.r, 0.45));
        if (g < best) {
          best = g;
          part = typeof s.part === 'string' && s.part ? s.part : 'body';
          bx = s.x;
          by = fin(s.y, 1.0);
          bz = s.z;
        }
      }
    }
    if (!Number.isFinite(best) && foe.position && Number.isFinite(foe.position.x + foe.position.z)) {
      best = Math.max(0, Math.hypot(foe.position.x - x, foe.position.z - z) - fin(foe.radius, 0.5));
    }
    if (!Number.isFinite(best)) return null;
    if (outPt) {
      outPt.x = bx;
      outPt.y = by;
      outPt.z = bz;
    }
    return { gap: best, part, x: bx, y: by, z: bz };
  }

  _detonateDecoy(reason, directFoe = null) {
    const D = this.decoy;
    if (!D.active) return;
    D.active = false;
    D.t = 0;
    const def = getTechnique('paperDouble'), g = this.p.game;
    const add = g.fx?.add, fire = g.fx?.fire;
    if (add) {
      for (let i = 0; i < 24; i++) {
        const a = R(0, Math.PI * 2), sp = R(2.2, 6.2);
        add.spawn({
          x: D.x + Math.cos(a) * 0.25,
          y: R(0.3, 1.5),
          z: D.z + Math.sin(a) * 0.25,
          vx: Math.cos(a) * sp,
          vy: R(1.2, 4.0),
          vz: Math.sin(a) * sp,
          life: R(0.24, 0.48),
          size: R(0.18, 0.34),
          glyph: PAPER_GLYPHS[i % PAPER_GLYPHS.length],
          color: COL.paperCore,
          endColor: COL.paperEnd,
        });
      }
    }
    if (fire) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        fire.spawn({
          x: D.x + Math.cos(a) * 0.6,
          y: R(0.15, 0.8),
          z: D.z + Math.sin(a) * 0.6,
          vx: Math.cos(a) * 4.8,
          vy: R(0.5, 2.2),
          vz: Math.sin(a) * 4.8,
          life: R(0.28, 0.46),
          size: R(0.24, 0.42),
          temp: 0.9,
        });
      }
    }
    g.shake?.(0.22);

    const foe = directFoe ?? g.dragon;
    const hit = this._foeGap(foe, D.x, D.z, this._hitPt);
    const rad = (def?.radius ?? 2.6) + 0.8;
    if (hit && (reason === 'absorb' || hit.gap <= rad)) {
      const l = Math.max(1e-3, Math.hypot(hit.x - D.x, hit.z - D.z));
      this._hitDir.x = (hit.x - D.x) / l;
      this._hitDir.z = (hit.z - D.z) / l;
      const dealt = fin(foe.takeHit?.({
        damage: def?.damage ?? 28,
        part: hit.part,
        point: this._hitPt,
        dir: this._hitDir,
        poise: def?.posture ?? 45,
        heavy: true,
        crit: false,
        exact: true,
      }), 0);
      if (typeof foe.addPosture === 'function') foe.addPosture(def?.posture ?? 45);
      this.p._emit?.('player:hitDragon', { damage: dealt, part: hit.part, point: this._hitPt, heavy: true, crit: false, kind: 'technique' });
    }
    this.p._emit?.('player:technique', { id: 'paperDouble', phase: 'burst', name: def?.name ?? 'Paper Double', reason });
  }

  _startSkybreakCut(def) {
    const p = this.p, g = p.game, dr = g.dragon;
    const yaw = p._aimYaw?.(p.yaw) ?? p.yaw;
    p.yaw = yaw;
    p.object3d.rotation.y = yaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const sx = p.position.x, sz = p.position.z;

    let dist = def.dashDist ?? 7.5;
    const lockHit = this._foeGap(dr, sx + fx * 3, sz + fz * 3);
    if (lockHit) {
      const dx = lockHit.x - sx, dz = lockHit.z - sz;
      const along = dx * fx + dz * fz;
      const across = Math.abs(dx * fz - dz * fx);
      if (along > 0.5 && along <= dist + 1.5 && across <= 3.0) {
        dist = Math.max(2.6, Math.min(dist, along - 0.7));
      }
    }

    p.position.x = sx + fx * dist;
    p.position.z = sz + fz * dist;
    g.world?.resolve?.(p.position, 0.45, undefined, undefined, 'player');
    p.anim?.teleported?.();
    p.iframeT = Math.max(fin(p.iframeT, 0), def.iframes ?? 0.24);
    p.ghostFx = Math.max(fin(p.ghostFx, 0), 0.9);
    p.atk = null;
    p.vel.x = p.vel.z = 0;
    p._enter?.('ghostep', 'ghostep', 0.04);

    this.flash = { active: true, t: 0, dur: def.duration ?? 0.58, hit: false, sx, sz, fx, fz };

    // Cyan sonic trail along the blink corridor
    const add = g.fx?.add;
    if (add) {
      for (let i = 0; i <= 14; i++) {
        const u = i / 14;
        add.spawn({
          x: sx + (p.position.x - sx) * u + R(-0.18, 0.18),
          y: R(0.45, 1.35),
          z: sz + (p.position.z - sz) * u + R(-0.18, 0.18),
          vx: fx * 2.5 + R(-0.8, 0.8),
          vy: R(-0.2, 0.8),
          vz: fz * 2.5 + R(-0.8, 0.8),
          life: R(0.18, 0.34),
          size: R(0.16, 0.3),
          glyph: SKY_GLYPHS[i % SKY_GLYPHS.length],
          color: COL.skyCore,
          endColor: COL.skyEnd,
        });
      }
    }
    return true;
  }

  _landSkybreak(def) {
    const p = this.p, g = p.game, dr = g.dragon;
    const rad = def?.radius ?? 2.6;
    const add = g.fx?.add;
    if (add) {
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        add.spawn({
          x: p.position.x + Math.cos(a) * 0.4,
          y: 0.9,
          z: p.position.z + Math.sin(a) * 0.4,
          vx: Math.cos(a) * 6.5,
          vy: R(-0.2, 1.6),
          vz: Math.sin(a) * 6.5,
          life: 0.28,
          size: 0.24,
          glyph: SKY_GLYPHS[i % SKY_GLYPHS.length],
          color: COL.skyCore,
          endColor: COL.skyEnd,
        });
      }
    }
    g.shake?.(0.28);

    // Clear nearby enemy projectiles in the shockwave corridor
    const bullets = dr?.bullets?.list;
    if (Array.isArray(bullets)) {
      for (const b of bullets) {
        if (!b || !b.alive) continue;
        if (Math.hypot(b.x - p.position.x, b.z - p.position.z) <= rad + 1.2) b.alive = false;
      }
    }

    const hit = this._foeGap(dr, p.position.x, p.position.z, this._hitPt);
    if (hit && hit.gap <= rad + 1.1) {
      this._hitDir.x = this.flash.fx;
      this._hitDir.z = this.flash.fz;
      const dmg = fin(dr.takeHit?.({
        damage: def?.damage ?? 95,
        part: hit.part,
        point: this._hitPt,
        dir: this._hitDir,
        poise: def?.posture ?? 90,
        heavy: true,
        crit: true,
      }), 0);
      if (typeof dr.addPosture === 'function') dr.addPosture(def?.posture ?? 90);
      p._emit?.('player:hitDragon', { damage: dmg, part: hit.part, point: this._hitPt, heavy: true, crit: true, kind: 'technique' });
    }
    p._emit?.('player:technique', { id: 'skybreakCut', phase: 'hit', name: def?.name ?? 'Skybreak Cut' });
  }

  _startVeiledWard(def) {
    this.ward = { active: true, t: def.duration ?? 3.2, dur: def.duration ?? 3.2, rot: 0, fxT: 0 };
    this._spawnWardDome();
    return true;
  }

  _wardBlast(def, foe) {
    const p = this.p, g = p.game;
    this._wardSparks(1.4);
    g.shake?.(0.25);
    const target = foe ?? g.dragon;
    const hit = this._foeGap(target, p.position.x, p.position.z, this._hitPt);
    const rad = (def?.radius ?? 3.2) + 1.0;
    if (hit && hit.gap <= rad) {
      const l = Math.max(1e-3, Math.hypot(hit.x - p.position.x, hit.z - p.position.z));
      this._hitDir.x = (hit.x - p.position.x) / l;
      this._hitDir.z = (hit.z - p.position.z) / l;
      const dmg = fin(target.takeHit?.({
        damage: def?.damage ?? 45,
        part: hit.part,
        point: this._hitPt,
        dir: this._hitDir,
        poise: def?.posture ?? 85,
        heavy: true,
        crit: false,
        exact: true,
      }), 0);
      if (typeof target.addPosture === 'function') target.addPosture(def?.posture ?? 85);
      p._emit?.('player:hitDragon', { damage: dmg, part: hit.part, point: this._hitPt, heavy: true, crit: false, kind: 'technique' });
    }
  }

  _spawnDecoyFx(burst = false) {
    const D = this.decoy, fx = this.p.game.fx;
    const alpha = fx?.alpha;
    if (!alpha) return;
    const count = burst ? 12 : 4;
    for (let i = 0; i < count; i++) {
      const h = (i / Math.max(1, count)) * 1.45 + 0.15;
      alpha.spawn({
        x: D.x + R(-0.22, 0.22),
        y: h,
        z: D.z + R(-0.22, 0.22),
        vx: R(-0.25, 0.25),
        vy: R(0.25, 0.85),
        vz: R(-0.25, 0.25),
        life: burst ? 0.35 : 0.22,
        size: R(0.14, 0.24),
        glyph: PAPER_GLYPHS[i % PAPER_GLYPHS.length],
        color: COL.paperCore,
        endColor: COL.paperEnd,
      });
    }
  }

  _spawnWardDome() {
    const W = this.ward, p = this.p, add = p.game.fx?.add;
    if (!add) return;
    for (let i = 0; i < 6; i++) {
      const a = W.rot + (i / 6) * Math.PI * 2;
      add.spawn({
        x: p.position.x + Math.cos(a) * 0.88,
        y: 0.45 + (i % 3) * 0.45,
        z: p.position.z + Math.sin(a) * 0.88,
        vx: -Math.sin(a) * 0.35,
        vy: 0.15,
        vz: Math.cos(a) * 0.35,
        life: 0.16,
        size: 0.16,
        glyph: VEIL_GLYPHS[i % VEIL_GLYPHS.length],
        color: COL.veilCore,
        endColor: COL.veilEnd,
      });
    }
  }

  _wardSparks(scale = 1) {
    const p = this.p, add = p.game.fx?.add;
    if (!add) return;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      add.spawn({
        x: p.position.x + Math.cos(a) * 0.55,
        y: R(0.4, 1.4),
        z: p.position.z + Math.sin(a) * 0.55,
        vx: Math.cos(a) * 4.5 * scale,
        vy: R(0.4, 2.2) * scale,
        vz: Math.sin(a) * 4.5 * scale,
        life: 0.28,
        size: 0.2,
        glyph: VEIL_GLYPHS[i % VEIL_GLYPHS.length],
        color: COL.veilCore,
        endColor: COL.veilEnd,
      });
    }
  }
}
