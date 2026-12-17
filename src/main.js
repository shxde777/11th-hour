import * as THREE from 'three';
import { CONFIG } from './core/config.js';
import { Input } from './core/input.js';
import { Events } from './core/events.js';
import { CameraRig, fovFor } from './core/cameraRig.js';
import { clamp, damp } from './core/math.js';
import { runFrame, FRAME_MAX } from './core/timestep.js';
import { createSharedUniforms } from './render/shaderLib.js';
import { createGlyphAtlas, loadFonts } from './render/glyphs.js';
import { Pipeline } from './render/pipeline.js';
import { resolveVisualProfile, CAMERA_PRESETS, CHAR_STYLE_IDS, REFLECTION_QUALITY_IDS, profileUrl, normalizeProfileId } from './render/visualProfile.js';
import { ENCHANT_IDS } from './entities/player/cinemaEnchantFx.js';
import { ELDER_SPELL_IDS } from './entities/player/weaponAbilities.js';
import { LightPool } from './render/lights.js';
import { GlyphParticles } from './render/particles.js';
import { FireField } from './render/fireField.js';
import { ShedDigits } from './render/shedDigits.js';
import { ImpactRipple } from './render/impactRipple.js';
import { DuelContact } from './combat/duelContact.js';
import { StreakFx } from './entities/player/streakFx.js';
import { TimeRip } from './entities/player/timeRip.js';
import { stampUpdate, stampClear } from './combat/impactStamp.js';
import { World } from './world/world.js';
import { Player } from './entities/player/player.js';
import { LEVELS, DEFAULT_LEVEL, getLevel, levelFromSearch, applyLevel, levelUrl, trainingUrl, withStage } from './levels/index.js';
import { Rush } from './game/rush.js';
import { Records } from './game/records.js';
import { Eligibility } from './game/eligibility.js';
import { HERO_LOOKS, LOOK_IDS, heroLookUrl } from './entities/player/gear/looks.js';
import { SWORD_PARAM } from './entities/player/gear/index.js';
import { Cosmetics } from './game/cosmetics.js';
import { Progression } from './game/progression.js';
import { Remembrances } from './game/remembrances.js';
import { Talismans } from './game/talismans.js';
import { Mastery } from './game/mastery.js';
import { CursedOaths } from './game/oaths.js';
import { BestiaryCodex } from './game/codex.js';
import { SaveStore, resolveBootSettings } from './game/save.js';
import { Hud } from './ui/hud.js';
import { ArmoryPreview } from './ui/armoryPreview.js';
import { TouchControls } from './ui/touch.js';
import { GamepadControls } from './ui/gamepad.js';
import { AudioEngine } from './audio/audio.js';
import { GameFlow } from './game/flow.js';
import { Lab } from './dev/lab.js';
import { STORE_BUILD } from './core/build.js';
import { applyDeviceMode, getDeviceChoice, wireDeviceHaptics } from './core/device.js';
import { CrashReporter } from './game/crashReport.js';
import { CoopManager } from './net/coopClient.js';
import { Unlocks } from './game/unlocks.js';
import { lookOf } from './entities/enemies/duelist/lookSwitch.js';
import { heroPrint } from './entities/enemies/duelist/heroPrint.js';
import { PerfReadout, perfFromSearch } from './dev/perfReadout.js';
import { bootStep, bootDone, bootFail, fontSheetReady, travelArrived, travelNote } from './ui/bootLoader.js';
import { precompile, warmDraw, warmMidFightFx } from './render/precompile.js';
import { Prefs, applyPrefs } from './game/prefs.js';
import { AutoQuality, FramePacer, gpuTimer, fpsCapOn, targetFpsLimit, autoFromSearch, capFromSearch, floorFromSearch, autoShadowFromSearch, liteAutoFromSearch, asyncBenchFromSearch, createAutoBench } from './render/autoQuality.js';

// Boot + main loop. Builds the shared `game` context every module receives (see ARCHITECTURE.md).

// The boot runs in named steps; between two the loading screen (index.html) repaints its bar
// (ui/bootLoader.js; no wait at all where there is no loading screen). Each step's share of the bar is
// its share of a boot measured with the CPU slowed four times (a phone's pace; the world is about
// 70 % of it); the first frame (every shader compiled) closes it.
const BOOT = { fonts: 0, renderer: 0.07, world: 0.08, hero: 0.82, boss: 0.85, interface: 0.87, shaders: 0.91 };
const BOOT_ORDER = Object.keys(BOOT);
const step = (name) => bootStep(name, BOOT[name], BOOT[BOOT_ORDER[BOOT_ORDER.indexOf(name) + 1]] ?? 1);

