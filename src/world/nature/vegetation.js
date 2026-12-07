import * as THREE from 'three';
import { hash2, range } from '../../core/rng.js';
import { TAU } from '../../core/math.js';
import { FLAG } from '../../render/materials.js';
import { prep, lumpy, paint, mul, BARK } from '../forest.js';

/**
 * Procedural 22-Category Small Vegetation & Undergrowth Library (`src/world/nature/vegetation.js`).
 * Builds wind-responsive foliage, flowers, mushrooms, reeds, hanging ivy, moss carpets,
 * dry dead brush, charred brambles, crystalline sprouts & luminescent supernatural plants.
 */

export const VEGETATION_TYPES = Object.freeze([
  { id: 'ferns', name: 'Woodland Ferns', category: 'vegetation' },
  { id: 'broad_bush', name: 'Broad-Leaf Bush', category: 'vegetation' },
  { id: 'thorn_bush', name: 'Gnarled Thorn Bush', category: 'vegetation' },
  { id: 'dense_shrub', name: 'Compact Shrubs', category: 'vegetation' },
  { id: 'sapling', name: 'Young Forest Sapling', category: 'vegetation' },
  { id: 'wildflowers', name: 'Wildflower Patch', category: 'vegetation' },
  { id: 'white_flowers', name: 'Moonlit White Flowers', category: 'vegetation' },
  { id: 'red_flowers', name: 'Crimson Shrine Flowers', category: 'vegetation' },
  { id: 'blue_flowers', name: 'Azure Starflowers', category: 'vegetation' },
  { id: 'mushrooms', name: 'Woodland Mushroom Cluster', category: 'vegetation' },
  { id: 'glow_mushrooms', name: 'Bioluminescent Mushrooms', category: 'vegetation' },
  { id: 'reeds', name: 'Shoreline Reeds', category: 'vegetation' },
  { id: 'cattails', name: 'Wetland Cattails', category: 'vegetation' },
  { id: 'hanging_ivy', name: 'Hanging Ivy Drape', category: 'vegetation' },
  { id: 'ground_moss', name: 'Ground Moss Carpet', category: 'vegetation' },
  { id: 'climbing_vines', name: 'Twining Vine Stems', category: 'vegetation' },
  { id: 'twisted_roots', name: 'Gnarled Surface Roots', category: 'vegetation' },
  { id: 'dry_dead_veg', name: 'Dry Dead Scrub', category: 'vegetation' },
  { id: 'snow_shrubs', name: 'Frost-Rimed Snow Shrub', category: 'vegetation' },
  { id: 'burned_bushes', name: 'Scorched Ember Bush', category: 'vegetation' },
  { id: 'crystalline_veg', name: 'Crystalline Quartz Sprouts', category: 'vegetation' },
  { id: 'glow_supernatural_plants', name: 'Astral Glowing Flora', category: 'vegetation' },
]);

export const VEGETATION_BY_ID = Object.freeze(Object.fromEntries(VEGETATION_TYPES.map((v) => [v.id, v])));

function flowerClump(rng, x, z, s, petalCol, stemCol = [0.11, 0.21, 0.11]) {
  const parts = [];
  const count = 6;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + rng() * 0.4;
    const d = range(rng, 0.12, 0.52) * s;
    const h = range(rng, 0.28, 0.56) * s;
    const stem = prep(new THREE.BoxGeometry(0.05 * s, h, 0.05 * s));
    stem.translate(Math.cos(a) * d, h * 0.5, Math.sin(a) * d);
    paint(stem, { col: stemCol, flag: FLAG.LEAF, sway: 0.45, ao: 0.72 });
    parts.push(stem);
    const bloom = prep(new THREE.OctahedronGeometry(0.12 * s, 0));
    bloom.scale(1.1, 0.55, 1.1);
    bloom.translate(Math.cos(a) * d, h + 0.05 * s, Math.sin(a) * d);
    paint(bloom, {
      col: (_px, _py, pz) => mul(petalCol, 0.8 + 0.35 * hash2(pz * 13 + x, d * 17 + z)),
      flag: FLAG.LEAF,
      sway: 0.65,
      ao: 0.94,
    });
    parts.push(bloom);
  }
  return parts;
}

/**
 * Instantiate any of the 22 Vegetation Categories at `(x, z)` with `scale` & `yaw`.
 * Returns `{ woods, glow }` (woods painted for foliage shader; glow unlit glowing buds).
 */
