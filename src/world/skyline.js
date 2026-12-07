import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32, range, fbm2 } from '../core/rng.js';
import { CONFIG } from '../core/config.js';
import { TAU } from '../core/math.js';
import { prep, carve, mul } from './forest.js';

// Per-realm distant ASCII horizon silhouettes (P3).
// Every piece is built from low-poly carved facets and merged into a single static `skyline` mesh
// attached AFTER `markCaster(group)` with `castShadow = false` and `receiveShadow = false`, so the
// still shadow map and rig bone budgets pay zero cost while each arena gets a distinct perimeter
// skyline visible in northern/flanking framing and fog.

const edgeBand = (px, py, pz, nx, ny) => (ny > 0.55 && ny < 0.96 ? 0.9 : 0);

function inkPart(geo, col, { y0 = 0, h = 10, moss = 0, ink = 0.85, edge = edgeBand } = {}) {
  carve(geo, {
    col,
    ao: (px, py) => 0.48 + 0.52 * Math.min(1, Math.max(0, py - y0) / Math.max(2, h * 0.72)),
    moss,
    ink,
    edge,
  });
  return geo;
}

function rockPeak(rng, x, z, { y0 = 0, r = 3.2, h = 12, lean = 0.14, yaw = 0, sides = 5, col, moss = 0 }) {
  const g = prep(new THREE.CylinderGeometry(r * range(rng, 0.14, 0.34), r, h, sides, 1));
  g.translate(0, h * 0.5, 0);
  g.scale(range(rng, 0.78, 1.3), 1, range(rng, 0.72, 1.15));
  g.rotateZ((rng() - 0.5) * lean);
  g.rotateY(yaw);
  g.translate(x, y0, z);
  return inkPart(g, (px, py, pz) => mul(col, 0.68 + 0.52 * fbm2(px * 0.28 + x, pz * 0.28 + py * 0.2, 2)), { y0, h, moss });
}

function steppedMesa(rng, x, z, { y0 = 0, w = 8, h = 12, d = 5, yaw = 0, col }) {
  const parts = [];
  const h1 = h * range(rng, 0.52, 0.66), h2 = h - h1;
  const base = prep(new THREE.CylinderGeometry(w * 0.42, w * 0.56, h1, 6, 1));
  base.translate(0, h1 * 0.5, 0);
  base.scale(1, 1, d / w);
  parts.push(inkPart(base, (px, py, pz) => mul(col, 0.72 + 0.42 * fbm2(px * 0.25, pz * 0.25 + py * 0.3, 2)), { y0: 0, h }));
  const cap = prep(new THREE.CylinderGeometry(w * 0.32, w * 0.42, h2, 6, 1));
  cap.translate(0, h1 + h2 * 0.5, 0);
  cap.scale(1, 1, d / w);
  parts.push(inkPart(cap, (px, py, pz) => mul(col, 0.85 + 0.4 * fbm2(px * 0.3, pz * 0.3, 2)), { y0: h1, h: h2 }));
  const g = mergeGeometries(parts);
  g.rotateY(yaw);
  g.translate(x, y0, z);
  return g;
}

function silhouetteTorii(x, z, { w = 7.2, h = 10.5, yaw = 0, col, capCol }) {
  const parts = [];
  for (const sx of [-1, 1]) {
    const colGeo = prep(new THREE.CylinderGeometry(0.32, 0.44, h * 0.86, 5, 1));
    colGeo.translate(sx * w * 0.36, h * 0.43, 0);
    parts.push(inkPart(colGeo, col, { h }));
  }
  const nuki = prep(new THREE.BoxGeometry(w * 0.88, 0.42, 0.46));
  nuki.translate(0, h * 0.7, 0);
  parts.push(inkPart(nuki, col, { h }));
  const kasagi = prep(new THREE.BoxGeometry(w * 1.12, 0.62, 0.72));
  kasagi.translate(0, h * 0.89, 0);
  parts.push(inkPart(kasagi, capCol, { y0: h * 0.8, h: h * 0.2 }));
  const g = mergeGeometries(parts);
  g.rotateY(yaw);
  g.translate(x, 0, z);
  return g;
}

function silhouettePagoda(x, z, { w = 6.2, h = 14, yaw = 0, col, roofCol, tiers = 2 }) {
  const parts = [];
  const coreH = h * 0.88;
  const shaft = prep(new THREE.BoxGeometry(w * 0.54, coreH, w * 0.54));
  shaft.translate(0, coreH * 0.5, 0);
  parts.push(inkPart(shaft, col, { h: coreH }));
  for (let t = 0; t < tiers; t++) {
    const frac = (t + 0.65) / (tiers + 0.35);
    const rw = w * (1 - t * 0.16);
    const eave = prep(new THREE.ConeGeometry(rw * 0.78, h * 0.16, 4));
    eave.rotateY(Math.PI / 4);
    eave.translate(0, h * frac, 0);
    parts.push(inkPart(eave, roofCol, { y0: h * frac - 1, h: h * 0.2 }));
  }
  const g = mergeGeometries(parts);
  g.rotateY(yaw);
  g.translate(x, 0, z);
  return g;
}

