import * as THREE from 'three';

/**
 * Spline Road Builder & Exclusion Helper (`src/world/creator/roadSpline.js`).
 * Supports smooth path generation across 6 surface styles (`dirt`, `stone_pavement`,
 * `gravel`, `forest_floor`, `rocky_soil`, `wood_plank`), rendering editor preview ribbons,
 * and automatic grass/foliage exclusion queries.
 */

export const ROAD_SURFACE_COLORS = Object.freeze({
  dirt: 0x6b4b32,
  stone_pavement: 0x737b8c,
  gravel: 0x87837a,
  forest_floor: 0x4b4232,
  rocky_soil: 0x5c5d69,
  wood_plank: 0x7a5130,
});

export class SplineRoad {
  constructor({ id, name, surfaceId = 'dirt', width = 5.6, pts = [] } = {}) {
    this.id = id ?? `road_${Date.now().toString(36)}`;
    this.name = name ?? `Road (${surfaceId})`;
    this.surfaceId = surfaceId;
    this.width = Math.max(2.0, Math.min(18.0, width));
    this.pts = pts.map((p) => [p[0], p[1]]);
    this.mesh = null;
  }

  sampleSmoothPoints(step = 6) {
    if (this.pts.length < 2) return this.pts.slice();
    const out = [];
    for (let i = 0; i < this.pts.length - 1; i++) {
      const p0 = this.pts[Math.max(0, i - 1)];
      const p1 = this.pts[i];
      const p2 = this.pts[i + 1];
      const p3 = this.pts[Math.min(this.pts.length - 1, i + 2)];
      const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      const n = Math.max(1, Math.ceil(len / step));
      for (let k = (i === 0 ? 0 : 1); k <= n; k++) {
        const t = k / n;
        const t2 = t * t;
        const t3 = t2 * t;
        const cx = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
        const cz = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
        out.push([cx, cz]);
      }
    }
    return out;
  }

  containsPoint(x, z, extraPad = 0) {
    if (this.pts.length < 2) return false;
    const rad = this.width * 0.5 + extraPad;
    const rad2 = rad * rad;
    const sm = this.sampleSmoothPoints(8);
    for (let i = 0; i < sm.length - 1; i++) {
      const ax = sm[i][0], az = sm[i][1];
      const bx = sm[i + 1][0], bz = sm[i + 1][1];
      const vx = bx - ax, vz = bz - az;
      const wx = x - ax, wz = z - az;
      const c1 = vx * wx + vz * wz;
      const c2 = vx * vx + vz * vz;
      const t = c2 > 1e-6 ? Math.max(0, Math.min(1, c1 / c2)) : 0;
      const dx = x - (ax + t * vx);
      const dz = z - (az + t * vz);
      if (dx * dx + dz * dz <= rad2) return true;
    }
    return false;
  }

  buildPreviewMesh() {
    this.disposeMesh();
    const sm = this.sampleSmoothPoints(6);
    if (sm.length < 2) return null;
    const hw = this.width * 0.5;
    const verts = [];
    for (let i = 0; i < sm.length - 1; i++) {
      const a = sm[i], b = sm[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const L = Math.hypot(dx, dz) || 1;
      const nx = (-dz / L) * hw;
      const nz = (dx / L) * hw;
      verts.push(
        a[0] - nx, 0.05, a[1] - nz,
        a[0] + nx, 0.05, a[1] + nz,
        b[0] + nx, 0.05, b[1] + nz,
        a[0] - nx, 0.05, a[1] - nz,
        b[0] + nx, 0.05, b[1] + nz,
        b[0] - nx, 0.05, b[1] - nz,
      );
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    const mat = new THREE.MeshBasicMaterial({
      color: ROAD_SURFACE_COLORS[this.surfaceId] ?? 0x6b4b32,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = `creator_road_${this.id}`;
    return this.mesh;
  }

  toJSON() {
    return {
      id: this.id,
      name: this.name,
      surfaceId: this.surfaceId,
      width: this.width,
      pts: this.pts,
    };
  }

  disposeMesh() {
    if (this.mesh) {
      this.mesh.parent?.remove?.(this.mesh);
      this.mesh.geometry?.dispose?.();
      this.mesh.material?.dispose?.();
      this.mesh = null;
    }
  }
}
