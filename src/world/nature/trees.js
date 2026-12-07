import * as THREE from 'three';
import { fbm2, hash2, range } from '../../core/rng.js';
import { TAU } from '../../core/math.js';
import { FLAG } from '../../render/materials.js';
import { prep, lumpy, paint, mul, BARK, buildOak, buildPine, growOn } from '../forest.js';
import { DEAD_WOOD } from '../undergrowth.js';

/**
 * Procedural 18-Category Dark-Fantasy Tree Library (`src/world/nature/trees.js`).
 * Deterministic multi-variant tree geometry builders formatted identically for `dragonObjectMaterial`
 * (`fadeNearPlayer: true`) across Open World ecosystems, Testing Sandbox, and World Creator.
 */

export const TREE_TYPES = Object.freeze([
  { id: 'ancient_oak', name: 'Ancient Dark Oak', category: 'tree', colliderR: 0.56, spotR: 3.4, regions: ['wilds', 'refuge', 'cinderwood', 'city'] },
  { id: 'twisted_oak', name: 'Large Twisted Oak', category: 'tree', colliderR: 0.58, spotR: 3.6, regions: ['wilds', 'cinderwood', 'veil'] },
  { id: 'medieval_pine', name: 'Medieval Pine Tree', category: 'tree', colliderR: 0.40, spotR: 2.4, regions: ['refuge', 'cinderwood', 'code', 'foundry'] },
  { id: 'tall_fir', name: 'Tall Conifer Fir', category: 'tree', colliderR: 0.42, spotR: 2.3, regions: ['refuge', 'cinderwood', 'grove', 'ring', 'foundry'] },
  { id: 'dead_leafless', name: 'Dead Leafless Tree', category: 'tree', colliderR: 0.44, spotR: 2.0, regions: ['wilds', 'ash', 'veil', 'ring', 'starless', 'interchange'] },
  { id: 'burned_tree', name: 'Scorched Burned Tree', category: 'tree', colliderR: 0.42, spotR: 1.9, regions: ['cinderwood', 'ash', 'starless'] },
  { id: 'fallen_tree', name: 'Fallen Woodland Log', category: 'tree', colliderR: 0.55, spotR: 2.6, regions: ['wilds', 'cinderwood', 'fox', 'grove', 'ash', 'veil', 'starless'] },
  { id: 'broken_trunk', name: 'Broken Tree Trunk Snag', category: 'tree', colliderR: 0.46, spotR: 1.8, regions: ['wilds', 'refuge', 'cinderwood', 'ash', 'starless', 'interchange'] },
  { id: 'autumn_orange', name: 'Autumn Amber Maple', category: 'tree', colliderR: 0.48, spotR: 3.0, regions: ['fox', 'city'] },
  { id: 'autumn_crimson', name: 'Crimson Foxfire Maple', category: 'tree', colliderR: 0.48, spotR: 3.0, regions: ['fox'] },
  { id: 'snow_pine', name: 'Snow-Covered Alpine Pine', category: 'tree', colliderR: 0.42, spotR: 2.5, regions: ['ring'] },
  { id: 'weeping_willow', name: 'Weeping Swamp Willow', category: 'tree', colliderR: 0.52, spotR: 3.5, regions: ['grove', 'city', 'veil'] },
  { id: 'sacred_tree', name: 'Ancient Sacred Shrine Tree', category: 'tree', colliderR: 0.55, spotR: 3.6, regions: ['fox', 'grove', 'code', 'city'] },
  { id: 'corrupted_tree', name: 'Corrupted Void Tree', category: 'tree', colliderR: 0.50, spotR: 3.0, regions: ['interchange'] },
  { id: 'crystalline_tree', name: 'Crystalline Astral Tree', category: 'tree', colliderR: 0.48, spotR: 2.8, regions: ['code', 'foundry', 'interchange'] },
  { id: 'moss_woodland', name: 'Moss-Draped Woodland Tree', category: 'tree', colliderR: 0.54, spotR: 3.3, regions: ['wilds', 'refuge', 'cinderwood', 'grove', 'veil', 'foundry'] },
  { id: 'cliffside_root', name: 'Exposed-Root Cliffside Tree', category: 'tree', colliderR: 0.46, spotR: 2.6, regions: ['fox', 'ash', 'ring', 'foundry'] },
  { id: 'young_tree', name: 'Young Woodland Tree', category: 'tree', colliderR: 0.28, spotR: 1.6, regions: ['wilds', 'refuge', 'fox', 'grove', 'code', 'city'] },
]);

