import { ellipsoidGeometry, limbGeometry } from '../../../render/glyphGeometry.js';
import {
  shellGeometry, bandGeometry, boxGeometry, kiteGeometry,
  ring, spike, place, mergeGeometries, sub, foldLines, limb, gripFist, tatterStrip, ribbonCrease,
} from '../heroGeo.js';
import { hangSheet, panelSkirt } from './sheet.js';
import { buildFreeHand } from './hands.js';
import { buildHoodHair } from './shroud.js';

// Four Sculpted Elden-Ring-Style Armor Sets (`elden.*`):
// 1. Carian Enchanted Knight (sallet helm + crest, silver-inlaid indigo cuirass, fluted pauldrons & royal cloak)
// 2. Raging Wolf Nomad (wolf-plume iron helm, fur mantle & ragged nomad cloak, scarred mail chest)
// 3. Blackflame Confessor (deep black pointed hood, dark tabard, gold-trimmed censor sash & blackflame cloak)
// 4. Crucible Heavy Plate (tree-horned greathelm, heavy layered bronze-copper plate, winged pauldrons & battle kilt)

export const ELDEN_TINTS = Object.freeze({
  carian: Object.freeze({
    armor: Object.freeze({ fill: [0.34, 0.39, 0.50], spec: [1.35, 22], ink: [0.78, 0.85, 1.02] }),
    bevel: Object.freeze({ fill: [0.68, 0.74, 0.90], ink: [0.95, 1.0, 1.15] }),
    trim: Object.freeze({ fill: [0.70, 0.62, 0.36], spec: [1.35, 22], ink: [1.1, 0.95, 0.55] }),
    coat: Object.freeze({ fill: [0.09, 0.14, 0.34], ink: [0.45, 0.58, 1.05], farFill: 0.95 }),
    facing: Object.freeze({ fill: [0.16, 0.24, 0.54], ink: [0.65, 0.78, 1.15] }),
    hem: Object.freeze({ fill: [0.68, 0.64, 0.42], ink: [1.05, 0.92, 0.55] }),
    shirt: Object.freeze({ fill: [0.06, 0.08, 0.14] }),
    pants: Object.freeze({ fill: [0.08, 0.10, 0.18] }),
  }),
  wolf: Object.freeze({
    armor: Object.freeze({ fill: [0.30, 0.31, 0.34], spec: [1.2, 18], ink: [0.76, 0.78, 0.84] }),
    bevel: Object.freeze({ fill: [0.55, 0.57, 0.62], ink: [0.92, 0.94, 0.98] }),
    trim: Object.freeze({ fill: [0.46, 0.36, 0.24], ink: [0.85, 0.72, 0.52] }),
    coat: Object.freeze({ fill: [0.22, 0.23, 0.24], ink: [0.62, 0.64, 0.68] }),
    facing: Object.freeze({ fill: [0.36, 0.34, 0.30], ink: [0.78, 0.75, 0.68] }),
    hem: Object.freeze({ fill: [0.44, 0.44, 0.46], ink: [0.84, 0.84, 0.86] }),
    leather: Object.freeze({ fill: [0.20, 0.13, 0.09], ink: [0.58, 0.42, 0.30] }),
    shirt: Object.freeze({ fill: [0.08, 0.08, 0.09] }),
    pants: Object.freeze({ fill: [0.09, 0.09, 0.10] }),
  }),
  confessor: Object.freeze({
    coat: Object.freeze({ fill: [0.05, 0.05, 0.06], ink: [0.36, 0.36, 0.42] }),
    collar: Object.freeze({ fill: [0.07, 0.07, 0.09], ink: [0.45, 0.45, 0.52] }),
    facing: Object.freeze({ fill: [0.16, 0.14, 0.14], ink: [1.1, 0.75, 0.30] }),
    hem: Object.freeze({ fill: [0.62, 0.45, 0.18], ink: [1.25, 0.85, 0.32], inkGlow: 0.25 }),
    armor: Object.freeze({ fill: [0.14, 0.14, 0.16], ink: [0.55, 0.52, 0.58] }),
    trim: Object.freeze({ fill: [0.68, 0.50, 0.18], ink: [1.15, 0.85, 0.32] }),
    shirt: Object.freeze({ fill: [0.03, 0.03, 0.04] }),
    pants: Object.freeze({ fill: [0.05, 0.05, 0.06] }),
  }),
  crucible: Object.freeze({
    armor: Object.freeze({ fill: [0.46, 0.22, 0.14], spec: [1.4, 22], ink: [0.95, 0.56, 0.36] }),
    spike: Object.freeze({ fill: [0.52, 0.26, 0.16], ink: [1.05, 0.62, 0.38] }),
    bevel: Object.freeze({ fill: [0.76, 0.48, 0.26], ink: [1.15, 0.82, 0.48] }),
    trim: Object.freeze({ fill: [0.72, 0.46, 0.22], ink: [1.18, 0.78, 0.40] }),
    coat: Object.freeze({ fill: [0.18, 0.07, 0.06], ink: [0.75, 0.34, 0.26] }),
    facing: Object.freeze({ fill: [0.36, 0.14, 0.10], ink: [0.92, 0.46, 0.32] }),
    hem: Object.freeze({ fill: [0.65, 0.38, 0.20], ink: [1.05, 0.68, 0.38] }),
    shirt: Object.freeze({ fill: [0.09, 0.05, 0.04] }),
    pants: Object.freeze({ fill: [0.10, 0.06, 0.05] }),
  }),
});

