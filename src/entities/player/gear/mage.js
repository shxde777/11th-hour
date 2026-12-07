import { ellipsoidGeometry, limbGeometry } from '../../../render/glyphGeometry.js';
import {
  shellGeometry, bandGeometry, boxGeometry, starGeometry, kiteGeometry,
  ring, spike, place, mergeGeometries, sub, foldLines, limb, gripFist,
} from '../heroGeo.js';
import { hangSheet, panelSkirt } from './sheet.js';
import { buildFreeHand } from './hands.js';
import { buildHoodHair } from './shroud.js';

// Arcanist Mage Gear Set (`mage.*`):
// Complete 7-slot caster/battlemage armor set rendered in the hero's sculpted ASCII style.
// Includes pointed Wizard/Witch-King Hat, Runic Halo Mantle, Spellbinder Robes, Caster Sleeves
// with a floating Grimoire Tome orbiting the offhand, Starweave Skirt, Rune Boots, and Astral Cloak.

export const MAGE_TINT = Object.freeze({
  coat: Object.freeze({ fill: [0.1, 0.08, 0.24], ink: [0.55, 0.52, 0.95], farFill: 0.95 }),
  collar: Object.freeze({ fill: [0.12, 0.1, 0.28], ink: [0.6, 0.58, 1.0], farFill: 0.95 }),
  shirt: Object.freeze({ fill: [0.06, 0.05, 0.14], farFill: 0.5 }),
  facing: Object.freeze({ fill: [0.22, 0.16, 0.48], ink: [1.05, 0.85, 0.42], inkGlow: 0.22, farFill: 0.85 }),
  hem: Object.freeze({ fill: [0.42, 0.36, 0.72], ink: [0.85, 0.75, 1.15], inkGlow: 0.2, farFill: 1.2 }),
  armor: Object.freeze({ fill: [0.16, 0.14, 0.3], spec: [1.25, 22], ink: [0.72, 0.68, 1.05] }),
  trim: Object.freeze({ fill: [0.62, 0.46, 0.14], spec: [1.4, 22], ink: [1.1, 0.84, 0.32], inkGlow: 0.18 }),
  piping: Object.freeze({ fill: [0.65, 0.52, 0.2], ink: [1.1, 0.88, 0.42] }),
});

const HAT_HAIR = {
  fringe: [
    [-0.04, 0.215, 0.078, -0.35, -1, 0.42, 0.082, 0.013, 0.22],
    [0.04, 0.215, 0.078, 0.35, -1, 0.42, 0.08, 0.013, 0.22],
  ],
  sides: [
    [0.078, 0.18, 0.052, 0.18, -1, 0.12, 0.18, 0.016, 0.2],
    [0.088, 0.15, 0.015, 0.32, -0.8, -0.4, 0.14, 0.014, 0.18],
  ],
};

function buildMageHat({ head, M, mesh }) {
  buildHoodHair(head, M, mesh, HAT_HAIR);
  // Wide sculpted mage brim arching cleanly above the brow + crooked pointed crown
  const brim = shellGeometry([
    { y: 0.232, rx: 0.265, rz: 0.265, cz: -0.01, gap: 0 },
    { y: 0.244, rx: 0.132, rz: 0.138, cz: -0.008, gap: 0 },
    { y: 0.265, rx: 0.105, rz: 0.112, cz: -0.01, gap: 0 },
  ], { sub: 2, cols: 24 });
  const cone = shellGeometry([
    { y: 0.265, rx: 0.104, rz: 0.11, cz: -0.01, gap: 0 },
    { y: 0.38, rx: 0.068, rz: 0.072, cz: -0.025, gap: 0 },
    { y: 0.49, rx: 0.03, rz: 0.034, cz: -0.068, gap: 0 },
    { y: 0.56, rx: 0.007, rz: 0.008, cz: -0.11, gap: 0 },
  ], { sub: 2, cols: 16 });
  mesh(head, mergeGeometries([sub(brim, 0), sub(cone, 1)]), M.coat);
  // Gold band & front astral crest
  mesh(head, mergeGeometries([
    bandGeometry(0.11, 0.116, 0.026, 20).translate(0, 0.27, -0.01),
    starGeometry(0.024, 0.032, 0.008, 0.012, 0.004).rotateX(Math.PI / 2).translate(0, 0.275, 0.108),
  ]), M.trim);
}