async function boot() {
  await step('fonts');
  await fontSheetReady();
  await loadFonts();
  await step('renderer');
  // the level (`?level=ash`; levels/index.js): its world overrides land in CONFIG.world before any
  // module reads them
  // (`?stage=lab`: the same boss on the training room, the lab stage)
  // a boss rush page (`?rush`; game/rush.js) plays the rush's current level, whatever ?level says
  let ss = null;
  try {
    ss = globalThis.sessionStorage ?? null;
  } catch {
    ss = null;
  }
  const rush = new Rush(ss, location.search);
  const level0 = withStage((rush.active && getLevel(rush.level)) || levelFromSearch(location.search), location.search);
  const level = !STORE_BUILD && /[?&]boss=hauler\b/.test(location.search) ? (await import('./entities/enemies/hauler/level.js')).withHauler(level0) : level0;
  applyLevel(level);
  const visualProfile = resolveVisualProfile(location.search, level);
  let ls = null;
  try {
    ls = globalThis.localStorage ?? null;
  } catch {
    ls = null;
  }
  let records;
  const save = new SaveStore(ls);
  save.hydrateFromWrapperSync();
  try {
    records = new Records(ls);
  } catch {
    records = new Records(null);
  }
  const campaignStore = level?.isCinemaWorld ? null : ls;
  const progression = new Progression(campaignStore);
  const remembrances = new Remembrances(campaignStore);
  const talismans = new Talismans(campaignStore);
  const mastery = new Mastery(campaignStore);
  const oaths = new CursedOaths(campaignStore);
  const codex = new BestiaryCodex(campaignStore);
  const bootSettings = resolveBootSettings(save, location.search);
  const unlocks = new Unlocks(ls, location.search);
  const cosmetics = new Cosmetics(ls, records, location.search, { unlocks });
  // the hero's outfit, blade, modular slot overrides, metal coating & technique (`gcd.cosmetics.v1` / URL params)
  const heroLook = cosmetics.activeLook();
  const swordLook = cosmetics.activeSword();
  const metalLook = cosmetics.activeMetal();
  const heroLoadout = cosmetics.activeLoadout();
  const technique = cosmetics.activeTechnique();
  const subWeapon = cosmetics.activeSubWeapon();

  const canvas = document.getElementById('game');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // final pass gamma-encodes itself
  renderer.setClearColor(0x000000, 1);

  const U = createSharedUniforms();
  U.uGlyphAtlas.value = createGlyphAtlas(renderer).texture;
  U.uSurfaceHero.value = visualProfile.surfaceHero;
  U.uCinemaHero.value = visualProfile.cinemaHero ?? 0;
  U.uCinemaPhysics.value = visualProfile.cinemaPhysics ?? 0;
  U.uCinemaVfx.value = visualProfile.cinemaVfx ?? 0;
  U.uCinemaMat.value = visualProfile.cinemaMat;
  U.uDgSuppressGrass.value = visualProfile.suppressGroundGrass ? 1 : 0;
  U.uCinemaGrass.value = visualProfile.cinemaGrass ? 1 : 0;

  const scene = new THREE.Scene();
  const fxScene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, 1, CONFIG.camera.near, level.isOpenWorld ? 420 : CONFIG.camera.far);
  if (level.isOpenWorld && U.uCullDist) U.uCullDist.value = 90;
  const pipeline = new Pipeline(renderer, scene, fxScene, camera, U);

  const game = {
    THREE,
    CONFIG,
    level,
    visualProfile,
    charStyle: visualProfile.charStyle,
    cameraPreset: visualProfile.cameraPreset,
    reflectionQuality: visualProfile.reflectionQuality ?? 'high',
    weaponEnchant: 'auto',
    setCinemaHero(enabled) {
      const on = !!enabled;
      if (this.U?.uCinemaHero) this.U.uCinemaHero.value = on ? 1 : 0;
      if (!on && this.U?.uHeroEnchant) this.U.uHeroEnchant.value.set(0, 0, 0, 0);
      if (this.player?.rig?.loadout) {
        this.player.setLoadout({ ...this.player.rig.loadout });
      }
      return on;
    },
    setCinemaPhysics(enabled) {
      const on = !!enabled;
      if (this.U?.uCinemaPhysics) this.U.uCinemaPhysics.value = on ? 1 : 0;
      return on;
    },
    setCinemaVfx(enabled) {
      const on = !!enabled;
      if (this.U?.uCinemaVfx) this.U.uCinemaVfx.value = on ? 1 : 0;
      if (!on) this.pipeline?.clearDistortions?.();
      return on;
    },
    setWeaponEnchant(id) {
      const next = ENCHANT_IDS.includes(id) ? id : 'auto';
      this.weaponEnchant = next;
      return next;
    },
    activeSpell: 'auto',
    setSpell(id) {
      const next = ELDER_SPELL_IDS.includes(id) ? id : 'auto';
      this.activeSpell = next;
      this.player?.weaponFx?.setActiveSpell?.(next);
      return next;
    },
    cycleSpell(step = 1) {
      const idx = Math.max(0, ELDER_SPELL_IDS.indexOf(this.activeSpell || 'auto'));
      const next = ELDER_SPELL_IDS[(idx + step + ELDER_SPELL_IDS.length) % ELDER_SPELL_IDS.length];
      return this.setSpell(next);
    },
    setCharStyle() {
      this.charStyle = 'ink';
      if (this.U?.uSurfaceHero) this.U.uSurfaceHero.value = 0;
      this.pipeline?.setCharStyle?.('ink');
      return 'ink';
    },
    setReflectionQuality(mode) {
      const next = REFLECTION_QUALITY_IDS.includes(mode) ? mode : 'high';
      this.reflectionQuality = next;
      this.pipeline?.setReflectionQuality?.(next);
      return next;
    },
    setHeightFog(enabled) {
      return this.pipeline?.setHeightFog?.(enabled ? (this.visualProfile?.heightFog ?? true) : null) ?? false;
    },
    spawnStudioAsset(asset, { x, z, scale = 1, yaw = 0 } = {}) {
      if (!asset || !this.world?.forest?.spawnStudioAsset) return null;
      const py = this.player?.yaw ?? 0;
      const px = (x ?? ((this.player?.position?.x ?? 0) + Math.sin(py) * 4.2));
      const pz = (z ?? ((this.player?.position?.z ?? 0) + Math.cos(py) * 4.2));
      return this.world.forest.spawnStudioAsset(asset, px, pz, this, { scale, yaw });
    },
    clearStudioAssets() {
      return this.world?.forest?.clearStudioAssets?.(this) ?? 0;
    },
    setCameraPreset(presetId, { smooth = true } = {}) {
      const p = CAMERA_PRESETS[presetId] ?? CAMERA_PRESETS.tactical;
      this.cameraPreset = p.id;
      const rig = this.cameraRig;
      if (rig && !rig.mobile) {
        const pitchRad = (p.pitchDeg * Math.PI) / 180;
        if (typeof rig.setFraming === 'function') {
          rig.setFraming({
            distance: p.distance,
            minDistance: p.minDistance,
            maxDistance: p.maxDistance,
            pitch: pitchRad,
            snap: !smooth,
          });
        } else {
          rig.pitch = pitchRad;
          rig.defaultDistance = p.distance;
          rig.minDistance = p.minDistance;
          rig.maxDistance = p.maxDistance;
          rig.targetDistance = p.distance;
        }
        if (!smooth && this.player?.position) rig.snap(this.player.position);
      }
      return p.id;
    },
    setVisualProfile(profileId, extra = {}) {
      const id = normalizeProfileId(profileId) ?? 'cinema_world_ascii';
      location.assign(profileUrl(id, location.href, extra));
    },
    // the stage picker (title screen, Lab): every level, and a reload into one of them
    levels: LEVELS.map((L) => ({ id: L.id, name: L.name, sub: L.sub, boss: L.boss })),
    arrived: travelArrived(level?.id),
    pickLevel(id, { begin = true } = {}) {
      travelNote(id, getLevel(id)?.name ?? null, begin);
      const next = levelUrl(id, location.href);
      if (begin === false) {
        const u = new URL(next);
        u.searchParams.delete('stage');
        u.searchParams.delete('lab');
        u.searchParams.delete('training');
        location.assign(u.toString());
        return;
      }
      location.assign(next);
    },
    openLab() {
      travelNote(DEFAULT_LEVEL.id, 'Training Room');
      location.assign(trainingUrl(location.href));
    },
    // saved records, whether this page's run counts, the boss rush (game/records.js, eligibility.js,
    // rush.js; ADR-179): the flow's recorder reads them, the title shows the bests
    save,
    records,
    cosmetics,
    remembrances,
    talismans,
    mastery,
    oaths,
    codex,
    eligibility: new Eligibility(location.search),
    rush,
    startRush() {
      return this.flow?.recorder?.startRush?.() ?? false;
    },
    heroLook,
    swordLook,
    metalLook,
    heroLoadout,
    technique,
    subWeapon,
    // the outfit, slot, metal & sword options: live Armory & Lab switching
    heroLooks: LOOK_IDS.map((id) => ({ id, name: HERO_LOOKS[id].name })),
    pickHeroLook(id, opts = {}) {
      if (opts?.fromArmory) {
        if (!this.cosmetics?.selectLook?.(id)) return false;
        this.player.look = id;
        this.player.setLoadout(this.cosmetics.activeLoadout());
        this.heroLook = this.player.look;
        this.heroLoadout = this.player.loadout;
      } else {
        this.player.setLook(id);
        this.heroLook = this.player.look;
      }
      try {
        if (opts?.fromArmory) {
          const u = new URL(location.href);
          u.searchParams.delete('heroLook');
          u.searchParams.delete('herolook');
          history.replaceState(history.state, '', u.toString());
        } else {
          history.replaceState(history.state, '', heroLookUrl(this.heroLook, location.href));
        }
      } catch {
        /* no history */
      }
      return true;
    },
    pickSword(id, opts = {}) {
      if (opts?.fromArmory && !this.cosmetics?.selectSword?.(id)) return false;
      const itemId = SWORD_PARAM[id];
      if (!itemId) return false;
      this.player.equip('weapon', itemId);
      this.swordLook = id;
      this.heroLoadout = this.player.loadout;
      try {
        if (opts?.fromArmory) {
          const u = new URL(location.href);
          u.searchParams.delete('sword');
          history.replaceState(history.state, '', u.toString());
        }
      } catch {
        /* no history */
      }
      return true;
    },
    pickGearSlot(slot, itemId, opts = {}) {
      if (opts?.fromArmory) {
        if (!this.cosmetics?.selectSlot?.(slot, itemId)) return false;
        this.player.setLoadout(this.cosmetics.activeLoadout());
        this.swordLook = this.cosmetics.activeSword();
      } else {
        this.player.equip(slot, itemId);
      }
      this.heroLoadout = this.player.loadout;
      try {
        if (opts?.fromArmory) {
          const u = new URL(location.href);
          u.searchParams.delete('heroLook');
          u.searchParams.delete('herolook');
          if (slot === 'weapon') u.searchParams.delete('sword');
          history.replaceState(history.state, '', u.toString());
        }
      } catch {
        /* no history */
      }
      return true;
    },
    pickMetal(id, opts = {}) {
      if (opts?.fromArmory && !this.cosmetics?.selectMetal?.(id)) return false;
      this.player.setMetal(id);
      this.metalLook = this.player.metal;
      try {
        if (opts?.fromArmory) {
          const u = new URL(location.href);
          u.searchParams.delete('metal');
          history.replaceState(history.state, '', u.toString());
        }
      } catch {
        /* no history */
      }
      return true;
    },
    pickTechnique(id, opts = {}) {
      if (opts?.fromArmory) {
        if (!this.cosmetics?.selectTechnique?.(id)) return false;
        this.technique = this.cosmetics.activeTechnique();
      } else {
        this.technique = id ?? null;
      }
      try {
        if (opts?.fromArmory) {
          const u = new URL(location.href);
          u.searchParams.delete('technique');
          history.replaceState(history.state, '', u.toString());
        }
      } catch {
        /* no history */
      }
      return true;
    },
    pickSubWeapon(id, opts = {}) {
      if (opts?.fromArmory) {
        if (!this.cosmetics?.selectSubWeapon?.(id)) return false;
        this.subWeapon = this.cosmetics.activeSubWeapon();
      } else {
        this.subWeapon = id ?? null;
      }
      this.player?.sub?.reset?.();
      try {
        if (opts?.fromArmory) {
          const u = new URL(location.href);
          u.searchParams.delete('sub');
          u.searchParams.delete('subweapon');
          history.replaceState(history.state, '', u.toString());
        }
      } catch {
        /* no history */
      }
      return true;
    },
    resetCosmetics() {
      this.cosmetics?.reset?.();
      this.player.look = this.cosmetics?.activeLook?.() ?? 'shroud';
      this.player.metal = this.cosmetics?.activeMetal?.() ?? 'as-forged';
      this.player.setLoadout(this.cosmetics?.activeLoadout?.() ?? HERO_LOOKS.shroud.loadout);
      this.heroLook = this.player.look;
      this.swordLook = this.cosmetics?.activeSword?.() ?? 'today';
      this.metalLook = this.player.metal;
      this.heroLoadout = this.player.loadout;
      this.technique = this.cosmetics?.activeTechnique?.() ?? null;
      this.subWeapon = this.cosmetics?.activeSubWeapon?.() ?? null;
      this.player?.sub?.reset?.();
      return true;
    },
    applySavedState() {
      this.records?.reload?.();
      this.unlocks?.reload?.();
      this.cosmetics?.reload?.();
      this.progression?.reload?.();
      this.remembrances?.reload?.();
      this.talismans?.reload?.();
      this.mastery?.reload?.();
      this.oaths?.reload?.();
      this.codex?.reload?.();
      this.dragon?._loadProgress?.();
      this.applyProgressionToPlayer?.();
      this.player?.syncBuildModifiers?.();
      this.input?.bindings?.reload?.();
      this.touch?.reload?.();
      this.hud?.newsUi?.reload?.();
      this.settings = resolveBootSettings(this.save, location.search);
      if (this.player && this.cosmetics) {
        this.player.look = this.cosmetics.activeLook();
        this.player.metal = this.cosmetics.activeMetal();
        this.player.setLoadout(this.cosmetics.activeLoadout());
        this.heroLook = this.player.look;
        this.swordLook = this.cosmetics.activeSword();
        this.metalLook = this.player.metal;
        this.heroLoadout = this.player.loadout;
        this.technique = this.cosmetics.activeTechnique();
        this.subWeapon = this.cosmetics.activeSubWeapon();
        this.player.sub?.reset?.();
      }
      if (this.audio) {
        this.audio.muted = !!this.settings.muted;
        this.audio._applyMaster?.(0.02);
        this.audio.setMusicVolume?.(this.settings.musicVol);
        this.audio.setSfxVolume?.(this.settings.sfxVol);
        this.audio.setInGameMusic?.(!!this.settings.inGameMusic);
        this.audio.setMenuMusic?.(this.settings.menuMusic !== false);
        this.audio.setIntroTrack?.(this.settings.introTrack ?? 0);
      }
      this.cameraRig?.setShakeScale?.(this.settings.shakeScale);
      this.autoQ?.reset?.();
      this.applyQuality?.();
      this.hud?.titleUi?.refreshRecords?.();
      this.hud?.pauseUi?.refresh?.();
      this.hud?.settingsUi?.refresh?.();
      return true;
    },
    renderer,
    scene,
    fxScene,
    camera,
    pipeline,
    U,
    events: new Events(),
    progression,
    applyProgressionToPlayer() {
      this.player?.syncProgression?.();
    },
    input: new Input(canvas),
    cameraRig: new CameraRig(camera),
    prefs: new Prefs(ls),
    lights: new LightPool(U),
    fx: {
      alpha: new GlyphParticles(U, { max: 3000, additive: false }),
      add: new GlyphParticles(U, { max: 7000, additive: true }),
      // fire, void fire, sparks and smoke as one body of heat printed in small digits (ADR-113)
      fire: new FireField(U, { max: 6000 }),
    },
    time: 0,
    realTime: 0,
    timeScale: 1,
    debugTimeScale: 1, // Lab-only multiplier on game time
    hitstopTimer: 0,
    hitstopScale: 1,
    freezeTimer: 0,
    slowMoTimer: 0,
    slowMoScale: 1,
    deviceMode: getDeviceChoice() ?? 'pc',
    crash: new CrashReporter(),
    mouseGround: new THREE.Vector3(),
    visualStep: true,
    state: 'title',
    settings: {
      ...bootSettings,
      autoQuality: bootSettings.autoQuality ?? autoFromSearch(location.search),
      autoShadow: autoShadowFromSearch(location.search),
      liteAuto: liteAutoFromSearch(location.search),
      fpsCap: bootSettings.fpsCap ?? capFromSearch(location.search),
    },
    /** Freeze-frame on impacts vs cinematic slow-mo: kept cleanly separate while maintaining `hitstopTimer` compat. */
    hitstop(seconds, scale = 0.04) {
      if (scale < 0.15) this.freezeTimer = Math.max(this.freezeTimer, seconds);
      else {
        this.slowMoTimer = Math.max(this.slowMoTimer, seconds);
        this.slowMoScale = Math.min(this.slowMoScale, scale);
      }
      this.hitstopTimer = Math.max(this.freezeTimer, this.slowMoTimer);
      this.hitstopScale = this.freezeTimer > 0 ? Math.min(this.hitstopScale, scale) : this.slowMoScale;
    },
    shake(amount) {
      this.cameraRig.addTrauma(amount);
    },
    /** A zoom punch: the camera jumps `m` metres closer and springs back (a blade's clash). */
    punch(m) {
      this.cameraRig.punch(m);
    },
    /** A directional kick: the picture is thrown `m` metres along world direction (x, y, z) as seen
     *  on screen and springs back (a landed cut). */
    kick(x, y, z, m) {
      this.cameraRig.kick(x, y, z, m);
    },
  };
  pipeline.registerParticles(game.fx.alpha);
  pipeline.registerParticles(game.fx.add);
  pipeline.registerFire(game.fx.fire);
  game.progression.events = game.events;
  game.remembrances.events = game.events;
  game.talismans.events = game.events;
  game.mastery.events = game.events;
  game.oaths.events = game.events;
  game.codex.events = game.events;
  const activeFoeId = () => game.dragon?.activeBossRegion?.id
    || game.player?.lockTarget?.speciesId
    || (!game.level?.isOpenWorld && !game.level?.isTesting ? game.level?.id : null);
  game.events.on('dragon:death', (d) => {
    if (game.state === 'title' || game.level?.isCinemaWorld || game.level?.isOpenWorld) return;
    if (!d?.kind && !game.rush?.active && !game.level?.isTesting && game.level?.id) {
      game.codex?.recordKill?.(game.level.id, game.flow?.stats?.attemptTime);
      game.remembrances?.obtain?.(game.level.id);
    }
    const isSkel = d?.kind === 'skeleton';
    const baseExp = isSkel ? 28 : 680;
    const baseEchoes = isSkel ? 42 : 480;
    const rewMult = game.coop?.scaling?.echoRewardMult ?? 1;
    const rawExp = Number.isFinite(d?.exp) ? d.exp : baseExp;
    const exp = Math.round(rawExp * rewMult);
    const echoes = Math.round((Number.isFinite(d?.echoes) ? d.echoes : Math.round(rawExp * 1.15) || baseEchoes) * rewMult);
    game.progression.grantExp(exp, isSkel ? 'skeleton' : 'boss');
    game.progression.addEchoes?.(echoes, isSkel ? 'skeleton' : 'boss');
    const healFrac = game.player?.progMod?.killHealFrac ?? 0;
    if (healFrac > 0 && game.player?.alive) {
      game.player.hp = Math.min(game.player.maxHp, game.player.hp + Math.round(game.player.maxHp * healFrac));
    }
    game.applyProgressionToPlayer();
  });
  game.events.on('player:weaponUpgrade', () => {
    game.audio?.playUiConfirm?.();
    game.applyProgressionToPlayer();
  });
  game.events.on('player:levelUp', () => {
    const p = game.player, add = game.fx?.add;
    if (p && add?.spawn) {
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        add.spawn({
          x: p.position.x + Math.cos(a) * 0.4,
          y: p.position.y + 0.3,
          z: p.position.z + Math.sin(a) * 0.4,
          vx: Math.cos(a) * 2.2,
          vy: 2.2 + (i % 4) * 0.8,
          vz: Math.sin(a) * 2.2,
          life: 0.72,
          size: 0.32,
          sizeEnd: 0.08,
          glyph: '*+o^'[i % 4],
          color: [2.0, 1.65, 0.45],
          colorEnd: [1.0, 0.55, 0.1],
          alpha: 0.95,
          alphaEnd: 0,
        });
      }
    }
    game.applyProgressionToPlayer();
  });
  game.events.on('dragon:postureBreak', (d) => {
    const p = game.dragon?.position;
    const x = d?.x ?? p?.x ?? game.player?.position?.x;
    const y = (d?.y ?? p?.y ?? game.player?.position?.y ?? 0) + 1.1;
    const z = d?.z ?? p?.z ?? game.player?.position?.z;
    if (Number.isFinite(x + y + z)) pipeline.pushDistortion?.(x, y, z, [1.28, 0.72, 0.25], 0.24, 0.42, 0.015);
    if (!game.rush?.active) {
      const id = activeFoeId();
      if (id) game.codex?.recordDefense?.(id, { postureBreak: true });
    }
  });
  game.events.on('player:parry', () => {
    if (game.rush?.active) return;
    const id = activeFoeId();
    if (id) game.codex?.recordDefense?.(id, { parry: true });
  });
  game.events.on('player:perfectDodge', () => {
    if (game.rush?.active) return;
    const id = activeFoeId();
    if (id) game.codex?.recordDefense?.(id, { perfectDodge: true });
  });
  game.events.on('player:attack', (d) => {
    if (!d?.quick || !game.player?.position) return;
    const pos = game.player.position;
    pipeline.pushDistortion?.(pos.x, pos.y + 1.0, pos.z, [0.55, 0.92, 1.35], 0.16, 0.25, 0.01);
  });
  game.fx.shed = new ShedDigits(game); // a struck or dissolving body sheds its letters (shedDigits.js)
  game.fx.ripple = new ImpactRipple(game); // a struck body's letters take the blow (impactRipple.js)
  game.fx.stamp = { clear: () => stampClear(game) }; // the hit printed at the contact (impactStamp.js)

  await step('world');
  game.world = new World(game);
  await step('hero');
  // what the hero has learned (ADR-146: One Breath, the Long Second, Paper Double, Skybreak Cut, Veiled Shell)
  game.unlocks = unlocks;
  game.audio = new AudioEngine(game);
  game.audio.muted = !!game.settings.muted;
  game.audio.setMusicVolume(game.settings.musicVol);
  game.audio.setSfxVolume(game.settings.sfxVol);
  game.audio.setInGameMusic?.(!!game.settings.inGameMusic);
  game.audio.setMenuMusic?.(game.settings.menuMusic !== false);
  game.audio.setIntroTrack?.(game.settings.introTrack ?? 0);
  game.cameraRig.setShakeScale(game.settings.shakeScale);
  game.player = new Player(game);
  game.fx.streak = new StreakFx(game); // the streak on the hero and in the world (player/streakFx.js)
  game.fx.rip = new TimeRip(game); // the flurry's cuts rip the picture (player/timeRip.js, ?rip=)
  pipeline.setSeenThrough(game.player.object3d); // he prints through what covers him (ADR-106)
  await step('boss');
  // the boss slot (ARCHITECTURE.md → Levels): the wyrm or the level's own boss; game.boss is the same
  game.dragon = level.createBoss(game);
  game.boss = game.dragon;
  if (STORE_BUILD || new URLSearchParams(location.search).get('duelContact') !== '0') game.duelContact = DuelContact.for(game);
  await step('interface');
  game.armoryPreview = new ArmoryPreview(game);
  game.events.on('state', ({ to }) => {
    if (to !== 'title' && !game.hud?.armorStandUi?.on) game.armoryPreview?.setActive?.(false);
  });
  game.coop = new CoopManager(game);
  game.hud = new Hud(game);
  game.hud._syncCoopBadge?.();
  game.gamepad = new GamepadControls(game); // inert until a pad is connected and used
  game.touch = new TouchControls(game); // inert on desktop; may pick the touch quality preset
  const chosenDev = getDeviceChoice();
  if (chosenDev) applyDeviceMode(game, chosenDev, { persist: false });
  game.setDeviceMode = (mode) => applyDeviceMode(game, mode, { persist: true });
  wireDeviceHaptics(game);
  game.crash.attachGlobalListeners();
  game.flow = new GameFlow(game);
  if (typeof addEventListener === 'function') {
    const syncNative = () => game.save?.syncWrapper?.();
    addEventListener('pagehide', syncNative);
    globalThis.document?.addEventListener?.('visibilitychange', () => {
      if (globalThis.document.visibilityState === 'hidden') syncNative();
    });
  }
  game.coop?.handlePostHudInit?.();
  game.lab = new Lab(game);
  // Seed Prefs audio/shake from SaveStore if saved, then apply prefs live on every change
  if (Number.isFinite(game.settings.musicVol) && game.prefs.values.music === 1 && game.settings.musicVol !== 1) game.prefs.set('music', Math.round(game.settings.musicVol * 10) / 10);
  if (Number.isFinite(game.settings.sfxVol) && game.prefs.values.sfx === 1 && game.settings.sfxVol !== 1) game.prefs.set('sfx', Math.round(game.settings.sfxVol * 10) / 10);
  if (Number.isFinite(game.settings.shakeScale) && game.prefs.values.shake === 1 && game.settings.shakeScale !== 1) game.prefs.set('shake', game.settings.shakeScale);
  applyPrefs(game);
  game.hud?.setLockOnRing?.(game.lockOnRing);
  game.hud?.setCinemaHud?.(game.cinemaHud);
  game.audio.setMusicVolume(game.settings.musicVol);
  game.audio.setSfxVolume(game.settings.sfxVol);
  game.prefs.onChange((changedId) => {
    applyPrefs(game);
    game.hud?.setLockOnRing?.(game.lockOnRing);
    game.hud?.setCinemaHud?.(game.cinemaHud);
    if (changedId === 'music' || changedId === null) {
      const m = game.prefs.get('music');
      game.settings.musicVol = m;
      game.save?.saveSettings?.({ musicVol: m });
    }
    if (changedId === 'sfx' || changedId === null) {
      const s = game.prefs.get('sfx');
      game.settings.sfxVol = s;
      game.save?.saveSettings?.({ sfxVol: s });
    }
    if (changedId === 'shake' || changedId === null) {
      const k = game.prefs.get('shake');
      game.settings.shakeScale = k;
      game.save?.saveSettings?.({ shakeScale: k });
    }
  });
  if (!STORE_BUILD && /[?&]hauler\b/.test(location.search)) {
    const { HaulerShow, haulerFromSearch } = await import('./dev/haulerShow.js');
    game.hauler = new HaulerShow(game, haulerFromSearch(location.search));
  }

  // AUTO quality (render/autoQuality.js, ADR-200): the render scale follows the frame time
  const screenRatio = () => Math.min(devicePixelRatio || 1, CONFIG.render.maxPixelRatio);
  game.autoQ = new AutoQuality(CONFIG.autoQuality, { cap: screenRatio(), floor: floorFromSearch(location.search), autoShadow: game.settings.autoShadow });
  let lastGrass = -1;
  const applyQuality = () => {
    const auto = game.settings.autoQuality ? game.autoQ : null;
    auto?.setCap(screenRatio());
    const q = auto ? auto.step : CONFIG.quality[game.settings.quality];
    if (q.grass !== lastGrass) {
      lastGrass = q.grass;
      game.world.setGrassQuality?.(q.grass);
    }
    pipeline.setShadowSize(q.shadow ?? CONFIG.render.shadowSize);
    const dpr = auto ? auto.scale : Math.min(q.dpr, devicePixelRatio || 1, CONFIG.render.maxPixelRatio);
    pipeline.setSize(innerWidth, innerHeight, dpr);
    // an upscaled canvas (LOW on a phone: a 1x render on a 3x screen) stays crisp: the hero's
    // 3x5 pixel letters blur into grey under the browser's smooth upscale
    game.renderer.domElement.style.imageRendering = dpr < (devicePixelRatio || 1) - 0.01 ? 'pixelated' : '';
    camera.aspect = innerWidth / innerHeight;
    camera.fov = fovFor(camera.aspect); // a window held upright opens the view (CONFIG.camera.portraitMaxFov)
    camera.updateProjectionMatrix();
  };
  game.applyQuality = applyQuality;
  applyQuality();
  pipeline.applyProfile?.(visualProfile);
  if (visualProfile.id !== 'hybrid_classic' && visualProfile.cameraPreset) game.setCameraPreset?.(visualProfile.cameraPreset, { smooth: false });
  addEventListener('resize', applyQuality);

  game.cameraRig.snap(game.player.position);
  // the first frame compiles every shader on screen: the loading screen's last step. They are started
  // all at once and compiled side by side first (render/precompile.js; `?precompile=0` as before)
  await step('shaders');
  if (lookOf('precompile', 'a') !== '0') {
    const pc0 = performance.now();
    const [n, nf] = await Promise.all([
      precompile(game.renderer, game.scene, game.camera, game.pipeline),
      game.fxScene ? precompile(game.renderer, game.fxScene, game.camera, null) : 0,
    ]);
    game.precompiled = { programs: n + nf, ms: Math.round(performance.now() - pc0) };
  }
  // the remains a break shows (a cracked floor, cut bamboo): on the GPU now, not in the fight (ADR-209)
  if (lookOf('warm', 'a') !== '0') {
    game.warmed = warmDraw(game.renderer, game.scene, game.camera);
    game.warmedFx = warmMidFightFx(game.renderer, game.scene, game.camera, game);
  }
  pipeline.onContextRestored = () => {
    if (lookOf('precompile', 'a') !== '0') precompile(game.renderer, game.scene, game.camera, game.pipeline);
    if (lookOf('warm', 'a') !== '0') {
      game.warmed = warmDraw(game.renderer, game.scene, game.camera);
      game.warmedFx = warmMidFightFx(game.renderer, game.scene, game.camera, game);
    }
  };

  // --- per-frame helpers
  const ray = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ndc = new THREE.Vector2();
  const focus = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const camFwd = new THREE.Vector3();
  const lock = new THREE.Vector3();

  const updateMouseGround = () => {
    ndc.set(game.input.mouse.ndcX, game.input.mouse.ndcY);
    ray.setFromCamera(ndc, camera);
    // (a landed cut's kick translates the camera and its look point: aim from the camera without it,
    // so the facing does not wobble with the picture; cameraRig.kickOff)
    const ko = game.cameraRig.kickOff;
    if (ko && !game.viewOverride) ray.ray.origin.sub(ko);
    if (ray.ray.intersectPlane(groundPlane, tmp)) game.mouseGround.copy(tmp);
  };

  const updateCameraFocus = (dt) => {
    const p = game.player.position;
    focus.copy(p);
    const d = game.dragon;
    let zoomOut = 0;
    if (game.player.lockOn && d && d.isTargetable?.()) {
      d.lockPoint(lock);
      focus.x = p.x + (lock.x - p.x) * 0.38;
      focus.z = p.z + (lock.z - p.z) * 0.38;
      zoomOut = clamp(Math.hypot(lock.x - p.x, lock.z - p.z) * 0.35 - 2, 0, 12);
    } else {
      // gentle look-ahead toward the mouse
      const mx = clamp(game.mouseGround.x - p.x, -8, 8);
      const mz = clamp(game.mouseGround.z - p.z, -8, 8);
      focus.x += mx * 0.18;
      focus.z += mz * 0.18;
    }
    if (game.flow.cameraOverride) {
      const o = game.flow.cameraOverride;
      focus.lerp(o.focus, o.weight);
      zoomOut = Math.max(zoomOut, o.zoom ?? 0);
    }
    // duel framing (after the flow's boss framing, which only ever pulls out): within a duelist's
    // reach the camera eases in (its TUNING.camera: `zoom` m at the desktop distance, scaled for the
    // phone's closer camera; gone `fade` m past `within`)
    const DC = d?.T?.camera;
    if (DC && game.state === 'boss' && d.isTargetable?.() && game.player.alive !== false) {
      const dist = Math.hypot(d.position.x - p.x, d.position.z - p.z);
      const k = 1 - clamp((dist - DC.within) / Math.max(0.5, DC.fade ?? 4), 0, 1);
      zoomOut += DC.zoom * k * (game.cameraRig.defaultDistance / CONFIG.camera.distance);
    }
    // (a boss that leaves the floor asks the camera back so both stay in frame: Xin Yi's flight, ADR-156)
    const pull = d?.cameraPull;
    if (Number.isFinite(pull) && pull > 0) zoomOut += pull;
    game.cameraRig.extraZoom = damp(game.cameraRig.extraZoom, zoomOut, 2.5, dt);
    game.cameraRig.update(dt, focus);
  };

  // View override (Lab model viewer; ARCHITECTURE.md → Lab → Model viewer):
  //   game.viewOverride = { pos, target, focus? } | null   (Vector3-likes, world metres)
  // applied AFTER the rig update: the camera sits at `pos` looking at `target`, and the fog centre,
  // light selection and shadow box follow `focus` (default `target`) instead of the player. The rig
  // keeps running underneath, so clearing the override snaps back to the game camera. A missing,
  // non-finite or degenerate override is ignored for that frame: it can never throw or feed NaN.
  const viewFocus = new THREE.Vector3();
  const applyViewOverride = () => {
    const o = game.viewOverride;
    if (!o) return null;
    const p = o.pos, t = o.target, f = o.focus ?? t;
    if (!p || !t || !f) return null;
    const dx = p.x - t.x, dy = p.y - t.y, dz = p.z - t.z;
    if (!Number.isFinite(dx + dy + dz + f.x + f.z) || dx * dx + dy * dy + dz * dz < 1e-6) return null;
    camera.position.set(p.x, p.y, p.z);
    camera.lookAt(t.x, t.y, t.z);
    camera.updateMatrixWorld();
    return viewFocus.set(f.x, Number.isFinite(f.y) ? f.y : 0, f.z);
  };

  const updateSharedUniforms = (focusOverride) => {
    U.uTime.value = game.time;
    U.uCamPos.value.copy(camera.position);
    U.uFocus.value.copy(focusOverride ?? game.player.position);
    const m = camera.matrixWorld.elements;
    U.uCamRight.value.set(m[0], m[1], m[2]).normalize();
    U.uCamUp.value.set(m[4], m[5], m[6]).normalize();
    U.uBladeUp.value.set(0, 1, 0).lerp(U.uCamUp.value, 0.55).normalize();
    // player screen position + view depth for canopy fade
    tmp.copy(game.player.position);
    tmp.y += 1.0;
    camera.getWorldDirection(camFwd);
    const depth = tmp2.subVectors(tmp, camera.position).dot(camFwd);
    tmp.project(camera);
    U.uPlayerScreen.value.set(tmp.x * 0.5 + 0.5, tmp.y * 0.5 + 0.5, depth, 0);
    // ... and the boss's root (the wyrm's letter grid travels with it)
    const bp = game.dragon?.position;
    if (bp && Number.isFinite(bp.x + bp.y + bp.z)) {
      tmp.copy(bp);
      const bd = tmp2.subVectors(tmp, camera.position).dot(camFwd);
      tmp.project(camera);
      if (Number.isFinite(tmp.x + tmp.y)) U.uBossScreen.value.set(tmp.x * 0.5 + 0.5, tmp.y * 0.5 + 0.5, bd, 1);
    } else U.uBossScreen.value.w = 0;
    // a boss in ink-line art whose kit asks for it (`kit.letters`: Wen Yao) has his letters follow his
    // size as the hero's do (render/pipeline.js _updateBossLetters); ?foxLetters=a keeps the fixed cell
    pipeline.bossLetters = !!game.dragon?.kit?.letters && lookOf('foxLetters', 'b') === 'b';
    // ... and a kit may ask for them a cell or two bolder on a small frame (`kit.letterBias`: Xin Yi's
    // ?onePrint=b; undefined = 0)
    pipeline.bossLetterBias = game.dragon?.kit?.letterBias | 0;
    // ... or bolder on every frame (`kit.letterBold`: Halcyon's ?halAscii; undefined = 0)
    pipeline.bossLetterBold = game.dragon?.kit?.letterBold | 0;
    // the human bosses printed the hero's way (ADR-194, `?bossPrint=0|a|b`; b, his own colours, the
    // owner's pick): the materials lift his fills and break his cloth into the hem below his knee
    // (shaderLib.js uBossPrint, the feet followed every frame), the art pass draws his ink lines with
    // the hero's blocky strokes and the player's part tables (pipeline.js uBossLike)
    {
      const bpk = lookOf('bossPrint', '0', 'b');
      const on = bpk === 'a' || bpk === 'b' ? 1 : 0;
      const fy = game.dragon?.position?.y;
      U.uBossPrint.value.set(on, bpk === 'a' ? 0 : 1, Number.isFinite(fy) ? fy : 0, 0.62);
      // drawn like the hero (ADR-220, duelist/heroPrint.js, the level's `?<boss>Hero=`): shaded as he is
      // (U.uBossHero.x), outlined at his line width (uBossLike.z)
      const hp = heroPrint(level.id);
      const kit = game.dragon?.kit;
      const lines = hp.lines || !!kit?.heroLines;
      pipeline.asciiMat?.uniforms?.uBossLike?.value.set(on, on, on && lines ? 1 : 0, 0);
      // (a kit may keep his cloth's own dark fill instead of the lift, and ask for the shading: `kit.printOwn`,
      // `kit.printShade`, 0..1, read live; undefined = 0 / the level's switch; Xin Yi's ?oneRef ink, ADR-298)
      const own = +(kit?.printOwn ?? 0) || 0, shade = Math.max(hp.shade, +(kit?.printShade ?? 0) || 0);
      U.uBossHero.value.set(on ? shade : 0, on ? own : 0, 0, 0);
    }
  };

  // --- loop
  let last = performance.now();
  let fpsAcc = 0, fpsFrames = 0;
  let shown = false; // the first frame is drawn: the loading screen goes
  game.fps = 0;
  // AUTO's inputs: the script's time per frame, the GPU's where a timer exists, and a first guess
  // timed over the title's first frames (each waits for the GPU: `warm` untimed while the first
  // frames settle, then the median of `frames`)
  const gl = game.renderer.getContext();
  const gpuT = gpuTimer(gl);
  const asyncBench = asyncBenchFromSearch(location.search);
  let inAutoStep = false;
  let bench = game.settings.autoQuality
    ? createAutoBench({
        cfg: CONFIG.autoQuality,
        gl,
        gpuT,
        async: asyncBench,
        guard: (fn) => (inAutoStep ? fn() : safe('autoQuality', fn)),
        onDone: (ms, aq) => {
          const at = aq.index;
          game.autoBench = { ms: +ms.toFixed(2), at: aq.scale };
          if (aq.pick(ms, at) !== at) applyQuality();
        },
      })
    : null;
  const CALM = new Set(['title', 'explore', 'paused', 'dead', 'victory']); // no fight on screen
  const autoStep = (rawDt, t0) => {
    const aq = game.autoQ;
    if (!game.settings.autoQuality) {
      bench?.stop();
      bench = null;
      return;
    }
    if (bench?.active) {
      inAutoStep = true;
      try {
        bench.step(aq, rawDt, t0, pipeline.width * pipeline.height);
      } finally {
        inAutoStep = false;
      }
      if (!bench?.active) bench = null;
      return;
    }
    const gpu = gpuT ? gpuT.poll() : null;
    const i0 = aq.index;
    if (aq.sample(rawDt, performance.now() - t0, gpu, CALM.has(game.state)) && aq.index !== i0) applyQuality();
  };
  // the frame-rate cap (touch by default): every n-th refresh is drawn (an even pace)
  const pacer = new FramePacer(CONFIG.fpsCap.fps);
  game.pacer = pacer;
  const liteForce = (() => {
    const v = new URLSearchParams(location.search).get('lite');
    return v === '1' ? true : v === '0' ? false : null;
  })();
  game.liteForce = liteForce;
  game.liteWorld = liteForce ?? false;
  // the performance readout (`?perf`, dev/perfReadout.js, ADR-209): every part of each drawn frame timed;
  // null (and nothing timed) without it
  const perf = perfFromSearch(location.search) ? new PerfReadout(game) : null;
  game.perf = perf;
  if (!STORE_BUILD) window.__perfReport = () => perf?.report() ?? 'add ?perf to the address';
  const frame = (now) => {
    requestAnimationFrame(frame);
    const capFps = targetFpsLimit(game);
    pacer.fps = capFps || CONFIG.fpsCap.fps;
    pacer.on = capFps > 0;
    if (!pacer.tick(now)) return;
    const rawDt = (now - last) / 1000;
    const realDt = Math.min(FRAME_MAX, rawDt);
    last = now;
    fpsAcc += realDt;
    fpsFrames++;
    if (fpsAcc > 0.5) {
      game.fps = Math.round(fpsFrames / fpsAcc);
      fpsAcc = 0;
      fpsFrames = 0;
    }
    const t0 = performance.now();
    perf?.beginFrame();
    gpuT?.begin();
    tick(realDt);
    gpuT?.end();
    if (shown) safe('autoQuality', () => autoStep(rawDt, t0));
    // the lite world (ADR-216, the owner's pick): on a touch device once AUTO has no step left to give
    // (world/groundFx.js); `?lite=1` always, `?lite=0` never
    const liteAllowed = !!game.settings.liteAuto || !!game.touch?.active;
    game.liteWorld = game.liteForce ?? (liteAllowed && !!game.settings.autoQuality && !!game.autoQ?.wantsLess);
    perf?.endFrame(rawDt, performance.now() - t0);
    if (!shown) {
      shown = true;
      bootDone();
    }
  };

  // A failing module must not freeze the whole frame: log its first few errors and carry on.
  const errorCounts = new Map();
  const safe = (name, fn) => {
    const t = perf ? performance.now() : 0;
    try {
      fn();
    } catch (err) {
      const n = (errorCounts.get(name) ?? 0) + 1;
      errorCounts.set(name, n);
      if (n <= 3) console.error(`[${name}] update failed`, err);
    }
    if (perf) perf.add(name, performance.now() - t);
  };

  // One simulation step of `stepDt` real seconds: the clocks, then what the fight's timing hangs on
  // (the Lab, the flow, the hero, the boss). A frame runs one or more of them (core/timestep.js); the
  // world round them, the lights and the particles step once for every two (simulateWorld, ADR-199),
  // then the frame presents once.
  let lightsAt = null; // where the light pool looked last frame (the view override's focus, if any)
  let worldDt = 0, worldFxDt = 0, worldRealDt = 0; // the time the world has yet to live (simulateWorld)
  const simulate = (stepDt, stepIdx = 0, stepCount = 1) => {
    game.visualStep = stepIdx >= stepCount - 1;
    let scale = game.timeScale;
    let fxScale = scale;
    if (game.freezeTimer > 0) game.freezeTimer = Math.max(0, game.freezeTimer - stepDt);
    if (game.slowMoTimer > 0) {
      game.slowMoTimer = Math.max(0, game.slowMoTimer - stepDt);
      if (game.slowMoTimer <= 0) game.slowMoScale = 1;
    }
    if (game.hitstopTimer > 0) {
      game.hitstopTimer -= stepDt;
      scale *= game.hitstopScale;
      // a freeze-frame holds the fighters, not the sparks: particles and lights run on (never
      // slower than the game, never while the game itself stands still: a pause)
      fxScale = Math.max(scale, fxScale * CONFIG.render.fxLive);
      if (game.hitstopTimer <= 0) game.hitstopScale = 1;
    }
    const dbg = game.debugTimeScale ?? 1;
    const dt = stepDt * scale * dbg;
    const fxDt = stepDt * fxScale * dbg;
    game.realTime += stepDt;
    game.time += dt;
    game.dt = dt;
    game.fxDt = fxDt;
    game.realDt = stepDt;
    worldDt += dt;
    worldFxDt += fxDt;
    worldRealDt += stepDt;

    safe('lab', () => game.lab.update(stepDt));
    safe('armory', () => game.armoryPreview?.pinAim?.());
    safe('flow', () => game.flow.update(dt, stepDt));
    safe('player', () => game.player.update(dt));
    safe('dragon', () => game.dragon.update(dt));
    if (game.duelContact) safe('contact', () => game.duelContact.step());
    if (game.hauler) safe('hauler', () => game.hauler.update(dt));
  };

  // The world's step: everything the fighters' steps since the last one left to live, in one go (what
  // breaks and burns, the grass, the living world, the lights, the particles and the fire field). The
  // clocks (game.dt, fxDt, realDt) read that whole time while it runs. In a frame of one step it follows
  // the fighters with that step's own time, as it always did.
  const simulateWorld = () => {
    const dt = worldDt, fxDt = worldFxDt, stepDt = worldRealDt;
    worldDt = worldFxDt = worldRealDt = 0;
    game.dt = dt;
    game.fxDt = fxDt;
    game.realDt = stepDt;
    safe('world', () => game.world.update(dt));
    const tf = perf ? performance.now() : 0;
    // (the time rip: before the pools and the fire field age, so what it draws shows this frame;
    // its marks step in real time)
    game.fx.rip?.update(fxDt, stepDt);
    game.lights.update(fxDt, lightsAt ?? game.player.position);
    game.fx.alpha.update(fxDt, game.time);
    game.fx.add.update(fxDt, game.time);
    game.fx.fire.update(fxDt);
    game.fx.shed.update(fxDt);
    game.fx.ripple.update(fxDt);
    game.fx.streak?.update(fxDt);
    stampUpdate(game, fxDt);
    if (perf) perf.add('fx', performance.now() - tf);
  };

  const steps = { n: 1, dt: 0 };
  const endEdges = () => game.input.endFrame();
  /** A frame of `realDt` s: the devices, its simulation steps, the camera, the HUD, the picture.
   *  `one`: simulate it in a single step whatever its length (window.__tick: a dev aid's exact step). */
  const tick = (realDt, one = false) => {
    game.frameDt = realDt;

    if (game.input.wheel) game.cameraRig.zoom(game.input.wheel);
    updateMouseGround();
    safe('gamepad', () => game.gamepad.update(realDt)); // pad aim overrides mouseGround
    safe('touch', () => game.touch.update(realDt)); // touch aim overrides mouseGround

    // (the input's edges are cleared after the first step: core/timestep.js runFrame)
    runFrame(realDt, simulate, endEdges, steps, one, simulateWorld);
    game.simSteps = steps.n;
    safe('lab', () => game.lab.postUpdate?.()); // hitbox overlay matches this frame
    if (!game.lab?.mv?.active) safe('armory', () => game.armoryPreview?.frame?.());
    safe('camera', () => updateCameraFocus(realDt));
    let viewAt = null;
    safe('view', () => (viewAt = applyViewOverride()));
    lightsAt = viewAt;
    const tu = perf ? performance.now() : 0;
    updateSharedUniforms(viewAt);
    if (perf) perf.add('uniforms', performance.now() - tu);
    safe('coop', () => game.coop?.update?.(realDt));
    safe('hud', () => game.hud.update(realDt));
    safe('audio', () => game.audio.update(realDt));

    const tr = perf ? performance.now() : 0;
    pipeline.updateShadowCamera(viewAt ?? game.cameraRig.focus);
    if (game.duelContact?.active) game.duelContact.render(pipeline);
    else pipeline.render();
    if (perf) perf.add('render', performance.now() - tr);
    safe('lab', () => game.lab.postRender?.()); // the model viewer's sheet reads the frame back
    if (inspect.rect) inspect.draw();
  };
  requestAnimationFrame(frame);

  // Dev aid: advance the simulation manually (works even when rAF is throttled), e.g.
  // window.__tick(1 / 60, 120) runs two seconds of game time. Each frame is ONE step of dt (a film
  // strip's exact step); `asFrame`: each is a rendered frame of dt, cut into steps as the real loop
  // cuts it (window.__tick(1 / 30, 30, true): a second at 30 fps, two steps a frame).
  if (!STORE_BUILD) window.__tick = (dt = 1 / 60, frames = 1, asFrame = false) => {
    game.eligibility?.void?.('tick'); // a run stepped by hand is not a record (game/eligibility.js)
    for (let i = 0; i < frames; i++) tick(Math.min(asFrame ? FRAME_MAX : 0.05, dt), !asFrame);
    return { state: game.state, time: +game.time.toFixed(2), steps: game.simSteps };
  };

  // Dev aid: window.__telemetry() prints and returns this level's stored move table (what each boss
  // move did to the hero, every attempt added up; game/telemetry.js), the deadliest move first.
  // __telemetry('all') returns every level's raw totals; __telemetry('clear') forgets them.
  if (!STORE_BUILD) window.__telemetry = (cmd) => {
    const M = game.flow.moves;
    if (cmd === 'clear') {
      M.clear();
      return 'cleared';
    }
    if (cmd === 'all') return M.totals();
    const rows = M.table(M.level, (id) => game.flow.moveLabel(id));
    console.table?.(rows);
    return rows;
  };

  // Dev aid: window.__inspect(x, y, w, h) magnifies a device-pixel region of the live frame
  // into a full-window overlay (nearest-neighbour); window.__inspect() hides it.
  const inspect = {
    rect: null,
    canvas: null,
    draw() {
      const [x, y, w, h] = this.rect;
      const c = this.canvas;
      c.width = w;
      c.height = h;
      c.getContext('2d').drawImage(renderer.domElement, x, y, w, h, 0, 0, w, h);
    },
  };
  if (!STORE_BUILD) window.__inspect = (x, y, w, h) => {
    if (x === undefined) {
      inspect.rect = null;
      inspect.canvas?.remove();
      inspect.canvas = null;
      return 'off';
    }
    if (!inspect.canvas) {
      inspect.canvas = document.createElement('canvas');
      inspect.canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:contain;image-rendering:pixelated;z-index:50;background:#000;pointer-events:none';
      document.body.appendChild(inspect.canvas);
    }
    inspect.rect = [x, y, w, h];
    return [renderer.domElement.width, renderer.domElement.height];
  };
  if (!STORE_BUILD) window.__game = game; // handy for debugging in the console
}

boot().catch((err) => {
  bootFail();
  console.error(err);
  const el = document.createElement('pre');
  el.style.cssText = 'position:fixed;inset:0;margin:0;padding:24px;color:#f88;background:#000;font:14px monospace;white-space:pre-wrap;z-index:99';
  el.textContent = `11th hour failed to start:\n\n${err?.stack || err}`;
  document.body.appendChild(el);
});