const HOOD_HAIR = {
  fringe: [[-0.035, 0.21, 0.075, -0.35, -1, 0.4, 0.075, 0.012, 0.2], [0.035, 0.21, 0.075, 0.35, -1, 0.4, 0.075, 0.012, 0.2]],
  sides: [[0.075, 0.17, 0.05, 0.18, -1, 0.12, 0.16, 0.015, 0.18]],
};

// ---------------- Shared Plate Chest / Limbs Helpers ----------------
function buildPlateChest(ctx, style) {
  const { spine, chest, M, BODY, REST, mesh } = ctx;
  const ySp = (h) => h - REST.spine, yCh = (h) => h - REST.chest;
  const SHELL = BODY.shell, top = SHELL[SHELL.length - 1];
  const rings = [...SHELL, { y: top.y + 0.02, rx: 0.064, rz: 0.062 }].map((r) => ({ ...r, rx: r.rx + 0.012, rz: r.rz + 0.012, gap: 0, y: ySp(r.y) }));
  mesh(spine, foldLines(shellGeometry(rings, { sub: 3, cols: 24 }), (x, y) => 0.5 + 0.45 * Math.sin((y - ySp(1.18)) * 42)), M.shirt);

  const plastron = [
    sub(place(boxGeometry(0.24, 0.22, 0.15), 0, yCh(1.36), 0.03, -0.08, 0, 0), 0),
    sub(place(boxGeometry(0.20, 0.18, 0.13), 0, yCh(1.37), -0.04, 0.08, 0, 0), 1),
  ];
  if (style === 'crucible') {
    plastron.push(sub(place(boxGeometry(0.18, 0.14, 0.06), 0, yCh(1.37), 0.11, -0.1, 0, 0), 1));
  }
  mesh(chest, mergeGeometries(plastron), style === 'confessor' ? M.coat : M.armor);
  mesh(chest, bandGeometry(0.118, 0.104, 0.028, 20).translate(0, yCh(1.48), 0.008), M.trim);

  const W = SHELL[1];
  mesh(spine, bandGeometry(W.rx + 0.028, W.rz + 0.028, 0.075, 26), style === 'carian' ? M.facing : M.leather, 0, ySp(1.19), W.cz ?? 0);
  mesh(spine, ring(0.024, 0.024, 0.008, 12).rotateX(Math.PI / 2), M.trim, 0, ySp(1.19), W.rz + 0.034);
}

function buildPlateArms(ctx, style) {
  const { arms, sword, M, DIM, BODY, mesh } = ctx;
  const [ua0, ua1] = BODY.upperArm, [fa0, fa1] = BODY.foreArm, HK = BODY.hand;
  const F = gripFist(HK);
  mesh(sword, mergeGeometries([F.fingers, F.thumb, F.ridge]), M.armor);
  for (const s of [-1, 1]) {
    const { upper, fore } = arms[s < 0 ? 'R' : 'L'];
    mesh(upper, sub(limb({ length: DIM.upperArm, r0: ua0 + 0.006, r1: ua1 + 0.008, radial: 10 }), 0), M.shirt);
    mesh(fore, mergeGeometries([
      sub(limb({ length: DIM.foreArm - 0.03, r0: fa0 + 0.012, r1: fa1 + 0.012, radial: 10 }), 1),
      bandGeometry(fa1 + 0.015, fa1 + 0.015, 0.024, 12).translate(0, -DIM.foreArm + 0.055, 0),
    ]), style === 'confessor' ? M.leather : M.armor);
    mesh(fore, ring(fa1 + 0.017, fa1 + 0.017, 0.006, 12).translate(0, -DIM.foreArm + 0.055, 0), M.trim);
  }
  const off = buildFreeHand(ctx);
  return { ...off };
}

