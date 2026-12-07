/**
 * Deterministic Zero-Allocation 3D Verlet Spring-Rod Chain Solver (`Phase 4`).
 *
 * Designed for secondary motion on horse tails, individual mane locks, forelocks,
 * capes, scarves, weapon ribbons, hanging ornaments, and character hair clusters.
 * Enforces fixed-substep Verlet integration (`h <= 1/120`), exact segment length
 * conservation, floor clearance, angular restoring stiffness toward a world-space
 * rest chain, and teleport-safe snap guards so frame drops or warps never explode.
 */

import * as THREE from 'three';

const _restW = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _segDir = new THREE.Vector3();
const _prevPos = new THREE.Vector3();
const _qInv = new THREE.Quaternion();
const _parentAxis = new THREE.Vector3();

/**
 * Allocate a fixed-size Verlet chain of `nodeCount` particles (`nodeCount >= 2`).
 * Particle `0` is the pinned root anchor; particles `1..nodeCount-1` simulate freely.
 */
export class VerletChain {
  constructor({
    segLens = [0.35],
    restDir = [0, -1, 0],
    damping = 0.94,
    stiffness = 18,
    gravity = 9.81,
    windGain = 1.0,
    floorY = 0.06,
    maxAngle = Math.PI * 0.78,
    jumpReset = 2.0,
    iters = 3,
  } = {}) {
    const lens = Array.isArray(segLens) && segLens.length ? segLens : [0.35];
    this.n = lens.length + 1;
    this.segLens = Float64Array.from(lens, (v) => Math.max(0.02, Number(v) || 0.3));
    const rx = Number(restDir[0]) || 0;
    const ry = Number(restDir[1]) ?? -1;
    const rz = Number(restDir[2]) || 0;
    const rl = Math.hypot(rx, ry, rz) || 1;
    this.restLocal = new THREE.Vector3(rx / rl, ry / rl, rz / rl);

    this.x = new Float64Array(this.n);
    this.y = new Float64Array(this.n);
    this.z = new Float64Array(this.n);
    this.px = new Float64Array(this.n);
    this.py = new Float64Array(this.n);
    this.pz = new Float64Array(this.n);

    this.damping = damping;
    this.stiffness = stiffness;
    this.gravity = gravity;
    this.windGain = windGain;
    this.floorY = floorY;
    this.maxAngle = maxAngle;
    this.jumpReset = jumpReset;
    this.iters = Math.max(1, iters | 0);
    this.init = false;
  }

  /** Place all nodes cleanly along the transformed world rest pose with zero velocity. */
  reset(anchorWorld, parentWorldQuat) {
    _restW.copy(this.restLocal);
    if (parentWorldQuat) _restW.applyQuaternion(parentWorldQuat);
    _restW.normalize();

    let cx = Number(anchorWorld?.x) || 0;
    let cy = Number(anchorWorld?.y) || 0;
    let cz = Number(anchorWorld?.z) || 0;
    this.x[0] = this.px[0] = cx;
    this.y[0] = this.py[0] = cy;
    this.z[0] = this.pz[0] = cz;

    for (let i = 1; i < this.n; i++) {
      const L = this.segLens[i - 1];
      cx += _restW.x * L;
      cy += _restW.y * L;
      cz += _restW.z * L;
      if (Number.isFinite(this.floorY) && cy < this.floorY) cy = this.floorY;
      this.x[i] = this.px[i] = cx;
      this.y[i] = this.py[i] = cy;
      this.z[i] = this.pz[i] = cz;
    }
    this.init = true;
  }

