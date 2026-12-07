import { ellipsoidGeometry, limbGeometry } from '../../../render/glyphGeometry.js';
import {
  boxGeometry, kiteGeometry, starGeometry, ring, spike, place,
  mergeGeometries, sub, gridGeometry, tatterStrip,
} from '../heroGeo.js';
import { SWORD_DIMS, swordHilt } from './wanderer.js';
import { bladeGeometry } from './moonblade.js';

// Expanded Weapon Arsenal (`arsenal.*`):
// Builds 9 distinct weapon silhouettes + optional offhand blades/orbs while defining each weapon's
// gameplay stats, status effects (Poison DoT / Blood Lifesteal), ranged battlemage caster spells
// (Wand / Staff), and ASCII flame & trail palettes cleanly as data.

const lerp = (a, b, t) => a + (b - a) * t;

/** Shared flame + trail palette builder for Elemental / Arcane / Blood weapons. */
function makeWeaponPalette({ bladeFill, bladeInk, tipFill, tipInk, rimInk, emissive, flamePal, trailPal, gemFill, gemInk, gemEmissive }) {
  return Object.freeze({
    bladeFill,
    bladeInk,
    tipFill,
    tipInk,
    rimInk,
    emissive,
    flamePal,
    trailPal,
    gemFill: gemFill ?? null,
    gemInk: gemInk ?? null,
    gemEmissive: gemEmissive ?? null,
  });
}

