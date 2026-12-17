// Frontier Bounty Hunts, Road Patrols & Nightfall / Eclipse Stalker Encounters
// (`src/world/openWorldBounties.js`).
// Runs exclusively inside Open World (`openWorldDirector.js`). Strictly skips Boss Rush arenas
// and Sanctuary grounds so Boss Rush & the player's quiet refuge stay untouched.

import { SPECTRAL_ENEMY_IDS } from '../entities/enemies/openWorld/bestiaryCatalog.js';
import { OPEN_REGIONS } from './openWorldLayout.js';

export const BOUNTY_CONTRACTS = Object.freeze([
  Object.freeze({
    id: 'bounty_wilds_ash',
    title: 'Purge of Ashbourne Watch',
    regionId: 'wilds',
    targetVariant: 'corrupted_hollow_v1',
    count: 2,
    echoes: 260,
    exp: 220,
    rewardTalisman: 'pilgrimEchoBell',
    desc: 'Cut down corrupted hollows prowling outside Resurrection Wilds.',
  }),
  Object.freeze({
    id: 'bounty_fox_shrine',
    title: 'Vermilion Blade-Eater',
    regionId: 'fox',
    targetVariant: 'crimson_revenant_v1',
    count: 1,
    echoes: 340,
    exp: 280,
    rewardSeal: 'ashBladeSeal',
    desc: 'Slay the crimson spectral duelist stalking the outer maple ridges.',
  }),
  Object.freeze({
    id: 'bounty_abbey_bell',
    title: 'Bell-Warden of the Sunken Vault',
    regionId: 'foundry',
    targetVariant: 'crimson_guardian_v1',
    count: 1,
    echoes: 480,
    exp: 360,
    rewardTalisman: 'redMoonFang',
    desc: 'Banish the Crowned Crimson Overseer patrolling eastern ruins.',
  }),
  Object.freeze({
    id: 'bounty_frost_pass',
    title: 'Highland Pale Predator',
    regionId: 'ring',
    targetVariant: 'dreadKnight',
    count: 2,
    echoes: 520,
    exp: 420,
    rewardTalisman: 'stalwartIronKnot',
    desc: 'Clear frostbound Dread Knights along the northern pass.',
  }),
]);

let bSeed = 0x73b91a45;
const bRnd = () => (bSeed = (Math.imul(bSeed, 1664525) + 1013904223) >>> 0) / 4294967296;

function nearAnyArena(x, z, pad = 12) {
  for (const r of OPEN_REGIONS) {
    if (!r) continue;
    const rad = (r.r ?? 44) + pad;
    if (Math.hypot(x - r.x, z - r.z) <= rad) return true;
  }
  return false;
}

export class OpenWorldBountyDirector {
  constructor() {
    this.activeContractId = BOUNTY_CONTRACTS[0].id;
    this.completed = new Set();
    this.progress = {};
    this._stalkerCooldown = 28;
    this._stalkersSpawned = 0;
  }

  load(data) {
    if (!data || typeof data !== 'object') return;
    if (typeof data.activeContractId === 'string') {
      const ok = BOUNTY_CONTRACTS.some((c) => c.id === data.activeContractId);
      if (ok) this.activeContractId = data.activeContractId;
    }
    this.completed.clear();
    if (Array.isArray(data.completed)) {
      for (const id of data.completed) if (typeof id === 'string') this.completed.add(id);
    }
    this.progress = {};
    if (data.progress && typeof data.progress === 'object') {
      for (const [k, v] of Object.entries(data.progress)) {
        this.progress[k] = Math.max(0, Math.round(Number(v) || 0));
      }
    }
  }

  serialize() {
    return {
      activeContractId: this.activeContractId,
      completed: [...this.completed],
      progress: { ...this.progress },
    };
  }

  currentContract() {
    return BOUNTY_CONTRACTS.find((c) => c.id === this.activeContractId)
      ?? BOUNTY_CONTRACTS.find((c) => !this.completed.has(c.id))
      ?? BOUNTY_CONTRACTS[0];
  }

  cycleContract() {
    const idx = BOUNTY_CONTRACTS.findIndex((c) => c.id === this.activeContractId);
    const next = BOUNTY_CONTRACTS[(idx + 1) % BOUNTY_CONTRACTS.length];
    this.activeContractId = next.id;
    return next;
  }

