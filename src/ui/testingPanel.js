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
import { STORY_NPCS } from '../entities/npc/npcs.js';
import { button, el } from './dom.js';
import { SandboxEditorUi } from './sandboxEditor.js';
import { WorldCreatorUi } from './worldCreatorUi.js';

const WEATHER_MODES = Object.freeze([
  ['auto', 'AUTO'],
  ['clear', 'CLEAR'],
  ['drizzle', 'DRIZZLE'],
  ['rain', 'RAIN'],
  ['storm', 'STORM'],
]);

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
    this._workspace = 'combat'; // 'combat' | 'studio'
    this._buttons = { weather: [], ai: [], foeLevel: [], bosses: [], weapons: [], looks: [], techs: [], speed: [], profiles: [], charStyles: [], camPresets: [], reflections: [], enchants: [], spells: [], weaponCats: [], lookCats: [], workspaceTabs: [] };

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

    const tabStrip = el('div', 'ab-sbx-grid', null, this.panel);
    tabStrip.style.padding = '6px 10px 0';
    for (const [wid, lbl] of [['combat', 'COMBAT & GEAR'], ['studio', 'ASSET STUDIO']]) {
      const tb = button(tabStrip, 'ab-sbx-btn', () => {
        this.setWorkspace(wid);
        tb.blur?.();
      });
      tb.textContent = lbl;
      tb.dataset.sbxWorkspace = wid;
      this._buttons.workspaceTabs.push([wid, tb]);
    }

    this.body = el('div', 'ab-sbx-body', null, this.panel);
    this._combatWrap = el('div', 'ab-sbx-sec', null, this.body);
    this._studioWrap = el('div', 'ab-sbx-sec', null, this.body);
    this._studioWrap.style.display = 'none';

    this.bodyOrig = this.body;
    this.body = this._combatWrap;
    this._buildTelemetry();
    if (game?.level?.isCinemaWorld || game?.visualProfile?.isExperimental) this._buildStudioSection();
    this._buildWeatherSection();
    this._buildMobSection();
    this._buildWeaponSection();
    this._buildAssistsSection();
    this.body = this.bodyOrig;

    this.creatorUi = !game?.level?.isCinemaWorld
      ? new WorldCreatorUi(game, parent, {
          onExit: () => {
            this.toggle(true);
            this.setWorkspace('studio');
          },
        })
      : null;

    this.studioUi = new SandboxEditorUi(game, this._studioWrap, () => {
      if (this.creatorUi) {
        this.close();
        this.creatorUi.open('original_grass');
      }
    });

    this._onKey = (e) => {
      if (e.code !== 'KeyT' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const st = this.game?.state;
      if (st === 'title' || st === 'paused' || st === 'dead') return;
      if (this.game?.hud?.settingsUi?.on || this.game?.hud?.remapUi?.on || this.game?.hud?.newsUi?.on) return;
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

  _buildWeatherSection() {
    const sec = this._section('WEATHER & STORM');
    const row = el('div', 'ab-sbx-grid', null, sec);
    for (const [id, label] of WEATHER_MODES) {
      const b = button(row, 'ab-sbx-btn', () => {
        this._weather()?.setMode?.(id, 0.8);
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
    el('div', 'ab-sbx-sub', 'ELDEN RING SPELLS [V]', sec);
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
        this.game?.pickGearSlot?.('weapon', w.id, { fromArmory: true });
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
        this.game?.pickHeroLook?.(id, { fromArmory: true });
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
    mapBtn.textContent = 'WORLD MAP [N]';
    mapBtn.dataset.sandboxAction = 'openWorldMap';

    const npcRow = el('div', 'ab-sbx-grid cols2', null, sec);
    for (const npc of STORY_NPCS) {
      const b = button(npcRow, 'ab-sbx-btn', () => {
        const p = this.game?.player?.position;
        if (p) {
          p.x = npc.pos.x + Math.sin(npc.yaw) * 2.1;
          p.z = npc.pos.z + Math.cos(npc.yaw) * 2.1;
          this.game?.world?.resolve?.(p, 0.55, 24, true);
        }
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

  toggle(force) {
    const next = force === undefined ? !this.on : !!force;
    if (next === this.on) return this.on;
    this.on = next;
    this.panel.classList.toggle('on', next);
    this.toggleBtn.classList.toggle('on', next);
    if (next) this.refresh();
    return next;
  }

  setWorkspace(mode) {
    this._workspace = mode === 'studio' ? 'studio' : 'combat';
    this.panel?.classList?.toggle('studio-wide', this._workspace === 'studio');
    if (this._combatWrap) this._combatWrap.style.display = this._workspace === 'combat' ? 'flex' : 'none';
    if (this._studioWrap) this._studioWrap.style.display = this._workspace === 'studio' ? 'flex' : 'none';
    for (const [wid, b] of this._buttons.workspaceTabs) b.classList.toggle('on', wid === this._workspace);
    if (this._workspace === 'studio') this.studioUi?.refresh?.();
    return this._workspace;
  }

  open() { return this.toggle(true); }
  close() { return this.toggle(false); }

  refresh() {
    for (const [wid, b] of this._buttons.workspaceTabs) b.classList.toggle('on', wid === this._workspace);
    const g = this.game;
    const w = this._weather();
    const wMode = w?.mode ?? 'auto';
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
    const reflId = g?.reflectionQuality ?? g?.pipeline?.reflectionQuality ?? 'high';
    for (const [id, b] of this._buttons.reflections) b.classList.toggle('on', id === reflId);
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

    this._syncReadout();
  }

  _syncReadout() {
    const d = this._dir();
    const t = d?.activeTarget && (d.activeTarget.isTargetable?.() ?? !d._bossDead?.(d.activeTarget)) ? d.activeTarget : null;
    const w = this._weather();
    const wetPct = Math.round(Math.max(0, Math.min(1, w?.wet ?? 0)) * 100);
    const wLbl = `${w?.mode === 'auto' ? w?.spell ?? 'auto' : w?.mode ?? 'clear'} (${wetPct}%)`;
    const tLabel = String(t?.variant ?? t?.bossId ?? t?.name ?? 'target').toUpperCase();
    if (this.statTarget) this.statTarget.textContent = t ? `${tLabel} ${Math.round(t.hp)}/${Math.round(t.maxHp)}` : 'NONE';
    if (this.statMobs) this.statMobs.textContent = `${d?.livingCount ?? 0} LIVE`;
    if (this.statWeather) this.statWeather.textContent = wLbl.toUpperCase();
    if (this.statDps) this.statDps.textContent = d ? `${Math.round(d.lastHitDamage)} / ${d.recentDps} DPS` : '0 / 0 DPS';
  }

  update() {
    if (this.creatorUi?.on) this.creatorUi.refresh();
    if (!this.on) return;
    this._syncReadout();
    if (this._workspace === 'studio') this.studioUi?.refresh?.();
  }

  dispose() {
    globalThis.removeEventListener?.('keydown', this._onKey);
    this.studioUi?.dispose?.();
    this.creatorUi?.dispose?.();
    this.toggleBtn?.remove?.();
    this.panel?.remove?.();
  }
}
