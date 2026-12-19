import * as THREE from 'three';
import { SkeletonMob } from '../entities/enemies/skeleton/skeleton.js';
import { NpcSanctuary } from '../entities/npc/npcs.js';
import { OPEN_REGIONS, OPEN_LANDMARKS, OPEN_MONSTER_PACKS, OPEN_MINIBOSS_SPAWNS, OPEN_ARMOR_STANDS, regionById } from '../world/openWorldLayout.js';
import { ARENA_SPECS } from '../world/openWorldArenas.js';
import { BESTIARY_SPECS, DUELIST_IDS } from '../entities/enemies/openWorld/bestiaryCatalog.js';
import { OpenWorldEnemy } from '../entities/enemies/openWorld/openWorldEnemy.js';
import { OpenWorldQuests } from '../world/openWorldQuests.js';
import { OpenWorldBountyDirector } from '../world/openWorldBounties.js';
import { MemoryEchoesController } from '../world/memoryEchoes.js';
import { OpenWorldShrinesController } from '../world/openWorldShrines.js';
import { applyDifficultyToActor } from '../net/coopScaling.js';
import { scaledEnemyLevel, effectiveExpReward } from '../game/progression.js';
import { prep, carve } from '../world/forest.js';
import { createPropArtMaterial } from '../render/materials.js';

const HUB_SERVICE_NPCS = Object.freeze([
  {
    id: 'hub_healer',
    name: 'SISTER ELARA',
    role: 'Emerald Sanctuary Physician · Healing Quarter',
    x: -41.5, z: -29.0, yaw: 0.48,
    col: [0.18, 0.44, 0.36],
    quote: 'Even fractured time bends before restorative moss and steady breath.',
    lore: 'Keeper of the Emerald Sanctuary in The Last Refuge. Tends wounded knights and tired spectral steeds without asking gold.',
    actions: [{ id: 'healSanctuary', label: 'RESTORE VITALITY, FLASKS & WARHORSE' }, { id: 'refill', label: 'REFILL CRIMSON FLASKS' }],
  },
  {
    id: 'hub_alchemist',
    name: 'VESPER THE DISTILLER',
    role: 'Alchemist of Ember Tinctures · North-East Ward',
    x: 20.5, z: -34.0, yaw: -0.35,
    col: [0.42, 0.22, 0.56],
    quote: 'A sip of liquefied ember sharpens edge and nerve for ninety fleeting heartbeats.',
    lore: 'Brews crystalline spirit tonics from Shattered Foundry shards and Ashfall cinder.',
    actions: [{ id: 'brewTonic', label: 'DRINK EMBER TONIC (30 ECHOES · +15% DMG 90s)' }, { id: 'buyEmberSalt', label: 'CRUSH EMBER SALTS (50 ECHOES)' }],
  },
  {
    id: 'hub_innkeeper',
    name: 'MASTER BRAM',
    role: 'Host of the Golden Flagon Great Hall · Tavern Quarter',
    x: 29.0, z: 43.0, yaw: -0.55,
    col: [0.48, 0.26, 0.14],
    quote: 'Stairs to the loft are sound oak—climb up to see who left the iron strongbox behind.',
    lore: 'Keeps the Great Hall hearth roaring day and night for travelers crossing between kingdoms.',
    actions: [{ id: 'innRest', label: 'REST BY TAVERN HEARTH (FULL HEAL)' }, { id: 'openMap', label: 'INSPECT KINGDOM MAP [M]' }],
  },
  {
    id: 'hub_stable',
    name: 'CORVUS THE GROOM',
    role: 'Master of Stables · North-West Courtyard',
    x: -18.0, z: -32.0, yaw: 0.28,
    col: [0.34, 0.24, 0.16],
    quote: 'Once the Fallen Knight gifts his silver bridle, summon your steed with [G] beyond the gates.',
    lore: 'Maintains oats, saddle harnesses, and spectral barding inside the Refuge Stable Barn.',
    actions: [{ id: 'stableBond', label: 'REVIVE & TEND SPECTRAL WARHORSE [G]' }, { id: 'claimMount', label: 'CHECK WARHORSE QUEST STATUS' }],
  },
  {
    id: 'hub_warden',
    name: 'SERGEANT VANE',
    role: 'Garrison Drill Master · Barracks Training Yard',
    x: -29.5, z: 37.5, yaw: 0.35,
    col: [0.36, 0.14, 0.16],
    quote: 'Strike the ashwood mannequins behind me till your steel sings in one unbroken cadence.',
    lore: 'Trains Refuge levies beside the southwest Barracks yard. Strike nearby dummies to test combos and posture breaks.',
    actions: [{ id: 'garrisonSpar', label: 'INSPECT GARRISON TRAINING DUMMIES' }, { id: 'challengeDuelist', label: 'CHALLENGE CITADEL ARENA DUELIST' }, { id: 'openSkills', label: "OPEN CONQUEROR'S LEDGER & SKILLS [C]" }],
  },
  {
    id: 'ash_prisoner',
    name: 'BOUND WATCHMAN',
    role: 'Captive Sentinel · Ashfall Underground Dungeon',
    x: -546.5, z: -269.5, yaw: 0.72,
    col: [0.22, 0.24, 0.28],
    quote: 'Release the iron cell lever! Above these ash walls, steampunk winches climb to Skybreak Summit.',
    lore: 'Captured scout locked beneath Ashfall Courtyard before Shen Hui sealed the northern caldera pass.',
    actions: [{ id: 'prisonerLore', label: 'HEAR SCOUT WARNING ABOUT NORTHERN PASS' }, { id: 'openMap', label: 'CHART NORTHERN HIGHLANDS [N]' }],
  },
]);

function makeHubNpcMesh(spec, U) {
  if (!U) return null;
  const grp = new THREE.Group();
  grp.name = `hub_npc_${spec.id}`;
  const mat = createPropArtMaterial(U, { side: THREE.FrontSide });
  const parts = [
    [0.54, 1.08, 0.36, 0, 0.62, 0, spec.col],
    [0.64, 0.18, 0.44, 0, 1.15, 0, [spec.col[0] * 1.18, spec.col[1] * 1.18, spec.col[2] * 1.18]],
    [0.34, 0.34, 0.34, 0, 1.46, 0, [0.58, 0.48, 0.40]],
    [0.44, 0.22, 0.44, 0, 1.68, -0.02, spec.col],
    [0.10, 1.55, 0.10, 0.36, 0.78, 0.14, [0.32, 0.24, 0.16]],
  ];
  for (const [w, h, d, px, py, pz, col] of parts) {
    const g = prep(new THREE.BoxGeometry(w, h, d));
    g.translate(px, py, pz);
    carve(g, { col, ink: 1.0, ao: () => 0.9 });
    const m = new THREE.Mesh(g, mat);
    grp.add(m);
  }
  grp.position.set(spec.x, 0, spec.z);
  grp.rotation.y = spec.yaw ?? 0;
  return grp;
}

class TrainingDummyTarget {
  constructor(director, spec) {
    this.director = director;
    this.id = spec.id;
    this.label = spec.label ?? 'Training Dummy';
    this.position = new THREE.Vector3(spec.x, spec.y ?? 0, spec.z);
    this.hp = 9999;
    this.maxHp = 9999;
    this.posture = 0;
    this.maxPosture = 100;
    this.broken = false;
    this.mode = 'idle';
    this.isDummy = true;
    this.radius = 0.48;
    const baseY = spec.y ?? 0;
    this.bodyCircles = [{ x: spec.x, z: spec.z, r: 0.48 }];
    this.hurtSpheres = [
      { x: spec.x, y: baseY + 1.62, z: spec.z, r: 0.36, part: 'head', mult: 1.25, _mob: this },
      { x: spec.x, y: baseY + 1.12, z: spec.z, r: 0.56, part: 'body', mult: 1.0, _mob: this },
    ];
  }

  isTargetable() { return true; }
  lockPoint(out) { return out.set(this.position.x, this.position.y + 1.25, this.position.z); }
  nearestPoint(_from, out) { return out.set(this.position.x, this.position.y + 1.12, this.position.z); }

  addPosture(amount = 0) {
    this.posture = (this.posture + Math.max(0, amount)) % this.maxPosture;
    this.broken = this.posture > this.maxPosture * 0.85;
    return this.broken;
  }

  takeHit(info = {}) {
    const mult = fin(info?.mult, 1.0);
    const dmg = Math.max(1, Math.round(fin(info?.damage, 20) * mult));
    this.addPosture(18);
    const add = this.director?.game?.fx?.add;
    if (add?.spawn) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        add.spawn({
          x: this.position.x + Math.cos(a) * 0.25,
          y: this.position.y + 1.25,
          z: this.position.z + Math.sin(a) * 0.25,
          vx: Math.cos(a) * 2.1,
          vy: 1.4 + (i % 3) * 0.4,
          vz: Math.sin(a) * 2.1,
          life: 0.32,
          size: 0.16,
          sizeEnd: 0.04,
          glyph: '*+#'[i % 3],
          color: [1.4, 1.05, 0.45],
          colorEnd: [0.9, 0.4, 0.1],
          alpha: 0.9,
          alphaEnd: 0,
        });
      }
    }
    this.director?._log?.(`${this.label} struck for ${dmg} DMG (${info?.part ?? 'body'}).`, 'combat');
    return dmg;
  }

  onParried() { return false; }
  onExecute(info = {}) { return this.takeHit({ ...info, damage: Math.round(fin(info?.damage, 45) * 1.5), part: 'execute' }); }
}

const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
export const OPENWORLD_SAVE_KEY = 'gcd.openworld.v1';