  /** Record kill credit from any Open World enemy/spectral hunt. */
  onEnemyKilled(mob, director, game) {
    const v = mob?.variant ?? mob?.id;
    if (!v) return false;
    let changed = false;
    for (const c of BOUNTY_CONTRACTS) {
      if (this.completed.has(c.id)) continue;
      if (c.targetVariant === v || (mob?.tier === 'spectral' && c.regionId === director?.currentRegionId)) {
        const cur = (this.progress[c.id] ?? 0) + 1;
        this.progress[c.id] = cur;
        changed = true;
        if (cur >= c.count) {
          this.completed.add(c.id);
          game?.progression?.addEchoes?.(c.echoes, c.title);
          game?.progression?.grantExp?.(c.exp, c.title);
          if (c.rewardTalisman) game?.talismans?.unlockTalisman?.(c.rewardTalisman);
          if (c.rewardSeal) game?.talismans?.unlockSeal?.(c.rewardSeal);
          game?.applyProgressionToPlayer?.();
          game?.events?.emit?.('relic:chime', { id: c.id, kind: 'bounty' });
          game?.hud?.banner?.(`BOUNTY FULFILLED · ${c.title}`, 'victory', {
            sub: `+${c.echoes} ECHOES · +${c.exp} EXP${c.rewardTalisman || c.rewardSeal ? ' · NEW RELIC UNLOCKED' : ''}`,
          });
          this.activeContractId = BOUNTY_CONTRACTS.find((x) => !this.completed.has(x.id))?.id ?? this.activeContractId;
        }
      }
    }
    return changed;
  }

  /** Nightfall / Red Eclipse spectral ambush spawning outside safe hubs and arenas. */
  update(dt, director, game) {
    if (!(dt > 0) || !director || !game?.player?.position || director.activeBoss) return;
    const p = game.player.position;
    if (Math.hypot(p.x, p.z) < 110 || nearAnyArena(p.x, p.z, 14)) return;

    const w = director.weather;
    const evId = w?.activeEvent?.id ?? null;
    const isNight = w ? (w.hour >= 20.5 || w.hour < 5.0) : true;
    const eclipse = evId === 'red_eclipse' || evId === 'dimensional_fracture';
    if (!isNight && !eclipse) return;

    this._stalkerCooldown -= dt * (eclipse ? 1.85 : 1.0);
    if (this._stalkerCooldown > 0) return;

    const activeSpectrals = director.mobs?.filter?.((m) => m.tier === 'spectral' && m.isTargetable?.()).length ?? 0;
    if (activeSpectrals >= 2 || (director.mobs?.length ?? 0) >= 12) {
      this._stalkerCooldown = 20;
      return;
    }

    const ang = bRnd() * Math.PI * 2;
    const dist = 14 + bRnd() * 8;
    const sx = p.x + Math.cos(ang) * dist;
    const sz = p.z + Math.sin(ang) * dist;
    if (nearAnyArena(sx, sz, 10)) {
      this._stalkerCooldown = 14;
      return;
    }

    const contract = this.currentContract();
    const specIdx = Math.floor(bRnd() * SPECTRAL_ENEMY_IDS.length) % SPECTRAL_ENEMY_IDS.length;
    const pickId = eclipse ? (contract?.targetVariant && SPECTRAL_ENEMY_IDS.includes(contract.targetVariant) ? contract.targetVariant : 'crimson_guardian_v1') : SPECTRAL_ENEMY_IDS[specIdx];
    const mob = director.spawnBestiaryNearPlayer?.(pickId, null);
    if (mob) {
      if (mob.position) {
        const gy = game.world?.groundHeightAt?.(sx, sz, 0) ?? 0;
        mob.position.set(sx, gy, sz);
        mob._syncSpheres?.();
      }
      this._stalkersSpawned++;
      game.events?.emit?.('world:event', { id: 'stalker_ambush', variant: pickId });
      director._log?.(`${eclipse ? 'Red Eclipse' : 'Nightfall'} manifests a ${mob.spec?.name ?? pickId} nearby.`, 'combat');
    }
    this._stalkerCooldown = eclipse ? 42 : 72;
  }
}
