import * as THREE from 'three';
import { SkeletonMob, SKELETON_VARIANTS } from '../entities/enemies/skeleton/skeleton.js';
import { OpenWorldEnemy } from '../entities/enemies/openWorld/openWorldEnemy.js';
import { BESTIARY_SPECS } from '../entities/enemies/openWorld/bestiaryCatalog.js';
import { NpcSanctuary } from '../entities/npc/npcs.js';
import { LEVELS } from './index.js';
import { OPEN_ARMOR_STANDS } from '../world/openWorldLayout.js';
import { SandboxSession } from '../world/sandbox/sandboxSession.js';
import { DynamicLightingController } from '../render/lightingPresets.js';
import { OpenWorldWeatherController } from '../world/openWorldWeather.js';
import { toggleJapaneseCourtyardEnv } from '../world/japaneseTestSet.js';
import { SAMURAI_V1_COSTUME_ID, KATANA_V1_WEAPON_ID, SAMURAI_V1_LOADOUT } from '../entities/player/gear/samuraiV1.js';

const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

const TESTING_SANCTUARY_KIT = Object.freeze({
  letters: true,
  heroLines: true,
  printOwn: 0,
  printShade: 0,
});

/**
 * Sandbox Director mounted as `game.dragon` inside `?level=testing`.
 * Implements the shared combat target contract across zero or more summoned
 * Skeleton mobs without waking any boss encounter, saving records, or altering
 * the 9 boss worlds.
 */
export class TestingDirector {
  constructor(game) {
    this.game = game;
    this.name = 'SANDBOX PROVING GROUNDS';
    this.isTesting = true;
    this.perMobPoison = true;

    this.mobs = [];
    this.activeBoss = null;
    this.activeBossId = null;
    this._savedWorldCfg = null;
    this.foeLevel = 1;
    this.activeTarget = null;
    this.aiMode = 'spar';
    this.autoRespawn = false;
    this._lastVariant = 'skirmisher';
    this._seed = 0x51a7c301;
    this._pendingRespawn = [];

    this.phase = 1;
    this.phaseAt = [1];
    this.lives = { total: 1, left: 1 };
    this.state = 'explore';
    this.mode = 'idle';
    this.broken = false;
    this.position = new THREE.Vector3(0, 0, 11);
    this._v = new THREE.Vector3();
    this._spheres = [];
    this._circles = [];
    this._attached = false;
    this.npcs = new NpcSanctuary(game, { enabled: game?.level?.id === 'testing' });
    this.sandbox = null;
    this.maxHp = 180;
    this.hp = 180;
    this.maxPosture = 50;
    this.posture = 0;

    // Telemetry for Sandbox HUD readout
    this.totalHits = 0;
    this.totalDamage = 0;
    this.lastHitDamage = 0;
    this.dpsSamples = [];
    this.lighting = new DynamicLightingController();
    this.weather = new OpenWorldWeatherController({ autoWeatherCycle: false, autoEvents: false });
    this.clockSkySync = false;
    this.jpEnvActive = false;
    this._jpEnvInstanceIds = [];
  }

  get livingCount() {
    let n = 0;
    for (const m of this.mobs) if (m.isTargetable()) n++;
    if (this.activeBoss && !this._bossDead(this.activeBoss)) n++;
    return n;
  }

  get rig() {
    return this.activeBoss && !this._bossDead(this.activeBoss) ? (this.activeBoss.rig ?? null) : null;
  }

  get kit() {
    const b = this.activeBoss;
    return b && !this._bossDead(b) ? (b.kit ?? null) : TESTING_SANCTUARY_KIT;
  }

  get drawnPoint() {
    const b = this.activeBoss;
    return b && !this._bossDead(b) && typeof b.drawnPoint === 'function' ? ((out) => b.drawnPoint(out)) : undefined;
  }

  get drawScale() {
    const b = this.activeBoss;
    return b && !this._bossDead(b) ? fin(b.drawScale, 1) : 1;
  }

  _bossDead(b) {
    return !b || b.state === 'dead' || b.state === 'dying' || b.mode === 'dead' || b.hp <= 0;
  }

  setFoeLevel(lv) {
    this.foeLevel = Math.max(1, Math.min(50, Math.round(fin(lv, 1))));
    return this.foeLevel;
  }

