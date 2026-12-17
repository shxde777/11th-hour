// Soulslike Dropped Echo Remnant & Scenic Ancient Echo Wisps (`src/world/memoryEchoes.js`).
// On Open World defeat, leaves a glowing recoverable Echo Remnant at the site of death;
// approaching or interacting restores the banked Memory Echoes and rings a sanctuary chime.

const WISP_NODES = Object.freeze([
  Object.freeze({ id: 'wisp_oakvale_well', title: 'Whisper of the Mill Stream', x: -535, z: 332, echoes: 90, exp: 75, lore: 'Villagers fled Oakvale before the eleventh chime froze the mill-wheel mid-turn.' }),
  Object.freeze({ id: 'wisp_sanctuary_pool', title: 'Reflection of the Moonlit Well', x: -195, z: -136, echoes: 120, exp: 95, lore: 'The Oracle once drew star-ink from this pool to bind the Sanctuary Ledger.' }),
  Object.freeze({ id: 'wisp_abbey_nave', title: 'Ash of the Glass Choir', x: 355, z: -115, echoes: 140, exp: 110, lore: 'Even cracked cathedral glass still vibrates with Anselm’s bronze pendulum.' }),
  Object.freeze({ id: 'wisp_caravan_road', title: 'Broken Ledger-Cart Remnant', x: 360, z: 256, echoes: 110, exp: 90, lore: 'Merchants crossed every bridge until the Veil drowned the eastern causeway.' }),
]);

export class MemoryEchoesController {
  constructor() {
    this.dropped = null; // { x, y, z, echoes, exp }
    this.claimedWisps = new Set();
    this._fxT = 0;
  }

  load(data) {
    if (!data || typeof data !== 'object') return;
    this.dropped = (data.dropped && Number.isFinite(data.dropped.x) && Number.isFinite(data.dropped.z) && data.dropped.echoes > 0)
      ? { x: data.dropped.x, y: data.dropped.y ?? 0, z: data.dropped.z, echoes: Math.round(data.dropped.echoes), exp: Math.round(data.dropped.exp ?? 0) }
      : null;
    this.claimedWisps.clear();
    if (Array.isArray(data.claimedWisps)) {
      for (const id of data.claimedWisps) if (typeof id === 'string') this.claimedWisps.add(id);
    }
  }

  serialize() {
    return {
      dropped: this.dropped ? { ...this.dropped } : null,
      claimedWisps: [...this.claimedWisps],
    };
  }

  /** Record a dropped Memory Remnant where the Wanderer fell in Open World. */
  dropAtPlayer(player, progression) {
    const pos = player?.position;
    if (!pos) return null;
    const held = progression?.echoes ?? 0;
    // Drop a bonus recoverable echo reserve without locking permanent stat progress
    const bounty = Math.max(45, Math.round(held * 0.20));
    this.dropped = {
      x: Math.round(pos.x * 10) / 10,
      y: Math.round((pos.y ?? 0) * 10) / 10,
      z: Math.round(pos.z * 10) / 10,
      echoes: bounty,
      exp: Math.round(bounty * 0.4),
    };
    return this.dropped;
  }

  reclaimDropped(game, director) {
    if (!this.dropped) return false;
    const d = this.dropped;
    this.dropped = null;
    game?.progression?.addEchoes?.(d.echoes, 'Memory Remnant');
    if (d.exp > 0) game?.progression?.grantExp?.(d.exp, 'Memory Remnant');
    game?.applyProgressionToPlayer?.();
    game?.events?.emit?.('relic:chime', { id: 'memory_remnant', kind: 'remnant' });
    game?.hud?.banner?.('MEMORY REMNANT RECLAIMED', 'area', {
      sub: `+${d.echoes} ECHOES RESTORED`,
    });
    director?._log?.(`Reclaimed lost Memory Remnant (+${d.echoes} Echoes).`, 'lore');
    director?._saveProgress?.();
    return true;
  }

  nearestInteractable(pos, maxDist = 4.0) {
    if (!pos) return null;
    if (this.dropped && Math.hypot(pos.x - this.dropped.x, pos.z - this.dropped.z) <= maxDist) {
      return { kind: 'remnant', ...this.dropped };
    }
    for (const w of WISP_NODES) {
      if (this.claimedWisps.has(w.id)) continue;
      if (Math.hypot(pos.x - w.x, pos.z - w.z) <= maxDist) {
        return { kind: 'wisp', ...w };
      }
    }
    return null;
  }

  interact(item, game, director) {
    if (!item) return false;
    if (item.kind === 'remnant') return this.reclaimDropped(game, director);
    if (item.kind === 'wisp' && !this.claimedWisps.has(item.id)) {
      this.claimedWisps.add(item.id);
      game?.progression?.addEchoes?.(item.echoes, item.title);
      game?.progression?.grantExp?.(item.exp, item.title);
      game?.codex?.recordLoreRead?.(item.id, `${item.title}: ${item.lore}`);
      game?.applyProgressionToPlayer?.();
      game?.events?.emit?.('relic:chime', { id: item.id, kind: 'wisp' });
      game?.hud?.banner?.(`ANCIENT ECHO · ${item.title}`, 'lore', {
        sub: `+${item.echoes} ECHOES · +${item.exp} EXP · CODEX RECORDED`,
      });
      director?._log?.(`${item.title}: ${item.lore}`, 'lore');
      director?._saveProgress?.();
      return true;
    }
    return false;
  }

  update(dt, director, game) {
    const pos = game?.player?.position;
    if (!pos) return;
    if (this.dropped && Math.hypot(pos.x - this.dropped.x, pos.z - this.dropped.z) <= 2.4) {
      this.reclaimDropped(game, director);
      return;
    }
    this._fxT -= dt;
    if (this._fxT > 0) return;
    this._fxT = 0.16;
    const add = game?.fx?.add;
    if (!add?.spawn) return;
    if (this.dropped && Math.hypot(pos.x - this.dropped.x, pos.z - this.dropped.z) <= 75) {
      add.spawn({
        x: this.dropped.x, y: this.dropped.y + 0.9, z: this.dropped.z,
        vx: 0, vy: 1.6, vz: 0, life: 0.65, size: 0.36, sizeEnd: 0.08,
        glyph: '◈', color: [0.65, 1.85, 2.35], colorEnd: [0.15, 0.45, 0.95], alpha: 0.92, alphaEnd: 0,
      });
    }
    for (const w of WISP_NODES) {
      if (this.claimedWisps.has(w.id)) continue;
      if (Math.hypot(pos.x - w.x, pos.z - w.z) <= 55) {
        const gy = game.world?.groundHeightAt?.(w.x, w.z, 0) ?? 0;
        add.spawn({
          x: w.x, y: gy + 0.9, z: w.z,
          vx: 0, vy: 1.1, vz: 0, life: 0.55, size: 0.24, sizeEnd: 0.06,
          glyph: '*', color: [1.45, 1.15, 2.15], colorEnd: [0.35, 0.25, 0.85], alpha: 0.85, alphaEnd: 0,
        });
      }
    }
  }
}