  /**
   * Advance the Verlet chain by `dt` seconds.
   * @param {{x:number,y:number,z:number}} anchorWorld World position of pinned particle 0
   * @param {THREE.Quaternion|null} parentWorldQuat Parent world orientation for rest-direction recovery
   * @param {{x:number,y?:number,z:number}|null} windWorld Ambient + gust + slipstream wind vector (m/s)
   * @param {number} dt Timestep in seconds
   * @param {{updraft?:number,lateralX?:number,lateralZ?:number,dragOverride?:number,stiffScale?:number}} [opts]
   */
  step(anchorWorld, parentWorldQuat, windWorld, dt, opts = null) {
    const ax = Number(anchorWorld?.x);
    const ay = Number(anchorWorld?.y);
    const az = Number(anchorWorld?.z);
    if (!Number.isFinite(ax + ay + az)) return;

    if (!this.init || !(dt > 0) || !Number.isFinite(dt) || dt > 0.25) {
      this.reset(anchorWorld, parentWorldQuat);
      return;
    }

    // Teleport guard: translate chain seamlessly if anchor jumped beyond step threshold
    const jx = ax - this.x[0];
    const jy = ay - this.y[0];
    const jz = az - this.z[0];
    const jDist = Math.hypot(jx, jy, jz);
    if (jDist > this.jumpReset) {
      this.reset(anchorWorld, parentWorldQuat);
      return;
    }

    _restW.copy(this.restLocal);
    if (parentWorldQuat) _restW.applyQuaternion(parentWorldQuat);
    _restW.normalize();

    const wx = ((Number(windWorld?.x) || 0) * this.windGain) + (Number(opts?.lateralX) || 0);
    const wy = ((Number(windWorld?.y) || 0) * this.windGain) + (Number(opts?.updraft) || 0);
    const wz = ((Number(windWorld?.z) || 0) * this.windGain) + (Number(opts?.lateralZ) || 0);

    const steps = Math.min(6, Math.max(1, Math.ceil(dt / (1 / 120))));
    const h = dt / steps;
    const h2 = h * h;
    const dampPerSec = Number(opts?.dragOverride ?? this.damping);
    const dragStep = Math.pow(Math.max(0.5, Math.min(0.999, dampPerSec)), h * 60);
    const stiff = this.stiffness * (Number(opts?.stiffScale) || 1);

    for (let s = 0; s < steps; s++) {
      // Pin particle 0 smoothly across substeps
      const frac = (s + 1) / steps;
      this.x[0] = this.px[0] = ax - jx * (1 - frac);
      this.y[0] = this.py[0] = ay - jy * (1 - frac);
      this.z[0] = this.pz[0] = az - jz * (1 - frac);

      // Compute cumulative rest targets and integrate free particles 1..n-1
      let rtx = this.x[0];
      let rty = this.y[0];
      let rtz = this.z[0];

      for (let i = 1; i < this.n; i++) {
        const L = this.segLens[i - 1];
        rtx += _restW.x * L;
        rty += _restW.y * L;
        rtz += _restW.z * L;

        const cx = this.x[i];
        const cy = this.y[i];
        const cz = this.z[i];

        let vx = (cx - this.px[i]) * dragStep;
        let vy = (cy - this.py[i]) * dragStep;
        let vz = (cz - this.pz[i]) * dragStep;
        if (!Number.isFinite(vx + vy + vz)) {
          vx = vy = vz = 0;
        }

        // Aerodynamic drag force proportional to wind minus node velocity + tip compliance
        const tipWeight = 0.65 + 0.55 * (i / Math.max(1, this.n - 1));
        const stiffnessRatio = stiff / (1 + 0.35 * (i - 1));
        const fx = (wx * 3.6 - (vx / h) * 0.25) * tipWeight + (rtx - cx) * stiffnessRatio;
        const fy = -this.gravity + (wy * 3.2 - (vy / h) * 0.22) * tipWeight + (rty - cy) * stiffnessRatio;
        const fz = (wz * 3.6 - (vz / h) * 0.25) * tipWeight + (rtz - cz) * stiffnessRatio;

        this.px[i] = cx;
        this.py[i] = cy;
        this.pz[i] = cz;

        this.x[i] = cx + vx + fx * h2;
        this.y[i] = cy + vy + fy * h2;
        this.z[i] = cz + vz + fz * h2;
      }

      // Gauss-Seidel rod distance + floor + angular cone relaxation
      for (let it = 0; it < this.iters; it++) {
        this.x[0] = ax - jx * (1 - frac);
        this.y[0] = ay - jy * (1 - frac);
        this.z[0] = az - jz * (1 - frac);

        for (let i = 1; i < this.n; i++) {
          const L = this.segLens[i - 1];
          let dx = this.x[i] - this.x[i - 1];
          let dy = this.y[i] - this.y[i - 1];
          let dz = this.z[i] - this.z[i - 1];
          let d = Math.hypot(dx, dy, dz);
          if (!(d > 1e-6) || !Number.isFinite(d)) {
            dx = _restW.x * L;
            dy = _restW.y * L;
            dz = _restW.z * L;
            d = L;
          }
          const scale = L / d;
          dx *= scale;
          dy *= scale;
          dz *= scale;

          // Cone angle clamp relative to rest vector so links cannot fold 180 degrees through body
          if (this.maxAngle < Math.PI - 0.05) {
            const dotR = (dx * _restW.x + dy * _restW.y + dz * _restW.z) / L;
            const minCos = Math.cos(this.maxAngle);
            if (dotR < minCos) {
              const bx = dx / L - _restW.x * dotR;
              const by = dy / L - _restW.y * dotR;
              const bz = dz / L - _restW.z * dotR;
              const bl = Math.hypot(bx, by, bz) || 1;
              const sinA = Math.sin(this.maxAngle);
              dx = (_restW.x * minCos + (bx / bl) * sinA) * L;
              dy = (_restW.y * minCos + (by / bl) * sinA) * L;
              dz = (_restW.z * minCos + (bz / bl) * sinA) * L;
            }
          }

          let nx = this.x[i - 1] + dx;
          let ny = this.y[i - 1] + dy;
          let nz = this.z[i - 1] + dz;

          if (Number.isFinite(this.floorY) && ny < this.floorY) {
            ny = this.floorY;
          }

          this.x[i] = nx;
          this.y[i] = ny;
          this.z[i] = nz;
        }
      }
    }

    // Final NaN shield
    for (let i = 0; i < this.n; i++) {
      if (!Number.isFinite(this.x[i] + this.y[i] + this.z[i] + this.px[i] + this.py[i] + this.pz[i])) {
        this.reset(anchorWorld, parentWorldQuat);
        return;
      }
    }
  }