// ---------------------------------------------------------------- Color Palettes
export const ARSENAL_PALETTES = Object.freeze({
  poison: makeWeaponPalette({
    bladeFill: [0.08, 0.34, 0.12],
    bladeInk: [0.32, 1.05, 0.42],
    tipFill: [0.24, 0.72, 0.3],
    tipInk: [0.55, 1.35, 0.55],
    rimInk: [0.45, 1.3, 0.5, 1.65],
    emissive: [0.25, 1.45, 0.45],
    gemFill: [0.06, 0.48, 0.14],
    gemInk: [0.35, 1.35, 0.4],
    gemEmissive: [0.4, 2.0, 0.5],
    flamePal: {
      cool: [0.04, 0.55, 0.12],
      body: [0.18, 1.35, 0.32],
      hot: [0.75, 2.0, 0.7],
      alpha: [0.6, 0.92],
    },
    trailPal: {
      core: [0.55, 2.1, 0.65],
      veil: [0.16, 1.05, 0.25],
      end: [0.04, 0.42, 0.08],
    },
  }),
  blood: makeWeaponPalette({
    bladeFill: [0.24, 0.04, 0.05],
    bladeInk: [1.1, 0.2, 0.18],
    tipFill: [0.55, 0.1, 0.1],
    tipInk: [1.45, 0.36, 0.28],
    rimInk: [1.35, 0.28, 0.22, 1.75],
    emissive: [1.45, 0.18, 0.16],
    gemFill: [0.45, 0.03, 0.05],
    gemInk: [1.4, 0.15, 0.18],
    gemEmissive: [2.2, 0.22, 0.22],
    flamePal: {
      cool: [0.58, 0.04, 0.04],
      body: [1.55, 0.18, 0.14],
      hot: [2.25, 0.65, 0.42],
      alpha: [0.62, 0.94],
    },
    trailPal: {
      core: [2.25, 0.45, 0.35],
      veil: [1.15, 0.12, 0.12],
      end: [0.42, 0.02, 0.04],
    },
  }),
  wand: makeWeaponPalette({
    bladeFill: [0.18, 0.28, 0.65],
    bladeInk: [0.62, 0.9, 1.55],
    tipFill: [0.45, 0.65, 1.05],
    tipInk: [0.95, 1.25, 1.85],
    rimInk: [0.75, 1.05, 1.7, 1.75],
    emissive: [0.65, 1.1, 2.4],
    gemFill: [0.25, 0.14, 0.8],
    gemInk: [0.85, 0.65, 1.75],
    gemEmissive: [1.2, 0.8, 2.6],
    flamePal: {
      cool: [0.24, 0.42, 1.15],
      body: [0.68, 0.95, 2.15],
      hot: [1.45, 1.75, 2.6],
      alpha: [0.6, 0.92],
    },
    trailPal: {
      core: [1.25, 1.7, 2.85],
      veil: [0.45, 0.62, 1.85],
      end: [0.2, 0.12, 0.8],
    },
  }),
  staff: makeWeaponPalette({
    bladeFill: [0.28, 0.16, 0.55],
    bladeInk: [1.05, 0.72, 1.55],
    tipFill: [0.65, 0.46, 0.95],
    tipInk: [1.55, 1.12, 1.8],
    rimInk: [1.35, 0.88, 1.65, 1.8],
    emissive: [1.25, 0.65, 2.3],
    gemFill: [0.5, 0.22, 0.06],
    gemInk: [1.65, 1.15, 0.35],
    gemEmissive: [2.4, 1.5, 0.4],
    flamePal: {
      cool: [0.55, 0.22, 1.05],
      body: [1.35, 0.78, 1.95],
      hot: [2.25, 1.65, 0.95],
      alpha: [0.62, 0.94],
    },
    trailPal: {
      core: [2.1, 1.45, 1.2],
      veil: [0.95, 0.45, 1.65],
      end: [0.32, 0.08, 0.72],
    },
  }),
  odachi: makeWeaponPalette({
    bladeFill: [0.3, 0.36, 0.45],
    bladeInk: [0.95, 1.05, 1.25],
    tipFill: [0.78, 0.88, 1.05],
    tipInk: [1.35, 1.45, 1.65],
    rimInk: [1.15, 1.25, 1.45, 1.7],
    emissive: [0.85, 1.1, 1.4],
    flamePal: {
      cool: [0.35, 0.55, 0.78],
      body: [0.9, 1.25, 1.65],
      hot: [1.85, 2.15, 2.45],
      alpha: [0.55, 0.88],
    },
    trailPal: {
      core: [2.05, 2.3, 2.75],
      veil: [0.62, 0.88, 1.45],
      end: [0.18, 0.28, 0.65],
    },
  }),
  daggers: makeWeaponPalette({
    bladeFill: [0.16, 0.14, 0.28],
    bladeInk: [0.65, 0.52, 1.2],
    tipFill: [0.46, 0.42, 0.86],
    tipInk: [1.05, 0.85, 1.6],
    rimInk: [0.95, 0.75, 1.55, 1.65],
    emissive: [0.55, 0.35, 1.5],
    flamePal: {
      cool: [0.28, 0.14, 0.75],
      body: [0.75, 0.42, 1.65],
      hot: [1.45, 1.05, 2.35],
      alpha: [0.55, 0.86],
    },
    trailPal: {
      core: [1.45, 0.95, 2.4],
      veil: [0.55, 0.28, 1.25],
      end: [0.18, 0.08, 0.52],
    },
  }),
  greatsword: makeWeaponPalette({
    bladeFill: [0.22, 0.24, 0.34],
    bladeInk: [0.85, 0.92, 1.15],
    tipFill: [0.72, 0.65, 0.85],
    tipInk: [1.35, 1.15, 0.92],
    rimInk: [1.35, 1.05, 0.68, 1.85],
    emissive: [1.15, 0.85, 0.42],
    flamePal: {
      cool: [0.55, 0.24, 0.06],
      body: [1.25, 0.72, 0.18],
      hot: [1.95, 1.45, 0.65],
      alpha: [0.58, 0.9],
    },
    trailPal: {
      core: [2.25, 1.55, 0.65],
      veil: [1.25, 0.68, 0.18],
      end: [0.42, 0.16, 0.04],
    },
  }),
  swordDagger: makeWeaponPalette({
    bladeFill: [0.22, 0.28, 0.40],
    bladeInk: [0.82, 1.02, 1.38],
    tipFill: [0.64, 0.82, 1.12],
    tipInk: [1.25, 1.45, 1.75],
    rimInk: [1.05, 1.35, 1.75, 1.7],
    emissive: [0.45, 0.95, 1.55],
    flamePal: null,
    trailPal: {
      core: [1.65, 2.25, 2.85],
      veil: [0.55, 1.05, 1.85],
      end: [0.16, 0.38, 0.88],
    },
  }),
  spear: makeWeaponPalette({
    bladeFill: [0.16, 0.26, 0.46],
    bladeInk: [0.65, 1.05, 1.55],
    tipFill: [0.55, 0.85, 1.25],
    tipInk: [1.15, 1.55, 1.95],
    rimInk: [0.85, 1.35, 1.85, 1.75],
    emissive: [0.55, 1.15, 2.05],
    flamePal: {
      cool: [0.18, 0.48, 0.95],
      body: [0.55, 1.15, 1.95],
      hot: [1.35, 1.85, 2.55],
      alpha: [0.56, 0.88],
    },
    trailPal: {
      core: [1.15, 1.85, 2.75],
      veil: [0.42, 0.88, 1.85],
      end: [0.12, 0.28, 0.82],
    },
  }),
});

// ---------------------------------------------------------------- Shared Builders
function buildWrapGrip(sword, M, mesh, zBack, zFront, radius = 0.016, bands = 7) {
  const len = (zFront - zBack) / Math.max(1, bands);
  const parts = [];
  for (let i = 0; i < bands; i++) {
    const r0 = lerp(radius, radius + 0.0015, i / bands);
    const r1 = lerp(radius, radius + 0.0015, (i + 1) / bands);
    parts.push(sub(limbGeometry({ length: len, r0, r1, radial: 6, rings: 1, capSegs: 1 }).translate(0, 0, zBack + i * len), i & 1));
  }
  mesh(sword, mergeGeometries(parts), M.leather);
}