function buildMagePauldrons({ pauldron, arms, M, mesh }) {
  // Sculpted shoulder collar mantle on right + twin rune shoulder guards + orbiting rings
  const domeR = shellGeometry([
    { y: -0.02, rx: 0.088, rz: 0.086, gap: 0 },
    { y: 0.03, rx: 0.102, rz: 0.098, gap: 0 },
    { y: 0.065, rx: 0.068, rz: 0.068, gap: 0 },
  ], { sub: 1, cols: 14, arc: [-Math.PI * 0.72, Math.PI * 0.15] });
  mesh(pauldron, sub(domeR, 1), M.coat);
  mesh(pauldron, mergeGeometries([
    spike(0.11, 0.018, [-0.045, 0.04, 0], [-0.8, 0.5, -0.15], [0, 1, 0], 0.2, 5),
    ring(0.082, 0.082, 0.006, 14).translate(-0.02, 0.025, 0),
  ]), M.trim);

  const domeL = shellGeometry([
    { y: -0.02, rx: 0.085, rz: 0.084, gap: 0 },
    { y: 0.03, rx: 0.098, rz: 0.095, gap: 0 },
    { y: 0.062, rx: 0.064, rz: 0.064, gap: 0 },
  ], { sub: 1, cols: 14, arc: [-Math.PI * 0.15, Math.PI * 0.72] });
  mesh(arms.L.upper, sub(domeL, 1), M.coat);
  mesh(arms.L.upper, ring(0.078, 0.078, 0.006, 14).translate(0.02, 0.025, 0), M.trim);
}

export const MAGE_SASH = [
  { az: 2.55, y: 0.13, w: [0.08, 0.09, 0.095], len: [0.22, 0.22], out: 0.45, wrap: 0.35, lag: 0.75, max: 2.0, inMax: [-0.05, 0.1], hemFrom: 0.65, seed: 311 },
  { az: -2.65, y: 0.125, w: [0.07, 0.08, 0.085], len: [0.2, 0.2], out: 0.42, wrap: 0.35, lag: 0.82, max: 2.0, inMax: [-0.05, 0.1], hemFrom: 0.65, seed: 317 },
];

function buildMageRobe(ctx) {
  const { spine, chest, M, BODY, REST, mesh } = ctx;
  const ySp = (h) => h - REST.spine, yCh = (h) => h - REST.chest;
  const SHELL = BODY.shell, top = SHELL[SHELL.length - 1];
  const rings = [...SHELL, { y: top.y + 0.022, rx: 0.064, rz: 0.062 }].map((r) => ({ ...r, rx: r.rx + 0.01, rz: r.rz + 0.01, gap: (r.gap ?? 0) * 0.45, y: ySp(r.y) }));
  mesh(spine, foldLines(shellGeometry(rings, { sub: 3, cols: 26 }), (x, y, z) => (z > 0 ? 0.5 + 8 * (x + (ySp(1.48) - y) * 0.35) : 0)), M.coat);

  // High Spellbinder collar + arcane chest sigil & waist rune sash
  const colRings = [
    { y: yCh(1.47), rx: 0.118, rz: 0.106, cz: -0.006, gap: 0.065 },
    { y: yCh(1.56), rx: 0.145, rz: 0.126, cz: -0.016, gap: 0.08 },
    { y: yCh(1.62), rx: 0.165, rz: 0.136, cz: -0.024, gap: 0.092 },
  ];
  mesh(chest, sub(shellGeometry(colRings, { sub: 2, cols: 20 }), 1), M.collar);
  mesh(chest, sub(bandGeometry(0.114, 0.102, 0.032, 20).translate(0, yCh(1.47), 0.008), 0), M.facing);
  mesh(chest, starGeometry(0.03, 0.04, 0.01, 0.014, 0.004).rotateX(Math.PI / 2).translate(0, yCh(1.37), 0.128), M.gem);

  const W = SHELL[1];
  mesh(spine, bandGeometry(W.rx + 0.024, W.rz + 0.024, 0.075, 28), M.facing, 0, ySp(1.19), W.cz ?? 0);
  mesh(spine, ring(0.022, 0.022, 0.008, 12).rotateX(Math.PI / 2), M.trim, 0, ySp(1.19), W.rz + 0.03);
  if (ctx.cinemaFidelity) {
    // Phase 3 suspended astrolabe hip potion orb & scroll clasp (Arcane Mage Robe Ensemble)
    mesh(spine, ring(0.024, 0.024, 0.007, 14), M.trim, -W.rx - 0.032, ySp(1.13), 0.04);
    mesh(spine, ellipsoidGeometry(0.022, 0.026, 0.022, { widthSegs: 10, heightSegs: 6 }).translate(-W.rx - 0.032, ySp(1.10), 0.04), M.gem);
    mesh(chest, ring(0.068, 0.068, 0.008, 20).rotateX(Math.PI / 2).translate(0, yCh(1.37), 0.124), M.trim);
  }

  const mats = { face: M.facing, back: M.lining, hem: M.hem };
  return {
    streamers: MAGE_SASH.map((d) => {
      const x = Math.sin(d.az) * (W.rx + 0.028);
      const z = Math.cos(d.az) * (W.rz + 0.028) + (W.cz ?? 0);
      return hangSheet(ctx, spine, { ...d, at: [x, d.y, z], ry: d.az }, mats);
    }),
  };
}