  /** Ensure newly attached game.scene receives already-summoned mobs if any. */
  _attachMob(mob) {
    const scene = this.game?.scene;
    if (scene && mob.object3d && mob.object3d.parent !== scene) {
      scene.add(mob.object3d);
    }
  }

  /**
   * Summon 1 or more Skeleton mobs (`skirmisher`, `warrior`, `dummy`, `champion`, `caster`)
   * OR Bestiary / Spectral enemies (`crimson_revenant_v1`, `crimson_guardian_v1`, `corrupted_hollow_v1`, etc.)
   * near the player so they are ready to spar immediately.
   */
  summon({ variant = 'skirmisher', count = 1, aiMode = this.aiMode, level = this.foeLevel, nearPlayer = true } = {}) {
    const g = this.game;
    const isBestiary = !SKELETON_VARIANTS[variant] && !!BESTIARY_SPECS[variant];
    const norm = isBestiary ? variant : (SKELETON_VARIANTS[variant] ? variant : 'skirmisher');
    this._lastVariant = norm;
    const mode = norm === 'dummy' ? 'passive' : (aiMode || this.aiMode);
    const foeLv = Math.max(1, Math.min(50, Math.round(fin(level, this.foeLevel))));
    const p = g?.player?.position;
    const yawP = fin(g?.player?.yaw, 0);
    const anchorX = nearPlayer && p ? p.x + Math.sin(yawP) * 5.2 : 0;
    const anchorZ = nearPlayer && p ? p.z + Math.cos(yawP) * 5.2 : -2;

    const spawned = [];
    for (let i = 0; i < count; i++) {
      this._seed = (Math.imul(this._seed, 1664525) + 1013904223) >>> 0;
      const spread = count > 1 ? ((i - (count - 1) / 2) * 2.15) : 0;
      const rx = Math.cos(yawP);
      const rz = -Math.sin(yawP);
      const sx = anchorX + rx * spread;
      const sz = anchorZ + rz * spread + (count > 1 ? Math.abs(i - 1) * -0.9 : 0);
      const faceYaw = p ? Math.atan2(p.x - sx, p.z - sz) : 0;

      const mob = isBestiary
        ? new OpenWorldEnemy(g, {
            variant: norm,
            aiMode: mode,
            level: foeLv,
            x: sx,
            z: sz,
            yaw: faceYaw,
            seed: this._seed,
            U: g?.U,
          })
        : new SkeletonMob(g, {
            variant: norm,
            aiMode: mode,
            level: foeLv,
            x: sx,
            z: sz,
            yaw: faceYaw,
            seed: this._seed,
            U: g?.U,
          });
      if (isBestiary) mob.setAiMode = (m) => { mob.aiMode = m; };
      g?.world?.resolve?.(mob.position, mob.radius, g.CONFIG?.world?.dragonBound ?? 22, true);
      mob._syncSpheres();
      this._attachMob(mob);
      this.mobs.push(mob);
      spawned.push(mob);
    }

    if (spawned.length) {
      this.activeTarget = spawned[0];
      this._syncTargetStats(true);
    }
    return spawned;
  }