const SANCTUARY_KIT = Object.freeze({
  letters: true,
  heroLines: true,
  printOwn: 0,
  printShade: 0,
});

/**
 * Combined Open World Gameplay Director (`src/levels/openWorldDirector.js`).
 * Drives Story Prologue Awakening & Chapter One (`Resurrection Wilds` + `Echoes of the Fallen`),
 * Distributed Story NPCs across `Resurrection Wilds`, `Moonlit Sanctuary` & `The Last Refuge`,
 * Explorative Campfire Discovery/Unlock + Rest/Fast Travel, Streamed Skeleton Patrols,
 * and 1 Active Regional Keeper inside their authentic Boss Rush Sanctum Arena.
 */
export class OpenWorldDirector {
  constructor(game, opts = {}) {
    this.game = game;
    this.name = 'THE ELEVENTH HOUR WORLD';
    this.isOpenWorld = true;
    this.isTesting = true;
    this.perMobPoison = true;

    this.mobs = [];
    this.activeBoss = null;
    this.activeBossRegion = null;
    this.activeTarget = null;
    this._savedWorldCfg = null;
    this._attached = false;

    this.state = 'explore';
    this.mode = 'idle';
    this.broken = false;
    this.phase = 1;
    this.phaseAt = [1];
    this.lives = { total: 1, left: 1 };
    this.maxHp = 200;
    this.hp = 0;
    this.maxPosture = 50;
    this.posture = 0;
    const wilds = regionById('wilds');
    this.position = new THREE.Vector3(wilds.spawn.x, 0, wilds.spawn.z);
    this._spheres = [];
    this._circles = [];
    this._v = new THREE.Vector3();
    this._flameAcc = 0;
    this._beaconAcc = 0;
    this._bfLight = null;
    this._bfLightId = null;
    this.mapMarker = null;

    // Story NPCs placed naturally across Resurrection Wilds, Moonlit Sanctuary & The Last Refuge
    this.npcs = new NpcSanctuary(game, {
      enabled: game?.level?.id === 'openworld',
      openWorld: true,
    });

    this.storage = opts.storage !== undefined
      ? opts.storage
      : (game?.level?.isCinemaWorld ? null : (globalThis.localStorage ?? null));

    // Only Resurrection Wilds Campfire is unlocked at initial awakening; others must be explored & kindled
    this.discovered = new Set(['wilds']);
    this.unlockedBonfires = new Set(['wilds']);
    this.conquered = new Set();
    this.claimedChests = new Set();
    this.readLore = new Set();
    this.unlockedShortcuts = new Set();
    this.activatedWaystones = new Set();
    this.activatedRunes = new Set();
    this.harvestedCrystals = new Set();
    this.liftStates = {};
    this._shortcutsSynced = false;
    this._worldStateSynced = false;
    this._lightsMounted = false;
    this._mountedLights = [];
    this._tonicTimer = 0;
    this.trainingDummies = [];
    this.hubNpcs = [];
    this.defeatedMiniBosses = new Set();
    this.defeatedDuelists = new Set();
    this.rematchWins = {};
    this.quests = new OpenWorldQuests();
    this.bounties = new OpenWorldBountyDirector();
    this.echoes = new MemoryEchoesController();
    this.shrines = new OpenWorldShrinesController();
    this._bossStartedAt = 0;
    this._lastWeatherKey = null;
    this.currentRegionId = 'wilds';
    this.activeCheckpoint = { ...wilds.bonfire };
    this.quest = {
      id: 'echoes_of_the_fallen',
      title: 'Echoes of the Fallen',
      stage: 0, // 0: wilds intro -> 1: hunting skeletons (1-2/3) -> 2: completed -> head NE to Last Refuge
      killsInWilds: 0,
      targetKills: 3,
      spokeKnight: false,
    };
    this._loadProgress();

    // Camp slots per territory + frontier landmarks + 22 Bestiary packs + 8 Roaming Mini Bosses
    this.camps = [];
    let seedBase = 0x11e70001;
    const addCamp = (region, x, z, members, baseLevel, opts = {}) => {
      seedBase = (Math.imul(seedBase, 1664525) + 1013904223) >>> 0;
      this.camps.push({
        id: opts.id ?? `${region.id}_${this.camps.length}`,
        region,
        regionId: region.id,
        x,
        z,
        members,
        baseLevel,
        elite: !!opts.elite,
        miniboss: !!opts.miniboss,
        roam: !!opts.miniboss,
        spawned: false,
        respawnT: 0,
        seed: seedBase,
      });
    };

    for (const reg of OPEN_REGIONS) {
      if (!reg.patrol) continue;
      const cx = reg.id === 'wilds' ? wilds.x + 28 : reg.x;
      const cz = reg.id === 'wilds' ? wilds.z - 18 : reg.z + 24;
      const cnt = reg.patrol.count ?? 3;
      const members = Array.from({ length: cnt }, () => reg.patrol.variant ?? 'skirmisher');
      addCamp(reg, cx, cz, members, reg.patrol.level ?? 1, { id: `reg_${reg.id}` });
    }
    for (const lm of OPEN_LANDMARKS) {
      if (!lm.patrol) continue;
      const cnt = lm.patrol.count ?? 3;
      const members = Array.from({ length: cnt }, () => lm.patrol.variant ?? 'skirmisher');
      addCamp(lm, lm.x + 8, lm.z + 8, members, lm.patrol.level ?? 4, { id: `lm_${lm.id}` });
    }
    for (const pk of OPEN_MONSTER_PACKS) {
      const reg = regionById(pk.regionId) ?? wilds;
      addCamp(reg, pk.x, pk.z, pk.members, pk.level ?? 4, { id: pk.id, elite: pk.elite });
    }
    for (const mb of OPEN_MINIBOSS_SPAWNS) {
      const reg = regionById(mb.regionId) ?? wilds;
      addCamp(reg, mb.x, mb.z, [mb.id], mb.level ?? 12, { id: `mb_${mb.id}`, miniboss: true });
    }
  }

