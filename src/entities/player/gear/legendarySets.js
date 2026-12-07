import { ellipsoidGeometry, limbGeometry } from '../../../render/glyphGeometry.js';
import {
  shellGeometry, bandGeometry, boxGeometry, kiteGeometry, starGeometry, arcPlate, strapGeometry,
  ring, spike, wedge, place, mergeGeometries, sub, foldLines, limb, gripFist, tatterStrip, ribbonCrease,
} from '../heroGeo.js';
import { hangSheet, panelSkirt } from './sheet.js';
import { buildFreeHand } from './hands.js';
import { buildHoodHair } from './shroud.js';

// Seven Concept-Art Legendary Armor Sets (`legendary.*`):
// 1. Shadow Monarch (`monarch`) — spiked obsidian crown + amethyst core, horned purple flame pauldrons & tattered shadow cloak
// 2. Crimson Lion Knight (`lionKnight`) — fluted Gothic sallet helm, lion-crested plate steel, crimson fleur-de-lis surcoat & belt
// 3. Crimson Blossom Samurai (`samurai`) — kabuto crest, layered scarlet & gold sode + oni mask, kimono haori & dual hip scabbards
// 4. Headless Crimson Ronin (`ronin`) — shadowed severed silk collar, dragon shoulder mantle, crimson kimono & pleated hakama
// 5. Crimson Hooded Assassin (`crimsonAssassin`) — ivory crimson-edged deep hood, ruby clasp, cross-strapped jerkin & jagged cloak
// 6. Enchanted Forest Ranger (`ranger`) — leaf-trimmed hood, leather alchemical vial rig, leaf mantle & arrow-bristling back quiver
// 7. Regal Beastcrest Knight (`beastcrest`) — royal circlet, white fur ruff, roaring gold lion pauldron, sapphire-gold palace tabard

export const LEGENDARY_TINTS = Object.freeze({
  monarch: Object.freeze({
    armor: Object.freeze({ fill: [0.07, 0.06, 0.11], spec: [1.35, 22], ink: [0.54, 0.38, 0.88] }),
    bevel: Object.freeze({ fill: [0.42, 0.28, 0.72], ink: [0.85, 0.56, 1.35] }),
    spike: Object.freeze({ fill: [0.16, 0.09, 0.28], ink: [0.82, 0.42, 1.38], inkGlow: 0.35 }),
    trim: Object.freeze({ fill: [0.36, 0.34, 0.46], spec: [1.3, 20], ink: [0.76, 0.72, 0.96] }),
    gem: Object.freeze({ fill: [0.58, 0.18, 1.25], ink: [1.15, 0.52, 2.25], emissive: [1.2, 0.35, 2.6], inkGlow: 1.0 }),
    coat: Object.freeze({ fill: [0.04, 0.03, 0.06], ink: [0.34, 0.22, 0.56] }),
    facing: Object.freeze({ fill: [0.22, 0.08, 0.42], ink: [0.88, 0.42, 1.45] }),
    lining: Object.freeze({ fill: [0.24, 0.06, 0.48], ink: [0.92, 0.40, 1.55] }),
    hem: Object.freeze({ fill: [0.38, 0.14, 0.72], ink: [1.05, 0.46, 1.75], inkGlow: 0.28 }),
    hairTip: Object.freeze({ fill: [0.18, 0.08, 0.32], ink: [0.78, 0.40, 1.32] }),
    shirt: Object.freeze({ fill: [0.03, 0.02, 0.05] }),
    pants: Object.freeze({ fill: [0.05, 0.04, 0.08] }),
  }),
  lionKnight: Object.freeze({
    armor: Object.freeze({ fill: [0.46, 0.48, 0.54], spec: [1.6, 26], ink: [0.86, 0.90, 0.98] }),
    bevel: Object.freeze({ fill: [0.74, 0.76, 0.84], ink: [1.02, 1.05, 1.16] }),
    trim: Object.freeze({ fill: [0.76, 0.58, 0.22], spec: [1.5, 24], ink: [1.18, 0.94, 0.42] }),
    facing: Object.freeze({ fill: [0.52, 0.08, 0.10], ink: [1.08, 0.30, 0.32] }),
    coat: Object.freeze({ fill: [0.44, 0.07, 0.09], ink: [0.95, 0.26, 0.28] }),
    lining: Object.freeze({ fill: [0.26, 0.04, 0.06], ink: [0.72, 0.18, 0.20] }),
    hem: Object.freeze({ fill: [0.76, 0.70, 0.54], ink: [1.06, 0.96, 0.72] }),
    leather: Object.freeze({ fill: [0.24, 0.12, 0.07], ink: [0.64, 0.38, 0.24] }),
    shirt: Object.freeze({ fill: [0.18, 0.19, 0.22], ink: [0.52, 0.54, 0.62] }),
    pants: Object.freeze({ fill: [0.20, 0.21, 0.24] }),
    gem: Object.freeze({ fill: [0.82, 0.14, 0.16], ink: [1.35, 0.36, 0.36], emissive: [1.1, 0.18, 0.2] }),
  }),
  samurai: Object.freeze({
    armor: Object.freeze({ fill: [0.14, 0.12, 0.14], spec: [1.3, 20], ink: [0.56, 0.48, 0.46] }),
    bevel: Object.freeze({ fill: [0.76, 0.58, 0.20], ink: [1.18, 0.92, 0.38] }),
    trim: Object.freeze({ fill: [0.80, 0.62, 0.22], spec: [1.45, 22], ink: [1.22, 0.96, 0.42] }),
    facing: Object.freeze({ fill: [0.58, 0.09, 0.10], ink: [1.15, 0.32, 0.30] }),
    coat: Object.freeze({ fill: [0.48, 0.07, 0.08], ink: [0.98, 0.28, 0.26] }),
    lining: Object.freeze({ fill: [0.32, 0.06, 0.07], ink: [0.82, 0.24, 0.22] }),
    hem: Object.freeze({ fill: [0.82, 0.64, 0.24], ink: [1.20, 0.92, 0.40] }),
    leather: Object.freeze({ fill: [0.16, 0.10, 0.08], ink: [0.52, 0.36, 0.28] }),
    shirt: Object.freeze({ fill: [0.54, 0.48, 0.40], ink: [0.92, 0.84, 0.70] }),
    pants: Object.freeze({ fill: [0.06, 0.06, 0.07] }),
    gem: Object.freeze({ fill: [0.92, 0.28, 0.14], ink: [1.45, 0.58, 0.22], emissive: [1.2, 0.32, 0.1] }),
  }),
  ronin: Object.freeze({
    armor: Object.freeze({ fill: [0.12, 0.11, 0.14], spec: [1.2, 18], ink: [0.52, 0.48, 0.54] }),
    bevel: Object.freeze({ fill: [0.74, 0.54, 0.18], ink: [1.14, 0.86, 0.34] }),
    trim: Object.freeze({ fill: [0.78, 0.58, 0.20], ink: [1.18, 0.90, 0.38] }),
    facing: Object.freeze({ fill: [0.54, 0.08, 0.09], ink: [1.08, 0.28, 0.28] }),
    coat: Object.freeze({ fill: [0.09, 0.08, 0.10], ink: [0.48, 0.38, 0.42] }),
    lining: Object.freeze({ fill: [0.40, 0.07, 0.09], ink: [0.90, 0.25, 0.25] }),
    hem: Object.freeze({ fill: [0.56, 0.10, 0.11], ink: [1.10, 0.32, 0.30] }),
    leather: Object.freeze({ fill: [0.14, 0.09, 0.07] }),
    shirt: Object.freeze({ fill: [0.02, 0.02, 0.03] }),
    pants: Object.freeze({ fill: [0.06, 0.06, 0.08] }),
    gem: Object.freeze({ fill: [0.85, 0.14, 0.18], ink: [1.35, 0.34, 0.38], emissive: [1.1, 0.18, 0.22] }),
  }),
  crimsonAssassin: Object.freeze({
    armor: Object.freeze({ fill: [0.72, 0.72, 0.76], spec: [1.25, 20], ink: [1.02, 1.02, 1.08] }),
    bevel: Object.freeze({ fill: [0.84, 0.84, 0.88], ink: [1.12, 1.12, 1.18] }),
    facing: Object.freeze({ fill: [0.56, 0.07, 0.09], ink: [1.12, 0.26, 0.28] }),
    coat: Object.freeze({ fill: [0.06, 0.06, 0.08], ink: [0.42, 0.42, 0.48] }),
    lining: Object.freeze({ fill: [0.46, 0.06, 0.08], ink: [0.95, 0.24, 0.26] }),
    hem: Object.freeze({ fill: [0.58, 0.08, 0.10], ink: [1.14, 0.28, 0.30] }),
    trim: Object.freeze({ fill: [0.72, 0.56, 0.24], ink: [1.12, 0.88, 0.42] }),
    gem: Object.freeze({ fill: [0.92, 0.10, 0.16], ink: [1.55, 0.32, 0.38], emissive: [1.35, 0.14, 0.22] }),
    leather: Object.freeze({ fill: [0.14, 0.08, 0.07], ink: [0.48, 0.30, 0.26] }),
    shirt: Object.freeze({ fill: [0.02, 0.02, 0.03] }),
    pants: Object.freeze({ fill: [0.05, 0.05, 0.07] }),
  }),
  ranger: Object.freeze({
    coat: Object.freeze({ fill: [0.09, 0.22, 0.12], ink: [0.36, 0.72, 0.42] }),
    facing: Object.freeze({ fill: [0.12, 0.28, 0.14], ink: [0.44, 0.82, 0.46] }),
    lining: Object.freeze({ fill: [0.06, 0.15, 0.08], ink: [0.28, 0.54, 0.32] }),
    hem: Object.freeze({ fill: [0.16, 0.34, 0.16], ink: [0.52, 0.88, 0.48] }),
    leather: Object.freeze({ fill: [0.24, 0.14, 0.08], ink: [0.66, 0.42, 0.24] }),
    armor: Object.freeze({ fill: [0.18, 0.16, 0.12], spec: [1.1, 16], ink: [0.56, 0.52, 0.38] }),
    trim: Object.freeze({ fill: [0.64, 0.50, 0.24], ink: [1.02, 0.84, 0.42] }),
    bevel: Object.freeze({ fill: [0.52, 0.44, 0.24], ink: [0.92, 0.78, 0.44] }),
    gem: Object.freeze({ fill: [0.20, 0.95, 0.42], ink: [0.55, 1.75, 0.82], emissive: [0.35, 1.55, 0.65], inkGlow: 0.9 }),
    shirt: Object.freeze({ fill: [0.05, 0.10, 0.06] }),
    pants: Object.freeze({ fill: [0.10, 0.12, 0.09] }),
  }),
  beastcrest: Object.freeze({
    armor: Object.freeze({ fill: [0.66, 0.68, 0.74], spec: [1.45, 24], ink: [0.96, 0.98, 1.06] }),
    bevel: Object.freeze({ fill: [0.80, 0.82, 0.88], ink: [1.08, 1.10, 1.18] }),
    trim: Object.freeze({ fill: [0.82, 0.64, 0.22], spec: [1.55, 24], ink: [1.24, 0.98, 0.42] }),
    spike: Object.freeze({ fill: [0.78, 0.60, 0.20], ink: [1.20, 0.94, 0.38] }),
    facing: Object.freeze({ fill: [0.10, 0.24, 0.62], ink: [0.40, 0.68, 1.24] }),
    coat: Object.freeze({ fill: [0.09, 0.20, 0.54], ink: [0.36, 0.62, 1.14] }),
    lining: Object.freeze({ fill: [0.14, 0.28, 0.66], ink: [0.44, 0.70, 1.20] }),
    hem: Object.freeze({ fill: [0.84, 0.84, 0.88], ink: [1.14, 1.14, 1.20] }),
    gem: Object.freeze({ fill: [0.20, 0.62, 1.35], ink: [0.55, 1.12, 2.25], emissive: [0.35, 0.85, 2.1] }),
    shirt: Object.freeze({ fill: [0.08, 0.14, 0.32] }),
    pants: Object.freeze({ fill: [0.12, 0.14, 0.20] }),
  }),
});

