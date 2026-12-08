/**
 * Open-World Animated Architecture & Interactive Mechanism Runtime (`src/world/architecture/archAnimated.js`).
 * Drives lightweight per-frame animations for Waterwheels, Astronomical Rings, Broken Clockwork,
 * Hinged Treasure Chests, Attuned Waystones, Bobbing Harbor Boats, and Vertical Steampunk Lifts
 * synced tightly with `ArchitecturePhysics.dynamicDecks` & Player/Mount traversal.
 */

export class OpenWorldAnimator {
  constructor(physics) {
    this.physics = physics;
    this.items = []; // { id, kind, group, baseX, baseY, baseZ, extra... }
    this.customUpdaters = [];
    this.lifts = new Map(); // liftId -> { id, group, gearGroups, deck, lowY, highY, currentY, targetUp }
    this.chests = new Map(); // chestId -> { group, opened, lidAngle }
    this.waystones = new Map(); // id -> { groups, attuned }
    this.time = 0;
  }

  register(spec, group) {
    if (!spec || !group) return;
    group.rotation.order = 'YXZ';
    group.position.set(spec.x, spec.y, spec.z);
    group.rotation.y = spec.yaw ?? 0;

    if (spec.kind === 'chestLid') {
      this.chests.set(spec.id, { group, opened: false, lidAngle: 0 });
    } else if (spec.kind === 'liftPlatform') {
      const lowY = spec.lowY ?? spec.y ?? 0;
      const highY = spec.highY ?? (lowY + 5.8);
      const deck = spec.deck ?? null;
      this.lifts.set(spec.id, {
        id: spec.id,
        group,
        gearGroups: [],
        deck,
        lowY,
        highY,
        currentY: lowY,
        targetUp: false,
      });
    } else if (spec.kind === 'liftGear') {
      const lift = this.lifts.get(spec.liftId);
      if (lift) lift.gearGroups.push(group);
    } else if (spec.kind === 'waystoneHalo' || spec.kind === 'runeHalo') {
      const list = this.waystones.get(spec.id) ?? [];
      list.push(group);
      this.waystones.set(spec.id, list);
    }

    this.items.push({
      ...spec,
      group,
      baseX: spec.x,
      baseY: spec.y,
      baseZ: spec.z,
      baseYaw: spec.yaw ?? 0,
    });
  }

  setChestOpened(chestId, opened = true) {
    const c = this.chests.get(chestId);
    if (!c) return false;
    c.opened = !!opened;
    if (opened && c.lidAngle === 0) c.lidAngle = -0.05;
    return true;
  }

  setLiftState(liftId, targetUp) {
    const l = this.lifts.get(liftId);
    if (!l) return false;
    l.targetUp = !!targetUp;
    return l.targetUp;
  }

  toggleLift(liftId) {
    const l = this.lifts.get(liftId);
    if (!l) return null;
    l.targetUp = !l.targetUp;
    return l.targetUp;
  }

  setWaystoneAttuned(id, attuned = true) {
    const list = this.waystones.get(id);
    if (!list) return false;
    for (const g of list) {
      g.userData.attuned = !!attuned;
    }
    return true;
  }

