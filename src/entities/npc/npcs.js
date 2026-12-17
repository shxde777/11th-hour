import { buildNpcRig } from './npcRig.js';
import { batchRigid } from '../../render/rigidBatch.js';
import { markCaster } from '../../render/pipeline.js';

/**
 * The 5 Story NPCs placed exclusively in the Testing Grounds Sanctuary (`?level=testing`),
 * grounded in `docs/11TH_HOUR_GAME_STORY.md` §31 & `assets/npc/*` reference portraits.
 * Strictly skipped in Boss Worlds, Boss Rush, and Cinema mode so campaign & cost budgets remain untouched.
 */

export const STORY_NPCS = Object.freeze([
  {
    id: 'blacksmith',
    name: 'THE FORGOTTEN BLACKSMITH',
    role: 'Master Weaponsmith · Sanctuary Forge',
    pos: { x: -6.8, z: 15.8 },
    openPos: { x: -30.5, z: -14.0 },
    yaw: 0.52,
    openYaw: 0.42,
    seed: 1.1,
    quote: 'Every blade remembers the hand that swung it, Wanderer. Bring me cold steel and Echoes and I shall wake its ember again.',
    lore: 'He forged arms for heroes across forgotten ages until even his own name burned to ash. Stationed at the Sanctuary Forge inside The Last Refuge.',
    actions: [
      { id: 'temper', label: 'TEMPER SANDBOX BLADE (+15% DMG)' },
      { id: 'upgradeWeapon', label: 'FORGE WEAPON UPGRADE (ECHOES)' },
      { id: 'cycleWeapon', label: 'CYCLE NEXT TEST WEAPON' },
      { id: 'cycleOutfit', label: 'CYCLE NEXT ARMOR OUTFIT' },
      { id: 'openArmorStand', label: 'INSPECT ARMOR STAND · COSTUMES & ARSENAL' },
      { id: 'openTalismans', label: 'ATTUNE TALISMANS & SACRED SEALS' },
      { id: 'openSandbox', label: 'OPEN SANDBOX ARSENAL [T]' },
    ],
    openActions: [
      { id: 'upgradeWeapon', label: 'FORGE WEAPON UPGRADE' },
      { id: 'openArmorStand', label: 'INSPECT ARMOR STAND · COSTUMES & ARSENAL' },
      { id: 'openTalismans', label: 'ATTUNE TALISMANS & SACRED SEALS' },
      { id: 'cycleWeapon', label: 'REFORGE EQUIPPED BLADE STYLE' },
      { id: 'cycleOutfit', label: 'SWITCH WANDERER ATTIRE' },
    ],
  },
  {
    id: 'oracle',
    name: 'THE SILENT ORACLE',
    role: 'Seer of the Eleventh Stroke · Moonlit Sanctuary',
    pos: { x: -7.8, z: 8.8 },
    openPos: { x: -182.0, z: -124.0 },
    yaw: 0.95,
    openYaw: -0.95,
    seed: 2.3,
    quote: 'Do not mistake your pulse for time granted. Beside these moonlit falls, the Tarnished Ledger reflects what the eleventh stroke wrote in you.',
    lore: 'She keeps vigil by the Moonlit Sanctuary waterfalls north-west of The Last Refuge, reading the evolution etched into the Wanderer.',
    actions: [
      { id: 'openSkills', label: 'INSPECT TARNISHED LEDGER [C]' },
      { id: 'openCodex', label: 'READ BESTIARY & LORE CODEX' },
      { id: 'grantExp', label: 'AWAKEN ECHOES (+500 TEST EXP)' },
    ],
    openActions: [
      { id: 'openSkills', label: 'OPEN TARNISHED LEDGER [C]' },
      { id: 'openCodex', label: 'READ BESTIARY & LORE CODEX' },
      { id: 'respec', label: 'RESPEC ATTRIBUTES & SKILLS' },
    ],
  },
  {
    id: 'merchant',
    name: 'THE WANDERING MERCHANT',
    role: 'Collector of Extinguished Realms · East Gate Plaza',
    pos: { x: 6.8, z: 15.8 },
    openPos: { x: 24.5, z: 16.5 },
    yaw: -0.52,
    openYaw: -0.78,
    seed: 3.7,
    quote: 'Flasks, ember salts, maps torn from dead kings... Light the campfires along every road, traveler, and the bridges between realms shall open to you.',
    lore: 'Stationed at the eastern caravan archway of The Last Refuge. His lantern guides travelers safely across the Stone Bridges.',
    actions: [
      { id: 'refill', label: 'REPLENISH FLASKS & GUARD (FULL)' },
      { id: 'buyEmberSalt', label: 'BUY EMBER SALTS (-50 ECHOES · +15% ATK)' },
      { id: 'openMap', label: 'INSPECT WORLD MAP [M / N]' },
    ],
    openActions: [
      { id: 'refill', label: 'REPLENISH FLASKS & VITALS' },
      { id: 'buyEmberSalt', label: 'BUY EMBER SALTS (50 ECHOES · +15% ATK)' },
      { id: 'openMap', label: 'INSPECT CONTINENT MAP [M / N]' },
    ],
  },
  {
    id: 'knight',
    name: 'THE FALLEN KNIGHT',
    role: 'Survivor of Resurrection Wilds · NE Ruined Outpost',
    pos: { x: 7.8, z: 8.8 },
    openPos: { x: -758.0, z: 472.0 },
    yaw: -0.95,
    openYaw: -0.65,
    seed: 4.9,
    quote: 'You actually rose at the eleventh hour... Skeletons overran our ruined watchpost. Break three of them and I shall entrust you with the Spectral Warhorse before you cross to Oakvale and The Last Refuge.',
    lore: 'A battered vanguard guarding the road northeast out of Resurrection Wilds. He tests newly resurrected warriors before bestowing the Spectral Warhorse.',
    actions: [
      { id: 'sparSkirmisher', label: 'SUMMON SPARRING SKELETON' },
      { id: 'sparChampion', label: 'SUMMON CHAMPION GUARDIAN' },
      { id: 'startRush', label: 'CHALLENGE 11-KEEPER BOSS RUSH' },
    ],
    openActions: [
      { id: 'claimMount', label: 'CLAIM SPECTRAL WARHORSE [G] (QUEST)' },
      { id: 'sparSkirmisher', label: 'TRAIN AGAINST RISEN SKELETON' },
      { id: 'sparChampion', label: 'CHALLENGE VANGUARD CHAMPION' },
      { id: 'openSkills', label: 'REVIEW LEDGER & STATS [C]' },
    ],
  },
  {
    id: 'keeper',
    name: 'THE KEEPER OF RECORDS',
    role: 'Chronicler of the Eleven Dominions · Citadel Archive',
    pos: { x: 0.0, z: 5.2 },
    openPos: { x: 18.0, z: -22.0 },
    yaw: 0.0,
    openYaw: -0.32,
    seed: 6.1,
    quote: 'Every Dominion across this fractured continent preserves its Keeper’s ancient sanctum. Seek their campfires, light their beacons, and claim their Echoes.',
    lore: 'Bearer of the brass armillary sphere inside The Last Refuge Archive Terrace. Tracks every conquered Keeper and discovered region.',
    actions: [
      { id: 'openMap', label: 'OPEN 11TH HOUR WORLD MAP [M / N]' },
      { id: 'openCodex', label: 'READ BESTIARY & LORE CODEX' },
      { id: 'openOaths', label: 'ALTAR OF CURSED OATHS' },
      { id: 'reportRecords', label: 'READ CONQUEST CHRONICLES' },
    ],
    openActions: [
      { id: 'claimChronicle', label: 'REVIEW DOMINION CHRONICLES' },
      { id: 'openCodex', label: 'READ BESTIARY & LORE CODEX' },
      { id: 'openOaths', label: 'ALTAR OF CURSED OATHS' },
      { id: 'cycleBounty', label: 'ROTATE FRONTIER BOUNTY CONTRACT' },
      { id: 'toggleAscension', label: 'CYCLE ASCENSION MODE (11/11 NG+)' },
      { id: 'openMap', label: 'OPEN 11TH HOUR WORLD MAP [M / N]' },
    ],
  },
]);