const HOOD_FRINGE = {
  fringe: [[-0.035, 0.21, 0.075, -0.35, -1, 0.4, 0.075, 0.012, 0.2], [0.035, 0.21, 0.075, 0.35, -1, 0.4, 0.075, 0.012, 0.2]],
  sides: [[0.075, 0.17, 0.05, 0.18, -1, 0.12, 0.16, 0.015, 0.18]],
};

// ---------------- Shared Plate Armor Limb Builders ----------------
function buildArmoredArms(ctx, { elbowWing = true, claws = false, sleeveBulk = false } = {}) {
  const { arms, sword, M, DIM, BODY, mesh } = ctx;
  const rSh = (s) => (s < 0 ? arms.R : arms.L);
  for (const side of [-1, 1]) {
    const a = rSh(side);
    const rU = sleeveBulk ? BODY.upperArm[0] + 0.022 : BODY.upperArm[0] + 0.012;
    mesh(a.upper, limb({ length: DIM.upperArm, r0: rU, r1: BODY.upperArm[1] + 0.010, radial: 12, rings: 3, capSegs: 1 }), M.shirt);
    const fa0 = BODY.foreArm[0] + (sleeveBulk ? 0.020 : 0.010), fa1 = BODY.foreArm[1] + 0.008;
    mesh(a.fore, limb({ length: DIM.foreArm, r0: fa0, r1: fa1, radial: 12, rings: 3, capSegs: 1 }), M.shirt);
    const vam = mergeGeometries([
      sub(limb({ length: DIM.foreArm * 0.78, r0: BODY.foreArm[0] + 0.013, r1: BODY.foreArm[1] + 0.012, radial: 12, rings: 3, capSegs: 1 }).translate(0, -DIM.foreArm * 0.18, 0), 0),
      sub(place(boxGeometry(0.055, 0.068, 0.064), side * 0.010, -0.04, 0, 0, 0, side * 0.18), 1),
    ]);
    mesh(a.fore, vam, M.armor);
    if (elbowWing) {
      mesh(a.fore, wedge(0.085, 0.028, [side * 0.036, -0.02, -0.012], [side * 0.72, 0.65, -0.30], [0, 0, 1], 0.16), claws ? M.spike : M.bevel);
    }
    mesh(a.fore, ring(BODY.foreArm[1] + 0.015, BODY.foreArm[1] + 0.014, 0.006, 12), M.trim, 0, -DIM.foreArm + 0.058, 0);
  }
  const F = gripFist(BODY.hand);
  mesh(sword, mergeGeometries([F.fingers, F.thumb, F.ridge]), M.armor);
  if (claws) {
    mesh(sword, mergeGeometries([
      spike(0.042, 0.006, [0.034, 0.01, 0.04], [0, 0, 1], [0, 1, 0], 0.1, 4, 0.6),
      spike(0.042, 0.006, [-0.034, 0.01, 0.04], [0, 0, 1], [0, 1, 0], 0.1, 4, 0.6),
    ]), M.spike);
  }
  return buildFreeHand(ctx, M.armor);
}

function buildArmoredLegs(ctx, { kneeStyle = 'kite', wideHakama = false } = {}) {
  const { legs, M, DIM, BODY, mesh } = ctx;
  for (const side of [-1, 1]) {
    const l = side < 0 ? legs.R : legs.L;
    const th0 = BODY.thigh[0] + (wideHakama ? 0.034 : 0.009);
    const th1 = BODY.thigh[1] + (wideHakama ? 0.028 : 0.008);
    mesh(l.thigh, limb({ length: DIM.thigh, r0: th0, r1: th1, bulge: wideHakama ? 0.18 : 0.08, radial: 12, rings: 4, capSegs: 1 }), M.pants);
    if (!wideHakama) {
      mesh(l.thigh, arcPlate(-0.04, -DIM.thigh + 0.04, BODY.thigh[0] + 0.013, BODY.thigh[1] + 0.012, side * 0.25, 1.35, 8), M.armor);
    }
    mesh(l.shin, limb({ length: DIM.shin, r0: BODY.shin[0] + 0.013, r1: BODY.shin[1] + 0.015, radial: 12, rings: 4, capSegs: 1 }), M.armor);
    mesh(l.shin, mergeGeometries([
      ring(BODY.shin[0] + 0.016, BODY.shin[0] + 0.016, 0.006, 12).translate(0, -0.05, 0),
      ring(BODY.shin[0] + 0.014, BODY.shin[0] + 0.014, 0.005, 12).translate(0, -0.17, 0),
    ]), M.bevel);
    if (kneeStyle === 'spike') {
      mesh(l.shin, mergeGeometries([
        sub(kiteGeometry(0.054, 0.078, 0.024, { yPos: 1.45 }).translate(0, -0.01, BODY.shin[0] + 0.019), 1),
        spike(0.085, 0.016, [0, 0.015, BODY.shin[0] + 0.025], [0, 0.9, 0.42], [0, 0, 1], 0.16, 5, 0.55),
      ]), M.spike);
    } else if (kneeStyle === 'leaf') {
      mesh(l.shin, kiteGeometry(0.048, 0.064, 0.018, { yPos: 1.3 }).translate(0, -0.01, BODY.shin[0] + 0.016), M.trim);
    } else {
      mesh(l.shin, kiteGeometry(0.052, 0.072, 0.022, { yPos: 1.35 }).translate(0, -0.01, BODY.shin[0] + 0.018), M.bevel);
    }
    const foot = mergeGeometries([
      sub(place(ellipsoidGeometry(0.044, 0.026, 0.085, { widthSegs: 10, heightSegs: 5 }), 0, -0.058, 0.052, 0.08, 0, 0), 0),
      sub(place(kiteGeometry(0.036, 0.022, 0.055, { zNeg: 0.4 }).translate(0, -0.056, 0.115), 0, 0, 0), 1),
    ]);
    mesh(l.foot, foot, M.armor);
  }
}

function buildPlateTorso(ctx, { collar = true, chestMat = 'armor' } = {}) {
  const { spine, chest, M, BODY, REST, mesh } = ctx;
  const ySp = (h) => h - REST.spine, yCh = (h) => h - REST.chest;
  const SHELL = BODY.shell, top = SHELL[SHELL.length - 1];
  const rings = [...SHELL, { y: top.y + 0.02, rx: 0.064, rz: 0.062 }].map((r) => ({ ...r, rx: r.rx + 0.012, rz: r.rz + 0.012, gap: 0, y: ySp(r.y) }));
  mesh(spine, foldLines(shellGeometry(rings, { sub: 3, cols: 24 }), (x, y) => 0.5 + 0.45 * Math.sin((y - ySp(1.18)) * 42)), M.shirt);

  const plastron = mergeGeometries([
    sub(place(boxGeometry(0.24, 0.22, 0.15), 0, yCh(1.36), 0.028, -0.08, 0, 0), 0),
    sub(place(boxGeometry(0.20, 0.18, 0.13), 0, yCh(1.37), -0.038, 0.08, 0, 0), 1),
  ]);
  mesh(chest, plastron, M[chestMat] ?? M.armor);
  if (collar) mesh(chest, bandGeometry(0.116, 0.102, 0.032, 20).translate(0, yCh(1.48), 0.006), M.trim);
  return { ySp, yCh, SHELL };
}

/** Shared cape cloak builder helper */
function buildStandardCape(ctx, { wTop = 0.34, wMid = 0.54, wBot = 0.88, len = [0.46, 0.58], hemFrom = 0.84, rag = 0.10, seed = 71 } = {}) {
  const { chest, M, mesh } = ctx;
  const clampBar = place(boxGeometry(wTop * 0.96, 0.048, 0.065), 0, 0.145, -0.108, 0.12, 0, 0);
  mesh(chest, clampBar, M.coat);
  mesh(chest, place(kiteGeometry(0.026, 0.028, 0.018), -wTop * 0.44, 0.155, -0.06), M.trim);
  mesh(chest, place(kiteGeometry(0.026, 0.028, 0.018), wTop * 0.44, 0.155, -0.06), M.trim);
  const s = hangSheet(ctx, chest, {
    at: [0, 0.15, -0.115],
    ry: Math.PI,
    w: [wTop, wMid, wBot],
    len,
    out: 0.14,
    wrap: 0.28,
    lag: 0.56,
    hemFrom,
    ...(rag > 0.08 ? { fadeFrom: Math.max(0.42, hemFrom - 0.14) } : null),
    hemJag: 0.028,
    rag: { amp: rag, seed: seed + 19, streaks: 5, fold: 0.5 },
    foldW: 0.13,
    irr: 0.55,
    seed,
  }, { face: M.coat, back: M.lining, hem: M.hem, fade: M.facing });
  return { streamers: [s] };
}