function buildPlateLegs(ctx, style) {
  const { pelvis, legs, M, DIM, BODY, mesh } = ctx;
  mesh(pelvis, ellipsoidGeometry(...BODY.hips.r, { widthSegs: 12, heightSegs: 8 }).translate(...BODY.hips.c), M.pants);
  const [tr0, tr1] = BODY.thigh, [sr0, sr1] = BODY.shin;
  for (const s of ['R', 'L']) {
    const { thigh, shin, foot } = legs[s];
    mesh(thigh, sub(limb({ length: DIM.thigh, r0: tr0 + 0.004, r1: tr1 + 0.004, bulge: BODY.thigh[2], radial: 10 }), 1), M.pants);
    mesh(shin, mergeGeometries([
      sub(limb({ length: DIM.shin, r0: sr0 + 0.008, r1: sr1 + 0.008, bulge: BODY.shin[2], radial: 10 }), 0),
      place(boxGeometry(0.048, 0.055, 0.036), 0, -0.02, 0.045),
    ]), style === 'confessor' ? M.leather : M.armor);
    mesh(foot, ellipsoidGeometry(...BODY.foot.r, { widthSegs: 10, heightSegs: 6 }).translate(...BODY.foot.c), style === 'confessor' ? M.leather : M.armor);
  }
}

function buildDualPauldrons(ctx, wings = false) {
  const { pauldron, arms, M, mesh } = ctx;
  const mk = (s) => shellGeometry([
    { y: -0.02, rx: 0.095, rz: 0.092, gap: 0 },
    { y: 0.035, rx: 0.114, rz: 0.110, gap: 0 },
    { y: 0.075, rx: 0.074, rz: 0.074, gap: 0 },
  ], { sub: 1, cols: 14, arc: s < 0 ? [-Math.PI * 0.78, Math.PI * 0.2] : [-Math.PI * 0.2, Math.PI * 0.78] });
  mesh(pauldron, sub(mk(-1), 0), M.armor);
  mesh(arms.L.upper, sub(mk(1), 0), M.armor);
  if (wings) {
    mesh(pauldron, spike(0.17, 0.025, [-0.04, 0.055, 0], [-0.55, 0.85, -0.2], [0, 1, 0], 0.25, 5), M.spike);
    mesh(arms.L.upper, spike(0.17, 0.025, [0.04, 0.055, 0], [0.55, 0.85, -0.2], [0, 1, 0], 0.25, 5), M.spike);
  }
  mesh(pauldron, ring(0.088, 0.088, 0.008, 12).translate(-0.02, 0.03, 0), M.trim);
}

// ---------------- Custom Helms / Hoods & Cloaks ----------------
function buildCarianHelm({ head, M, mesh, joint }) {
  // Enchanted Knight fluted Sallet Helm + visor ridge + sweeping blue royal plume streamer
  const helm = shellGeometry([
    { y: 0.02, rx: 0.102, rz: 0.112, gap: 0 },
    { y: 0.15, rx: 0.106, rz: 0.118, gap: 0 },
    { y: 0.25, rx: 0.072, rz: 0.086, gap: 0 },
    { y: 0.28, rx: 0.018, rz: 0.022, gap: 0 },
  ], { sub: 2, cols: 20 });
  mesh(head, mergeGeometries([
    sub(helm, 0),
    sub(place(boxGeometry(0.16, 0.048, 0.065), 0, 0.125, 0.092, 0.18, 0, 0), 1),
    sub(place(kiteGeometry(0.022, 0.07, 0.12, { zNeg: 0.5 }), 0, 0.26, -0.02), 1),
  ]), M.armor);
  mesh(head, ring(0.104, 0.11, 0.012, 16).translate(0, 0.165, 0), M.trim);
  const s0 = joint(head, 0, 0.27, -0.09);
  mesh(s0, foldLines(tatterStrip(0.32, 0.058, { fork: true, curl: 0.16, seed: 501 }), ribbonCrease(0.058, 0.4)), M.facing);
  return { streamers: [{ segs: [s0, joint(s0, 0, -0.32, 0)], len: [0.32, 0.05], out: 0.12, lag: 0.72, max: 1.9, head: true }] };
}