  /**
   * Summon any of the 9 main world Bosses inside the Testing arena for isolated practice.
   * Restores clean arena state when cleared without affecting Campaign boss records.
   */
  summonBoss(levelId, { level = this.foeLevel } = {}) {
    const g = this.game;
    const idx = LEVELS.findIndex((L) => L.id === levelId || L.aliases?.includes(levelId));
    if (idx < 0 || !g) return null;
    const spec = LEVELS[idx];
    this.clearAll();

    if (g.CONFIG?.world) {
      this._savedWorldCfg = { ...g.CONFIG.world };
      Object.assign(g.CONFIG.world, {
        arenaRadius: spec.world?.arenaRadius ?? g.CONFIG.world.arenaRadius ?? 18,
        dragonBound: spec.world?.dragonBound ?? g.CONFIG.world.dragonBound ?? 20,
        bossFloor: spec.world?.bossFloor ?? null,
      });
    }

    const boss = spec.createBoss(g);
    if (!boss) return null;
    const p = g.player?.position;
    const yawP = fin(g.player?.yaw, 0);
    const sx = p ? p.x + Math.sin(yawP) * 7.8 : 0;
    const sz = p ? p.z + Math.cos(yawP) * 7.8 : -4;
    if (boss.position) {
      boss.position.x = sx;
      boss.position.z = sz;
      boss.position.y = boss.position.y ?? 0;
    }
    if (typeof boss.yaw === 'number' && p) {
      boss.yaw = Math.atan2(p.x - sx, p.z - sz);
      if (boss.object3d) boss.object3d.rotation.y = boss.yaw;
    }
    g.world?.resolve?.(boss.position, fin(boss.radius, 0.7), g.CONFIG?.world?.dragonBound ?? 20, true);

    const foeLv = Math.max(1, Math.min(50, Math.round(fin(level, this.foeLevel))));
    if (foeLv > 1 && Number.isFinite(boss.maxHp)) {
      const hpMult = 1 + (foeLv - 1) * 0.12;
      boss.maxHp = Math.round(boss.maxHp * hpMult);
      boss.hp = boss.maxHp;
      if (Number.isFinite(boss.maxPosture)) boss.maxPosture = Math.round(boss.maxPosture * (1 + (foeLv - 1) * 0.06));
    }
    boss.level = foeLv;
    boss.isBoss = true;
    boss.bossId = spec.id;
    boss.expReward = Math.round((520 + idx * 180) * (1 + (foeLv - 1) * 0.15));
    boss._sandboxDeathEmitted = false;
    if (boss.state === 'sleeping') boss.state = 'combat';
    if (boss.mode === 'sleep') boss.mode = 'idle';

    this._attachMob(boss);
    this.activeBoss = boss;
    this.activeBossId = spec.id;
    this.activeTarget = null;
    this._syncTargetStats(true);
    return boss;
  }

  clearAll() {
    this._pendingRespawn.length = 0;
    for (const m of this.mobs) {
      m.object3d?.parent?.remove?.(m.object3d);
      m.dispose();
    }
    this.mobs.length = 0;
    if (this.activeBoss) {
      this.activeBoss.object3d?.parent?.remove?.(this.activeBoss.object3d);
      this.activeBoss.dispose?.();
      this.activeBoss = null;
      this.activeBossId = null;
    }
    if (this._savedWorldCfg && this.game?.CONFIG?.world) {
      Object.assign(this.game.CONFIG.world, this._savedWorldCfg);
      this._savedWorldCfg = null;
    }
    this.activeTarget = null;
    this.state = 'explore';
    this.mode = 'idle';
    this.broken = false;
    this._spheres.length = 0;
    this._circles.length = 0;
    this.game?.player?._setLock?.(false);
    this.game?.hud?.hideBossBar?.();
  }

  setAiMode(mode) {
    this.aiMode = mode === 'passive' || mode === 'active' ? mode : 'spar';
    for (const m of this.mobs) {
      if (m.variant !== 'dummy') m.setAiMode(this.aiMode);
    }
  }

  get hurtSpheres() {
    this._spheres.length = 0;
    if (this.activeBoss && !this._bossDead(this.activeBoss)) {
      for (const s of this.activeBoss.hurtSpheres ?? []) this._spheres.push(s);
    }
    for (const m of this.mobs) {
      if (!m.isTargetable()) continue;
      for (const s of m.hurtSpheres) this._spheres.push(s);
    }
    return this._spheres;
  }

  get bodyCircles() {
    this._circles.length = 0;
    if (this.activeBoss && !this._bossDead(this.activeBoss)) {
      for (const c of this.activeBoss.bodyCircles ?? []) this._circles.push(c);
    }
    for (const m of this.mobs) {
      if (!m.isTargetable()) continue;
      for (const c of m.bodyCircles) this._circles.push(c);
    }
    return this._circles;
  }

  _livingMobs() {
    return this.mobs.filter((m) => m.isTargetable());
  }

  _nearestMob(point = null) {
    const alive = this._livingMobs();
    if (!alive.length) return null;
    const p = point ?? this.game?.player?.position;
    if (!p || !Number.isFinite(p.x + p.z)) return alive[0];
    let best = alive[0];
    let bd = Infinity;
    for (const m of alive) {
      const dx = m.position.x - p.x;
      const dz = m.position.z - p.z;
      const d = dx * dx + dz * dz;
      if (d < bd) {
        bd = d;
        best = m;
      }
    }
    return best;
  }

