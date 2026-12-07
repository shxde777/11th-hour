import * as THREE from 'three';
import { FLAG } from '../render/materials.js';
import { convertGeosToGlyphAsset, paintGlyphCell } from '../render/glyphStudio.js';
import { mulberry32, range, fbm2 } from '../core/rng.js';
import { TAU } from '../core/math.js';
import { prep, paint, carve, lumpy, mul, BARK, STONE } from './forest.js';

/**
 * Weeping Moonlit Willow with leaning gnarled trunk and long drooping silver-emerald frond drapes
 * (`FLAG.LEAF` with high sway along dangling tips so lake breezes animate every curtain).
 */
export function buildMoonlitWillow(rng, x = 0, z = 0, s = 1) {
  const parts = [];
  const trunkH = range(rng, 3.6, 4.5) * s;
  const trunk = prep(new THREE.CylinderGeometry(0.18 * s, 0.42 * s, trunkH, 7, 4));
  trunk.translate(0, trunkH * 0.5, 0);
  trunk.rotateZ(0.08);
  lumpy(trunk, 0.08 * s, 1.9, rng() * 60);
  paint(trunk, {
    col: (px, py, pz) => mul(BARK, 0.72 + 0.42 * fbm2(px * 3.8 + x, pz * 3.8 + py * 0.5, 2)),
    flag: FLAG.STONE,
    sway: (_px, py) => (py / trunkH) * 0.16,
    ao: (_px, py) => 0.45 + 0.55 * Math.min(1, py / trunkH),
  });
  parts.push(trunk);

  // Arching upper limbs
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * TAU + range(rng, -0.3, 0.3);
    const len = range(rng, 2.0, 2.7) * s;
    const arm = prep(new THREE.CylinderGeometry(0.06 * s, 0.14 * s, len, 5, 2));
    arm.translate(0, len * 0.5, 0);
    arm.rotateZ(0.78);
    arm.rotateY(a);
    arm.translate(0, trunkH * 0.85, 0);
    lumpy(arm, 0.04 * s, 2.5, rng() * 30);
    paint(arm, { col: mul(BARK, 0.85), flag: FLAG.STONE, sway: 0.2, ao: 0.75 });
    parts.push(arm);
  }

  // Drooping silver-moss frond curtains hanging down around the crown
  const curtainCount = 18;
  for (let c = 0; c < curtainCount; c++) {
    const a = (c / curtainCount) * TAU + range(rng, -0.15, 0.15);
    const r = range(rng, 1.1, 2.45) * s;
    const hTop = trunkH * range(rng, 0.92, 1.25);
    const dropLen = range(rng, 2.4, 3.8) * s;
    const cx = Math.cos(a) * r;
    const cz = Math.sin(a) * r;
    const strand = prep(new THREE.CylinderGeometry(0.42 * s, 0.14 * s, dropLen, 5, 4));
    strand.translate(cx, hTop - dropLen * 0.48, cz);
    lumpy(strand, 0.18 * s, 2.4, c * 3.7);
    paint(strand, {
      col: (px, py, pz) => {
        const t = fbm2(px * 1.9, pz * 1.9 + py * 0.8, 2);
        return [0.075 + 0.06 * t, 0.215 + 0.08 * t, 0.145 + 0.05 * t];
      },
      flag: FLAG.LEAF,
      sway: (_px, py) => 0.36 + 0.82 * Math.max(0, 1 - py / Math.max(hTop, 0.5)),
      ao: (_px, py) => 0.48 + 0.52 * Math.min(1, py / Math.max(hTop, 0.5)),
    });
    parts.push(strand);
  }

  for (const g of parts) g.translate(x, 0, z);
  return parts;
}

