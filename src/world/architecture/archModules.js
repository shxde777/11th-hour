import * as THREE from 'three';
import { range } from '../../core/rng.js';
import { TAU } from '../../core/math.js';
import { prep, mul } from '../forest.js';
import { MAT_FN } from './archMaterials.js';

/**
 * Modular 3D Architectural Component Library (`src/world/architecture/archModules.js`).
 * Every builder operates cleanly in a structure's local space `(lx, ly, lz)` (where `+Z` faces forward),
 * transforms into world `(wx, wy, wz, yaw)`, encodes material-specific ASCII geometry attributes into
 * separated `ext` / `roof` / `glow` / `slab` buckets, and automatically emits oriented OBB wall
 * colliders + walkable ramps/decks + interior roof-hide triggers into `physics`.
 */

function makeBox(w, h, d, lx, ly, lz, rx = 0, ry = 0, rz = 0) {
  const g = prep(new THREE.BoxGeometry(w, h, d));
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  g.translate(lx, ly, lz);
  return g;
}

function makeCyl(rb, rt, h, segs, lx, ly, lz, rx = 0, ry = 0, rz = 0) {
  const g = prep(new THREE.CylinderGeometry(rt, rb, h, segs, 1));
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  g.translate(lx, ly, lz);
  return g;
}

function makeCone(r, h, segs, lx, ly, lz, rx = 0, ry = 0, rz = 0) {
  const g = prep(new THREE.ConeGeometry(r, h, segs, 1));
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  g.translate(lx, ly, lz);
  return g;
}

function makeTorus(r, tube, rs, ts, lx, ly, lz, rx = 0, ry = 0, rz = 0) {
  const g = prep(new THREE.TorusGeometry(r, tube, rs, ts));
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  g.translate(lx, ly, lz);
  return g;
}

export function makeRoofSplit(out) {
  const roofBucket = [];
  return { wrapped: { ...out, roofGeos: roofBucket }, roofBucket };
}

export function registerRoofZone(out, roofGeos, cx, cz, hw, hd, yaw, scale = 1) {
  if (!out?.physics || !roofGeos?.length) return;
  out.roofBatches ??= [];
  out.roofBatches.push({ cx, cz, hw: hw * scale, hd: hd * scale, yaw, geos: roofGeos });
}

export class StructBuilder {
  /**
   * @param {Function} rng Deterministic PRNG stream
   * @param {object} pal Region palette from `ARCH_PALETTES`
   * @param {{ stoneGeos:Array, woodGeos?:Array, glowGeos?:Array, roofGeos?:Array, slabGeos?:Array, bare?:Array, colliders?:object, physics?:object, interactables?:Array }} out
   * @param {{ x:number, y?:number, z:number, yaw?:number, scale?:number, regionId?:string }} pose
   */
  constructor(rng, pal, out, pose) {
    this.rng = rng;
    this.pal = pal;
    this.out = out;
    this.x = pose.x;
    this.y = pose.y ?? 0;
    this.z = pose.z;
    this.yaw = pose.yaw ?? 0;
    this.scale = pose.scale ?? 1;
    this.regionId = pose.regionId ?? 'wilds';
    this._cos = Math.cos(this.yaw);
    this._sin = Math.sin(this.yaw);
    this._animGroup = null;
  }

  /** Begin emitting local-pivot geometry directly into an animated runtime group (`kind`: waterwheel | gear | astralRing | boatBob | chestLid | liftPlatform | liftGear | waystoneHalo). */
  beginAnimGroup(id, kind, lx, ly, lz, localYaw = 0, extra = {}) {
    const [wx, wy, wz] = this.toWorld(lx, ly, lz);
    this._animGroup = {
      id,
      kind,
      x: wx,
      y: wy,
      z: wz,
      yaw: this.yaw + localYaw,
      scale: this.scale,
      geos: [],
      ...extra,
    };
    return this._animGroup;
  }

  endAnimGroup() {
    if (this._animGroup) {
      if (this._animGroup.geos.length && this.out.animBatches) {
        this.out.animBatches.push(this._animGroup);
      }
      this._animGroup = null;
    }
  }

  /** Transform local point `(lx, ly, lz)` to world `[wx, wy, wz]` honoring `scale` & `yaw`. */
  toWorld(lx, ly = 0, lz = 0) {
    const s = this.scale;
    const sx = lx * s, sy = ly * s, sz = lz * s;
    return [
      this.x + sx * this._cos + sz * this._sin,
      this.y + sy,
      this.z - sx * this._sin + sz * this._cos,
    ];
  }

  _emit(geo, encodeFn, bucket = 'ext') {
    const s = this.scale;
    if (this._animGroup) {
      if (s !== 1) geo.scale(s, s, s);
      encodeFn(geo);
      this._animGroup.geos.push(geo);
      return geo;
    }
    if (s !== 1) geo.scale(s, s, s);
    if (this.yaw) geo.rotateY(this.yaw);
    geo.translate(this.x, this.y, this.z);
    encodeFn(geo);
    if (bucket === 'roof' && this.out.roofGeos) {
      this.out.roofGeos.push(geo);
    } else if (bucket === 'glow') {
      (this.out.glowGeos ?? this.out.stoneGeos).push(geo);
    } else if (bucket === 'slab') {
      (this.out.slabGeos ?? this.out.stoneGeos).push(geo);
    } else if (bucket === 'wood') {
      (this.out.woodGeos ?? this.out.stoneGeos).push(geo);
    } else {
      this.out.stoneGeos.push(geo);
    }
    return geo;
  }