  _resolveTarget(preferred = null, point = null) {
    if (preferred && typeof preferred.takeHit === 'function' && preferred.isTargetable?.()) return preferred;
    const near = this._nearestMob(point);
    if (near) return near;
    if (this.activeBoss && !this._bossDead(this.activeBoss)) return this.activeBoss;
    return this.activeTarget && this.activeTarget.isTargetable?.() ? this.activeTarget : null;
  }

  isTargetable() {
    return (this.activeBoss && !this._bossDead(this.activeBoss)) || this._livingMobs().length > 0;
  }

  lockPoint(out) {
    const t = this._resolveTarget(this.activeTarget);
    if (!t) return out.set(0, 1.2, -2);
    if (typeof t.lockPoint === 'function') return t.lockPoint(out);
    if (t.position) return out.set(t.position.x, t.position.y + 1.4, t.position.z);
    return out.set(0, 1.2, -2);
  }

  nearestPoint(from, out) {
    const t = this._resolveTarget(this.activeTarget, from);
    if (!t) return out.set(0, 1.1, -2);
    if (typeof t.nearestPoint === 'function') return t.nearestPoint(from, out);
    if (t.position) return out.set(t.position.x, t.position.y + 1.1, t.position.z);
    return out.set(0, 1.1, -2);
  }

  parryContact(cv, last) {
    const att = this._resolveTarget(this.game?.player?.lastAttacker ?? this.activeTarget, cv);
    return att?.parryContact?.(cv, last) ?? null;
  }

  onParried(info = {}) {
    const t = this._resolveTarget(info?.attacker ?? this.activeTarget);
    if (!t) return;
    this.activeTarget = t;
    t.onParried(info);
    this._syncTargetStats(false);
  }

  onExecute(info = {}) {
    const t = this._resolveTarget(this.activeTarget);
    if (!t) return 0;
    this.activeTarget = t;
    const dealt = t.onExecute(info);
    this._recordTelemetry(dealt);
    this._syncTargetStats(false);
    return dealt;
  }

  addPosture(amount, info = {}) {
    const t = this._resolveTarget(info?.mob ?? this.activeTarget);
    if (!t) return false;
    const res = t.addPosture(amount);
    this._syncTargetStats(false);
    return res;
  }

  takeHit(info = {}) {
    const t = this._resolveTarget(info?.mob ?? null, info?.point ?? null);
    if (!t) return 0;
    this.activeTarget = t;
    const prevHp = t.hp;
    const dealt = t.takeHit(info);
    if (dealt > 0) this._recordTelemetry(dealt);
    if (prevHp > 0 && t.hp <= 0) {
      if (t.isBoss && !t._sandboxDeathEmitted) {
        t._sandboxDeathEmitted = true;
        this.game?.events?.emit?.('dragon:death', { killer: 'player', kind: 'boss', bossId: t.bossId, level: t.level, exp: t.expReward });
      } else if (!t.isBoss && this.autoRespawn) {
        this._pendingRespawn.push({ variant: t.variant, t: 1.6 });
      }
    }
    this._syncTargetStats(false);
    return dealt;
  }

  _recordTelemetry(dmg) {
    const now = fin(this.game?.realTime, 0);
    this.totalHits++;
    this.totalDamage += dmg;
    this.lastHitDamage = dmg;
    this.dpsSamples.push({ t: now, dmg });
    const cut = now - 5;
    while (this.dpsSamples.length && this.dpsSamples[0].t < cut) this.dpsSamples.shift();
  }

  get recentDps() {
    const now = fin(this.game?.realTime, 0);
    const cut = now - 5;
    while (this.dpsSamples.length && this.dpsSamples[0].t < cut) this.dpsSamples.shift();
    if (!this.dpsSamples.length) return 0;
    let sum = 0;
    for (const s of this.dpsSamples) sum += s.dmg;
    const span = Math.max(1, now - this.dpsSamples[0].t);
    return Math.round(sum / Math.min(5, span));
  }