export const TREE_BY_ID = Object.freeze(Object.fromEntries(TREE_TYPES.map((t) => [t.id, t])));

const PAL = {
  oak: [[0.14, 0.25, 0.11], [0.16, 0.27, 0.12], [0.11, 0.21, 0.11]],
  pine: [[0.08, 0.17, 0.09], [0.09, 0.19, 0.08], [0.07, 0.15, 0.09]],
  amber: [[0.46, 0.22, 0.06], [0.54, 0.28, 0.07], [0.39, 0.17, 0.05]],
  crimson: [[0.48, 0.09, 0.07], [0.58, 0.13, 0.08], [0.36, 0.07, 0.06]],
  willow: [[0.13, 0.23, 0.15], [0.11, 0.20, 0.14], [0.15, 0.26, 0.17]],
  sacred: [[0.64, 0.56, 0.34], [0.76, 0.62, 0.38]],
  corrupt: [[0.24, 0.12, 0.36], [0.32, 0.14, 0.48]],
  crystal: [[0.22, 0.58, 0.86], [0.34, 0.72, 0.98]],
  moss: [[0.10, 0.26, 0.13], [0.14, 0.30, 0.15]],
  snow: [[0.66, 0.74, 0.84], [0.56, 0.66, 0.78]],
  char: [0.07, 0.065, 0.07],
  ember: [1.05, 0.36, 0.08],
  paleBark: [0.24, 0.23, 0.22],
};

function addRootSpread(rng, parts, barkCol, x, z, s, count, lenMin, lenMax, steep = 0.22) {
  const a0 = rng() * TAU;
  for (let i = 0; i < count; i++) {
    const L = range(rng, lenMin, lenMax) * s;
    const g = prep(new THREE.CylinderGeometry(0.05 * s, 0.18 * s, L, 5, 2));
    g.translate(0, L * 0.5, 0);
    g.rotateX(Math.PI * 0.5 + steep + (rng() - 0.5) * 0.14);
    g.translate(0, 0.18 * s, 0.18 * s);
    g.rotateY(a0 + (i / count) * TAU + (rng() - 0.5) * 0.45);
    paint(g, {
      col: (px, _py, pz) => mul(barkCol, 0.72 + 0.45 * hash2(px * 8 + x, pz * 8 + z)),
      flag: FLAG.STONE,
      sway: 0,
      ao: 0.55,
    });
    parts.push(g);
  }
}

function addTrunkBoughs(rng, parts, barkCol, x, z, s, { h, rBot, rTop, bendX = 0, bendZ = 0, boughs = 3, swayTop = 0.16, gnarled = 0.12 }) {
  const trunk = prep(new THREE.CylinderGeometry(rTop * s, rBot * s, h * s, 7, 4));
  trunk.translate(0, h * s * 0.5, 0);
  const p = trunk.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const u = y / Math.max(0.1, h * s);
    const twist = gnarled * s * Math.sin(u * Math.PI * 2.1 + x * 0.2);
    p.setX(i, p.getX(i) + bendX * u * u * h * s + twist);
    p.setZ(i, p.getZ(i) + bendZ * u * u * h * s - twist * 0.6);
  }
  lumpy(trunk, gnarled * 0.45 * s, 1.3 / Math.max(0.4, s), rng() * 20, new THREE.Vector3(0, h * s * 0.5, 0));
  paint(trunk, {
    col: (px, py) => mul(barkCol, 0.74 + 0.44 * hash2(px * 9 + x, py * 5 + z)),
    flag: FLAG.STONE,
    sway: (_px, py) => (py / Math.max(0.4, h * s)) * swayTop,
    ao: (_px, py) => 0.52 + 0.48 * Math.min(1, py / Math.max(0.4, h * s)),
  });
  parts.push(trunk);

  const tips = [];
  const baseY = h * 0.72 * s;
  const topX = bendX * h * s;
  const topZ = bendZ * h * s;
  tips.push([topX, h * s, topZ]);

  for (let i = 0; i < boughs; i++) {
    const a = (i / Math.max(1, boughs)) * TAU + range(rng, -0.35, 0.35);
    const len = range(rng, 1.4, 2.3) * s;
    const tilt = range(rng, 0.55, 0.95);
    const br = prep(new THREE.CylinderGeometry(rTop * 0.42 * s, rTop * 0.85 * s, len, 5, 2));
    br.translate(0, len * 0.5, 0);
    br.rotateZ(tilt);
    br.rotateY(a);
    const by = baseY + range(rng, -0.35, 0.35) * s;
    const bx = topX * 0.75;
    const bz = topZ * 0.75;
    br.translate(bx, by, bz);
    paint(br, { col: mul(barkCol, 0.92), flag: FLAG.STONE, sway: swayTop * 1.15, ao: 0.72 });
    parts.push(br);
    tips.push([bx - Math.sin(tilt) * Math.cos(a) * len * 0.9, by + Math.cos(tilt) * len * 0.85, bz + Math.sin(tilt) * Math.sin(a) * len * 0.9]);
  }
  return tips;
}

