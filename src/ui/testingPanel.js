import { GEAR, SWORD_PARAM, getItem } from '../entities/player/gear/index.js';
import { HERO_LOOKS, LOOK_IDS } from '../entities/player/gear/looks.js';
import { MAGE_LOOKS } from '../entities/player/gear/mage.js';
import { ELDEN_LOOKS } from '../entities/player/gear/eldenSets.js';
import { LEGENDARY_LOOKS } from '../entities/player/gear/legendarySets.js';
import { REF11_LOOKS } from '../entities/player/gear/ref11.js';
import { GRAND_LOOKS } from '../entities/player/gear/grandLooks.js';
import { ELDER_SPELLS, ELDER_SPELL_IDS } from '../entities/player/weaponAbilities.js';
import { ACTIVE_TECHNIQUES } from '../game/techniques.js';
import { LEVELS, levelUrl } from '../levels/index.js';
import { VISUAL_PROFILES, PROFILE_IDS, CAMERA_PRESETS, CAMERA_PRESET_IDS, REFLECTION_QUALITY_IDS } from '../render/visualProfile.js';
import { ENCHANT_IDS, ENCHANT_DEFS } from '../entities/player/cinemaEnchantFx.js';
import { SAMURAI_V1_ABILITIES } from '../entities/player/samuraiV1Vfx.js';
import { SAMURAI_V1_COSTUME_ID, KATANA_V1_WEAPON_ID } from '../entities/player/gear/samuraiV1.js';
import { LIGHTING_PRESETS, LIGHTING_PRESET_IDS } from '../render/lightingPresets.js';
import { STORY_NPCS } from '../entities/npc/npcs.js';
import { button, el } from './dom.js';

const WEATHER_MODES = Object.freeze([
  ['auto', 'AUTO'],
  ['clear', 'CLEAR'],
  ['drizzle', 'DRIZZLE'],
  ['rain', 'RAIN'],
  ['storm', 'STORM'],
]);

const WATER_WEATHER_PRESETS = Object.freeze({
  auto: { rainEnabled: true, rainIntensity: 0.0, cloudsEnabled: true, cloudDensity: 0.36 },
  clear: { rainEnabled: false, rainIntensity: 0.0, cloudsEnabled: true, cloudDensity: 0.10 },
  drizzle: { rainEnabled: true, rainIntensity: 0.35, cloudsEnabled: true, cloudDensity: 0.45 },
  rain: { rainEnabled: true, rainIntensity: 0.68, cloudsEnabled: true, cloudDensity: 0.68 },
  storm: { rainEnabled: true, rainIntensity: 1.0, cloudsEnabled: true, cloudDensity: 0.90 },
});

const AI_MODES = Object.freeze([
  ['passive', 'PASSIVE'],
  ['spar', 'SPAR'],
  ['active', 'ACTIVE'],
]);

const SPEEDS = Object.freeze([0.5, 1, 1.5]);

/**
 * In-world Sandbox Settings & Spawner drawer (`[SANDBOX · T]`), mounted exclusively inside
 * `?level=testing`. Lets the player control Rain/Storm weather, summon or clear Skeleton mobs,
 * swap any blade/poison/lifesteal/mage weapon/outfit/technique live, toggle God/Flasks/Speed,
 * and inspect live DPS telemetry without disturbing any of the 9 boss worlds.
 */