  box(w, h, d, lx, ly, lz, encodeFn, opts = {}) {
    return this._emit(
      makeBox(w, h, d, lx, ly, lz, opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0),
      encodeFn,
      opts.bucket ?? 'ext',
    );
  }

  cyl(rb, rt, h, segs, lx, ly, lz, encodeFn, opts = {}) {
    return this._emit(
      makeCyl(rb, rt, h, segs, lx, ly, lz, opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0),
      encodeFn,
      opts.bucket ?? 'ext',
    );
  }

  cone(r, h, segs, lx, ly, lz, encodeFn, opts = {}) {
    return this._emit(
      makeCone(r, h, segs, lx, ly, lz, opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0),
      encodeFn,
      opts.bucket ?? 'ext',
    );
  }

  torus(r, tube, rs, ts, lx, ly, lz, encodeFn, opts = {}) {
    return this._emit(
      makeTorus(r, tube, rs, ts, lx, ly, lz, opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0),
      encodeFn,
      opts.bucket ?? 'ext',
    );
  }

  /** Register a solid OBB wall collider in local building coordinates (`hw = w*0.5`, `hd = d*0.5`). */
  wallCol(lx, lz, hw, hd, localYaw = 0, tag = 'wall', opts = {}) {
    const s = this.scale;
    const [wx, wy, wz] = this.toWorld(lx, 0, lz);
    const totalYaw = this.yaw + localYaw;
    const minY = wy + (opts.minY ?? -0.5) * s;
    const maxY = wy + (opts.maxY ?? 18) * s;
    if (this.out.physics) {
      return this.out.physics.addBox(wx, wz, hw * s, hd * s, totalYaw, tag, { minY, maxY, enabled: opts.enabled });
    }
    this.out.colliders?.add?.(wx, wz, Math.max(hw, hd) * s * 0.85, tag);
    return null;
  }

  /** Register a toggleable gate collider & track its 3D mesh group. */
  gateCol(gateId, lx, lz, hw, hd, opened = false, localYaw = 0) {
    const s = this.scale;
    const [wx, wy, wz] = this.toWorld(lx, 0, lz);
    if (this.out.physics) {
      return this.out.physics.addGate(gateId, wx, wz, hw * s, hd * s, this.yaw + localYaw, { minY: wy - 0.5, maxY: wy + 8 * s, opened });
    }
    return null;
  }

  /** Register a walkable deck or ramp (`rampAxis: 'z' | 'x'`, `y0` at `-half` -> `y1` at `+half`). */
  deck(lx, lz, hw, hd, y0 = 0, y1 = y0, opts = {}) {
    const s = this.scale;
    const [wx, wy, wz] = this.toWorld(lx, 0, lz);
    const yaw = this.yaw + (opts.localYaw ?? 0);
    if (this.out.physics) {
      return this.out.physics.addDeck(wx, wz, hw * s, hd * s, yaw, {
        y0: wy + y0 * s,
        y1: wy + y1 * s,
        rampAxis: opts.rampAxis ?? 'z',
        archH: (opts.archH ?? 0) * s,
        margin: (opts.margin ?? 0.25) * s,
      });
    }
    return null;
  }

  /** Clear grass beneath structure footprint. */
  clearGrass(lx = 0, lz = 0, r = 8) {
    const [wx, , wz] = this.toWorld(lx, 0, lz);
    this.out.bare?.push?.({ x: wx, z: wz, r: r * this.scale });
  }

  /** Register an interactive gameplay anchor (`chest`, `lore`, `gateLever`, `anvil`, `shrine`). */
  interactable(rec) {
    if (!this.out.interactables) return null;
    const [wx, wy, wz] = this.toWorld(rec.lx ?? 0, rec.ly ?? 0, rec.lz ?? 0);
    const entry = {
      ...rec,
      x: wx,
      y: wy,
      z: wz,
      regionId: rec.regionId ?? this.regionId,
    };
    this.out.interactables.push(entry);
    return entry;
  }

  /** Register a low-priority point light source culled automatically by LightPool around player focus. */
  light(lx, ly, lz, color = [1.0, 0.62, 0.24], intensity = 1.6, radius = 9.0, flicker = 0.16) {
    if (!this.out.lightSpecs) return null;
    const [wx, wy, wz] = this.toWorld(lx, ly, lz);
    const rec = { x: wx, y: wy, z: wz, color, intensity, radius, flicker };
    this.out.lightSpecs.push(rec);
    return rec;
  }

  /** Register a strikeable Barracks combat Training Dummy target. */
  dummy(id, lx, ly, lz, localYaw = 0, label = 'Training Dummy') {
    if (!this.out.dummies) return null;
    const [wx, wy, wz] = this.toWorld(lx, ly, lz);
    const rec = { id, x: wx, y: wy, z: wz, yaw: this.yaw + localYaw, label };
    this.out.dummies.push(rec);
    return rec;
  }

