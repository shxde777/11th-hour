import * as THREE from 'three';
import { HERO_SCALE, buildHero, tintHero } from '../player/model.js';
import { markCaster } from '../../render/pipeline.js';
import { ellipsoidGeometry, limbGeometry } from '../../render/glyphGeometry.js';
import {
  arcPlate,
  bandGeometry,
  boxGeometry,
  kiteGeometry,
  mergeGeometries,
  orient,
  place,
  ring,
  spike,
  starGeometry,
  sub,
  tatterStrip,
} from '../player/heroGeo.js';

/**
 * True House ASCII Original Ink ('ink') 3D NPC Rigs (`src/entities/npc/npcRig.js`).
 * Built atop the official `buildHero(U, loadout, { self: false })` skeleton (`FLAG.ART_HERO` + `HERO_INK`)
 * so anatomy, cloth folds, armor bevels, and crisp ink outlines match the Hero and Keepers 1:1,
 * dressed with each Story NPC's signature attire, pose, and sanctuary relics (`assets/npc/*` & §31).
 */

function ensureAttrs(geo, partId = 0) {
  const n = geo.attributes.position.count;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  if (!geo.attributes.aGUV) {
    const p = geo.attributes.position;
    const uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      uv[i * 2] = p.getX(i) + p.getZ(i) * 0.5;
      uv[i * 2 + 1] = p.getY(i);
    }
    geo.setAttribute('aGUV', new THREE.BufferAttribute(uv, 2));
  }
  if (!geo.attributes.aPart) sub(geo, partId);
  return geo;
}

function mkPart(list) {
  return mergeGeometries(list.filter(Boolean).map((g, idx) => ensureAttrs(g, idx % 2)));
}