export class TestingPanel {
  constructor(game, parent) {
    this.game = game;
    this.on = false;
    this._weaponCat = 'all';
    this._lookCat = 'all';
    this._buttons = { weather: [], ai: [], foeLevel: [], bosses: [], weapons: [], looks: [], techs: [], speed: [], profiles: [], charStyles: [], camPresets: [], reflections: [], waterToggles: [], waterDebugs: [], circularModes: [], enchants: [], spells: [], weaponCats: [], lookCats: [], samuraiBtns: [], samuraiVfxToggles: [], windPresets: [], lightPresets: [], clockTimes: [], clockSpeeds: [] };

    this.toggleBtn = button(parent, 'ab-sbx-toggle ab-play', () => {
      this.toggle();
      this.toggleBtn.blur?.();
    });
    this.toggleBtn.textContent = game?.level?.isCinemaWorld ? 'STUDIO [T]' : 'SANDBOX [T]';
    this.toggleBtn.dataset.sandbox = 'toggle';

    this.panel = el('div', 'ab-sbx ab-panel', null, parent);

    const head = el('div', 'ab-sbx-head', null, this.panel);
    el('span', 'ab-sbx-title', game?.level?.isCinemaWorld ? 'PHASE 5 · CINEMA GROVE STUDIO' : 'SANDBOX · TESTING GROUNDS', head);
    const closeBtn = button(head, 'ab-sbx-close', () => {
      this.close();
      closeBtn.blur?.();
    });
    closeBtn.textContent = 'CLOSE [T]';
    closeBtn.dataset.sandbox = 'close';

    this.body = el('div', 'ab-sbx-body', null, this.panel);

    this._buildTelemetry();
    this._buildSamuraiV1LabSection();
    this._buildJapaneseWindLightSection();
    this._buildWaterInspectorSection();
    if (game?.level?.isCinemaWorld || game?.visualProfile?.isExperimental) this._buildStudioSection();
    this._buildWeatherSection();
    this._buildMobSection();
    this._buildWeaponSection();
    this._buildAssistsSection();

    this._onKey = (e) => {
      if (e.code !== 'KeyT' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const g = this.game;
      if (g?.input?.bindings?.hasKbCode?.(e.code)) return;
      const st = g?.state;
      if (st === 'title' || st === 'paused' || st === 'dead') return;
      const h = g?.hud;
      if (h?.settingsUi?.on || h?.remapUi?.on || h?.newsUi?.on || h?.movesUi?.on || h?.worldMapUi?.on || h?.bonfireUi?.on || h?.npcDialogUi?.on) return;
      e.preventDefault();
      this.toggle();
    };
    globalThis.addEventListener?.('keydown', this._onKey);
    this.refresh();
  }

  _dir() {
    const d = this.game?.dragon;
    return d?.isTesting ? d : null;
  }

  _weather() {
    return this.game?.world?.life?.weather ?? null;
  }

  _section(title) {
    const sec = el('div', 'ab-sbx-sec', null, this.body);
    el('div', 'ab-sbx-stitle', title, sec);
    return sec;
  }

  _buildTelemetry() {
    const sec = this._section('LIVE READOUT');
    const grid = el('div', 'ab-sbx-stats', null, sec);
    const mk = (k) => {
      const cell = el('div', 'ab-sbx-stat', null, grid);
      el('span', 'k', k, cell);
      return el('span', 'v', '—', cell);
    };
    this.statTarget = mk('TARGET');
    this.statMobs = mk('SKELETONS');
    this.statWeather = mk('WEATHER');
    this.statDps = mk('LAST / 5S DPS');
  }

  _buildStudioSection() {
    const sec = this._section('PHASE 3 VISUAL STUDIO');

    el('div', 'ab-sbx-sub', 'VISUAL PROFILE (RELOAD)', sec);
    const pRow = el('div', 'ab-sbx-grid cols3', null, sec);
    for (const pid of PROFILE_IDS) {
      const def = VISUAL_PROFILES[pid];
      const b = button(pRow, 'ab-sbx-btn', () => {
        this.game?.setVisualProfile?.(pid);
        b.blur?.();
      });
      b.textContent = pid === 'cinema_world_ascii' ? 'CINEMA ASCII' : pid === 'monolith_studio' ? 'MONOLITH' : 'CLASSIC';
      b.title = def.label;
      b.dataset.visualProfile = pid;
      this._buttons.profiles.push([pid, b]);
    }

    el('div', 'ab-sbx-sub', 'CHARACTER STYLE (LOCKED)', sec);
    const cRow = el('div', 'ab-sbx-grid', null, sec);
    for (const [sid, label] of [['ink', 'ORIGINAL INK']]) {
      const b = button(cRow, 'ab-sbx-btn', () => {
        this.game?.setCharStyle?.(sid);
        b.blur?.();
        this.refresh();
      });
      b.textContent = label;
      b.dataset.charStyle = sid;
      this._buttons.charStyles.push([sid, b]);
    }

    el('div', 'ab-sbx-sub', 'EXPLORATION CAMERA (LIVE)', sec);
    const camRow = el('div', 'ab-sbx-grid cols3', null, sec);
    for (const cid of CAMERA_PRESET_IDS) {
      const cp = CAMERA_PRESETS[cid];
      const b = button(camRow, 'ab-sbx-btn', () => {
        this.game?.setCameraPreset?.(cid);
        b.blur?.();
        this.refresh();
      });
      b.textContent = cid.toUpperCase();
      b.title = cp.label;
      b.dataset.camPreset = cid;
      this._buttons.camPresets.push([cid, b]);
    }

    el('div', 'ab-sbx-sub', 'PLANAR WATER REFLECTION (LIVE)', sec);
    const refRow = el('div', 'ab-sbx-grid cols3', null, sec);
    for (const rid of REFLECTION_QUALITY_IDS) {
      const b = button(refRow, 'ab-sbx-btn', () => {
        this.game?.setReflectionQuality?.(rid);
        b.blur?.();
        this.refresh();
      });
      b.textContent = rid.toUpperCase();
      b.dataset.reflQuality = rid;
      this._buttons.reflections.push([rid, b]);
    }

    el('div', 'ab-sbx-sub', 'ISOLATION & MATERIAL TOGGLES', sec);
    const tRow = el('div', 'ab-sbx-grid cols2', null, sec);
    this.cinemaMatBtn = button(tRow, 'ab-sbx-btn', () => {
      const u = this.game?.U?.uCinemaMat;
      if (u) u.value = u.value > 0.5 ? 0 : 1;
      this.cinemaMatBtn.blur?.();
      this.refresh();
    });
    this.cinemaMatBtn.dataset.studioToggle = 'cinemaMat';

    this.cinemaGrassBtn = button(tRow, 'ab-sbx-btn', () => {
      const g = this.game;
      const gm = g?.world?.grass?.mesh;
      if (gm) gm.visible = !gm.visible;
      if (g?.U?.uDgSuppressGrass) g.U.uDgSuppressGrass.value = gm?.visible ? 1 : 0;
      this.cinemaGrassBtn.blur?.();
      this.refresh();
    });
    this.cinemaGrassBtn.dataset.studioToggle = 'cinemaGrass';

    this.cinemaHeroBtn = button(tRow, 'ab-sbx-btn', () => {
      const g = this.game;
      const on = (g?.U?.uCinemaHero?.value ?? 0) > 0.5;
      g?.setCinemaHero?.(!on);
      this.cinemaHeroBtn.blur?.();
      this.refresh();
    });
    this.cinemaHeroBtn.dataset.studioToggle = 'cinemaHero';

    this.cinemaPhysicsBtn = button(tRow, 'ab-sbx-btn', () => {
      const g = this.game;
      const on = (g?.U?.uCinemaPhysics?.value ?? 0) > 0.5;
      g?.setCinemaPhysics?.(!on);
      this.cinemaPhysicsBtn.blur?.();
      this.refresh();
    });
    this.cinemaPhysicsBtn.dataset.studioToggle = 'cinemaPhysics';

    this.cinemaVfxBtn = button(tRow, 'ab-sbx-btn', () => {
      const g = this.game;
      const on = (g?.U?.uCinemaVfx?.value ?? 0) > 0.5;
      g?.setCinemaVfx?.(!on);
      this.cinemaVfxBtn.blur?.();
      this.refresh();
    });
    this.cinemaVfxBtn.dataset.studioToggle = 'cinemaVfx';

    el('div', 'ab-sbx-sub', 'PHASE 3 WEAPON ENCHANTMENT', sec);
    const encRow = el('div', 'ab-sbx-grid cols3', null, sec);
    for (const eid of ENCHANT_IDS) {
      const b = button(encRow, 'ab-sbx-btn', () => {
        this.game?.setWeaponEnchant?.(eid);
        b.blur?.();
        this.refresh();
      });
      b.textContent = eid === 'auto' ? 'AUTO' : (ENCHANT_DEFS[eid]?.label?.split(' ')?.[0] ?? eid.toUpperCase());
      b.title = ENCHANT_DEFS[eid]?.label ?? eid;
      b.dataset.weaponEnchant = eid;
      this._buttons.enchants.push([eid, b]);
    }

    const wRow = el('div', 'ab-sbx-grid cols3', null, sec);
    const shoreBtn = button(wRow, 'ab-sbx-btn', () => {
      const g = this.game;
      const spot = g?.level?.world?.shoreView;
      if (g?.player && spot) {
        g.player.position.set(spot.x, 0, spot.z);
        g.cameraRig?.snap?.(g.player.position);
      }
      shoreBtn.blur?.();
    });
    shoreBtn.textContent = 'WARP: SHORE';
    shoreBtn.dataset.studioAction = 'warpShore';

    const fallBtn = button(wRow, 'ab-sbx-btn', () => {
      const g = this.game;
      const spot = g?.level?.world?.waterfallView;
      if (g?.player && spot) {
        g.player.position.set(spot.x, 0, spot.z);
        g.cameraRig?.snap?.(g.player.position);
      }
      fallBtn.blur?.();
    });
    fallBtn.textContent = 'WARP: FALLS';
    fallBtn.dataset.studioAction = 'warpWaterfall';

    const shrineBtn = button(wRow, 'ab-sbx-btn', () => {
      const g = this.game;
      const spot = g?.level?.world?.playerSpawn;
      if (g?.player && spot) {
        g.player.position.set(spot.x, 0, spot.z);
        g.cameraRig?.snap?.(g.player.position);
      }
      shrineBtn.blur?.();
    });
    shrineBtn.textContent = 'WARP: SHRINE';
    shrineBtn.dataset.studioAction = 'warpShrine';

    const origBtn = button(sec, 'ab-sbx-btn', () => {
      location.assign(levelUrl('cinderwood', location.href));
    });
    origBtn.textContent = 'EXIT TO CINDERWOOD HOLLOW';
    origBtn.dataset.studioAction = 'exitOriginal';
  }

  _samuraiSys() {
    return this.game?.player?.samuraiV1 ?? null;
  }

  _buildSamuraiV1LabSection() {
    const sec = this._section('SAMURAI V1 × KATANA V1 & VFX LAB');
    el('div', 'ab-sbx-sub', 'TRANSIENT SANDBOX EQUIP (CAMPAIGN ISOLATED)', sec);
    const eqRow = el('div', 'ab-sbx-grid cols2', null, sec);
    for (const [mode, label] of [
      ['both', 'EQUIP FULL V1 SET'],
      ['costume', 'SAMURAI V1 OUTFIT'],
      ['weapon', 'KATANA V1 ONLY'],
      ['reset', 'RESET TO DEFAULT'],
    ]) {
      const b = button(eqRow, 'ab-sbx-btn', () => {
        this._dir()?.equipSamuraiV1Set?.(mode);
        b.blur?.();
        this.refresh();
      });
      b.textContent = label;
      b.dataset.samuraiEquip = mode;
      this._buttons.samuraiBtns.push([mode, b]);
    }

    el('div', 'ab-sbx-sub', '5 EXCLUSIVE ABILITIES (KEYS [1]-[5] WHEN ACTIVE)', sec);
    const abRow = el('div', 'ab-sbx-grid cols2', null, sec);
    for (const ab of SAMURAI_V1_ABILITIES) {
      const b = button(abRow, 'ab-sbx-btn', () => {
        const sys = this._samuraiSys();
        if (sys && !sys.isSetActive()) this._dir()?.equipSamuraiV1Set?.('both');
        this._samuraiSys()?.triggerAbility?.(ab.id, { testingPreview: true });
        b.blur?.();
        this.refresh();
      });
      b.textContent = `[${ab.slot}] ${ab.name.toUpperCase()}`;
      b.title = ab.summary;
      b.dataset.samuraiAbility = ab.id;
    }
    const rstCdBtn = button(abRow, 'ab-sbx-btn', () => {
      this._samuraiSys()?.resetCooldowns?.();
      rstCdBtn.blur?.();
      this.refresh();
    });
    rstCdBtn.textContent = 'RESET COOLDOWNS';

    el('div', 'ab-sbx-sub', 'ABILITY VFX INSPECTOR (LIVE TUNING)', sec);
    const vfxWrap = el('div', 'ab-sbx-sec', null, sec);
    this._vfxSliders = [];
    const addVfxSlider = (label, key, min, max, step, fallback) => {
      const row = el('div', 'ab-sbx-row', null, vfxWrap);
      row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px;margin:2px 0;font-size:10px;';
      const lbl = el('span', '', `${label}: ${fallback.toFixed(2)}`, row);
      const inp = document.createElement('input');
      inp.type = 'range';
      inp.min = String(min);
      inp.max = String(max);
      inp.step = String(step);
      inp.value = String(fallback);
      inp.style.width = '112px';
      inp.dataset.vfxSlider = key;
      inp.addEventListener('input', () => {
        const v = Number(inp.value);
        lbl.textContent = `${label}: ${v.toFixed(2)}`;
        const sys = this._samuraiSys();
        if (sys?.vfxConfig) sys.vfxConfig[key] = v;
      });
      this._vfxSliders.push([key, label, inp, lbl]);
      row.appendChild(inp);
    };
    addVfxSlider('VFX INTENS', 'intensity', 0.25, 2.5, 0.05, 1.0);
    addVfxSlider('PARTICLES', 'particleDensity', 0.2, 2.5, 0.05, 1.0);
    addVfxSlider('GLYPH SIZE', 'glyphSize', 0.4, 2.0, 0.05, 1.0);
    addVfxSlider('TRAIL LEN', 'trailLength', 0.35, 1.0, 0.05, 1.0);
    addVfxSlider('TRAIL LIFE', 'trailLifetime', 0.10, 0.80, 0.02, 0.34);
    addVfxSlider('ANIM SPD', 'animSpeed', 0.4, 2.2, 0.05, 1.0);
    addVfxSlider('BLOOM GAIN', 'bloomScale', 0.25, 2.2, 0.05, 1.0);

    const vfxToggles = el('div', 'ab-sbx-grid cols3', null, sec);
    for (const [key, label] of [
      ['showRange', 'RANGE RING'],
      ['cameraShake', 'CAM SHAKE'],
      ['reducedFlash', 'LOW FLASH'],
    ]) {
      const b = button(vfxToggles, 'ab-sbx-btn', () => {
        const cfg = this._samuraiSys()?.vfxConfig;
        if (cfg) cfg[key] = !cfg[key];
        b.blur?.();
        this.refresh();
      });
      b.dataset.vfxToggle = key;
      this._buttons.samuraiVfxToggles.push([key, b, label]);
    }
  }

  _buildJapaneseWindLightSection() {
    const sec = this._section('JAPANESE COURTYARD · WIND & LIGHT LAB');
    const envRow = el('div', 'ab-sbx-grid cols2', null, sec);
    this.jpEnvBtn = button(envRow, 'ab-sbx-btn', () => {
      this._dir()?.toggleJapaneseEnv?.();
      this.jpEnvBtn.blur?.();
      this.refresh();
    });
    this.jpEnvBtn.textContent = 'JAPANESE COURTYARD: OFF';
    this.jpEnvBtn.dataset.jpAction = 'toggleEnv';

    const warpJpBtn = button(envRow, 'ab-sbx-btn', () => {
      const d = this._dir();
      if (d && !d.jpEnvActive) d.toggleJapaneseEnv?.(true);
      this.game?.player?.debug?.teleport?.(0, 10.2);
      this.game?.cameraRig?.snap?.(this.game.player.position);
      warpJpBtn.blur?.();
      this.refresh();
    });
    warpJpBtn.textContent = 'WARP: TORII COURTYARD';
    warpJpBtn.dataset.jpAction = 'warp';

    el('div', 'ab-sbx-sub', 'UNIFIED WIND & FABRIC PRESETS', sec);
    const windRow = el('div', 'ab-sbx-grid', null, sec);
    this._windMode = 'auto';
    for (const [wid, label] of [
      ['auto', 'AUTO'],
      ['calm', 'CALM'],
      ['breeze', 'BREEZE'],
      ['strong', 'STRONG'],
      ['gusts', 'GUSTS'],
    ]) {
      const b = button(windRow, 'ab-sbx-btn', () => {
        this._windMode = wid;
        this._dir()?.setWindPreset?.(wid);
        b.blur?.();
        this.refresh();
      });
      b.textContent = label;
      b.dataset.windPreset = wid;
      this._buttons.windPresets.push([wid, b]);
    }

    el('div', 'ab-sbx-sub', 'SHIFTING ATMOSPHERE & LIGHTING', sec);
    const lightRow = el('div', 'ab-sbx-grid cols3', null, sec);
    for (const lid of LIGHTING_PRESET_IDS) {
      const def = LIGHTING_PRESETS[lid];
      const b = button(lightRow, 'ab-sbx-btn', () => {
        this._dir()?.setLightingPreset?.(lid, false);
        b.blur?.();
        this.refresh();
      });
      b.textContent = lid === 'shifting' ? 'SHIFT CYCLE' : (def?.label?.split(' ')?.[0] ?? lid).toUpperCase();
      b.title = def?.label ?? 'Continuously shift atmosphere presets smoothly';
      b.dataset.lightPreset = lid;
      this._buttons.lightPresets.push([lid, b]);
    }
  }

  _waterCtrl() {
    return this.game?.world?.forest?.waterfall ?? this.game?.world?.forest?.water ?? null;
  }

  _buildWaterInspectorSection() {
    const sec = this._section('ASCII WATER & WEATHER REFERENCE LAB');
    el('div', 'ab-sbx-sub', 'QUALITY & RECONSTRUCTION PRESETS', sec);
    const refRow = el('div', 'ab-sbx-grid cols2', null, sec);
    const refBtn = button(refRow, 'ab-sbx-btn', () => {
      this._waterCtrl()?.setPreset?.('reference', this.game);
      refBtn.blur?.();
      this.refresh();
    });
    refBtn.textContent = 'REFERENCE ACCURATE ASCII WATERFALL';
    refBtn.dataset.waterPreset = 'reference';
    this._buttons.reflections.push(['reference', refBtn]);

    const rstWaterBtn = button(refRow, 'ab-sbx-btn', () => {
      this._waterCtrl()?.resetDefaults?.(this.game);
      rstWaterBtn.blur?.();
      this.refresh();
    });
    rstWaterBtn.textContent = 'RESET WATER DEFAULTS';
    rstWaterBtn.dataset.waterAction = 'resetWater';

    const pRow = el('div', 'ab-sbx-grid', null, sec);
    for (const pid of ['low', 'medium', 'high', 'ultra']) {
      const b = button(pRow, 'ab-sbx-btn', () => {
        const w = this._waterCtrl();
        if (w?.setPreset) w.setPreset(pid, this.game);
        else this.game?.setReflectionQuality?.(pid);
        b.blur?.();
        this.refresh();
      });
      b.textContent = pid.toUpperCase();
      b.dataset.waterPreset = pid;
      this._buttons.reflections.push([pid, b]);
    }

    el('div', 'ab-sbx-sub', 'FEATURE PASS TOGGLES', sec);
    const tRow = el('div', 'ab-sbx-grid cols2', null, sec);
    const toggleDefs = [
      ['planarReflections', 'PLANAR REFL'],
      ['dynamicRipples', 'GPU RIPPLES'],
      ['refraction', 'REFRACTION'],
      ['asciiParticles', "ASCII 'o' DROPS"],
      ['mistEnabled', 'CLIFF MIST'],
      ['rainEnabled', 'ASCII RAIN'],
      ['cloudsEnabled', 'ASCII CLOUDS'],
    ];
    for (const [key, label] of toggleDefs) {
      const b = button(tRow, 'ab-sbx-btn', () => {
        const w = this._waterCtrl();
        if (w?.config && w?.setParams) {
          const nextOn = !w.config[key];
          const patch = { [key]: nextOn };
          if (key === 'rainEnabled' && nextOn && !(w.config.rainIntensity > 0.02)) {
            patch.rainIntensity = 0.55;
          }
          w.setParams(patch, this.game);
        }
        b.blur?.();
        this.refresh();
      });
      b.textContent = label;
      b.dataset.waterToggle = key;
      this._buttons.waterToggles.push([key, b, label]);
    }

    el('div', 'ab-sbx-sub', 'SHADER DEBUG OVERLAY', sec);
    const dRow = el('div', 'ab-sbx-grid', null, sec);
    for (const [did, label] of [[0, 'FULL'], [1, 'REFL'], [2, 'RIPPLE'], [3, 'DEPTH'], [4, 'NORM']]) {
      const b = button(dRow, 'ab-sbx-btn', () => {
        this._waterCtrl()?.setParams?.({ debugMode: did }, this.game);
        b.blur?.();
        this.refresh();
      });
      b.textContent = label;
      b.dataset.waterDebug = String(did);
      this._buttons.waterDebugs.push([did, b]);
    }

    el('div', 'ab-sbx-sub', "CIRCULAR 'o' GLYPH MODE", sec);
    const gRow = el('div', 'ab-sbx-grid cols3', null, sec);
    for (const [gid, label] of [['balanced', "BALANCED 'o'"], ['pure', "PURE 'o'/'°'"], ['classic', 'CLASSIC MIX']]) {
      const b = button(gRow, 'ab-sbx-btn', () => {
        this._waterCtrl()?.setParams?.({ circularGlyphMode: gid }, this.game);
        b.blur?.();
        this.refresh();
      });
      b.textContent = label;
      b.dataset.circularMode = gid;
      this._buttons.circularModes.push([gid, b]);
    }

    el('div', 'ab-sbx-sub', 'WATERFALL, REFLECTION & WEATHER TUNING', sec);
    const sWrap = el('div', 'ab-sbx-sec', null, sec);
    this._waterSliders = [];
    const addSlider = (label, key, min, max, step, fallback) => {
      const row = el('div', 'ab-sbx-row', null, sWrap);
      row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px;margin:2px 0;font-size:10px;';
      const lbl = el('span', '', `${label}: ${fallback.toFixed(2)}`, row);
      const inp = document.createElement('input');
      inp.type = 'range';
      inp.min = String(min);
      inp.max = String(max);
      inp.step = String(step);
      inp.value = String(fallback);
      inp.style.width = '112px';
      inp.dataset.waterSlider = key;
      inp.addEventListener('input', () => {
        const v = Number(inp.value);
        lbl.textContent = `${label}: ${v.toFixed(2)}`;
        this._waterCtrl()?.setParams?.({ [key]: v }, this.game);
      });
      this._waterSliders.push([key, label, inp, lbl]);
      row.appendChild(inp);
    };
    addSlider("ASCII 'o' %", 'particleDensity', 0.2, 2.5, 0.05, 1.35);
    addSlider('GLYPH SIZE', 'glyphSizeScale', 0.4, 2.0, 0.05, 1.0);
    addSlider('FALL HEIGHT', 'waterfallHeight', 0.5, 1.6, 0.05, 1.0);
    addSlider('FALL WIDTH', 'waterfallWidth', 0.5, 1.6, 0.05, 1.0);
    addSlider('FLOW SPD', 'flowSpeed', 0.25, 2.5, 0.05, 1.0);
    addSlider('TURBULENCE', 'turbulence', 0.1, 2.5, 0.05, 1.0);
    addSlider('REFL STR', 'reflectionStrength', 0.0, 2.0, 0.05, 1.0);
    addSlider('DISTORT', 'distortionStrength', 0.05, 2.0, 0.05, 0.38);
    addSlider('ROUGHNESS', 'waterRoughness', 0.02, 0.70, 0.02, 0.18);
    addSlider('RIPPLE AMP', 'rippleAmplitude', 0.1, 2.5, 0.05, 1.0);
    addSlider('RIPPLE DAMP', 'rippleDamping', 0.92, 0.996, 0.002, 0.986);
    addSlider('FOAM DENS', 'foamDensity', 0.0, 2.0, 0.05, 1.0);
    addSlider('SPLASH DENS', 'splashDensity', 0.0, 2.5, 0.05, 1.30);
    addSlider('MIST OPAC', 'mistOpacity', 0.0, 2.0, 0.05, 1.15);
    addSlider('SUPPORT VOL', 'supportingOpacity', 0.0, 1.0, 0.02, 0.05);
    addSlider('WATER ASCII', 'asciiWaterAmount', 0.0, 1.0, 0.05, 1.0);
    addSlider('RAIN %', 'rainIntensity', 0.0, 1.0, 0.05, 0.55);
    addSlider('CLOUD DENS', 'cloudDensity', 0.0, 1.0, 0.05, 0.62);
    addSlider('MOON LIGHT', 'moonBrightness', 0.1, 2.0, 0.05, 1.15);

    const wRow = el('div', 'ab-sbx-grid cols3', null, sec);
    const warpBtn = button(wRow, 'ab-sbx-btn', () => {
      const g = this.game;
      const spot = this._waterCtrl()?.spot;
      if (g?.player && spot) {
        g.player.debug?.teleport?.(spot.pondX ?? 0, (spot.pondZ ?? -14.0) + 1.8);
        g.cameraRig?.snap?.(g.player.position);
      }
      warpBtn.blur?.();
    });
    warpBtn.textContent = 'WARP: POOL';
    warpBtn.dataset.waterAction = 'warpPool';

    const closeBtn2 = button(wRow, 'ab-sbx-btn', () => {
      const g = this.game;
      const spot = this._waterCtrl()?.spot;
      if (g?.player && spot) {
        g.player.debug?.teleport?.(spot.cliffX ?? 0, (spot.spillZ ?? -17.4) + 1.5);
        g.cameraRig?.snap?.(g.player.position);
      }
      closeBtn2.blur?.();
    });
    closeBtn2.textContent = "CLOSE 'o'";
    closeBtn2.dataset.waterAction = 'warpFalls';

    const riverBtn = button(wRow, 'ab-sbx-btn', () => {
      const g = this.game;
      const spot = this._waterCtrl()?.spot;
      if (g?.player && spot) {
        g.player.debug?.teleport?.((spot.pondX ?? 0) + 7.5, (spot.pondZ ?? -14.0) + 8.5);
        g.cameraRig?.snap?.(g.player.position);
      }
      riverBtn.blur?.();
    });
    riverBtn.textContent = 'WARP: RIVER';
    riverBtn.dataset.waterAction = 'warpRiver';
  }

  _buildWeatherSection() {
    const sec = this._section('WORLD CLOCK & WEATHER');
    el('div', 'ab-sbx-sub', '11TH HOUR WORLD TIME (SYNCS GOTHIC CLOCK & SKY)', sec);
    this.clockReadout = el('div', 'ab-sbx-sub', '22:48 · NIGHT · DAY 1', sec);

    const tRow = el('div', 'ab-sbx-grid cols3', null, sec);
    for (const [tod, label] of [['dawn', 'DAWN 06:00'], ['day', 'NOON 12:00'], ['dusk', 'DUSK 18:30'], ['night', 'NIGHT 22:48'], ['11th', '11TH HR 23:00'], ['+1h', '+1 HOUR']]) {
      const b = button(tRow, 'ab-sbx-btn', () => {
        const d = this._dir() ?? this.game?.dragon;
        if (tod === '+1h') d?.setWorldTime?.(1, { relative: true, enableSky: true });
        else d?.setWorldTime?.(tod, { enableSky: true });
        b.blur?.();
        this.refresh();
      });
      b.textContent = label;
      b.dataset.clockTime = tod;
      this._buttons.clockTimes.push([tod, b]);
    }

    const cRow = el('div', 'ab-sbx-grid', null, sec);
    this.clockPauseBtn = button(cRow, 'ab-sbx-btn', () => {
      const w = this._dir()?.weather ?? this.game?.dragon?.weather;
      w?.togglePause?.();
      this.clockPauseBtn.blur?.();
      this.refresh();
    });
    this.clockPauseBtn.textContent = 'CLOCK: RUN';
    this.clockPauseBtn.dataset.clockAction = 'pause';

    this.clockSkyBtn = button(cRow, 'ab-sbx-btn', () => {
      const d = this._dir();
      if (d?.setClockSkySync) d.setClockSkySync(!d.clockSkySync);
      this.clockSkyBtn.blur?.();
      this.refresh();
    });
    this.clockSkyBtn.textContent = 'CLOCK SKY: OFF';
    this.clockSkyBtn.dataset.clockAction = 'skySync';

    for (const spd of [1, 4, 12]) {
      const b = button(cRow, 'ab-sbx-btn', () => {
        const d = this._dir();
        const w = d?.weather ?? this.game?.dragon?.weather;
        if (d?.setClockSpeed) d.setClockSpeed(spd);
        else w?.setTimeSpeed?.(spd);
        b.blur?.();
        this.refresh();
      });
      b.textContent = `${spd}X`;
      b.dataset.clockSpeed = String(spd);
      this._buttons.clockSpeeds.push([spd, b]);
    }

    el('div', 'ab-sbx-sub', 'WEATHER & STORM', sec);
    const row = el('div', 'ab-sbx-grid', null, sec);
    for (const [id, label] of WEATHER_MODES) {
      const b = button(row, 'ab-sbx-btn', () => {
        this._weatherUiMode = id;
        const fastClear = id === 'clear' ? 0.08 : 0.75;
        this._weather()?.setMode?.(id, fastClear);
        const preset = WATER_WEATHER_PRESETS[id];
        if (preset) {
          this._waterCtrl()?.setParams?.(preset, this.game);
          if (id === 'clear') {
            const rs = this._waterCtrl()?.rainSys;
            if (rs) {
              rs.clear?.();
              rs.intensity = 0;
              if (rs.mesh) rs.mesh.visible = false;
            }
          }
        }
        b.blur?.();
        this.refresh();
      });
      b.textContent = label;
      b.dataset.weatherMode = id;
      this._buttons.weather.push([id, b]);
    }
  }

  _buildMobSection() {
    const sec = this._section('SKELETONS & BOSS SUMMONER');
    el('div', 'ab-sbx-sub', 'SKELETON ARCHETYPES', sec);
    const spawnRow = el('div', 'ab-sbx-grid', null, sec);
    const spawns = [
      ['skirmisher', '+ WEAK SKELETON', 1, 'skirmisher'],
      ['warrior', '+ SHIELDBEARER', 1, 'warrior'],
      ['champion', '+ SKELETON CHAMPION', 1, 'champion'],
      ['caster', '+ BONE MAGE', 1, 'caster'],
      ['dummy', '+ BONE DUMMY', 1, 'dummy'],
      ['pack', '+ PACK ×3', 3, 'skirmisher'],
      ['crimson_revenant_v1', '+ CRIMSON REVENANT', 1, 'crimson_revenant_v1'],
      ['crimson_guardian_v1', '+ CRIMSON GUARDIAN', 1, 'crimson_guardian_v1'],
      ['corrupted_hollow_v1', '+ CORRUPTED HOLLOW', 1, 'corrupted_hollow_v1'],
    ];
    for (const [id, label, count, variant] of spawns) {
      const b = button(spawnRow, 'ab-sbx-btn', () => {
        this._dir()?.summon?.({ variant, count });
        b.blur?.();
        this.refresh();
      });
      b.textContent = label;
      b.dataset.summon = id;
    }

    el('div', 'ab-sbx-sub', 'FOE LEVEL SCALING', sec);
    const lvRow = el('div', 'ab-sbx-grid', null, sec);
    for (const lv of [1, 5, 15, 30, 50]) {
      const b = button(lvRow, 'ab-sbx-btn', () => {
        this._dir()?.setFoeLevel?.(lv);
        b.blur?.();
        this.refresh();
      });
      b.textContent = `LV ${lv}`;
      b.dataset.foeLevel = String(lv);
      this._buttons.foeLevel.push([lv, b]);
    }

    el('div', 'ab-sbx-sub', `BOSS SUMMONER · ALL ${LEVELS.length} WORLDS`, sec);
    const bRow = el('div', 'ab-sbx-grid cols3', null, sec);
    for (const L of LEVELS) {
      const b = button(bRow, 'ab-sbx-btn', () => {
        this._dir()?.summonBoss?.(L.id);
        b.blur?.();
        this.refresh();
      });
      b.textContent = String(L.boss).split(',')[0].replace(/^THE\s+/i, '');
      b.title = `${L.boss} (${L.name})`;
      b.dataset.summonBoss = L.id;
      this._buttons.bosses.push([L.id, b]);
    }

    const ctrlRow = el('div', 'ab-sbx-grid', null, sec);
    const clearBtn = button(ctrlRow, 'ab-sbx-btn warn', () => {
      this._dir()?.clearAll?.();
      clearBtn.blur?.();
      this.refresh();
    });
    clearBtn.textContent = 'CLEAR MOBS';
    clearBtn.dataset.sandboxAction = 'clearMobs';

    this.respawnBtn = button(ctrlRow, 'ab-sbx-btn', () => {
      const d = this._dir();
      if (d) d.autoRespawn = !d.autoRespawn;
      this.respawnBtn.blur?.();
      this.refresh();
    });
    this.respawnBtn.dataset.sandboxAction = 'autoRespawn';

    const aiRow = el('div', 'ab-sbx-grid cols3', null, sec);
    for (const [id, label] of AI_MODES) {
      const b = button(aiRow, 'ab-sbx-btn', () => {
        this._dir()?.setAiMode?.(id);
        b.blur?.();
        this.refresh();
      });
      b.textContent = `AI: ${label}`;
      b.dataset.aiMode = id;
      this._buttons.ai.push([id, b]);
    }
  }

  _buildWeaponSection() {
    const sec = this._section('WEAPONS · SPELLS · OUTFITS');
    const spellKey = this.game?.input?.bindings?.keyText?.('spellCycle') || 'B';
    this.spellHeadEl = el('div', 'ab-sbx-sub', `ARCANE SPELLS [${spellKey}]`, sec);
    this.game?.input?.bindings?.onChange?.(() => {
      const k = this.game?.input?.bindings?.keyText?.('spellCycle') || 'B';
      if (this.spellHeadEl) this.spellHeadEl.textContent = `ARCANE SPELLS [${k}]`;
    });
    const spGrid = el('div', 'ab-sbx-grid cols3', null, sec);
    for (const sid of ELDER_SPELL_IDS) {
      const sp = ELDER_SPELLS[sid];
      if (!sp) continue;
      const b = button(spGrid, 'ab-sbx-btn', () => {
        this.game?.setSpell?.(sid);
        b.blur?.();
        this.refresh();
      });
      b.textContent = sp.short ?? sp.name;
      b.title = sp.summary ?? sp.name;
      b.dataset.sbxSpell = sid;
      this._buttons.spells.push([sid, b]);
    }

    const seen = new Set();
    const weaponIds = ['wanderer.sword', ...Object.values(SWORD_PARAM)];
    const weapons = [];
    for (const id of weaponIds) {
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const item = getItem(id) ?? GEAR[id];
      if (item && item.slot === 'weapon') weapons.push(item);
    }
    el('div', 'ab-sbx-sub', `WEAPONS (${weapons.length})`, sec);
    const wFilters = el('div', 'ab-sbx-filters', null, sec);
    const WEAPON_CATS = [
      ['all', 'ALL'],
      ['classic', 'CLASSIC'],
      ['mage', 'MAGE/SEAL'],
      ['blade', 'BLADES'],
      ['polearm', 'POLE/HEAVY'],
      ['dual', 'DUAL/EXOTIC'],
      ['bow', 'BOWS'],
    ];
    for (const [cid, lbl] of WEAPON_CATS) {
      const fb = button(wFilters, 'ab-sbx-filter', () => {
        this._weaponCat = cid;
        fb.blur?.();
        this.refresh();
      });
      fb.textContent = lbl;
      fb.dataset.weaponCat = cid;
      this._buttons.weaponCats.push([cid, fb]);
    }
    const wScroll = el('div', 'ab-sbx-scroll', null, sec);
    const wGrid = el('div', 'ab-sbx-grid', null, wScroll);
    const shortWeaponLabel = (w) => {
      if (w.id === 'wanderer.sword') return 'Moonlit Sword';
      if (w.id === 'moon.sheet' || w.id === 'moonblade.sheet') return 'Sheet Moonblade';
      if (w.id === 'moon.ribbon' || w.id === 'moonblade.ribbon') return 'Ribbon Blade';
      if (w.id === 'moon.crescent') return 'Crescent Blade';
      return String(w.name).replace(/\s*\([^)]*\)/g, '');
    };
    const classifyWeapon = (w) => {
      if (w.id === KATANA_V1_WEAPON_ID) return 'blade';
      if (!w.id.startsWith('grand.')) return 'classic';
      const cat = w.weapon?.category ?? 'sword';
      if (cat === 'mage' || cat === 'faith') return 'mage';
      if (cat === 'bow') return 'bow';
      if (cat === 'dual' || cat === 'dagger' || cat === 'sword') return 'dual';
      if (cat === 'spear' || cat === 'polearm') return 'polearm';
      if (cat === 'katana' || cat === 'greatsword') return 'blade';
      return 'classic';
    };
    for (const w of weapons) {
      const b = button(wGrid, 'ab-sbx-btn', () => {
        if (this.game?.level?.isTesting) this.game?.pickGearSlot?.('weapon', w.id, { fromArmory: false });
        else this.game?.pickGearSlot?.('weapon', w.id, { fromArmory: true });
        b.blur?.();
        this.refresh();
      });
      b.textContent = shortWeaponLabel(w);
      b.title = w.summary ? `${w.name} — ${w.summary}` : w.name;
      b.dataset.sbxWeapon = w.id;
      this._buttons.weapons.push([w.id, b, classifyWeapon(w)]);
    }

    el('div', 'ab-sbx-sub', 'SPIRIT TECHNIQUE', sec);
    const tGrid = el('div', 'ab-sbx-grid cols3', null, sec);
    const techs = [{ id: null, name: 'None' }, ...ACTIVE_TECHNIQUES];
    for (const t of techs) {
      const b = button(tGrid, 'ab-sbx-btn', () => {
        this.game?.pickTechnique?.(t.id, { fromArmory: true });
        b.blur?.();
        this.refresh();
      });
      b.textContent = t.name;
      b.dataset.sbxTech = t.id ?? 'none';
      this._buttons.techs.push([t.id, b]);
    }

    const allLooks = { ...HERO_LOOKS, arcanist: MAGE_LOOKS.arcanist, ...ELDEN_LOOKS, ...LEGENDARY_LOOKS, ...REF11_LOOKS, ...GRAND_LOOKS };
    const lookCount = Object.values(allLooks).filter(Boolean).length;
    el('div', 'ab-sbx-sub', `OUTFIT PRESETS (${lookCount})`, sec);
    const lFilters = el('div', 'ab-sbx-filters', null, sec);
    const LOOK_CATS = [
      ['all', 'ALL'],
      ['Classic', 'CLASSIC'],
      ['Knights', 'KNIGHTS'],
      ['Abyss', 'ABYSS'],
      ['Mystic', 'MYSTIC'],
      ['Eastern', 'EASTERN'],
      ['Hunters', 'HUNTERS'],
      ['Divine', 'DIVINE'],
    ];
    for (const [cid, lbl] of LOOK_CATS) {
      const fb = button(lFilters, 'ab-sbx-filter', () => {
        this._lookCat = cid;
        fb.blur?.();
        this.refresh();
      });
      fb.textContent = lbl;
      fb.dataset.lookCat = cid;
      this._buttons.lookCats.push([cid, fb]);
    }
    const lScroll = el('div', 'ab-sbx-scroll', null, sec);
    const lGrid = el('div', 'ab-sbx-grid cols3', null, lScroll);
    for (const [id, look] of Object.entries(allLooks)) {
      if (!look) continue;
      const order = look.order ?? 'Classic';
      const b = button(lGrid, 'ab-sbx-btn', () => {
        if (this.game?.level?.isTesting) this.game?.pickHeroLook?.(id, { fromArmory: false });
        else this.game?.pickHeroLook?.(id, { fromArmory: true });
        b.blur?.();
        this.refresh();
      });
      b.textContent = look.name;
      b.title = look.order ? `${look.name} (${look.order} Order)` : look.name;
      b.dataset.sbxLook = id;
      this._buttons.looks.push([id, b, order]);
    }
  }