function buildDualScabbards(ctx, matBody, matTrim) {
  const { pelvis, mesh } = ctx;
  for (let i = 0; i < 2; i++) {
    const len = i === 0 ? 0.82 : 0.72;
    const sc = mergeGeometries([
      sub(place(boxGeometry(0.022, 0.028, len), 0.175 + i * 0.026, -0.08 - i * 0.04, -0.14, -0.34 - i * 0.10, -0.22, 0), 0),
      sub(place(boxGeometry(0.026, 0.034, 0.055), 0.175 + i * 0.026, -0.08 - i * 0.04, -0.14, -0.34 - i * 0.10, -0.22, 0), 1),
    ]);
    mesh(pelvis, sc, matBody);
    mesh(pelvis, place(ring(0.024, 0.024, 0.010, 10), 0.145 + i * 0.022, -0.01 - i * 0.04, 0.05, 1.22, -0.22, 0), matTrim);
  }
}

// ---------------- 1. Shadow Monarch (`monarch.*`) ----------------
const MONARCH_SKIRT = [
  { az: Math.PI, w: [0.34, 0.44, 0.58], len: [0.28, 0.36], strips: [0.28, 0.34, 0.30], fork: [1, 0, 1], out: 0.10, cone: 0.24, jag: 0.024, hemFrom: 0.58, stripHem: true, mat: 'coat' },
  { az: Math.PI - 0.92, w: [0.20, 0.28, 0.38], len: [0.26, 0.32], strips: [0.26, 0.28], fork: [1, 0], out: 0.12, cone: 0.26, jag: 0.024, hemFrom: 0.55, stripHem: true, mat: 'coat' },
  { az: -Math.PI + 0.92, w: [0.20, 0.28, 0.38], len: [0.26, 0.32], strips: [0.28, 0.26], fork: [0, 1], out: 0.12, cone: 0.26, jag: 0.024, hemFrom: 0.55, stripHem: true, mat: 'coat' },
  { az: 0.44, w: [0.15, 0.22, 0.30], len: [0.24, 0.30], strips: [0.24], fork: [1], out: 0.10, cone: 0.22, jag: 0.022, hemFrom: 0.55, mat: 'facing' },
  { az: -0.44, w: [0.15, 0.22, 0.30], len: [0.24, 0.30], strips: [0.24], fork: [1], out: 0.10, cone: 0.22, jag: 0.022, hemFrom: 0.55, mat: 'facing' },
];

const MONARCH_ITEMS = [
  {
    id: 'monarch.crown', slot: 'head', set: 'monarch', name: 'Monarch Shadow Crown',
    unlockHint: 'Available in Armory', hair: ['cap', 'back0', 'back1', 'left', 'right'],
    build({ head, M, DIM, mesh }) {
      const [sx, sy, sz] = DIM.skull;
      mesh(head, bandGeometry(0.088, 0.108, 0.036, 16), M.armor, sx, sy + 0.068, sz);
      const crown = [
        spike(0.11, 0.015, [sx, sy + 0.08, sz + 0.104], [0, 0.94, 0.34], [0, 0, -1], 0.22, 5, 0.55),
        spike(0.095, 0.014, [sx - 0.055, sy + 0.075, sz + 0.082], [-0.45, 0.85, 0.24], [0, 0, -1], 0.24, 5, 0.55),
        spike(0.095, 0.014, [sx + 0.055, sy + 0.075, sz + 0.082], [0.45, 0.85, 0.24], [0, 0, -1], 0.24, 5, 0.55),
        spike(0.16, 0.020, [sx - 0.086, sy + 0.06, sz + 0.01], [-0.52, 0.82, -0.22], [0, 1, 0], 0.36, 6, 0.65),
        spike(0.16, 0.020, [sx + 0.086, sy + 0.06, sz + 0.01], [0.52, 0.82, -0.22], [0, 1, 0], 0.36, 6, 0.65),
      ];
      mesh(head, mergeGeometries(crown), M.spike);
      mesh(head, place(kiteGeometry(0.018, 0.028, 0.012), sx, sy + 0.074, sz + 0.112), M.gem);
    },
  },
  {
    id: 'monarch.cuirass', slot: 'chest', set: 'monarch', name: 'Monarch Flame Cuirass',
    unlockHint: 'Available in Armory',
    build(ctx) {
      const { chest, M, mesh } = ctx;
      const { yCh } = buildPlateTorso(ctx, { collar: false });
      mesh(chest, bandGeometry(0.132, 0.118, 0.052, 18).translate(0, yCh(1.48), 0.008), M.spike);
      mesh(chest, mergeGeometries([
        sub(place(kiteGeometry(0.072, 0.088, 0.032), 0, yCh(1.38), 0.104), 0),
        sub(place(kiteGeometry(0.044, 0.056, 0.018), 0, yCh(1.38), 0.124), 1),
      ]), M.bevel);
      mesh(chest, starGeometry(0.032, 0.044, 0.012, 0.018, 0.008).rotateX(Math.PI / 2), M.gem, 0, yCh(1.38), 0.136);
      // Chest flame/chain straps from sternum to hips
      for (const s of [-1, 1]) {
        mesh(chest, strapGeometry([s * 0.11, yCh(1.44), 0.085], [s * 0.06, yCh(1.22), 0.092], 0.024, 0.010, [0, 0, 1]), M.trim);
      }
      if (ctx.cinemaFidelity) {
        // Phase 3 Monarch ornamental chain drape across chest & rune diamond crest pendant
        mesh(chest, strapGeometry([-0.145, yCh(1.47), 0.068], [0.0, yCh(1.33), 0.118], 0.014, 0.014, [0, 0, 1]), M.bevel);
        mesh(chest, strapGeometry([0.145, yCh(1.47), 0.068], [0.0, yCh(1.33), 0.118], 0.014, 0.014, [0, 0, 1]), M.bevel);
        mesh(chest, place(kiteGeometry(0.024, 0.044, 0.014), -0.09, yCh(1.39), 0.110, 0, 0, 0.2), M.gem);
      }
    },
  },
  {
    id: 'monarch.pauldrons', slot: 'shoulders', set: 'monarch', name: 'Monarch Flame Pauldrons',
    unlockHint: 'Available in Armory',
    build({ chest, pauldron, M, DIM, mesh }) {
      const buildHornedShoulder = (parent, side, xOff) => {
        const dome = mergeGeometries([
          sub(place(boxGeometry(0.155, 0.082, 0.185), side * 0.02, 0.018, 0, 0, 0, side * 0.24), 0),
          sub(place(boxGeometry(0.135, 0.058, 0.165), side * 0.04, -0.032, 0, 0, 0, side * 0.42), 1),
        ]);
        mesh(parent, dome, M.armor, xOff, 0, 0);
        mesh(parent, mergeGeometries([
          spike(0.20, 0.024, [side * 0.06, 0.04, 0], [side * 0.72, 0.68, -0.10], [0, 1, 0], 0.34, 6, 0.65),
          spike(0.14, 0.018, [side * 0.04, 0.045, 0.05], [side * 0.48, 0.78, 0.25], [0, 1, 0], 0.28, 5, 0.6),
        ]), M.spike, xOff, 0, 0);
        // Violet flame crest plumes on top of each pauldron
        mesh(parent, mergeGeometries([
          spike(0.16, 0.022, [side * 0.03, 0.05, -0.02], [side * 0.35, 0.92, -0.22], [0, 0, -1], 0.32, 5, 0.45),
          spike(0.12, 0.018, [side * 0.07, 0.03, -0.03], [side * 0.55, 0.78, -0.32], [0, 0, -1], 0.28, 5, 0.45),
        ]), M.gem, xOff, 0, 0);
      };
      buildHornedShoulder(pauldron, -1, 0);
      buildHornedShoulder(chest, 1, DIM.shoulder[0]);
    },
  },
  { id: 'monarch.gauntlets', slot: 'arms', set: 'monarch', name: 'Monarch Clawed Gauntlets', unlockHint: 'Available in Armory', build: (ctx) => buildArmoredArms(ctx, { elbowWing: true, claws: true }) },
  {
    id: 'monarch.tassets', slot: 'waist', set: 'monarch', name: 'Monarch Shadow Tassets',
    unlockHint: 'Available in Armory',
    build(ctx) {
      const { pelvis, M, DIM, mesh } = ctx;
      mesh(pelvis, bandGeometry(DIM.coatR + 0.018, DIM.coatR * 0.72 + 0.018, 0.065, 24), M.trim, 0, DIM.coatY + 0.032, 0);
      mesh(pelvis, starGeometry(0.030, 0.030, 0.012, 0.012, 0.006).rotateX(Math.PI / 2), M.gem, 0, DIM.coatY + 0.032, DIM.coatR * 0.72 + 0.024);
      return panelSkirt(ctx, MONARCH_SKIRT, { seed: 410, fade: M.facing });
    },
  },
  { id: 'monarch.greaves', slot: 'legs', set: 'monarch', name: 'Monarch Obsidian Greaves', unlockHint: 'Available in Armory', build: (ctx) => buildArmoredLegs(ctx, { kneeStyle: 'spike' }) },
  { id: 'monarch.cape', slot: 'back', set: 'monarch', name: 'Monarch Abyssal Cape', unlockHint: 'Available in Armory', build: (ctx) => buildStandardCape(ctx, { wTop: 0.36, wMid: 0.58, wBot: 0.96, len: [0.48, 0.62], hemFrom: 0.72, rag: 0.16, seed: 701 }) },
];