export const NPC_INTERACT_RADIUS = 3.2;

export class NpcSanctuary {
  constructor(game, opts = {}) {
    this.game = game;
    this.active = !!opts.enabled;
    this.useOpenWorldPos = !!opts.openWorld;
    this.anchor = opts.anchor ?? { x: 0, z: 0 };
    this.npcs = [];
    this.lights = [];
    this.time = 0;
    if (!this.active) return;

    const scene = game?.scene;
    const colliders = game?.world?.colliders;
    const U = game?.U;
    const ax = this.anchor.x || 0;
    const az = this.anchor.z || 0;

    const npcLights = {
      blacksmith: { dx: -0.7, dy: 0.95, dz: -0.3, color: [1.0, 0.54, 0.16], intensity: 2.3, radius: 7.5, flicker: 0.22 },
      merchant: { dx: -0.25, dy: 1.65, dz: 0.42, color: [1.0, 0.68, 0.28], intensity: 1.8, radius: 6.5, flicker: 0.14 },
      keeper: { dx: 0.36, dy: 1.85, dz: 0.22, color: [1.0, 0.78, 0.34], intensity: 1.7, radius: 6.0, flicker: 0.08 },
      oracle: { dx: 0.36, dy: 1.48, dz: 0.36, color: [0.65, 0.85, 1.0], intensity: 1.45, radius: 5.5, flicker: 0.06 },
      knight: { dx: 0.0, dy: 1.9, dz: 0.1, color: [1.0, 0.52, 0.26], intensity: 1.35, radius: 5.5, flicker: 0.08 },
    };

    for (const baseDef of STORY_NPCS) {
      const pSrc = this.useOpenWorldPos && baseDef.openPos ? baseDef.openPos : baseDef.pos;
      const yawSrc = this.useOpenWorldPos && Number.isFinite(baseDef.openYaw) ? baseDef.openYaw : baseDef.yaw;
      const def = (ax || az) && !this.useOpenWorldPos
        ? { ...baseDef, pos: { x: pSrc.x + ax, z: pSrc.z + az }, yaw: yawSrc }
        : { ...baseDef, pos: { ...pSrc }, yaw: yawSrc };
      const npcY = this.useOpenWorldPos ? (game?.world?.groundHeightAt?.(def.pos.x, def.pos.z, 0) ?? 0) : 0;
      def.pos.y = Number.isFinite(npcY) ? npcY : 0;
      let rig = null;
      let batch = null;
      if (U && typeof U === 'object') {
        try {
          rig = buildNpcRig(U, def);
          rig.root.position.set(def.pos.x, def.pos.y, def.pos.z);
          rig.root.rotation.y = def.yaw;
          markCaster(rig.root);
          scene?.add?.(rig.root);
          batch = batchRigid(U, rig.root);
        } catch (err) {
          console.warn(`[npc] failed to build rig ${def.id}:`, err?.message ?? err);
          batch?.dispose?.();
          batch = null;
          rig = null;
        }
      }
      const lp = npcLights[def.id];
      if (lp && game?.lights?.add) {
        const l = game.lights.add({
          x: def.pos.x + lp.dx,
          y: def.pos.y + lp.dy,
          z: def.pos.z + lp.dz,
          color: lp.color,
          intensity: lp.intensity,
          radius: lp.radius,
          flicker: lp.flicker,
        });
        if (l) this.lights.push(l);
      }
      const collider = colliders?.add?.(def.pos.x, def.pos.z, 0.56, 'npc') ?? null;
      this.npcs.push({ def, rig, collider, batch });
    }
  }