  /** Curved helical Spiral Staircase (`startAng -> startAng + sweepAng`) with walkable wedge decks. */
  spiralStair(lx, lz, innerR, outerR, y0, y1, startAng, sweepAng, steps = 12, { rail = true } = {}) {
    const pal = this.pal;
    const stone = MAT_FN.stoneAshlar(pal.stone, { moss: pal.moss * 0.25 });
    const brass = MAT_FN.metalTrim(pal.metal);
    const midR = (innerR + outerR) * 0.5;
    const spanW = outerR - innerR;
    const stepH = (y1 - y0) / steps;
    const dAng = sweepAng / steps;
    const arcLen = Math.abs(dAng) * midR;
    for (let i = 0; i < steps; i++) {
      const a0 = startAng + i * dAng;
      const a1 = a0 + dAng;
      const aM = (a0 + a1) * 0.5;
      const sy = y0 + (i + 0.5) * stepH;
      const sx = lx + Math.cos(aM) * midR;
      const sz = lz + Math.sin(aM) * midR;
      this.box(spanW, Math.max(0.28, Math.abs(stepH) + 0.14), arcLen * 1.18, sx, sy, sz, stone, { ry: -aM });
      this.deck(sx, sz, spanW * 0.52, arcLen * 0.65, y0 + i * stepH, y0 + (i + 1) * stepH, {
        localYaw: -aM,
        rampAxis: 'z',
        margin: 0.38,
      });
      if (rail) {
        const rx = lx + Math.cos(aM) * (outerR + 0.12);
        const rz = lz + Math.sin(aM) * (outerR + 0.12);
        this.cyl(0.08, 0.08, 0.95, 6, rx, sy + 0.55, rz, brass);
      }
    }
    this.cyl(innerR, innerR + 0.22, Math.abs(y1 - y0) + 1.2, 8, lx, (y0 + y1) * 0.5, lz, stone);
    this.wallCol(lx, lz, innerR + 0.2, innerR + 0.2, 0, 'spiral_core');
  }

  // ---------------------------------------------------------------- Reusable Architectural Sub-Assemblies

  /** Carved Stone Staircase with stepped risers, flanking stone balustrades & matching walkable physics ramp. */
  stairRun(lx, lz, w, d, y0, y1, steps = 8, localYaw = 0, { carpet = false, braziers = false } = {}) {
    const pal = this.pal;
    const stone = MAT_FN.stoneAshlar(pal.stone, { moss: pal.moss * 0.5 });
    const trim = MAT_FN.stoneAshlar(mul(pal.stone, 1.15), { moss: 0 });
    const cos = Math.cos(localYaw), sin = Math.sin(localYaw);
    const placeLocal = (px, pz) => [lx + px * cos + pz * sin, lz - px * sin + pz * cos];

    const rise = y1 - y0;
    const stepD = d / steps;
    const stepH = rise / steps;
    for (let i = 0; i < steps; i++) {
      // Stair climbs from outer front (+d/2, height y0) up to inner podium (-d/2, height y1)
      const sz = d * 0.5 - (i + 0.5) * stepD;
      const sh = Math.max(0.18, y0 + (i + 1) * stepH);
      const [rx, rz] = placeLocal(0, sz);
      this.box(w, sh, stepD + 0.08, rx, sh * 0.5, rz, stone, { ry: localYaw, bucket: 'slab' });
      if (carpet) {
        this.box(w * 0.42, 0.05, stepD + 0.06, rx, sh + 0.02, rz, MAT_FN.fabricBanner(pal.accent), { ry: localYaw, bucket: 'ext' });
      }
    }
    // Side balustrades & newel plinths
    const avgY = (y0 + y1) * 0.5;
    const slope = Math.atan2(rise, d);
    const railLen = Math.hypot(d, rise);
    for (const sx of [-1, 1]) {
      const sideX = sx * (w * 0.5 + 0.28);
      const [bx, bz] = placeLocal(sideX, 0);
      this.box(0.46, 0.85, railLen, bx, avgY + 0.45, bz, trim, { ry: localYaw, rx: slope });
      const [nx0, nz0] = placeLocal(sideX, d * 0.5);
      const [nx1, nz1] = placeLocal(sideX, -d * 0.5);
      this.box(0.68, Math.max(0.8, y0 + 1.1), 0.68, nx0, (y0 + 1.1) * 0.5, nz0, trim, { ry: localYaw });
      this.box(0.68, Math.max(0.8, y1 + 1.1), 0.68, nx1, (y1 + 1.1) * 0.5, nz1, trim, { ry: localYaw });
      if (braziers) {
        this.brazier(nx0, y0 + 1.1, nz0, 0.72);
        this.brazier(nx1, y1 + 1.1, nz1, 0.72);
      }
      this.wallCol(bx, bz, 0.34, d * 0.5, localYaw, 'balustrade', { minY: 0, maxY: Math.max(y0, y1) + 2 });
    }
    this.deck(lx, lz, w * 0.5, d * 0.5, y1, y0, { localYaw, rampAxis: 'z', margin: 0.35 });
  }

  /** Lit Stone Brazier Bowl with Iron Stand & Glowing Ember Flame Cluster. */
  brazier(lx, ly, lz, s = 1.0) {
    const pal = this.pal;
    this.cyl(0.28 * s, 0.42 * s, 0.36 * s, 6, lx, ly + 0.18 * s, lz, MAT_FN.metalTrim(pal.metal));
    this.cyl(0.46 * s, 0.26 * s, 0.26 * s, 6, lx, ly + 0.46 * s, lz, MAT_FN.stoneAshlar(pal.stoneDark));
    this.cone(0.32 * s, 0.58 * s, 5, lx, ly + 0.78 * s, lz, MAT_FN.crystalGlass(pal.glow, { k: 1.28 }), { bucket: 'glow' });
  }

