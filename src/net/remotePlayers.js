import * as THREE from 'three';
import { buildHero } from '../entities/player/model.js';
import { DEFAULT_LOADOUT } from '../entities/player/gear/index.js';
import { HERO_LOOKS } from '../entities/player/gear/looks.js';

/**
 * Remote & Simulated Co-op Player Avatar Manager (`src/net/remotePlayers.js`).
 * Instantiates remote Wanderer rigs from `buildHero(..., { self: false })` so allies
 * share authentic ASCII surface-glyph shading, interpolated movement, ally halo, and overhead HP.
 */
export class RemotePlayerManager {
  constructor(game) {
    this.game = game;
    this.root = new THREE.Group();
    this.root.name = 'coopRemotePlayers';
    game?.scene?.add?.(this.root);
    this.peers = new Map(); // id -> { id, name, group, hero, halo, targetPos, targetYaw, hp, maxHp, simBot, _simAngle }
    this._t = 0;
  }

  _buildAllyVisual(peer) {
    const g = this.game;
    const holder = new THREE.Group();
    holder.name = `coop_ally_${peer.id}`;

    const lookSpec = HERO_LOOKS[peer.outfit] ?? null;
    const loadout = lookSpec
      ? { ...DEFAULT_LOADOUT, look: peer.outfit, coat: lookSpec.coat ?? DEFAULT_LOADOUT.coat }
      : { ...DEFAULT_LOADOUT };

    let built = null;
    try {
      if (g?.U) {
        built = buildHero(g.U, loadout, { self: false });
        if (built?.root) holder.add(built.root);
      }
    } catch { /* headless minimal mock */ }

    const ringGeo = new THREE.RingGeometry(0.55, 0.72, 16);
    ringGeo.rotateX(-Math.PI * 0.5);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const halo = new THREE.Mesh(ringGeo, ringMat);
    halo.position.y = 0.05;
    holder.add(halo);

    this.root.add(holder);
    return { holder, built, halo };
  }

  syncRoster(players, localId) {
    const aliveIds = new Set();
    for (const p of players) {
      if (!p || p.id === localId) continue;
      aliveIds.add(p.id);
      let rec = this.peers.get(p.id);
      if (!rec) {
        const vis = this._buildAllyVisual(p);
        rec = {
          id: p.id,
          name: p.name || 'Ally',
          group: vis.holder,
          built: vis.built,
          halo: vis.halo,
          targetPos: new THREE.Vector3(p.x ?? 0, p.y ?? 0, p.z ?? 0),
          targetYaw: p.yaw ?? 0,
          hp: p.hp ?? 160,
          maxHp: p.maxHp ?? 160,
          anim: p.anim ?? 'idle',
          mounted: !!p.mounted,
          simBot: !!p.simBot,
          _simPhase: (this.peers.size + 1) * 1.9,
          _atkCooldown: 1.5,
        };
        rec.group.position.copy(rec.targetPos);
        this.peers.set(p.id, rec);
      } else {
        rec.name = p.name || rec.name;
        rec.hp = p.hp ?? rec.hp;
        rec.maxHp = p.maxHp ?? rec.maxHp;
      }
    }
    for (const [id, rec] of this.peers) {
      if (!aliveIds.has(id)) {
        rec.group.parent?.remove?.(rec.group);
        rec.group.traverse?.((o) => {
          o.geometry?.dispose?.();
          if (o.material && !Array.isArray(o.material)) o.material.dispose?.();
        });
        this.peers.delete(id);
      }
    }
  }

  applySyncPacket(pkt) {
    const rec = this.peers.get(pkt?.id);
    if (!rec) return;
    rec.targetPos.set(Number(pkt.x) || 0, Number(pkt.y) || 0, Number(pkt.z) || 0);
    rec.targetYaw = Number(pkt.yaw) || 0;
    rec.hp = Number(pkt.hp) ?? rec.hp;
    rec.maxHp = Number(pkt.maxHp) ?? rec.maxHp;
    rec.anim = pkt.anim ?? rec.anim;
    rec.mounted = !!pkt.mounted;
  }

  update(dt) {
    this._t += dt;
    const pPos = this.game?.player?.position;
    const boss = this.game?.dragon?.activeBoss ?? (this.game?.dragon?.isTesting ? null : this.game?.dragon);
    const bossAlive = boss && boss.hp > 0 && boss.state !== 'dead';

    for (const rec of this.peers.values()) {
      if (rec.simBot && pPos) {
        rec._simPhase += dt * 0.9;
        // Orbit near boss in combat, or flank hero in exploration
        const anchor = bossAlive && boss.position ? boss.position : pPos;
        const dist = bossAlive ? 3.8 : 2.9;
        const tx = anchor.x + Math.cos(rec._simPhase) * dist;
        const tz = anchor.z + Math.sin(rec._simPhase) * dist;
        const ty = this.game?.world?.groundHeightAt?.(tx, tz, 0) ?? pPos.y ?? 0;
        rec.targetPos.set(tx, ty, tz);
        rec.targetYaw = Math.atan2((bossAlive ? boss.position.x : pPos.x) - tx, (bossAlive ? boss.position.z : pPos.z) - tz);

        if (bossAlive && dt > 0) {
          rec._atkCooldown -= dt;
          if (rec._atkCooldown <= 0) {
            rec._atkCooldown = 2.4;
            boss.hp = Math.max(1, boss.hp - 12);
          }
        }
      }

      const k = Math.min(1, dt * 14);
      rec.group.position.lerp(rec.targetPos, k);
      const dyaw = Math.atan2(Math.sin(rec.targetYaw - rec.group.rotation.y), Math.cos(rec.targetYaw - rec.group.rotation.y));
      rec.group.rotation.y += dyaw * Math.min(1, dt * 12);
      if (rec.halo) rec.halo.rotation.z = this._t * 1.4;
    }
  }

  dispose() {
    this.syncRoster([], null);
    this.root.parent?.remove?.(this.root);
  }
}
