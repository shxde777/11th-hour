import * as THREE from 'three';
import { ellipsoidGeometry, limbGeometry } from '../../../render/glyphGeometry.js';
import {
  shellGeometry, bandGeometry, boxGeometry, kiteGeometry, starGeometry,
  ring, spike, place, mergeGeometries, sub, foldLines, limb, tatterStrip,
} from '../heroGeo.js';
import { SWORD_DIMS } from './wanderer.js';
import { hangSheet, panelSkirt } from './sheet.js';
import { buildFreeHand } from './hands.js';
import { buildHoodHair } from './shroud.js';

// Reference-Accurate Samurai V1 Costume (`costume_samurai_v1`) & Katana V1 (`weapon_katana_v1`).
// Designed directly from Reference Videos 01, 02, and 03:
// - Flowing pale ivory / ash-gray layered kimono/haori silhouette (no oversized knight plate or bulky kabuto)
// - Multi-section wind- & motion-reactive cloth: upper back haori drape, left/right wide hanging
//   sleeves, waist obi & trailing sash ribbon, 6-panel pleated lower hakama skirt, and dual rear tails
// - Slender curved crimson-edged Katana V1 with matching hip scabbard (`saya`)

export const SAMURAI_V1_COSTUME_ID = 'costume_samurai_v1';
export const KATANA_V1_WEAPON_ID = 'weapon_katana_v1';

/** Strict equipment combination check required by runtime gameplay & Testing Lab. */
export function isSamuraiV1Active(player) {
  if (!player) return false;
  const g = player.game;
  const cos = g?.cosmetics;
  const costumeId = player.look ?? g?.heroLook ?? (typeof cos?.lookId === 'function' ? cos.lookId() : '') ?? '';
  const weaponId = player.loadout?.weapon ?? player.rig?.weaponItem?.id ?? player.rig?.loadout?.weapon ?? g?.heroLoadout?.weapon ?? '';
  return costumeId === SAMURAI_V1_COSTUME_ID && weaponId === KATANA_V1_WEAPON_ID;
}

export const SAMURAI_V1_TINT = Object.freeze({
  armor: Object.freeze({ fill: [0.58, 0.60, 0.65], spec: [0.35, 10], ink: [0.88, 0.92, 0.98] }),
  bevel: Object.freeze({ fill: [0.72, 0.74, 0.78], ink: [1.00, 1.02, 1.08] }),
  coat: Object.freeze({ fill: [0.66, 0.68, 0.72], ink: [0.94, 0.97, 1.02], inkGlow: 0.14 }),
  facing: Object.freeze({ fill: [0.54, 0.56, 0.62], ink: [0.84, 0.88, 0.96] }),
  lining: Object.freeze({ fill: [0.12, 0.13, 0.17], ink: [0.42, 0.46, 0.54] }),
  hem: Object.freeze({ fill: [0.80, 0.84, 0.92], ink: [0.74, 0.92, 1.16], inkGlow: 0.22 }),
  piping: Object.freeze({ fill: [0.16, 0.18, 0.24], ink: [0.46, 0.68, 1.05] }),
  shirt: Object.freeze({ fill: [0.045, 0.048, 0.062], ink: [0.32, 0.36, 0.44] }),
  pants: Object.freeze({ fill: [0.06, 0.065, 0.08], ink: [0.34, 0.38, 0.46] }),
  leather: Object.freeze({ fill: [0.08, 0.08, 0.10], ink: [0.44, 0.46, 0.52] }),
  trim: Object.freeze({ fill: [0.36, 0.78, 1.38], spec: [0.65, 16], ink: [0.62, 1.12, 1.75] }),
  gem: Object.freeze({ fill: [0.42, 0.96, 1.85], ink: [0.75, 1.35, 2.25], emissive: [0.48, 1.18, 2.15], inkGlow: 1.0 }),
  hair: Object.freeze({ fill: [0.12, 0.13, 0.18], ink: [0.42, 0.58, 0.86] }),
  hairTip: Object.freeze({ fill: [0.32, 0.64, 1.12], ink: [0.62, 1.08, 1.72] }),
});