  _buildAssistsSection() {
    const sec = this._section('ASSISTS & TIME SCALE');
    const row = el('div', 'ab-sbx-grid', null, sec);

    this.godBtn = button(row, 'ab-sbx-btn', () => {
      const p = this.game?.player;
      if (p) p.god = !p.god;
      this.godBtn.blur?.();
      this.refresh();
    });
    this.godBtn.dataset.sandboxAction = 'god';

    this.flaskBtn = button(row, 'ab-sbx-btn', () => {
      const p = this.game?.player;
      if (p) p.infiniteFlasks = !p.infiniteFlasks;
      this.flaskBtn.blur?.();
      this.refresh();
    });
    this.flaskBtn.dataset.sandboxAction = 'infFlasks';

    const refillBtn = button(row, 'ab-sbx-btn', () => {
      const g = this.game, p = g?.player;
      if (p) {
        p.hp = p.maxHp;
        p.guard = p.maxGuard ?? p.guard;
        p.flasks = p.maxFlasks ?? p.flasks;
        if (p.tech) p.tech.gauge = p.tech.max ?? 100;
        g?.events?.emit?.('player:spirit');
      }
      refillBtn.blur?.();
      this.refresh();
    });
    refillBtn.textContent = 'REFILL HP / SP';
    refillBtn.dataset.sandboxAction = 'refill';

    const rstBtn = button(row, 'ab-sbx-btn', () => {
      const d = this._dir();
      if (d) {
        d.totalHits = 0;
        d.totalDamage = 0;
        d.lastHitDamage = 0;
        d.dpsSamples.length = 0;
      }
      rstBtn.blur?.();
      this.refresh();
    });
    rstBtn.textContent = 'RESET DPS';
    rstBtn.dataset.sandboxAction = 'resetDps';

    const charBtn = button(row, 'ab-sbx-btn', () => {
      this.game?.hud?.charUi?.open?.();
      charBtn.blur?.();
    });
    charBtn.textContent = 'STATS & SKILLS [C]';
    charBtn.dataset.sandboxAction = 'openChar';

    const expBtn = button(row, 'ab-sbx-btn', () => {
      this.game?.progression?.grantExp?.(250, 'sandbox');
      this.game?.applyProgressionToPlayer?.();
      expBtn.blur?.();
      this.refresh();
    });
    expBtn.textContent = '+250 EXP';
    expBtn.dataset.sandboxAction = 'grantExp';

    this.mountBtn = button(row, 'ab-sbx-btn', () => {
      this.game?.player?.mount?.toggle?.();
      this.mountBtn.blur?.();
      this.refresh();
    });
    this.mountBtn.textContent = 'SUMMON STEED [G]';
    this.mountBtn.dataset.sandboxAction = 'toggleMount';

    const mapBtn = button(row, 'ab-sbx-btn', () => {
      this.toggle(false);
      this.game?.hud?.worldMapUi?.open?.();
      mapBtn.blur?.();
    });
    mapBtn.textContent = 'WORLD MAP [M]';
    mapBtn.dataset.sandboxAction = 'openWorldMap';

    if (this.game?.level?.isOpenWorld) {
      el('div', 'ab-sbx-sub', 'OPEN WORLD LOCATION WARPS', sec);
      const owRow = el('div', 'ab-sbx-grid cols2', null, sec);
      for (const [wid, label, wx, wz, wyaw] of [
        ['wilds', 'WILDS SPAWN', -858, 566, Math.PI],
        ['refuge', 'LAST REFUGE HUB', 0, -10, Math.PI],
        ['oakvale', 'OAKVALE HAMLET', -545, 372, Math.PI],
        ['sanctuary', 'MOONLIT SANCTUARY', -176, -108, Math.PI],
        ['abbey', 'SUNKEN ABBEY', 332, -82, Math.PI],
      ]) {
        const b = button(owRow, 'ab-sbx-btn', () => {
          this._warpOpenWorld(wx, wz, wyaw);
          b.blur?.();
        });
        b.textContent = `WARP · ${label}`;
        b.dataset.owWarp = wid;
      }
    }

    const npcRow = el('div', 'ab-sbx-grid cols2', null, sec);
    for (const npc of STORY_NPCS) {
      const b = button(npcRow, 'ab-sbx-btn', () => {
        const isOw = !!this.game?.level?.isOpenWorld;
        const pSrc = isOw && npc.openPos ? npc.openPos : npc.pos;
        const nYaw = isOw && Number.isFinite(npc.openYaw) ? npc.openYaw : npc.yaw;
        this._warpOpenWorld(pSrc.x + Math.sin(nYaw) * 2.1, pSrc.z + Math.cos(nYaw) * 2.1, nYaw + Math.PI);
        this.game?.hud?.npcDialogUi?.open?.(npc);
        b.blur?.();
      });
      b.textContent = `NPC · ${npc.name.replace(/^THE /, '')}`;
      b.dataset.sandboxAction = `npc:${npc.id}`;
    }

    const spRow = el('div', 'ab-sbx-grid cols3', null, sec);
    for (const s of SPEEDS) {
      const b = button(spRow, 'ab-sbx-btn', () => {
        if (this.game) this.game.debugTimeScale = s;
        b.blur?.();
        this.refresh();
      });
      b.textContent = `SPEED ${s}×`;
      b.dataset.sbxSpeed = String(s);
      this._buttons.speed.push([s, b]);
    }
  }