function addProp(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(ensureAttrs(geo, 0), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  markCaster(m);
  parent.add(m);
  return m;
}

const NPC_LOADOUTS = Object.freeze({
  blacksmith: {
    head: null,
    shoulders: 'warden.pauldron',
    chest: 'wanderer.coat',
    arms: 'base.arms',
    waist: 'wanderer.skirt',
    legs: 'wanderer.legs',
    back: 'swallow.scarf',
    weapon: null,
  },
  oracle: {
    head: null,
    shoulders: 'mage.pauldrons',
    chest: 'mage.robe',
    arms: 'mage.arms',
    waist: 'mage.skirt',
    legs: 'mage.boots',
    back: 'mage.cape',
    weapon: null,
  },
  merchant: {
    head: null,
    shoulders: null,
    chest: 'elden.wolfChest',
    arms: 'shroud.arms',
    waist: 'elden.wolfWaist',
    legs: 'wanderer.legs',
    back: 'ref11.cloak',
    weapon: null,
  },
  knight: {
    head: null,
    shoulders: 'warden.pauldron',
    chest: 'lionKnight.cuirass',
    arms: 'lionKnight.gauntlets',
    waist: 'lionKnight.surcoat',
    legs: 'lionKnight.greaves',
    back: 'lionKnight.cape',
    weapon: null,
  },
  keeper: {
    head: null,
    shoulders: 'mage.pauldrons',
    chest: 'mage.robe',
    arms: 'base.arms',
    waist: 'mage.skirt',
    legs: 'mage.boots',
    back: 'mage.cape',
    weapon: null,
  },
});

const NPC_SCALES = Object.freeze({
  blacksmith: HERO_SCALE * 1.07,
  oracle: HERO_SCALE * 1.00,
  merchant: HERO_SCALE * 0.99,
  knight: HERO_SCALE * 1.06,
  keeper: HERO_SCALE * 1.02,
});

// Bespoke Original Ink palettes calibrated for `heroArtCell` + `uArtOwn = 1.0` so each Story NPC
// keeps their authentic colors from `assets/npc/*` and shines brightly beside the Wanderer.
const NPC_TINTS = Object.freeze({
  blacksmith: {
    skin: { fill: [0.95, 0.66, 0.48], inkGlow: 0.24, glowK: 1 },
    piping: { fill: [0.76, 0.76, 0.82], ink: [0.9, 0.9, 0.96], inkGlow: 0.28, glowK: 1 },
    coat: { fill: [0.32, 0.26, 0.24], inkGlow: 0.16, glowK: 1 },
    shirt: { fill: [0.28, 0.24, 0.22], inkGlow: 0.16, glowK: 1 },
    pants: { fill: [0.24, 0.22, 0.22], inkGlow: 0.14, glowK: 1 },
    hem: { fill: [0.76, 0.20, 0.14], inkGlow: 0.18, glowK: 1, rim: 1.3 },
    leather: { fill: [0.62, 0.30, 0.14], ink: [0.92, 0.48, 0.24], inkGlow: 0.32, glowK: 1 },
    armor: { fill: [0.46, 0.48, 0.56], spec: [1.4, 18], rim: 1.4, inkGlow: 0.22, glowK: 1 },
    bevel: { fill: [0.74, 0.66, 0.48], ink: [0.98, 0.86, 0.64], inkGlow: 0.36, glowK: 1 },
    trim: { fill: [0.70, 0.56, 0.38], ink: [0.94, 0.78, 0.52], inkGlow: 0.34, glowK: 1 },
    flask: { fill: [1.15, 0.56, 0.14], ink: [1.45, 0.76, 0.22], inkGlow: 0.95, glowK: 1 },
  },
  oracle: {
    skin: { fill: [0.98, 0.78, 0.70], inkGlow: 0.26, glowK: 1 },
    coat: { fill: [0.22, 0.24, 0.42], inkGlow: 0.16, glowK: 1 },
    collar: { fill: [0.26, 0.28, 0.48], inkGlow: 0.16, glowK: 1 },
    lining: { fill: [0.36, 0.34, 0.58], inkGlow: 0.16, glowK: 1 },
    pants: { fill: [0.24, 0.26, 0.40], inkGlow: 0.14, glowK: 1 },
    hem: { fill: [0.88, 0.84, 0.76], inkGlow: 0.24, glowK: 1, rim: 1.35 },
    piping: { fill: [0.84, 0.86, 0.96], ink: [0.98, 1.0, 1.08], inkGlow: 0.36, glowK: 1 },
    bevel: { fill: [0.86, 0.70, 0.36], ink: [1.08, 0.90, 0.48], spec: [1.35, 20], inkGlow: 0.42, glowK: 1 },
    armor: { fill: [0.60, 0.56, 0.44], spec: [1.15, 18], inkGlow: 0.22, glowK: 1 },
    blade: { fill: [0.46, 0.70, 1.05], emissive: [0.42, 0.72, 1.2], inkGlow: 0.75, glowK: 1 },
    bladeTip: { fill: [0.82, 0.98, 1.25], emissive: [0.8, 1.1, 1.6], inkGlow: 0.95, glowK: 1 },
    flask: { fill: [1.12, 0.72, 0.24], ink: [1.38, 0.90, 0.34], inkGlow: 0.90, glowK: 1 },
  },
  merchant: {
    skin: { fill: [0.92, 0.64, 0.46], inkGlow: 0.24, glowK: 1 },
    hair: { fill: [0.36, 0.24, 0.18], inkGlow: 0.16, glowK: 1 },
    coat: { fill: [0.48, 0.18, 0.36], inkGlow: 0.18, glowK: 1 },
    lining: { fill: [0.42, 0.16, 0.30], inkGlow: 0.18, glowK: 1 },
    hem: { fill: [0.66, 0.26, 0.30], inkGlow: 0.18, glowK: 1 },
    facing: { fill: [0.76, 0.18, 0.18], ink: [0.98, 0.34, 0.30], inkGlow: 0.36, glowK: 1 },
    pants: { fill: [0.34, 0.28, 0.24], inkGlow: 0.14, glowK: 1 },
    leather: { fill: [0.62, 0.38, 0.20], ink: [0.92, 0.58, 0.32], inkGlow: 0.34, glowK: 1 },
    armor: { fill: [0.48, 0.44, 0.38], inkGlow: 0.20, glowK: 1 },
    bevel: { fill: [0.84, 0.66, 0.30], ink: [1.06, 0.86, 0.42], spec: [1.3, 18], inkGlow: 0.40, glowK: 1 },
    gem: { fill: [1.05, 0.20, 0.32], ink: [1.35, 0.32, 0.44], emissive: [1.3, 0.18, 0.30], inkGlow: 0.85, glowK: 1 },
    flask: { fill: [1.18, 0.80, 0.24], ink: [1.42, 0.98, 0.36], inkGlow: 0.95, glowK: 1 },
  },
  knight: {
    skin: { fill: [0.90, 0.64, 0.48], inkGlow: 0.22, glowK: 1 },
    piping: { fill: [0.74, 0.76, 0.82], ink: [0.90, 0.92, 0.98], inkGlow: 0.30, glowK: 1 },
    coat: { fill: [0.68, 0.14, 0.15], inkGlow: 0.18, glowK: 1 },
    hem: { fill: [0.74, 0.16, 0.16], inkGlow: 0.20, glowK: 1, rim: 1.25 },
    facing: { fill: [0.80, 0.18, 0.16], ink: [1.02, 0.36, 0.30], inkGlow: 0.38, glowK: 1 },
    pants: { fill: [0.34, 0.34, 0.38], inkGlow: 0.14, glowK: 1 },
    armor: { fill: [0.60, 0.64, 0.74], spec: [1.55, 22], rim: 1.45, inkGlow: 0.26, glowK: 1 },
    spike: { fill: [0.66, 0.70, 0.80], ink: [0.98, 1.02, 1.14], spec: [1.5, 22], inkGlow: 0.36, glowK: 1 },
    trim: { fill: [0.82, 0.68, 0.36], ink: [1.06, 0.88, 0.46], spec: [1.35, 20], inkGlow: 0.40, glowK: 1 },
    bevel: { fill: [0.82, 0.76, 0.58], ink: [1.04, 0.96, 0.76], spec: [1.4, 22], inkGlow: 0.42, glowK: 1 },
    flask: { fill: [1.14, 0.66, 0.22], ink: [1.38, 0.84, 0.32], inkGlow: 0.90, glowK: 1 },
  },
  keeper: {
    skin: { fill: [0.94, 0.70, 0.56], inkGlow: 0.24, glowK: 1 },
    piping: { fill: [0.88, 0.88, 0.94], ink: [1.02, 1.02, 1.08], inkGlow: 0.38, glowK: 1 },
    coat: { fill: [0.22, 0.30, 0.66], inkGlow: 0.18, glowK: 1 },
    collar: { fill: [0.26, 0.34, 0.70], inkGlow: 0.18, glowK: 1 },
    lining: { fill: [0.38, 0.22, 0.46], inkGlow: 0.16, glowK: 1 },
    facing: { fill: [0.68, 0.18, 0.26], ink: [0.96, 0.34, 0.42], inkGlow: 0.34, glowK: 1 },
    hem: { fill: [0.88, 0.82, 0.70], inkGlow: 0.24, glowK: 1, rim: 1.35 },
    pants: { fill: [0.26, 0.28, 0.48], inkGlow: 0.14, glowK: 1 },
    leather: { fill: [0.56, 0.34, 0.18], ink: [0.88, 0.54, 0.30], inkGlow: 0.34, glowK: 1 },
    armor: { fill: [0.48, 0.46, 0.52], inkGlow: 0.20, glowK: 1 },
    bevel: { fill: [0.88, 0.70, 0.30], ink: [1.10, 0.90, 0.42], spec: [1.4, 22], inkGlow: 0.44, glowK: 1 },
    flask: { fill: [1.18, 0.80, 0.24], ink: [1.44, 0.98, 0.36], inkGlow: 0.95, glowK: 1 },
  },
});

function addHairCrown(head, mat, { style = 'short' } = {}) {
  if (style === 'short') {
    const cap = mkPart([
      place(ellipsoidGeometry(0.115, 0.068, 0.125, { widthSegs: 12, heightSegs: 6 }), 0, 0.20, -0.015),
      place(ellipsoidGeometry(0.095, 0.055, 0.085, { widthSegs: 10, heightSegs: 6 }), 0, 0.145, -0.075),
    ]);
    return addProp(head, cap, mat);
  }
  if (style === 'long') {
    const hair = mkPart([
      place(ellipsoidGeometry(0.118, 0.075, 0.128, { widthSegs: 12, heightSegs: 6 }), 0, 0.19, -0.025),
      place(limbGeometry({ length: 0.28, r0: 0.024, r1: 0.008, radial: 8, rings: 4 }), -0.075, 0.08, 0.04, Math.PI / 2 - 0.15, 0, -0.1),
      place(limbGeometry({ length: 0.28, r0: 0.024, r1: 0.008, radial: 8, rings: 4 }), 0.075, 0.08, 0.04, Math.PI / 2 - 0.15, 0, 0.1),
      place(limbGeometry({ length: 0.30, r0: 0.045, r1: 0.018, radial: 10, rings: 4 }), 0, 0.12, -0.085, Math.PI / 2 + 0.18),
    ]);
    return addProp(head, hair, mat);
  }
  return null;
}

function addBeard(head, mat, { len = 0.14, wid = 0.055, split = false } = {}) {
  const g = split
    ? mkPart([
      place(limbGeometry({ length: len, r0: 0.024, r1: 0.008, radial: 8, rings: 4 }), -0.022, 0.04, 0.072, Math.PI / 2 - 0.14, 0, -0.08),
      place(limbGeometry({ length: len, r0: 0.024, r1: 0.008, radial: 8, rings: 4 }), 0.022, 0.04, 0.072, Math.PI / 2 - 0.14, 0, 0.08),
      place(ellipsoidGeometry(wid, 0.028, 0.035, { widthSegs: 10, heightSegs: 6 }), 0, 0.048, 0.072),
    ])
    : mkPart([
      place(ellipsoidGeometry(wid, 0.055, 0.048, { widthSegs: 10, heightSegs: 6 }), 0, 0.032, 0.068),
      place(limbGeometry({ length: len, r0: wid * 0.72, r1: 0.014, radial: 8, rings: 4 }), 0, 0.025, 0.066, Math.PI / 2 - 0.16),
    ]);
  return addProp(head, g, mat);
}

function addDrapedHood(head, outerMat, trimMat) {
  const hood = mkPart([
    place(arcPlate(0.0, 0.27, 0.156, 0.145, Math.PI, 2.32, 16), 0, 0.01, -0.012),
    place(spike(0.28, 0.088, [0, 0.19, -0.04], [0, 0.16, -1], [0, -0.18, 0], 0.28, 8, 0.85), 0, 0, 0),
    place(ellipsoidGeometry(0.135, 0.055, 0.13, { widthSegs: 12, heightSegs: 6 }), 0, 0.25, -0.008),
  ]);
  addProp(head, hood, outerMat);
  addProp(head, place(arcPlate(0.0, 0.25, 0.160, 0.160, Math.PI, 1.85, 12), 0, 0.01, 0.006), trimMat);
}

function buildLanternGroup(M, s = 1, glowMat = null) {
  const l = new THREE.Group();
  const cage = mkPart([
    place(ring(0.052 * s, 0.052 * s, 0.015 * s, 10), 0, 0.072 * s, 0),
    place(ring(0.048 * s, 0.048 * s, 0.014 * s, 10), 0, -0.072 * s, 0),
    boxGeometry(0.011 * s, 0.145 * s, 0.011 * s, 0.04 * s, 0, 0),
    boxGeometry(0.011 * s, 0.145 * s, 0.011 * s, -0.04 * s, 0, 0),
    place(kiteGeometry(0.052 * s, 0.04 * s, 0.052 * s), 0, 0.092 * s, 0),
  ]);
  addProp(l, cage, M.armor);
  addProp(l, ellipsoidGeometry(0.033 * s, 0.052 * s, 0.033 * s, { widthSegs: 10, heightSegs: 8 }), glowMat ?? M.flask);
  return l;
}

function buildHourglassGroup(M, s = 1, glowMat = null) {
  const h = new THREE.Group();
  const frame = mkPart([
    place(ring(0.075 * s, 0.075 * s, 0.014 * s, 12), 0, 0.105 * s, 0),
    place(ring(0.075 * s, 0.075 * s, 0.014 * s, 12), 0, -0.105 * s, 0),
    boxGeometry(0.012 * s, 0.21 * s, 0.012 * s, 0.064 * s, 0, 0),
    boxGeometry(0.012 * s, 0.21 * s, 0.012 * s, -0.064 * s, 0, 0),
  ]);
  addProp(h, frame, M.bevel);
  const bulbs = mkPart([
    place(kiteGeometry(0.046 * s, 0.058 * s, 0.046 * s), 0, 0.048 * s, 0),
    place(kiteGeometry(0.046 * s, 0.058 * s, 0.046 * s), 0, -0.048 * s, 0),
  ]);
  addProp(h, bulbs, glowMat ?? M.flask);
  return h;
}

export function buildNpcRig(U, def) {
  const kind = def.id;
  const hero = buildHero(U, NPC_LOADOUTS[kind] ?? NPC_LOADOUTS.blacksmith, { self: false });
  const { root, body, pelvis, spine, chest, head, arms, legs, coat, streamers, materials: M } = hero;
  tintHero(M, NPC_TINTS[kind]);
  for (const mat of hero.mats ?? []) {
    if (mat?.uniforms?.uArtOwn) mat.uniforms.uArtOwn.value = 1.0;
  }
  root.name = `npc_${kind}`;
  root.scale.setScalar(NPC_SCALES[kind] ?? HERO_SCALE);

  const anim = { hero, parts: {}, basePose: {} };

  if (kind === 'blacksmith') {
    // Wide muscular smith stance (compensate ankle roll so soles stay flat on cobblestones)
    legs.R.thigh.rotation.set(-0.04, -0.08, -0.09);
    legs.L.thigh.rotation.set(0.04, 0.08, 0.09);
    legs.R.foot.rotation.z = 0.09;
    legs.L.foot.rotation.z = -0.09;
    arms.R.upper.rotation.set(-0.26, 0, -0.22);
    arms.R.fore.rotation.set(-0.18, 0, 0.12);
    arms.L.upper.rotation.set(0.06, 0, 0.18);
    arms.L.fore.rotation.set(-0.24, 0, -0.08);

    addBeard(head, M.piping, { len: 0.10, wid: 0.058 });
    addHairCrown(head, M.piping, { style: 'short' });

    // Layered riveted iron right pauldron reinforcement + leather smith's hourglass bib apron
    addProp(hero.pauldron, mkPart([
      place(arcPlate(0.04, -0.14, 0.145, 0.165, -Math.PI / 2, 1.05, 8), 0, 0.04, 0),
      place(arcPlate(-0.08, -0.20, 0.135, 0.15, -Math.PI / 2, 0.95, 8), 0, 0.04, 0),
    ]), M.armor);
    addProp(chest, mkPart([
      boxGeometry(0.24, 0.36, 0.035, 0, 0.22, 0.138),
      boxGeometry(0.04, 0.22, 0.025, -0.09, 0.32, 0.15, 0, 0, 0.12),
      boxGeometry(0.04, 0.22, 0.025, 0.09, 0.32, 0.15, 0, 0, -0.12),
    ]), M.leather);
    addProp(chest, place(starGeometry(0.045, 0.045, 0.45, 0.015, 0.01), 0, 0.26, 0.16, Math.PI / 2), M.flask);

    // Lower apron skirt panel + heavy smith belt with tongs & tools + swaying waist lantern
    addProp(pelvis, mkPart([
      boxGeometry(0.26, 0.44, 0.032, 0, -0.22, 0.138),
      boxGeometry(0.035, 0.18, 0.03, -0.14, -0.10, 0.135, 0, 0, 0.15), // Tongs
      boxGeometry(0.06, 0.12, 0.05, -0.19, -0.04, 0.04), // Tool pouch
    ]), M.leather);
    const lantern = buildLanternGroup(M, 0.92, M.flask);
    lantern.position.set(0.21, -0.10, 0.08);
    pelvis.add(lantern);
    anim.parts.lantern = lantern;

    // Towering 2-handed Square Rune Forgehammer resting upright on ground under right gauntlet
    const hammer = new THREE.Group();
    hammer.position.set(-0.36, 0, 0.24);
    addProp(hammer, mkPart([
      place(limbGeometry({ length: 1.05, r0: 0.022, r1: 0.025, radial: 8, rings: 3 }), 0, 0.16, 0, -Math.PI / 2), // Tall haft up to palm
      boxGeometry(0.18, 0.22, 0.28, 0, 0.11, 0), // Heavy beveled forgehammer head on floor
      boxGeometry(0.20, 0.08, 0.30, 0, 0.11, 0), // Iron collar bands
    ]), M.armor);
    addProp(hammer, boxGeometry(0.19, 0.09, 0.09, 0, 0.11, 0), M.flask); // Glowing hourglass face on hammer
    root.add(hammer);

    // Blacksmith Sanctuary Station: Horned Obsidian Anvil + Glowing Stone Forge Hearth beside him
    const anvil = new THREE.Group();
    anvil.position.set(0.74, 0, 0.24);
    anvil.rotation.y = -0.35;
    addProp(anvil, place(bandGeometry(0.20, 0.18, 0.30, 12), 0, 0.15, 0), M.leather); // Hardwood timber stump
    addProp(anvil, mkPart([
      boxGeometry(0.26, 0.22, 0.22, 0, 0.40, 0), // Anvil waist
      boxGeometry(0.62, 0.15, 0.26, 0.02, 0.58, 0), // Anvil striking face
      place(spike(0.28, 0.08, [0, 0, 0], [-1, 0.08, 0], [0, 0, 0], 0.06, 6, 1), -0.28, 0.57, 0),
    ]), M.bevel);
    root.add(anvil);

    const hearth = new THREE.Group();
    hearth.position.set(-0.82, 0, -0.46);
    hearth.rotation.y = 0.45;
    addProp(hearth, mkPart([
      boxGeometry(0.72, 0.48, 0.56, 0, 0.24, 0),
      boxGeometry(0.80, 0.08, 0.64, 0, 0.50, 0),
      boxGeometry(0.56, 0.54, 0.24, 0, 0.76, -0.16),
    ]), M.armor);
    addProp(hearth, boxGeometry(0.78, 0.05, 0.60, 0, 0.49, 0), M.bevel);
    const coals = addProp(hearth, ellipsoidGeometry(0.24, 0.085, 0.20, { widthSegs: 10, heightSegs: 6 }), M.flask, 0, 0.55, 0.04);
    anim.parts.coals = coals;
    root.add(hearth);
  } else if (kind === 'oracle') {
    // Graceful ritual posture: both forearms raised with upturned palms
    arms.L.upper.rotation.set(-0.28, 0.15, 0.44);
    arms.L.fore.rotation.set(-1.18, 0.15, -0.15);
    arms.R.upper.rotation.set(-0.28, -0.15, -0.44);
    arms.R.fore.rotation.set(-1.18, -0.15, 0.15);

    // Draped pointed prophetess cowl framing pale face + flowing silver locks + pure luminous silver eyes
    addDrapedHood(head, M.coat, M.piping);
    addHairCrown(head, M.piping, { style: 'long' });
    for (const ex of [-0.032, 0.032]) {
      addProp(head, ellipsoidGeometry(0.015, 0.008, 0.01, { widthSegs: 8, heightSegs: 4 }), M.bladeTip, ex, 0.138, 0.095);
    }

    // Moon belt buckle + vertical white scripture center stole + waist hanging hourglass + scripture sleeve sashes
    addProp(pelvis, place(ring(0.06, 0.06, 0.014, 14), 0, -0.02, 0.14, Math.PI / 2), M.bevel);
    addProp(pelvis, boxGeometry(0.14, 0.72, 0.024, 0, -0.34, 0.132), M.hem);
    addProp(chest, boxGeometry(0.12, 0.34, 0.024, 0, 0.14, 0.132), M.hem);
    const waistHg = buildHourglassGroup(M, 0.78, M.flask);
    waistHg.position.set(0.18, -0.14, 0.09);
    pelvis.add(waistHg);
    addProp(arms.L.fore, place(tatterStrip(0.56, 0.12, { fork: true, curl: 0.18, seed: 12 }), 0.02, -0.18, 0), M.hem);
    addProp(arms.R.fore, place(tatterStrip(0.56, 0.12, { fork: true, curl: 0.18, seed: 21 }), -0.02, -0.18, 0), M.hem);

    // Grand Celestial XI Lunar Halo behind shoulders/head
    const halo = new THREE.Group();
    halo.position.set(0, 0.56, -0.18);
    addProp(halo, mkPart([
      place(ring(0.42, 0.42, 0.018, 28), 0, 0, 0, Math.PI / 2),
      place(ring(0.32, 0.32, 0.012, 24), 0, 0, 0, Math.PI / 2),
      boxGeometry(0.018, 0.12, 0.018, 0, 0.42, 0),
      place(kiteGeometry(0.035, 0.06, 0.018), 0, 0.50, 0),
    ]), M.bevel);
    addProp(halo, place(kiteGeometry(0.026, 0.044, 0.018), 0, 0.50, 0), M.bladeTip);
    chest.add(halo);
    anim.parts.halo = halo;

    // Levitating Luminous Sand Hourglass hovering smoothly above left upturned palm
    const floatHg = buildHourglassGroup(M, 0.92, M.flask);
    floatHg.position.set(0.36, 1.38, 0.36);
    root.add(floatHg);
    anim.parts.hourglass = floatHg;

    // Inscribed Astral Floor Ring at Oracle's Sanctuary circle
    addProp(root, place(ring(0.95, 0.95, 0.014, 32), 0, 0.015, 0), M.blade);
  } else if (kind === 'merchant') {
    // Leaning slightly forward: right hand steadies shepherd staff, left extends golden coin relic
    spine.rotation.x = 0.08;
    arms.R.upper.rotation.set(-0.38, 0, -0.18);
    arms.R.fore.rotation.set(-0.52, 0, 0.08);
    arms.L.upper.rotation.set(-0.42, 0, 0.16);
    arms.L.fore.rotation.set(-0.92, 0, -0.08);

    addDrapedHood(head, M.coat, M.bevel);
    addHairCrown(head, M.hair, { style: 'short' });
    addBeard(head, M.hair, { len: 0.09, wid: 0.05 });

    // Waist explorer clutter: belt pouches, brass trader bell, astrolabe spoked wheel
    addProp(pelvis, mkPart([
      boxGeometry(0.085, 0.12, 0.065, -0.17, -0.05, 0.08),
      boxGeometry(0.085, 0.12, 0.065, 0.17, -0.05, 0.08),
      place(ring(0.045, 0.045, 0.012, 12), 0.11, -0.14, 0.13, Math.PI / 2),
      place(spike(0.075, 0.036, [0, 0, 0], [0, -1, 0], [0, 0, 0], 0, 8, 1), -0.09, -0.10, 0.135),
    ]), M.bevel);

    // Towering Collector's Pack strapped to back (chest + rolled bedroll + glowing potion vials + scrolls + cage)
    const pack = new THREE.Group();
    pack.position.set(0, 0.22, -0.23);
    addProp(pack, mkPart([
      boxGeometry(0.36, 0.44, 0.22, 0, 0, 0),
      place(limbGeometry({ length: 0.42, r0: 0.082, r1: 0.082, radial: 12, rings: 4 }), -0.21, 0.26, 0, 0, Math.PI / 2, 0), // Top rolled bedroll
      place(limbGeometry({ length: 0.28, r0: 0.028, r1: 0.028, radial: 8, rings: 2 }), -0.19, 0.04, 0.04, -Math.PI / 2, 0, 0.15), // Scroll 1
      place(limbGeometry({ length: 0.26, r0: 0.026, r1: 0.026, radial: 8, rings: 2 }), -0.15, 0.05, -0.04, -Math.PI / 2, 0, 0.1), // Scroll 2
    ]), M.leather);
    // Glowing Crimson Vial & Amber Flask on pack pocket + Brass Astrolabe Sphere Cage
    addProp(pack, ellipsoidGeometry(0.044, 0.068, 0.044, { widthSegs: 10, heightSegs: 8 }), M.gem, 0.19, -0.08, -0.06);
    addProp(pack, ellipsoidGeometry(0.038, 0.06, 0.038, { widthSegs: 10, heightSegs: 8 }), M.flask, 0.19, -0.06, 0.04);
    addProp(pack, mkPart([
      place(ring(0.095, 0.095, 0.012, 14), 0.18, -0.18, -0.14, Math.PI / 2),
      place(ring(0.095, 0.095, 0.012, 14), 0.18, -0.18, -0.14, 0.4, 0.9),
    ]), M.bevel);
    chest.add(pack);

    // Tall Gnarled Shepherd's Quarterstaff + curved top crook + Hanging Warm Lantern + Offered Gold Coin
    const staff = new THREE.Group();
    staff.position.set(-0.34, 0, 0.22);
    addProp(staff, mkPart([
      place(limbGeometry({ length: 1.54, r0: 0.022, r1: 0.016, radial: 8, rings: 4 }), 0, 0, 0, -Math.PI / 2),
      place(limbGeometry({ length: 0.14, r0: 0.016, r1: 0.014, radial: 7, rings: 2 }), 0, 1.52, 0, -Math.PI / 2 + 0.55),
      place(limbGeometry({ length: 0.14, r0: 0.014, r1: 0.012, radial: 7, rings: 2 }), 0, 1.62, 0.08, -Math.PI / 2 + 1.45),
      place(limbGeometry({ length: 0.11, r0: 0.012, r1: 0.009, radial: 7, rings: 2 }), 0, 1.63, 0.21, -Math.PI / 2 + 2.4),
    ]), M.leather);
    const lantern = buildLanternGroup(M, 0.9, M.flask);
    lantern.position.set(0, 1.46, 0.20);
    staff.add(lantern);
    anim.parts.lantern = lantern;
    root.add(staff);

    // Golden Relic Coin held in outstretched left fingers
    addProp(arms.L.wrist, place(ring(0.036, 0.036, 0.01, 12), 0.01, -0.05, 0.04, 0.4, 0.5), M.flask);

    // Merchant Strapped Wooden Relic Crate + Brass Hardware beside his boots
    addProp(root, boxGeometry(0.44, 0.36, 0.36, 0.66, 0.18, 0.20, 0, 0.25, 0), M.leather);
    addProp(root, mkPart([
      boxGeometry(0.46, 0.045, 0.38, 0.66, 0.34, 0.20, 0, 0.25, 0),
      boxGeometry(0.46, 0.045, 0.38, 0.66, 0.04, 0.20, 0, 0.25, 0),
    ]), M.bevel);
  } else if (kind === 'knight') {
    // Stoic Vigil Pose: both gauntlets brought center-forward resting clasped over planted greatsword pommel
    arms.R.upper.rotation.set(-0.46, -0.22, -0.18);
    arms.R.fore.rotation.set(-0.56, -0.24, 0.32);
    arms.L.upper.rotation.set(-0.46, 0.22, 0.18);
    arms.L.fore.rotation.set(-0.56, 0.24, -0.32);

    addBeard(head, M.piping, { len: 0.09, wid: 0.05 });
    addHairCrown(head, M.piping, { style: 'long' });

    // Solar Star-Compass Crest mounted cleanly onto chestplate + Cloak brooch pin
    addProp(chest, mkPart([
      place(ring(0.068, 0.068, 0.015, 16), 0, 0.24, 0.135, Math.PI / 2),
      place(starGeometry(0.085, 0.085, 0.38, 0.016, 0.012), 0, 0.24, 0.14, Math.PI / 2),
      place(ring(0.032, 0.032, 0.012, 10), -0.13, 0.38, 0.115, Math.PI / 2),
    ]), M.trim);

    // Fractured / Broken Halo Arc behind head + hovering Cross Finial at 12 o'clock
    const halo = new THREE.Group();
    halo.position.set(0, 0.56, -0.16);
    addProp(halo, mkPart([
      place(arcPlate(-0.016, 0.016, 0.35, 0.38, -Math.PI * 0.45, 0.95, 14), 0, 0, 0, Math.PI / 2),
      place(arcPlate(-0.016, 0.016, 0.35, 0.38, Math.PI * 0.72, 0.58, 10), 0, 0, 0, Math.PI / 2),
    ]), M.bevel);
    addProp(halo, mkPart([
      boxGeometry(0.016, 0.14, 0.016, 0, 0.44, 0),
      boxGeometry(0.085, 0.016, 0.016, 0, 0.46, 0),
    ]), M.flask);
    chest.add(halo);
    anim.parts.halo = halo;

    // Planted Two-Handed Etched Greatsword centered cleanly directly in front of gauntlets
    const sword = new THREE.Group();
    sword.position.set(0, 0, 0.29);
    addProp(sword, mkPart([
      place(kiteGeometry(0.044, 0.52, 0.016, { zNeg: 0.7 }), 0, 0.52, 0, Math.PI, 0, 0), // Etched steel blade planted y=0
      boxGeometry(0.32, 0.032, 0.036, 0, 1.02, 0), // Broad crossguard
      place(limbGeometry({ length: 0.20, r0: 0.018, r1: 0.02, radial: 8, rings: 2 }), 0, 1.02, 0, -Math.PI / 2), // Leather grip
      place(kiteGeometry(0.032, 0.038, 0.032), 0, 1.24, 0), // Pommel tucked beneath resting gauntlets
    ]), M.bevel);
    addProp(sword, place(tatterStrip(0.32, 0.048, { fork: true, curl: 0.15, seed: 33 }), 0.11, 1.02, 0.01), M.facing);
    root.add(sword);

    // Vigil Ground Stones beside Knight's boots
    addProp(root, mkPart([
      boxGeometry(0.30, 0.10, 0.26, -0.58, 0.05, 0.12, 0, 0.4, 0),
      boxGeometry(0.26, 0.09, 0.24, 0.54, 0.045, -0.14, 0, -0.3, 0),
    ]), M.bevel);
  } else {
    // keeper — The Keeper of Records
    // Right arm folded tightly across chest cradling Tome; Left arm raised forward gripping Armillary Staff
    arms.R.upper.rotation.set(-0.34, -0.25, -0.14);
    arms.R.fore.rotation.set(-1.32, 0.22, 0.48);
    arms.L.upper.rotation.set(-0.42, 0, 0.22);
    arms.L.fore.rotation.set(-0.88, 0, -0.12);

    // Brass round spectacles + Twin-Braided Elder White Beard + Swept Elder Locks + White Archive Stole
    addBeard(head, M.piping, { len: 0.22, wid: 0.046, split: true });
    addHairCrown(head, M.piping, { style: 'long' });
    addProp(pelvis, boxGeometry(0.14, 0.74, 0.024, 0, -0.36, 0.132), M.hem);
    addProp(chest, boxGeometry(0.13, 0.30, 0.024, 0.02, 0.12, 0.132), M.hem);
    addProp(pelvis, place(kiteGeometry(0.036, 0.05, 0.02), 0, -0.22, 0.148), M.flask);
    addProp(head, mkPart([
      place(ring(0.024, 0.024, 0.008, 12), -0.036, 0.138, 0.105, Math.PI / 2),
      place(ring(0.024, 0.024, 0.008, 12), 0.036, 0.138, 0.105, Math.PI / 2),
      boxGeometry(0.022, 0.006, 0.006, 0, 0.138, 0.105),
    ]), M.flask);

    // Dotted Astral Archive Circle + glowing [⧗] Hourglass Apex Finial behind shoulders
    const archHalo = new THREE.Group();
    archHalo.position.set(0, 0.56, -0.18);
    addProp(archHalo, mkPart([
      place(ring(0.40, 0.40, 0.014, 24), 0, 0, 0, Math.PI / 2),
      place(kiteGeometry(0.036, 0.048, 0.018), 0, 0.40, 0),
    ]), M.piping);
    chest.add(archHalo);
    anim.parts.halo = archHalo;

    // Waist Hanging Vault Keys, Lantern, & Stuffed 3-Scroll Leather Chronicle Satchel
    addProp(pelvis, mkPart([
      boxGeometry(0.14, 0.18, 0.09, -0.21, -0.12, -0.02, 0, 0, -0.12), // Hip Satchel
      place(limbGeometry({ length: 0.26, r0: 0.024, r1: 0.024, radial: 8, rings: 2 }), -0.23, -0.02, 0.06, -0.2, 0.4, 1.35),
      place(limbGeometry({ length: 0.25, r0: 0.024, r1: 0.024, radial: 8, rings: 2 }), -0.21, 0.01, -0.06, 0.15, 0.3, 1.45),
      boxGeometry(0.014, 0.14, 0.012, 0.18, -0.12, 0.08), // Brass vault keys
      boxGeometry(0.014, 0.12, 0.012, 0.21, -0.11, 0.06),
    ]), M.leather);
    const lantern = buildLanternGroup(M, 0.78, M.flask);
    lantern.position.set(-0.08, -0.16, 0.16);
    pelvis.add(lantern);
    anim.parts.lantern = lantern;

    // Thick Clasped Leather Hourglass Tome cradled securely against chest front/right
    addProp(chest, boxGeometry(0.22, 0.28, 0.075, -0.13, 0.16, 0.165, 0.15, 0.42, -0.22), M.leather);
    addProp(chest, place(starGeometry(0.04, 0.04, 0.4, 0.012, 0.008), -0.15, 0.16, 0.205, Math.PI / 2, 0.42, 0), M.flask);

    // Tall Ornate Brass Armillary Sphere Staff held in Left hand (+X)
    const staff = new THREE.Group();
    staff.position.set(0.36, 0, 0.22);
    addProp(staff, place(limbGeometry({ length: 1.58, r0: 0.018, r1: 0.015, radial: 8, rings: 3 }), 0, 0, 0, -Math.PI / 2), M.bevel);
    const armillary = new THREE.Group();
    armillary.position.set(0, 1.72, 0);
    addProp(armillary, mkPart([
      place(ring(0.16, 0.16, 0.014, 18), 0, 0, 0, Math.PI / 2),
      place(ring(0.135, 0.135, 0.012, 16), 0, 0, 0, 0.65, 0.55),
      place(ring(0.11, 0.11, 0.012, 16), 0, 0, 0, -0.65, 0.45),
    ]), M.bevel);
    addProp(armillary, ellipsoidGeometry(0.042, 0.042, 0.042, { widthSegs: 10, heightSegs: 8 }), M.flask);
    staff.add(armillary);
    anim.parts.armillary = armillary;
    root.add(staff);

    // Chronicle Book Stack & Brass Trim + Candles beside Keeper
    addProp(root, mkPart([
      boxGeometry(0.30, 0.09, 0.26, -0.62, 0.045, 0.18, 0, 0.3, 0),
      boxGeometry(0.26, 0.08, 0.22, -0.60, 0.125, 0.16, 0, -0.2, 0),
      boxGeometry(0.22, 0.07, 0.19, -0.61, 0.195, 0.17, 0, 0.15, 0),
    ]), M.leather);
    addProp(root, boxGeometry(0.24, 0.02, 0.20, -0.61, 0.23, 0.17, 0, 0.15, 0), M.bevel);
    addProp(root, ellipsoidGeometry(0.026, 0.04, 0.026, { widthSegs: 8, heightSegs: 6 }), M.flask, -0.58, 0.27, 0.18);
  }

  root.traverse((o) => {
    if (o.isMesh) markCaster(o);
  });

  const baseSpineX = spine.rotation.x;
  const baseChestX = chest.rotation.x;

  return {
    root,
    head,
    materials: hero.mats,
    update(t, dt, lookYaw = 0) {
      // Subtle living idle breath on chest/spine + subtle coat sway
      const breath = Math.sin(t * 1.45 + def.seed) * 0.018;
      spine.rotation.x = baseSpineX + breath;
      chest.rotation.x = baseChestX - breath * 0.4;
      for (let i = 0; i < coat.length; i++) {
        if (coat[i]?.rotation) coat[i].rotation.x = 0.04 + Math.sin(t * 1.2 + i + def.seed) * 0.025;
      }
      for (let i = 0; i < streamers.length; i++) {
        if (streamers[i]?.rotation) streamers[i].rotation.x = 0.06 + Math.sin(t * 1.6 + i * 0.9 + def.seed) * 0.04;
      }

      if (head) {
        const diff = Math.atan2(Math.sin(lookYaw - root.rotation.y), Math.cos(lookYaw - root.rotation.y));
        const clamped = Math.max(-0.52, Math.min(0.52, diff));
        head.rotation.y += (clamped - head.rotation.y) * Math.min(1, dt * 4.5);
      }
      if (anim.parts.lantern) {
        anim.parts.lantern.rotation.z = Math.sin(t * 2.0 + def.seed) * 0.08;
      }
      if (anim.parts.hourglass) {
        anim.parts.hourglass.position.y = 1.38 + Math.sin(t * 2.2) * 0.04;
        anim.parts.hourglass.rotation.y = t * 0.72;
      }
      if (anim.parts.armillary) {
        anim.parts.armillary.rotation.y = t * 0.48;
        anim.parts.armillary.rotation.x = Math.sin(t * 0.8) * 0.2;
      }
    },
    dispose() {
      root.traverse((o) => {
        if (o.isMesh) o.geometry?.dispose?.();
      });
      for (const m of hero.mats ?? []) m?.dispose?.();
    },
  };
}