const SAMURAI_V1_HAIR = {
  fringe: [
    [-0.036, 0.214, 0.078, -0.34, -1, 0.42, 0.076, 0.012, 0.22],
    [0.036, 0.214, 0.078, 0.34, -1, 0.42, 0.076, 0.012, 0.22],
  ],
  sides: [[0.074, 0.172, 0.048, 0.18, -1, 0.12, 0.175, 0.015, 0.18]],
};

const HAKAMA_PANELS = [
  { az: 0.48, w: [0.15, 0.20, 0.27], len: [0.34, 0.36], strips: [0.05, 0.08], fork: [0, 0], out: 0.008, flare: 0.18, edge: -1, skew: 0.8, slant: 0.03, hemFrom: 0.86, stripHem: true, mat: 'coat', breeze: 0.06 },
  { az: -0.48, w: [0.15, 0.20, 0.27], len: [0.34, 0.36], strips: [0.08, 0.05], fork: [0, 0], out: 0.008, flare: 0.18, edge: 1, skew: -0.8, slant: 0.03, hemFrom: 0.86, stripHem: true, mat: 'coat', breeze: 0.06 },
  { az: 1.48, w: [0.18, 0.24, 0.34], len: [0.36, 0.38], strips: [0.07], fork: [0], out: 0.012, flare: 0.32, edge: -1, slant: 0.02, hemFrom: 0.86, stripHem: true, mat: 'facing', breeze: 0.08 },
  { az: -1.48, w: [0.18, 0.24, 0.34], len: [0.36, 0.38], strips: [0.07], fork: [0], out: 0.012, flare: 0.32, edge: 1, slant: 0.02, hemFrom: 0.86, stripHem: true, mat: 'facing', breeze: 0.08 },
  { az: 2.52, w: [0.17, 0.24, 0.36], len: [0.37, 0.40], strips: [0.08, 0.10], fork: [0, 1], out: 0.014, flare: 0.26, edge: 1, skew: -0.95, slant: 0.04, hemFrom: 0.85, stripHem: true, mat: 'coat', breeze: 0.11 },
  { az: -2.52, w: [0.17, 0.24, 0.36], len: [0.37, 0.40], strips: [0.10, 0.08], fork: [1, 0], out: 0.014, flare: 0.26, edge: -1, skew: 0.95, slant: 0.04, hemFrom: 0.85, stripHem: true, mat: 'coat', breeze: 0.11 },
];

export const KATANA_V1_DIMS = Object.freeze({
  ...SWORD_DIMS,
  bladeLen: 1.18,
  drawnTip: 1.24,
  forte: 0.22,
  gem: 0.145,
});

export const KATANA_V1_PALETTE = Object.freeze({
  bladeFill: Object.freeze([0.07, 0.02, 0.03]),
  bladeInk: Object.freeze([0.92, 0.18, 0.16]),
  tipFill: Object.freeze([0.52, 0.08, 0.09]),
  tipInk: Object.freeze([1.72, 0.34, 0.22]),
  rimInk: Object.freeze([1.65, 0.36, 0.26, 1.55]),
  emissive: Object.freeze([1.35, 0.22, 0.16]),
  gemFill: Object.freeze([0.65, 0.12, 0.16]),
  gemInk: Object.freeze([1.75, 0.42, 0.32]),
  gemEmissive: Object.freeze([1.45, 0.28, 0.22]),
  flamePal: Object.freeze({
    cool: Object.freeze([0.75, 0.08, 0.10]),
    body: Object.freeze([1.45, 0.22, 0.16]),
    hot: Object.freeze([2.05, 0.55, 0.38]),
    alpha: Object.freeze([0.55, 0.88]),
  }),
  trailPal: Object.freeze({
    core: Object.freeze([2.10, 0.65, 0.48]),
    veil: Object.freeze([1.38, 0.18, 0.14]),
    end: Object.freeze([0.52, 0.04, 0.06]),
  }),
});