// ---------------- 2. Crimson Lion Knight (`lionKnight.*`) ----------------
const LION_SKIRT = [
  { az: Math.PI, w: [0.36, 0.46, 0.58], len: [0.30, 0.38], strips: [0.06, 0.06], fork: [0, 0], out: 0.09, cone: 0.22, jag: 0.005, hemFrom: 0.80, stripHem: true, mat: 'coat', edge: 1 },
  { az: 0.46, w: [0.16, 0.23, 0.30], len: [0.28, 0.35], strips: [0.05], fork: [0], out: 0.10, cone: 0.20, jag: 0.005, hemFrom: 0.80, stripHem: true, mat: 'facing', edge: -1 },
  { az: -0.46, w: [0.16, 0.23, 0.30], len: [0.28, 0.35], strips: [0.05], fork: [0], out: 0.10, cone: 0.20, jag: 0.005, hemFrom: 0.80, stripHem: true, mat: 'facing', edge: 1 },
  { az: 1.57, w: [0.18, 0.24, 0.30], len: [0.25, 0.30], strips: [], fork: [], out: 0.12, cone: 0.24, jag: 0.004, hemFrom: 0.80, mat: 'coat' },
  { az: -1.57, w: [0.18, 0.24, 0.30], len: [0.25, 0.30], strips: [], fork: [], out: 0.12, cone: 0.24, jag: 0.004, hemFrom: 0.80, mat: 'coat' },
];

const LION_ITEMS = [
  {
    id: 'lionKnight.helm', slot: 'head', set: 'lionKnight', name: 'Lion Knight Sallet Helm',
    unlockHint: 'Available in Armory', hidesHair: true, shadowsFace: true,
    build({ head, M, DIM, mesh }) {
      const [sx, sy, sz] = DIM.skull;
      const dome = mergeGeometries([
        sub(place(ellipsoidGeometry(0.098, 0.114, 0.122, { widthSegs: 14, heightSegs: 8 }), sx, sy + 0.022, sz - 0.008), 0),
        sub(place(kiteGeometry(0.032, 0.048, 0.092, { zNeg: 1.4 }), sx, sy + 0.094, sz - 0.02), 1),
        sub(place(kiteGeometry(0.068, 0.044, 0.088), sx, sy + 0.006, sz + 0.072, 0.14, 0, 0), 1),
      ]);
      mesh(head, dome, M.armor);
      // Chainmail neck coif + gold visor ridge trim
      mesh(head, bandGeometry(0.084, 0.084, 0.078, 16), M.shirt, sx, sy - 0.085, sz);
      mesh(head, place(boxGeometry(0.098, 0.012, 0.034), sx, sy + 0.018, sz + 0.128), M.trim);
      mesh(head, place(boxGeometry(0.014, 0.064, 0.028), sx, sy + 0.010, sz + 0.128), M.bevel);
    },
  },
  {
    id: 'lionKnight.cuirass', slot: 'chest', set: 'lionKnight', name: 'Lion Knight Plate Cuirass',
    unlockHint: 'Available in Armory',
    build(ctx) {
      const { chest, M, mesh } = ctx;
      const { yCh } = buildPlateTorso(ctx, { collar: true });
      // Crimson medallion with golden Lion Shield emblem on chest
      mesh(chest, ring(0.062, 0.062, 0.014, 16).rotateX(Math.PI / 2), M.facing, 0, yCh(1.37), 0.108);
      mesh(chest, place(starGeometry(0.044, 0.044, 0.024, 0.014, 0.008).rotateX(Math.PI / 2), 0, yCh(1.37), 0.118), M.trim);
      mesh(chest, place(boxGeometry(0.24, 0.018, 0.025), 0, yCh(1.45), 0.095), M.trim);
      if (ctx.cinemaFidelity) {
        // Phase 3 Lion Knight chainmail gorget collar & bronze pauldron buckle straps
        mesh(chest, bandGeometry(0.106, 0.096, 0.038, 22).translate(0, yCh(1.50), 0.004), M.shirt);
        for (const s of [-1, 1]) {
          mesh(chest, strapGeometry([s * 0.115, yCh(1.49), 0.035], [s * 0.085, yCh(1.42), 0.096], 0.020, 0.008, [0, 0, 1]), M.leather);
        }
      }
    },
  },
  {
    id: 'lionKnight.pauldrons', slot: 'shoulders', set: 'lionKnight', name: 'Lion Knight Fluted Pauldrons',
    unlockHint: 'Available in Armory',
    build({ chest, pauldron, M, DIM, mesh }) {
      const mk = (parent, side, xOff) => {
        mesh(parent, mergeGeometries([
          sub(place(boxGeometry(0.145, 0.074, 0.175), side * 0.015, 0.016, 0, 0, 0, side * 0.24), 0),
          sub(place(boxGeometry(0.132, 0.056, 0.158), side * 0.032, -0.032, 0, 0, 0, side * 0.42), 1),
          sub(place(boxGeometry(0.118, 0.046, 0.140), side * 0.048, -0.072, 0, 0, 0, side * 0.56), 0),
        ]), M.armor, xOff, 0, 0);
        mesh(parent, place(ring(0.032, 0.032, 0.012, 12).rotateZ(Math.PI / 2), side * 0.088, 0.005, 0.068), M.trim, xOff, 0, 0);
        mesh(parent, place(boxGeometry(0.024, 0.09, 0.024), side * 0.068, 0.02, -0.058), M.bevel, xOff, 0, 0);
      };
      mk(pauldron, -1, 0);
      mk(chest, 1, DIM.shoulder[0]);
    },
  },
  { id: 'lionKnight.gauntlets', slot: 'arms', set: 'lionKnight', name: 'Lion Knight Fluted Gauntlets', unlockHint: 'Available in Armory', build: (ctx) => buildArmoredArms(ctx, { elbowWing: true }) },
  {
    id: 'lionKnight.surcoat', slot: 'waist', set: 'lionKnight', name: 'Lion Knight Crimson Surcoat',
    unlockHint: 'Available in Armory',
    build(ctx) {
      const { pelvis, M, DIM, mesh } = ctx;
      mesh(pelvis, bandGeometry(DIM.coatR + 0.018, DIM.coatR * 0.72 + 0.018, 0.066, 24), M.leather, 0, DIM.coatY + 0.034, 0);
      mesh(pelvis, place(boxGeometry(0.056, 0.056, 0.024), 0, DIM.coatY + 0.034, DIM.coatR * 0.72 + 0.026), M.trim);
      // Cross sword-belt across hip
      mesh(pelvis, strapGeometry([-0.14, DIM.coatY + 0.04, 0.09], [0.15, DIM.coatY - 0.06, -0.05], 0.042, 0.016, [0, 0, 1]), M.leather);
      if (ctx.cinemaFidelity) {
        // Phase 3 exposed chainmail hauberk band beneath split crimson/ivory surcoat + fleur-de-lis belt clasp
        mesh(pelvis, bandGeometry(DIM.coatR * 0.96, DIM.coatR * 0.72, 0.16, 24).translate(0, DIM.coatY - 0.11, 0), M.shirt);
        mesh(pelvis, place(starGeometry(0.026, 0.038, 0.012, 0.014, 0.004).rotateX(Math.PI / 2), 0, DIM.coatY - 0.16, DIM.coatR * 0.72 + 0.034), M.trim);
      }
      return panelSkirt(ctx, LION_SKIRT, { seed: 420 });
    },
  },
  { id: 'lionKnight.greaves', slot: 'legs', set: 'lionKnight', name: 'Lion Knight Plate Greaves', unlockHint: 'Available in Armory', build: (ctx) => buildArmoredLegs(ctx, { kneeStyle: 'kite' }) },
  { id: 'lionKnight.cape', slot: 'back', set: 'lionKnight', name: 'Lion Knight Crimson Cloak', unlockHint: 'Available in Armory', build: (ctx) => buildStandardCape(ctx, { wTop: 0.34, wMid: 0.54, wBot: 0.84, len: [0.46, 0.56], hemFrom: 0.88, rag: 0.04, seed: 702 }) },
];

// ---------------- 3. Ornate Crimson Blossom Samurai (`samurai.*`) ----------------
const SAMURAI_KUSAZURI = [
  { az: Math.PI, w: [0.34, 0.44, 0.54], len: [0.24, 0.28], strips: [0.06, 0.06], fork: [0, 0], out: 0.12, cone: 0.28, jag: 0.004, hemFrom: 0.84, stripHem: true, mat: 'coat' },
  { az: 0.62, w: [0.19, 0.24, 0.29], len: [0.22, 0.25], strips: [], fork: [], out: 0.14, cone: 0.30, jag: 0.004, hemFrom: 0.80, mat: 'facing', edge: -1 },
  { az: -0.62, w: [0.19, 0.24, 0.29], len: [0.22, 0.25], strips: [], fork: [], out: 0.14, cone: 0.30, jag: 0.004, hemFrom: 0.80, mat: 'facing', edge: 1 },
  { az: 1.57, w: [0.22, 0.28, 0.34], len: [0.22, 0.25], strips: [], fork: [], out: 0.16, cone: 0.32, jag: 0.004, hemFrom: 0.80, mat: 'facing' },
  { az: -1.57, w: [0.22, 0.28, 0.34], len: [0.22, 0.25], strips: [], fork: [], out: 0.16, cone: 0.32, jag: 0.004, hemFrom: 0.80, mat: 'facing' },
];