function addLeafClusters(rng, parts, leafCols, tips, s, { rMin = 1.1, rMax = 2.0, flatY = 0.78, sway = 0.75, flag = FLAG.LEAF, crystal = false }) {
  const seed = rng() * 100;
  for (let idx = 0; idx < tips.length; idx++) {
    const [tx, ty, tz] = tips[idx];
    const blobs = idx === 0 ? 2 : 1;
    for (let b = 0; b < blobs; b++) {
      const r = range(rng, rMin, rMax) * s;
      const g = crystal
        ? prep(new THREE.OctahedronGeometry(r * 0.78, 0))
        : prep(new THREE.IcosahedronGeometry(r, 1));
      g.scale(1, flatY, 1);
      if (!crystal) lumpy(g, r * 0.36, 1.35 / Math.max(0.4, s), seed + idx * 7 + b);
      else g.rotateY(rng() * TAU);
      g.translate(
        tx + (b > 0 ? range(rng, -0.6, 0.6) * s : 0),
        ty + range(rng, 0.1, 0.65) * s,
        tz + (b > 0 ? range(rng, -0.6, 0.6) * s : 0),
      );
      const col = leafCols[(idx + b) % leafCols.length];
      paint(g, {
        col: (px, py, pz) => mul(col, 0.68 + 0.56 * fbm2(px * 0.9 + seed, pz * 0.9 - py * 0.4, 2)),
        flag,
        sway: (_px, py) => (crystal ? 0.08 : sway * (0.55 + 0.45 * Math.min(1, Math.max(0, py - ty * 0.5) / (3.0 * s)))),
        ao: (_px, py) => (crystal ? 0.95 : 0.52 + 0.48 * Math.min(1, Math.max(0, py) / (5.5 * s))),
      });
      parts.push(g);
    }
  }
}

function addHangingDrapes(rng, parts, col, tips, s, count, lenMin, lenMax, flag = FLAG.LEAF) {
  for (let i = 0; i < count; i++) {
    const tip = tips[i % tips.length];
    const L = range(rng, lenMin, lenMax) * s;
    const g = prep(new THREE.ConeGeometry(0.14 * s, L, 4, 2));
    g.rotateX(Math.PI);
    g.translate(
      tip[0] + range(rng, -0.9, 0.9) * s,
      tip[1] - L * 0.45,
      tip[2] + range(rng, -0.9, 0.9) * s,
    );
    paint(g, {
      col: (px, py) => mul(col, 0.72 + 0.42 * hash2(px * 9, py * 6)),
      flag,
      sway: (_px, py) => Math.max(0.3, 1.35 - Math.abs(py - tip[1]) * 0.25),
      ao: 0.78,
    });
    parts.push(g);
  }
}