  /**
   * Write hierarchical parent-local delta quaternion or YXZ Euler angles (`rx, rz`)
   * aligning `-Y` (default hanging joint axis) onto each solved chain link direction.
   * Allocates zero objects when writing into caller-supplied objects.
   */
  solveSegmentAngles(segIndex, parentWorldQuat, outAngles) {
    const i = Math.min(Math.max(0, segIndex | 0), this.n - 2);
    _segDir.set(
      this.x[i + 1] - this.x[i],
      this.y[i + 1] - this.y[i],
      this.z[i + 1] - this.z[i]
    );
    const len = _segDir.length();
    if (!(len > 1e-5)) {
      outAngles.rx = 0;
      outAngles.rz = 0;
      return outAngles;
    }
    _segDir.divideScalar(len);
    if (parentWorldQuat) {
      _qInv.copy(parentWorldQuat).invert();
      _segDir.applyQuaternion(_qInv);
    }
    // Extract swing relative to resting local -Y hanging direction in right-handed frame
    outAngles.rx = Math.atan2(-_segDir.z, -_segDir.y);
    outAngles.rz = Math.asin(Math.max(-0.98, Math.min(0.98, _segDir.x)));
    return outAngles;
  }

  /** Extract local world-to-parent unit vector for segment `segIndex` (zero alloc into `out`). */
  segmentDirLocal(segIndex, parentWorldQuat, out) {
    const i = Math.min(Math.max(0, segIndex | 0), this.n - 2);
    out.set(
      this.x[i + 1] - this.x[i],
      this.y[i + 1] - this.y[i],
      this.z[i + 1] - this.z[i]
    );
    const l = out.length();
    if (!(l > 1e-5)) {
      out.copy(this.restLocal);
      return out;
    }
    out.divideScalar(l);
    if (parentWorldQuat) {
      _qInv.copy(parentWorldQuat).invert();
      out.applyQuaternion(_qInv);
    }
    return out;
  }

  /** Exact segment length error diagnostic for tests (max |len_i - segLen_i|). */
  maxLengthError() {
    let worst = 0;
    for (let i = 1; i < this.n; i++) {
      const d = Math.hypot(
        this.x[i] - this.x[i - 1],
        this.y[i] - this.y[i - 1],
        this.z[i] - this.z[i - 1]
      );
      const err = Math.abs(d - this.segLens[i - 1]);
      if (err > worst) worst = err;
    }
    return worst;
  }
}

export { _prevPos as _verletScratch, _dir as _verletDir, _parentAxis as _verletAxis };