const SAMURAI_ITEMS = [
  {
    id: 'samurai.kabuto', slot: 'head', set: 'samurai', name: 'Crimson Blossom Kabuto',
    unlockHint: 'Available in Armory', hair: ['cap', 'back0', 'back1', 'nape'],
    build({ head, M, DIM, mesh }) {
      const [sx, sy, sz] = DIM.skull;
      mesh(head, bandGeometry(0.088, 0.106, 0.036, 16), M.facing, sx, sy + 0.056, sz);
      // Sweeping golden Maedate crescent horns on brow
      mesh(head, mergeGeometries([
        spike(0.14, 0.016, [sx - 0.015, sy + 0.072, sz + 0.104], [-0.52, 0.84, 0.16], [0, 1, 0], 0.35, 5, 0.45),
        spike(0.14, 0.016, [sx + 0.015, sy + 0.072, sz + 0.104], [0.52, 0.84, 0.16], [0, 1, 0], 0.35, 5, 0.45),
        place(ring(0.022, 0.022, 0.010, 12).rotateX(Math.PI / 2), sx, sy + 0.068, sz + 0.112),
      ]), M.trim);
      // Crimson menpo face mask & neck shikoro flare
      mesh(head, place(boxGeometry(0.096, 0.048, 0.058), sx, sy - 0.044, sz + 0.055), M.facing);
      mesh(head, arcPlate(sy - 0.01, sy - 0.10, 0.10, 0.145, Math.PI, 1.35, 10), M.armor);
    },
  },
  {
    id: 'samurai.do', slot: 'chest', set: 'samurai', name: 'Blossom Lacquered Do',
    unlockHint: 'Available in Armory',
    build(ctx) {
      const { chest, M, mesh } = ctx;
      const { yCh } = buildPlateTorso(ctx, { collar: false, chestMat: 'facing' });
      // Overlapping dark iron laminar plates + gold chest mon crest & silk cord knot
      for (let i = 0; i < 3; i++) {
        mesh(chest, place(boxGeometry(0.245, 0.052, 0.165), 0, yCh(1.39 - i * 0.065), 0.02), i % 2 === 0 ? M.facing : M.armor);
      }
      mesh(chest, place(starGeometry(0.036, 0.036, 0.018, 0.014, 0.006).rotateX(Math.PI / 2), 0, yCh(1.38), 0.116), M.trim);
      mesh(chest, strapGeometry([-0.08, yCh(1.48), 0.06], [0.02, yCh(1.34), 0.10], 0.024, 0.014, [0, 0, 1]), M.hem);
      mesh(chest, strapGeometry([0.08, yCh(1.48), 0.06], [-0.02, yCh(1.34), 0.10], 0.024, 0.014, [0, 0, 1]), M.hem);
    },
  },
  {
    id: 'samurai.sode', slot: 'shoulders', set: 'samurai', name: 'Oni & Blossom Sode',
    unlockHint: 'Available in Armory',
    build({ chest, pauldron, M, DIM, mesh }) {
      const buildSode = (parent, side, xOff, oni) => {
        // Layered rectangular Samurai Sode rectangular plates hanging outward
        const sode = mergeGeometries([
          sub(place(boxGeometry(0.042, 0.16, 0.18), side * 0.095, -0.03, 0, 0, 0, side * 0.16), 0),
          sub(place(boxGeometry(0.042, 0.04, 0.185), side * 0.098, 0.03, 0, 0, 0, side * 0.16), 1),
        ]);
        mesh(parent, sode, M.facing, xOff, 0, 0);
        mesh(parent, place(boxGeometry(0.048, 0.022, 0.192), side * 0.098, -0.09, 0, 0, 0, side * 0.16), M.trim, xOff, 0, 0);
        if (oni) {
          // Carved Golden Oni Mask Pauldron Crest on right shoulder!
          mesh(parent, mergeGeometries([
            sub(place(kiteGeometry(0.048, 0.058, 0.044), side * 0.115, 0.01, 0.03), 0),
            spike(0.055, 0.011, [side * 0.115, 0.04, 0.05], [side * 0.4, 0.85, 0.3], [0, 1, 0], 0.2, 4, 0.6),
            spike(0.055, 0.011, [side * 0.115, 0.04, 0.01], [side * 0.4, 0.85, -0.2], [0, 1, 0], 0.2, 4, 0.6),
          ]), M.trim, xOff, 0, 0);
          mesh(parent, place(boxGeometry(0.016, 0.014, 0.036), side * 0.155, 0.018, 0.03), M.gem, xOff, 0, 0);
        }
      };
      buildSode(pauldron, -1, 0, true);
      buildSode(chest, 1, DIM.shoulder[0], false);
    },
  },
  { id: 'samurai.kote', slot: 'arms', set: 'samurai', name: 'Crimson Kote Sleeves', unlockHint: 'Available in Armory', build: (ctx) => buildArmoredArms(ctx, { elbowWing: false, sleeveBulk: true }) },
  {
    id: 'samurai.kusazuri', slot: 'waist', set: 'samurai', name: 'Sageo Belt & Twin Scabbards',
    unlockHint: 'Available in Armory',
    build(ctx) {
      const { pelvis, M, DIM, mesh } = ctx;
      mesh(pelvis, bandGeometry(DIM.coatR + 0.022, DIM.coatR * 0.75 + 0.022, 0.088, 24), M.facing, 0, DIM.coatY + 0.038, 0);
      // Thick braided Sageo rope torus + gold knot front clasp
      mesh(pelvis, place(ring(0.042, 0.038, 0.020, 12).rotateX(Math.PI / 2), 0, DIM.coatY + 0.042, DIM.coatR * 0.75 + 0.028), M.trim);
      if (ctx.cinemaFidelity) {
        // Phase 3 hanging gold-tasseled Sageo waist cords & cherry blossom emblem
        mesh(pelvis, strapGeometry([-0.04, DIM.coatY + 0.02, DIM.coatR * 0.75 + 0.025], [-0.075, DIM.coatY - 0.16, DIM.coatR * 0.75 + 0.048], 0.018, 0.014, [0, 0, 1]), M.facing);
        mesh(pelvis, place(kiteGeometry(0.022, 0.036, 0.018), -0.075, DIM.coatY - 0.18, DIM.coatR * 0.75 + 0.050), M.trim);
      }
      buildDualScabbards(ctx, M.coat, M.trim);
      return panelSkirt(ctx, SAMURAI_KUSAZURI, { seed: 430 });
    },
  },
  { id: 'samurai.suneate', slot: 'legs', set: 'samurai', name: 'Hakama & Suneate Greaves', unlockHint: 'Available in Armory', build: (ctx) => buildArmoredLegs(ctx, { kneeStyle: 'leaf', wideHakama: true }) },
  {
    id: 'samurai.haori', slot: 'back', set: 'samurai', name: 'Blossom Haori & Obi Bow',
    unlockHint: 'Available in Armory',
    build(ctx) {
      const { chest, M, mesh } = ctx;
      // Oversized braided silk Obi bow knot behind shoulder blades
      mesh(chest, mergeGeometries([
        sub(place(boxGeometry(0.24, 0.085, 0.075), -0.07, 0.08, -0.135, 0, 0.25, 0.22), 0),
        sub(place(boxGeometry(0.24, 0.085, 0.075), 0.07, 0.08, -0.135, 0, -0.25, -0.22), 1),
      ]), M.facing);
      const cape = buildStandardCape(ctx, { wTop: 0.40, wMid: 0.64, wBot: 0.96, len: [0.46, 0.56], hemFrom: 0.74, rag: 0.08, seed: 703 });
      const sash = hangSheet(ctx, chest, {
        at: [0, 0.06, -0.165],
        ry: Math.PI,
        ribbon: true,
        w: [0.10, 0.09, 0.06],
        len: [0.42, 0.48],
        out: 0.28,
        lag: 0.44,
        fork: true,
        seed: 704,
      }, { face: M.hem, back: M.facing, hem: M.hem });
      return { streamers: [...cape.streamers, sash] };
    },
  },
];

// ---------------- 4. Headless Crimson Ronin (`ronin.*`) ----------------
const RONIN_HAKAMA = [
  { az: Math.PI, w: [0.36, 0.46, 0.56], len: [0.28, 0.34], strips: [0.16, 0.16], fork: [1, 1], out: 0.09, cone: 0.24, jag: 0.008, hemFrom: 0.78, stripHem: true, mat: 'coat', edge: 1 },
  { az: 0.52, w: [0.18, 0.25, 0.33], len: [0.28, 0.34], strips: [], fork: [], out: 0.11, cone: 0.24, jag: 0.006, hemFrom: 0.76, mat: 'facing', edge: -1 },
  { az: -0.52, w: [0.18, 0.25, 0.33], len: [0.28, 0.34], strips: [], fork: [], out: 0.11, cone: 0.24, jag: 0.006, hemFrom: 0.76, mat: 'facing', edge: 1 },
  { az: 1.57, w: [0.22, 0.29, 0.36], len: [0.26, 0.30], strips: [], fork: [], out: 0.14, cone: 0.28, jag: 0.006, hemFrom: 0.80, mat: 'coat' },
  { az: -1.57, w: [0.22, 0.29, 0.36], len: [0.26, 0.30], strips: [], fork: [], out: 0.14, cone: 0.28, jag: 0.006, hemFrom: 0.80, mat: 'coat' },
];