function buildWolfHelm({ head, M, mesh, joint }) {
  // Raging Wolf Iron Mask-Helm + flowing pale-silver mane plume
  buildHoodHair(head, M, mesh, HOOD_HAIR);
  const helm = shellGeometry([
    { y: 0.03, rx: 0.10, rz: 0.108, gap: 0 },
    { y: 0.17, rx: 0.104, rz: 0.114, gap: 0 },
    { y: 0.255, rx: 0.062, rz: 0.072, gap: 0 },
    { y: 0.285, rx: 0.016, rz: 0.02, gap: 0 },
  ], { sub: 2, cols: 18 });
  mesh(head, mergeGeometries([
    sub(helm, 0),
    sub(place(boxGeometry(0.13, 0.06, 0.055), 0, 0.09, 0.095, 0.22, 0, 0), 1),
    sub(spike(0.09, 0.018, [-0.065, 0.23, 0.02], [-0.2, 0.9, 0.25], [0, 1, 0], 0.15, 4), 1),
    sub(spike(0.09, 0.018, [0.065, 0.23, 0.02], [0.2, 0.9, 0.25], [0, 1, 0], 0.15, 4), 1),
  ]), M.armor);
  const s0 = joint(head, 0, 0.25, -0.095);
  mesh(s0, foldLines(tatterStrip(0.40, 0.075, { fork: true, curl: 0.22, seed: 511 }), ribbonCrease(0.075, 0.6)), M.hem);
  return { streamers: [{ segs: [s0, joint(s0, 0, -0.40, 0)], len: [0.40, 0.05], out: 0.14, lag: 0.78, max: 2.0, head: true }] };
}

function buildConfessorHood({ head, M, mesh }) {
  // Deep Obsidian Pointed Confessor Hood with gold embroidered trim
  const hood = shellGeometry([
    { y: 0.0, rx: 0.125, rz: 0.13, cz: -0.015, gap: 0.05 },
    { y: 0.16, rx: 0.118, rz: 0.128, cz: -0.015, gap: 0.04 },
    { y: 0.26, rx: 0.088, rz: 0.10, cz: -0.04, gap: 0.01 },
    { y: 0.34, rx: 0.024, rz: 0.032, cz: -0.09, gap: 0 },
  ], { sub: 2, cols: 20 });
  mesh(head, sub(hood, 0), M.coat);
  mesh(head, ring(0.118, 0.122, 0.012, 16).rotateX(-0.2).translate(0, 0.15, 0.015), M.trim);
}

function buildCrucibleHelm({ head, M, mesh }) {
  // Heavy Bronze Crucible Axe-Crested Greathelm
  const drum = shellGeometry([
    { y: -0.01, rx: 0.112, rz: 0.116, gap: 0 },
    { y: 0.14, rx: 0.112, rz: 0.116, gap: 0 },
    { y: 0.255, rx: 0.096, rz: 0.102, gap: 0 },
    { y: 0.28, rx: 0.025, rz: 0.025, gap: 0 },
  ], { sub: 2, cols: 18 });
  const crest = [
    sub(drum, 0),
    sub(place(kiteGeometry(0.024, 0.13, 0.16, { zNeg: 0.7 }), 0, 0.27, 0.01), 1),
    sub(spike(0.14, 0.022, [-0.075, 0.22, 0.03], [-0.4, 0.85, 0.35], [0, 1, 0], 0.22, 4), 1),
    sub(spike(0.14, 0.022, [0.075, 0.22, 0.03], [0.4, 0.85, 0.35], [0, 1, 0], 0.22, 4), 1),
  ];
  mesh(head, mergeGeometries(crest), M.armor);
  mesh(head, place(boxGeometry(0.18, 0.028, 0.05), 0, 0.125, 0.10), M.trim);
}

const ELDEN_CAPE = [
  { at: [-0.08, 0.23, -0.09], ry: Math.PI - 0.18, w: [0.20, 0.31, 0.40], len: [0.48, 0.50], out: 0.22, wrap: 0.26, lag: 0.65, max: 1.5, inMax: -0.04, hemFrom: 0.68, seed: 611 },
  { at: [0.08, 0.23, -0.09], ry: -Math.PI + 0.18, w: [0.20, 0.31, 0.40], len: [0.48, 0.50], out: 0.22, wrap: 0.26, lag: 0.65, max: 1.5, inMax: -0.04, hemFrom: 0.68, seed: 617 },
];