export const KATANA_V1_WEAPON = Object.freeze({
  category: 'katana',
  style: 'katanaV1Base',
  summary: 'Curved Crimson Katana · Exclusive Samurai V1 Resonance',
  speedMult: 1.07,
  dmgMult: 1.08,
  poiseMult: 1.06,
  critMultBonus: 0.15,
  parryPostureBonus: 6,
  parrySpiritBonus: 6,
  wave: Object.freeze({
    damage: 34,
    poise: 24,
    speed: 24,
    range: 15.5,
    color: [1.65, 0.24, 0.18],
    glyph: '/-*',
    splash: 0.85,
  }),
  palette: KATANA_V1_PALETTE,
});

function buildCurvedKatanaBladeGeometry({ len = 1.18, baseW = 0.022, tipW = 0.008, curveY = 0.065, segs = 14 } = {}) {
  const mkSection = (isEdge) => {
    const pos = [];
    const nrm = [];
    const uv = [];
    const idx = [];
    const z0 = 0.12;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const z = z0 + t * len;
      const yCurve = curveY * (t * t);
      const halfW = THREE.MathUtils.lerp(baseW, tipW, Math.pow(t, 1.35)) * (t > 0.92 ? (1 - (t - 0.92) / 0.08 * 0.85) : 1.0);
      const ySpine = isEdge ? yCurve - halfW * 0.05 : yCurve + halfW * 0.55;
      const yHa = isEdge ? yCurve - halfW * 0.92 : yCurve - halfW * 0.05;
      const th = isEdge ? 0.003 : 0.0075;
      // [right wall, ridge, left wall]
      pos.push(
        -th * 0.7, yHa, z,
        -th, ySpine, z,
        th, ySpine, z,
        th * 0.7, yHa, z,
      );
      nrm.push(-0.6, -0.7, 0, -0.7, 0.7, 0, 0.7, 0.7, 0, 0.6, -0.7, 0);
      uv.push(isEdge ? 0.95 : 0.1, t, isEdge ? 0.5 : 0.0, t, isEdge ? 0.5 : 0.0, t, isEdge ? 0.95 : 0.1, t);
    }
    for (let i = 0; i < segs; i++) {
      const b0 = i * 4, b1 = (i + 1) * 4;
      for (let q = 0; q < 3; q++) {
        idx.push(b0 + q, b1 + q, b0 + q + 1, b0 + q + 1, b1 + q, b1 + q + 1);
      }
      idx.push(b0 + 3, b1 + 3, b0, b0, b1 + 3, b1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aGUV', new THREE.Float32BufferAttribute(uv.slice(), 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return sub(g, isEdge ? 1 : 0);
  };
  return { spine: mkSection(false), edge: mkSection(true) };
}

function buildKatanaV1Weapon({ sword, M, mesh, joint }) {
  // Slender wrapped Tsuka grip
  const gripParts = [];
  for (let i = 0; i < 8; i++) {
    gripParts.push(sub(limbGeometry({ length: 0.032, r0: 0.014, r1: 0.015, radial: 6, rings: 1 }).translate(0, 0, -0.17 + i * 0.032), i & 1));
  }
  mesh(sword, mergeGeometries(gripParts), M.leather);
  mesh(sword, place(kiteGeometry(0.016, 0.015, 0.028, { zNeg: 1.2 }), 0, 0, -0.185), M.trim);

  // Subtle sculpted iron Tsuba guard & Habaki blade collar
  mesh(sword, mergeGeometries([
    sub(ring(0.038, 0.038, 0.008, 14).translate(0, 0, 0.105), 0),
    sub(place(boxGeometry(0.022, 0.030, 0.016), 0, 0, 0.12), 1),
  ]), M.armor);
  mesh(sword, place(boxGeometry(0.012, 0.024, 0.022), 0, 0, 0.135), M.gem);

  // Slender gently curved blade (mune spine + bright crimson cutting edge)
  const { spine, edge } = buildCurvedKatanaBladeGeometry({ len: 1.14, baseW: 0.021, tipW: 0.006, curveY: 0.068, segs: 14 });
  mesh(sword, spine, M.blade);
  mesh(sword, edge, M.bladeTip);

  const gem = joint(sword, 0, 0, KATANA_V1_DIMS.gem);
  return { gem };
}

export const SAMURAI_V1_ITEMS = Object.freeze([
  {
    id: 'samuraiV1.head',
    slot: 'head',
    set: 'samuraiV1',
    name: 'Samurai V1 Celestial Locks & Band',
    unlockHint: 'Available in Armory & Testing Grounds',
    hair: ['cap', 'back0', 'back1', 'left', 'right', 'fringe'],
    build(ctx) {
      const { head, M, DIM, mesh } = ctx;
      const [sx, sy, sz] = DIM.skull;
      buildHoodHair(head, M, mesh, SAMURAI_V1_HAIR);
      // Dark woven cloth headband + small serene forehead blue jewel (no oversized helmet)
      mesh(head, bandGeometry(0.086, 0.102, 0.022, 16), M.shirt, sx, sy + 0.056, sz);
      mesh(head, starGeometry(0.014, 0.018, 0.008, 0.014, 0.004), M.gem, sx, sy + 0.060, sz + 0.104);
      // Fluttering slim cloth hair ribbons trailing off the nape
      return {
        streamers: [
          hangSheet(ctx, head, {
            at: [sx - 0.02, sy + 0.03, sz - 0.10], ry: Math.PI - 0.15, w: [0.026, 0.022, 0.014],
            len: [0.18, 0.22], out: 0.22, lag: 0.92, max: 1.9, ribbon: true, floor: true, hemFrom: 0.65, seed: 911,
          }, { face: M.shirt, hem: M.hem }),
          hangSheet(ctx, head, {
            at: [sx + 0.02, sy + 0.03, sz - 0.10], ry: Math.PI + 0.15, w: [0.026, 0.022, 0.014],
            len: [0.16, 0.20], out: 0.22, lag: 0.90, max: 1.9, ribbon: true, floor: true, hemFrom: 0.65, seed: 912,
          }, { face: M.shirt, hem: M.hem }),
        ],
      };
    },
  },
  {
    id: 'samuraiV1.robe',
    slot: 'chest',
    set: 'samuraiV1',
    name: 'Samurai V1 Layered Kimono Robe',
    unlockHint: 'Available in Armory & Testing Grounds',
    build(ctx) {
      const { chest, spine, M, REST, mesh } = ctx;
      const yCh = (h) => h - REST.chestY;
      // Inner dark cross-collar juban under-layer
      mesh(chest, limb({ length: 0.34, r0: 0.132, r1: 0.168, radial: 12, rings: 3, capSegs: 1 }).translate(0, yCh(1.18), 0), M.shirt);
      // Outer pale ivory-ash kimono wrap torso with asymmetric folded lapels
      const robeBody = shellGeometry([
        { y: yCh(1.16), rx: 0.145, rz: 0.125, cz: 0, gap: 0.022 },
        { y: yCh(1.30), rx: 0.168, rz: 0.132, cz: 0.004, gap: 0.028 },
        { y: yCh(1.44), rx: 0.186, rz: 0.126, cz: 0, gap: 0.036 },
        { y: yCh(1.50), rx: 0.148, rz: 0.106, cz: -0.004, gap: 0.030 },
      ], { sub: 2, cols: 22 });
      mesh(chest, foldLines(robeBody, (x, y, z, u) => 0.5 + 0.45 * Math.sin(u * 38 + y * 6)), M.bevel);
      // Crossed pale lapel collar trim framing dark inner juban V
      mesh(chest, mergeGeometries([
        sub(place(boxGeometry(0.036, 0.22, 0.028), -0.044, yCh(1.40), 0.108, 0, 0.14, 0.36), 0),
        sub(place(boxGeometry(0.036, 0.22, 0.028), 0.044, yCh(1.40), 0.108, 0, -0.14, -0.36), 1),
      ]), M.facing);
      mesh(spine, limb({ length: 0.18, r0: 0.148, r1: 0.152, radial: 12, rings: 2, capSegs: 1 }).translate(0, 0.02, 0), M.coat);
      // Flowing multi-segment upper Haori back capelet responding naturally to wind & sprints
      return {
        streamers: [
          hangSheet(ctx, chest, {
            at: [0, yCh(1.48), -0.115], ry: Math.PI, w: [0.22, 0.30, 0.38], len: [0.24, 0.28],
            out: 0.18, wrap: 0.18, lag: 0.78, max: 1.55, mid: [0.5, 0.5], irr: 0.65, foldUp: 1.35,
            hemFrom: 0.78, fadeFrom: [0.42], floor: true,
            cloth: { u: 0, turn: 0, dd: 0 }, seed: 921,
          }, { face: M.coat, back: M.lining, fade: M.facing, hem: M.hem }),
        ],
      };
    },
  },
  {
    id: 'samuraiV1.shoulders',
    slot: 'shoulders',
    set: 'samuraiV1',
    name: 'Samurai V1 Draped Sleeve Shoulders',
    unlockHint: 'Available in Armory & Testing Grounds',
    build({ chest, arms, M, DIM, mesh }) {
      const xo = DIM.shoulder[0];
      // Soft draped pale kimono shoulder folds (no metal pauldrons)
      for (const side of [-1, 1]) {
        const ax = side * xo;
        const sh = mergeGeometries([
          sub(place(boxGeometry(0.14, 0.042, 0.175), side * 0.02, 0.024, 0, 0, 0, side * 0.28), 0),
          sub(place(boxGeometry(0.11, 0.032, 0.155), side * 0.03, -0.012, 0, 0, 0, side * 0.42), 1),
        ]);
        mesh(chest, sh, M.facing, ax, DIM.shoulder[1] + 0.01, DIM.shoulder[2]);
        mesh(arms[side < 0 ? 'R' : 'L'].upper, boxGeometry(0.06, 0.04, 0.13, side * 0.03, -0.04, 0), M.coat);
      }
    },
  },
  {
    id: 'samuraiV1.sleeves',
    slot: 'arms',
    set: 'samuraiV1',
    name: 'Samurai V1 Wide Fluttering Sleeves',
    unlockHint: 'Available in Armory & Testing Grounds',
    build(ctx) {
      const { arms, sword, M, DIM, BODY, mesh } = ctx;
      const streamers = [];
      for (const side of [-1, 1]) {
        const a = side < 0 ? arms.R : arms.L;
        mesh(a.upper, limb({ length: DIM.upperArm, r0: BODY.upperArm[0] + 0.024, r1: BODY.upperArm[1] + 0.026, radial: 12, rings: 3, capSegs: 1 }), M.bevel);
        mesh(a.fore, limb({ length: DIM.foreArm, r0: BODY.foreArm[0] + 0.026, r1: BODY.foreArm[1] + 0.014, radial: 12, rings: 3, capSegs: 1 }), M.coat);
        mesh(a.fore, limb({ length: DIM.foreArm * 0.48, r0: BODY.foreArm[1] + 0.008, r1: BODY.foreArm[1] + 0.006, radial: 10, rings: 2, capSegs: 1 }).translate(0, -DIM.foreArm * 0.50, 0), M.shirt);
        // Independent rectangular hanging kimono sleeve fabric per arm (upper + lower cuff)
        streamers.push(
          hangSheet(ctx, a.upper, {
            at: [side * 0.048, -0.04, -0.01],
            ry: side < 0 ? -1.45 : 1.45,
            arm: side < 0 ? 1 : 2,
            w: [0.16, 0.24, 0.28],
            len: [0.22, 0.26],
            out: 0.22,
            wrap: 0.14,
            lag: 0.88,
            max: 1.65,
            inMax: [0.12, 0.18],
            mid: [0.46, 0.46],
            stiff: [0.90, 0.50],
            lagS: [0.85, 1.25],
            hemFrom: 0.80,
            fadeFrom: [0.48],
            irr: 0.55,
            foldUp: 1.2,
            cloth: { u: side * 0.35, turn: side * 0.4, dd: 0.08 },
            seed: side < 0 ? 931 : 932,
          }, { face: M.coat, back: M.lining, fade: M.facing, hem: M.hem }),
        );
      }
      const hand = buildFreeHand(ctx, { palm: M.shirt, fingers: M.skin });
      mesh(sword, limb({ length: 0.056, r0: 0.03, r1: 0.028, radial: 8, rings: 1, capSegs: 1 }).rotateX(Math.PI / 2), M.shirt, 0, 0, -0.028);
      return { offHand: hand, streamers };
    },
  },
  {
    id: 'samuraiV1.waist',
    slot: 'waist',
    set: 'samuraiV1',
    name: 'Samurai V1 Obi Sash & Hakama Panels',
    unlockHint: 'Available in Armory & Testing Grounds',
    build(ctx) {
      const { pelvis, M, DIM, mesh } = ctx;
      // Layered dark obi cloth sash with knot & side sageo cord tie
      mesh(pelvis, bandGeometry(DIM.coatR + 0.018, DIM.coatR * 0.72 + 0.018, 0.095, 22), M.shirt, 0, DIM.coatY + 0.045, 0);
      mesh(pelvis, bandGeometry(DIM.coatR + 0.022, DIM.coatR * 0.72 + 0.022, 0.032, 22), M.piping, 0, DIM.coatY + 0.062, 0);
      mesh(pelvis, place(boxGeometry(0.085, 0.058, 0.055), 0.145, DIM.coatY + 0.042, -0.02, 0.1, 0.45, 0), M.lining);
      const { coat } = panelSkirt(ctx, HAKAMA_PANELS, { seed: 940, fade: M.facing });
      const sashTail = hangSheet(ctx, pelvis, {
        at: [0.16, DIM.coatY + 0.02, -0.02], ry: 1.75, w: [0.05, 0.055, 0.06], len: [0.22, 0.28],
        out: 0.18, lag: 0.94, max: 1.8, ribbon: true, floor: true, hemFrom: 0.72, seed: 945,
      }, { face: M.lining, hem: M.hem });
      return { coat, streamers: [sashTail] };
    },
  },
  {
    id: 'samuraiV1.legs',
    slot: 'legs',
    set: 'samuraiV1',
    name: 'Samurai V1 Pleated Hakama & Sandals',
    unlockHint: 'Available in Armory & Testing Grounds',
    build({ legs, M, DIM, BODY, mesh }) {
      for (const side of [-1, 1]) {
        const lg = side < 0 ? legs.R : legs.L;
        mesh(lg.thigh, limb({ length: DIM.thigh, r0: BODY.thigh[0] + 0.038, r1: BODY.thigh[1] + 0.042, radial: 10, rings: 3, capSegs: 1 }), M.pants);
        mesh(lg.shin, limb({ length: DIM.shin * 0.62, r0: BODY.thigh[1] + 0.038, r1: BODY.shin[1] + 0.020, radial: 10, rings: 2, capSegs: 1 }), M.pants);
        // Wrapped light kyahan shin wraps & traditional dark waraji sandals
        mesh(lg.shin, limb({ length: DIM.shin * 0.36, r0: BODY.shin[0] + 0.008, r1: BODY.shin[1] + 0.008, radial: 10, rings: 2, capSegs: 1 }).translate(0, -DIM.shin * 0.62, 0), M.bevel);
        mesh(lg.foot, place(boxGeometry(0.088, 0.042, 0.22), 0, -DIM.foot * 0.45, 0.055), M.shirt);
      }
    },
  },
  {
    id: 'samuraiV1.back',
    slot: 'back',
    set: 'samuraiV1',
    name: 'Samurai V1 Split Tails & Hip Saya',
    unlockHint: 'Available in Armory & Testing Grounds',
    build(ctx) {
      const { pelvis, M, DIM, mesh } = ctx;
      // Curving dark lacquered Katana Saya (scabbard) hung smoothly along left hip
      const scabbard = mergeGeometries([
        sub(place(boxGeometry(0.026, 0.036, 1.06), 0.165, DIM.coatY - 0.12, -0.05, 0.28, 0.14, 0), 0),
        sub(place(boxGeometry(0.032, 0.042, 0.06), 0.165, DIM.coatY + 0.02, 0.38, 0.28, 0.14, 0), 1),
      ]);
      mesh(pelvis, scabbard, M.shirt);
      // Two independent long rear coat tails with staggered spring phase & wind wave fluttering
      return {
        streamers: [
          hangSheet(ctx, pelvis, {
            at: [0.068, DIM.coatY + 0.02, -0.14], ry: Math.PI - 0.18,
            w: [0.16, 0.22, 0.28], len: [0.32, 0.36], out: 0.18, wrap: 0.16,
            lag: 0.86, max: 1.55, mid: [0.5, 0.5], irr: 0.62, foldUp: 1.25,
            hemFrom: 0.82, fadeFrom: [0.55], floor: true,
            cloth: { u: -0.16, turn: -0.12, dd: 0.22 }, seed: 951,
          }, { face: M.coat, back: M.lining, fade: M.facing, hem: M.hem }),
          hangSheet(ctx, pelvis, {
            at: [-0.068, DIM.coatY + 0.02, -0.14], ry: Math.PI + 0.18,
            w: [0.16, 0.22, 0.28], len: [0.32, 0.36], out: 0.18, wrap: 0.16,
            lag: 0.90, max: 1.55, mid: [0.5, 0.5], irr: 0.62, foldUp: 1.25,
            hemFrom: 0.82, fadeFrom: [0.55], floor: true, follow: 0, phi: 0.35, lagF: 6.5,
            cloth: { u: 0.16, turn: 0.12, dd: 0.22 }, seed: 952,
          }, { face: M.coat, back: M.lining, fade: M.facing, hem: M.hem }),
        ],
      };
    },
  },
  {
    id: KATANA_V1_WEAPON_ID,
    slot: 'weapon',
    name: 'Katana V1',
    dims: KATANA_V1_DIMS,
    weapon: KATANA_V1_WEAPON,
    unlockHint: 'Available in Armory & Testing Grounds',
    build: buildKatanaV1Weapon,
  },
]);

export const SAMURAI_V1_LOADOUT = Object.freeze({
  head: 'samuraiV1.head',
  chest: 'samuraiV1.robe',
  shoulders: 'samuraiV1.shoulders',
  arms: 'samuraiV1.sleeves',
  waist: 'samuraiV1.waist',
  legs: 'samuraiV1.legs',
  back: 'samuraiV1.back',
  weapon: KATANA_V1_WEAPON_ID,
});

export const SAMURAI_V1_LOOKS = Object.freeze({
  [SAMURAI_V1_COSTUME_ID]: Object.freeze({
    id: SAMURAI_V1_COSTUME_ID,
    name: 'Samurai V1',
    loadout: SAMURAI_V1_LOADOUT,
    tint: SAMURAI_V1_TINT,
    cloth: true,
    setId: SAMURAI_V1_COSTUME_ID,
    requiresWeapon: KATANA_V1_WEAPON_ID,
  }),
});