  /** Hanging Wrought-Iron Wall or Post Lantern. */
  lantern(lx, ly, lz, s = 1.0, bracketDirX = 0) {
    const pal = this.pal;
    if (bracketDirX) {
      this.box(0.55 * s, 0.08 * s, 0.08 * s, lx - bracketDirX * 0.25 * s, ly + 0.26 * s, lz, MAT_FN.metalTrim(pal.metal));
    }
    this.box(0.24 * s, 0.07 * s, 0.24 * s, lx, ly + 0.22 * s, lz, MAT_FN.metalTrim(pal.metal));
    this.box(0.20 * s, 0.30 * s, 0.20 * s, lx, ly, lz, MAT_FN.crystalGlass(pal.glow, { k: 1.35 }), { bucket: 'glow' });
    this.box(0.24 * s, 0.07 * s, 0.24 * s, lx, ly - 0.18 * s, lz, MAT_FN.metalTrim(pal.metal));
  }

  /** Hanging Tattered Heraldic Banner with Gold Rod & Finials. */
  banner(lx, ly, lz, w = 0.9, h = 2.6, localYaw = 0, { col = null } = {}) {
    const pal = this.pal;
    const bCol = col ?? pal.accent;
    this.cyl(0.04, 0.04, w + 0.28, 6, lx, ly + h * 0.5, lz, MAT_FN.metalTrim(pal.metal), { rz: Math.PI * 0.5, ry: localYaw });
    this.box(w, h, 0.07, lx, ly, lz, MAT_FN.fabricBanner(bCol), { ry: localYaw });
    // Center emblem strip
    this.box(w * 0.26, h * 0.52, 0.09, lx, ly + h * 0.06, lz, MAT_FN.metalTrim(pal.metal), { ry: localYaw });
  }

  /**
   * True 3D Pointed Gothic Archway with Clustered Colonnettes, Angled Voussoirs,
   * Optional Raised Spiked Portcullis, & Optional Open / Ajar Timber Doors.
   */
  gothicPortal(lx, ly, lz, w, h, depth, localYaw = 0, {
    col = null,
    portcullis = false,
    doors = 'open', // 'open' | 'ajar' | 'closed' | 'none'
    roseAbove = false,
    gateId = null,
    bucket = 'ext',
  } = {}) {
    const pal = this.pal;
    const st = col ?? pal.stone;
    const stone = MAT_FN.stoneAshlar(st, { moss: pal.moss * 0.4 });
    const trim = MAT_FN.stoneAshlar(mul(st, 1.16));
    const cos = Math.cos(localYaw), sin = Math.sin(localYaw);
    const toL = (px, pz) => [lx + px * cos + pz * sin, lz - px * sin + pz * cos];

    const halfW = w * 0.5;
    const springY = ly + h * 0.62;
    const archH = h * 0.38;

    // Clustered Side Colonnette Piers
    for (const sx of [-1, 1]) {
      const [px, pz] = toL(sx * (halfW + 0.22), 0);
      this.box(0.56, springY - ly + 0.2, depth + 0.26, px, ly + (springY - ly) * 0.5, pz, stone, { ry: localYaw });
      this.box(0.76, 0.34, depth + 0.42, px, ly + 0.17, pz, trim, { ry: localYaw });
      this.box(0.76, 0.28, depth + 0.42, px, springY + 0.12, pz, trim, { ry: localYaw, bucket });
      const [c1x, c1z] = toL(sx * (halfW - 0.06), depth * 0.46);
      this.cyl(0.14, 0.14, springY - ly, 6, c1x, ly + (springY - ly) * 0.5, c1z, trim);
    }

    // Two-Curve Pointed Gothic Arch Voussoir Segments + Molded Hood
    const segs = 5;
    for (const sx of [-1, 1]) {
      for (let i = 0; i < segs; i++) {
        const t = (i + 0.5) / segs;
        const px = sx * halfW * (1 - t * 0.96);
        const py = springY + archH * Math.sin(t * Math.PI * 0.52);
        const ang = sx * (0.28 + t * 0.95);
        const [vx, vz] = toL(px, 0);
        this.box(0.46, Math.max(0.52, (halfW / segs) * 1.6), depth + 0.24, vx, py, vz, trim, { ry: localYaw, rz: ang, bucket });
      }
    }
    // Keystone Peak
    this.box(0.48, 0.62, depth + 0.36, lx, ly + h + 0.05, lz, trim, { ry: localYaw, bucket });

    if (roseAbove) {
      const [rx, rz] = toL(0, depth * 0.42);
      this.roseWheel(rx, ly + h + 1.35, rz, Math.min(1.5, w * 0.36), localYaw, { clockHands: false, glow: true });
    }

    // Raised Iron Spiked Portcullis Teeth
    if (portcullis) {
      const iron = MAT_FN.metalTrim(pal.metal);
      const barY = ly + h * 0.68;
      const barH = h * 0.34;
      const cols = Math.max(4, Math.round(w / 0.48));
      for (let i = 0; i <= cols; i++) {
        const bxL = -halfW + 0.22 + (i / cols) * (w - 0.44);
        const [vx, vz] = toL(bxL, 0);
        this.box(0.08, barH, 0.08, vx, barY, vz, iron, { ry: localYaw });
        this.cone(0.08, 0.24, 4, vx, barY - barH * 0.5 - 0.1, vz, iron, { rx: Math.PI });
      }
      for (let r = 0; r < 3; r++) {
        this.box(w - 0.28, 0.08, 0.09, lx, barY - barH * 0.3 + r * (barH * 0.32), lz, iron, { ry: localYaw });
      }
    }

    // Timber Studded Double Doors (Open swung back, ajar, or locked gate)
    if (doors !== 'none') {
      const doorMat = MAT_FN.woodPlank(pal.wood, { rotGrain: true });
      const ironMat = MAT_FN.metalTrim(pal.metal);
      const leafW = halfW * 0.94;
      const doorH = (springY - ly) * 1.06;
      const swing = doors === 'open' ? 1.28 : doors === 'ajar' ? 0.62 : 0;
      const gateRef = gateId ? this.gateCol(gateId, lx, lz, halfW * 0.95, 0.35, false, localYaw) : null;
      const gateGeos = gateId && this.out.gateBatches ? [] : null;
      for (const sx of [-1, 1]) {
        const pivotX = sx * (halfW - 0.04);
        const lxOff = pivotX - sx * leafW * 0.5 * Math.cos(swing);
        const lzOff = -depth * 0.25 - Math.abs(Math.sin(swing)) * leafW * 0.5;
        const [wx, wz] = toL(lxOff, lzOff);
        if (gateGeos) {
          const pushGatePart = (wP, hP, dP, pyOff, matFn) => {
            const g = makeBox(wP, hP, dP, wx, ly + pyOff, wz, 0, localYaw + sx * -swing, 0);
            if (this.scale !== 1) g.scale(this.scale, this.scale, this.scale);
            if (this.yaw) g.rotateY(this.yaw);
            g.translate(this.x, this.y, this.z);
            matFn(g);
            gateGeos.push(g);
          };
          pushGatePart(leafW, doorH, 0.16, doorH * 0.5, doorMat);
          pushGatePart(leafW * 0.88, 0.12, 0.20, doorH * 0.32, ironMat);
          pushGatePart(leafW * 0.88, 0.12, 0.20, doorH * 0.72, ironMat);
        } else {
          this.box(leafW, doorH, 0.14, wx, ly + doorH * 0.5, wz, doorMat, { ry: localYaw + sx * -swing });
          this.box(leafW * 0.88, 0.10, 0.18, wx, ly + doorH * 0.32, wz, ironMat, { ry: localYaw + sx * -swing });
          this.box(leafW * 0.88, 0.10, 0.18, wx, ly + doorH * 0.72, wz, ironMat, { ry: localYaw + sx * -swing });
        }
      }
      if (gateGeos?.length && gateRef) {
        this.out.gateBatches.push({ gateId, geos: gateGeos });
      }
    }
  }