  _syncTargetStats(showBar = false) {
    const t = (this.activeTarget && (this.activeTarget.isBoss ? !this._bossDead(this.activeTarget) : this.activeTarget.isTargetable?.()))
      ? this.activeTarget
      : (this._nearestMob() ?? (this.activeBoss && !this._bossDead(this.activeBoss) ? this.activeBoss : null));
    this.activeTarget = t;
    const hud = this.game?.hud;
    if (!t) {
      this.state = 'explore';
      this.mode = 'idle';
      this.broken = false;
      this.hp = 0;
      this.posture = 0;
      const p = this.game?.player?.position;
      if (p) this.position.set(p.x * 0.5, 0, Math.max(4, Math.min(18, p.z)));
      if (hud?.bossOn) hud.hideBossBar?.();
      return;
    }
    const lvPrefix = (t.level && t.level > 1 && !String(t.name).startsWith('Lv.')) ? `Lv.${t.level} ` : '';
    this.name = `${lvPrefix}${t.name}`;
    this.maxHp = t.maxHp;
    this.hp = t.hp;
    this.maxPosture = t.maxPosture;
    this.posture = t.posture;
    this.broken = !!t.broken;
    this.state = t.state === 'explore' ? 'combat' : (t.state ?? 'combat');
    this.mode = t.mode ?? 'idle';
    if (t.position) this.position.copy(t.position);
    if (showBar && hud && !hud.bossOn) {
      hud.showBossBar(this.name);
    } else if (hud?.bossOn && hud.bossName) {
      hud.bossName.textContent = String(this.name).toUpperCase();
    }
  }

  getOrCreateSandbox() {
    if (!this.sandbox && this.game) {
      this.sandbox = new SandboxSession(this.game);
      this.sandbox.ensureMounted();
    }
    return this.sandbox;
  }

  toggleJapaneseEnv(enable) {
    return toggleJapaneseCourtyardEnv(this, enable);
  }

  setLightingPreset(mode, instant = false) {
    if (mode !== 'default') this.clockSkySync = false;
    return this.lighting?.setMode?.(mode, instant) ?? 'default';
  }

  /** Set or advance the Testing world 24h clock and optionally sync Testing atmosphere sky. */
  setWorldTime(targetOrDelta, { relative = false, enableSky = true } = {}) {
    if (!this.weather) return null;
    if (relative) this.weather.advanceHours?.(Number(targetOrDelta) || 0);
    else this.weather.setTimeOfDay?.(targetOrDelta);
    if (enableSky) {
      this.clockSkySync = true;
      if (this.lighting && this.lighting.mode !== 'default') {
        this.lighting.setMode('default', true);
      }
      this._applyClockSky(1);
    }
    return this.weather.hour;
  }

  setClockSpeed(mult = 1) {
    return this.weather?.setTimeSpeed?.(mult) ?? 1;
  }

  toggleClockPause(force) {
    return this.weather?.togglePause?.(force) ?? false;
  }

  setClockSkySync(on) {
    this.clockSkySync = !!on;
    if (this.clockSkySync) {
      if (this.lighting && this.lighting.mode !== 'default') this.lighting.setMode('default', true);
      this._applyClockSky(1);
    }
    return this.clockSkySync;
  }

  _applyClockSky(blendK = 1) {
    const U = this.game?.U;
    const sky = this.weather?.sky;
    if (!U || !sky || !this.clockSkySync) return;
    const k = Math.max(0, Math.min(1, blendK));
    const lerpC = (dst, arr) => {
      if (!dst || !arr) return;
      dst.r += (arr[0] - dst.r) * k;
      dst.g += (arr[1] - dst.g) * k;
      dst.b += (arr[2] - dst.b) * k;
    };
    lerpC(U.uMoonColor?.value, sky.moonColor);
    lerpC(U.uAmbient?.value, sky.ambient);
    lerpC(U.uFogColor?.value, sky.fogColor);
    if (U.uMoonDir?.value && sky.moonDir) {
      U.uMoonDir.value.set(sky.moonDir[0], sky.moonDir[1], sky.moonDir[2]).normalize();
    }
    if (U.uFogNear && Number.isFinite(sky.fogNear)) U.uFogNear.value += (sky.fogNear - U.uFogNear.value) * k;
    if (U.uFogFar && Number.isFinite(sky.fogFar)) U.uFogFar.value += (sky.fogFar - U.uFogFar.value) * k;
  }