function buildConifer(rng, x, z, s, { tiers = 5, tall = false, snowCap = false, barkCol = BARK, needleCols = PAL.pine }) {
  const parts = [];
  const trunkH = (tall ? 2.6 : 2.0) * s;
  const totalH = trunkH + tiers * (tall ? 1.55 : 1.35) * s;
  const trunk = prep(new THREE.CylinderGeometry(0.12 * s, (tall ? 0.30 : 0.28) * s, totalH * 0.75, 6, 2));
  trunk.translate(0, totalH * 0.375, 0);
  paint(trunk, { col: mul(barkCol, 0.88), flag: FLAG.STONE, sway: 0.06, ao: 0.6 });
  parts.push(trunk);

  const seed = rng() * 50;
  for (let t = 0; t < tiers; t++) {
    const u = t / Math.max(1, tiers - 1);
    const r = ((tall ? 1.65 : 2.15) * (1 - u * 0.62)) * s;
    const h = (tall ? 2.15 : 2.45) * s;
    const y0 = trunkH + t * (tall ? 1.38 : 1.25) * s;
    const cone = prep(new THREE.ConeGeometry(r, h, 8, 2, true));
    cone.rotateY(rng() * TAU);
    cone.translate(0, y0 + h * 0.5, 0);
    lumpy(cone, r * 0.26, 1.5 / Math.max(0.4, s), seed + t, new THREE.Vector3(0, y0 + h * 0.5, 0));
    const col = needleCols[t % needleCols.length];
    paint(cone, {
      col: (px, py, pz) => mul(col, 0.68 + 0.52 * fbm2(px * 1.2 + seed, pz * 1.2 + py, 2)),
      flag: FLAG.LEAF,
      sway: (_px, py) => 0.25 + 0.72 * (py / Math.max(1, totalH)),
      ao: (_px, py, _pz, _nx, ny) => (0.48 + 0.52 * Math.max(0, ny * 0.5 + 0.5)) * (0.58 + 0.42 * ((py - y0) / h)),
    });
    parts.push(cone);

    if (snowCap) {
      const cap = prep(new THREE.ConeGeometry(r * 0.94, h * 0.48, 8, 1, true));
      cap.translate(0, y0 + h * 0.78, 0);
      paint(cap, {
        col: (px, _py, pz) => mul(PAL.snow[t % 2], 0.82 + 0.26 * fbm2(px * 1.6, pz * 1.6, 2)),
        flag: FLAG.STONE,
        sway: (_px, py) => 0.22 + 0.5 * (py / Math.max(1, totalH)),
        ao: 0.92,
      });
      parts.push(cap);
    }
  }
  for (const g of parts) g.translate(x, 0, z);
  return { woods: parts, stones: [], glow: [] };
}

/**
 * Instantiate any of the 18 Tree Categories cleanly at `(x, z)` with optional `scale` & `yaw`.
 */