/** Gnarled Twisted Oak with wide flared buttress trunk and multi-lobe ancient canopy. */
export function buildTwistedOak(rng, x = 0, z = 0, s = 1) {
  const parts = [];
  const trunkH = range(rng, 3.8, 4.7) * s;
  const trunk = prep(new THREE.CylinderGeometry(0.24 * s, 0.52 * s, trunkH, 8, 5));
  trunk.translate(0, trunkH * 0.5, 0);
  {
    const p = trunk.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const twist = Math.sin(y * 1.1) * 0.22 * s;
      p.setX(i, p.getX(i) + twist);
      p.setZ(i, p.getZ(i) + Math.cos(y * 0.9) * 0.16 * s);
    }
  }
  lumpy(trunk, 0.1 * s, 1.6, rng() * 90);
  paint(trunk, {
    col: (px, py, pz) => mul(BARK, 0.68 + 0.45 * fbm2(px * 3.5 + x, pz * 3.5 + py * 0.6, 2)),
    flag: FLAG.STONE,
    sway: (_px, py) => (py / trunkH) * 0.1,
    ao: (_px, py) => 0.45 + 0.55 * Math.min(1, py / 2.2),
  });
  parts.push(trunk);

  const lobes = [
    [0, trunkH + 0.9 * s, 0, 2.2 * s],
    [-1.4 * s, trunkH + 0.4 * s, 0.6 * s, 1.65 * s],
    [1.35 * s, trunkH + 0.5 * s, -0.5 * s, 1.6 * s],
    [0.2 * s, trunkH + 0.5 * s, 1.3 * s, 1.45 * s],
  ];
  for (let i = 0; i < lobes.length; i++) {
    const [lx, ly, lz, r] = lobes[i];
    const crown = prep(new THREE.IcosahedronGeometry(r, 1));
    crown.scale(1.15, 0.72, 1.1);
    crown.translate(lx, ly, lz);
    lumpy(crown, r * 0.28, 1.8, i * 11 + 2);
    paint(crown, {
      col: (px, py, pz) => [0.065, 0.185 + 0.06 * fbm2(px * 1.8, pz * 1.8 + py, 2), 0.075],
      flag: FLAG.LEAF,
      sway: 0.56,
      ao: (_px, py) => 0.42 + 0.58 * Math.min(1, (py - trunkH + 0.6) / 2.5),
    });
    parts.push(crown);
  }
  for (const g of parts) g.translate(x, 0, z);
  return parts;
}

/** Sharp alpine Blackwood Pine with tiered dark needles. */
export function buildBlackwoodPine(rng, x = 0, z = 0, s = 1) {
  const parts = [];
  const trunkH = 6.2 * s;
  const trunk = prep(new THREE.CylinderGeometry(0.1 * s, 0.28 * s, trunkH, 6, 3));
  trunk.translate(0, trunkH * 0.5, 0);
  paint(trunk, { col: mul(BARK, 0.72), flag: FLAG.STONE, sway: 0.08, ao: 0.65 });
  parts.push(trunk);

  for (let t = 0; t < 6; t++) {
    const u = t / 5;
    const rad = (1.65 - u * 1.18) * s;
    const h = (1.45 - u * 0.35) * s;
    const y = (1.75 + u * 3.85) * s;
    const tier = prep(new THREE.ConeGeometry(rad, h, 7, 2));
    tier.translate(0, y + h * 0.45, 0);
    lumpy(tier, rad * 0.25, 2.2, t * 7.1);
    paint(tier, {
      col: (px, py, pz) => [0.045, 0.145 + 0.05 * fbm2(px * 2.1, pz * 2.1 + py, 2), 0.085],
      flag: FLAG.LEAF,
      sway: 0.30 + u * 0.68,
      ao: 0.48 + u * 0.45,
    });
    parts.push(tier);
  }
  for (const g of parts) g.translate(x, 0, z);
  return parts;
}

/** Silverleaf sanctuary tree with luminous silver-cyan upper leaves. */
export function buildSilverleafTree(rng, x = 0, z = 0, s = 1) {
  const parts = [];
  const trunkH = 4.6 * s;
  const trunk = prep(new THREE.CylinderGeometry(0.15 * s, 0.34 * s, trunkH, 7, 3));
  trunk.translate(0, trunkH * 0.5, 0);
  paint(trunk, { col: [0.22, 0.24, 0.26], flag: FLAG.STONE, sway: 0.1, ao: 0.7 });
  parts.push(trunk);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const r = (i === 0 ? 1.8 : 1.3) * s;
    const cr = prep(new THREE.IcosahedronGeometry(r, 1));
    cr.scale(1.1, 0.8, 1.1);
    cr.translate(i === 0 ? 0 : Math.cos(a) * 1.1 * s, trunkH + (i === 0 ? 0.6 : 0.1) * s, i === 0 ? 0 : Math.sin(a) * 1.1 * s);
    lumpy(cr, 0.26 * s, 2.0, i * 5.3);
    paint(cr, {
      col: (px, py, pz) => [0.16 + 0.08 * fbm2(px, pz + py, 2), 0.28 + 0.08 * fbm2(px * 2, pz * 2, 2), 0.30],
      flag: FLAG.LEAF,
      sway: 0.55,
      ao: 0.6 + i * 0.08,
    });
    parts.push(cr);
  }
  for (const g of parts) g.translate(x, 0, z);
  return parts;
}