  /** Pointed Lancet Window with Projecting Stone Sill, Stone Mullions & Leaded/Stained Glass. */
  lancetWindow(lx, ly, lz, w = 1.1, h = 2.4, localYaw = 0, { glow = true, glassCol = null, damaged = false, bucket = 'ext' } = {}) {
    const pal = this.pal;
    const stone = MAT_FN.stoneAshlar(mul(pal.stone, 1.1));
    const gCol = glassCol ?? pal.glass;
    const fb = bucket === 'roof' ? 'roof' : 'ext';
    this.box(w + 0.36, 0.16, 0.34, lx, ly - h * 0.5, lz, stone, { ry: localYaw, bucket: fb });
    for (const sx of [-1, 1]) {
      const cos = Math.cos(localYaw), sin = Math.sin(localYaw);
      const px = lx + sx * (w * 0.5 + 0.08) * cos;
      const pz = lz - sx * (w * 0.5 + 0.08) * sin;
      this.box(0.18, h, 0.28, px, ly, pz, stone, { ry: localYaw, bucket: fb });
    }
    this.box(0.10, h * 0.92, 0.22, lx, ly, lz, stone, { ry: localYaw, bucket: fb });
    this.box(w, 0.10, 0.22, lx, ly + h * 0.1, lz, stone, { ry: localYaw, bucket: fb });
    // Crown pointed hood
    this.box(w * 0.65, 0.22, 0.30, lx - Math.cos(localYaw) * w * 0.2, ly + h * 0.54, lz + Math.sin(localYaw) * w * 0.2, stone, { ry: localYaw, rz: 0.55, bucket: fb });
    this.box(w * 0.65, 0.22, 0.30, lx + Math.cos(localYaw) * w * 0.2, ly + h * 0.54, lz - Math.sin(localYaw) * w * 0.2, stone, { ry: localYaw, rz: -0.55, bucket: fb });

    const paneH = damaged ? h * 0.62 : h * 0.92;
    const paneY = damaged ? ly + h * 0.12 : ly;
    if (glow) {
      this.box(w * 0.86, paneH, 0.10, lx, paneY, lz, MAT_FN.crystalGlass(gCol, { k: 1.05 }), { ry: localYaw, bucket: bucket === 'roof' ? 'roof' : 'glow' });
    } else {
      this.box(w * 0.86, paneH, 0.10, lx, paneY, lz, MAT_FN.stoneAshlar(pal.stoneDark), { ry: localYaw, bucket: fb });
    }
  }