/** Build a parrying / throwing dagger oriented cleanly along left wrist frame. */
function buildOffhandDagger({ arms, M, mesh }, { length = 0.46, width = 0.028 } = {}) {
  const w = arms.L.wrist;
  const g0 = -0.05;
  // Held along -Y / +Z of left wrist so both blades frame naturally in idle & combat
  const hilt = [
    place(limbGeometry({ length: 0.12, r0: 0.012, r1: 0.013, radial: 6, rings: 1, capSegs: 1 }), 0, -0.04, -0.04, Math.PI * 0.42, 0, 0),
    place(boxGeometry(0.088, 0.012, 0.016), 0, -0.045, 0.045, -0.08, 0, 0),
    place(kiteGeometry(0.015, 0.011, 0.028, { zNeg: 1.4 }), 0, -0.036, -0.075, -0.2, 0, 0),
  ];
  const core = [];
  const edge = [];
  const bladeSpec = {
    profile: [[0.06, width * 0.85], [0.12, width], [length * 0.72, width * 0.6], [length, 0]],
    notches: [[length * 0.35, -1], [length * 0.52, 1]],
    notch: { depth: 0.007, lead: 0.005, len: 0.018 },
    ridge: 0.009,
    core: 0.58,
  };
  const dDims = { forte: 0.09, drawnTip: length };
  const B = bladeGeometry(bladeSpec, dDims);
  const rotM = -Math.PI * 0.16;
  for (const geo of [B.forte]) hilt.push(place(geo, -0.02, g0, 0.04, rotM, -0.16, 0));
  core.push(place(B.core, -0.02, g0, 0.04, rotM, -0.16, 0));
  edge.push(place(B.edge, -0.02, g0, 0.04, rotM, -0.16, 0));
  mesh(w, mergeGeometries(hilt), M.armor);
  mesh(w, mergeGeometries(core), M.blade);
  mesh(w, mergeGeometries(edge), M.bladeTip);
  mesh(w, starGeometry(0.015, 0.022, 0.006, 0.016, 0.004), M.gem, -0.015, g0, 0.055);
}

/** Parametric curved katana / odachi blade along +Z. */
function buildCurvedBladeGeo(dims, { curve = 0.048, width = 0.026, th = 0.009 } = {}) {
  const forteZ = dims.forte, tip = dims.drawnTip;
  const cols = 2, rows = 14;
  const ptCore = (s, t, o, side) => {
    const z = lerp(forteZ, tip, t);
    const arcY = curve * t * t;
    const hw = width * (1 - 0.82 * Math.pow(t, 2.2));
    const coreW = hw * 0.55;
    const x = side * lerp(0, coreW, s);
    const y = arcY + (1 - Math.abs(x) / Math.max(1e-4, hw)) * th * (1 - 0.6 * t);
    o[0] = x; o[1] = y; o[2] = z; o[3] = x; o[4] = z;
  };
  const ptEdge = (s, t, o, side) => {
    const z = lerp(forteZ, tip, t);
    const arcY = curve * t * t;
    const hw = width * (1 - 0.82 * Math.pow(t, 2.2));
    const coreW = hw * 0.55;
    const x = side * lerp(coreW, hw, s);
    const y = arcY + (1 - Math.abs(x) / Math.max(1e-4, hw)) * th * (1 - 0.6 * t);
    o[0] = x; o[1] = y; o[2] = z; o[3] = x; o[4] = z;
  };
  const cores = [], edges = [];
  for (const side of [-1, 1]) {
    cores.push(sub(gridGeometry(cols, rows, (s, t, o) => ptCore(s, t, o, side), side > 0), side < 0 ? 0 : 1));
    edges.push(sub(gridGeometry(cols, rows, (s, t, o) => ptEdge(s, t, o, side), side > 0), side < 0 ? 1 : 0));
  }
  return { core: mergeGeometries(cores), edge: mergeGeometries(edges) };
}