function ruinedFrame(rng, x, z, { w = 6.5, h = 14, d = 3.2, lean = 0.08, yaw = 0, col, rimCol }) {
  const parts = [];
  const p = prep(new THREE.BoxGeometry(w, h, d, 1, 1, 1));
  const pos = p.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > h * 0.25 && pos.getX(i) > 0) pos.setY(i, pos.getY(i) - h * range(rng, 0.08, 0.28));
  }
  p.translate(0, h * 0.5, 0);
  p.rotateZ((rng() - 0.5) * lean);
  parts.push(inkPart(p, (px, py, pz) => (py > h * 0.78 ? rimCol : mul(col, 0.72 + 0.42 * fbm2(px * 0.3, pz * 0.3 + py * 0.2, 2))), { h }));
  const g = mergeGeometries(parts);
  g.rotateY(yaw);
  g.translate(x, 0, z);
  return g;
}

function blastStack(x, z, { r = 1.6, h = 15, yaw = 0, col, lipCol }) {
  const body = prep(new THREE.CylinderGeometry(r * 0.68, r, h * 0.9, 6, 1));
  body.translate(0, h * 0.45, 0);
  const rim = prep(new THREE.CylinderGeometry(r * 0.88, r * 0.7, h * 0.1, 6, 1));
  rim.translate(0, h * 0.95, 0);
  const g = mergeGeometries([inkPart(body, col, { h }), inkPart(rim, lipCol, { y0: h * 0.85, h: h * 0.15 })]);
  g.rotateY(yaw);
  g.translate(x, 0, z);
  return g;
}

function ringArc(n, rMin, rMax, maxZ, rng, fn) {
  const geos = [];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI + ((i + 0.5 + (rng() - 0.5) * 0.35) / n) * TAU;
    const r = range(rng, rMin, rMax);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (z > maxZ) continue; // keep the south sightline open between camera and hero
    const g = fn({ i, x, z, r, a, yaw: Math.atan2(-x, -z) });
    if (Array.isArray(g)) geos.push(...g);
    else if (g) geos.push(g);
  }
  return geos;
}

