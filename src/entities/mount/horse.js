import * as THREE from 'three';
import { clamp, wrapAngle } from '../../core/math.js';
import { VerletChain } from '../../physics/verletChain.js';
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
    this.maxHp = 100;
    this.hp = 100;
    this.downed = false;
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
    this._windRec = { x: 0, z: 0, k: 0, alarm: 0 };
    this._vAnchor = new THREE.Vector3();
    this._vWind = new THREE.Vector3();
    this._qBody = new THREE.Quaternion();
    this._qNeck = new THREE.Quaternion();
    this._qHead = new THREE.Quaternion();
    this._qSeg = new THREE.Quaternion();
    this._qDelta = new THREE.Quaternion();
    this._eul = new THREE.Euler(0, 0, 0, 'YXZ');
    this._ang = { rx: 0, rz: 0 };
    this._tailChain = null;
    this._maneChains = null;
    this._foreChains = null;
  }

  _cinemaPhysicsOn() {
    const u = this.p?.game?.U?.uCinemaPhysics;
    if (u && typeof u.value === 'number') return u.value > 0.5;
    return !!this.p?.game?.level?.isCinemaWorld;
  }

  _ensureVerletChains(rig) {
    if (!this._tailChain) {
      this._tailChain = new VerletChain({
        segLens: [0.40, 0.38, 0.42],
        restDir: [0, -0.90, -0.44],
        damping: 0.925,
        stiffness: 9.8,
        gravity: 9.2,
        windGain: 1.75,
        floorY: 0.14,
        maxAngle: Math.PI * 0.88,
      });
    }
    if (!this._maneChains && Array.isArray(rig.maneLocks)) {
      this._maneChains = rig.maneLocks.map((L, idx) => {
        L.baseQuat ??= new THREE.Quaternion().setFromEuler(L.baseRot);
        return new VerletChain({
          segLens: [0.24 + (idx % 2) * 0.03, 0.24],
          restDir: [0, -1, 0],
          damping: 0.915,
          stiffness: 15.5,
          gravity: 8.4,
          windGain: 1.62,
          floorY: 0.42,
          maxAngle: Math.PI * 0.78,
        });
      });
    }
    if (!this._foreChains && Array.isArray(rig.forelock)) {
      this._foreChains = rig.forelock.map((fl) => {
        fl.baseQuat ??= new THREE.Quaternion().setFromEuler(fl.baseRot);
        return new VerletChain({
          segLens: [0.15, 0.14],
          restDir: [0, -1, 0],
          damping: 0.91,
          stiffness: 23,
          gravity: 7.5,
          windGain: 1.25,
          floorY: 0.48,
          maxAngle: Math.PI * 0.68,
        });
      });
    }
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

  syncStats() {
    const mult = fin(this.p?.progMod?.mountMult, 1) * (this.p?.isBuildcraftAllowed?.() ? fin(this.p?.buildMod?.mountHpMult, 1) : 1);
    const nextMax = Math.round(100 * mult);
    if (nextMax !== this.maxHp) {
      const ratio = this.maxHp > 0 ? this.hp / this.maxHp : 1;
      this.maxHp = nextMax;
      if (!this.downed) this.hp = Math.max(1, Math.min(nextMax, Math.round(nextMax * ratio)));
    }
  }

  canSummon() {
    const p = this.p, g = p?.game;
    if (g?.level?.isOpenWorld && !g?.progression?.mountUnlocked) return false;
    if (this.downed || this.hp <= 0) return false;
    return true;
  }

  damageMount(amount) {
    if (!this.mounted || this.downed) return 0;
    const dmg = Math.max(0, Math.round(fin(amount, 0)));
    if (!(dmg > 0)) return 0;
    this.hp = Math.max(0, this.hp - dmg);
    this.p?._emit?.('player:mountHurt', { damage: dmg, hp: this.hp, maxHp: this.maxHp });
    if (this.hp <= 0) {
      this.downed = true;
      this.dismount();
      const px = fin(this.p?.position?.x), pz = fin(this.p?.position?.z);
      this._spawnBurst(px, 0.7, pz, 28, [2.2, 0.55, 0.25]);
      this.p?._emit?.('player:mountDowned', { hp: 0, maxHp: this.maxHp });
      this.p?.game?.hud?.banner?.('STEED INJURED · NO HEALTH', 'warn', {
        sub: 'Forced to walk — rest at a Campfire to restore your Warhorse',
      });
      this.p?.game?.hud?.log?.('Your Warhorse collapsed from injuries! Rest at a Campfire to restore its health.', 'warn');
    }
    return dmg;
  }

  revive() {
    this.syncStats();
    this.downed = false;
    this.hp = this.maxHp;
    this.p?._emit?.('player:mountRevive', { hp: this.hp, maxHp: this.maxHp });
    return true;
  }

  summon() {
    const p = this.p, g = p?.game;
    if (!p || !p.alive || this.mounted) return false;
    if (g?.level?.isOpenWorld && !g?.progression?.mountUnlocked) {
      g.hud?.banner?.('WARHORSE LOCKED', 'warn', {
        sub: 'Complete Fallen Knight Quest ("Echoes of the Fallen") in Resurrection Wilds first',
      });
      g.hud?.log?.('Complete The Fallen Knight quest in Resurrection Wilds and claim the bridle to unlock your Warhorse.', 'warn');
      return false;
    }
    if (this.downed || this.hp <= 0) {
      g?.hud?.banner?.('STEED INJURED · 0 HP', 'warn', {
        sub: 'Rest at any Campfire [E] to revive your Warhorse',
      });
      g?.hud?.log?.('Your Warhorse is too injured to summon — rest at a Campfire first.', 'warn');
      return false;
    }
    const rig = this._ensureRig();
    this.mounted = true;
    this.y = 0;
    this.vy = 0;
    this.jumpsLeft = 2;
    this._trampleAt.clear();
    if (this._tailChain) this._tailChain.init = false;
    if (this._maneChains) for (const c of this._maneChains) c.init = false;
    if (this._foreChains) for (const c of this._foreChains) c.init = false;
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
    p?._emit?.('player:mountJump', { air: isAir, jumpsLeft: this.jumpsLeft });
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
        p?._emit?.('player:mountLand', { speed: this.speed });
        this._spawnBurst(fin(p.position.x), 0.1, fin(p.position.z), 8, [0.55, 0.85, 1.15]);
        g?.water?.emitMountLanding?.(fin(p.position.x), fin(p.position.z), 1.0);
        if (this._cinemaPhysicsOn()) {
          g?.world?.trail?.press?.(fin(p.position.x), fin(p.position.z), 1.85);
          g?.world?.gust?.(fin(p.position.x), fin(p.position.z), 0.65, 5.5);
        }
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
    const baseY = fin(p._groundY, 0);
    rig.root.position.set(fin(p.position.x), baseY + this.y, fin(p.position.z));

    const pitch = this.y > 0.05 ? clamp(this.vy * 0.045, -0.35, 0.35) : Math.sin(this.phase * 2) * clamp(this.speed / 12, 0, 1) * 0.06;
    rig.root.rotation.set(pitch, fin(p.yaw, 0), this.bank);

    // 4-Beat Gallop + Spring-Wave Hair Physics (Forelock, 8 Mane Locks & 3-Joint Tail)
    const spNorm = clamp(this.speed / MOUNT_TUNE.gallopSpeed, 0, 1.3);
    const turnVel = clamp(yawDelta / Math.max(1e-3, dt), -4.5, 4.5);
    this.phase += (1.7 + spNorm * 9.5) * dt;
    const t = this.phase;
    const moveK = clamp(this.speed / 2.2, 0, 1);

    const bob = this.y > 0.05 ? 0 : Math.abs(Math.sin(t)) * 0.065 * moveK + Math.sin(t * 0.5) * 0.012;
    rig.body.position.y = 1.16 + bob;
    rig.neck.rotation.x = 0.52 + Math.sin(t - 0.5) * 0.12 * moveK + Math.sin(t * 0.35) * 0.025 * (1 - moveK) + (this.y > 0.05 ? -0.18 : 0);
    rig.head.rotation.x = 0.24 - Math.sin(t - 0.5) * 0.09 * moveK - (this.y > 0.05 ? -0.14 : 0);

    const phase4 = this._cinemaPhysicsOn();
    if (phase4) {
      // Phase 4 Cinema Grove: deterministic Verlet tail, 8-lock neck mane, and twin forelock simulation
      this._ensureVerletChains(rig);
      rig.root.updateMatrixWorld(true);
      const lifeWind = g?.world?.life;
      const px = fin(p.position.x), pz = fin(p.position.z);
      let wx = 0, wz = 0, wGust = 0;
      if (lifeWind?.on?.('wind')) {
        const w = lifeWind.wind?.at?.(px, pz, this._windRec);
        if (w && Number.isFinite(w.x + w.z)) {
          wx = w.x;
          wz = w.z;
          wGust = Number(w.k) || 0;
        }
      }
      const wg = g?.world?._gust;
      if (wg?.strength > 0.01) {
        const gx = px - wg.x, gz = pz - wg.z, gd = Math.hypot(gx, gz);
        if (gd < wg.radius) {
          const gk = (1 - gd / wg.radius) * wg.strength * 4.2;
          const il = gd > 1e-3 ? 1 / gd : 0;
          wx += gx * il * gk;
          wz += gz * il * gk;
        }
      }
      const yawNow = fin(p.yaw, 0), cy = Math.cos(yawNow), sy = Math.sin(yawNow);
      const whip = turnVel * 0.56 * (0.35 + spNorm);
      const breeze = Math.sin((g?.time ?? t) * 1.45) * 0.42 + Math.cos((g?.time ?? t) * 0.92) * 0.26;
      const updraft = -this.vy * 0.28 + Math.abs(Math.sin(t)) * 1.25 * moveK + (this.y > 0.08 ? 1.65 : 0) + 0.18 * Math.sin((g?.time ?? t) * 2.1);
      this._vWind.set(
        wx + cy * (breeze - whip) - vx * 0.72,
        updraft,
        wz - sy * (breeze - whip) - vz * 0.72
      );

      // 3-segment Verlet tail chain
      rig.body.getWorldQuaternion(this._qBody);
      rig.tail.getWorldPosition(this._vAnchor);
      this._tailChain.step(this._vAnchor, this._qBody, this._vWind, dt, {
        updraft: updraft + Math.sin(t * 2.2) * (0.35 + 0.55 * spNorm),
        stiffScale: 1 + spNorm * 0.25,
      });

      this._tailChain.solveSegmentAngles(0, this._qBody, this._ang);
      const t0x = clamp(this._ang.rx + 0.08 * spNorm, -0.35, 1.92);
      const t0z = clamp(this._ang.rz, -0.85, 0.85);
      rig.tail.rotation.order = 'YXZ';
      rig.tail.rotation.set(t0x, 0, t0z);
      this._qSeg.copy(this._qBody).multiply(this._qDelta.setFromEuler(this._eul.set(t0x, 0, t0z, 'YXZ')));

      if (rig.tailMid) {
        this._tailChain.solveSegmentAngles(1, this._qSeg, this._ang);
        const t1x = clamp(this._ang.rx + Math.sin(t * 1.4 - 0.6) * (0.04 + 0.12 * spNorm + 0.05 * wGust), -0.85, 1.15);
        const t1z = clamp(this._ang.rz, -0.85, 0.85);
        rig.tailMid.rotation.order = 'YXZ';
        rig.tailMid.rotation.set(t1x, 0, t1z);
        this._qSeg.multiply(this._qDelta.setFromEuler(this._eul.set(t1x, 0, t1z, 'YXZ')));

        if (rig.tailTip) {
          this._tailChain.solveSegmentAngles(2, this._qSeg, this._ang);
          const t2x = clamp(this._ang.rx + Math.sin(t * 1.6 - 1.3) * (0.06 + 0.16 * spNorm + 0.07 * wGust), -0.95, 1.25);
          const t2z = clamp(this._ang.rz, -0.95, 0.95);
          rig.tailTip.rotation.order = 'YXZ';
          rig.tailTip.rotation.set(t2x, 0, t2z);
        }
      }

      // 8 individual neck mane lock Verlet chains cascading poll -> withers
      if (Array.isArray(rig.maneLocks) && this._maneChains) {
        rig.neck.getWorldQuaternion(this._qNeck);
        for (let i = 0; i < rig.maneLocks.length; i++) {
          const L = rig.maneLocks[i], ch = this._maneChains[i];
          if (!ch) continue;
          L.pivot.getWorldPosition(this._vAnchor);
          this._qSeg.copy(this._qNeck).multiply(L.baseQuat);
          const waveX = Math.sin((g?.time ?? t) * 2.4 - i * 0.55) * (0.35 + 0.85 * spNorm + 0.55 * wGust);
          const waveZ = Math.cos((g?.time ?? t) * 1.9 - i * 0.42) * (0.25 + 0.45 * spNorm);
          this._v.set(this._vWind.x + waveX, this._vWind.y * 0.85, this._vWind.z + waveZ);
          ch.step(this._vAnchor, this._qSeg, this._v, dt);
          ch.solveSegmentAngles(0, this._qSeg, this._ang);
          const rx0 = this._ang.rx;
          const rz0 = this._ang.rz;
          ch.solveSegmentAngles(1, this._qSeg, this._ang);
          const rx = clamp(rx0 * 0.62 + this._ang.rx * 0.38, -0.85, 1.05);
          const rz = clamp(rz0 * 0.62 + this._ang.rz * 0.38, -0.85, 0.85);
          L.pivot.quaternion.copy(L.baseQuat).multiply(this._qDelta.setFromEuler(this._eul.set(rx, 0, rz, 'YXZ')));
        }
      }

      // Twin brow forelock Verlet chains
      if (Array.isArray(rig.forelock) && this._foreChains) {
        rig.head.getWorldQuaternion(this._qHead);
        for (let i = 0; i < rig.forelock.length; i++) {
          const fl = rig.forelock[i], ch = this._foreChains[i];
          if (!ch) continue;
          fl.pivot.getWorldPosition(this._vAnchor);
          this._qSeg.copy(this._qHead).multiply(fl.baseQuat);
          ch.step(this._vAnchor, this._qSeg, this._vWind, dt);
          ch.solveSegmentAngles(0, this._qSeg, this._ang);
          const rx = clamp(this._ang.rx, -0.65, 0.85);
          const rz = clamp(this._ang.rz, -0.65, 0.65);
          fl.pivot.quaternion.copy(fl.baseQuat).multiply(this._qDelta.setFromEuler(this._eul.set(rx, 0, rz, 'YXZ')));
        }
      }
    } else {
      // Classic open-loop sinusoidal cascade outside Cinema Grove / when Phase 4 Physics toggled OFF
      const tailLift = 0.16 + spNorm * 0.62 + (this.y > 0.08 ? 0.35 : 0);
      rig.tail.rotation.x = tailLift + Math.sin(t * 1.15) * (0.06 + 0.14 * moveK);
      rig.tail.rotation.y = Math.sin(t * 0.72) * 0.10 - turnVel * 0.05 * moveK;
      rig.tail.rotation.z = 0;
      if (rig.tailMid) {
        rig.tailMid.rotation.x = 0.08 + spNorm * 0.24 + Math.sin(t * 1.15 - 0.65) * (0.08 + 0.18 * moveK);
        rig.tailMid.rotation.z = Math.sin(t * 0.85 - 0.5) * 0.08 - turnVel * 0.06;
      }
      if (rig.tailTip) {
        rig.tailTip.rotation.x = 0.06 + spNorm * 0.22 + Math.sin(t * 1.15 - 1.35) * (0.10 + 0.22 * moveK);
        rig.tailTip.rotation.z = Math.sin(t * 0.85 - 1.1) * 0.12 - turnVel * 0.08;
      }

      // Individual neck mane locks rippling from poll -> withers with wind drag & lateral turn whip
      if (Array.isArray(rig.maneLocks)) {
        for (let i = 0; i < rig.maneLocks.length; i++) {
          const L = rig.maneLocks[i];
          const wave = Math.sin(t * 1.25 - i * 0.55);
          const breeze = 0.14 * spNorm + (this.y > 0.05 ? 0.22 : 0);
          L.pivot.rotation.x = L.baseRot.x + breeze + wave * (0.06 + 0.18 * spNorm);
          L.pivot.rotation.y = L.baseRot.y - turnVel * 0.045 + Math.cos(t * 0.9 - i * 0.4) * 0.06 * spNorm;
          L.pivot.rotation.z = L.baseRot.z + Math.sin(t * 1.1 - i * 0.5) * (0.05 + 0.14 * moveK) + (this.y > 0.05 ? 0.14 : 0);
        }
      }
      if (Array.isArray(rig.forelock)) {
        for (const fl of rig.forelock) {
          fl.pivot.rotation.x = fl.baseRot.x + Math.sin(t * 1.3 - fl.i * 0.5) * (0.05 + 0.14 * spNorm) + 0.12 * spNorm;
          fl.pivot.rotation.z = fl.baseRot.z + turnVel * 0.03 + Math.cos(t - fl.i) * 0.05 * spNorm;
        }
      }
    }

    // Anatomical 3-joint equine legs (Forelegs & Z-angled Hindlegs)
    const legList = [
      [rig.legs.FR, 0.0, false],
      [rig.legs.FL, 0.22 * Math.PI, false],
      [rig.legs.BR, Math.PI * 1.02, true],
      [rig.legs.BL, Math.PI * 1.24, true],
    ];
    for (const [leg, off, isBack] of legList) {
      if (this.y > 0.08) {
        // Rearing / soaring jump silhouette
        const jumpUp = clamp(this.vy / MOUNT_TUNE.jumpVel, -1, 1);
        leg.upper.rotation.x = isBack ? (0.48 - jumpUp * 0.16) : (-0.78 - jumpUp * 0.14);
        leg.lower.rotation.x = isBack ? (-0.32 + jumpUp * 0.18) : 1.05;
        if (leg.pastern) leg.pastern.rotation.x = isBack ? -0.25 : 0.42;
      } else {
        const ph = t + off;
        const swing = Math.sin(ph) * (0.14 + 0.62 * moveK);
        const fold = Math.max(0, -Math.cos(ph)) * (0.12 + 0.68 * moveK);
        const hockBase = isBack ? 0.16 : 0;
        const pastBase = isBack ? -0.42 : -0.34;
        leg.upper.rotation.x = swing;
        leg.lower.rotation.x = hockBase + (isBack ? -fold * 0.72 : fold);
        if (leg.pastern) {
          leg.pastern.rotation.x = pastBase + Math.sin(ph - 0.6) * 0.28 * moveK;
        }
      }
    }

    // Interactive Hoof Ripples & Splashes in any active water basin (walk, trot, gallop, turns)
    if (this.speed > 0.35 && this.y <= 0.08 && g?.water?.findBodyAt) {
      const px = fin(p.position.x), pz = fin(p.position.z);
      if (g.water.findBodyAt(px, pz, 1.02)) {
        this._waterHoofT = (this._waterHoofT ?? 0) - dt;
        if (this._waterHoofT <= 0) {
          const wSpNorm = clamp(this.speed / MOUNT_TUNE.gallopSpeed, 0, 1);
          this._waterHoofT = clamp(0.32 - wSpNorm * 0.23, 0.075, 0.32);
          const stepIdx = (this._waterHoofIdx = ((this._waterHoofIdx ?? 0) + 1) & 3);
          const isFront = stepIdx < 2;
          const sideSign = (stepIdx & 1) ? 0.25 : -0.25;
          const foreBack = isFront ? 0.58 : -0.62;
          const cy = Math.cos(fin(p.yaw, 0)), sy = Math.sin(fin(p.yaw, 0));
          const hx = px + sy * foreBack + cy * sideSign;
          const hz = pz + cy * foreBack - sy * sideSign;
          g.water.emitHoofContact(hx, hz, vx, vz, this.speed, this.speed >= 8.5);
        }
      }
    }

    // Gallop Hoof Sparks & Dust Trail
    if (this.speed > 2.2 && this.y <= 0.08) {
      this._hoofT -= dt;
      if (this._hoofT <= 0) {
        this._hoofT = clamp(0.18 - spNorm * 0.11, 0.055, 0.18);
        const side = (this._hoofStep++ & 1) ? 0.24 : -0.24;
        const cy = Math.cos(fin(p.yaw, 0)), sy = Math.sin(fin(p.yaw, 0));
        const hx = fin(p.position.x) - sy * 0.42 + cy * side;
        const hz = fin(p.position.z) - cy * 0.42 - sy * side;
        const fast = this.speed >= 9.0;
        p?._emit?.('player:mountStep', { x: hx, z: hz, speed: this.speed, gallop: fast });
        if (this._cinemaPhysicsOn()) {
          g?.world?.trail?.press?.(hx, hz, fast ? 1.65 : 1.25);
          if (fast) g?.world?.gust?.(hx, hz, 0.26, 3.6);
        }
        const add = g?.fx?.add;
        if (add?.spawn) {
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
    const mult = fin(p.progMod?.mountMult, 1) * (p?.isBuildcraftAllowed?.() ? fin(p?.buildMod?.mountDmgMult, 1) : 1);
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
