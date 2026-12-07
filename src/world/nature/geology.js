import * as THREE from 'three';
import { fbm2, hash2, range } from '../../core/rng.js';
import { TAU } from '../../core/math.js';
import { FLAG } from '../../render/materials.js';
import { prep, lumpy, carve, paint, mul, STONE } from '../forest.js';

/**
 * Procedural 20-Category Geological Formation Library (`src/world/nature/geology.js`).
 * Builds angular faceted stones, layered sedimentary cliffs, volcanic obsidian/lava fissures,
 * snow-capped highland crags, crystal quartz outcrops, floating rift stones, and rock arches.
 */

export const GEOLOGY_TYPES = Object.freeze([
  { id: 'small_stones', name: 'Small Stone Cluster', category: 'rock', colliderR: 0, decorative: true },
  { id: 'medium_rocks', name: 'Medium Angular Rock', category: 'rock', colliderR: 0.95 },
  { id: 'large_boulder', name: 'Large Monolithic Boulder', category: 'rock', colliderR: 1.85 },
  { id: 'boulder_cluster', name: 'Multi-Boulder Cluster', category: 'rock', colliderR: 2.4 },
  { id: 'moss_rock', name: 'Moss-Draped Forest Rock', category: 'rock', colliderR: 1.25 },
  { id: 'layered_sedimentary', name: 'Layered Sedimentary Outcrop', category: 'rock', colliderR: 1.7 },
  { id: 'sharp_mountain_rock', name: 'Sharp Mountain Spike', category: 'rock', colliderR: 1.6 },
  { id: 'natural_stone_pillar', name: 'Natural Stone Pillar', category: 'rock', colliderR: 1.35 },
  { id: 'cliff_face', name: 'Sheer Cliff Wall Face', category: 'rock', colliderR: 3.2 },
  { id: 'broken_cliff', name: 'Broken Faulted Cliff', category: 'rock', colliderR: 2.6 },
  { id: 'rocky_outcrop', name: 'Rocky Terrain Outcrop', category: 'rock', colliderR: 2.0 },
  { id: 'cave_rock_formation', name: 'Cavern Overhang Rocks', category: 'rock', colliderR: 2.4 },
  { id: 'riverbank_rock', name: 'Wet Riverbank Stone', category: 'rock', colliderR: 1.15 },
  { id: 'snow_rock', name: 'Snow-Crowned Alpine Rock', category: 'rock', colliderR: 1.7 },
  { id: 'obsidian_rock', name: 'Volcanic Obsidian Spire', category: 'rock', colliderR: 1.45 },
  { id: 'fractured_lava_rock', name: 'Fractured Lava Rock', category: 'rock', colliderR: 1.65 },
  { id: 'crystal_rock', name: 'Crystal-Bearing Outcrop', category: 'rock', colliderR: 1.55 },
  { id: 'floating_rock', name: 'Floating Dimensional Rock', category: 'rock', colliderR: 0.9 },
  { id: 'stone_rubble', name: 'Talus & Stone Rubble', category: 'rock', colliderR: 0, decorative: true },
  { id: 'natural_rock_arch', name: 'Natural Stone Arch', category: 'rock', colliderR: 1.1, arch: true },
]);

export const GEOLOGY_BY_ID = Object.freeze(Object.fromEntries(GEOLOGY_TYPES.map((g) => [g.id, g])));

function angularRock(rng, r, sx, sy, sz, seed) {
  const g = prep(new THREE.IcosahedronGeometry(r, 1));
  lumpy(g, r * 0.42, 1.35 / Math.max(0.3, r), seed);
  g.scale(sx, sy, sz);
  g.rotateY(rng() * TAU);
  return g;
}

/**
 * Build any of the 20 Geological Formations at world `(x, z)` with `scale` & `yaw`.
 * Returns `{ stones, glow }` where `stones` uses `carve()` and `glow` uses `paint(..., FLAG.ART_PROP)`.
 */
