/**
 * Open-World Architectural Physics & Surface System (`src/world/architecture/archPhysics.js`).
 * Handles:
 *  - Oriented Bounding Box (OBB) solid walls with elevation `[minY, maxY]` awareness
 *    and open doorways/archways so players walk cleanly inside structures without wall clipping.
 *  - Walkable decks, staircases (linear Y ramps), and arched stone bridges (parabolic span Y)
 *    for smooth ground-height tracking across Hero, Spectral Warhorse, NPCs & Monsters.
 *  - Interior roof-hiding trigger OBBs so multi-storey roofs fade/hide cleanly upon entry.
 *  - Toggleable shortcut gates/portcullises synced to persistent Open World save flags.
 */

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function toLocal(px, pz, cx, cz, cos, sin) {
  const dx = px - cx;
  const dz = pz - cz;
  // Inverse rotateY(yaw): local = Ry(-yaw) * d
  return {
    lx: dx * cos - dz * sin,
    lz: dx * sin + dz * cos,
  };
}

function toWorldDelta(lx, lz, cos, sin) {
  return {
    dx: lx * cos + lz * sin,
    dz: -lx * sin + lz * cos,
  };
}

export class ArchitecturePhysics {
  constructor() {
    this.boxes = []; // Solid OBB walls / pillars / piers
    this.decks = []; // Walkable floors, ramps, stairs, arched bridges
    this.dynamicDecks = []; // Moving lift platforms synced every frame
    this.roofZones = []; // { cx, cz, hw, hd, cos, sin, meshes: [], active: true }
    this.gates = new Map(); // id -> { boxRef, opened, meshes: [] }
  }

  /** Register an oriented solid bounding box wall (`yaw` follows Three.js `rotateY(yaw)`). */
  addBox(cx, cz, hw, hd, yaw = 0, tag = 'wall', opts = {}) {
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const rec = {
      cx, cz, hw, hd, yaw, cos, sin, tag,
      minY: opts.minY ?? -2,
      maxY: opts.maxY ?? 24,
      enabled: opts.enabled !== false,
    };
    this.boxes.push(rec);
    return rec;
  }

  /** Register a toggleable shortcut gate barrier tied to `gateId`. */
  addGate(gateId, cx, cz, hw, hd, yaw = 0, opts = {}) {
    const boxRef = this.addBox(cx, cz, hw, hd, yaw, `gate:${gateId}`, {
      ...opts,
      enabled: !opts.opened,
    });
    const gate = { id: gateId, boxRef, opened: !!opts.opened, meshes: [] };
    this.gates.set(gateId, gate);
    return gate;
  }

  setGateOpened(gateId, opened = true) {
    const g = this.gates.get(gateId);
    if (!g) return false;
    g.opened = !!opened;
    if (g.boxRef) g.boxRef.enabled = !opened;
    for (const m of g.meshes) {
      if (m) m.visible = !opened;
    }
    return true;
  }

  /**
   * Register a walkable surface:
   * - flat floor: `y0 === y1`
   * - linear stair/ramp: `rampAxis: 'z' | 'x'` from `y0` at `-h` to `y1` at `+h`
   * - arched bridge: `archH > 0` lifts center along local `z` (`cos`-like parabolic crown)
   */
  addDeck(cx, cz, hw, hd, yaw = 0, opts = {}) {
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const deck = {
      cx, cz, hw, hd, yaw, cos, sin,
      y0: opts.y0 ?? 0,
      y1: opts.y1 ?? opts.y0 ?? 0,
      rampAxis: opts.rampAxis ?? 'z',
      archH: opts.archH ?? 0,
      margin: opts.margin ?? 0.25,
    };
    this.decks.push(deck);
    return deck;
  }

  /** Register a dynamic moving deck (e.g. Mechanical Lift platform) whose elevation updates live. */
  addDynamicDeck(cx, cz, hw, hd, yaw = 0, y = 0, margin = 0.3) {
    const d = {
      cx, cz, hw, hd, yaw,
      cos: Math.cos(yaw),
      sin: Math.sin(yaw),
      y,
      prevY: y,
      margin,
    };
    this.dynamicDecks.push(d);
    return d;
  }

  /** Register an interior OBB roof-hide trigger zone paired with one or more roof meshes. */
  addRoofZone(cx, cz, hw, hd, yaw = 0, meshes = []) {
    const zone = {
      cx, cz, hw, hd, yaw,
      cos: Math.cos(yaw),
      sin: Math.sin(yaw),
      meshes: Array.isArray(meshes) ? meshes : [meshes],
    };
    this.roofZones.push(zone);
    return zone;
  }