/** Build standard sword/dagger/greatsword from profile descriptor + optional offhand weapon. */
function buildProfileWeapon(ctx, cfg) {
  const { sword, M, mesh, joint } = ctx;
  const D = cfg.dims;
  const B = bladeGeometry(cfg.blade, D);
  mesh(sword, B.forte, M.armor);
  mesh(sword, B.core, M.blade);
  mesh(sword, B.edge, M.bladeTip);
  // Sculpted fuller groove & spine rivets along blade flat
  const bSpan = Math.max(0.2, D.drawnTip - D.forte - 0.14);
  const fuller = sub(boxGeometry(0.008, 0.015, bSpan * 0.72, 0, 0, D.forte + bSpan * 0.42), 1);
  mesh(sword, fuller, M.trim);
  buildWrapGrip(sword, M, mesh, -D.gripBack, D.guard - 0.01, cfg.gripRadius ?? 0.016, cfg.gripBands ?? 7);

  const H = swordHilt(D, { swept: cfg.swept !== false, gem: D.gem, rim: true, ring: !!cfg.pommelRing });
  H.trim.push(
    ring(0.021, 0.021, 0.008, 10).rotateX(Math.PI / 2).translate(0, 0, D.guard - 0.012),
    ring(0.018, 0.018, 0.007, 10).rotateY(Math.PI / 2).translate(0, 0, -D.gripBack - 0.028)
  );
  if (cfg.extraArmor) H.armor.push(...cfg.extraArmor(D));
  if (cfg.extraTrim) H.trim.push(...cfg.extraTrim(D));
  mesh(sword, mergeGeometries(H.armor), M.armor);
  mesh(sword, mergeGeometries(H.trim), M.trim);
  mesh(sword, starGeometry(0.022 * (cfg.gemScale ?? 1), 0.032 * (cfg.gemScale ?? 1), 0.008, 0.028, 0.005), M.gem, 0, 0, D.gem);
  const gem = joint(sword, 0, 0, D.gem);

  if (cfg.offhand) buildOffhandDagger(ctx, cfg.offhand);
  const streamers = [];
  if (cfg.ribbon) {
    const knot = joint(sword, 0, 0, -D.gripBack - 0.08);
    mesh(knot, ellipsoidGeometry(0.01, 0.01, 0.01, { widthSegs: 6, heightSegs: 4 }), M.gem);
    const s0 = joint(knot);
    mesh(s0, sub(tatterStrip(0.18, 0.042, { tip: false, curl: 0.06, seed: 811 }), 0), M.hem);
    const s1 = joint(s0, 0, -0.18, 0);
    mesh(s1, sub(tatterStrip(0.22, 0.028, { fork: true, curl: 0.14, seed: 812 }), 1), M.hem);
    streamers.push({ segs: [s0, s1], len: [0.18, 0.22], out: 0.05, lag: 0.72, max: 2.3, weapon: true });
  }
  return { gem, streamers };
}

function buildSpear({ sword, M, mesh, joint }, dims) {
  const shaft = [
    sub(limbGeometry({ length: 1.54, r0: 0.015, r1: 0.017, radial: 8, rings: 2, capSegs: 1 }).translate(0, 0, -0.58), 0),
    kiteGeometry(0.016, 0.012, 0.045, { zNeg: 1.3 }).translate(0, 0, -0.60),
  ];
  const collar = [
    ring(0.026, 0.026, 0.014, 10).rotateX(Math.PI / 2).translate(0, 0, dims.forte - 0.03),
    spike(0.12, 0.012, [0.022, 0, dims.forte - 0.02], [0.7, 0, 0.7], [0, 1, 0], 0.3, 4),
    spike(0.12, 0.012, [-0.022, 0, dims.forte - 0.02], [-0.7, 0, 0.7], [0, 1, 0], 0.3, 4),
  ];
  const spearSpec = {
    profile: [[dims.forte - 0.05, 0.026], [dims.forte, 0.054], [dims.forte + 0.12, 0.04], [dims.drawnTip - 0.08, 0.018], [dims.drawnTip, 0]],
    notches: [],
    notch: { depth: 0, lead: 0.005, len: 0.01 },
    ridge: 0.014,
    core: 0.56,
  };
  const B = bladeGeometry(spearSpec, dims);
  mesh(sword, mergeGeometries([...shaft, B.forte]), M.armor);
  mesh(sword, mergeGeometries(collar), M.trim);
  mesh(sword, B.core, M.blade);
  mesh(sword, B.edge, M.bladeTip);
  mesh(sword, starGeometry(0.018, 0.028, 0.007, 0.024, 0.005), M.gem, 0, 0, dims.gem);
  return { gem: joint(sword, 0, 0, dims.gem) };
}