const ELDEN_SKIRT = [
  { az: Math.PI - 0.34, w: [0.22, 0.28, 0.35], len: [0.36, 0.40], strips: [0.16, 0.22, 0.18], fork: [0, 1, 0], out: 0.18, flare: 0.24, skew: -1.1, slant: 0.12, edge: 1, hemFrom: 0.65, breeze: 1.0, idleFlare: [0.06, 0.09] },
  { az: -Math.PI + 0.34, w: [0.22, 0.28, 0.35], len: [0.36, 0.40], strips: [0.18, 0.22, 0.16], fork: [0, 1, 0], out: 0.18, flare: 0.24, skew: 1.1, slant: 0.12, edge: -1, hemFrom: 0.65, breeze: 1.0, idleFlare: [0.06, 0.09] },
];

function buildCapeSet(ctx) {
  const { chest, M } = ctx;
  return { streamers: ELDEN_CAPE.map((d) => hangSheet(ctx, chest, d, { face: M.coat, back: M.lining, hem: M.hem })) };
}

export const ELDEN_ITEMS = [
  // Astral Sentinel
  { id: 'elden.carianHead', slot: 'head', name: 'Astral Sentinel Helm', set: 'Astral Sentinel', shadowsFace: true, hair: ['cap'], build: buildCarianHelm },
  { id: 'elden.carianShoulders', slot: 'shoulders', name: 'Astral Fluted Pauldrons', set: 'Astral Sentinel', build: (c) => buildDualPauldrons(c, false) },
  { id: 'elden.carianChest', slot: 'chest', name: 'Astral Enamel Cuirass', set: 'Astral Sentinel', build: (c) => buildPlateChest(c, 'carian') },
  { id: 'elden.carianArms', slot: 'arms', name: 'Astral Silver Gauntlets', set: 'Astral Sentinel', build: (c) => buildPlateArms(c, 'carian') },
  { id: 'elden.carianWaist', slot: 'waist', name: 'Astral Surcoat Tassets', set: 'Astral Sentinel', build: (c) => panelSkirt(c, ELDEN_SKIRT, { seed: 601 }) },
  { id: 'elden.carianLegs', slot: 'legs', name: 'Astral Plate Greaves', set: 'Astral Sentinel', build: (c) => buildPlateLegs(c, 'carian') },
  { id: 'elden.carianBack', slot: 'back', name: 'Astral Ward Mantle', set: 'Astral Sentinel', build: buildCapeSet },

  // Ashfang Marauder
  { id: 'elden.wolfHead', slot: 'head', name: 'Ashfang Mane Helm', set: 'Ashfang Marauder', shadowsFace: true, hair: ['cap'], build: buildWolfHelm },
  { id: 'elden.wolfShoulders', slot: 'shoulders', name: 'Ashfang Pauldrons', set: 'Ashfang Marauder', build: (c) => buildDualPauldrons(c, false) },
  { id: 'elden.wolfChest', slot: 'chest', name: 'Ashfang Riveted Mail', set: 'Ashfang Marauder', build: (c) => buildPlateChest(c, 'wolf') },
  { id: 'elden.wolfArms', slot: 'arms', name: 'Ashfang Iron Vambraces', set: 'Ashfang Marauder', build: (c) => buildPlateArms(c, 'wolf') },
  { id: 'elden.wolfWaist', slot: 'waist', name: 'Ashfang War-Tassets', set: 'Ashfang Marauder', build: (c) => panelSkirt(c, ELDEN_SKIRT, { seed: 605 }) },
  { id: 'elden.wolfLegs', slot: 'legs', name: 'Ashfang Iron Greaves', set: 'Ashfang Marauder', build: (c) => buildPlateLegs(c, 'wolf') },
  { id: 'elden.wolfBack', slot: 'back', name: 'Tattered Pelt Cape', set: 'Ashfang Marauder', build: buildCapeSet },

  // Umbral Penitent
  { id: 'elden.confHead', slot: 'head', name: 'Penitent Pointed Hood', set: 'Umbral Penitent', shadowsFace: true, hair: ['cap'], build: buildConfessorHood },
  { id: 'elden.confShoulders', slot: 'shoulders', name: 'Penitent Mantlet', set: 'Umbral Penitent', build: (c) => buildDualPauldrons(c, false) },
  { id: 'elden.confChest', slot: 'chest', name: 'Umbral Votive Coat', set: 'Umbral Penitent', build: (c) => buildPlateChest(c, 'confessor') },
  { id: 'elden.confArms', slot: 'arms', name: 'Penitent Dark Gloves', set: 'Umbral Penitent', build: (c) => buildPlateArms(c, 'confessor') },
  { id: 'elden.confWaist', slot: 'waist', name: 'Thurible Battle Sash', set: 'Umbral Penitent', build: (c) => panelSkirt(c, ELDEN_SKIRT, { seed: 609 }) },
  { id: 'elden.confLegs', slot: 'legs', name: 'Penitent Shadow Boots', set: 'Umbral Penitent', build: (c) => buildPlateLegs(c, 'confessor') },
  { id: 'elden.confBack', slot: 'back', name: 'Votive Umbral Cloak', set: 'Umbral Penitent', build: buildCapeSet },

  // Foundry Ironclad
  { id: 'elden.crucibleHead', slot: 'head', name: 'Foundry Horned Greathelm', set: 'Foundry Ironclad', shadowsFace: true, hair: ['cap'], build: buildCrucibleHelm },
  { id: 'elden.crucibleShoulders', slot: 'shoulders', name: 'Foundry Winged Pauldrons', set: 'Foundry Ironclad', build: (c) => buildDualPauldrons(c, true) },
  { id: 'elden.crucibleChest', slot: 'chest', name: 'Foundry Forged Cuirass', set: 'Foundry Ironclad', build: (c) => buildPlateChest(c, 'crucible') },
  { id: 'elden.crucibleArms', slot: 'arms', name: 'Foundry Riveted Gauntlets', set: 'Foundry Ironclad', build: (c) => buildPlateArms(c, 'crucible') },
  { id: 'elden.crucibleWaist', slot: 'waist', name: 'Foundry Battle Kilt', set: 'Foundry Ironclad', build: (c) => panelSkirt(c, ELDEN_SKIRT, { seed: 613 }) },
  { id: 'elden.crucibleLegs', slot: 'legs', name: 'Foundry Greave Sabatons', set: 'Foundry Ironclad', build: (c) => buildPlateLegs(c, 'crucible') },
  { id: 'elden.crucibleBack', slot: 'back', name: 'Foundry Cinder Cloak', set: 'Foundry Ironclad', build: buildCapeSet },
];