  /** Query highest valid walkable deck elevation under `(x, z)` reachable from `curY`. */
  groundHeightAt(x, z, curY = 0) {
    let best = 0;
    const stepCap = curY + 1.45;
    for (let i = 0; i < this.decks.length; i++) {
      const d = this.decks[i];
      if (Math.abs(x - d.cx) > d.hw + d.hd + 1 || Math.abs(z - d.cz) > d.hw + d.hd + 1) continue;
      const { lx, lz } = toLocal(x, z, d.cx, d.cz, d.cos, d.sin);
      if (Math.abs(lx) > d.hw + d.margin || Math.abs(lz) > d.hd + d.margin) continue;
      let y = d.y0;
      if (d.archH > 0) {
        const u = clamp(lz / Math.max(0.1, d.hd), -1, 1);
        y = d.y0 + d.archH * (1 - u * u);
      } else if (d.y0 !== d.y1) {
        const half = d.rampAxis === 'x' ? d.hw : d.hd;
        const coord = d.rampAxis === 'x' ? lx : lz;
        const t = clamp((coord + half) / Math.max(0.05, half * 2), 0, 1);
        y = d.y0 + (d.y1 - d.y0) * t;
      }
      if (y <= stepCap && y > best) best = y;
    }
    for (let i = 0; i < this.dynamicDecks.length; i++) {
      const d = this.dynamicDecks[i];
      if (Math.abs(x - d.cx) > d.hw + d.hd + 1 || Math.abs(z - d.cz) > d.hw + d.hd + 1) continue;
      const { lx, lz } = toLocal(x, z, d.cx, d.cz, d.cos, d.sin);
      if (Math.abs(lx) > d.hw + d.margin || Math.abs(lz) > d.hd + d.margin) continue;
      if (d.y <= stepCap && d.y > best) best = d.y;
    }
    return best;
  }

  /** Push circle `(pos.x, pos.z, radius)` out of intersecting active OBB walls at `pos.y`. */
  resolve(pos, radius = 0.45) {
    if (!pos) return false;
    const y = Number.isFinite(pos.y) ? pos.y : 0;
    let hit = false;
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (!b.enabled) continue;
      if (y + 1.25 < b.minY || y > b.maxY) continue;
      // Fast coarse AABB reject
      const bound = b.hw + b.hd + radius + 0.5;
      if (Math.abs(pos.x - b.cx) > bound || Math.abs(pos.z - b.cz) > bound) continue;

      const { lx, lz } = toLocal(pos.x, pos.z, b.cx, b.cz, b.cos, b.sin);
      const cx = clamp(lx, -b.hw, b.hw);
      const cz = clamp(lz, -b.hd, b.hd);
      let dlx = lx - cx;
      let dlz = lz - cz;
      const d2 = dlx * dlx + dlz * dlz;
      if (d2 >= radius * radius) continue;

      let pushLx = lx;
      let pushLz = lz;
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const need = radius - d;
        pushLx += (dlx / d) * need;
        pushLz += (dlz / d) * need;
      } else {
        // Center fell inside OBB — push out toward nearest face
        const penX = b.hw - Math.abs(lx);
        const penZ = b.hd - Math.abs(lz);
        if (penX < penZ) pushLx = (lx >= 0 ? 1 : -1) * (b.hw + radius);
        else pushLz = (lz >= 0 ? 1 : -1) * (b.hd + radius);
      }
      const wd = toWorldDelta(pushLx, pushLz, b.cos, b.sin);
      pos.x = b.cx + wd.dx;
      pos.z = b.cz + wd.dz;
      hit = true;
    }
    return hit;
  }

  /** Hide roofs cleanly whenever the player enters an interior OBB zone OR the camera sightline clips it, and restore outside. */
  updateRoofVisibility(px, pz, camX = null, camZ = null) {
    const hasCam = Number.isFinite(camX) && Number.isFinite(camZ);
    const ptIn = (z, x, y, pad = 0) => {
      if (Math.abs(x - z.cx) > z.hw + z.hd + pad || Math.abs(y - z.cz) > z.hw + z.hd + pad) return false;
      const { lx, lz } = toLocal(x, y, z.cx, z.cz, z.cos, z.sin);
      return Math.abs(lx) <= z.hw + pad && Math.abs(lz) <= z.hd + pad;
    };
    const midX = hasCam ? (px + camX) * 0.5 : px;
    const midZ = hasCam ? (pz + camZ) * 0.5 : pz;
    for (let i = 0; i < this.roofZones.length; i++) {
      const z = this.roofZones[i];
      const inside = ptIn(z, px, pz, 0)
        || (hasCam && (ptIn(z, camX, camZ, 2.4) || ptIn(z, midX, midZ, 1.4)));
      for (let j = 0; j < z.meshes.length; j++) {
        const m = z.meshes[j];
        if (m) m.visible = !inside;
      }
    }
  }
}