/** Bare withered snag silhouette rising out of dark meadow grass. */
export function buildWitheredTree(rng, x = 0, z = 0, s = 1) {
  const parts = [];
  const trunkH = 4.2 * s;
  const trunk = prep(new THREE.CylinderGeometry(0.10 * s, 0.32 * s, trunkH, 6, 4));
  trunk.translate(0, trunkH * 0.5, 0);
  trunk.rotateZ(-0.1);
  lumpy(trunk, 0.07 * s, 2.1, rng() * 40);
  paint(trunk, { col: [0.18, 0.16, 0.14], flag: FLAG.STONE, sway: 0.05, ao: 0.72 });
  parts.push(trunk);

  for (const [ang, tilt, hPos, len] of [[0.4, 0.85, 2.5, 1.9], [-1.8, 0.75, 3.1, 1.65], [2.1, 0.62, 3.5, 1.4]]) {
    const br = prep(new THREE.CylinderGeometry(0.03 * s, 0.11 * s, len * s, 5, 2));
    br.translate(0, len * s * 0.5, 0);
    br.rotateZ(tilt);
    br.rotateY(ang);
    br.translate(0, hPos * s, 0);
    lumpy(br, 0.03 * s, 3.0, ang * 10);
    paint(br, { col: [0.19, 0.18, 0.16], flag: FLAG.STONE, sway: 0.06, ao: 0.75 });
    parts.push(br);
  }
  for (const g of parts) g.translate(x, 0, z);
  return parts;
}

/** Moss-covered ancient Sanctuary Watchtower ruin framing northern skyline reflections. */
export function buildMossTower(rng, x = 0, z = 0, s = 1) {
  const parts = [];
  const h = 7.4 * s;
  const body = prep(new THREE.CylinderGeometry(1.15 * s, 1.55 * s, h, 8, 5));
  body.translate(0, h * 0.5, 0);
  lumpy(body, 0.12 * s, 1.4, rng() * 80);
  carve(body, {
    col: (px, py, pz) => mul(STONE, 0.76 + 0.42 * fbm2(px * 1.4, pz * 1.4 + py * 0.6, 2)),
    moss: (_px, py, _pz, _nx, ny) => (py < 1.2 ? 0.72 : ny > 0.35 ? 0.65 : 0.22),
    ao: (_px, py) => 0.48 + 0.52 * Math.min(1, py / 3.0),
  });
  parts.push(body);

  // Broken battlements around top parapet
  for (let i = 0; i < 5; i++) {
    if (i === 1) continue; // broken gap
    const a = (i / 5) * TAU + 0.3;
    const m = prep(new THREE.BoxGeometry(0.65 * s, 0.95 * s, 0.48 * s));
    m.rotateY(a);
    m.translate(Math.cos(a) * 1.05 * s, h + 0.35 * s, Math.sin(a) * 1.05 * s);
    lumpy(m, 0.06 * s, 2.2, i * 4.2);
    carve(m, { col: mul(STONE, 0.92), moss: 0.52, ao: 0.85 });
    parts.push(m);
  }
  for (const g of parts) g.translate(x, 0, z);
  return parts;
}

/** Weathered mossy arched footbridge across the western sanctuary cove. */
export function buildStoneBridge(rng, x = 0, z = 0, s = 1) {
  const parts = [];
  const segs = 7;
  for (let i = 0; i < segs; i++) {
    const u = i / (segs - 1) - 0.5;
    const bx = u * 4.6 * s;
    const by = 0.25 + (1 - Math.abs(u) * 2) * 0.52 * s;
    const plank = prep(new THREE.BoxGeometry(0.78 * s, 0.34 * s, 1.9 * s));
    plank.rotateZ(-u * 0.36);
    plank.translate(bx, by, 0);
    lumpy(plank, 0.05 * s, 2.0, i * 3.1);
    carve(plank, {
      col: mul(STONE, 0.85 + 0.2 * fbm2(bx, i, 2)),
      moss: (_px, _py, _pz, _nx, ny) => (ny > 0.5 ? 0.45 : 0.2),
      ao: 0.88,
    });
    parts.push(plank);
  }
  for (const side of [-1, 1]) {
    for (const endX of [-2.05 * s, 2.05 * s]) {
      const post = prep(new THREE.BoxGeometry(0.45 * s, 0.95 * s, 0.45 * s));
      post.translate(endX, 0.48 * s, side * 0.88 * s);
      carve(post, { col: mul(STONE, 0.92), moss: 0.58, ao: 0.86 });
      parts.push(post);
    }
  }
  for (const g of parts) g.translate(x, 0, z);
  return parts;
}