const BUILDERS = {
  ash(rng) {
    return ringArc(26, 43, 52, 14, rng, ({ i, x, z, yaw }) => {
      if (i % 6 === 2) return silhouettePagoda(x, z, { w: range(rng, 5.4, 7.6), h: range(rng, 12, 16), yaw, col: [0.09, 0.09, 0.10], roofCol: [0.15, 0.15, 0.165], tiers: i % 12 === 2 ? 3 : 2 });
      if (i % 7 === 0) return silhouetteTorii(x, z, { w: range(rng, 6.2, 8), h: range(rng, 9.5, 12.5), yaw, col: [0.095, 0.095, 0.105], capCol: [0.16, 0.155, 0.17] });
      return rockPeak(rng, x, z, { r: range(rng, 2.8, 4.4), h: range(rng, 9, 17.5), lean: 0.2, yaw: yaw + range(rng, -0.4, 0.4), col: [0.10, 0.10, 0.11] });
    });
  },
  starless(rng) {
    return ringArc(24, 42, 49.5, 12, rng, ({ i, x, z, yaw }) => {
      const fang = i % 3 !== 0;
      const col = (px, py, pz) => (py < 2.4 ? [0.16, 0.036, 0.05] : [0.075, 0.078, 0.11]);
      return rockPeak(rng, x, z, {
        y0: -0.4,
        r: fang ? range(rng, 2.1, 3.6) : range(rng, 3.4, 4.8),
        h: fang ? range(rng, 11, 19.5) : range(rng, 8.5, 14),
        lean: 0.34,
        yaw: yaw + range(rng, -0.35, 0.35),
        sides: 5,
        col: fang ? [0.08, 0.082, 0.12] : [0.11, 0.06, 0.08],
      });
    }).map((g) => {
      // slight ember reflection along obsidian base facets
      const aCol = g.attributes.aCol, pos = g.attributes.position;
      if (aCol && pos) {
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i);
          if (y < 3.2) {
            const k = 1 - Math.max(0, y) / 3.2;
            aCol.setXYZ(i, aCol.getX(i) + 0.08 * k, aCol.getY(i) + 0.012 * k, aCol.getZ(i) + 0.018 * k);
          }
        }
      }
      return g;
    });
  },
  fox(rng) {
    return ringArc(26, 43, 52, 14, rng, ({ i, x, z, yaw }) => {
      if (i % 5 === 1) return silhouetteTorii(x, z, { w: range(rng, 6.4, 8.2), h: range(rng, 10, 13.5), yaw, col: [0.13, 0.045, 0.04], capCol: [0.18, 0.06, 0.045] });
      if (i % 8 === 4) return silhouettePagoda(x, z, { w: range(rng, 5.8, 7.4), h: range(rng, 12, 16), yaw, col: [0.10, 0.095, 0.09], roofCol: [0.16, 0.075, 0.065], tiers: 2 });
      return rockPeak(rng, x, z, { r: range(rng, 2.8, 4.5), h: range(rng, 9.5, 16.5), lean: 0.16, yaw, col: [0.095, 0.105, 0.098], moss: (px, py, pz, nx, ny) => (ny > 0.4 ? 0.5 : 0.12) });
    });
  },
  ring(rng, { opt = 'a' } = {}) {
    const abyss = opt === 'c';
    const r0 = abyss ? 35 : 43, r1 = abyss ? 45 : 52, maxZ = abyss ? 12 : 14;
    return ringArc(24, r0, r1, maxZ, rng, ({ i, x, z, yaw }) => {
      if (abyss || i % 2 === 1) {
        return rockPeak(rng, x, z, {
          y0: abyss ? -9 : -0.2,
          r: abyss ? range(rng, 2.5, 4.0) : range(rng, 3.0, 4.4),
          h: abyss ? range(rng, 17, 24) : range(rng, 10.5, 17),
          lean: 0.12,
          yaw,
          sides: 6,
          col: abyss ? [0.18, 0.115, 0.082] : [0.22, 0.13, 0.085],
        });
      }
      return steppedMesa(rng, x, z, { w: range(rng, 7, 11), d: range(rng, 4.5, 6.8), h: range(rng, 9.5, 15.5), yaw, col: [0.21, 0.125, 0.085] });
    });
  },
  grove(rng) {
    return ringArc(24, 35, 43, 10, rng, ({ i, x, z, yaw }) => {
      if (i % 7 === 2) return silhouettePagoda(x, z, { w: range(rng, 5.6, 7.2), h: range(rng, 14.5, 18.5), yaw, col: [0.07, 0.09, 0.08], roofCol: [0.13, 0.15, 0.14], tiers: 3 });
      return rockPeak(rng, x, z, { r: range(rng, 2.6, 4.2), h: range(rng, 13, 21), lean: 0.12, yaw, sides: 5, col: [0.10, 0.125, 0.115], moss: (px, py, pz, nx, ny) => (ny > 0.45 ? 0.55 : 0.15) });
    });
  },
  code(rng) {
    return ringArc(22, 39, 47, 12, rng, ({ i, x, z, yaw }) => {
      if (i % 5 === 2) return silhouetteTorii(x, z, { w: range(rng, 6.8, 9.2), h: range(rng, 11, 15.5), yaw, col: [0.045, 0.068, 0.056], capCol: [0.08, 0.18, 0.11] });
      return ruinedFrame(rng, x, z, { w: range(rng, 4.8, 7.8), d: range(rng, 2.4, 3.8), h: range(rng, 11, 18.5), lean: 0.05, yaw, col: [0.05, 0.072, 0.06], rimCol: [0.09, 0.19, 0.115] });
    });
  },
  veil(rng) {
    return ringArc(22, 37, 44.5, 12, rng, ({ i, x, z, yaw }) => {
      if (i % 4 === 1) return rockPeak(rng, x, z, { r: range(rng, 2.2, 3.6), h: range(rng, 10, 16.5), lean: 0.24, yaw, sides: 4, col: [0.11, 0.115, 0.125] });
      return ruinedFrame(rng, x, z, { w: range(rng, 5.2, 8.6), d: range(rng, 2.8, 4.2), h: range(rng, 10, 17.5), lean: 0.16, yaw, col: [0.11, 0.112, 0.12], rimCol: [0.16, 0.165, 0.18] });
    });
  },
  foundry(rng) {
    return ringArc(22, 42, 50, 14, rng, ({ i, x, z, yaw }) => {
      if (i % 2 === 0) return blastStack(x, z, { r: range(rng, 1.3, 2.1), h: range(rng, 13, 18.5), yaw, col: [0.085, 0.08, 0.082], lipCol: [0.24, 0.09, 0.035] });
      return ruinedFrame(rng, x, z, { w: range(rng, 5.4, 8.2), d: range(rng, 3.0, 4.4), h: range(rng, 10, 15.5), lean: 0.06, yaw, col: [0.09, 0.085, 0.088], rimCol: [0.18, 0.11, 0.06] });
    });
  },
};

/**
 * Build carved low-poly far skyline geometry for realm `kind`. Returns an empty array if unknown.
 */
export function buildSkylineGeos(kind, opts = {}) {
  const build = BUILDERS[kind];
  if (!build) return [];
  const seedOffset = [...String(kind)].reduce((a, c) => a * 31 + c.charCodeAt(0), 17);
  const rng = mulberry32(CONFIG.seed + 9103 + seedOffset);
  return build(rng, opts);
}

/**
 * Attach a merged static non-shadow-casting `skyline` mesh AFTER `markCaster(group)` so distant
 * biome silhouettes cost zero extra shadow tris or bones.
 */
export function addSkyline(group, kind, mat, opts = {}) {
  const geos = buildSkylineGeos(kind, opts);
  if (!geos.length || !mat || !group) return null;
  const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
  mesh.name = 'skyline';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  group.add(mesh);
  return mesh;
}