function buildMageArms(ctx) {
  const { arms, sword, M, DIM, BODY, mesh } = ctx;
  const [ua0, ua1] = BODY.upperArm, [fa0, fa1] = BODY.foreArm, HK = BODY.hand;
  const F = gripFist(HK);
  mesh(sword, mergeGeometries([F.fingers, F.thumb, F.ridge]), M.skin);

  for (const s of [-1, 1]) {
    const isR = s < 0;
    const { upper, fore } = arms[isR ? 'R' : 'L'];
    mesh(upper, mergeGeometries([
      sub(limb({ length: DIM.upperArm, r0: ua0 + 0.006, r1: ua1 + 0.01, radial: 10 }), 1),
      sub(ellipsoidGeometry(...BODY.deltoid, { widthSegs: 10, heightSegs: 8 }).translate(s * 0.006, -0.02, 0), 0),
    ]), M.coat);
    // Flared mage bell cuff on left caster arm, tapered arcane bracer on right casting arm
    mesh(fore, mergeGeometries([
      sub(limb({ length: DIM.foreArm - 0.04, r0: fa0 + 0.01, r1: isR ? fa1 + 0.008 : fa0 + 0.028, radial: 10 }), 1),
      bandGeometry(fa1 + 0.012, fa1 + 0.012, 0.018, 14).translate(0, -DIM.foreArm + 0.05, 0),
    ]), M.facing);
    mesh(fore, ring(fa1 + 0.015, fa1 + 0.015, 0.006, 12).translate(0, -DIM.foreArm + 0.05, 0), M.trim);
  }

  // Floating Arcane Grimoire Tome orbiting gently beside left caster wrist
  const lw = arms.L.wrist;
  const cover = [
    place(boxGeometry(0.016, 0.145, 0.11), 0.11, -0.03, 0.04, 0.12, -0.35, 0.25),
    place(boxGeometry(0.016, 0.145, 0.11), 0.15, -0.03, 0.08, 0.12, 0.35, 0.25),
  ];
  const pages = [
    place(boxGeometry(0.018, 0.132, 0.096), 0.122, -0.03, 0.045, 0.12, -0.25, 0.25),
    place(boxGeometry(0.018, 0.132, 0.096), 0.142, -0.03, 0.072, 0.12, 0.25, 0.25),
  ];
  mesh(lw, mergeGeometries(cover), M.coat);
  mesh(lw, mergeGeometries(pages), M.hem);
  mesh(lw, starGeometry(0.02, 0.028, 0.008, 0.016, 0.004), M.gem, 0.13, -0.03, 0.105);

  const off = buildFreeHand(ctx);
  return { ...off };
}

export const MAGE_PANELS = [
  { az: Math.PI - 0.34, w: [0.22, 0.29, 0.37], len: [0.38, 0.44], strips: [0.18, 0.24, 0.2], fork: [0, 1, 0], out: 0.18, flare: 0.24, skew: -1.1, slant: 0.12, edge: 1, hemFrom: 0.65, breeze: 1.0, idleFlare: [0.06, 0.09] },
  { az: -Math.PI + 0.34, w: [0.22, 0.29, 0.37], len: [0.38, 0.44], strips: [0.2, 0.24, 0.18], fork: [0, 1, 0], out: 0.18, flare: 0.24, skew: 1.1, slant: 0.12, edge: -1, hemFrom: 0.65, breeze: 1.0, idleFlare: [0.06, 0.09] },
  { az: Math.PI * 0.56, w: [0.18, 0.22, 0.26], len: [0.34, 0.36], strips: [0.16, 0.2], fork: [0, 0], out: 0.22, flare: 0.26, edge: 1, hemFrom: 0.65, breeze: 1.2, idleFlare: [0.05, 0.07] },
  { az: -Math.PI * 0.56, w: [0.18, 0.22, 0.26], len: [0.34, 0.36], strips: [0.2, 0.16], fork: [0, 0], out: 0.22, flare: 0.26, edge: -1, hemFrom: 0.65, breeze: 1.2, idleFlare: [0.05, 0.07] },
];

function buildMageBoots({ pelvis, legs, M, DIM, BODY, mesh }) {
  mesh(pelvis, ellipsoidGeometry(...BODY.hips.r, { widthSegs: 12, heightSegs: 8 }).translate(...BODY.hips.c), M.pants);
  const [tr0, tr1] = BODY.thigh, [sr0, sr1] = BODY.shin;
  for (const s of ['R', 'L']) {
    const { thigh, shin, foot } = legs[s];
    mesh(thigh, sub(limb({ length: DIM.thigh, r0: tr0, r1: tr1, bulge: BODY.thigh[2], radial: 10 }), 1), M.pants);
    mesh(shin, mergeGeometries([
      sub(limb({ length: DIM.shin, r0: sr0 + 0.004, r1: sr1 + 0.005, bulge: BODY.shin[2], radial: 10 }), 1),
      bandGeometry(sr0 + 0.01, sr0 + 0.01, 0.028, 12).translate(0, -0.045, 0),
    ]), M.leather);
    mesh(shin, ring(sr0 + 0.012, sr0 + 0.012, 0.006, 12).translate(0, -0.045, 0), M.trim);
    mesh(foot, ellipsoidGeometry(...BODY.foot.r, { widthSegs: 10, heightSegs: 6 }).translate(...BODY.foot.c), M.armor);
  }
}