/** Ancient carved Moon Shrine obelisk with glowing cyan-gold rune core. */
export function buildAncientShrine(rng, x = 0, z = 0, s = 1) {
  const parts = [];
  const plinth = prep(new THREE.BoxGeometry(1.55 * s, 0.45 * s, 1.55 * s));
  plinth.translate(0, 0.225 * s, 0);
  carve(plinth, { col: mul(STONE, 0.88), moss: 0.45, ao: 0.9 });
  parts.push(plinth);

  const spire = prep(new THREE.CylinderGeometry(0.24 * s, 0.46 * s, 2.75 * s, 4, 3));
  spire.rotateY(Math.PI * 0.25);
  spire.translate(0, 1.65 * s, 0);
  carve(spire, { col: mul(STONE, 0.95), moss: 0.3, ao: 0.92 });
  parts.push(spire);

  const runeCore = prep(new THREE.OctahedronGeometry(0.28 * s, 0));
  runeCore.translate(0, 3.25 * s, 0);
  paint(runeCore, { col: [0.42, 0.82, 1.05], flag: FLAG.ART_PROP, sway: 0, ao: 1.0 });
  parts.push(runeCore);

  for (const g of parts) g.translate(x, 0, z);
  return parts;
}

/**
 * Generate the complete curated Phase 2 Glyph Studio library (every original asset class
 * listed in Roadmap Section 22) by converting 3D asset meshes into editable authored glyph assets.
 */
export function buildGlyphStudioPresets(buildCypressFn = null) {
  const rng = mulberry32(42117);
  const presets = [];

  const defs = [
    ['moonlit_willow', 'Moonlit Willow', 'tree', 'foliage', 0.85, () => buildMoonlitWillow(rng, 0, 0, 1)],
    ['twisted_oak', 'Twisted Ancient Oak', 'tree', 'foliage', 0.55, () => buildTwistedOak(rng, 0, 0, 1)],
    ...(buildCypressFn ? [['ancient_cypress', 'Ancient Cypress', 'tree', 'foliage', 0.65, () => buildCypressFn(rng, 0, 0, 1)]] : []),
    ['moss_tower', 'Moss Watchtower', 'architecture', 'stone', 0.0, () => buildMossTower(rng, 0, 0, 1)],
    ['stone_bridge', 'Ancient Stone Bridge', 'architecture', 'stone', 0.0, () => buildStoneBridge(rng, 0, 0, 1)],
    ['ancient_shrine', 'Ancient Moon Shrine', 'shrine', 'crystal', 0.12, () => buildAncientShrine(rng, 0, 0, 1)],
    ['blackwood_pine', 'Blackwood Pine', 'tree', 'foliage', 0.60, () => buildBlackwoodPine(rng, 0, 0, 1)],
    ['silverleaf_tree', 'Silverleaf Tree', 'tree', 'crystal', 0.58, () => buildSilverleafTree(rng, 0, 0, 1)],
    ['withered_tree', 'Withered Snag', 'tree', 'bark', 0.08, () => buildWitheredTree(rng, 0, 0, 1)],
  ];

  for (const [id, name, category, defaultMaterial, windResponse, buildFn] of defs) {
    const geos = buildFn();
    const asset = convertGeosToGlyphAsset(geos, {
      id,
      name,
      category,
      width: 28,
      height: 32,
      windResponse,
    });
    asset.defaultMaterial = defaultMaterial;
    asset.meta.source = 'preset';
    if (id === 'ancient_shrine') {
      // Paint glowing animated rune sigils along spire crest
      for (const [rx, ry, ch] of [[14, 3, '*'], [13, 4, '/'], [15, 4, '\\'], [14, 5, 'o'], [14, 11, '^']]) {
        paintGlyphCell(asset, rx, ry, { ch, color: [0.42, 0.85, 1.0], material: 'crystal', wind: 0.05, layer: 1, depth: 0.85 });
      }
    }
    for (const g of geos) g.dispose?.();
    presets.push(asset);
  }
  return presets;
}