  /** Concentric Rose Tracery Wheel or Roman-Numeral Clock Face (`clockHands = true`). */
  roseWheel(lx, ly, lz, r = 1.6, localYaw = 0, { clockHands = false, glow = true, col = null, bucket = 'ext' } = {}) {
    const pal = this.pal;
    const rimMat = MAT_FN.metalTrim(col ?? pal.metal);
    const fb = bucket === 'roof' ? 'roof' : 'ext';
    this.torus(r, r * 0.10, 6, 18, lx, ly, lz, rimMat, { ry: localYaw, bucket: fb });
    this.torus(r * 0.55, r * 0.05, 5, 14, lx, ly, lz, rimMat, { ry: localYaw, bucket: fb });
    for (let i = 0; i < 6; i++) {
      this.box(r * 1.9, r * 0.06, r * 0.06, lx, ly, lz, rimMat, { ry: localYaw, rz: (i / 6) * Math.PI, bucket: fb });
    }
    if (glow) {
      this.cyl(r * 0.92, r * 0.92, 0.08, 14, lx, ly, lz, MAT_FN.crystalGlass(pal.glass, { k: 0.92 }), { rx: Math.PI * 0.5, ry: localYaw, bucket: bucket === 'roof' ? 'roof' : 'glow' });
    }
    if (clockHands) {
      const dark = MAT_FN.metalTrim(pal.stoneDark);
      // Emberclock set cleanly at 11 o'clock (XI: -30 deg) & 12 o'clock (0 deg)
      this.box(0.11, r * 0.72, 0.14, lx - Math.sin(0.52) * r * 0.16, ly + r * 0.24, lz + 0.12, dark, { ry: localYaw, rz: 0.52, bucket: fb });
      this.box(0.08, r * 0.88, 0.14, lx, ly + r * 0.34, lz + 0.14, dark, { ry: localYaw, bucket: fb });
    }
  }

  /** Stepped Gothic Counter-Buttress with Optional Flying Arch Span & Crown Spirelet. */
  buttress(lx, ly, lz, h = 7.5, depth = 2.0, localYaw = 0, { flyingToY = null, spire = true, col = null } = {}) {
    const pal = this.pal;
    const st = col ?? pal.stone;
    const stone = MAT_FN.stoneAshlar(st, { moss: pal.moss * 0.5 });
    const trim = MAT_FN.stoneAshlar(mul(st, 1.15));
    const cos = Math.cos(localYaw), sin = Math.sin(localYaw);
    // Base tier (thickest) -> mid tier -> pinnacle shaft
    this.box(0.92, h * 0.42, depth, lx, ly + h * 0.21, lz, stone, { ry: localYaw });
    this.box(0.76, h * 0.38, depth * 0.68, lx - sin * depth * 0.16, ly + h * 0.60, lz - cos * depth * 0.16, stone, { ry: localYaw });
    if (spire) {
      const spX = lx - sin * depth * 0.22;
      const spZ = lz - cos * depth * 0.22;
      this.box(0.64, h * 0.22, 0.64, spX, ly + h * 0.90, spZ, trim, { ry: localYaw });
      this.cone(0.46, 1.45, 4, spX, ly + h + 0.68, spZ, trim, { ry: localYaw + Math.PI * 0.25 });
    }
    if (flyingToY !== null) {
      const spanZ = depth * 1.35;
      const fx = lx - sin * depth * 0.75;
      const fz = lz - cos * depth * 0.75;
      const midY = (ly + h * 0.78 + flyingToY) * 0.5;
      const rise = flyingToY - (ly + h * 0.78);
      this.box(0.42, 0.52, spanZ, fx, midY, fz, trim, { ry: localYaw, rx: -Math.atan2(rise, spanZ) });
    }
  }

