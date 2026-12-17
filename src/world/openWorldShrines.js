// Open World Shrines of Trial (`src/world/openWorldShrines.js`).
// 4 opt-in combat challenge monoliths seated cleanly in wilderness clearings outside all
// Boss Rush Dominions and safe hubs. Clearing a Shrine unlocks unique Talismans & Sacred Seals.

export const OPEN_SHRINES = Object.freeze([
  Object.freeze({
    id: 'shrine_wilds_spur',
    name: 'Shrine of the Spectral Rider',
    x: -640, z: 415,
    enemies: ['hollowRanger', 'skirmisher', 'skirmisher'],
    level: 5,
    echoes: 260,
    exp: 220,
    rewardTalisman: 'wayfarerSpur',
    desc: 'Prove cavalry cadence against frontier bone-guards.',
  }),
  Object.freeze({
    id: 'shrine_woods_venom',
    name: 'Shrine of the Blighted Alchemist',
    x: -335, z: -85,
    enemies: ['blightAlchemist', 'shroudWraith'],
    level: 10,
    echoes: 340,
    exp: 290,
    rewardTalisman: 'venomfangVial',
    desc: 'Endure alchemical blights and stealth wraiths.',
  }),
  Object.freeze({
    id: 'shrine_sanctuary_veil',
    name: 'Shrine of the Moonlit Blade',
    x: -155, z: -245,
    enemies: ['crimson_revenant_v1'],
    level: 16,
    echoes: 460,
    exp: 360,
    rewardTalisman: 'shadowveilThread',
    rewardSeal: 'ashBladeSeal',
    desc: 'Duel a crimson blade spirit upon the northern sanctuary ridge.',
  }),
  Object.freeze({
    id: 'shrine_abbey_bastion',
    name: 'Shrine of the Iron Pendulum',
    x: 390, z: -185,
    enemies: ['abyssalVanguard', 'cathedralJuggernaut'],
    level: 26,
    echoes: 580,
    exp: 440,
    rewardTalisman: 'stalwartIronKnot',
    rewardSeal: 'foundrySaintSeal',
    desc: 'Break twin iron juggernauts east of the Sunken Abbey.',
  }),
]);

export class OpenWorldShrinesController {
  constructor() {
    this.cleared = new Set();
    this.activeTrial = null; // { id, mobs: Set }
    this._fxT = 0;
  }

  load(data) {
    if (!data || typeof data !== 'object') return;
    this.cleared.clear();
    if (Array.isArray(data.cleared)) {
      for (const id of data.cleared) if (typeof id === 'string') this.cleared.add(id);
    }
  }

  serialize() {
    return { cleared: [...this.cleared] };
  }

  nearestShrine(pos, maxDist = 4.4) {
    if (!pos) return null;
    for (const s of OPEN_SHRINES) {
      if (this.cleared.has(s.id) || this.activeTrial?.id === s.id) continue;
      if (Math.hypot(pos.x - s.x, pos.z - s.z) <= maxDist) return s;
    }
    return null;
  }

  startTrial(shrine, director, game) {
    if (!shrine || this.cleared.has(shrine.id) || this.activeTrial) return false;
    const spawned = [];
    for (let i = 0; i < shrine.enemies.length; i++) {
      const varId = shrine.enemies[i];
      const ang = (i / Math.max(1, shrine.enemies.length)) * Math.PI * 2 + 0.35;
      const sx = shrine.x + Math.cos(ang) * 4.5;
      const sz = shrine.z + Math.sin(ang) * 4.5;
      const mob = director.spawnBestiaryNearPlayer?.(varId, shrine.level);
      if (mob) {
        if (mob.position) {
          const gy = game.world?.groundHeightAt?.(sx, sz, 0) ?? 0;
          mob.position.set(sx, gy, sz);
          mob._syncSpheres?.();
        }
        mob._owShrineId = shrine.id;
        spawned.push(mob);
      }
    }
    if (!spawned.length) return false;
    this.activeTrial = { id: shrine.id, shrine, remaining: new Set(spawned) };
    game?.hud?.banner?.(`SHRINE TRIAL · ${shrine.name}`, 'phase', { sub: shrine.desc });
    director?._log?.(`Triggered ${shrine.name}: defeat ${spawned.length} Trial Guardians!`, 'combat');
    game?.events?.emit?.('world:event', { id: shrine.id, kind: 'shrineStart' });
    return true;
  }

  onMobKilled(mob, director, game) {
    if (!this.activeTrial || mob?._owShrineId !== this.activeTrial.id) return false;
    this.activeTrial.remaining.delete(mob);
    if (this.activeTrial.remaining.size > 0) return false;
    const s = this.activeTrial.shrine;
    this.activeTrial = null;
    this.cleared.add(s.id);
    game?.progression?.addEchoes?.(s.echoes, s.name);
    game?.progression?.grantExp?.(s.exp, s.name);
    if (s.rewardTalisman) game?.talismans?.unlockTalisman?.(s.rewardTalisman);
    if (s.rewardSeal) game?.talismans?.unlockSeal?.(s.rewardSeal);
    game?.applyProgressionToPlayer?.();
    game?.events?.emit?.('relic:chime', { id: s.id, kind: 'shrineClear' });
    game?.hud?.banner?.(`SHRINE CONQUERED · ${s.name}`, 'victory', {
      sub: `+${s.echoes} ECHOES · +${s.exp} EXP · RELIC UNLOCKED`,
    });
    director?._saveProgress?.();
    return true;
  }

  update(dt, director, game) {
    if (this.activeTrial && game?.player?.position) {
      const s = this.activeTrial.shrine;
      if (Math.hypot(game.player.position.x - s.x, game.player.position.z - s.z) > 75) {
        for (const m of this.activeTrial.remaining) {
          m.object3d?.parent?.remove?.(m.object3d);
          m.dispose?.();
          const idx = director.mobs.indexOf(m);
          if (idx >= 0) director.mobs.splice(idx, 1);
        }
        this.activeTrial = null;
        director?._log?.(`Withdrew from ${s.name}.`, 'system');
      }
    }
    this._fxT -= dt;
    if (this._fxT > 0 || !game?.player?.position) return;
    this._fxT = 0.22;
    const add = game?.fx?.add;
    if (!add?.spawn) return;
    const p = game.player.position;
    for (const s of OPEN_SHRINES) {
      if (this.cleared.has(s.id)) continue;
      if (Math.hypot(p.x - s.x, p.z - s.z) <= 85) {
        const gy = game.world?.groundHeightAt?.(s.x, s.z, 0) ?? 0;
        add.spawn({
          x: s.x, y: gy + 1.1, z: s.z,
          vx: 0, vy: 1.4, vz: 0, life: 0.72, size: 0.34, sizeEnd: 0.08,
          glyph: '⚔', color: [1.85, 1.35, 0.45], colorEnd: [0.85, 0.35, 0.12], alpha: 0.85, alphaEnd: 0,
        });
      }
    }
  }
}