export function buildVegetationByType(typeId, rng, x, z, { scale = 1.0, yaw = null, windScale = 1.0 } = {}) {
  const s = scale;
  const rotY = yaw ?? rng() * TAU;
  const parts = [];
  const glow = [];
  const ws = Math.max(0.15, windScale);

  switch (typeId) {
    case 'ferns': {
      const n = 6;
      for (let i = 0; i < n; i++) {
        const a = rotY + (i / n) * TAU + range(rng, -0.2, 0.2);
        const len = range(rng, 0.72, 1.15) * s;
        const frond = prep(new THREE.BoxGeometry(0.24 * s, 0.04 * s, len, 1, 1, 3));
        const p = frond.attributes.position;
        for (let k = 0; k < p.count; k++) {
          const u = (p.getZ(k) / len) + 0.5;
          p.setY(k, p.getY(k) + Math.sin(u * Math.PI * 0.88) * 0.38 * s);
          p.setX(k, p.getX(k) * (1 - 0.65 * u));
        }
        frond.translate(0, 0.06 * s, len * 0.45);
        frond.rotateY(a);
        paint(frond, {
          col: (px, _py, pz) => mul([0.15, 0.29, 0.13], 0.72 + 0.45 * hash2(px * 7, pz * 7)),
          flag: FLAG.LEAF,
          sway: 0.45 * ws,
          ao: 0.72,
        });
        parts.push(frond);
      }
      break;
    }
    case 'broad_bush': {
      for (let i = 0; i < 4; i++) {
        const r = range(rng, 0.46, 0.78) * s;
        const g = prep(new THREE.IcosahedronGeometry(r, 1));
        g.scale(1.15, 0.72, 1.05);
        lumpy(g, r * 0.32, 1.8 / Math.max(0.4, s), rng() * 60);
        const a = (i / 4) * TAU + rotY;
        const d = i === 0 ? 0 : 0.48 * s;
        g.translate(Math.cos(a) * d, r * 0.42, Math.sin(a) * d);
        paint(g, {
          col: (px, _py, pz) => mul([0.13, 0.25, 0.12], 0.68 + 0.5 * hash2(px * 9, pz * 9)),
          flag: FLAG.LEAF,
          sway: 0.38 * ws,
          ao: (_px, py) => 0.48 + 0.52 * Math.min(1, py / (1.1 * s)),
        });
        parts.push(g);
      }
      break;
    }
    case 'thorn_bush': {
      for (let i = 0; i < 6; i++) {
        const len = range(rng, 0.85, 1.45) * s;
        const cane = prep(new THREE.CylinderGeometry(0.025 * s, 0.055 * s, len, 4, 2));
        cane.translate(0, len * 0.5, 0);
        cane.rotateZ(range(rng, 0.35, 0.85));
        cane.rotateY((i / 6) * TAU + rotY);
        paint(cane, { col: [0.14, 0.11, 0.09], flag: FLAG.STONE, sway: 0.18 * ws, ao: 0.72 });
        parts.push(cane);
      }
      for (let j = 0; j < 2; j++) {
        const g = prep(new THREE.IcosahedronGeometry(0.38 * s, 1));
        g.scale(1.2, 0.65, 1.1);
        g.translate((j === 0 ? -0.25 : 0.25) * s, 0.45 * s, 0);
        paint(g, { col: [0.16, 0.14, 0.10], flag: FLAG.LEAF, sway: 0.28 * ws, ao: 0.7 });
        parts.push(g);
      }
      break;
    }
    case 'dense_shrub': {
      for (let i = 0; i < 3; i++) {
        const r = range(rng, 0.36, 0.54) * s;
        const g = prep(new THREE.IcosahedronGeometry(r, 1));
        g.scale(1.25, 0.58, 1.15);
        g.translate((i - 1) * 0.38 * s, r * 0.34, ((i % 2) - 0.5) * 0.24 * s);
        paint(g, { col: [0.11, 0.22, 0.13], flag: FLAG.LEAF, sway: 0.30 * ws, ao: 0.76 });
        parts.push(g);
      }
      break;
    }
    case 'sapling': {
      const h = 1.65 * s;
      const stem = prep(new THREE.CylinderGeometry(0.03 * s, 0.07 * s, h, 5));
      stem.translate(0, h * 0.5, 0);
      paint(stem, { col: BARK, flag: FLAG.STONE, sway: 0.22 * ws, ao: 0.7 });
      parts.push(stem);
      const crown = prep(new THREE.IcosahedronGeometry(0.55 * s, 1));
      crown.scale(1, 1.15, 1);
      crown.translate(0, h * 0.96, 0);
      paint(crown, { col: [0.18, 0.31, 0.14], flag: FLAG.LEAF, sway: 0.55 * ws, ao: 0.85 });
      parts.push(crown);
      break;
    }
    case 'wildflowers':
      parts.push(...flowerClump(rng, x, z, s, [0.85, 0.68, 0.22]));
      break;
    case 'white_flowers':
      parts.push(...flowerClump(rng, x, z, s, [0.82, 0.86, 0.90]));
      break;
    case 'red_flowers':
      parts.push(...flowerClump(rng, x, z, s, [0.88, 0.18, 0.16]));
      break;
    case 'blue_flowers':
      parts.push(...flowerClump(rng, x, z, s, [0.28, 0.64, 1.05]));
      break;
    case 'mushrooms':
    case 'glow_mushrooms': {
      const isGlow = typeId === 'glow_mushrooms';
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + rotY;
        const d = i === 0 ? 0 : range(rng, 0.18, 0.42) * s;
        const h = range(rng, 0.20, 0.42) * s;
        const cr = range(rng, 0.14, 0.26) * s;
        const stalk = prep(new THREE.CylinderGeometry(cr * 0.26, cr * 0.36, h, 5));
        stalk.translate(Math.cos(a) * d, h * 0.5, Math.sin(a) * d);
        paint(stalk, { col: [0.46, 0.44, 0.40], flag: FLAG.STONE, sway: 0.05, ao: 0.8 });
        parts.push(stalk);
        const cap = prep(new THREE.ConeGeometry(cr, cr * 0.72, 6));
        cap.translate(Math.cos(a) * d, h + cr * 0.22, Math.sin(a) * d);
        if (isGlow) {
          paint(cap, { col: [0.34, 1.15, 0.92], flag: FLAG.ART_PROP, sway: 0.08, ao: () => 1.0 });
          glow.push(cap);
        } else {
          paint(cap, { col: [0.42, 0.20, 0.14], flag: FLAG.STONE, sway: 0.08, ao: 0.88 });
          parts.push(cap);
        }
      }
      break;
    }
    case 'reeds':
    case 'cattails': {
      const hasHeads = typeId === 'cattails';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + rng() * 0.3;
        const d = range(rng, 0.08, 0.45) * s;
        const h = range(rng, 0.95, 1.75) * s;
        const blade = prep(new THREE.BoxGeometry(0.05 * s, h, 0.03 * s));
        blade.translate(Math.cos(a) * d, h * 0.5, Math.sin(a) * d);
        blade.rotateZ((rng() - 0.5) * 0.14);
        paint(blade, {
          col: [0.14, 0.24, 0.12],
          flag: FLAG.LEAF,
          sway: (_px, py) => 0.75 * ws * (py / h),
          ao: 0.78,
        });
        parts.push(blade);
        if (hasHeads && i % 2 === 0) {
          const head = prep(new THREE.CylinderGeometry(0.045 * s, 0.045 * s, 0.24 * s, 5));
          head.translate(Math.cos(a) * d, h * 0.85, Math.sin(a) * d);
          paint(head, { col: [0.28, 0.15, 0.08], flag: FLAG.STONE, sway: 0.65 * ws, ao: 0.86 });
          parts.push(head);
        }
      }
      break;
    }
    case 'hanging_ivy': {
      for (let i = 0; i < 4; i++) {
        const L = range(rng, 1.1, 2.2) * s;
        const drape = prep(new THREE.ConeGeometry(0.14 * s, L, 4, 2));
        drape.rotateX(Math.PI);
        drape.translate((i - 1.5) * 0.28 * s, 2.2 * s - L * 0.48, 0);
        paint(drape, { col: [0.12, 0.26, 0.13], flag: FLAG.LEAF, sway: 0.95 * ws, ao: 0.8 });
        parts.push(drape);
      }
      break;
    }
    case 'ground_moss': {
      for (let i = 0; i < 3; i++) {
        const r = range(rng, 0.42, 0.72) * s;
        const g = prep(new THREE.IcosahedronGeometry(r, 1));
        g.scale(1.4, 0.22, 1.25);
        g.translate((i - 1) * 0.45 * s, 0.06 * s, ((i % 2) - 0.5) * 0.35 * s);
        paint(g, { col: [0.10, 0.25, 0.12], flag: FLAG.LEAF, sway: 0.08, ao: 0.86 });
        parts.push(g);
      }
      break;
    }
    case 'climbing_vines': {
      for (let i = 0; i < 3; i++) {
        const h = range(rng, 1.5, 2.6) * s;
        const v = prep(new THREE.CylinderGeometry(0.04 * s, 0.06 * s, h, 4, 3));
        v.translate((i - 1) * 0.18 * s, h * 0.5, (i % 2) * 0.12 * s);
        v.rotateZ((i - 1) * 0.12);
        paint(v, { col: [0.12, 0.24, 0.11], flag: FLAG.LEAF, sway: 0.32 * ws, ao: 0.78 });
        parts.push(v);
      }
      break;
    }
    case 'twisted_roots': {
      for (let i = 0; i < 4; i++) {
        const L = range(rng, 1.1, 1.9) * s;
        const g = prep(new THREE.CylinderGeometry(0.04 * s, 0.14 * s, L, 5, 2));
        lumpy(g, 0.06 * s, 2.4, rng() * 20);
        g.rotateX(Math.PI * 0.5 + 0.16);
        g.translate(0, 0.12 * s, L * 0.42);
        g.rotateY(rotY + (i / 4) * TAU);
        paint(g, { col: BARK, flag: FLAG.STONE, sway: 0, ao: 0.62 });
        parts.push(g);
      }
      break;
    }
    case 'dry_dead_veg': {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + rotY;
        const h = range(rng, 0.36, 0.75) * s;
        const twig = prep(new THREE.BoxGeometry(0.06 * s, h, 0.05 * s));
        twig.translate(Math.cos(a) * 0.18 * s, h * 0.45, Math.sin(a) * 0.18 * s);
        twig.rotateZ((rng() - 0.5) * 0.65);
        paint(twig, { col: [0.24, 0.19, 0.13], flag: FLAG.STONE, sway: 0.25 * ws, ao: 0.72 });
        parts.push(twig);
      }
      break;
    }
    case 'snow_shrubs': {
      for (let i = 0; i < 3; i++) {
        const r = range(rng, 0.36, 0.55) * s;
        const g = prep(new THREE.IcosahedronGeometry(r, 1));
        g.scale(1.2, 0.65, 1.1);
        g.translate((i - 1) * 0.34 * s, r * 0.36, ((i % 2) - 0.5) * 0.22 * s);
        paint(g, {
          col: (_px, py) => (py > r * 0.38 ? [0.64, 0.74, 0.86] : [0.12, 0.20, 0.18]),
          flag: FLAG.LEAF,
          sway: 0.24 * ws,
          ao: 0.84,
        });
        parts.push(g);
      }
      break;
    }
    case 'burned_bushes': {
      for (let i = 0; i < 5; i++) {
        const h = range(rng, 0.45, 0.85) * s;
        const g = prep(new THREE.ConeGeometry(0.11 * s, h, 4));
        g.translate((i - 2) * 0.16 * s, h * 0.45, ((i % 2) - 0.5) * 0.18 * s);
        g.rotateZ((rng() - 0.5) * 0.55);
        paint(g, { col: i === 2 ? [0.95, 0.34, 0.08] : [0.08, 0.07, 0.07], flag: FLAG.STONE, sway: 0.1, ao: 0.68 });
        parts.push(g);
      }
      break;
    }
    case 'crystalline_veg': {
      for (let i = 0; i < 4; i++) {
        const h = range(rng, 0.42, 0.88) * s;
        const p = prep(new THREE.OctahedronGeometry(0.14 * s, 0));
        p.scale(0.65, h / (0.28 * s), 0.65);
        p.rotateZ((rng() - 0.5) * 0.42);
        p.translate((i - 1.5) * 0.22 * s, h * 0.42, ((i % 2) - 0.5) * 0.16 * s);
        paint(p, { col: [0.34, 0.86, 1.18], flag: FLAG.ART_PROP, sway: 0.05, ao: () => 1.0 });
        glow.push(p);
      }
      break;
    }
    case 'glow_supernatural_plants': {
      for (let i = 0; i < 4; i++) {
        const h = range(rng, 0.52, 0.96) * s;
        const frond = prep(new THREE.ConeGeometry(0.16 * s, h, 4));
        frond.rotateZ((i - 1.5) * 0.32);
        frond.translate((i - 1.5) * 0.20 * s, h * 0.45, 0);
        paint(frond, { col: i % 2 === 0 ? [0.76, 0.42, 1.28] : [0.38, 1.05, 0.86], flag: FLAG.ART_PROP, sway: 0.45 * ws, ao: () => 1.0 });
        glow.push(frond);
      }
      break;
    }
    default:
      return buildVegetationByType('ferns', rng, x, z, { scale, yaw, windScale });
  }

  for (const g of parts) g.translate(x, 0, z);
  for (const g of glow) g.translate(x, 0, z);
  return { woods: parts, glow };
}