function buildKatana({ sword, M, mesh, joint }, dims) {
  buildWrapGrip(sword, M, mesh, -dims.gripBack - 0.06, dims.guard - 0.01, 0.015, 9);
  const tsuba = [
    ring(0.05, 0.05, 0.007, 16).rotateX(Math.PI / 2).translate(0, 0, dims.guard),
    kiteGeometry(0.02, 0.015, 0.028, { zNeg: 1.1 }).translate(0, 0, -dims.gripBack - 0.08),
  ];
  const trim = [
    ring(0.044, 0.044, 0.004, 14).rotateX(Math.PI / 2).translate(0, 0, dims.guard + 0.004),
    ring(0.019, 0.019, 0.01, 10).rotateX(Math.PI / 2).translate(0, 0, dims.guard + 0.014),
    ring(0.017, 0.017, 0.009, 10).rotateX(Math.PI / 2).translate(0, 0, -dims.gripBack - 0.055),
    boxGeometry(0.012, 0.006, 0.018, 0, 0.016, -0.02),
    boxGeometry(0.012, 0.006, 0.018, 0, -0.016, -0.10),
  ];
  const K = buildCurvedBladeGeo(dims, { curve: 0.048, width: 0.026, th: 0.009 });
  mesh(sword, mergeGeometries(tsuba), M.armor);
  mesh(sword, mergeGeometries(trim), M.trim);
  mesh(sword, K.core, M.blade);
  mesh(sword, K.edge, M.bladeTip);
  mesh(sword, starGeometry(0.016, 0.022, 0.006, 0.018, 0.004), M.gem, 0, 0, dims.gem);
  const s0 = joint(sword, 0, 0, -dims.gripBack - 0.09);
  mesh(s0, sub(tatterStrip(0.24, 0.032, { fork: true, curl: 0.14, seed: 841 }), 1), M.hem);
  return {
    gem: joint(sword, 0, 0, dims.gem),
    streamers: [{ segs: [s0, joint(s0, 0, -0.24, 0)], len: [0.24, 0.04], out: 0.06, lag: 0.8, max: 2.4, weapon: true }],
  };
}

function buildWand({ sword, arms, M, mesh, joint }, dims) {
  // Conduit shaft & faceted star-crystal wand in right hand + floating Focusing Orb beside left wrist
  const shaft = [
    sub(limbGeometry({ length: 0.56, r0: 0.013, r1: 0.008, radial: 8, rings: 2, capSegs: 1 }).translate(0, 0, -0.09), 0),
    kiteGeometry(0.016, 0.016, 0.036, { zNeg: 1.4 }).translate(0, 0, -0.11),
  ];
  const crown = [
    ring(0.028, 0.028, 0.006, 12).rotateX(Math.PI / 2).translate(0, 0, dims.drawnTip - 0.14),
    ring(0.036, 0.036, 0.006, 12).rotateZ(Math.PI / 4).translate(0, 0, dims.drawnTip - 0.08),
    spike(0.09, 0.01, [0.024, 0, dims.drawnTip - 0.12], [0.22, 0, 1], [0, 1, 0], 0.15, 4),
    spike(0.09, 0.01, [-0.024, 0, dims.drawnTip - 0.12], [-0.22, 0, 1], [0, 1, 0], 0.15, 4),
  ];
  mesh(sword, mergeGeometries(shaft), M.armor);
  mesh(sword, mergeGeometries(crown), M.trim);
  mesh(sword, starGeometry(0.026, 0.05, 0.011, 0.03, 0.008), M.bladeTip, 0, 0, dims.drawnTip - 0.04);
  mesh(sword, starGeometry(0.018, 0.034, 0.008, 0.026, 0.006), M.gem, 0, 0, dims.gem);

  // Orbiting arcane focus crystal held beside left hand
  const w = arms.L.wrist;
  mesh(w, ring(0.056, 0.056, 0.005, 14).translate(0.04, -0.03, 0.07), M.trim);
  mesh(w, starGeometry(0.024, 0.036, 0.01, 0.024, 0.006), M.gem, 0.04, -0.03, 0.07);
  return { gem: joint(sword, 0, 0, dims.gem) };
}