const RONIN_ITEMS = [
  {
    id: 'ronin.collar', slot: 'head', set: 'ronin', name: 'Headless Crimson Void',
    unlockHint: 'Available in Armory', hidesHair: true, shadowsFace: true, headScale: 0.05,
    build({ chest, M, REST, mesh }) {
      const yCh = (h) => h - REST.chest;
      // High severed silk neck collar rim + dark shadow void cap + subtle crimson embers above neck
      mesh(chest, bandGeometry(0.105, 0.095, 0.072, 18).translate(0, yCh(1.52), 0.004), M.facing);
      mesh(chest, bandGeometry(0.110, 0.100, 0.022, 18).translate(0, yCh(1.555), 0.004), M.trim);
      mesh(chest, ring(0.088, 0.080, 0.012, 14).translate(0, yCh(1.54), 0.004), M.shirt);
      mesh(chest, mergeGeometries([
        spike(0.055, 0.008, [0.04, yCh(1.56), 0.02], [0.2, 1, 0.1], [0, 0, -1], 0.22, 4, 0.5),
        spike(0.060, 0.008, [-0.03, yCh(1.56), -0.02], [-0.15, 1, -0.15], [0, 0, 1], 0.22, 4, 0.5),
      ]), M.gem);
    },
  },
  {
    id: 'ronin.kimono', slot: 'chest', set: 'ronin', name: 'Ronin Dragon Kimono',
    unlockHint: 'Available in Armory',
    build(ctx) {
      const { chest, M, mesh } = ctx;
      const { yCh } = buildPlateTorso(ctx, { collar: false, chestMat: 'coat' });
      // Deep diagonal V-folded kimono lapels + crimson embroidered dragon panel
      mesh(chest, strapGeometry([-0.095, yCh(1.48), 0.075], [0.06, yCh(1.22), 0.105], 0.055, 0.022, [0, 0, 1]), M.facing);
      mesh(chest, strapGeometry([0.095, yCh(1.48), 0.075], [-0.04, yCh(1.26), 0.102], 0.048, 0.018, [0, 0, 1]), M.trim);
    },
  },
  {
    id: 'ronin.mantle', slot: 'shoulders', set: 'ronin', name: 'Ronin Dragon Mantle',
    unlockHint: 'Available in Armory',
    build({ chest, pauldron, M, DIM, mesh }) {
      for (const [parent, side, xOff] of [[pauldron, -1, 0], [chest, 1, DIM.shoulder[0]]]) {
        mesh(parent, mergeGeometries([
          sub(place(boxGeometry(0.18, 0.065, 0.22), side * 0.03, 0.02, -0.01, 0, 0, side * 0.22), 0),
          sub(place(boxGeometry(0.16, 0.055, 0.20), side * 0.06, -0.035, -0.01, 0, 0, side * 0.36), 1),
        ]), M.coat, xOff, 0, 0);
        mesh(parent, place(kiteGeometry(0.036, 0.042, 0.055), side * 0.09, 0.028, 0.035), M.facing, xOff, 0, 0);
      }
    },
  },
  { id: 'ronin.bracers', slot: 'arms', set: 'ronin', name: 'Ronin Wrapped Kote', unlockHint: 'Available in Armory', build: (ctx) => buildArmoredArms(ctx, { elbowWing: false, sleeveBulk: true }) },
  {
    id: 'ronin.hakama', slot: 'waist', set: 'ronin', name: 'Ronin Obi & Pleated Hakama',
    unlockHint: 'Available in Armory',
    build(ctx) {
      const { pelvis, M, DIM, mesh } = ctx;
      mesh(pelvis, bandGeometry(DIM.coatR + 0.024, DIM.coatR * 0.76 + 0.024, 0.095, 24), M.trim, 0, DIM.coatY + 0.04, 0);
      buildDualScabbards(ctx, M.facing, M.trim);
      return panelSkirt(ctx, RONIN_HAKAMA, { seed: 440 });
    },
  },
  { id: 'ronin.tabi', slot: 'legs', set: 'ronin', name: 'Ronin Hakama & Gaiters', unlockHint: 'Available in Armory', build: (ctx) => buildArmoredLegs(ctx, { kneeStyle: 'leaf', wideHakama: true }) },
  { id: 'ronin.sash', slot: 'back', set: 'ronin', name: 'Ronin Tattered War Banner', unlockHint: 'Available in Armory', build: (ctx) => buildStandardCape(ctx, { wTop: 0.38, wMid: 0.56, wBot: 0.82, len: [0.46, 0.56], hemFrom: 0.65, rag: 0.14, seed: 705 }) },
];

// ---------------- 5. Faceless Crimson Hooded Assassin (`crimsonAssassin.*`) ----------------
const ASSASSIN_TAILS = [
  { az: Math.PI, w: [0.28, 0.38, 0.48], len: [0.28, 0.38], strips: [0.28, 0.28], fork: [1, 1], out: 0.12, cone: 0.25, jag: 0.026, hemFrom: 0.62, stripHem: true, mat: 'coat' },
  { az: 0.46, w: [0.16, 0.22, 0.28], len: [0.28, 0.36], strips: [0.26], fork: [1], out: 0.12, cone: 0.22, jag: 0.024, hemFrom: 0.65, stripHem: true, mat: 'armor', edge: -1 },
  { az: -0.46, w: [0.16, 0.22, 0.28], len: [0.28, 0.36], strips: [0.26], fork: [1], out: 0.12, cone: 0.22, jag: 0.024, hemFrom: 0.65, stripHem: true, mat: 'armor', edge: 1 },
  { az: 1.54, w: [0.14, 0.20, 0.26], len: [0.24, 0.32], strips: [0.22], fork: [1], out: 0.14, cone: 0.24, jag: 0.022, hemFrom: 0.62, stripHem: true, mat: 'coat' },
  { az: -1.54, w: [0.14, 0.20, 0.26], len: [0.24, 0.32], strips: [0.22], fork: [1], out: 0.14, cone: 0.24, jag: 0.022, hemFrom: 0.62, stripHem: true, mat: 'coat' },
];

const ASSASSIN_ITEMS = [
  {
    id: 'crimsonAssassin.hood', slot: 'head', set: 'crimsonAssassin', name: 'Faceless Ivory-Crimson Hood',
    unlockHint: 'Available in Armory', hidesHair: true, shadowsFace: true, shadeMat: 'shirt',
    build({ head, M, DIM, mesh }) {
      const [sx, sy, sz] = DIM.skull;
      const cowl = mergeGeometries([
        sub(place(ellipsoidGeometry(0.102, 0.118, 0.128, { widthSegs: 14, heightSegs: 8 }), sx, sy + 0.018, sz - 0.012), 0),
        spike(0.145, 0.044, [sx, sy + 0.055, sz - 0.04], [0, 0.56, -0.82], [0, -1, 0], 0.22, 6, 0.8),
        spike(0.085, 0.026, [sx, sy + 0.105, sz + 0.095], [0, -0.35, 0.94], [0, 1, 0], 0.18, 5, 0.6),
      ]);
      mesh(head, cowl, M.armor);
      // Vivid crimson brim + lower throat mask wrap
      mesh(head, arcPlate(sy + 0.11, sy - 0.08, 0.112, 0.116, 0, 0.85, 8), M.facing);
      mesh(head, bandGeometry(0.092, 0.092, 0.082, 16), M.facing, sx, sy - 0.084, sz);
    },
  },
  {
    id: 'crimsonAssassin.cuirass', slot: 'chest', set: 'crimsonAssassin', name: 'Assassin Cross-Strapped Jerkin',
    unlockHint: 'Available in Armory',
    build(ctx) {
      const { chest, M, mesh } = ctx;
      const { yCh } = buildPlateTorso(ctx, { collar: false, chestMat: 'armor' });
      mesh(chest, bandGeometry(0.116, 0.102, 0.048, 20).translate(0, yCh(1.48), 0.008), M.facing);
      mesh(chest, strapGeometry([-0.11, yCh(1.46), 0.09], [0.10, yCh(1.22), 0.095], 0.032, 0.014, [0, 0, 1]), M.leather);
      mesh(chest, strapGeometry([0.11, yCh(1.46), 0.09], [-0.10, yCh(1.22), 0.095], 0.032, 0.014, [0, 0, 1]), M.leather);
      // Glowing Ruby Brooch Clasp at collar throat
      mesh(chest, place(ring(0.034, 0.034, 0.012, 12).rotateX(Math.PI / 2), 0, yCh(1.45), 0.112), M.trim);
      mesh(chest, place(kiteGeometry(0.022, 0.030, 0.016), 0, yCh(1.45), 0.120), M.gem);
      if (ctx.cinemaFidelity) {
        // Phase 3 silver shoulder clasps + belt alchemy pouch & hip ruby charm
        mesh(chest, place(ring(0.028, 0.028, 0.010, 12).rotateX(Math.PI / 2), -0.105, yCh(1.46), 0.095), M.trim);
        mesh(chest, place(boxGeometry(0.026, 0.026, 0.014), 0, yCh(1.34), 0.102), M.trim);
      }
    },
  },
  {
    id: 'crimsonAssassin.mantle', slot: 'shoulders', set: 'crimsonAssassin', name: 'Crimson Peaked Shoulder Cowls',
    unlockHint: 'Available in Armory',
    build({ chest, pauldron, M, DIM, mesh }) {
      for (const [parent, side, xOff] of [[pauldron, -1, 0], [chest, 1, DIM.shoulder[0]]]) {
        mesh(parent, mergeGeometries([
          sub(place(kiteGeometry(0.095, 0.055, 0.13), side * 0.03, 0.01, 0, 0, 0, side * 0.25), 0),
          spike(0.13, 0.022, [side * 0.05, 0.01, -0.02], [side * 0.85, 0.25, -0.45], [0, -1, 0], 0.18, 5, 0.55),
        ]), M.facing, xOff, 0, 0);
      }
    },
  },
  { id: 'crimsonAssassin.bracers', slot: 'arms', set: 'crimsonAssassin', name: 'Assassin Ivory Vambraces', unlockHint: 'Available in Armory', build: (ctx) => buildArmoredArms(ctx, { elbowWing: true, claws: true }) },
  {
    id: 'crimsonAssassin.tails', slot: 'waist', set: 'crimsonAssassin', name: 'Assassin Split Coattails',
    unlockHint: 'Available in Armory',
    build(ctx) {
      const { pelvis, M, DIM, mesh } = ctx;
      mesh(pelvis, bandGeometry(DIM.coatR + 0.018, DIM.coatR * 0.72 + 0.018, 0.068, 24), M.leather, 0, DIM.coatY + 0.034, 0);
      mesh(pelvis, place(kiteGeometry(0.026, 0.028, 0.016), 0, DIM.coatY + 0.034, DIM.coatR * 0.72 + 0.025), M.trim);
      return panelSkirt(ctx, ASSASSIN_TAILS, { seed: 450 });
    },
  },
  { id: 'crimsonAssassin.boots', slot: 'legs', set: 'crimsonAssassin', name: 'Assassin Fluted Greaves', unlockHint: 'Available in Armory', build: (ctx) => buildArmoredLegs(ctx, { kneeStyle: 'spike' }) },
  { id: 'crimsonAssassin.cloak', slot: 'back', set: 'crimsonAssassin', name: 'Crimson Shredded Cloak', unlockHint: 'Available in Armory', build: (ctx) => buildStandardCape(ctx, { wTop: 0.34, wMid: 0.54, wBot: 0.88, len: [0.46, 0.58], hemFrom: 0.55, rag: 0.18, seed: 706 }) },
];