  /**
   * Multi-Tier Stone Castle/Fortress Tower (Cylindrical, Octagonal, or Square)
   * with Battered Splayed Plinth, Arrow Slits, Corbels, Merlons & Spire or Ruined Crown.
   */
  tower(lx, ly, lz, r, h, {
    sides = 8,
    col = null,
    spire = true,
    ruined = false,
    hoarding = false,
    slits = 2,
    banner = false,
    bucket = 'ext',
  } = {}) {
    const pal = this.pal;
    const st = col ?? pal.stone;
    const fb = bucket === 'roof' ? 'roof' : 'ext';
    const stone = (ruined ? MAT_FN.stoneRuined : MAT_FN.stoneAshlar)(st, { H: h, moss: pal.moss });
    const trim = MAT_FN.stoneAshlar(mul(st, 1.15), { H: h });
    const crownH = ruined ? h * 0.86 : h;

    // Battered Splayed Base Plinth
    this.cyl(r * 1.24, r * 1.02, h * 0.26, sides, lx, ly + h * 0.13, lz, stone, { bucket: fb });
    // Main Masonry Shaft
    this.cyl(r * 0.98, r * 0.94, crownH * 0.76, sides, lx, ly + h * 0.24 + crownH * 0.34, lz, stone, { bucket: fb });
    // Corbelled Stringcourse + Parapet Rim
    const topY = ly + (ruined ? h * 0.86 : h);
    this.cyl(r * 1.08, r * 1.12, 0.65, sides, lx, topY - 0.18, lz, trim, { bucket: fb });

    // Optional Cantilevered Timber Hoarding Gallery (matching Ruined Watchtower & Fortified Gatehouse)
    if (hoarding) {
      const wood = MAT_FN.woodPlank(pal.wood);
      this.cyl(r * 1.18, r * 1.18, 1.35, sides, lx, topY + 0.65, lz, wood, { bucket: fb });
    }

    // Battlement Merlons (gapped if ruined!)
    const merlons = Math.max(6, sides);
    const mY = hoarding ? topY + 1.58 : topY + 0.42;
    const mR = hoarding ? r * 1.14 : r * 1.04;
    for (let i = 0; i < merlons; i++) {
      if (ruined && (i === 1 || i === 2)) continue; // collapsed NE wall gap
      const a = (i / merlons) * TAU;
      this.box(0.75, 0.78, 0.48, lx + Math.cos(a) * mR, mY, lz + Math.sin(a) * mR, trim, { ry: -a + Math.PI * 0.5, bucket: fb });
    }

    // Arrow Slits recessed dark bands on front/sides
    const dark = MAT_FN.stoneAshlar(pal.stoneDark);
    for (let s = 0; s < slits; s++) {
      const sy = ly + h * (0.42 + s * 0.24);
      for (const a of [0, Math.PI * 0.5, -Math.PI * 0.5]) {
        if (ruined && s === slits - 1 && a < 0) continue;
        this.box(0.16, 0.92, 0.14, lx + Math.sin(a) * (r * 0.96), sy, lz + Math.cos(a) * (r * 0.96), dark, { ry: a, bucket: fb });
        this.box(0.42, 0.14, 0.14, lx + Math.sin(a) * (r * 0.96), sy + 0.18, lz + Math.cos(a) * (r * 0.96), dark, { ry: a, bucket: fb });
      }
    }

    if (spire && !ruined) {
      this.cone(r * 1.14, h * 0.38, sides, lx, topY + h * 0.19 + 0.15, lz, MAT_FN.roofTile(pal.roof), { bucket: 'roof' });
      this.cyl(0.08, 0.03, 1.6, 4, lx, topY + h * 0.38 + 0.85, lz, MAT_FN.metalTrim(pal.metal), { bucket: fb });
    } else if (ruined) {
      // Exposed Broken Timber Rafters at Collapsed Rim
      const wood = MAT_FN.woodPlank(pal.wood);
      this.box(r * 1.4, 0.18, 0.22, lx + r * 0.25, topY + 1.15, lz - r * 0.18, wood, { rz: 0.22, ry: 0.3, bucket: fb });
      this.box(r * 1.3, 0.18, 0.22, lx - r * 0.1, topY + 0.95, lz - r * 0.32, wood, { rx: -0.25, ry: -0.2, bucket: fb });
    }

    if (banner) {
      this.banner(lx, topY - 1.9, lz + r * 1.06, 0.85, 2.5, 0);
    }
    this.wallCol(lx, lz, r * 1.08, r * 1.08, 0, 'tower');
  }

  /** Stepped Pitched Gable Roof (Intact or Half-Collapsed Exposing Internal Timber Rafters & Ridge Beam). */
  gableRoof(w, d, yEaves, rise, lx = 0, lz = 0, { bucket = 'roof', ruinedCorner = false, localYaw = 0, col = null } = {}) {
    const pal = this.pal;
    const roofM = (ruinedCorner ? MAT_FN.roofTile : MAT_FN.roofTile)(col ?? pal.roof, { moss: ruinedCorner ? 0.38 : pal.moss });
    const woodM = MAT_FN.woodPlank(pal.wood);
    const plasterM = MAT_FN.plasterCracked(pal.plaster, pal.stoneDark);
    const overhang = 0.42;
    const halfW = w * 0.5 + overhang;
    const slopeLen = Math.hypot(halfW, rise);
    const tilt = Math.atan2(rise, halfW);
    const ridgeY = yEaves + rise;

    // Ridge Beam + Rafter Trusses
    this.box(0.28, 0.28, d + 0.5, lx, ridgeY - 0.12, lz, woodM, { ry: localYaw, bucket });
    const trusses = Math.max(3, Math.ceil(d / 1.8));
    for (let i = 0; i <= trusses; i++) {
      const rz = -d * 0.5 + (i / trusses) * d;
      for (const sx of [-1, 1]) {
        this.box(slopeLen * 0.98, 0.18, 0.16, lx + sx * halfW * 0.48, yEaves + rise * 0.5 - 0.08, lz + rz, woodM, { rz: -sx * tilt, ry: localYaw, bucket });
      }
    }

    // Sloped Roof Planes (split cleanly when ruinedCorner so half-collapsed rafters show open sky!)
    for (const sx of [-1, 1]) {
      const splitMissing = ruinedCorner && sx > 0;
      const slabD = splitMissing ? d * 0.52 : d + overhang * 2;
      const slabZ = splitMissing ? lz + d * 0.24 : lz;
      this.box(slopeLen, 0.18, slabD, lx + sx * halfW * 0.5, yEaves + rise * 0.5, slabZ, roofM, { rz: -sx * tilt, ry: localYaw, bucket });
    }

    // Triangular Stepped Gable End Walls
    for (const sz of [-d * 0.5 + 0.18, d * 0.5 - 0.18]) {
      if (ruinedCorner && sz < 0) continue;
      for (let k = 0; k < 4; k++) {
        const f = (k + 0.5) / 4;
        const stepW = w * (1 - f) + 0.2;
        const stepH = rise / 4 + 0.04;
        this.box(stepW, stepH, 0.34, lx, yEaves + (k + 0.5) * (rise / 4), lz + sz, plasterM, { ry: localYaw, bucket });
      }
    }
  }