function buildStaff({ sword, M, mesh, joint }, dims) {
  const pole = [
    sub(limbGeometry({ length: 1.76, r0: 0.016, r1: 0.019, radial: 8, rings: 3, capSegs: 1 }).translate(0, 0, -0.68), 0),
    kiteGeometry(0.022, 0.018, 0.05, { zNeg: 1.5 }).translate(0, 0, -0.71),
  ];
  const crownZ = dims.drawnTip - 0.24;
  const prongs = [
    spike(0.28, 0.014, [0.032, 0, crownZ], [0.22, 0, 1], [0, 1, 0], 0.22, 5),
    spike(0.28, 0.014, [-0.032, 0, crownZ], [-0.22, 0, 1], [0, 1, 0], 0.22, 5),
    spike(0.22, 0.012, [0, 0.03, crownZ], [0, 0.2, 1], [1, 0, 0], 0.18, 4),
    spike(0.22, 0.012, [0, -0.03, crownZ], [0, -0.2, 1], [1, 0, 0], 0.18, 4),
    ring(0.078, 0.078, 0.007, 18).rotateX(Math.PI / 2).translate(0, 0, crownZ + 0.12),
    ring(0.054, 0.054, 0.006, 14).rotateY(Math.PI / 2).translate(0, 0, crownZ + 0.12),
  ];
  mesh(sword, mergeGeometries(pole), M.armor);
  mesh(sword, mergeGeometries(prongs), M.trim);
  mesh(sword, kiteGeometry(0.032, 0.032, 0.08, { zNeg: 1.1 }), M.bladeTip, 0, 0, crownZ + 0.15);
  mesh(sword, starGeometry(0.032, 0.05, 0.014, 0.034, 0.008), M.gem, 0, 0, dims.gem);
  const s0 = joint(sword, 0, 0, crownZ - 0.04);
  mesh(s0, sub(tatterStrip(0.22, 0.044, { tip: true, fork: true, curl: 0.12, seed: 822 }), 0), M.hem);
  return {
    gem: joint(sword, 0, 0, dims.gem),
    streamers: [{ segs: [s0, joint(s0, 0, -0.22, 0)], len: [0.22, 0.05], out: 0.08, lag: 0.7, max: 2.2, weapon: true }],
  };
}

// ---------------------------------------------------------------- Arsenal Catalog & Dims
const dimsWith = (o) => Object.freeze({ ...SWORD_DIMS, ...o });