export const MAGE_CAPE_SHEETS = [
  { at: [-0.07, 0.23, -0.085], ry: Math.PI - 0.18, w: [0.18, 0.28, 0.36], len: [0.46, 0.48], out: 0.22, wrap: 0.24, lag: 0.68, max: 1.5, inMax: -0.04, hemFrom: 0.68, seed: 411 },
  { at: [0.07, 0.23, -0.085], ry: -Math.PI + 0.18, w: [0.18, 0.28, 0.36], len: [0.46, 0.48], out: 0.22, wrap: 0.24, lag: 0.68, max: 1.5, inMax: -0.04, hemFrom: 0.68, seed: 417 },
  { at: [0.0, 0.24, -0.105], ry: Math.PI, ribbon: true, fork: true, w: [0.06, 0.08, 0.07], len: [0.36, 0.38], out: 0.26, lag: 0.85, max: 1.7, hemFrom: 0.6, seed: 421 },
];

function buildMageCape(ctx) {
  const { chest, M } = ctx;
  const mats = { face: M.coat, back: M.lining, hem: M.hem };
  return { streamers: MAGE_CAPE_SHEETS.map((d) => hangSheet(ctx, chest, d, mats)) };
}

export const MAGE_ITEMS = [
  { id: 'mage.hat', slot: 'head', name: 'Astral Witch-King Hat', set: 'Arcanist', magePerk: true, hair: ['cap'], build: buildMageHat },
  { id: 'mage.hatShaded', slot: 'head', name: 'Astral Hat (Shaded)', set: 'Arcanist', magePerk: true, hair: ['cap'], shadowsFace: true, build: buildMageHat },
  { id: 'mage.pauldrons', slot: 'shoulders', name: 'Runic Halo Mantle', set: 'Arcanist', magePerk: true, build: buildMagePauldrons },
  { id: 'mage.robe', slot: 'chest', name: 'Spellbinder Robes', set: 'Arcanist', magePerk: true, build: buildMageRobe },
  { id: 'mage.arms', slot: 'arms', name: 'Sleeves & Grimoire Tome', set: 'Arcanist', magePerk: true, build: buildMageArms },
  { id: 'mage.skirt', slot: 'waist', name: 'Starweave Vestments', set: 'Arcanist', magePerk: true, build: (ctx) => panelSkirt(ctx, MAGE_PANELS, { seed: 55 }) },
  { id: 'mage.boots', slot: 'legs', name: 'Runeweave Boots', set: 'Arcanist', magePerk: true, build: buildMageBoots },
  { id: 'mage.cape', slot: 'back', name: 'Astral Scroll Cloak', set: 'Arcanist', magePerk: true, build: buildMageCape },
];

export const MAGE_LOADOUT = Object.freeze({
  head: 'mage.hat',
  shoulders: 'mage.pauldrons',
  chest: 'mage.robe',
  arms: 'mage.arms',
  waist: 'mage.skirt',
  legs: 'mage.boots',
  back: 'mage.cape',
  weapon: 'wanderer.sword',
});

export const MAGE_SHADED_LOADOUT = Object.freeze({ ...MAGE_LOADOUT, head: 'mage.hatShaded' });

export const MAGE_LOOKS = Object.freeze({
  arcanist: Object.freeze({ id: 'arcanist', name: 'Arcanist (Mage)', loadout: MAGE_LOADOUT, tint: MAGE_TINT }),
  'arcanist-shade': Object.freeze({ id: 'arcanist-shade', name: 'Arcanist (shaded)', loadout: MAGE_SHADED_LOADOUT, tint: MAGE_TINT, of: 'arcanist' }),
});

/** Compute Mage piece count & combat spell/spirit synergy multipliers from an equipped loadout. */
export function mageSynergy(loadout) {
  let pieces = 0;
  if (loadout) {
    for (const k of ['head', 'shoulders', 'chest', 'arms', 'waist', 'legs', 'back']) {
      if (typeof loadout[k] === 'string' && loadout[k].startsWith('mage.')) pieces++;
    }
  }
  return {
    pieces,
    spellDmgMult: 1 + pieces * 0.08,
    spiritMult: 1 + pieces * 0.12,
  };
}