// ---------------- 6. Enchanted Forest Ranger (`ranger.*`) ----------------
const RANGER_SKIRT = [
  { az: Math.PI, w: [0.34, 0.44, 0.56], len: [0.26, 0.32], strips: [0.24, 0.24], fork: [1, 1], out: 0.10, cone: 0.24, jag: 0.018, hemFrom: 0.72, stripHem: true, mat: 'coat' },
  { az: 0.56, w: [0.16, 0.23, 0.30], len: [0.22, 0.28], strips: [0.18], fork: [1], out: 0.11, cone: 0.22, jag: 0.016, hemFrom: 0.72, stripHem: true, mat: 'facing' },
  { az: -0.56, w: [0.16, 0.23, 0.30], len: [0.22, 0.28], strips: [0.18], fork: [1], out: 0.11, cone: 0.22, jag: 0.016, hemFrom: 0.72, stripHem: true, mat: 'facing' },
  { az: 1.57, w: [0.15, 0.21, 0.27], len: [0.20, 0.26], strips: [], fork: [], out: 0.12, cone: 0.24, jag: 0.015, hemFrom: 0.74, mat: 'leather' },
  { az: -1.57, w: [0.15, 0.21, 0.27], len: [0.20, 0.26], strips: [], fork: [], out: 0.12, cone: 0.24, jag: 0.015, hemFrom: 0.74, mat: 'leather' },
];

const RANGER_ITEMS = [
  {
    id: 'ranger.hood', slot: 'head', set: 'ranger', name: 'Forest Leaf-Trim Hood',
    unlockHint: 'Available in Armory', shadowsFace: true, hair: ['cap', 'fringe', 'sides'],
    build({ head, M, DIM, mesh }) {
      const [sx, sy, sz] = DIM.skull;
      buildHoodHair(head, M, mesh, HOOD_FRINGE);
      mesh(head, mergeGeometries([
        sub(place(ellipsoidGeometry(0.102, 0.116, 0.126, { widthSegs: 14, heightSegs: 8 }), sx, sy + 0.018, sz - 0.010), 0),
        spike(0.145, 0.044, [sx, sy + 0.055, sz - 0.04], [0, 0.56, -0.82], [0, -1, 0], 0.22, 6, 0.8),
      ]), M.facing);
      mesh(head, bandGeometry(0.088, 0.088, 0.044, 16), M.leather, sx, sy - 0.078, sz);
      mesh(head, place(kiteGeometry(0.022, 0.026, 0.012), sx, sy + 0.075, sz + 0.108), M.trim);
    },
  },
  {
    id: 'ranger.tunic', slot: 'chest', set: 'ranger', name: 'Alchemist Ranger Doublet',
    unlockHint: 'Available in Armory',
    build(ctx) {
      const { chest, M, mesh } = ctx;
      const { yCh } = buildPlateTorso(ctx, { collar: false, chestMat: 'coat' });
      mesh(chest, strapGeometry([-0.12, yCh(1.47), 0.085], [0.11, yCh(1.22), 0.095], 0.036, 0.015, [0, 0, 1]), M.leather);
      mesh(chest, place(starGeometry(0.026, 0.032, 0.012, 0.012, 0.004).rotateX(Math.PI / 2), 0, yCh(1.46), 0.105), M.trim);
      // 3 Glowing Emerald Alchemical Vials diagonally pinned across the bandolier!
      const vials = [-1, 0, 1].map((k) => place(limbGeometry({ length: 0.068, r0: 0.014, r1: 0.013, radial: 8, rings: 2, capSegs: 1 }), -0.055 + k * 0.052, yCh(1.37 - k * 0.036), 0.112, 0.15, 0, 0.45));
      mesh(chest, mergeGeometries(vials), M.gem);
    },
  },
  {
    id: 'ranger.mantle', slot: 'shoulders', set: 'ranger', name: 'Ranger Leaf Shoulder Mantle',
    unlockHint: 'Available in Armory',
    build({ chest, pauldron, M, DIM, mesh }) {
      for (const [parent, side, xOff] of [[pauldron, -1, 0], [chest, 1, DIM.shoulder[0]]]) {
        mesh(parent, mergeGeometries([
          sub(place(kiteGeometry(0.115, 0.048, 0.145), side * 0.025, 0.015, 0, 0, 0, side * 0.25), 0),
          sub(place(kiteGeometry(0.088, 0.036, 0.112), side * 0.05, -0.028, 0, 0, 0, side * 0.42), 1),
        ]), M.facing, xOff, 0, 0);
        mesh(parent, place(ring(0.024, 0.024, 0.010, 10).rotateZ(Math.PI / 2), side * 0.082, 0.012, 0.055), M.trim, xOff, 0, 0);
      }
    },
  },
  { id: 'ranger.bracers', slot: 'arms', set: 'ranger', name: 'Ranger Leaf Leather Bracers', unlockHint: 'Available in Armory', build: (ctx) => buildArmoredArms(ctx, { elbowWing: false }) },
  {
    id: 'ranger.belt', slot: 'waist', set: 'ranger', name: 'Ranger Pouch & Leaf Skirt',
    unlockHint: 'Available in Armory',
    build(ctx) {
      const { pelvis, M, DIM, mesh } = ctx;
      mesh(pelvis, bandGeometry(DIM.coatR + 0.020, DIM.coatR * 0.74 + 0.020, 0.072, 24), M.leather, 0, DIM.coatY + 0.036, 0);
      for (const side of [-1, 1]) {
        mesh(pelvis, place(boxGeometry(0.068, 0.076, 0.045), side * 0.18, DIM.coatY + 0.015, 0.045, 0, 0, side * 0.12), M.leather);
      }
      mesh(pelvis, place(boxGeometry(0.048, 0.052, 0.022), 0, DIM.coatY + 0.036, DIM.coatR * 0.74 + 0.026), M.trim);
      return panelSkirt(ctx, RANGER_SKIRT, { seed: 460 });
    },
  },
  { id: 'ranger.boots', slot: 'legs', set: 'ranger', name: 'Ranger Laced Leaf Boots', unlockHint: 'Available in Armory', build: (ctx) => buildArmoredLegs(ctx, { kneeStyle: 'leaf' }) },
  {
    id: 'ranger.quiver', slot: 'back', set: 'ranger', name: 'Back Quiver & Forest Cloak',
    unlockHint: 'Available in Armory',
    build(ctx) {
      const { chest, M, mesh } = ctx;
      // Full Leather & Wood Arrow Quiver slung diagonally across upper back + protruding fletched arrows
      const qTube = place(limbGeometry({ length: 0.48, r0: 0.052, r1: 0.038, radial: 10, rings: 3, capSegs: 1 }), -0.10, 0.22, -0.155, -0.14, 0, -0.42);
      mesh(chest, qTube, M.leather);
      mesh(chest, place(ring(0.055, 0.055, 0.016, 12), -0.10, 0.22, -0.155, -0.14, 0, -0.42), M.trim);
      const shafts = [];
      for (let i = 0; i < 4; i++) {
        shafts.push(spike(0.18, 0.008, [-0.11 + i * 0.022, 0.23, -0.155 + ((i % 2) - 0.5) * 0.024], [-0.42, 0.88, -0.14], [0, 0, 1], 0.0, 4, 0.55));
      }
      mesh(chest, mergeGeometries(shafts), M.gem);
      return buildStandardCape(ctx, { wTop: 0.34, wMid: 0.52, wBot: 0.80, len: [0.44, 0.54], hemFrom: 0.72, rag: 0.11, seed: 707 });
    },
  },
];

// ---------------- 7. Regal Blue-and-Gold Beastcrest Armor (`beastcrest.*`) ----------------
const BEAST_TABARD = [
  { az: Math.PI, w: [0.34, 0.44, 0.56], len: [0.30, 0.38], strips: [0.06, 0.06], fork: [0, 0], out: 0.10, cone: 0.22, jag: 0.004, hemFrom: 0.84, stripHem: true, mat: 'facing', edge: 1 },
  { az: 0.36, w: [0.16, 0.22, 0.28], len: [0.30, 0.38], strips: [0.05], fork: [0], out: 0.11, cone: 0.18, jag: 0.004, hemFrom: 0.84, stripHem: true, mat: 'facing', edge: -1 },
  { az: -0.36, w: [0.16, 0.22, 0.28], len: [0.30, 0.38], strips: [0.05], fork: [0], out: 0.11, cone: 0.18, jag: 0.004, hemFrom: 0.84, stripHem: true, mat: 'facing', edge: 1 },
  { az: 1.54, w: [0.18, 0.24, 0.30], len: [0.24, 0.30], strips: [], fork: [], out: 0.12, cone: 0.24, jag: 0.004, hemFrom: 0.82, mat: 'armor' },
  { az: -1.54, w: [0.18, 0.24, 0.30], len: [0.24, 0.30], strips: [], fork: [], out: 0.12, cone: 0.24, jag: 0.004, hemFrom: 0.82, mat: 'armor' },
];