  /** Eastern Curved Pagoda / Shrine Eave Tier with Upturned Dragon Spurs & Hanging Bells. */
  pagodaEave(w, d, ly, h, lx = 0, lz = 0, { bucket = 'roof', bells = true } = {}) {
    const pal = this.pal;
    const roofM = MAT_FN.roofTile(pal.roof, { moss: pal.moss * 0.4 });
    const goldM = MAT_FN.metalTrim(pal.metal);
    const woodM = MAT_FN.woodPlank(pal.wood);
    const tiers = 3;
    for (let t = 0; t < tiers; t++) {
      const f = t / (tiers - 1);
      const tw = w * (1 - f * 0.28);
      const td = d * (1 - f * 0.28);
      const ty = ly + f * h * 0.58;
      this.box(tw, 0.22, td, lx, ty, lz, roofM, { bucket });
      this.box(tw * 0.96, 0.14, td * 0.96, lx, ty - 0.12, lz, goldM, { bucket });
    }
    // Upturned Gold Corner Finial Spurs + Hanging Bronze Bells
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = lx + sx * (w * 0.54);
        const cz = lz + sz * (d * 0.54);
        this.box(0.95, 0.18, 0.28, cx - sx * 0.22, ly + 0.22, cz - sz * 0.22, goldM, { rz: sx * 0.42, rx: -sz * 0.32, bucket });
        if (bells) {
          this.cyl(0.14, 0.08, 0.28, 6, cx, ly - 0.14, cz, goldM, { bucket });
        }
      }
    }
    // Exposed Supporting Timber Bracket Beams (Dou-gong)
    for (let i = -2; i <= 2; i++) {
      this.box(0.20, 0.36, d * 0.88, lx + i * (w * 0.19), ly - 0.24, lz, woodM);
    }
  }

  /** Interactive Enchanted Gothic Treasure Chest (`claimed` animates lid open across reloads). */
  chest(lx, ly, lz, localYaw = 0, opts = {}) {
    const pal = this.pal;
    const wood = MAT_FN.woodPlank(mul(pal.wood, 1.15));
    const gold = MAT_FN.metalTrim(pal.metal);
    const glow = MAT_FN.emberRunes(pal.glow, { k: 1.25 });
    const cos = Math.cos(localYaw), sin = Math.sin(localYaw);
    const at = (dx, dz) => [lx + dx * cos + dz * sin, lz - dx * sin + dz * cos];
    // Lower chest vault box + corner iron pilasters + key lockplate
    this.box(1.16, 0.48, 0.76, lx, ly + 0.24, lz, wood, { ry: localYaw });
    this.box(1.22, 0.09, 0.82, lx, ly + 0.46, lz, gold, { ry: localYaw });
    const [kx, kz] = at(0, 0.40);
    this.box(0.24, 0.30, 0.12, kx, ly + 0.42, kz, gold, { ry: localYaw });
    for (const sx of [-0.54, 0.54]) {
      for (const sz of [-0.34, 0.34]) {
        const [px, pz] = at(sx, sz);
        this.box(0.14, 0.52, 0.14, px, ly + 0.26, pz, gold, { ry: localYaw });
      }
    }
    if (this.out.animBatches && opts.id) {
      // Hinged upper lid rotating around back edge (`lz - 0.36`, `ly + 0.48`)
      const [hx, hz] = at(0, -0.36);
      this.beginAnimGroup(opts.id, 'chestLid', hx, ly + 0.48, hz, localYaw);
      this.box(1.14, 0.28, 0.76, 0, 0.14, 0.36, wood);
      this.box(0.10, 0.32, 0.80, -0.34, 0.15, 0.36, gold);
      this.box(0.10, 0.32, 0.80, 0.34, 0.15, 0.36, gold);
      this.box(0.22, 0.12, 0.58, 0, 0.29, 0.36, glow);
      this.endAnimGroup();
    } else {
      this.box(1.12, 0.28, 0.74, lx, ly + 0.62, lz, wood, { ry: localYaw });
      this.box(0.22, 0.10, 0.56, lx, ly + 0.76, lz, glow, { ry: localYaw, bucket: 'glow' });
    }
    if (opts.id) {
      this.interactable({
        id: opts.id,
        kind: 'chest',
        lx, ly, lz,
        label: opts.label ?? 'Open Enchanted Chest',
        echoes: opts.echoes ?? 120,
        exp: opts.exp ?? 90,
        flaskBonus: opts.flaskBonus ?? 0,
        unlockMetal: opts.unlockMetal ?? null,
        unlockLook: opts.unlockLook ?? null,
        loreNote: opts.loreNote ?? null,
      });
    }
    this.wallCol(lx, lz, 0.62, 0.45, localYaw, 'chest', { minY: ly, maxY: ly + 1.5 });
  }

  /** Ancient Inscribed Stele / Reading Lectern for environmental storytelling. */
  lorePlaque(lx, ly, lz, localYaw = 0, opts = {}) {
    const pal = this.pal;
    this.box(0.95, 1.45, 0.36, lx, ly + 0.72, lz, MAT_FN.stoneAshlar(mul(pal.stone, 1.12)), { ry: localYaw });
    this.box(0.72, 0.88, 0.10, lx, ly + 0.82, lz + 0.18, MAT_FN.crystalGlass(pal.glow, { k: 0.78 }), { ry: localYaw, bucket: 'glow' });
    if (opts.id) {
      this.interactable({
        id: opts.id,
        kind: 'lore',
        lx, ly, lz,
        label: opts.label ?? 'Read Carved Inscription',
        title: opts.title ?? 'ANCIENT INSCRIPTION',
        text: opts.text ?? 'Stone remembers what ash forgets.',
      });
    }
    this.wallCol(lx, lz, 0.55, 0.32, localYaw, 'stele');
  }
}