  /** Structured live Testing checklist for HUD QUESTS [Y] tracker. */
  getQuestTrackerEntries() {
    const living = this.livingCount;
    const boss = this.activeBoss && !this._bossDead(this.activeBoss) ? this.activeBoss : null;
    const jpOn = !!this.jpEnvActive;
    const samOn = !!this.game?.player?.loadout?.weapon?.includes?.('katanaV1');
    const entries = [
      {
        id: 'sandbox_trials',
        title: 'Sandbox Proving Grounds',
        steps: [
          { done: this.totalHits > 0, text: `Land Strikes & Deflects (${this.totalHits} hits)` },
          { done: living > 0, text: living > 0 ? `Engaging ${living} summoned foe(s)` : 'Summon Mobs or Bosses [T]' },
          { done: jpOn, text: jpOn ? 'Japanese Courtyard Env Active' : 'Inspect Waterfall & Clock [T]' },
        ],
      },
    ];
    if (boss) {
      entries.push({
        id: 'sandbox_boss',
        title: `Practice · ${boss.name ?? this.activeBossId ?? 'Keeper'}`,
        steps: [
          { done: false, text: `HP ${Math.max(0, Math.round(boss.hp))}/${Math.round(boss.maxHp || 1)}` },
        ],
      });
    } else if (samOn) {
      entries.push({
        id: 'sandbox_samurai',
        title: 'Samurai V1 × Katana V1',
        steps: [{ done: true, text: 'Exclusive Moveset & Aura Ready' }],
      });
    }
    return entries;
  }

  setWindPreset(preset) {
    return this.game?.world?.life?.wind?.setOverride?.(preset) ?? 'auto';
  }

  /** Transiently equip or reset Samurai V1 × Katana V1 in Testing without polluting Campaign saves. */
  equipSamuraiV1Set(mode = 'both') {
    const g = this.game;
    const p = g?.player;
    if (!p) return false;
    if (mode === 'both') {
      p.look = SAMURAI_V1_COSTUME_ID;
      p.setLoadout({ ...SAMURAI_V1_LOADOUT });
      if (g) {
        g.heroLook = SAMURAI_V1_COSTUME_ID;
        g.heroLoadout = p.loadout;
        g.swordLook = 'katanaV1';
      }
      return true;
    }
    if (mode === 'costume') {
      const keepW = p.loadout?.weapon ?? 'wanderer.sword';
      p.look = SAMURAI_V1_COSTUME_ID;
      p.setLoadout({ ...SAMURAI_V1_LOADOUT, weapon: keepW });
      if (g) {
        g.heroLook = SAMURAI_V1_COSTUME_ID;
        g.heroLoadout = p.loadout;
      }
      return true;
    }
    if (mode === 'weapon') {
      p.equip('weapon', KATANA_V1_WEAPON_ID);
      if (g) {
        g.heroLoadout = p.loadout;
        g.swordLook = 'katanaV1';
      }
      return true;
    }
    if (mode === 'reset') {
      p.look = 'shroud';
      p.setLoadout({
        head: null, shoulders: null, cape: null, chest: 'wanderer.coat',
        gloves: 'wanderer.gloves', legs: null, boots: 'wanderer.boots', weapon: 'wanderer.sword',
      });
      if (g) {
        g.heroLook = 'shroud';
        g.heroLoadout = p.loadout;
        g.swordLook = 'today';
      }
      return true;
    }
    return false;
  }

  interactPrompt(pos) {
    const npcP = this.npcs?.interactPrompt?.(pos);
    if (npcP) return npcP;
    const stand = OPEN_ARMOR_STANDS.find((s) => s.testing);
    if (stand && pos && Math.hypot(pos.x - stand.x, pos.z - stand.z) <= 4.4) {
      return '[@interact] Inspect Armor Stand · Outfits & Weapons';
    }
    const extraIts = this.sandbox?.interactables;
    if (extraIts?.length && pos) {
      for (const it of extraIts) {
        if (Math.hypot(pos.x - it.x, pos.z - it.z) <= (it.radius ?? 3.6)) {
          return `[@interact] ${it.label ?? it.title ?? 'Inspect Sandbox Object'}`;
        }
      }
    }
    return null;
  }