  _warpOpenWorld(x, z, yaw = Math.PI) {
    const g = this.game;
    const p = g?.player;
    if (!p?.position) return;
    p.debug?.teleport?.(x, z);
    const gy = g.world?.groundHeightAt?.(p.position.x, p.position.z, 0) ?? 0;
    const y = Number.isFinite(gy) ? gy : 0;
    p._groundY = y;
    p.position.y = y;
    p.yaw = yaw;
    if (p.mount?.mounted && p.mount.rig?.root) {
      p.mount.rig.root.position.set(p.position.x, y + (p.mount.y ?? 0), p.position.z);
    }
    g.world?.resolve?.(p.position, 0.55, g.level?.isOpenWorld ? 1200 : 24, true);
    g.world?.forest?.openWorld?.update?.(0, g);
    g.cameraRig?.snap?.(p.position);
  }

  toggle(force) {
    const next = force === undefined ? !this.on : !!force;
    if (next === this.on) return this.on;
    this.on = next;
    this.panel.classList.toggle('on', next);
    this.toggleBtn.classList.toggle('on', next);
    if (next) {
      if (this.body) this.body.scrollTop = 0;
      this.refresh();
    }
    return next;
  }

  open() { return this.toggle(true); }
  close() { return this.toggle(false); }

  refresh() {
    const g = this.game;
    const w = this._weather();
    const wMode = w?.tune ? (w?.mode ?? 'auto') : (this._weatherUiMode ?? 'auto');
    for (const [id, b] of this._buttons.weather) b.classList.toggle('on', id === wMode);

    const d = this._dir();
    const aiMode = d?.aiMode ?? 'spar';
    for (const [id, b] of this._buttons.ai) b.classList.toggle('on', id === aiMode);
    const foeLv = d?.foeLevel ?? 1;
    for (const [lv, b] of this._buttons.foeLevel) b.classList.toggle('on', lv === foeLv);
    const activeBossId = d?.activeBossId ?? null;
    for (const [bid, b] of this._buttons.bosses) b.classList.toggle('on', bid === activeBossId);
    if (this.respawnBtn) {
      const ar = !!d?.autoRespawn;
      this.respawnBtn.textContent = `AUTO-RESPAWN: ${ar ? 'ON' : 'OFF'}`;
      this.respawnBtn.classList.toggle('on', ar);
    }

    const eqSpell = g?.activeSpell ?? g?.player?.weaponFx?.activeSpell ?? 'auto';
    for (const [sid, b] of this._buttons.spells) b.classList.toggle('on', sid === eqSpell);

    for (const [cid, b] of this._buttons.weaponCats) b.classList.toggle('on', cid === this._weaponCat);
    const eqWeapon = g?.player?.loadout?.weapon ?? g?.heroLoadout?.weapon ?? 'wanderer.sword';
    for (const [id, b, cat] of this._buttons.weapons) {
      b.classList.toggle('on', id === eqWeapon);
      const show = this._weaponCat === 'all' || cat === this._weaponCat;
      b.hidden = !show;
      if (b.style) b.style.display = show ? '' : 'none';
    }

    const eqTech = g?.technique ?? null;
    for (const [id, b] of this._buttons.techs) b.classList.toggle('on', id === eqTech);

    for (const [cid, b] of this._buttons.lookCats) b.classList.toggle('on', cid === this._lookCat);
    const eqLook = g?.player?.look ?? g?.heroLook ?? 'shroud';
    for (const [id, b, order] of this._buttons.looks) {
      b.classList.toggle('on', id === eqLook);
      const show = this._lookCat === 'all' || order === this._lookCat;
      b.hidden = !show;
      if (b.style) b.style.display = show ? '' : 'none';
    }

    const p = g?.player;
    if (this.godBtn) {
      const on = !!p?.god;
      this.godBtn.textContent = `GOD MODE: ${on ? 'ON' : 'OFF'}`;
      this.godBtn.classList.toggle('on', on);
    }
    if (this.flaskBtn) {
      const on = !!p?.infiniteFlasks;
      this.flaskBtn.textContent = `INF FLASKS: ${on ? 'ON' : 'OFF'}`;
      this.flaskBtn.classList.toggle('on', on);
    }
    const spd = g?.debugTimeScale ?? 1;
    for (const [s, b] of this._buttons.speed) b.classList.toggle('on', Math.abs(spd - s) < 0.05);
    if (this.mountBtn) {
      const m = !!p?.mounted;
      this.mountBtn.textContent = m ? 'DISMOUNT STEED [G]' : 'SUMMON STEED [G]';
      this.mountBtn.classList.toggle('on', m);
    }

    const vpId = g?.visualProfile?.id ?? 'hybrid_classic';
    for (const [id, b] of this._buttons.profiles) b.classList.toggle('on', id === vpId);
    const csId = g?.charStyle ?? 'ink';
    for (const [id, b] of this._buttons.charStyles) b.classList.toggle('on', id === csId);
    const camId = g?.cameraPreset ?? 'tactical';
    for (const [id, b] of this._buttons.camPresets) b.classList.toggle('on', id === camId);
    const wc = this._waterCtrl();
    const reflId = wc?.config?.preset ?? g?.reflectionQuality ?? g?.pipeline?.reflectionQuality ?? 'high';
    for (const [id, b] of this._buttons.reflections) b.classList.toggle('on', id === reflId);
    for (const [key, b, label] of this._buttons.waterToggles) {
      const on = wc?.config ? !!wc.config[key] : true;
      b.textContent = `${label}: ${on ? 'ON' : 'OFF'}`;
      b.classList.toggle('on', on);
    }
    const dbg = wc?.config?.debugMode ?? 0;
    for (const [did, b] of this._buttons.waterDebugs) b.classList.toggle('on', did === dbg);
    const circMode = wc?.config?.circularGlyphMode ?? 'balanced';
    for (const [gid, b] of this._buttons.circularModes) b.classList.toggle('on', gid === circMode);
    if (wc?.config && this._waterSliders) {
      for (const [key, label, inp, lbl] of this._waterSliders) {
        const v = Number(wc.config[key]);
        if (Number.isFinite(v)) {
          inp.value = String(v);
          lbl.textContent = `${label}: ${v.toFixed(2)}`;
        }
      }
    }
    if (this.cinemaMatBtn) {
      const on = (g?.U?.uCinemaMat?.value ?? 0) > 0.5;
      this.cinemaMatBtn.textContent = `TREE/STONE MAT: ${on ? 'ON' : 'OFF'}`;
      this.cinemaMatBtn.classList.toggle('on', on);
    }
    if (this.cinemaGrassBtn) {
      const on = !!g?.world?.grass?.mesh?.visible;
      this.cinemaGrassBtn.textContent = `3D GRASS: ${on ? 'ON' : 'FLAT'}`;
      this.cinemaGrassBtn.classList.toggle('on', on);
    }
    if (this.cinemaHeroBtn) {
      const on = (g?.U?.uCinemaHero?.value ?? 0) > 0.5;
      this.cinemaHeroBtn.textContent = `PHASE 3 ARMOR: ${on ? 'ON' : 'OFF'}`;
      this.cinemaHeroBtn.classList.toggle('on', on);
    }
    if (this.cinemaPhysicsBtn) {
      const on = (g?.U?.uCinemaPhysics?.value ?? 0) > 0.5;
      this.cinemaPhysicsBtn.textContent = `PHASE 4 PHYSICS: ${on ? 'ON' : 'OFF'}`;
      this.cinemaPhysicsBtn.classList.toggle('on', on);
    }
    if (this.cinemaVfxBtn) {
      const on = (g?.U?.uCinemaVfx?.value ?? 0) > 0.5;
      this.cinemaVfxBtn.textContent = `PHASE 5 VFX: ${on ? 'ON' : 'OFF'}`;
      this.cinemaVfxBtn.classList.toggle('on', on);
    }
    const eqEnchant = g?.weaponEnchant ?? 'auto';
    for (const [id, b] of this._buttons.enchants) b.classList.toggle('on', id === eqEnchant);

    // Sync Samurai V1 Lab + VFX Inspector + Wind/Lighting/Japanese Env state
    const sv = this._samuraiSys();
    const setActive = !!sv?.isSetActive?.();
    const lookSam = p?.look === SAMURAI_V1_COSTUME_ID;
    const wpnKat = p?.loadout?.weapon === KATANA_V1_WEAPON_ID;
    for (const [mode, b] of this._buttons.samuraiBtns) {
      const on = (mode === 'both' && setActive) || (mode === 'costume' && lookSam) || (mode === 'weapon' && wpnKat);
      b.classList.toggle('on', on);
    }
    if (sv?.vfxConfig) {
      for (const [key, b, label] of this._buttons.samuraiVfxToggles) {
        const on = !!sv.vfxConfig[key];
        b.textContent = `${label}: ${on ? 'ON' : 'OFF'}`;
        b.classList.toggle('on', on);
      }
      if (this._vfxSliders) {
        for (const [key, label, inp, lbl] of this._vfxSliders) {
          const val = Number(sv.vfxConfig[key]);
          if (Number.isFinite(val)) {
            inp.value = String(val);
            lbl.textContent = `${label}: ${val.toFixed(2)}`;
          }
        }
      }
    }
    if (this.jpEnvBtn) {
      const jpOn = !!d?.jpEnvActive;
      this.jpEnvBtn.textContent = `JAPANESE COURTYARD: ${jpOn ? 'ON' : 'OFF'}`;
      this.jpEnvBtn.classList.toggle('on', jpOn);
    }
    for (const [wid, b] of this._buttons.windPresets) b.classList.toggle('on', wid === (this._windMode ?? 'auto'));
    const curLight = d?.lighting?.mode ?? 'default';
    for (const [lid, b] of this._buttons.lightPresets) b.classList.toggle('on', lid === curLight);

    const wClock = d?.weather ?? g?.dragon?.weather;
    if (wClock) {
      if (this.clockPauseBtn) {
        this.clockPauseBtn.textContent = wClock.clockPaused ? 'CLOCK: PAUSED' : 'CLOCK: RUN';
        this.clockPauseBtn.classList.toggle('on', !!wClock.clockPaused);
      }
      if (this.clockSkyBtn) {
        const skyOn = !!d?.clockSkySync;
        this.clockSkyBtn.textContent = `CLOCK SKY: ${skyOn ? 'ON' : 'OFF'}`;
        this.clockSkyBtn.classList.toggle('on', skyOn);
      }
      const spMult = wClock.timeScaleMult ?? 1;
      for (const [spd, b] of this._buttons.clockSpeeds) {
        b.classList.toggle('on', Math.abs(spMult - spd) < 0.05);
      }
    }

    this._syncReadout();
  }