  nearest(pos) {
    if (!this.active || !pos) return null;
    let best = null;
    let bestD = Infinity;
    for (const n of this.npcs) {
      const d = Math.hypot(pos.x - n.def.pos.x, pos.z - n.def.pos.z);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best && bestD <= NPC_INTERACT_RADIUS ? { ...best, dist: bestD } : null;
  }

  interactPrompt(pos) {
    const hit = this.nearest(pos);
    return hit ? `[@interact] Speak to ${hit.def.name}` : null;
  }

  get(id) {
    return this.npcs.find((n) => n.def.id === id) ?? null;
  }

  update(dt, playerPos = null) {
    if (!this.active) return;
    this.time += dt;
    for (const n of this.npcs) {
      if (!n.rig) continue;
      let lookYaw = n.def.yaw;
      if (playerPos) {
        const dx = playerPos.x - n.def.pos.x;
        const dz = playerPos.z - n.def.pos.z;
        if (dx * dx + dz * dz <= 30) lookYaw = Math.atan2(dx, dz);
      }
      n.rig.update(this.time, dt, lookYaw);
    }
  }

  setVisible(visible = true) {
    this.active = !!visible;
    for (const n of this.npcs) {
      if (n.rig?.root) n.rig.root.visible = !!visible;
    }
    for (const l of this.lights) {
      if (!l) continue;
      if (l._savedIntensity === undefined) l._savedIntensity = l.intensity ?? 1;
      l.intensity = visible ? l._savedIntensity : 0;
    }
  }

  dispose() {
    const colliders = this.game?.world?.colliders;
    for (const l of this.lights) this.game?.lights?.remove?.(l);
    this.lights.length = 0;
    for (const n of this.npcs) {
      if (n.collider) colliders?.remove?.(n.collider);
      n.batch?.dispose?.();
      if (n.rig) {
        n.rig.root?.parent?.remove?.(n.rig.root);
        n.rig.dispose?.();
      }
    }
    this.npcs.length = 0;
  }
}
