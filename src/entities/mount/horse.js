import * as THREE from 'three';
import { clamp, wrapAngle } from '../../core/math.js';
import { buildHorseModel } from './horseModel.js';

const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export const MOUNT_TUNE = Object.freeze({
  trotSpeed: 8.6,
  gallopSpeed: 12.8,
  jumpVel: 7.6,
  gravity: 19.5,
  trampleRadius: 1.35,
  trampleCooldown: 0.65,
  trampleDamage: 18,
  tramplePoise: 22,
});

/**
 * Spectral Warhorse Mount & Mounted Combat Controller attached to Player (`player.mount`).
 * Handles summon/dismount (`KeyG`), 4-beat gallop animation, spectral double-jump, gallop
 * trample hits on enemies, and mounted attack momentum preservation.
 */
export class MountController {
  constructor(player) {
    this.p = player;
    this.mounted = false;
    this.rig = null;
    this.y = 0;
    this.vy = 0;
    this.jumpsLeft = 2;
    this.phase = 0;
    this.speed = 0;
    this.bank = 0;
    this._hoofT = 0;
    this._hoofStep = 0;
    this._trampleAt = new Map();
    this._lastYaw = fin(player?.yaw, 0);
    this._v = new THREE.Vector3();
    this._d = { x: 0, z: 1 };
    this._pt = { x: 0, y: 1, z: 0 };
  }

  _ensureRig() {
    if (this.rig) return this.rig;
    const U = this.p?.game?.U ?? null;
    this.rig = buildHorseModel(U);
    return this.rig;
  }

