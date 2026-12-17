import { DEFAULT_SUB_WEAPON, SUB_WEAPON_IDS, getSubWeapon } from '../../game/subWeapons.js';

// Per-fight sub-weapon inventory & Swap Strike execution (ROADMAP P4).
// Uses reset on spawn, bonfire rest, fight retry, and Armory swaps; uses a private LCG stream
// with zero Three.js object allocations so combat determinism stays intact.

let sseed = 0x3b91a6c5;
const rnd = () => (sseed = (Math.imul(sseed, 1664525) + 1013904223) >>> 0) / 4294967296;
const R = (a, b) => a + rnd() * (b - a);

export class PlayerSubWeapon {
  constructor(player) {
    this.p = player;
    this.uses = 0;
    this.maxUses = 0;
    this.cooldown = 0;
    this._lastId = undefined;
    this.reset(true);
  }

  /** Active sub-weapon id from game.subWeapon / cosmetics / unlocks, or null if none. */
  activeId() {
    const g = this.p.game;
    if (g.subWeapon === null) return null;
    if (typeof g.subWeapon === 'string' && SUB_WEAPON_IDS.includes(g.subWeapon)) return g.subWeapon;
    if (typeof g.cosmetics?.activeSubWeapon === 'function') return g.cosmetics.activeSubWeapon();
    if (g.cosmetics?.free) return DEFAULT_SUB_WEAPON;
    const u = g.unlocks;
    if (u) {
      for (const id of SUB_WEAPON_IDS) if (u.has?.(id)) return id;
    }
    return null;
  }

  activeDef() {
    return getSubWeapon(this.activeId());
  }

  reset(quiet = false) {
    const def = this.activeDef();
    this._lastId = def?.id ?? null;
    const bonusUses = this.p?.isBuildcraftAllowed?.() ? (this.p?.buildMod?.subUseAdd ?? 0) : 0;
    this.maxUses = (def?.uses ?? 0) + (def ? bonusUses : 0);
    this.uses = this.maxUses;
    this.cooldown = 0;
    if (!quiet) this._emit('reset', 0);
  }

  canTrigger() {
    const p = this.p;
    if (!p.alive || p.mounted || p.state === 'dead' || p.state === 'plunge' || p.state === 'lock' || p.state === 'flurry') return false;
    const def = this.activeDef();
    if (!def) return false;
    if (this._lastId !== def.id) this.reset(true);
    return this.uses > 0 && this.cooldown <= 0;
  }

  trigger() {
    if (!this.canTrigger()) return false;
    const p = this.p, def = this.activeDef();
    if (!def) return false;
    this.uses = Math.max(0, this.uses - 1);
    this.cooldown = def.cooldown;
    p.guardWait = 0;
    const guardGain = def.guardRestore + (p?.isBuildcraftAllowed?.() ? (p?.buildMod?.subGuardBonus ?? 0) : 0);
    p._guardGain(guardGain);
    if (p?.isBuildcraftAllowed?.()) p.game?.mastery?.recordSkillUse?.(def.id, 16);
    this._spawnSwapFx(def);
    this._emit('strike', guardGain);
    if (!p._startAttack({ ...def.attack })) {
      // Attack entry failed cleanly: restore charge if swing never started
      this.uses = Math.min(this.maxUses, this.uses + 1);
      this.cooldown = 0;
      return false;
    }
    return true;
  }

  update(dt) {
    if (!(dt > 0)) return;
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
    const id = this.activeId();
    if (id !== this._lastId) this.reset(false);
  }

  _emit(phase, guardRestore = 0) {
    const def = this.activeDef();
    this.p._emit?.('player:subweapon', {
      id: def?.id ?? null,
      name: def?.name ?? null,
      sigil: def?.sigil ?? null,
      phase,
      uses: this.uses,
      maxUses: this.maxUses,
      guardRestore,
    });
  }

  _spawnSwapFx(def) {
    const p = this.p, alpha = p.game?.fx?.alpha;
    if (!alpha) return;
    const px = p.position.x, pz = p.position.z;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + p.yaw;
      alpha.spawn({
        x: px + Math.cos(a) * 0.45,
        y: R(0.6, 1.45),
        z: pz + Math.sin(a) * 0.45,
        vx: Math.cos(a) * 2.8,
        vy: R(0.4, 1.8),
        vz: Math.sin(a) * 2.8,
        life: 0.28,
        size: R(0.16, 0.26),
        glyph: def.glyphs[i % def.glyphs.length],
        color: def.color,
        endColor: def.endColor,
      });
    }
  }
}