export function buildTreeByType(typeId, rng, x, z, { scale = 1.0, yaw = null, variant = 0 } = {}) {
  const s = scale * (0.94 + (variant % 3) * 0.08);
  const rotY = yaw ?? rng() * TAU;
  const parts = [];
  const stones = [];
  const glow = [];

  switch (typeId) {
    case 'twisted_oak': {
      addRootSpread(rng, parts, BARK, x, z, s, 5, 1.1, 1.9, 0.26);
      const tips = addTrunkBoughs(rng, parts, BARK, x, z, s, {
        h: range(rng, 3.8, 4.9), rBot: 0.52, rTop: 0.22,
        bendX: range(rng, -0.18, 0.18), bendZ: range(rng, -0.18, 0.18),
        boughs: 4, gnarled: 0.26,
      });
      addLeafClusters(rng, parts, PAL.oak, tips, s, { rMin: 1.3, rMax: 2.1, flatY: 0.72, sway: 0.7 });
      break;
    }
    case 'medieval_pine':
      return { woods: buildPine(rng, x, z, s), stones: [], glow: [] };
    case 'tall_fir':
      return buildConifer(rng, x, z, s * 1.08, { tiers: 7, tall: true });
    case 'snow_pine':
      return buildConifer(rng, x, z, s, { tiers: 5, tall: false, snowCap: true });
    case 'dead_leafless': {
      const h = range(rng, 4.6, 6.8) * s;
      const trunk = prep(new THREE.CylinderGeometry(0.13 * s, 0.40 * s, h, 6, 4));
      trunk.translate(0, h * 0.5, 0);
      lumpy(trunk, 0.20 * s, 1.3, rng() * 10, new THREE.Vector3(0, h * 0.5, 0));
      paint(trunk, { col: DEAD_WOOD, flag: FLAG.STONE, sway: 0.05, ao: (_px, py) => 0.48 + 0.52 * (py / h) });
      parts.push(trunk);
      const nb = 4 + (variant % 3);
      for (let i = 0; i < nb; i++) {
        const len = range(rng, 1.4, 2.8) * s;
        const br = prep(new THREE.CylinderGeometry(0.03 * s, 0.12 * s, len, 4, 1));
        br.translate(0, len * 0.5, 0);
        br.rotateZ(range(rng, 0.48, 1.15));
        br.rotateY((i / nb) * TAU + range(rng, -0.3, 0.3));
        br.translate(0, h * range(rng, 0.42, 0.90), 0);
        paint(br, { col: DEAD_WOOD, flag: FLAG.STONE, sway: 0.12, ao: 0.85 });
        parts.push(br);
      }
      break;
    }
    case 'burned_tree': {
      const h = range(rng, 4.2, 6.2) * s;
      const trunk = prep(new THREE.CylinderGeometry(0.09 * s, 0.38 * s, h, 6, 4));
      trunk.translate(0, h * 0.5, 0);
      lumpy(trunk, 0.18 * s, 1.5, rng() * 15, new THREE.Vector3(0, h * 0.5, 0));
      paint(trunk, {
        col: (_px, py) => (py < 1.2 * s ? mul(PAL.ember, 0.45) : PAL.char),
        flag: FLAG.STONE,
        sway: 0,
        ao: (_px, py) => 0.4 + 0.6 * (py / h),
      });
      parts.push(trunk);
      for (let i = 0; i < 3; i++) {
        const len = range(rng, 1.0, 2.0) * s;
        const br = prep(new THREE.ConeGeometry(0.08 * s, len, 4));
        br.translate(0, len * 0.5, 0);
        br.rotateZ(range(rng, 0.65, 1.25));
        br.rotateY((i / 3) * TAU + rng());
        br.translate(0, h * range(rng, 0.4, 0.82), 0);
        paint(br, { col: PAL.char, flag: FLAG.STONE, sway: 0.05, ao: 0.7 });
        parts.push(br);
      }
      break;
    }
    case 'fallen_tree': {
      const len = range(rng, 4.8, 6.8) * s;
      const rad = 0.34 * s;
      const log = prep(new THREE.CylinderGeometry(rad * 0.78, rad, len, 7, 3));
      lumpy(log, rad * 0.22, 2.0, rng() * 99);
      log.rotateZ(Math.PI * 0.5);
      log.rotateY(rotY);
      log.translate(0, rad * 0.72, 0);
      paint(log, { col: (_px, _py, pz) => mul(BARK, 0.7 + 0.4 * hash2(pz * 5, x)), flag: FLAG.STONE, sway: 0, ao: 0.68 });
      parts.push(log);
      for (let m = 0; m < 2; m++) {
        const mr = prep(new THREE.IcosahedronGeometry(0.38 * s, 1));
        mr.scale(1.4, 0.45, 1.0);
        mr.rotateY(rotY);
        const along = (m === 0 ? -0.28 : 0.22) * len;
        mr.translate(Math.cos(rotY) * along, rad * 1.45, -Math.sin(rotY) * along);
        paint(mr, { col: PAL.moss[0], flag: FLAG.LEAF, sway: 0.15, ao: 0.9 });
        parts.push(mr);
      }
      break;
    }
    case 'broken_trunk': {
      const h = range(rng, 2.2, 3.6) * s;
      const trunk = prep(new THREE.CylinderGeometry(0.32 * s, 0.46 * s, h, 7, 2));
      trunk.translate(0, h * 0.5, 0);
      const p = trunk.attributes.position;
      for (let i = 0; i < p.count; i++) {
        if (p.getY(i) > h * 0.82) p.setY(i, p.getY(i) - hash2(p.getX(i) * 19, p.getZ(i) * 19) * 0.75 * s);
      }
      paint(trunk, { col: BARK, flag: FLAG.STONE, sway: 0, ao: 0.62 });
      parts.push(trunk);
      addRootSpread(rng, parts, BARK, x, z, s, 4, 0.9, 1.4, 0.24);
      break;
    }
    case 'autumn_orange': {
      addRootSpread(rng, parts, BARK, x, z, s, 4, 0.85, 1.4, 0.20);
      const tips = addTrunkBoughs(rng, parts, BARK, x, z, s, { h: 3.6, rBot: 0.40, rTop: 0.18, boughs: 4 });
      addLeafClusters(rng, parts, PAL.amber, tips, s, { rMin: 1.25, rMax: 1.95, flatY: 0.76, sway: 0.85 });
      break;
    }
    case 'autumn_crimson': {
      addRootSpread(rng, parts, [0.16, 0.09, 0.08], x, z, s, 4, 0.85, 1.4, 0.20);
      const tips = addTrunkBoughs(rng, parts, [0.16, 0.09, 0.08], x, z, s, { h: 3.7, rBot: 0.38, rTop: 0.17, boughs: 4 });
      addLeafClusters(rng, parts, PAL.crimson, tips, s, { rMin: 1.2, rMax: 1.9, flatY: 0.72, sway: 0.88 });
      break;
    }
    case 'weeping_willow': {
      addRootSpread(rng, parts, PAL.paleBark, x, z, s, 5, 1.0, 1.7, 0.18);
      const tips = addTrunkBoughs(rng, parts, PAL.paleBark, x, z, s, {
        h: 3.6, rBot: 0.48, rTop: 0.20, bendX: 0.10, bendZ: -0.08, boughs: 5,
      });
      addLeafClusters(rng, parts, PAL.willow, tips, s, { rMin: 1.35, rMax: 2.1, flatY: 0.64, sway: 0.65 });
      addHangingDrapes(rng, parts, PAL.willow[0], tips, s, 14, 1.6, 2.8, FLAG.LEAF);
      break;
    }
    case 'sacred_tree': {
      addRootSpread(rng, parts, PAL.paleBark, x, z, s * 1.15, 6, 1.3, 2.2, 0.22);
      const tips = addTrunkBoughs(rng, parts, PAL.paleBark, x, z, s * 1.12, {
        h: 4.5, rBot: 0.56, rTop: 0.24, boughs: 5, gnarled: 0.16,
      });
      addLeafClusters(rng, parts, PAL.sacred, tips, s * 1.15, { rMin: 1.5, rMax: 2.35, flatY: 0.70, sway: 0.55 });
      addHangingDrapes(rng, glow, [0.95, 0.78, 0.34], tips, s, 6, 0.9, 1.6, FLAG.ART_PROP);
      break;
    }
    case 'corrupted_tree': {
      addRootSpread(rng, parts, [0.10, 0.08, 0.16], x, z, s, 4, 1.0, 1.8, 0.28);
      const tips = addTrunkBoughs(rng, parts, [0.10, 0.08, 0.16], x, z, s, {
        h: 4.2, rBot: 0.44, rTop: 0.18, bendX: -0.14, bendZ: 0.12, boughs: 4, gnarled: 0.28,
      });
      addLeafClusters(rng, glow, PAL.corrupt, tips, s, { rMin: 1.1, rMax: 1.85, flatY: 0.92, sway: 0.95, flag: FLAG.ART_PROP });
      break;
    }
    case 'crystalline_tree': {
      const tips = addTrunkBoughs(rng, parts, [0.18, 0.21, 0.26], x, z, s, { h: 4.0, rBot: 0.40, rTop: 0.16, boughs: 4 });
      addLeafClusters(rng, glow, PAL.crystal, tips, s, { rMin: 1.15, rMax: 1.85, flatY: 1.25, flag: FLAG.ART_PROP, crystal: true });
      break;
    }
    case 'moss_woodland': {
      addRootSpread(rng, parts, BARK, x, z, s, 5, 1.1, 1.8, 0.20);
      const tips = addTrunkBoughs(rng, parts, BARK, x, z, s, { h: 3.9, rBot: 0.48, rTop: 0.21, boughs: 4 });
      addLeafClusters(rng, parts, PAL.moss, tips, s, { rMin: 1.35, rMax: 2.15, flatY: 0.76, sway: 0.65 });
      addHangingDrapes(rng, parts, [0.14, 0.28, 0.15], tips, s, 10, 1.2, 2.2, FLAG.LEAF);
      break;
    }
    case 'cliffside_root': {
      addRootSpread(rng, parts, BARK, x, z, s * 1.1, 6, 1.6, 2.8, 0.42);
      const tips = addTrunkBoughs(rng, parts, BARK, x, z, s, {
        h: 3.6, rBot: 0.42, rTop: 0.18, bendX: 0.22, bendZ: 0.08, boughs: 3, gnarled: 0.20,
      });
      addLeafClusters(rng, parts, PAL.pine, tips, s * 0.9, { rMin: 1.1, rMax: 1.75, flatY: 0.66, sway: 0.85 });
      break;
    }
    case 'young_tree': {
      const tips = addTrunkBoughs(rng, parts, BARK, x, z, s * 0.72, { h: 3.0, rBot: 0.24, rTop: 0.11, boughs: 2, gnarled: 0.08 });
      addLeafClusters(rng, parts, PAL.oak, tips, s * 0.72, { rMin: 1.0, rMax: 1.45, flatY: 0.85, sway: 0.85 });
      break;
    }
    case 'ancient_oak':
    default: {
      const oak = buildOak(rng, x, z, s);
      growOn(rng, { x, z, s }, oak);
      return { woods: oak, stones: [], glow: [] };
    }
  }

  for (const g of parts) g.translate(x, 0, z);
  for (const g of stones) g.translate(x, 0, z);
  for (const g of glow) g.translate(x, 0, z);
  return { woods: parts, stones, glow };
}