export const ELDEN_LOADOUTS = Object.freeze({
  carian: Object.freeze({
    head: 'elden.carianHead', shoulders: 'elden.carianShoulders', chest: 'elden.carianChest',
    arms: 'elden.carianArms', waist: 'elden.carianWaist', legs: 'elden.carianLegs', back: 'elden.carianBack', weapon: 'wanderer.sword',
  }),
  wolf: Object.freeze({
    head: 'elden.wolfHead', shoulders: 'elden.wolfShoulders', chest: 'elden.wolfChest',
    arms: 'elden.wolfArms', waist: 'elden.wolfWaist', legs: 'elden.wolfLegs', back: 'elden.wolfBack', weapon: 'wanderer.sword',
  }),
  confessor: Object.freeze({
    head: 'elden.confHead', shoulders: 'elden.confShoulders', chest: 'elden.confChest',
    arms: 'elden.confArms', waist: 'elden.confWaist', legs: 'elden.confLegs', back: 'elden.confBack', weapon: 'wanderer.sword',
  }),
  crucible: Object.freeze({
    head: 'elden.crucibleHead', shoulders: 'elden.crucibleShoulders', chest: 'elden.crucibleChest',
    arms: 'elden.crucibleArms', waist: 'elden.crucibleWaist', legs: 'elden.crucibleLegs', back: 'elden.crucibleBack', weapon: 'wanderer.sword',
  }),
});

export const ELDEN_LOOKS = Object.freeze({
  carian: Object.freeze({ id: 'carian', name: 'Astral Sentinel', loadout: ELDEN_LOADOUTS.carian, tint: ELDEN_TINTS.carian }),
  wolf: Object.freeze({ id: 'wolf', name: 'Ashfang Marauder', loadout: ELDEN_LOADOUTS.wolf, tint: ELDEN_TINTS.wolf }),
  confessor: Object.freeze({ id: 'confessor', name: 'Umbral Penitent', loadout: ELDEN_LOADOUTS.confessor, tint: ELDEN_TINTS.confessor }),
  crucible: Object.freeze({ id: 'crucible', name: 'Foundry Ironclad', loadout: ELDEN_LOADOUTS.crucible, tint: ELDEN_TINTS.crucible }),
});

export const ELDEN_LOOK_IDS = Object.freeze(Object.keys(ELDEN_LOOKS));