  triggerNpcInteract(pos, game = this.game) {
    const hit = this.npcs?.nearest?.(pos);
    if (hit) return game?.hud?.npcDialogUi?.open?.(hit.def) ?? true;
    const stand = OPEN_ARMOR_STANDS.find((s) => s.testing);
    if (stand && pos && Math.hypot(pos.x - stand.x, pos.z - stand.z) <= 4.4) {
      return game?.hud?.armorStandUi?.open?.() ?? true;
    }
    const extraIts = this.sandbox?.interactables;
    if (extraIts?.length && pos) {
      for (const it of extraIts) {
        if (Math.hypot(pos.x - it.x, pos.z - it.z) <= (it.radius ?? 3.6)) {
          game?.hud?.banner?.(it.title ?? it.label ?? 'SANDBOX INTERACTION', it.body ?? it.lore ?? 'Verified interactive fixture.', 2.6);
          return true;
        }
      }
    }
    return false;
  }

  update(dt) {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    this.npcs?.update?.(dt, this.game?.player?.position ?? null);
    this.sandbox?.update?.(dt);
    this.weather?.update?.(dt, this.game);
    this.lighting?.update?.(dt, this.game);
    if (this.clockSkySync && (!this.lighting?.active || this.lighting?.mode === 'default')) {
      this._applyClockSky(1 - Math.exp(-dt * 2.8));
    }
    // Delayed auto-respawn queue for rapid practice
    for (let i = this._pendingRespawn.length - 1; i >= 0; i--) {
      this._pendingRespawn[i].t -= dt;
      if (this._pendingRespawn[i].t <= 0) {
        const job = this._pendingRespawn.splice(i, 1)[0];
        if (this.autoRespawn) this.summon({ variant: job.variant, count: 1, nearPlayer: true });
      }
    }

    if (this.activeBoss) {
      const b = this.activeBoss;
      if (!this._attached || b.object3d?.parent !== this.game?.scene) this._attachMob(b);
      if (b.hp > 0 && b.mode !== 'dead' && b.state !== 'dead') {
        b.update?.(dt);
      } else {
        if (!b._sandboxDeathEmitted) {
          b._sandboxDeathEmitted = true;
          this.game?.events?.emit?.('dragon:death', { killer: 'player', kind: 'boss', bossId: b.bossId, level: b.level, exp: b.expReward });
        }
        b._deadT = (b._deadT ?? 0) + dt;
        if (b._deadT >= 1.2) {
          b.object3d?.parent?.remove?.(b.object3d);
          b.dispose?.();
          this.activeBoss = null;
          this.activeBossId = null;
        }
      }
    }

    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      if (!this._attached || m.object3d.parent !== this.game?.scene) this._attachMob(m);
      m.update(dt);
      if (m.mode === 'dead') {
        m.object3d?.parent?.remove?.(m.object3d);
        m.dispose();
        this.mobs.splice(i, 1);
      }
    }
    this._attached = true;

    // Gentle mob-to-mob separation so packs spread organically around the player
    for (let i = 0; i < this.mobs.length; i++) {
      const a = this.mobs[i];
      if (!a.isTargetable()) continue;
      for (let j = i + 1; j < this.mobs.length; j++) {
        const b = this.mobs[j];
        if (!b.isTargetable()) continue;
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const d = Math.hypot(dx, dz) || 0.001;
        const minD = a.radius + b.radius + 0.35;
        if (d < minD) {
          const push = (minD - d) * 0.5;
          a.position.x -= (dx / d) * push;
          a.position.z -= (dz / d) * push;
          b.position.x += (dx / d) * push;
          b.position.z += (dz / d) * push;
          a._syncSpheres();
          b._syncSpheres();
        }
      }
    }

    this._syncTargetStats(false);
  }

  attackLabel(id) {
    return id || 'Skeleton Strike';
  }

  victoryNote() {
    return null;
  }

  reset() {
    this.clearAll();
  }

  dispose() {
    this.clearAll();
    this.npcs?.dispose?.();
    this.sandbox?.dispose?.();
  }
}