export const ARSENAL_WEAPONS = Object.freeze({
  swordDagger: {
    id: 'arsenal.swordDagger',
    param: 'sword-dagger',
    slot: 'weapon',
    name: 'Paired Sword & Dagger',
    summary: '1.12x Speed · +20 Parry Posture · Offhand Blade',
    unlockHint: 'Earn Rank A on Cinderwood or Ashfall',
    dims: dimsWith({ drawnTip: 0.90, steelTip: 1.0, bladeTip: 1.44 }),
    weapon: {
      category: 'dual',
      style: 'swordDagger',
      offhandStrike: true,
      speedMult: 1.12,
      dmgMult: 0.96,
      poiseMult: 1.08,
      parryPostureBonus: 20,
      parrySpiritBonus: 8,
      spiritMult: 1.12,
      palette: ARSENAL_PALETTES.swordDagger,
      summary: '1.12x Spd · +20 Parry Posture',
    },
    cfg: {
      blade: {
        profile: [[0.11, 0.032], [0.135, 0.052], [0.2, 0.04], [0.76, 0.031], [0.90, 0]],
        notches: [[0.32, -1], [0.46, 1]],
        notch: { depth: 0.009, lead: 0.006, len: 0.02 },
        ridge: 0.011,
        core: 0.64,
      },
      offhand: { length: 0.48, width: 0.028 },
    },
  },
  twinDaggers: {
    id: 'arsenal.twinDaggers',
    param: 'daggers',
    slot: 'weapon',
    name: 'Shadow Twin Daggers',
    summary: '1.32x Speed · +25% Spirit · Crit Assassin',
    unlockHint: 'Clear Foxfire Terrace or Windless Grove',
    dims: dimsWith({ forte: 0.14, drawnTip: 0.56, steelTip: 0.68, bladeTip: 1.12 }),
    weapon: {
      category: 'dagger',
      style: 'twinDaggers',
      offhandStrike: true,
      speedMult: 1.32,
      dmgMult: 0.80,
      poiseMult: 0.85,
      critMultBonus: 0.18,
      spiritMult: 1.25,
      parrySpiritBonus: 6,
      palette: ARSENAL_PALETTES.daggers,
      summary: '1.32x Spd · +18% Crit · +25% SP',
    },
    cfg: {
      gripBands: 5,
      gemScale: 0.78,
      blade: {
        profile: [[0.1, 0.028], [0.14, 0.04], [0.42, 0.024], [0.56, 0]],
        notches: [[0.24, -1], [0.34, 1]],
        notch: { depth: 0.008, lead: 0.005, len: 0.016 },
        ridge: 0.01,
        core: 0.56,
      },
      offhand: { length: 0.46, width: 0.027 },
    },
  },
  poisonSword: {
    id: 'arsenal.poisonSword',
    param: 'poison',
    slot: 'weapon',
    name: 'Venomfang (Poison Sword)',
    summary: 'Inflicts 3-Stack Venom DoT (Toxic Glyphs)',
    unlockHint: 'Clear Windless Grove or Foxfire Terrace',
    dims: dimsWith({ drawnTip: 0.96, steelTip: 1.07, bladeTip: 1.54 }),
    weapon: {
      category: 'sword',
      style: 'poison',
      speedMult: 1.03,
      dmgMult: 0.92,
      poiseMult: 1.0,
      poison: { stacksPerHit: 1, maxStacks: 3, dur: 5.5, tickRate: 0.5, baseTick: 6, perStack: 4 },
      palette: ARSENAL_PALETTES.poison,
      summary: 'Poison DoT (3 Stacks) · Emerald',
    },
    cfg: {
      pommelRing: true,
      blade: {
        profile: [[0.11, 0.032], [0.135, 0.056], [0.22, 0.044], [0.68, 0.038], [0.85, 0.024], [0.96, 0]],
        notches: [[0.28, -1], [0.36, 1], [0.48, -1], [0.58, 1], [0.7, -1]],
        notch: { depth: 0.013, lead: 0.008, len: 0.026 },
        ridge: 0.012,
        core: 0.6,
      },
    },
  },
  bloodSucker: {
    id: 'arsenal.bloodSucker',
    param: 'blood',
    slot: 'weapon',
    name: 'Crimson Leech (Blood Sword)',
    summary: 'Drains 22% Hit Damage as HP · Crimson Drain',
    unlockHint: 'Clear Ashfall Courtyard or Obsidian Throne',
    dims: dimsWith({ drawnTip: 0.98, steelTip: 1.09, bladeTip: 1.56 }),
    weapon: {
      category: 'sword',
      style: 'blood',
      speedMult: 1.04,
      dmgMult: 0.96,
      poiseMult: 1.06,
      lifesteal: { ratio: 0.22, min: 4, max: 28, killBonus: 10 },
      wave: { damage: 26, poise: 20, speed: 18, range: 13, color: [1.65, 0.20, 0.25], glyph: '=', splash: 0.65, lifesteal: 0.22 },
      palette: ARSENAL_PALETTES.blood,
      summary: 'Lifesteal 22% HP · Bloodflame Wave',
    },
    cfg: {
      pommelRing: true,
      blade: {
        profile: [[0.11, 0.036], [0.14, 0.062], [0.22, 0.05], [0.74, 0.04], [0.88, 0.024], [0.98, 0]],
        notches: [[0.3, -1], [0.4, 1], [0.52, -1], [0.64, 1]],
        notch: { depth: 0.014, lead: 0.008, len: 0.028 },
        ridge: 0.013,
        core: 0.62,
      },
    },
  },
  greatsword: {
    id: 'arsenal.greatsword',
    param: 'greatsword',
    slot: 'weapon',
    name: 'Colossus Greatsword',
    summary: '1.38x Damage · 1.55x Posture · Heavy Crush',
    unlockHint: 'Clear Obsidian Throne or Starless Lord',
    dims: dimsWith({ forte: 0.24, drawnTip: 1.24, steelTip: 1.36, bladeTip: 1.85 }),
    weapon: {
      category: 'greatsword',
      style: 'greatsword',
      speedMult: 0.78,
      dmgMult: 1.38,
      poiseMult: 1.55,
      guardCrushBonus: 18,
      slamAoE: { radius: 2.9, damage: 46, poise: 40, kind: 'earthshatter', color: [1.55, 1.05, 0.45] },
      palette: ARSENAL_PALETTES.greatsword,
      summary: '1.38x Dmg · 1.55x Posture · Earthshatter',
    },
    cfg: {
      gripRadius: 0.019,
      gripBands: 9,
      gemScale: 1.22,
      blade: {
        profile: [[0.12, 0.048], [0.16, 0.088], [0.24, 0.072], [0.95, 0.058], [1.14, 0.036], [1.24, 0]],
        notches: [[0.34, -1], [0.44, 1], [0.62, -1]],
        notch: { depth: 0.012, lead: 0.007, len: 0.026 },
        ridge: 0.018,
        core: 0.66,
      },
    },
  },
  spear: {
    id: 'arsenal.spear',
    param: 'spear',
    slot: 'weapon',
    name: 'Moonpiercer Spear',
    summary: 'Longest Reach (1.98m) · +18% Thrust Damage',
    unlockHint: 'Clear Skybreak Ring or Cinderwood',
    dims: dimsWith({ forte: 0.88, gem: 0.86, drawnTip: 1.32, steelTip: 1.44, bladeTip: 1.98 }),
    weapon: {
      category: 'spear',
      style: 'spear',
      speedMult: 0.94,
      dmgMult: 1.06,
      poiseMult: 1.12,
      thrustMult: 1.18,
      wave: { damage: 30, poise: 24, speed: 22, range: 15, color: [0.55, 1.15, 1.85], glyph: '-', splash: 0.5 },
      palette: ARSENAL_PALETTES.spear,
      summary: '1.98m Reach · Moonlight Gust Heavy',
    },
    buildFn: buildSpear,
  },
  katana: {
    id: 'arsenal.katana',
    param: 'odachi',
    slot: 'weapon',
    name: 'Ashwind Odachi',
    summary: 'Curved Long-Katana · 1.06x Spd · Wind Slash Wave',
    unlockHint: 'Clear Windless Grove on Rank B or higher',
    dims: dimsWith({ drawnTip: 1.14, steelTip: 1.24, bladeTip: 1.72 }),
    weapon: {
      category: 'katana',
      style: 'odachi',
      speedMult: 1.06,
      dmgMult: 1.08,
      poiseMult: 1.1,
      parrySpiritBonus: 5,
      wave: { damage: 28, poise: 22, speed: 19, range: 14, color: [0.75, 0.95, 1.45], glyph: ')', splash: 0.65 },
      palette: ARSENAL_PALETTES.odachi,
      summary: 'Curved 1.72m Reach · Iai Wind Wave',
    },
    buildFn: buildKatana,
  },
  wand: {
    id: 'arsenal.wand',
    param: 'wand',
    slot: 'weapon',
    name: 'Starcaller Wand',
    summary: 'Battlemage · Fires Arcane Bolts & Starbursts',
    unlockHint: 'Clear Hall of Falling Script',
    dims: dimsWith({ gem: 0.50, forte: 0.42, drawnTip: 0.62, steelTip: 0.74, bladeTip: 1.18 }),
    weapon: {
      category: 'mage',
      style: 'wand',
      speedMult: 1.24,
      dmgMult: 0.82,
      poiseMult: 0.9,
      spiritMult: 1.25,
      caster: {
        kind: 'wand',
        speed: 24,
        range: 21,
        boltDmg: 24,
        boltPoise: 10,
        heavyDmg: 58,
        heavyPoise: 32,
        cleaveDmg: [66, 108],
        splash: 0.55,
        piercing: false,
        spiritBonus: 4,
        glyphs: '*+~·',
        color: [0.65, 1.45, 3.0],
        colorEnd: [0.35, 0.18, 1.4],
      },
      palette: ARSENAL_PALETTES.wand,
      summary: 'Arcane Bolts · Focusing Orb',
    },
    buildFn: buildWand,
  },
  staff: {
    id: 'arsenal.staff',
    param: 'staff',
    slot: 'weapon',
    name: 'Astral Greatstaff',
    summary: 'Battlemage · Heavy Splash Orbs & Star Salvo',
    unlockHint: 'Clear Halcyon Plaza or Veiled Crossing',
    dims: dimsWith({ gem: 1.06, forte: 0.96, drawnTip: 1.34, steelTip: 1.44, bladeTip: 1.92 }),
    weapon: {
      category: 'mage',
      style: 'staff',
      speedMult: 0.96,
      dmgMult: 1.02,
      poiseMult: 1.15,
      spiritMult: 1.35,
      caster: {
        kind: 'staff',
        speed: 20,
        range: 24,
        boltDmg: 34,
        boltPoise: 18,
        heavyDmg: 82,
        heavyPoise: 46,
        cleaveDmg: [84, 136],
        splash: 1.35,
        piercing: true,
        spiritBonus: 6,
        glyphs: 'O*@+',
        color: [1.65, 0.95, 2.8],
        colorEnd: [0.5, 0.12, 1.2],
      },
      palette: ARSENAL_PALETTES.staff,
      summary: 'Splash Astral Orbs · +35% SP',
    },
    buildFn: buildStaff,
  },
});