  _syncReadout() {
    const d = this._dir();
    const wClock = d?.weather ?? this.game?.dragon?.weather;
    if (this.clockReadout && wClock) {
      this.clockReadout.textContent = `${wClock.hourText} · ${wClock.phaseLabel} · DAY ${wClock.dayCount ?? 1}${wClock.clockPaused ? ' · PAUSED' : ''}`;
    }
    const t = d?.activeTarget && (d.activeTarget.isTargetable?.() ?? !d._bossDead?.(d.activeTarget)) ? d.activeTarget : null;
    const w = this._weather();
    const wc = this._waterCtrl();
    const waterWet = wc?.config?.rainEnabled ? (wc.config.rainIntensity ?? 0) : 0;
    const effWet = w?.mode === 'clear' ? 0 : Math.max(w?.wet ?? 0, waterWet);
    const wetPct = Math.round(Math.max(0, Math.min(1, effWet)) * 100);
    const modeLabel = w?.tune ? (w.mode === 'auto' ? w.spell ?? 'auto' : w.mode ?? 'clear') : (this._weatherUiMode ?? (waterWet > 0 ? 'rain' : 'clear'));
    const wLbl = `${modeLabel} (${wetPct}%)`;
    const tLabel = String(t?.variant ?? t?.bossId ?? t?.name ?? 'target').toUpperCase();
    if (this.statTarget) this.statTarget.textContent = t ? `${tLabel} ${Math.round(t.hp)}/${Math.round(t.maxHp)}` : 'NONE';
    if (this.statMobs) this.statMobs.textContent = `${d?.livingCount ?? 0} LIVE`;
    if (this.statWeather) this.statWeather.textContent = wLbl.toUpperCase();
    if (this.statDps) this.statDps.textContent = d ? `${Math.round(Number(d.lastHitDamage) || 0)} / ${Math.round(Number(d.recentDps) || 0)} DPS` : '0 / 0 DPS';
  }

  update() {
    if (!this.on) return;
    this._syncReadout();
  }

  dispose() {
    globalThis.removeEventListener?.('keydown', this._onKey);
    this.toggleBtn?.remove?.();
    this.panel?.remove?.();
  }
}