  update(dt, px = 0, pz = 0, player = null) {
    if (!(dt > 0)) return;
    this.time += dt;
    const t = this.time;

    // 1. Update Hinged Treasure Chest Lids
    for (const [, c] of this.chests) {
      const want = c.opened ? -1.42 : 0;
      if (Math.abs(c.lidAngle - want) > 0.002) {
        c.lidAngle += (want - c.lidAngle) * Math.min(1, dt * 8.5);
        c.group.rotation.x = c.lidAngle;
      }
    }

    // 2. Update Mechanical Lifts & Sync Standing Rider Elevation cleanly
    for (const [, l] of this.lifts) {
      const wantY = l.targetUp ? l.highY : l.lowY;
      const diff = wantY - l.currentY;
      if (Math.abs(diff) > 0.004) {
        const step = Math.sign(diff) * Math.min(Math.abs(diff), 2.6 * dt);
        const prevY = l.currentY;
        l.currentY += step;
        l.group.position.y = l.currentY;
        if (l.deck) {
          l.deck.prevY = prevY;
          l.deck.y = l.currentY;
        }
        for (const gg of l.gearGroups) {
          gg.rotation.z += step * 1.4;
        }
        // Carry player seamlessly if standing on this lift deck
        if (player?.position && l.deck) {
          const onX = Math.abs(player.position.x - l.deck.cx) <= l.deck.hw + 0.5;
          const onZ = Math.abs(player.position.z - l.deck.cz) <= l.deck.hd + 0.5;
          if (onX && onZ && Math.abs((player._groundY ?? player.position.y) - prevY) <= 0.9) {
            player._groundY = l.currentY;
            player.position.y = l.currentY + (player.mounted ? (player.mount?.y ?? 0) : 0);
          }
        }
      }
    }

    // 3. Distance-Culled Ambient Architectural Motion (Waterwheels, Clock Gears, Astral Rings, Boats)
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (!it.group.visible) continue;
      if (Math.abs(px - it.baseX) > 235 || Math.abs(pz - it.baseZ) > 235) continue;

      if (it.kind === 'waterwheel') {
        it.group.rotation.z = -(t * (it.speed ?? 0.85));
      } else if (it.kind === 'gear') {
        it.group.rotation.z = t * (it.speed ?? 0.55);
      } else if (it.kind === 'astralRing') {
        it.group.rotation.y = it.baseYaw + t * (it.speed ?? 0.42);
        it.group.rotation.x = Math.sin(t * 0.7 + (it.phase ?? 0)) * (it.tilt ?? 0.24);
      } else if (it.kind === 'waystoneHalo' || it.kind === 'runeHalo') {
        const fast = it.group.userData.attuned ? 1.85 : 0.45;
        it.group.rotation.y = it.baseYaw + t * fast;
        it.group.position.y = it.baseY + Math.sin(t * 1.9 + (it.phase ?? 0)) * 0.14;
      } else if (it.kind === 'boatBob') {
        it.group.position.y = it.baseY + Math.sin(t * 1.4 + (it.phase ?? 0)) * 0.08;
        it.group.rotation.z = Math.sin(t * 1.1 + (it.phase ?? 0)) * 0.035;
        it.group.rotation.x = Math.cos(t * 0.95 + (it.phase ?? 0)) * 0.025;
      } else if (it.kind === 'clothBanner') {
        const w = player?.game?.world?.life?.wind ?? null;
        const wx = Number.isFinite(w?.gx) ? w.gx : 0.7;
        const wz = Number.isFinite(w?.gz) ? w.gz : 0.3;
        const wStr = Number.isFinite(w?.strength) ? w.strength : 0.45;
        const wGust = Number.isFinite(w?.gust) ? w.gust : 0;
        const windAmp = Math.max(0.08, Math.min(0.62, (wStr + wGust * 0.65) * (it.amp ?? 0.24)));
        const cy = Math.cos(it.baseYaw), sy = Math.sin(it.baseYaw);
        const localSide = wx * cy - wz * sy;
        const localFwd = wx * sy + wz * cy;
        const flutter = Math.sin(t * (3.6 + wStr * 4.5) + (it.phase ?? 0)) * windAmp
          + Math.sin(t * 8.2 + (it.phase ?? 0) * 1.7) * (windAmp * 0.28);
        it.group.rotation.x = Math.max(-0.55, Math.min(0.55, 0.06 + localFwd * windAmp * 0.75 + flutter * 0.65));
        it.group.rotation.z = Math.max(-0.42, Math.min(0.42, -localSide * windAmp * 0.55 + Math.cos(t * 4.2 + (it.phase ?? 0)) * windAmp * 0.35));
        it.group.rotation.y = it.baseYaw + Math.sin(t * 2.4 + (it.phase ?? 0)) * windAmp * 0.18;
      }
    }

    // 4. Custom Spawned Asset Animations (Sandbox/Creator Waterfalls, Mist, Falling 'o' Droplets)
    for (let i = 0; i < this.customUpdaters.length; i++) {
      try {
        this.customUpdaters[i]?.(dt, t);
      } catch { /* keep frame clean */ }
    }
  }
}