export const ARSENAL_ITEMS = Object.values(ARSENAL_WEAPONS).map((entry) => ({
  id: entry.id,
  slot: entry.slot,
  name: entry.name,
  set: entry.weapon.category === 'mage' ? 'Arcanist' : 'Arsenal',
  summary: entry.summary,
  unlockHint: entry.unlockHint,
  dims: entry.dims,
  weapon: Object.freeze(entry.weapon),
  build: (ctx) => (entry.buildFn ? entry.buildFn(ctx, entry.dims) : buildProfileWeapon(ctx, { ...entry.cfg, dims: entry.dims })),
}));

export const ARSENAL_PARAM = Object.freeze(
  Object.fromEntries(Object.values(ARSENAL_WEAPONS).map((e) => [e.param, e.id]))
);

import { RELIC_WEAPONS } from './arsenalRelics.js';
import { MOONBLADE_ITEMS } from './moonblade.js';
import { GRAND_WEAPON_ITEMS } from './grandWeapons.js';

/** Look up weapon metadata object for a registered weapon item id (falls back safely for defaults). */
export function getWeaponSpec(weaponId) {
  for (const w of ARSENAL_ITEMS) if (w.id === weaponId) return w;
  for (const w of MOONBLADE_ITEMS) if (w.id === weaponId) return w;
  for (const w of GRAND_WEAPON_ITEMS) if (w.id === weaponId) return w;
  return RELIC_WEAPONS[weaponId] ?? null;
}