const BEAST_ITEMS = [
  {
    id: 'beastcrest.circlet', slot: 'head', set: 'beastcrest', name: 'Royal Sapphire Circlet',
    unlockHint: 'Available in Armory', hair: ['cap', 'back0', 'back1', 'left', 'right', 'fringe'],
    build({ head, M, DIM, mesh }) {
      const [sx, sy, sz] = DIM.skull;
      mesh(head, bandGeometry(0.088, 0.106, 0.026, 16), M.trim, sx, sy + 0.068, sz);
      mesh(head, mergeGeometries([
        spike(0.065, 0.012, [sx, sy + 0.075, sz + 0.104], [0, 0.94, 0.34], [0, 0, -1], 0.12, 4, 0.55),
        spike(0.048, 0.010, [sx - 0.052, sy + 0.072, sz + 0.084], [-0.45, 0.85, 0.24], [0, 0, -1], 0.12, 4, 0.55),
        spike(0.048, 0.010, [sx + 0.052, sy + 0.072, sz + 0.084], [0.45, 0.85, 0.24], [0, 0, -1], 0.12, 4, 0.55),
      ]), M.trim);
      mesh(head, place(kiteGeometry(0.018, 0.024, 0.012), sx, sy + 0.074, sz + 0.112), M.gem);
    },
  },
  {
    id: 'beastcrest.cuirass', slot: 'chest', set: 'beastcrest', name: 'Beastcrest Fur-Ruff Cuirass',
    unlockHint: 'Available in Armory',
    build(ctx) {
      const { chest, M, mesh } = ctx;
      const { yCh } = buildPlateTorso(ctx, { collar: true, chestMat: 'facing' });
      // Ivory sculpted breastplate center + gold palace trim + blazing sapphire gem
      mesh(chest, place(kiteGeometry(0.076, 0.095, 0.034), 0, yCh(1.37), 0.100), M.bevel);
      mesh(chest, place(starGeometry(0.036, 0.042, 0.016, 0.018, 0.008).rotateX(Math.PI / 2), 0, yCh(1.38), 0.126), M.trim);
      mesh(chest, place(kiteGeometry(0.022, 0.030, 0.016), 0, yCh(1.38), 0.136), M.gem);
      // Thick White Royal Fur Mantle Ruff circling shoulders & upper back
      const puffs = [];
      for (let i = 0; i < 10; i++) {
        const a = Math.PI * 0.24 + (i / 9) * (Math.PI * 1.52);
        puffs.push(sub(place(ellipsoidGeometry(0.048, 0.042, 0.048, { widthSegs: 8, heightSegs: 6 }), Math.sin(a) * 0.145, yCh(1.48), Math.cos(a) * 0.115 - 0.01), i & 1));
      }
      mesh(chest, mergeGeometries(puffs), M.hem);
      if (ctx.cinemaFidelity) {
        mesh(chest, bandGeometry(0.118, 0.104, 0.034, 22).translate(0, yCh(1.50), 0.004), M.shirt);
      }
    },
  },
  {
    id: 'beastcrest.pauldrons', slot: 'shoulders', set: 'beastcrest', name: 'Golden Lion & Wing Pauldrons',
    unlockHint: 'Available in Armory',
    build({ chest, pauldron, M, DIM, mesh }) {
      // RIGHT Shoulder: Sculpted Roaring Golden Lion Head Pauldron + sapphire eyes!
      mesh(pauldron, mergeGeometries([
        sub(place(ellipsoidGeometry(0.088, 0.078, 0.105, { widthSegs: 12, heightSegs: 8 }), -0.045, 0.022, 0.01), 0),
        spike(0.11, 0.024, [-0.055, 0.055, -0.02], [-0.45, 0.72, -0.5], [0, 1, 0], 0.28, 6, 0.55),
        spike(0.095, 0.022, [-0.078, 0.028, 0.02], [-0.82, 0.35, -0.35], [0, 1, 0], 0.25, 6, 0.55),
        spike(0.085, 0.020, [-0.068, 0.00, 0.065], [-0.72, 0.15, 0.55], [0, 1, 0], 0.22, 5, 0.6),
      ]), M.trim);
      mesh(pauldron, place(boxGeometry(0.020, 0.018, 0.045), -0.118, 0.032, 0.035), M.gem);

      // LEFT Shoulder: Layered Winged Royal Ivory-Gold Pauldron
      const xo = DIM.shoulder[0];
      mesh(chest, mergeGeometries([
        sub(place(boxGeometry(0.155, 0.068, 0.18), 0.02, 0.018, 0, 0, 0, 0.24), 0),
        sub(place(boxGeometry(0.138, 0.052, 0.16), 0.04, -0.032, 0, 0, 0, 0.42), 1),
      ]), M.bevel, xo, 0, 0);
      mesh(chest, wedge(0.145, 0.042, [0.055, 0.042, 0.0], [0.68, 0.72, -0.15], [0, 1, 0], 0.22), M.trim, xo, 0, 0);
    },
  },
  { id: 'beastcrest.gauntlets', slot: 'arms', set: 'beastcrest', name: 'Beastcrest Gilded Gauntlets', unlockHint: 'Available in Armory', build: (ctx) => buildArmoredArms(ctx, { elbowWing: true }) },
  {
    id: 'beastcrest.tabard', slot: 'waist', set: 'beastcrest', name: 'Royal Sapphire Palace Tabard',
    unlockHint: 'Available in Armory',
    build(ctx) {
      const { pelvis, M, DIM, mesh } = ctx;
      mesh(pelvis, bandGeometry(DIM.coatR + 0.020, DIM.coatR * 0.74 + 0.020, 0.070, 24), M.trim, 0, DIM.coatY + 0.035, 0);
      mesh(pelvis, place(kiteGeometry(0.026, 0.032, 0.018), 0, DIM.coatY + 0.035, DIM.coatR * 0.74 + 0.028), M.gem);
      return panelSkirt(ctx, BEAST_TABARD, { seed: 470 });
    },
  },
  { id: 'beastcrest.greaves', slot: 'legs', set: 'beastcrest', name: 'Beastcrest Ivory Greaves', unlockHint: 'Available in Armory', build: (ctx) => buildArmoredLegs(ctx, { kneeStyle: 'kite' }) },
  { id: 'beastcrest.cape', slot: 'back', set: 'beastcrest', name: 'Royal Sapphire Fur Mantle', unlockHint: 'Available in Armory', build: (ctx) => buildStandardCape(ctx, { wTop: 0.36, wMid: 0.56, wBot: 0.88, len: [0.46, 0.58], hemFrom: 0.86, rag: 0.04, seed: 708 }) },
];

export const LEGENDARY_ITEMS = Object.freeze([
  ...MONARCH_ITEMS,
  ...LION_ITEMS,
  ...SAMURAI_ITEMS,
  ...RONIN_ITEMS,
  ...ASSASSIN_ITEMS,
  ...RANGER_ITEMS,
  ...BEAST_ITEMS,
]);

export const LEGENDARY_LOADOUTS = Object.freeze({
  monarch: Object.freeze({
    head: 'monarch.crown', chest: 'monarch.cuirass', shoulders: 'monarch.pauldrons',
    arms: 'monarch.gauntlets', waist: 'monarch.tassets', legs: 'monarch.greaves',
    back: 'monarch.cape', weapon: 'arsenal.purpleGreatsword',
  }),
  'lion-knight': Object.freeze({
    head: 'lionKnight.helm', chest: 'lionKnight.cuirass', shoulders: 'lionKnight.pauldrons',
    arms: 'lionKnight.gauntlets', waist: 'lionKnight.surcoat', legs: 'lionKnight.greaves',
    back: 'lionKnight.cape', weapon: 'arsenal.greatsword',
  }),
  samurai: Object.freeze({
    head: 'samurai.kabuto', chest: 'samurai.do', shoulders: 'samurai.sode',
    arms: 'samurai.kote', waist: 'samurai.kusazuri', legs: 'samurai.suneate',
    back: 'samurai.haori', weapon: 'arsenal.moonKatana',
  }),
  ronin: Object.freeze({
    head: 'ronin.collar', chest: 'ronin.kimono', shoulders: 'ronin.mantle',
    arms: 'ronin.bracers', waist: 'ronin.hakama', legs: 'ronin.tabi',
    back: 'ronin.sash', weapon: 'arsenal.odachi',
  }),
  'crimson-assassin': Object.freeze({
    head: 'crimsonAssassin.hood', chest: 'crimsonAssassin.cuirass', shoulders: 'crimsonAssassin.mantle',
    arms: 'crimsonAssassin.bracers', waist: 'crimsonAssassin.tails', legs: 'crimsonAssassin.boots',
    back: 'crimsonAssassin.cloak', weapon: 'arsenal.twinDaggers',
  }),
  ranger: Object.freeze({
    head: 'ranger.hood', chest: 'ranger.tunic', shoulders: 'ranger.mantle',
    arms: 'ranger.bracers', waist: 'ranger.belt', legs: 'ranger.boots',
    back: 'ranger.quiver', weapon: 'arsenal.celestialBow',
  }),
  beastcrest: Object.freeze({
    head: 'beastcrest.circlet', chest: 'beastcrest.cuirass', shoulders: 'beastcrest.pauldrons',
    arms: 'beastcrest.gauntlets', waist: 'beastcrest.tabard', legs: 'beastcrest.greaves',
    back: 'beastcrest.cape', weapon: 'arsenal.crescentGlaive',
  }),
});

export const LEGENDARY_LOOKS = Object.freeze({
  monarch: Object.freeze({ id: 'monarch', name: 'Shadow Monarch', loadout: LEGENDARY_LOADOUTS.monarch, tint: LEGENDARY_TINTS.monarch }),
  'lion-knight': Object.freeze({ id: 'lion-knight', name: 'Crimson Lion Knight', loadout: LEGENDARY_LOADOUTS['lion-knight'], tint: LEGENDARY_TINTS.lionKnight }),
  samurai: Object.freeze({ id: 'samurai', name: 'Blossom Samurai', loadout: LEGENDARY_LOADOUTS.samurai, tint: LEGENDARY_TINTS.samurai }),
  ronin: Object.freeze({ id: 'ronin', name: 'Crimson Ronin', loadout: LEGENDARY_LOADOUTS.ronin, tint: LEGENDARY_TINTS.ronin }),
  'crimson-assassin': Object.freeze({ id: 'crimson-assassin', name: 'Crimson Assassin', loadout: LEGENDARY_LOADOUTS['crimson-assassin'], tint: LEGENDARY_TINTS.crimsonAssassin }),
  ranger: Object.freeze({ id: 'ranger', name: 'Forest Ranger', loadout: LEGENDARY_LOADOUTS.ranger, tint: LEGENDARY_TINTS.ranger }),
  beastcrest: Object.freeze({ id: 'beastcrest', name: 'Regal Beastcrest', loadout: LEGENDARY_LOADOUTS.beastcrest, tint: LEGENDARY_TINTS.beastcrest }),
});

export const LEGENDARY_LOOK_IDS = Object.freeze(Object.keys(LEGENDARY_LOOKS));