export function buildGeologyByType(typeId, rng, x, z, { scale = 1.0, yaw = null, mossOverride = null } = {}) {
  const s = scale;
  const rotY = yaw ?? rng() * TAU;
  const seed = rng() * 99;
  const stones = [];
  const glow = [];

  const placeRock = (g, col = STONE, mossVal = 0.25, ink = 0.95) => {
    carve(g, {
      col: (px, py, pz) => mul(col, 0.66 + 0.50 * fbm2(px * 1.1 + x, pz * 1.1 + py * 0.7, 2)),
      moss: (_px, py, _pz, _nx, ny) => {
        const mBase = mossOverride ?? mossVal;
        return mBase > 0 ? mBase * (ny > 0.3 ? 0.95 : py < 0.5 ? 0.6 : 0.15) : 0;
      },
      ink,
      edge: (_px, _py, _pz, _nx, ny) => (ny > 0.35 && ny < 0.92 ? 0.75 : 0),
      ao: (_px, py) => 0.48 + 0.52 * Math.min(1, Math.max(0, py / Math.max(0.5, 2.2 * s))),
    });
    stones.push(g);
  };

  switch (typeId) {
    case 'small_stones': {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + rng();
        const d = range(rng, 0.35, 1.35) * s;
        const r = range(rng, 0.16, 0.34) * s;
        const g = angularRock(rng, r, 1.25, 0.62, 0.95, seed + i * 7);
        g.translate(Math.cos(a) * d, r * 0.22, Math.sin(a) * d);
        placeRock(g, STONE, 0.2, 0.85);
      }
      break;
    }
    case 'medium_rocks': {
      const r = 0.95 * s;
      const g = angularRock(rng, r, 1.2, 0.82, 1.0, seed);
      g.translate(0, r * 0.40, 0);
      placeRock(g, STONE, 0.22, 0.95);
      break;
    }
    case 'large_boulder': {
      const r = 1.95 * s;
      const g = angularRock(rng, r, 1.25, 0.88, 1.05, seed);
      g.translate(0, r * 0.48, 0);
      placeRock(g, STONE, 0.30, 1.0);
      break;
    }
    case 'boulder_cluster': {
      const mainR = 1.85 * s;
      const main = angularRock(rng, mainR, 1.15, 0.95, 1.05, seed);
      main.translate(0, mainR * 0.5, 0);
      placeRock(main, STONE, 0.32, 1.0);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + 0.5;
        const sr = range(rng, 0.8, 1.25) * s;
        const sg = angularRock(rng, sr, 1.2, 0.72, 1.0, seed + i * 13);
        sg.translate(Math.cos(a) * (mainR * 0.85), sr * 0.32, Math.sin(a) * (mainR * 0.85));
        placeRock(sg, mul(STONE, 0.92), 0.38, 0.92);
      }
      break;
    }
    case 'moss_rock': {
      const r = 1.35 * s;
      const g = angularRock(rng, r, 1.35, 0.68, 1.15, seed);
      g.translate(0, r * 0.30, 0);
      placeRock(g, [0.13, 0.16, 0.15], 0.92, 0.95);
      break;
    }
    case 'layered_sedimentary': {
      for (let k = 0; k < 4; k++) {
        const w = (2.8 - k * 0.48) * s;
        const d = (2.1 - k * 0.34) * s;
        const h = range(rng, 0.36, 0.56) * s;
        const g = prep(new THREE.BoxGeometry(w, h, d, 2, 1, 2));
        lumpy(g, 0.14 * s, 1.1 / s, seed + k * 9);
        g.rotateY(rotY + (k - 1.5) * 0.12);
        g.translate((k - 1.5) * 0.18 * s, h * 0.5 + k * 0.42 * s, 0);
        placeRock(g, [0.18, 0.17, 0.16], 0.18, 1.0);
      }
      break;
    }
    case 'sharp_mountain_rock': {
      const g = prep(new THREE.ConeGeometry(1.5 * s, 4.4 * s, 5, 2));
      lumpy(g, 0.28 * s, 0.8 / s, seed);
      g.rotateZ((rng() - 0.5) * 0.25);
      g.rotateY(rotY);
      g.translate(0, 1.9 * s, 0);
      placeRock(g, [0.15, 0.16, 0.20], 0.08, 1.05);
      break;
    }
    case 'natural_stone_pillar': {
      const colH = 5.4 * s;
      const body = prep(new THREE.CylinderGeometry(0.75 * s, 1.15 * s, colH, 6, 4));
      lumpy(body, 0.24 * s, 0.9 / s, seed);
      body.translate(0, colH * 0.46, 0);
      placeRock(body, [0.16, 0.17, 0.21], 0.22, 1.05);
      const cap = angularRock(rng, 1.1 * s, 1.25, 0.55, 1.15, seed + 17);
      cap.translate(0, colH * 0.92, 0);
      placeRock(cap, [0.18, 0.19, 0.22], 0.4, 1.0);
      break;
    }
    case 'cliff_face': {
      for (let i = 0; i < 3; i++) {
        const w = (3.4 + (i % 2) * 0.8) * s;
        const h = (5.2 + i * 1.4) * s;
        const d = (2.6 + (i % 2) * 0.6) * s;
        const b = prep(new THREE.BoxGeometry(w, h, d, 2, 3, 2));
        lumpy(b, 0.42 * s, 0.55 / s, seed + i * 11);
        b.translate((i - 1) * 2.1 * s, h * 0.44, ((i % 2) - 0.5) * 0.7 * s);
        b.rotateY(rotY);
        placeRock(b, [0.13, 0.14, 0.17], 0.2, 1.0);
      }
      break;
    }
    case 'broken_cliff': {
      const main = prep(new THREE.BoxGeometry(4.2 * s, 4.8 * s, 2.8 * s, 2, 3, 2));
      lumpy(main, 0.45 * s, 0.65 / s, seed);
      main.rotateZ(0.24);
      main.rotateY(rotY);
      main.translate(0, 2.1 * s, 0);
      placeRock(main, [0.14, 0.14, 0.16], 0.12, 1.0);
      for (let j = 0; j < 2; j++) {
        const shard = angularRock(rng, 1.1 * s, 1.4, 0.65, 1.1, seed + 25 + j);
        shard.translate((j === 0 ? -1.8 : 1.9) * s, 0.45 * s, 1.2 * s);
        placeRock(shard, [0.13, 0.13, 0.15], 0.1, 0.95);
      }
      break;
    }
    case 'rocky_outcrop': {
      const base = angularRock(rng, 1.8 * s, 1.6, 0.75, 1.2, seed);
      base.rotateZ(-0.22);
      base.rotateY(rotY);
      base.translate(0, 0.7 * s, 0);
      placeRock(base, [0.16, 0.16, 0.18], 0.25, 0.98);
      break;
    }
    case 'cave_rock_formation': {
      for (const sx of [-1, 1]) {
        const pier = prep(new THREE.ConeGeometry(1.55 * s, 4.6 * s, 6, 2));
        lumpy(pier, 0.35 * s, 0.7 / s, seed + sx);
        pier.translate(sx * 1.95 * s, 2.0 * s, 0);
        pier.rotateZ(sx * -0.18);
        pier.rotateY(rotY);
        placeRock(pier, [0.11, 0.12, 0.14], 0.38, 1.0);
      }
      const lintel = angularRock(rng, 1.9 * s, 1.85, 0.62, 1.15, seed + 31);
      lintel.rotateY(rotY);
      lintel.translate(0, 3.65 * s, 0);
      placeRock(lintel, [0.12, 0.13, 0.15], 0.42, 1.0);
      break;
    }
    case 'riverbank_rock': {
      const r = 1.15 * s;
      const g = angularRock(rng, r, 1.45, 0.56, 1.15, seed);
      g.translate(0, r * 0.22, 0);
      placeRock(g, [0.11, 0.15, 0.18], 0.45, 1.12);
      break;
    }
    case 'snow_rock': {
      const r = 1.6 * s;
      const rock = angularRock(rng, r, 1.25, 1.1, 1.1, seed);
      rock.translate(0, r * 0.55, 0);
      carve(rock, {
        col: (px, py, pz, _nx, ny) => mul(ny > 0.42 ? [0.68, 0.76, 0.86] : [0.20, 0.24, 0.30], 0.78 + 0.35 * fbm2(px, pz + py, 2)),
        moss: 0,
        ink: 1.05,
        edge: (_px, _py, _pz, _nx, ny) => (ny > 0.4 ? 0.9 : 0.4),
        ao: (_px, py) => 0.55 + 0.45 * Math.min(1, py / (2.5 * s)),
      });
      stones.push(rock);
      break;
    }
    case 'obsidian_rock': {
      for (let i = 0; i < 3; i++) {
        const h = (i === 0 ? 4.2 : 2.7) * s;
        const w = (i === 0 ? 0.92 : 0.64) * s;
        const g = prep(new THREE.ConeGeometry(w, h, 4, 1));
        g.rotateZ((i - 1) * 0.26);
        g.rotateY(rotY + i * 0.8);
        g.translate((i - 1) * 0.65 * s, h * 0.42, (i === 2 ? 0.4 : -0.2) * s);
        placeRock(g, [0.06, 0.05, 0.09], 0, 1.25);
      }
      break;
    }
    case 'fractured_lava_rock': {
      const r = 1.55 * s;
      const slab = angularRock(rng, r, 1.35, 0.72, 1.15, seed);
      slab.translate(0, r * 0.36, 0);
      placeRock(slab, [0.09, 0.06, 0.06], 0, 1.1);
      const core = prep(new THREE.IcosahedronGeometry(0.92 * s, 0));
      core.scale(1.15, 0.52, 1.0);
      core.translate(0, 0.38 * s, 0);
      paint(core, {
        col: (px, _py, pz) => mul([1.35, 0.44, 0.08], 0.8 + 0.35 * hash2(px * 6, pz * 6)),
        flag: FLAG.ART_PROP,
        ao: () => 1.0,
      });
      glow.push(core);
      break;
    }
    case 'crystal_rock': {
      const base = angularRock(rng, 1.35 * s, 1.3, 0.68, 1.15, seed);
      base.translate(0, 0.42 * s, 0);
      placeRock(base, [0.14, 0.16, 0.22], 0.15, 1.0);
      for (let i = 0; i < 4; i++) {
        const h = range(rng, 1.4, 2.7) * s;
        const shard = prep(new THREE.ConeGeometry(0.28 * s, h, 5));
        shard.rotateZ((rng() - 0.5) * 0.65);
        shard.rotateX((rng() - 0.5) * 0.55);
        shard.translate((rng() - 0.5) * 0.9 * s, h * 0.48 + 0.35 * s, (rng() - 0.5) * 0.9 * s);
        paint(shard, { col: i % 2 === 0 ? [0.34, 0.84, 1.22] : [0.58, 0.46, 1.24], flag: FLAG.ART_PROP, ao: () => 1.0 });
        glow.push(shard);
      }
      break;
    }
    case 'floating_rock': {
      const hoverY = 2.6 * s;
      const body = angularRock(rng, 1.25 * s, 1.15, 1.05, 1.0, seed);
      body.translate(0, hoverY, 0);
      placeRock(body, [0.12, 0.10, 0.18], 0, 1.15);
      const core = prep(new THREE.OctahedronGeometry(0.45 * s, 0));
      core.translate(0, hoverY - 0.95 * s, 0);
      paint(core, { col: [0.76, 0.42, 1.32], flag: FLAG.ART_PROP, ao: () => 1.0 });
      glow.push(core);
      for (let k = 0; k < 2; k++) {
        const chip = angularRock(rng, 0.38 * s, 1, 1, 1, seed + 41 + k);
        chip.translate((k === 0 ? -1.4 : 1.4) * s, hoverY + (k === 0 ? 0.5 : -0.3) * s, 0.6 * s);
        placeRock(chip, [0.14, 0.12, 0.22], 0, 1.05);
      }
      break;
    }
    case 'stone_rubble': {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + rng() * 0.4;
        const d = range(rng, 0.25, 1.75) * s;
        const rw = range(rng, 0.26, 0.58) * s;
        const g = prep(new THREE.BoxGeometry(rw * 1.4, rw * 0.55, rw));
        g.rotateY(rng() * TAU);
        g.rotateZ((rng() - 0.5) * 0.35);
        g.translate(Math.cos(a) * d, rw * 0.22, Math.sin(a) * d);
        placeRock(g, [0.15, 0.15, 0.17], 0.18, 0.9);
      }
      break;
    }
    case 'natural_rock_arch': {
      const span = 3.2 * s;
      const archH = 4.6 * s;
      for (const sx of [-1, 1]) {
        const pillar = prep(new THREE.CylinderGeometry(0.85 * s, 1.28 * s, archH, 6, 3));
        lumpy(pillar, 0.28 * s, 0.85 / s, seed + sx);
        pillar.translate(sx * span, archH * 0.45, 0);
        pillar.rotateZ(sx * -0.14);
        pillar.rotateY(rotY);
        placeRock(pillar, [0.14, 0.15, 0.18], 0.24, 1.0);
      }
      const crown = angularRock(rng, 1.55 * s, 2.4, 0.58, 0.95, seed + 55);
      crown.rotateY(rotY);
      crown.translate(0, archH * 0.92, 0);
      placeRock(crown, [0.15, 0.16, 0.19], 0.26, 1.0);
      break;
    }
    default: {
      const r = 1.2 * s;
      const g = angularRock(rng, r, 1.2, 0.85, 1.0, seed);
      g.translate(0, r * 0.4, 0);
      placeRock(g, STONE, 0.25, 0.95);
    }
  }

  for (const g of stones) g.translate(x, 0, z);
  for (const g of glow) g.translate(x, 0, z);
  return { stones, glow };
}