  _loadProgress() {
    try {
      const raw = this.storage?.getItem?.(OPENWORLD_SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.discovered)) {
        for (const id of parsed.discovered) if (regionById(id)) this.discovered.add(id);
      }
      if (Array.isArray(parsed.unlockedBonfires)) {
        for (const id of parsed.unlockedBonfires) if (regionById(id)) this.unlockedBonfires.add(id);
      }
      if (Array.isArray(parsed.conquered)) {
        for (const id of parsed.conquered) if (regionById(id)) this.conquered.add(id);
      }
      if (Array.isArray(parsed.claimedChests)) {
        for (const id of parsed.claimedChests) if (typeof id === 'string') this.claimedChests.add(id);
      }
      if (Array.isArray(parsed.readLore)) {
        for (const id of parsed.readLore) if (typeof id === 'string') this.readLore.add(id);
      }
      if (Array.isArray(parsed.unlockedShortcuts)) {
        for (const id of parsed.unlockedShortcuts) if (typeof id === 'string') this.unlockedShortcuts.add(id);
      }
      if (Array.isArray(parsed.activatedWaystones)) {
        for (const id of parsed.activatedWaystones) if (typeof id === 'string') this.activatedWaystones.add(id);
      }
      if (Array.isArray(parsed.activatedRunes)) {
        for (const id of parsed.activatedRunes) if (typeof id === 'string') this.activatedRunes.add(id);
      }
      if (Array.isArray(parsed.harvestedCrystals)) {
        for (const id of parsed.harvestedCrystals) if (typeof id === 'string') this.harvestedCrystals.add(id);
      }
      if (parsed.liftStates && typeof parsed.liftStates === 'object') {
        for (const [k, v] of Object.entries(parsed.liftStates)) {
          if (typeof k === 'string') this.liftStates[k] = !!v;
        }
      }
      if (parsed.quest && typeof parsed.quest === 'object') {
        this.quest.stage = Math.max(0, Math.min(2, Math.round(fin(parsed.quest.stage, 0))));
        this.quest.killsInWilds = Math.max(0, Math.round(fin(parsed.quest.killsInWilds, 0)));
        this.quest.spokeKnight = !!parsed.quest.spokeKnight;
      }
      if (Array.isArray(parsed.defeatedMiniBosses)) {
        for (const id of parsed.defeatedMiniBosses) if (typeof id === 'string') this.defeatedMiniBosses.add(id);
      }
      if (Array.isArray(parsed.defeatedDuelists)) {
        for (const id of parsed.defeatedDuelists) if (typeof id === 'string') this.defeatedDuelists.add(id);
      }
      if (parsed.rematchWins && typeof parsed.rematchWins === 'object') {
        for (const [k, v] of Object.entries(parsed.rematchWins)) {
          if (typeof k === 'string') this.rematchWins[k] = Math.max(0, Math.round(fin(v, 0)));
        }
      }
      if (parsed.quests) this.quests.load(parsed.quests);
      if (parsed.bounties) this.bounties.load(parsed.bounties);
      if (parsed.echoes) this.echoes.load(parsed.echoes);
      if (parsed.shrines) this.shrines.load(parsed.shrines);
      if (parsed.weather && typeof parsed.weather === 'object') {
        this._pendingWeatherSave = parsed.weather;
        const liveW = this.game?.world?.forest?.openWorld?.weather;
        if (liveW?.load) {
          liveW.load(this._pendingWeatherSave);
          this._pendingWeatherSave = null;
        }
      }
      if (parsed.checkpoint && Number.isFinite(parsed.checkpoint.x) && Number.isFinite(parsed.checkpoint.z)) {
        this.activeCheckpoint = { x: parsed.checkpoint.x, z: parsed.checkpoint.z };
      }
      if (parsed.marker && Number.isFinite(parsed.marker.x) && Number.isFinite(parsed.marker.z)) {
        this.mapMarker = {
          x: Math.round(parsed.marker.x),
          z: Math.round(parsed.marker.z),
          label: String(parsed.marker.label || 'Custom Waypoint'),
        };
      }
    } catch {
      /* ignore corrupt storage */
    }
  }

  _saveProgress() {
    try {
      this.storage?.setItem?.(OPENWORLD_SAVE_KEY, JSON.stringify({
        v: 1,
        discovered: [...this.discovered],
        unlockedBonfires: [...this.unlockedBonfires],
        conquered: [...this.conquered],
        claimedChests: [...this.claimedChests],
        readLore: [...this.readLore],
        unlockedShortcuts: [...this.unlockedShortcuts],
        activatedWaystones: [...this.activatedWaystones],
        activatedRunes: [...this.activatedRunes],
        harvestedCrystals: [...this.harvestedCrystals],
        liftStates: { ...this.liftStates },
        checkpoint: this.activeCheckpoint,
        quest: this.quest,
        defeatedMiniBosses: [...this.defeatedMiniBosses],
        defeatedDuelists: [...this.defeatedDuelists],
        rematchWins: { ...this.rematchWins },
        quests: this.quests.serialize(),
        bounties: this.bounties.serialize(),
        echoes: this.echoes.serialize(),
        shrines: this.shrines.serialize(),
        weather: this.weather?.serialize?.() ?? this._pendingWeatherSave ?? null,
        marker: this.mapMarker,
      }));
    } catch {
      /* ignore storage errors */
    }
  }

  /** Place a custom navigation marker on the World Map with live compass + ETA tracking. */
  setMarker(x, z, label = 'Custom Waypoint') {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    this.mapMarker = {
      x: Math.round(Math.max(-1160, Math.min(1160, x))),
      z: Math.round(Math.max(-860, Math.min(860, z))),
      label: String(label || 'Custom Waypoint'),
    };
    this._saveProgress();
    this._log(`Waypoint marked: ${this.mapMarker.label} (${this.mapMarker.x}m, ${this.mapMarker.z}m).`, 'system');
    return this.mapMarker;
  }

  /** Clear the active custom navigation marker. */
  clearMarker() {
    if (!this.mapMarker) return false;
    this.mapMarker = null;
    this._saveProgress();
    this._log('Destination marker cleared.', 'system');
    return true;
  }

  isBonfireUnlocked(regionId) {
    return this.unlockedBonfires.has(regionId);
  }

  /** Ignite an undiscovered campfire for the first time, awarding EXP & Echoes and unlocking Fast Travel. */
  kindleBonfire(region) {
    if (!region?.id) return false;
    const isNew = !this.unlockedBonfires.has(region.id);
    this.discovered.add(region.id);
    this.unlockedBonfires.add(region.id);
    if (region.bonfire) {
      this.activeCheckpoint = { x: region.bonfire.x, z: region.bonfire.z };
      if (this.game?.world) this.game.world.bonfire = this.activeCheckpoint;
    }
    this._saveProgress();
    if (isNew) {
      this.game?.progression?.grantExp?.(60, 'bonfire');
      this.game?.progression?.addEchoes?.(45, 'bonfire');
      this.game?.applyProgressionToPlayer?.();
      this.game?.hud?.banner?.(`CAMPFIRE UNLOCKED · ${region.name}`, 'bonfire', { sub: '+60 EXP · +45 ECHOES · FAST TRAVEL ENABLED' });
      this._log(`Kindled ${region.name} Campfire (+60 EXP · +45 Echoes). Fast Travel to this campfire is now unlocked.`, 'lore');
      this._spawnIgniteBurst(region.bonfire?.x ?? region.x, region.bonfire?.z ?? region.z);
    }
    return isNew;
  }

  _spawnIgniteBurst(bx, bz) {
    const add = this.game?.fx?.add;
    if (!add?.spawn) return;
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      add.spawn({
        x: bx + Math.cos(a) * 0.4,
        y: 0.3,
        z: bz + Math.sin(a) * 0.4,
        vx: Math.cos(a) * 1.8,
        vy: 1.8 + (i % 4) * 0.65,
        vz: Math.sin(a) * 1.8,
        life: 0.68,
        size: 0.34,
        sizeEnd: 0.08,
        glyph: '*+^#'[i % 4],
        color: [2.2, 1.35, 0.38],
        colorEnd: [1.0, 0.35, 0.05],
        alpha: 0.95,
        alphaEnd: 0,
      });
    }
  }

  get ascensionTier() {
    return this.quests?.ascensionTier ?? 0;
  }

  _musicRegionFor(regionId) {
    const reg = regionById(regionId);
    if (!reg) return 'openworld';
    return reg.bossId ?? (reg.id === 'refuge' ? 'testing' : 'openworld');
  }

  onPlayerDeath(game = this.game) {
    if (!game?.player?.position) return null;
    const rem = this.echoes?.dropAtPlayer?.(game.player, game.progression) ?? null;
    if (rem) this._saveProgress();
    return rem;
  }

  get weather() {
    const w = this.game?.world?.forest?.openWorld?.weather ?? null;
    if (w && this._pendingWeatherSave) {
      w.load?.(this._pendingWeatherSave);
      this._pendingWeatherSave = null;
    }
    return w;
  }

  /** Advance or set in-game world time and persist immediately across regions & reloads. */
  setWorldTime(targetOrDelta, { relative = false } = {}) {
    const w = this.weather;
    if (!w) return null;
    if (relative) w.advanceHours?.(Number(targetOrDelta) || 0);
    else w.setTimeOfDay?.(targetOrDelta);
    this._saveProgress();
    this.game?.world?.forest?.openWorld?.update?.(0, this.game);
    return w.hour;
  }

  setClockSpeed(mult = 1) {
    const r = this.weather?.setTimeSpeed?.(mult) ?? 1;
    this._saveProgress();
    return r;
  }

  toggleClockPause(force) {
    const r = this.weather?.togglePause?.(force) ?? false;
    this._saveProgress();
    return r;
  }

  /** Structured active quest list for the HUD QUESTS [Y] tracker. */
  getQuestTrackerEntries(game = this.game) {
    const entries = [];
    const conq = this.conquered?.size ?? 0;
    const kills = this.quest?.killsInWilds ?? 0;
    const target = this.quest?.targetKills ?? 3;
    const mountOn = !!game?.progression?.mountUnlocked;
    const refugeOn = this.unlockedBonfires?.has?.('refuge');

    entries.push({
      id: 'main_story',
      title: conq >= 11 ? 'The Sovereign Returned' : `Ch.${conq + 1} · Eleven Keepers`,
      steps: [
        { done: mountOn || kills >= target, text: `Break Wilds Skeletons (${Math.min(target, kills)}/${target})` },
        { done: refugeOn, text: refugeOn ? 'Last Refuge Campfire Kindled' : 'Journey NE to Last Refuge' },
        { done: conq >= 11, text: `Conquer Dominions (${conq}/11)` },
      ],
    });

    // Next incomplete side quest
    const nextSide = this.quests?.activeQuest?.(this, game) ?? null;
    if (nextSide) {
      entries.push({
        id: nextSide.id,
        title: nextSide.name,
        steps: [
          { done: false, text: nextSide.hint(this) },
        ],
      });
    }

    // Active Frontier Bounty Hunt
    const contract = this.bounties?.currentContract?.() ?? null;
    if (contract) {
      const done = this.bounties.completed?.has?.(contract.id);
      const cur = Math.min(contract.count, this.bounties.progress?.[contract.id] ?? 0);
      entries.push({
        id: contract.id,
        title: `Bounty · ${contract.title}`,
        steps: [
          { done: !!done, text: `${contract.desc.split('.')[0]} (${done ? contract.count : cur}/${contract.count})` },
        ],
      });
    }

    if (this.mapMarker) {
      entries.push({
        id: 'waypoint_track',
        title: `Track · ${this.mapMarker.label}`,
        steps: [
          { done: false, text: `Destination (${this.mapMarker.x}m, ${this.mapMarker.z}m)` },
        ],
      });
    }
    return entries;
  }

  /** Concise live story objective & world state line for HUD display. */
  activeDirectiveText() {
    if (this.activeBoss && !this._bossDead(this.activeBoss) && this.activeBossRegion) {
      return `DOMINION DUEL · ${this.activeBossRegion.bossName}`;
    }
    return this.quests.activeDirectiveText(this, this.game);
  }

  get rig() {
    return this.activeBoss && !this._bossDead(this.activeBoss) ? (this.activeBoss.rig ?? null) : null;
  }

  get kit() {
    const b = this.activeBoss;
    return b && !this._bossDead(b) ? (b.kit ?? null) : SANCTUARY_KIT;
  }

  get livingCount() {
    let n = 0;
    for (const m of this.mobs) if (m.isTargetable()) n++;
    if (this.activeBoss && !this._bossDead(this.activeBoss)) n++;
    return n;
  }

  _bossDead(b) {
    return !b || b.state === 'dead' || b.state === 'dying' || b.mode === 'dead' || b.hp <= 0;
  }

  _log(msg, kind = 'lore') {
    this.game?.hud?.log?.(msg, kind);
  }

  nearestBonfire(pos, maxDist = Infinity) {
    if (!pos) return null;
    let best = null;
    let bestD = Infinity;
    for (const reg of OPEN_REGIONS) {
      if (!reg.bonfire) continue;
      const d = Math.hypot(pos.x - reg.bonfire.x, pos.z - reg.bonfire.z);
      if (d < bestD) {
        bestD = d;
        best = { region: reg, ...reg.bonfire, dist: d, unlocked: this.unlockedBonfires.has(reg.id) };
      }
    }
    return best && bestD <= maxDist ? best : null;
  }

  nearestArmorStand(pos, maxDist = 4.6) {
    if (!pos) return null;
    for (const st of OPEN_ARMOR_STANDS) {
      if (st.testing) continue;
      const d = Math.hypot(pos.x - st.x, pos.z - st.z);
      if (d <= maxDist) return { ...st, dist: d };
    }
    return null;
  }

  nearestSanctum(pos, maxDist = 4.6) {
    if (!pos || (this.activeBoss && !this._bossDead(this.activeBoss))) return null;
    for (const reg of OPEN_REGIONS) {
      if (!reg.bossId) continue;
      const ax = reg.x;
      const az = reg.z + reg.r * 0.48;
      const d = Math.hypot(pos.x - ax, pos.z - az);
      if (d <= maxDist) return { region: reg, x: ax, z: az, dist: d };
    }
    return null;
  }

  _nearestHubNpc(pos, maxDist = 3.8) {
    if (!pos || !this.hubNpcs?.length) return null;
    let best = null;
    let bestD = maxDist;
    for (const h of this.hubNpcs) {
      const d = Math.hypot(pos.x - h.x, pos.z - h.z);
      if (d <= bestD) { bestD = d; best = h; }
    }
    return best;
  }

  interactPrompt(pos) {
    const npcP = this.npcs?.interactPrompt?.(pos);
    if (npcP) return npcP;
    const hubNpc = this._nearestHubNpc(pos, 3.8);
    if (hubNpc) return `[@interact] Speak to ${hubNpc.name} · ${hubNpc.role.split('·')[0].trim()}`;
    const stand = this.nearestArmorStand(pos, 4.6);
    if (stand) return '[@interact] Inspect Armor Stand · Outfits & Weapons';
    const sanc = this.nearestSanctum(pos, 4.6);
    if (sanc) {
      const done = this.conquered.has(sanc.region.id) ? ' (Rematch)' : '';
      return `[@interact] Challenge ${sanc.region.bossName}${done}`;
    }
    const echoItem = this.echoes?.nearestInteractable?.(pos, 4.0);
    if (echoItem) {
      return echoItem.kind === 'remnant'
        ? `[@interact] Reclaim Memory Remnant (+${echoItem.echoes} Echoes)`
        : `[@interact] Attune Ancient Echo · ${echoItem.title}`;
    }
    const shrine = this.shrines?.nearestShrine?.(pos, 4.4);
    if (shrine) return `[@interact] Begin Shrine Trial · ${shrine.name}`;
    const item = this.nearestInteractable(pos);
    if (item) {
      if (item.kind === 'chest') return `[@interact] ${item.title ?? item.label ?? 'Open Relic Chest'}`;
      if (item.kind === 'gateLever') return `[@interact] Open Shortcut · ${item.title ?? 'Iron Portcullis'}`;
      if (item.kind === 'waystone') {
        const done = this.activatedWaystones.has(item.id);
        return done ? `[@interact] World Fast Travel · ${item.label ?? 'Attuned Waystone'}` : `[@interact] ${item.label ?? 'Attune Ancient Waystone'}`;
      }
      if (item.kind === 'rune') return `[@interact] ${item.label ?? 'Attune Ancient Runic Obelisk'}`;
      if (item.kind === 'crystal') return `[@interact] ${item.label ?? 'Harvest Mana Crystal Formation'}`;
      if (item.kind === 'lift') return `[@interact] ${item.label ?? 'Operate Steampunk Chain Lift'}`;
      if (item.kind === 'healSanctuary') return `[@interact] ${item.label ?? 'Drink Emerald Sanctuary Waters'}`;
      if (item.kind === 'alchemyStation') return `[@interact] ${item.label ?? 'Brew Alchemical Ember Tonic (30 Echoes)'}`;
      if (item.kind === 'lore') return `[@interact] Read Inscription · ${item.title ?? 'Stone Plaque'}`;
      if (item.kind === 'anvil') return '[@interact] Open Armory & Forge [P]';
      if (item.kind === 'realmShrine') return `[@interact] ${item.label ?? 'Commune with Bonfire Realms Shrine'}`;
      if (item.kind === 'arenaTrial') return `[@interact] ${item.label ?? 'Citadel Arena Trials · Challenge Duelist'}`;
    }
    return null;
  }

  triggerNpcInteract(pos, game = this.game) {
    const hit = this.npcs?.nearest?.(pos);
    if (hit) {
      if (hit.def.id === 'knight' && !this.quest.spokeKnight) {
        this.quest.spokeKnight = true;
        this._saveProgress();
      }
      return game?.hud?.npcDialogUi?.open?.(hit.def) ?? true;
    }
    const hubNpc = this._nearestHubNpc(pos, 3.8);
    if (hubNpc) {
      return game?.hud?.npcDialogUi?.open?.(hubNpc) ?? true;
    }
    const stand = this.nearestArmorStand(pos, 4.6);
    if (stand) {
      return game?.hud?.armorStandUi?.open?.() ?? true;
    }
    const sanc = this.nearestSanctum(pos, 4.6);
    if (sanc) {
      this.challengeKeeper(sanc.region.id);
      return true;
    }
    const echoItem = this.echoes?.nearestInteractable?.(pos, 4.0);
    if (echoItem && this.echoes.interact(echoItem, game, this)) return true;
    const shrine = this.shrines?.nearestShrine?.(pos, 4.4);
    if (shrine && this.shrines.startTrial(shrine, this, game)) return true;
    const item = this.nearestInteractable(pos);
    const ow = game?.world?.forest?.openWorld;
    if (item) {
      if (item.kind === 'chest' && !this.claimedChests.has(item.id)) {
        this.claimedChests.add(item.id);
        const echoes = item.echoes ?? 120;
        const exp = item.exp ?? 80;
        game?.progression?.addEchoes?.(echoes, 'chest');
        const expRes = game?.progression?.grantExp?.(exp, 'chest');
        if (item.flaskBonus && game?.player) {
          game.player.maxFlasks = (game.player.maxFlasks ?? 3) + item.flaskBonus;
          game.player.flasks = game.player.maxFlasks;
        }
        ow?.animator?.setChestOpened?.(item.id, true);
        game?.applyProgressionToPlayer?.();
        this._saveProgress();
        game?.sound?.playUiTick?.();
        game?.hud?.banner?.(`CHEST LOOTED · ${item.title ?? item.label ?? 'Relic Cache'}`, 'area', {
          sub: `+${echoes} ECHOES · +${exp} EXP${item.flaskBonus ? ` · +${item.flaskBonus} MAX FLASK` : ''}${expRes?.leveledUp ? ` · LEVEL UP LV ${expRes.level}` : ''}`,
        });
        this._log(`Looted ${item.title ?? item.label ?? 'Relic Cache'}: +${echoes} Echoes, +${exp} EXP.`, 'lore');
        return true;
      }
      if (item.kind === 'gateLever') {
        this.unlockedShortcuts.add(item.gateId);
        ow?.physics?.setGateOpened?.(item.gateId, true);
        this._saveProgress();
        game?.sound?.playUiTick?.();
        game?.hud?.banner?.('SHORTCUT UNLOCKED', 'area', { sub: item.title ?? item.gateId });
        this._log(`Shortcut opened: ${item.title ?? item.gateId}.`, 'lore');
        return true;
      }
      if (item.kind === 'waystone') {
        const rid = item.targetRegionId ?? item.regionId ?? 'wilds';
        const isNew = !this.activatedWaystones.has(item.id);
        this.activatedWaystones.add(item.id);
        this.discovered.add(rid);
        this.unlockedBonfires.add(rid);
        ow?.animator?.setWaystoneAttuned?.(item.id, true);
        this._saveProgress();
        game?.sound?.playUiTick?.();
        if (isNew) {
          game?.progression?.grantExp?.(140, 'waystone');
          game?.progression?.addEchoes?.(100, 'waystone');
          game?.applyProgressionToPlayer?.();
          this._spawnIgniteBurst(item.x, item.z);
          const rName = regionById(rid)?.name ?? rid.toUpperCase();
          game?.hud?.banner?.(`WAYSTONE ATTUNED · ${rName}`, 'bonfire', {
            sub: '+140 EXP · +100 ECHOES · FAST TRAVEL ENABLED',
          });
          this._log(`Attuned Astral Waystone for ${rName} (+140 EXP · +100 Echoes). Fast Travel unlocked.`, 'lore');
        } else {
          game?.hud?.worldMapUi?.open?.();
        }
        return true;
      }
      if (item.kind === 'rune') {
        const isNew = !this.activatedRunes.has(item.id);
        this.activatedRunes.add(item.id);
        ow?.animator?.setWaystoneAttuned?.(item.id, true);
        this._saveProgress();
        game?.sound?.playUiTick?.();
        if (isNew) {
          const echoes = item.echoes ?? 85;
          const exp = item.exp ?? 110;
          game?.progression?.addEchoes?.(echoes, 'rune');
          game?.progression?.grantExp?.(exp, 'rune');
          game?.applyProgressionToPlayer?.();
          game?.hud?.banner?.(`RUNIC OBELISK ATTUNED · ${item.title ?? 'ANCIENT STELE'}`, 'area', {
            sub: `+${exp} EXP · +${echoes} ECHOES`,
          });
          this._log(`${item.title ?? 'Runic Obelisk'}: ${item.text ?? ''} (+${exp} EXP · +${echoes} Echoes)`, 'lore');
        } else {
          game?.hud?.banner?.(item.title ?? 'Runic Obelisk', 'lore', { sub: item.text ?? '' });
        }
        return true;
      }
      if (item.kind === 'crystal' && !this.harvestedCrystals.has(item.id)) {
        this.harvestedCrystals.add(item.id);
        const echoes = item.echoes ?? 95;
        const exp = item.exp ?? 65;
        game?.progression?.addEchoes?.(echoes, 'crystal');
        game?.progression?.grantExp?.(exp, 'crystal');
        if (game?.player) {
          if (Number.isFinite(game.player.maxGuard)) game.player.guard = game.player.maxGuard;
          if (Number.isFinite(game.player.flasks) && Number.isFinite(game.player.maxFlasks)) {
            game.player.flasks = Math.min(game.player.maxFlasks, game.player.flasks + 1);
          }
        }
        game?.applyProgressionToPlayer?.();
        this._saveProgress();
        this._spawnIgniteBurst(item.x, item.z);
        game?.sound?.playUiTick?.();
        game?.hud?.banner?.('MANA CRYSTAL HARVESTED', 'area', {
          sub: `+${echoes} ECHOES · +${exp} EXP · +1 FLASK & GUARD SURGE`,
        });
        this._log(`Harvested Crystal Formation (+${echoes} Echoes, +${exp} EXP).`, 'lore');
        return true;
      }
      if (item.kind === 'lift') {
        const res = ow?.animator?.toggleLift?.(item.liftId);
        if (res !== null && res !== undefined) {
          this.liftStates[item.liftId] = !!res;
          this._saveProgress();
          game?.sound?.playUiTick?.();
          game?.hud?.banner?.(
            res ? 'STEAMPUNK CHAIN LIFT · ASCENDING' : 'STEAMPUNK CHAIN LIFT · DESCENDING',
            'area',
            { sub: item.label ?? 'Step onto platform to ride' },
          );
          this._log(`Engaged Steampunk Chain Lift (${item.liftId}): ${res ? 'Ascending' : 'Descending'}.`, 'system');
          return true;
        }
      }
      if (item.kind === 'healSanctuary' && game?.player) {
        const p = game.player;
        p.hp = p.maxHp ?? p.hp;
        p.flasks = p.maxFlasks ?? p.flasks;
        if (Number.isFinite(p.maxGuard)) p.guard = p.maxGuard;
        if (game?.progression?.mountUnlocked && p.mount) p.mount.hp = p.mount.maxHp ?? 100;
        game?.sound?.playUiTick?.();
        game?.hud?.banner?.('EMERALD SANCTUARY BLESSING', 'area', { sub: 'FULL HP · FLASKS REFILLED · WARHORSE REVIVED' });
        this._log('Drank from Emerald Sanctuary basin: Vitality, Flasks, and Warhorse restored.', 'lore');
        return true;
      }
      if (item.kind === 'alchemyStation' && game?.player) {
        if (game?.progression?.spendEchoes?.(30)) {
          game.player.applyTempTonic?.({ id: 'ember_tonic', name: 'Alchemical Ember Tonic', dur: 90, mods: { dmgMult: 1.15 } });
          game?.audio?.playUiTick?.();
          game?.hud?.banner?.('ALCHEMICAL EMBER TONIC IMBIBED', 'area', { sub: '+15% ATTACK POWER FOR 90s (-30 ECHOES)' });
          this._log('Imbibed Ember Tonic (-30 Echoes): +15% Attack Resonance for 90s.', 'lore');
        } else {
          game?.hud?.banner?.('INSUFFICIENT ECHOES', 'warn', { sub: `Need 30 Echoes (Have ${game?.progression?.echoes ?? 0})` });
        }
        return true;
      }
      if (item.kind === 'lore') {
        this.readLore.add(item.id);
        this._saveProgress();
        game?.sound?.playUiTick?.();
        game?.hud?.banner?.(item.title ?? 'Ancient Inscription', 'lore', { sub: item.text ?? '' });
        if (item.text) this._log(`${item.title ?? 'Inscription'}: ${item.text}`, 'lore');
        return true;
      }
      if (item.kind === 'anvil') {
        return game?.hud?.armorStandUi?.open?.() ?? true;
      }
      if (item.kind === 'realmShrine') {
        return game?.hud?.realmsUi?.open?.() ?? true;
      }
      if (item.kind === 'arenaTrial') {
        return !!this.challengeNextDuelist();
      }
    }
    return false;
  }

  /** Fast-travel smoothly to any unlocked campfire (or force=true for scripted warps). */
  fastTravel(regionId, opts = {}) {
    const reg = regionById(regionId);
    const p = this.game?.player;
    if (!reg || !p?.position) return false;
    if (!opts.force && opts.requireUnlocked && !this.unlockedBonfires.has(reg.id)) {
      this._log(`${reg.name} Campfire is locked — explore (${reg.dirHint}) to ignite it first.`, 'warn');
      return false;
    }
    this.dismissBoss();
    const destX = reg.spawn?.x ?? reg.bonfire?.x ?? reg.x;
    const destZ = reg.spawn?.z ?? (reg.bonfire ? reg.bonfire.z + 3.4 : reg.z + 4);
    const destGy = this.game?.world?.groundHeightAt?.(destX, destZ, 0) ?? 0;
    const destY = Number.isFinite(destGy) ? destGy : 0;
    p._groundY = destY;
    p.position.set(destX, destY, destZ);
    if (p.mount?.mounted && p.mount.rig?.root) {
      p.mount.rig.root.position.set(destX, destY + (p.mount.y ?? 0), destZ);
    }
    if (reg.bonfire) {
      this.activeCheckpoint = { x: reg.bonfire.x, z: reg.bonfire.z };
      if (this.game?.world) this.game.world.bonfire = this.activeCheckpoint;
    }
    this.discovered.add(reg.id);
    if (!opts.requireUnlocked) this.unlockedBonfires.add(reg.id);
    this.currentRegionId = reg.id;
    this._saveProgress();
    this.game?.cameraRig?.snap?.(p.position);
    this.game?.world?.forest?.openWorld?.update?.(0, this.game);
    this.game?.hud?.banner?.(reg.name, 'area', { sub: reg.sub });
    this._log(`Fast-traveled to ${reg.name} Campfire.`, 'system');
    return true;
  }

  /** Summon a training Skeleton near the Fallen Knight outpost for combat practice. */
  spawnSparNearPlayer(variant = 'skirmisher') {
    const p = this.game?.player?.position;
    if (!p || !this.game) return null;
    const ang = this.game.player.yaw ?? 0;
    const sx = p.x + Math.sin(ang) * 5.2;
    const sz = p.z + Math.cos(ang) * 5.2;
    const mob = new SkeletonMob(this.game, {
      variant,
      aiMode: 'spar',
      level: variant === 'champion' ? 6 : 2,
      x: sx,
      z: sz,
      yaw: ang + Math.PI,
      seed: ((Date.now() & 0xffff) + this.mobs.length * 997) >>> 0,
      U: this.game.U,
    });
    mob._owRegionId = this.currentRegionId;
    this.game.world?.resolve?.(mob.position, mob.radius, 1200, true);
    mob.position.y = this.game.world?.groundHeightAt?.(mob.position.x, mob.position.z, 0) ?? 0;
    mob._syncSpheres?.();
    applyDifficultyToActor(mob, this.game?.coop?.scaling);
    if (this.game.scene && mob.object3d) this.game.scene.add(mob.object3d);
    this.mobs.push(mob);
    return mob;
  }

  dismissBoss() {
    if (!this.activeBoss) return;
    const b = this.activeBoss;
    b.object3d?.parent?.remove?.(b.object3d);
    b.dispose?.();
    this.activeBoss = null;
    this.activeBossRegion = null;
    if (this._savedWorldCfg && this.game?.CONFIG?.world) {
      Object.assign(this.game.CONFIG.world, this._savedWorldCfg);
      this._savedWorldCfg = null;
    }
    this.game?.audio?.setMusicLevelOverride?.(this._musicRegionFor(this.currentRegionId));
    this.game?.audio?.setMusic?.('ambient');
    this.game?.hud?.hideBossBar?.();
  }

  /** Challenge 1 Regional Keeper directly inside their authentic Boss Rush Dominion Arena. */
  challengeKeeper(regionId) {
    const reg = regionById(regionId);
    const g = this.game;
    if (!reg?.bossId || !g) return null;
    const spec = ARENA_SPECS[reg.bossId]?.level;
    if (!spec) return null;

    // Ensure the authentic Boss Rush Arena set is mounted cleanly at (reg.x, 0, reg.z)
    g.world?.forest?.openWorld?.ensureRegion?.(reg.id);

    this.dismissBoss();
    if (g.CONFIG?.world) {
      this._savedWorldCfg = { ...g.CONFIG.world };
      Object.assign(g.CONFIG.world, {
        arenaCenter: { x: reg.x, z: reg.z },
        arenaRadius: reg.r,
        dragonBound: reg.r - 3,
        playerBound: 1200,
        dragonSleep: { x: reg.x, z: reg.z - 5, yaw: 0 },
        bonfire: { ...(reg.bonfire ?? { x: reg.x, z: reg.z + reg.r }) },
      });
    }

    const boss = spec.createBoss(g);
    if (!boss) return null;
    if (boss.position) boss.position.set(reg.x, 0, reg.z - 5);
    if (boss.object3d) boss.object3d.position.set(reg.x, 0, reg.z - 5);
    if (boss.state === 'sleeping') boss.state = 'combat';
    if (boss.mode === 'sleep') boss.mode = 'idle';
    boss.isBoss = true;
    boss.bossId = spec.id;
    boss._owVictoryEmitted = false;
    const asc = this.ascensionTier;
    const hpScale = 1 + asc * 0.35;
    if (hpScale !== 1 && Number.isFinite(boss.maxHp)) {
      boss.maxHp = Math.round(boss.maxHp * hpScale);
      boss.hp = boss.maxHp;
    }
    if (asc > 0 && Number.isFinite(boss.dmgScale)) {
      boss.dmgScale *= (1 + asc * 0.20);
    }
    boss.expReward = 450 + Math.round((reg.lv?.[0] ?? 10) * 28);
    boss.echoReward = 420 + Math.round((reg.lv?.[0] ?? 10) * 24);
    applyDifficultyToActor(boss, g.coop?.scaling);

    if (g.scene && boss.object3d && boss.object3d.parent !== g.scene) g.scene.add(boss.object3d);
    boss.startIntro?.();
    if (boss.state === 'sleeping') boss.state = 'combat';

    this.activeBoss = boss;
    this.activeBossRegion = reg;
    this.activeTarget = boss;
    this._bossStartedAt = performance?.now?.() ?? Date.now();
    g.audio?.setMusicLevelOverride?.(spec.id);
    g.audio?.setMusic?.('boss');
    g.hud?.banner?.(reg.bossName ?? spec.boss, 'phase', { sub: asc > 0 ? `${reg.name} · ASCENSION TIER ${asc}` : reg.name });
    g.hud?.showBossBar?.(reg.bossName ?? spec.boss);
    this._syncStats();
    return boss;
  }

  /** Summon any Bestiary monster, Elite, Mini Boss, or Skeleton near the player. */
  spawnBestiaryNearPlayer(variant = 'legionnaire', level = null) {
    const p = this.game?.player?.position;
    if (!p || !this.game) return null;
    const ang = this.game.player.yaw ?? 0;
    const sx = p.x + Math.sin(ang) * 6.0;
    const sz = p.z + Math.cos(ang) * 6.0;
    const playerLv = this.game.progression?.level ?? 1;
    const spec = BESTIARY_SPECS[variant];
    const effLv = level ?? scaledEnemyLevel(playerLv, playerLv, spec?.tier === 'miniboss' ? 6 : spec?.tier === 'elite' ? 3 : 0);
    const seed = ((Date.now() & 0xffff) + this.mobs.length * 997) >>> 0;
    const mob = spec
      ? new OpenWorldEnemy(this.game, { variant, aiMode: 'active', level: effLv, x: sx, z: sz, yaw: ang + Math.PI, seed, U: this.game.U })
      : new SkeletonMob(this.game, { variant, aiMode: 'spar', level: effLv, x: sx, z: sz, yaw: ang + Math.PI, seed, U: this.game.U });
    mob._owRegionId = this.currentRegionId;
    this.game.world?.resolve?.(mob.position, mob.radius, 1200, true);
    mob.position.y = this.game.world?.groundHeightAt?.(mob.position.x, mob.position.z, 0) ?? 0;
    mob._syncSpheres?.();
    applyDifficultyToActor(mob, this.game?.coop?.scaling);
    if (this.game.scene && mob.object3d) this.game.scene.add(mob.object3d);
    this.mobs.push(mob);
    return mob;
  }

  /** Challenge the next undefeated (or cycled) Citadel Arena Duelist inside The Last Refuge Barracks Yard. */
  challengeNextDuelist(preferredId = null) {
    const id = preferredId && BESTIARY_SPECS[preferredId]
      ? preferredId
      : (DUELIST_IDS.find((d) => !this.defeatedDuelists.has(d)) ?? DUELIST_IDS[this.defeatedDuelists.size % DUELIST_IDS.length]);
    if (!id) return null;
    const baseLv = Math.max(8, this.game?.progression?.level ?? 8);
    const mob = this.spawnBestiaryNearPlayer(id, baseLv);
    if (mob) {
      mob._owDuelistId = id;
      this.game?.hud?.banner?.(`CITADEL ARENA TRIAL · ${mob.spec?.name?.toUpperCase?.() ?? id.toUpperCase()}`, 'phase', {
        sub: `Duelists Cleared ${this.defeatedDuelists.size}/4`,
      });
      this._log(`Arena Trial begun: ${mob.spec?.name ?? id}!`, 'combat');
    }
    return mob;
  }

  _spawnCamp(camp) {
    const g = this.game;
    const members = camp.members ?? [];
    if (!members.length || !g) return;
    if (camp.miniboss && this.defeatedMiniBosses.has(camp.id)) return;
    camp.spawned = true;
    const playerLv = g.progression?.level ?? 1;
    const extraCoop = camp.miniboss ? 0 : Math.min(2, g.coop?.scaling?.extraPatrols ?? 0);
    const spawnMembers = extraCoop > 0 ? [...members, ...members.slice(0, extraCoop)] : members;
    const cnt = spawnMembers.length;

    for (let i = 0; i < cnt; i++) {
      const varId = spawnMembers[i];
      const spec = BESTIARY_SPECS[varId];
      const asc = this.ascensionTier;
      const tierOff = (spec?.tier === 'miniboss' ? 6 : spec?.tier === 'elite' ? 3 : 0) + asc * 4;
      const effLevel = scaledEnemyLevel(playerLv, camp.baseLevel ?? 1, tierOff);
      const ang = (i / Math.max(1, cnt)) * Math.PI * 2 + 0.4;
      const distRing = camp.miniboss ? 0 : (spec?.tier === 'elite' ? 3.8 : 4.8);
      const sx = camp.x + Math.cos(ang) * distRing;
      const sz = camp.z + Math.sin(ang) * distRing;
      const seed = (camp.seed + i * 7919) >>> 0;

      const mob = spec
        ? new OpenWorldEnemy(g, {
            variant: varId,
            aiMode: 'active',
            level: effLevel,
            x: sx,
            z: sz,
            yaw: ang + Math.PI,
            seed,
            U: g.U,
          })
        : new SkeletonMob(g, {
            variant: varId,
            aiMode: 'spar',
            level: effLevel,
            x: sx,
            z: sz,
            yaw: ang + Math.PI,
            seed,
            U: g.U,
          });
      mob._owRegionId = camp.regionId ?? camp.region?.id ?? 'wilds';
      mob._owCamp = camp;
      g.world?.resolve?.(mob.position, mob.radius, 1200, true);
      mob.position.y = g.world?.groundHeightAt?.(mob.position.x, mob.position.z, 0) ?? 0;
      mob._syncSpheres?.();
      applyDifficultyToActor(mob, g.coop?.scaling);
      if (g.scene && mob.object3d) g.scene.add(mob.object3d);
      this.mobs.push(mob);
    }
  }

  _clearDistantMobs(px, pz) {
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      const d = Math.hypot(m.position.x - px, m.position.z - pz);
      const maxD = m.isMiniBoss ? 195 : 165;
      if (m.mode === 'dead' || d > maxD) {
        if (m.mode === 'dead') {
          this._onMobKilled(m);
        } else if (m._owCamp) {
          m._owCamp.spawned = false;
        }
        m.object3d?.parent?.remove?.(m.object3d);
        m.dispose?.();
        this.mobs.splice(i, 1);
      }
    }
  }

  _onMobKilled(m) {
    const g = this.game;
    const playerLv = g?.progression?.level ?? 1;
    const mult = (this.weather?.rewardMult ?? 1) * (1 + (this.quests?.ascensionTier ?? 0) * 0.35) * (g?.coop?.scaling?.echoRewardMult ?? 1);
    const rawExp = fin(m.expReward, 28) * mult;
    const expGain = effectiveExpReward(rawExp, m.level ?? 1, playerLv);
    const echoGain = Math.max(8, Math.round(fin(m.echoReward, Math.round(rawExp * 0.8)) * mult));
    const tier = m.tier ?? (m.kind === 'skeleton' ? 'skeleton' : 'normal');
    this.bounties?.onEnemyKilled?.(m, this, g);
    this.shrines?.onMobKilled?.(m, this, g);

    if (m._owDuelistId) {
      this.defeatedDuelists.add(m._owDuelistId);
      this._saveProgress();
      g?.hud?.banner?.(`CITADEL DUELIST DEFEATED · ${m.spec?.name ?? m._owDuelistId}`, 'victory', {
        sub: `Trials Complete (${this.defeatedDuelists.size}/4) · +${expGain} EXP · +${echoGain} ECHOES`,
      });
    } else if (m.isMiniBoss && m._owCamp) {
      this.defeatedMiniBosses.add(m._owCamp.id);
      g?.hud?.banner?.(`MINI BOSS FELLED · ${m.spec?.name ?? m.name}`, 'victory', {
        sub: `+${expGain} EXP · +${echoGain} ECHOES`,
      });
    } else if (m._owCamp && !m.isMiniBoss) {
      m._owCamp.respawnT = m.isElite ? 75 : 42;
    }

    if (g?.progression) {
      const expRes = g.progression.grantExp?.(expGain, tier);
      g.progression.addEchoes?.(echoGain, tier);
      g.applyProgressionToPlayer?.();
      if (expRes?.leveledUp) {
        g.hud?.banner?.(`LEVEL UP · LV ${expRes.level}`, 'area', {
          sub: "+1 STAT POINT · +1 SKILL POINT IN CONQUEROR'S LEDGER [C]",
        });
      }
    }

    if (m._owRegionId === 'wilds' && this.quest.stage < 2) {
      this.quest.stage = 1;
      this.quest.killsInWilds++;
      if (this.quest.killsInWilds >= this.quest.targetKills) {
        this.quest.stage = 2;
        g?.progression?.grantExp?.(200, 'Echoes of the Fallen');
        g?.progression?.addEchoes?.(160, 'Echoes of the Fallen');
        g?.applyProgressionToPlayer?.();
        g?.hud?.banner?.('QUEST COMPLETE · ECHOES OF THE FALLEN', 'area', {
          sub: '+200 EXP · +160 ECHOES · CLAIM WARHORSE [G] FROM FALLEN KNIGHT',
        });
        this._log('Echoes of the Fallen complete (+200 EXP, +160 Echoes). Return to The Fallen Knight (-758, 472) at Ashbourne Watchpost to claim the Spectral Warhorse [G], then ride to The Last Refuge.', 'lore');
      } else {
        this._log(`Echoes of the Fallen (${this.quest.killsInWilds}/${this.quest.targetKills} felled in Resurrection Wilds).`, 'system');
      }
      this._saveProgress();
    }
  }

  _syncStats() {
    const t = this.activeBoss && !this._bossDead(this.activeBoss)
      ? this.activeBoss
      : (this.mobs.find((m) => m.isTargetable?.()) ?? null);
    this.activeTarget = t;
    if (!t) {
      this.state = 'explore';
      this.mode = 'idle';
      this.hp = 0;
      this.posture = 0;
      const p = this.game?.player?.position;
      if (p) this.position.set(p.x, 0, Math.min(p.z, 860));
      return;
    }
    this.maxHp = t.maxHp;
    this.hp = t.hp;
    this.maxPosture = t.maxPosture;
    this.posture = t.posture;
    this.broken = !!t.broken;
    this.state = t.isBoss ? 'combat' : 'explore';
    this.mode = t.mode ?? 'idle';
    if (t.position) this.position.copy(t.position);
    if (this.activeBoss && !this._bossDead(this.activeBoss)) {
      this.game?.hud?.updateBossBar?.(this.activeBoss.hp / Math.max(1, this.activeBoss.maxHp), this.activeBoss.posture / Math.max(1, this.activeBoss.maxPosture));
    }
  }

  isTargetable() {
    return (this.activeBoss && !this._bossDead(this.activeBoss)) || this.mobs.some((m) => m.isTargetable?.());
  }

  nearestTarget(from = null) {
    if (this.activeBoss && !this._bossDead(this.activeBoss)) return this.activeBoss;
    const px = from?.x ?? this.game?.player?.position?.x ?? 0;
    const pz = from?.z ?? this.game?.player?.position?.z ?? 0;
    let best = null, bestD = Infinity;
    for (const m of this.mobs) {
      if (!m.isTargetable?.()) continue;
      const d = Math.hypot(m.position.x - px, m.position.z - pz);
      if (d < bestD) { bestD = d; best = m; }
    }
    for (const td of this.trainingDummies) {
      const d = Math.hypot(td.position.x - px, td.position.z - pz);
      if (d < 16 && d < bestD) { bestD = d; best = td; }
    }
    return best;
  }

  lockPoint(out) {
    const t = this.nearestTarget();
    if (t?.lockPoint) return t.lockPoint(out);
    if (t?.position) return out.set(t.position.x, t.position.y + 1.4, t.position.z);
    return out.set(0, 1.5, 0);
  }

  nearestPoint(from, out) {
    const t = this.nearestTarget(from);
    if (t?.nearestPoint) return t.nearestPoint(from, out);
    if (t?.position) return out.set(t.position.x, t.position.y + 1.1, t.position.z);
    return out.set(0, 1.1, 0);
  }

  respawnHunts() {
    for (const camp of this.camps) {
      if (!camp.miniboss) {
        camp.spawned = false;
        camp.respawnT = 0;
      }
    }
  }

  get bodyCircles() {
    this._circles.length = 0;
    if (this.activeBoss && !this._bossDead(this.activeBoss)) {
      for (const c of this.activeBoss.bodyCircles ?? []) this._circles.push(c);
    }
    for (const m of this.mobs) {
      if (!m.isTargetable?.()) continue;
      for (const c of m.bodyCircles ?? []) this._circles.push(c);
    }
    for (const td of this.trainingDummies) {
      for (const c of td.bodyCircles ?? []) this._circles.push(c);
    }
    return this._circles;
  }

  get hurtSpheres() {
    this._spheres.length = 0;
    if (this.activeBoss && !this._bossDead(this.activeBoss)) {
      for (const s of this.activeBoss.hurtSpheres ?? []) this._spheres.push(s);
    }
    for (const m of this.mobs) {
      if (!m.isTargetable?.()) continue;
      for (const s of m.hurtSpheres ?? []) this._spheres.push(s);
    }
    for (const td of this.trainingDummies) {
      for (const s of td.hurtSpheres ?? []) this._spheres.push(s);
    }
    return this._spheres;
  }

  onParried(info = {}) {
    const t = info?.attacker?.isTargetable?.() ? info.attacker : this.nearestTarget();
    if (!t?.onParried) return;
    t.onParried(info);
    this._syncStats();
  }

  onExecute(info = {}) {
    const t = this.nearestTarget();
    if (!t?.onExecute) return 0;
    const dealt = t.onExecute(info);
    this._syncStats();
    return dealt;
  }

  addPosture(amount, info = {}) {
    const t = info?.mob?.isTargetable?.() ? info.mob : this.nearestTarget();
    if (!t?.addPosture) return false;
    const res = t.addPosture(amount);
    this._syncStats();
    return res;
  }

  takeHit(info = {}) {
    if (info?.mob && typeof info.mob.takeHit === 'function' && info.mob.isTargetable?.()) {
      const dealt = info.mob.takeHit(info);
      this.activeTarget = info.mob;
      this._syncStats();
      return dealt;
    }
    const px = fin(info?.point?.x, this.game?.player?.position?.x ?? 0);
    const pz = fin(info?.point?.z, this.game?.player?.position?.z ?? 0);
    const targets = [];
    if (this.activeBoss && !this._bossDead(this.activeBoss)) targets.push(this.activeBoss);
    for (const m of this.mobs) if (m.isTargetable?.()) targets.push(m);
    for (const td of this.trainingDummies) {
      if (Math.hypot(td.position.x - px, td.position.z - pz) <= 16) targets.push(td);
    }
    if (!targets.length) return 0;

    let best = null;
    let bestD = Infinity;
    for (const m of targets) {
      const d = Math.hypot(m.position.x - px, m.position.z - pz);
      if (d < bestD) { bestD = d; best = m; }
    }
    if (!best) return 0;
    const dealt = best.takeHit(info);
    this.activeTarget = best;
    this._syncStats();
    return dealt;
  }

  _updateBonfireFlames(dt, p) {
    const fire = this.game?.fx?.fire;
    const nearBf = this.nearestBonfire(p, 65);
    if (nearBf && fire?.spawn) {
      const lit = this.unlockedBonfires.has(nearBf.region.id);
      this._flameAcc += dt * (lit ? 22 : 2.5);
      while (this._flameAcc >= 1) {
        this._flameAcc -= 1;
        const jitX = ((Math.sin(this._flameAcc * 31.7 + nearBf.x) * 0.5) * (lit ? 0.35 : 0.14));
        const jitZ = ((Math.cos(this._flameAcc * 47.3 + nearBf.z) * 0.5) * (lit ? 0.35 : 0.14));
        fire.spawn({
          x: nearBf.x + jitX,
          y: 0.25,
          z: nearBf.z + jitZ,
          vx: jitX * 0.4,
          vy: lit ? 1.55 : 0.45,
          vz: jitZ * 0.4,
          life: lit ? 0.52 : 0.36,
          size: lit ? 0.48 : 0.16,
          sizeEnd: lit ? 0.12 : 0.04,
          heat: lit ? 1.05 : 0.22,
          heatEnd: 0,
        });
      }
    }
    // Pool 1 active warm Campfire light near player when standing near a lit campfire
    const nearLit = nearBf && nearBf.dist <= 32 && this.unlockedBonfires.has(nearBf.region.id) ? nearBf : null;
    if (nearLit && this.game?.lights?.add) {
      if (this._bfLightId !== nearLit.region.id) {
        if (this._bfLight) this.game.lights.remove?.(this._bfLight);
        this._bfLight = this.game.lights.add({
          x: nearLit.x, y: 1.25, z: nearLit.z,
          color: [1.0, 0.58, 0.2], intensity: 2.4, radius: 12, flicker: 0.22,
        });
        this._bfLightId = nearLit.region.id;
      }
    } else if (this._bfLight) {
      this.game?.lights?.remove?.(this._bfLight);
      this._bfLight = null;
      this._bfLightId = null;
    }
  }

  _updateMarkerBeacon(dt, p) {
    const mk = this.mapMarker;
    if (!mk) return;
    const d = Math.hypot(p.x - mk.x, p.z - mk.z);
    if (d <= 12) {
      const lbl = mk.label;
      this.clearMarker();
      this.game?.hud?.banner?.('WAYPOINT REACHED', 'area', { sub: lbl });
      return;
    }
    const add = this.game?.fx?.add;
    if (d <= 220 && add?.spawn) {
      this._beaconAcc += dt * 10;
      while (this._beaconAcc >= 1) {
        this._beaconAcc -= 1;
        const h = (this._beaconAcc * 1.7) % 1;
        add.spawn({
          x: mk.x + (Math.sin(performance?.now?.() * 0.004 + h * 6) * 0.35),
          y: 0.5 + h * 10,
          z: mk.z + (Math.cos(performance?.now?.() * 0.004 + h * 6) * 0.35),
          vx: 0,
          vy: 4.5,
          vz: 0,
          life: 0.72,
          size: 0.42,
          sizeEnd: 0.14,
          glyph: '^+*'[(Math.floor(h * 10)) % 3],
          color: [0.42, 0.92, 1.35],
          colorEnd: [0.22, 0.65, 1.0],
          alpha: 0.85,
          alphaEnd: 0,
        });
      }
    }
  }

  update(dt) {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    const p = this.game?.player?.position;
    this.npcs?.update?.(dt, p ?? null);

    if (this._tonicTimer > 0 && this.game?.player) {
      this._tonicTimer = Math.max(0, this._tonicTimer - dt);
      if (this._tonicTimer === 0 && (this.game.player._sandboxDmgMult ?? 1) > 1.05) {
        this.game.player._sandboxDmgMult = 1;
        this._log('Alchemical Ember Tonic effects have faded.', 'system');
      }
    }

    if (p) {
      this._syncWorldState();
      this._updateBonfireFlames(dt, p);
      this._updateMarkerBeacon(dt, p);
      for (const h of this.hubNpcs) {
        if (h.mesh) h.mesh.rotation.y = (h.yaw ?? 0) + Math.sin((performance?.now?.() ?? 0) * 0.0014 + h.x) * 0.08;
      }

      // Update world bonfire anchor when near any campfire
      const nearBf = this.nearestBonfire(p, 4.6);
      if (nearBf && this.game?.world) {
        this.game.world.bonfire = { x: nearBf.x, z: nearBf.z };
      }

      // Region Entry Banner & Discovery tracking (exploration updates `discovered`, campfires still need kindling!)
      let cur = null, curD = Infinity;
      for (const reg of OPEN_REGIONS) {
        const d = Math.hypot(p.x - reg.x, p.z - reg.z);
        if (d <= reg.outerR && d < curD) {
          curD = d;
          cur = reg;
        }
      }
      if (cur && cur.id !== this.currentRegionId) {
        this.currentRegionId = cur.id;
        const firstVisit = !this.discovered.has(cur.id);
        this.discovered.add(cur.id);
        if (firstVisit) this._saveProgress();
        if (!this.activeBoss) {
          this.game?.audio?.setMusicLevelOverride?.(this._musicRegionFor(cur.id));
        }
        this.game?.hud?.banner?.(cur.name, 'area', { sub: cur.sub });
        this._log(`Entered ${cur.name} (Lv. ${cur.lv[0]}–${cur.lv[1]}). Find & kindle its Campfire to unlock Fast Travel.`, 'lore');
      }
      const wp = this.weather?.getWeatherParams?.();
      if (wp && this.game?.audio?.setWeatherIntensity) {
        const wKey = `${wp.rain.toFixed(2)}:${wp.wind.toFixed(2)}:${wp.thunder.toFixed(2)}:${wp.event ?? ''}`;
        if (wKey !== this._lastWeatherKey) {
          this._lastWeatherKey = wKey;
          this.game.audio.setWeatherIntensity(wp);
        }
      }

      // Stream wilderness & frontier camps + hunt respawn cooldowns
      for (const camp of this.camps) {
        if (camp.respawnT > 0) {
          camp.respawnT = Math.max(0, camp.respawnT - dt);
          if (camp.respawnT === 0) camp.spawned = false;
        }
        if (camp.spawned) continue;
        const streamR = camp.miniboss ? 140 : 118;
        const d = Math.hypot(p.x - camp.x, p.z - camp.z);
        if (d <= streamR) this._spawnCamp(camp);
      }

      // Active Keeper updates or withdrawal if Wanderer retreats > 145 m
      if (this.activeBoss) {
        const b = this.activeBoss;
        const dBoss = Math.hypot(p.x - this.activeBossRegion.x, p.z - this.activeBossRegion.z);
        if (dBoss > 145) {
          this.dismissBoss();
        } else if (b.hp > 0 && b.mode !== 'dead' && b.state !== 'dead') {
          b.update?.(dt);
        } else if (!b._owVictoryEmitted) {
          b._owVictoryEmitted = true;
          const g = this.game;
          const reg = this.activeBossRegion;
          const isRematch = this.conquered.has(reg.id);
          this.conquered.add(reg.id);
          this.rematchWins[reg.id] = (this.rematchWins[reg.id] ?? 0) + 1;
          const expMul = (1 + this.ascensionTier * 0.35) * (isRematch ? 0.65 : 1);
          const echoMul = (1 + this.ascensionTier * 0.35) * (isRematch ? 0.75 : 1);
          const expReward = Math.round((b.expReward ?? 600) * expMul);
          const echoReward = Math.round((b.echoReward ?? 520) * echoMul);
          g?.progression?.grantExp?.(expReward, `${reg.bossName} Vanquished`);
          g?.progression?.addEchoes?.(echoReward, `${reg.bossName} Vanquished`);
          g?.unlocks?.grantForLevel?.(reg.bossId);
          g?.events?.emit?.('relic:chime', { id: reg.bossId, kind: isRematch ? 'rematch' : 'conquest' });
          g?.applyProgressionToPlayer?.();
          this._saveProgress();
          g?.hud?.banner?.(isRematch ? 'KEEPER REMATCH CLEARED' : 'KEEPER VANQUISHED', 'victory', {
            sub: `${reg.name} · +${expReward} EXP · +${echoReward} ECHOES`,
          });
          g?.hud?.hideBossBar?.();
          this.dismissBoss();
        }
      }

      for (let i = 0; i < this.mobs.length; i++) {
        this.mobs[i].update(dt);
      }
      this.bounties?.update?.(dt, this, this.game);
      this.echoes?.update?.(dt, this, this.game);
      this.shrines?.update?.(dt, this, this.game);
      this._clearDistantMobs(p.x, p.z);
      if (this.quests?.evaluate?.(this, this.game)) this._saveProgress();
    }

    this._syncStats();
  }

  _syncShortcuts() {
    return this._syncWorldState();
  }

  _syncWorldState() {
    const ow = this.game?.world?.forest?.openWorld;
    if (ow?.weather && this._pendingWeatherSave) {
      ow.weather.load?.(this._pendingWeatherSave);
      this._pendingWeatherSave = null;
      ow.update?.(0, this.game);
    }
    const physics = ow?.physics;
    const animator = ow?.animator;
    if (!this._worldStateSynced && physics) {
      this._worldStateSynced = true;
      this._shortcutsSynced = true;
      for (const gid of this.unlockedShortcuts ?? []) physics.setGateOpened(gid, true);
      if (animator) {
        for (const cid of this.claimedChests ?? []) animator.setChestOpened(cid, true);
        for (const wid of this.activatedWaystones ?? []) animator.setWaystoneAttuned(wid, true);
        for (const rid of this.activatedRunes ?? []) animator.setWaystoneAttuned(rid, true);
        for (const [lid, state] of Object.entries(this.liftStates ?? {})) animator.setLiftState(lid, !!state);
      }
      if (ow?.dummies?.length && !this.trainingDummies.length) {
        for (const d of ow.dummies) this.trainingDummies.push(new TrainingDummyTarget(this, d));
      }
      if (this.game?.level?.id === 'openworld' && !this.hubNpcs.length) {
        for (const spec of HUB_SERVICE_NPCS) {
          const mesh = makeHubNpcMesh(spec, this.game?.U);
          if (mesh && this.game?.scene) this.game.scene.add(mesh);
          this.hubNpcs.push({ ...spec, mesh });
        }
      }
    }
    if (ow?.lightSpecs?.length && !this._lightsMounted && this.game?.lights?.add) {
      this._lightsMounted = true;
      for (const ls of ow.lightSpecs) {
        const handle = this.game.lights.add({ ...ls, low: true });
        if (handle) this._mountedLights.push(handle);
      }
    }
  }

  nearestInteractable(pos, maxDist = 4.2) {
    if (!pos) return null;
    const items = this.game?.world?.forest?.openWorld?.interactables;
    if (!items?.length) return null;
    let best = null;
    let bestD = maxDist;
    for (const item of items) {
      if (!item) continue;
      if (item.kind === 'chest' && this.claimedChests?.has?.(item.id)) continue;
      if (item.kind === 'gateLever' && this.unlockedShortcuts?.has?.(item.gateId)) continue;
      if (item.kind === 'crystal' && this.harvestedCrystals?.has?.(item.id)) continue;
      if (Number.isFinite(item.y) && Number.isFinite(pos.y) && Math.abs(pos.y - item.y) > 3.2) continue;
      const d = Math.hypot(pos.x - item.x, pos.z - item.z);
      if (d <= bestD) {
        bestD = d;
        best = item;
      }
    }
    return best;
  }

  attackLabel(id) {
    return this.activeBoss?.attackLabel?.(id) ?? id ?? 'Keeper Strike';
  }

  victoryNote() {
    return null;
  }

  reset() {
    this.dismissBoss();
    for (const m of this.mobs) {
      m.object3d?.parent?.remove?.(m.object3d);
      m.dispose?.();
    }
    this.mobs.length = 0;
    for (const camp of this.camps) camp.spawned = false;
    this._syncStats();
  }

  dispose() {
    this.reset();
    if (this._bfLight) {
      this.game?.lights?.remove?.(this._bfLight);
      this._bfLight = null;
    }
    if (this._mountedLights?.length) {
      for (const lh of this._mountedLights) this.game?.lights?.remove?.(lh);
      this._mountedLights.length = 0;
    }
    if (this.hubNpcs?.length) {
      for (const h of this.hubNpcs) h.mesh?.parent?.remove?.(h.mesh);
      this.hubNpcs.length = 0;
    }
    this.trainingDummies.length = 0;
    this.npcs?.dispose?.();
  }
}