  _spawnBurst(x, y, z, count = 20, color = [0.45, 1.55, 2.5]) {
    const add = this.p?.game?.fx?.add;
    if (!add?.spawn) return;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const sp = 1.6 + (i % 4) * 0.7;
      add.spawn({
        x: x + Math.cos(a) * 0.35,
        y: y + 0.35 + (i % 3) * 0.3,
        z: z + Math.sin(a) * 0.35,
        vx: Math.cos(a) * sp,
        vy: 1.0 + (i % 3) * 0.6,
        vz: Math.sin(a) * sp,
        life: 0.42 + (i % 3) * 0.08,
        size: 0.28,
        sizeEnd: 0.06,
        glyph: '*~+o'[i % 4],
        color,
        colorEnd: [color[0] * 0.35, color[1] * 0.35, color[2] * 0.4],
        alpha: 0.92,
        alphaEnd: 0,
        drag: 2.2,
      });
    }
  }

  summon() {
    const p = this.p, g = p?.game;
    if (!p || !p.alive || this.mounted) return false;
    const rig = this._ensureRig();
    this.mounted = true;
    this.y = 0;
    this.vy = 0;
    this.jumpsLeft = 2;
    this._trampleAt.clear();
    if (g?.scene && rig.root.parent !== g.scene) g.scene.add(rig.root);
    rig.root.visible = true;
    rig.root.position.set(fin(p.position.x), 0, fin(p.position.z));
    rig.root.rotation.set(0, fin(p.yaw), 0);
    this._spawnBurst(p.position.x, p.position.y + 0.4, p.position.z, 24);
    p._emit?.('player:mount', { mounted: true });
    return true;
  }

  dismount() {
    const p = this.p;
    if (!this.mounted) return false;
    this.mounted = false;
    this.y = 0;
    this.vy = 0;
    this.bank = 0;
    if (p?.position) p.position.y = 0;
    if (this.rig) this.rig.root.visible = false;
    this._spawnBurst(fin(p?.position?.x), 0.5, fin(p?.position?.z), 14, [0.35, 1.0, 1.7]);
    p?._emit?.('player:mount', { mounted: false });
    return true;
  }

  toggle() {
    return this.mounted ? this.dismount() : this.summon();
  }

  /** Spectral Warhorse double-jump while mounted. */
  jump() {
    if (!this.mounted || this.jumpsLeft <= 0) return false;
    const isAir = this.y > 0.12;
    this.vy = MOUNT_TUNE.jumpVel * (isAir ? 0.96 : 1.0);
    this.jumpsLeft--;
    const p = this.p;
    this._spawnBurst(
      fin(p?.position?.x),
      Math.max(0.15, fin(p?.position?.y) + 0.25),
      fin(p?.position?.z),
      isAir ? 22 : 12,
      isAir ? [0.68, 1.85, 2.95] : [0.42, 1.30, 2.15]
    );
    if (isAir) {
      const add = p?.game?.fx?.add;
      if (add?.spawn) {
        const px = fin(p.position?.x), py = Math.max(0.25, fin(p.position?.y) + 0.15), pz = fin(p.position?.z);
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          add.spawn({
            x: px + Math.cos(a) * 0.45, y: py, z: pz + Math.sin(a) * 0.45,
            vx: Math.cos(a) * 4.2, vy: 0.4, vz: Math.sin(a) * 4.2,
            life: 0.32, size: 0.34, sizeEnd: 0.08,
            glyph: 'o*·+'[i % 4],
            color: [0.85, 2.1, 3.0], colorEnd: [0.22, 0.65, 1.4],
            alpha: 0.9, alphaEnd: 0, drag: 2.5,
          });
        }
      }
    }
    return true;
  }

  update(dt) {
    if (!(dt > 0) || !this.mounted) return;
    const p = this.p, g = p.game;
    if (!p.alive || g?.state === 'title' || g?.state === 'dead') {
      this.dismount();
      return;
    }

    // Vertical physics + double jump landing
    if (this.y > 0 || this.vy > 0) {
      this.vy -= MOUNT_TUNE.gravity * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0;
        this.vy = 0;
        this.jumpsLeft = 2;
        this._spawnBurst(fin(p.position.x), 0.1, fin(p.position.z), 8, [0.55, 0.85, 1.15]);
      }
    }

    const vx = fin(p.groundVel?.x, 0), vz = fin(p.groundVel?.z, 0);
    this.speed = Math.hypot(vx, vz);
    const yawDelta = wrapAngle(fin(p.yaw, 0) - this._lastYaw);
    this._lastYaw = fin(p.yaw, 0);
    const wantBank = clamp(-yawDelta * 2.2, -0.26, 0.26) * clamp(this.speed / 6, 0, 1);
    this.bank += (wantBank - this.bank) * Math.min(1, dt * 10);

    const rig = this._ensureRig();
    if (g?.scene && rig.root.parent !== g.scene) g.scene.add(rig.root);
    rig.root.visible = true;
    rig.root.position.set(fin(p.position.x), this.y, fin(p.position.z));

    const pitch = this.y > 0.05 ? clamp(this.vy * 0.045, -0.35, 0.35) : Math.sin(this.phase * 2) * clamp(this.speed / 12, 0, 1) * 0.06;
    rig.root.rotation.set(pitch, fin(p.yaw, 0), this.bank);

    // 4-Beat Gallop Animation
    const spNorm = clamp(this.speed / MOUNT_TUNE.gallopSpeed, 0, 1.3);
    this.phase += (1.8 + spNorm * 9.5) * dt;
    const t = this.phase;
    const moveK = clamp(this.speed / 2.2, 0, 1);

    const bob = this.y > 0.05 ? 0 : Math.abs(Math.sin(t)) * 0.07 * moveK + Math.sin(t * 0.5) * 0.015;
    rig.body.position.y = 1.18 + bob;
    rig.neck.rotation.x = -0.58 + Math.sin(t - 0.5) * 0.12 * moveK + (this.y > 0.05 ? -0.18 : 0);
    rig.head.rotation.x = 1.22 - Math.sin(t - 0.5) * 0.1 * moveK;
    rig.tail.rotation.x = 0.25 + spNorm * 0.55 + Math.sin(t * 1.3) * 0.14;
    rig.tail.rotation.y = Math.sin(t * 0.8) * 0.12;

    const legList = [
      [rig.legs.FR, 0.0],
      [rig.legs.FL, 0.24 * Math.PI],
      [rig.legs.BR, Math.PI * 1.05],
      [rig.legs.BL, Math.PI * 1.28],
    ];
    for (const [leg, off] of legList) {
      if (this.y > 0.08) {
        const upAngle = leg === rig.legs.FR || leg === rig.legs.FL ? -0.75 : 0.65;
        leg.upper.rotation.x = upAngle;
        leg.lower.rotation.x = leg === rig.legs.FR || leg === rig.legs.FL ? 0.95 : -0.45;
      } else {
        const ph = t + off;
        const swing = Math.sin(ph) * (0.2 + 0.65 * moveK);
        const knee = Math.max(0, -Math.cos(ph)) * (0.15 + 0.72 * moveK);
        leg.upper.rotation.x = swing;
        leg.lower.rotation.x = knee;
      }
    }

    // Gallop Hoof Sparks & Dust Trail
    if (this.speed > 2.2 && this.y <= 0.08) {
      this._hoofT -= dt;
      if (this._hoofT <= 0) {
        this._hoofT = clamp(0.18 - spNorm * 0.11, 0.055, 0.18);
        const add = g?.fx?.add;
        if (add?.spawn) {
          const side = (this._hoofStep++ & 1) ? 0.24 : -0.24;
          const cy = Math.cos(fin(p.yaw, 0)), sy = Math.sin(fin(p.yaw, 0));
          const hx = fin(p.position.x) - sy * 0.42 + cy * side;
          const hz = fin(p.position.z) - cy * 0.42 - sy * side;
          const fast = this.speed >= 9.0;
          for (let k = 0; k < (fast ? 3 : 2); k++) {
            add.spawn({
              x: hx + (k - 1) * 0.08, y: 0.08, z: hz,
              vx: -sy * (1.2 + k * 0.5) + (k - 0.5) * 0.4,
              vy: 0.7 + k * 0.45,
              vz: -cy * (1.2 + k * 0.5),
              life: 0.24 + k * 0.05, size: fast ? 0.22 : 0.17, sizeEnd: 0.04,
              glyph: fast ? '*+·~'[k & 3] : ".,'~"[k & 3],
              color: fast ? [0.65, 1.75, 2.65] : [0.55, 0.58, 0.65],
              colorEnd: [0.18, 0.38, 0.75], alpha: 0.8, alphaEnd: 0, drag: 3.0,
            });
          }
        }
      }
    }

    // Gallop Trample hitbox on foes at high speed
    if (this.speed >= 9.0 && this.y < 0.5) {
      this._checkTrample(p, g);
    }
  }

  _checkTrample(p, g) {
    const dr = g?.dragon;
    if (!dr || typeof dr.takeHit !== 'function' || dr.state === 'dead' || dr.mode === 'dead') return;
    const spheres = dr.hurtSpheres;
    if (!Array.isArray(spheres) || !spheres.length) return;
    const now = fin(p.time, 0);
    const px = fin(p.position.x), pz = fin(p.position.z);
    const mult = p.progMod?.mountMult ?? 1;
    const dmg = Math.round(MOUNT_TUNE.trampleDamage * mult);
    const poise = Math.round(MOUNT_TUNE.tramplePoise * mult);

    for (let i = 0; i < spheres.length; i++) {
      const s = spheres[i];
      if (!s || !(s.r > 0)) continue;
      const key = s._mob ?? dr;
      const last = this._trampleAt.get(key) ?? -Infinity;
      if (now - last < MOUNT_TUNE.trampleCooldown) continue;
      const d = Math.hypot(s.x - px, s.z - pz);
      if (d <= MOUNT_TUNE.trampleRadius + s.r) {
        this._trampleAt.set(key, now);
        this._d.x = Math.sin(p.yaw);
        this._d.z = Math.cos(p.yaw);
        this._pt.x = s.x; this._pt.y = Math.min(1.3, s.y); this._pt.z = s.z;
        const dealt = dr.takeHit({
          damage: dmg,
          part: s.part || 'body',
          mob: s._mob ?? null,
          point: this._pt,
          dir: this._d,
          poise,
          heavy: false,
          crit: false,
          kind: 'trample',
          swing: false,
        });
        if (dealt > 0) {
          g.events?.emit?.('player:hitDragon', {
            damage: dealt, part: s.part || 'body', point: this._pt,
            heavy: false, crit: false, kind: 'trample', guarded: false, combo: 0, weight: null, shards: false,
          });
          this._spawnBurst(s.x, 0.7, s.z, 8, [0.85, 1.45, 2.25]);
        }
      }
    }
  }

  dispose() {
    this.mounted = false;
    if (this.rig) {
      this.rig.root?.parent?.remove?.(this.rig.root);
      this.rig.dispose?.();
      this.rig = null;
    }
  }
}
