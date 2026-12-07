import { ellipsoidGeometry, limbGeometry } from '../../../render/glyphGeometry.js';
import {
  boxGeometry, kiteGeometry, starGeometry, ring, spike, wedge, strapGeometry,
  place, mergeGeometries, sub, tatterStrip, foldLines, ribbonCrease, limb,
} from '../heroGeo.js';

// Six Concept-Art Legendary Weapons (`arsenal.*`):
// 1. Abyssal Flame Greatsword (`arsenal.purpleGreatsword`) — horned bat-wing crossguard, obsidian-violet rune blade
// 2. Ethereal Reaper Scythe (`arsenal.reaperScythe`) — crescent soul scythe, orbiting void sphere & violet pennant
// 3. Emerald Moon Crescent Glaive (`arsenal.crescentGlaive`) — golden halberd spire, sweeping emerald crescent moon blade
// 4. Emerald Runecrest Double Axe (`arsenal.emeraldAxe`) — twin rune-etched emerald axe heads & central spear spike
// 5. Cosmic Hourglass Trident Staff (`arsenal.cosmicStaff`) — clockwork astrolabe gear ring, cosmic hourglass & trident
// 6. Celestial Winged Crystal Bow (`arsenal.celestialBow`) — winged gold-sapphire bow on offhand + nocked starlight arrow

const mkPalette = (bladeFill, bladeInk, tipFill, tipInk, emissive, flamePal, trailPal, gemFill = tipFill, gemInk = tipInk) => Object.freeze({
  bladeFill: Object.freeze(bladeFill),
  bladeInk: Object.freeze(bladeInk),
  tipFill: Object.freeze(tipFill),
  tipInk: Object.freeze(tipInk),
  rimInk: Object.freeze([tipInk[0], tipInk[1], tipInk[2], 1.75]),
  emissive: Object.freeze(emissive),
  flamePal: Object.freeze({
    cool: Object.freeze(flamePal[0]),
    body: Object.freeze(flamePal[1]),
    hot: Object.freeze(flamePal[2]),
    alpha: Object.freeze([0.58, 0.90]),
  }),
  trailPal: Object.freeze({
    core: Object.freeze(trailPal.core),
    veil: Object.freeze(trailPal.veil),
    end: Object.freeze(trailPal.end),
  }),
  gemFill: Object.freeze(gemFill),
  gemInk: Object.freeze(gemInk),
  gemEmissive: Object.freeze(emissive),
});

export const LEGENDARY_PALETTES = Object.freeze({
  purpleGreatsword: mkPalette(
    [0.05, 0.02, 0.10], [0.58, 0.22, 1.25],
    [0.32, 0.08, 0.65], [1.18, 0.45, 2.25],
    [1.15, 0.30, 2.45],
    [[0.48, 0.10, 0.95], [0.85, 0.32, 1.75], [1.25, 0.65, 2.20]],
    { core: [1.35, 0.45, 2.55], veil: [0.65, 0.14, 1.35], end: [0.30, 0.05, 0.68] },
    [0.52, 0.12, 1.15], [1.35, 0.55, 2.45],
  ),
  reaperScythe: mkPalette(
    [0.08, 0.03, 0.16], [0.68, 0.28, 1.35],
    [0.42, 0.14, 0.85], [1.28, 0.58, 2.35],
    [1.25, 0.38, 2.55],
    [[0.42, 0.08, 0.88], [0.78, 0.28, 1.65], [1.20, 0.62, 2.15]],
    { core: [1.42, 0.52, 2.65], veil: [0.72, 0.18, 1.45], end: [0.35, 0.06, 0.72] },
    [0.62, 0.18, 1.38], [1.45, 0.68, 2.60],
  ),
  crescentGlaive: mkPalette(
    [0.08, 0.22, 0.16], [0.35, 1.05, 0.72],
    [0.24, 0.56, 0.36], [0.62, 1.68, 0.98],
    [0.42, 1.45, 0.82],
    [[0.18, 0.62, 0.36], [0.38, 1.18, 0.68], [0.72, 1.78, 1.12]],
    { core: [0.55, 1.85, 1.02], veil: [0.24, 0.95, 0.52], end: [0.08, 0.42, 0.22] },
    [0.22, 0.95, 0.48], [0.68, 1.85, 0.92],
  ),
  emeraldAxe: mkPalette(
    [0.07, 0.12, 0.10], [0.42, 0.86, 0.62],
    [0.22, 0.64, 0.38], [0.58, 1.75, 0.92],
    [0.36, 1.45, 0.75],
    [[0.16, 0.58, 0.28], [0.36, 1.15, 0.55], [0.78, 1.82, 0.98]],
    { core: [0.52, 1.92, 0.95], veil: [0.22, 0.98, 0.46], end: [0.08, 0.45, 0.20] },
    [0.25, 1.15, 0.52], [0.72, 1.98, 1.02],
  ),
  cosmicStaff: mkPalette(
    [0.22, 0.18, 0.08], [0.95, 0.82, 0.42],
    [0.32, 0.65, 1.15], [0.72, 1.38, 2.25],
    [0.52, 1.18, 2.25],
    [[0.22, 0.58, 1.35], [0.45, 0.95, 1.88], [1.15, 1.35, 2.15]],
    { core: [0.78, 1.48, 2.45], veil: [0.32, 0.78, 1.55], end: [0.14, 0.38, 0.85] },
    [0.22, 0.75, 1.55], [0.68, 1.52, 2.55],
  ),
  celestialBow: mkPalette(
    [0.26, 0.22, 0.12], [0.95, 0.85, 0.48],
    [0.38, 0.76, 1.32], [0.85, 1.55, 2.45],
    [0.65, 1.32, 2.45],
    [[0.30, 0.75, 1.55], [0.62, 1.18, 2.05], [1.15, 1.65, 2.45]],
    { core: [0.82, 1.62, 2.55], veil: [0.38, 0.88, 1.62], end: [0.16, 0.45, 0.92] },
    [0.28, 0.82, 1.65], [0.82, 1.62, 2.65],
  ),
});

function buildStandardHandle(mesh, sword, M, { gripZ = -0.22, hiltLen = 0.30, thickness = 0.017, pommelMat = M.trim, wrapMat = M.leather } = {}) {
  mesh(sword, limbGeometry({ length: hiltLen, r0: thickness, r1: thickness * 0.9, radial: 8, rings: 2, capSegs: 1 }).translate(0, 0, gripZ), wrapMat);
  mesh(sword, place(kiteGeometry(thickness * 1.4, thickness * 1.3, 0.036, { zNeg: 1.5 }), 0, 0, gripZ - 0.02), pommelMat);
}

// ---------------- 1. Ornate Purple Flame Greatsword (`arsenal.purpleGreatsword`) ----------------
function buildPurpleGreatsword({ sword, M, DIM, mesh, joint, cinemaFidelity }) {
  buildStandardHandle(mesh, sword, M, { gripZ: -0.26, hiltLen: 0.38, thickness: 0.019, pommelMat: M.armor });
  // Swept demonic horned bat-wing crossguard + violet crystal socket
  const guard = mergeGeometries([
    sub(place(boxGeometry(0.32, 0.042, 0.068), 0, 0, 0.12), 0),
    spike(0.24, 0.022, [-0.14, 0, 0.12], [-0.72, 0.08, 0.68], [0, 1, 0], 0.25, 5, 0.48),
    spike(0.24, 0.022, [0.14, 0, 0.12], [0.72, 0.08, 0.68], [0, 1, 0], 0.25, 5, 0.48),
    spike(0.14, 0.016, [-0.12, 0, 0.10], [-0.88, -0.05, -0.45], [0, 1, 0], 0.22, 4, 0.5),
    spike(0.14, 0.016, [0.12, 0, 0.10], [0.88, -0.05, -0.45], [0, 1, 0], 0.22, 4, 0.5),
  ]);
  mesh(sword, guard, M.armor);
  mesh(sword, starGeometry(0.044, 0.056, 0.016, 0.046, 0.010).translate(0, 0, 0.12), M.gem);

  // Broad obsidian fuller blade (z = 0.16..1.58)
  mesh(sword, mergeGeometries([
    sub(place(boxGeometry(0.095, 0.026, 1.04), 0, 0, 0.68), 0),
    sub(place(kiteGeometry(0.068, 0.018, 0.46, { zNeg: 0.3 }), 0, 0, 1.24), 1),
  ]), M.blade);

  // Glowing serrated purple cutting edges & tip spire
  const edges = [];
  for (const s of [-1, 1]) {
    edges.push(sub(place(boxGeometry(0.032, 0.010, 0.96), s * 0.056, 0, 0.68), 0));
    edges.push(spike(0.095, 0.018, [s * 0.062, 0, 0.42], [s * 0.72, 0, 0.70], [0, 1, 0], 0.12, 4, 0.35));
    edges.push(spike(0.095, 0.018, [s * 0.058, 0, 0.78], [s * 0.72, 0, 0.70], [0, 1, 0], 0.12, 4, 0.35));
  }
  edges.push(spike(0.46, 0.024, [0, 0, 1.18], [0, 0, 1], [0, 1, 0], 0.0, 4, 0.42));
  mesh(sword, mergeGeometries(edges), M.bladeTip);

  // Glowing purple rune fuller segments down centerline + pommel crystal
  const runes = [
    starGeometry(0.022, 0.032, 0.008, 0.030, 0.006).translate(0, 0, -0.28),
    ...[0.38, 0.64, 0.90, 1.14].map((z) => starGeometry(0.020, 0.048, 0.008, 0.032, 0.006).translate(0, 0, z)),
  ];
  if (cinemaFidelity) {
    runes.push(starGeometry(0.016, 0.036, 0.008, 0.026, 0.005).translate(0, 0, 1.36));
    mesh(sword, ring(0.072, 0.072, 0.010, 16).translate(0, 0, 0.12), M.gem);
  }
  mesh(sword, mergeGeometries(runes), M.gem);
  return { gem: joint(sword, 0, 0, DIM.gem ?? 0.12) };
}

// ---------------- 2. Ethereal Purple Reaper Scythe (`arsenal.reaperScythe`) ----------------
function buildReaperScythe({ sword, M, mesh, joint, cinemaFidelity }) {
  // Balanced polearm shaft held near lower-mid grip (z = -0.62..1.44) so crescent head frames cleanly
  mesh(sword, limbGeometry({ length: 2.04, r0: 0.020, r1: 0.018, radial: 10, rings: 4, capSegs: 1 }).translate(0, 0, -0.62), M.armor);
  mesh(sword, place(kiteGeometry(0.028, 0.028, 0.08, { zNeg: 1.8 }), 0, 0, -0.64), M.trim);

  // Crown collar & crescent rune halo ring around floating amethyst sphere at z = 1.30
  mesh(sword, place(ring(0.110, 0.110, 0.018, 20), -0.14, 0, 1.30), M.trim);
  if (cinemaFidelity) {
    mesh(sword, place(ring(0.148, 0.148, 0.010, 24), -0.14, 0, 1.30), M.gem);
  }
  mesh(sword, ellipsoidGeometry(0.054, 0.054, 0.054, { widthSegs: 12, heightSegs: 8 }).translate(-0.14, 0, 1.30), M.gem);
  mesh(sword, place(kiteGeometry(0.026, 0.026, 0.054), -0.26, 0, 0.98, 0.2, 0, 0.15), M.gem);

  // Sweeping curved Reaper Scythe crescent blade extending toward -X (the reaping edge!)
  mesh(sword, mergeGeometries([
    sub(place(boxGeometry(0.30, 0.016, 0.12), -0.21, 0, 1.36, 0, 0.22, 0), 0),
    sub(place(boxGeometry(0.32, 0.014, 0.10), -0.42, 0, 1.18, 0, 0.72, 0), 1),
    spike(0.44, 0.042, [-0.50, 0, 1.10], [-0.45, 0, -0.89], [1, 0, 0], -0.28, 5, 0.25),
    spike(0.22, 0.022, [0.02, 0, 1.42], [0.22, 0, 0.96], [0, 1, 0], 0.10, 4, 0.45),
  ]), M.blade);
  mesh(sword, mergeGeometries([
    spike(0.42, 0.016, [-0.52, 0, 1.08], [-0.48, 0, -0.88], [1, 0, 0], -0.28, 4, 0.22),
    sub(place(boxGeometry(0.28, 0.008, 0.036), -0.30, 0, 1.24, 0, 0.45, 0), 0),
  ]), M.bladeTip);

  // Hanging torn violet banner ribbon near throat
  mesh(sword, place(foldLines(tatterStrip(0.40, 0.10, { fork: true, curl: 0.2, seed: 88 }), ribbonCrease(0.10, 1.4)), 0.04, 0, 1.06, Math.PI * 0.48, 0, 0.18), M.gem);
  return { gem: joint(sword, -0.14, 0, 1.30) };
}

// ---------------- 3. Emerald Moon Crescent Glaive (`arsenal.crescentGlaive`) ----------------
function buildCrescentGlaive({ sword, M, mesh, joint, cinemaFidelity }) {
  // Golden filigree polearm haft held balanced (z = -0.62..1.32)
  mesh(sword, limbGeometry({ length: 1.94, r0: 0.019, r1: 0.017, radial: 10, rings: 4, capSegs: 1 }).translate(0, 0, -0.62), M.trim);
  mesh(sword, place(ring(0.038, 0.038, 0.024, 14), 0, 0, 1.14), M.trim);

  // Sweeping Crescent Moon Halberd Blade (-X heavy arc) + central Spearhead (+Z)
  mesh(sword, mergeGeometries([
    spike(0.42, 0.030, [0, 0, 1.22], [0, 0, 1], [0, 1, 0], 0.0, 4, 0.38),
    sub(place(boxGeometry(0.24, 0.014, 0.18), -0.14, 0, 1.24, 0, 0.16, 0), 0),
    spike(0.34, 0.040, [-0.18, 0, 1.32], [-0.55, 0, 0.84], [1, 0, 0], -0.35, 4, 0.25),
    spike(0.36, 0.040, [-0.20, 0, 1.14], [-0.62, 0, -0.78], [-1, 0, 0], -0.35, 4, 0.25),
  ]), M.blade);
  mesh(sword, mergeGeometries([
    spike(0.32, 0.014, [-0.19, 0, 1.34], [-0.56, 0, 0.82], [1, 0, 0], -0.35, 4, 0.22),
    spike(0.34, 0.014, [-0.21, 0, 1.12], [-0.64, 0, -0.76], [-1, 0, 0], -0.35, 4, 0.22),
    spike(0.40, 0.016, [0, 0, 1.26], [0, 0, 1], [0, 1, 0], 0.0, 4, 0.32),
  ]), M.bladeTip);

  // Glowing Emerald Crescent Core & Dangling Emerald Gems
  const cg = [
    starGeometry(0.032, 0.044, 0.014, 0.026, 0.008).translate(-0.08, 0, 1.22),
    place(kiteGeometry(0.022, 0.022, 0.048), -0.22, 0, 0.98, 0.15, 0, 0),
    place(kiteGeometry(0.018, 0.018, 0.042), 0.08, 0, 1.04, -0.15, 0, 0),
  ];
  if (cinemaFidelity) {
    cg.push(ring(0.068, 0.068, 0.010, 18).translate(-0.08, 0, 1.22));
  }
  mesh(sword, mergeGeometries(cg), M.gem);
  return { gem: joint(sword, -0.08, 0, 1.22) };
}

// ---------------- 4. Emerald Runecrest Double Axe (`arsenal.emeraldAxe`) ----------------
function buildEmeraldAxe({ sword, M, mesh, joint, cinemaFidelity }) {
  // Heavy forged pole-shaft + pommel spike
  mesh(sword, limbGeometry({ length: 1.84, r0: 0.024, r1: 0.021, radial: 10, rings: 3, capSegs: 1 }).translate(0, 0, -0.52), M.armor);
  mesh(sword, place(kiteGeometry(0.032, 0.032, 0.068, { zNeg: 1.6 }), 0, 0, -0.54), M.trim);
  // Central spearhead pike finial
  mesh(sword, spike(0.30, 0.024, [0, 0, 1.16], [0, 0, 1], [0, 1, 0], 0, 4, 0.42), M.blade);

  // Symmetrical Double-Bitted Crescent Axe Heads (±X)
  const axeBodies = [];
  const axeEdges = [];
  for (const s of [-1, 1]) {
    axeBodies.push(sub(place(boxGeometry(0.26, 0.022, 0.22), s * 0.15, 0, 1.12), 0));
    axeBodies.push(spike(0.28, 0.042, [s * 0.22, 0, 1.20], [s * 0.62, 0, 0.78], [-s, 0, 0], -0.25, 4, 0.22));
    axeBodies.push(spike(0.28, 0.042, [s * 0.22, 0, 1.04], [s * 0.62, 0, -0.78], [s, 0, 0], -0.25, 4, 0.22));
    axeEdges.push(sub(place(boxGeometry(0.050, 0.012, 0.40), s * 0.32, 0, 1.12), s > 0 ? 1 : 0));
    axeEdges.push(spike(0.26, 0.014, [s * 0.24, 0, 1.22], [s * 0.64, 0, 0.76], [-s, 0, 0], -0.25, 4, 0.20));
    axeEdges.push(spike(0.26, 0.014, [s * 0.24, 0, 1.02], [s * 0.64, 0, -0.76], [s, 0, 0], -0.25, 4, 0.20));
  }
  mesh(sword, mergeGeometries(axeBodies), M.blade);
  mesh(sword, mergeGeometries(axeEdges), M.bladeTip);

  // Glowing Emerald Center Cross & Blade Rune Inlays
  const ag = [
    starGeometry(0.052, 0.052, 0.018, 0.036, 0.008).translate(0, 0, 1.12),
    place(boxGeometry(0.13, 0.026, 0.024), -0.19, 0, 1.12),
    place(boxGeometry(0.13, 0.026, 0.024), 0.19, 0, 1.12),
  ];
  if (cinemaFidelity) {
    ag.push(starGeometry(0.024, 0.036, 0.010, 0.024, 0.006).translate(-0.24, 0, 1.12));
    ag.push(starGeometry(0.024, 0.036, 0.010, 0.024, 0.006).translate(0.24, 0, 1.12));
  }
  mesh(sword, mergeGeometries(ag), M.gem);
  return { gem: joint(sword, 0, 0, 1.12) };
}

// ---------------- 5. Cosmic Hourglass Trident Staff (`arsenal.cosmicStaff`) ----------------
function buildCosmicStaff({ sword, M, mesh, joint, cinemaFidelity }) {
  // Balanced golden astronomical shaft (z = -0.62..1.06)
  mesh(sword, limbGeometry({ length: 1.68, r0: 0.017, r1: 0.015, radial: 10, rings: 3, capSegs: 1 }).translate(0, 0, -0.62), M.trim);
  mesh(sword, place(kiteGeometry(0.026, 0.026, 0.06, { zNeg: 1.5 }), 0, 0, -0.64), M.trim);

  // Outer Clockwork Astronomical Gear Ring + Crescent Cradle around z = 1.20
  const gearParts = [
    place(ring(0.155, 0.155, 0.018, 24), 0, 0, 1.20),
    place(ring(0.105, 0.105, 0.014, 18), 0, 0, 1.20),
    place(boxGeometry(0.34, 0.022, 0.028), 0, 0, 1.04),
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    gearParts.push(place(boxGeometry(0.022, 0.016, 0.026), Math.cos(a) * 0.168, 0, 1.20 + Math.sin(a) * 0.168, 0, -a, 0));
  }
  mesh(sword, mergeGeometries(gearParts), M.trim);

  // Glowing Cosmic Sapphire Hourglass Core at center + astrolabe bob
  mesh(sword, mergeGeometries([
    place(kiteGeometry(0.042, 0.032, 0.060), 0, 0, 1.26),
    place(kiteGeometry(0.042, 0.032, 0.060), 0, 0, 1.14),
    place(kiteGeometry(0.020, 0.020, 0.040), 0, 0, 0.94),
  ]), M.gem);

  // Gleaming Three-Pronged Trident Spearhead (z = 1.34..1.72)
  mesh(sword, mergeGeometries([
    spike(0.38, 0.022, [0, 0, 1.34], [0, 0, 1], [0, 1, 0], 0, 4, 0.45),
    spike(0.28, 0.018, [-0.10, 0, 1.30], [-0.08, 0, 0.99], [0, 1, 0], 0.14, 4, 0.45),
    spike(0.28, 0.018, [0.10, 0, 1.30], [0.08, 0, 0.99], [0, 1, 0], 0.14, 4, 0.45),
  ]), M.bladeTip);
  if (cinemaFidelity) {
    // Phase 3 suspended astronomical astrolabe pendulum charm + second clockwork gear
    mesh(sword, place(ring(0.042, 0.042, 0.010, 16), 0.16, 0, 0.94), M.trim);
    mesh(sword, place(kiteGeometry(0.018, 0.036, 0.016), 0.16, 0, 0.86), M.gem);
  }
  return { gem: joint(sword, 0, 0, 1.20) };
}

// ---------------- 6. Celestial Winged Crystal Bow (`arsenal.celestialBow`) ----------------
function buildCelestialBow({ sword, arms, M, mesh, joint, cinemaFidelity }) {
  // Sculpted Recurve Bow on the LEFT hand (`arms.L.wrist`): upright Y arch curving gracefully backward
  const wj = arms?.L?.wrist ?? arms?.L?.fore;
  if (wj) {
    const bowGold = mergeGeometries([
      sub(place(boxGeometry(0.032, 0.24, 0.042), 0, 0, 0.03), 0),
      // Upper arched recurve limb (+Y)
      sub(place(boxGeometry(0.024, 0.34, 0.032), 0, 0.26, -0.04, 0.36, 0, 0), 1),
      spike(0.34, 0.016, [0, 0.40, -0.10], [0, 0.85, -0.52], [0, 0, 1], 0.30, 5, 0.65),
      // Lower arched recurve limb (-Y)
      sub(place(boxGeometry(0.024, 0.34, 0.032), 0, -0.26, -0.04, -0.36, 0, 0), 1),
      spike(0.34, 0.016, [0, -0.40, -0.10], [0, -0.85, -0.52], [0, 0, 1], 0.30, 5, 0.65),
    ]);
    mesh(wj, bowGold, M.trim);

    // Sculpted White Celestial Angel Wing Feathers sweeping off both limbs
    const wings = mergeGeometries([
      wedge(0.28, 0.045, [0.01, 0.22, -0.02], [0, 0.62, -0.78], [0, 1, 0], 0.22),
      wedge(0.22, 0.036, [0.01, 0.32, -0.06], [0, 0.55, -0.84], [0, 1, 0], 0.20),
      wedge(0.28, 0.045, [0.01, -0.22, -0.02], [0, -0.62, -0.78], [0, -1, 0], 0.22),
      wedge(0.22, 0.036, [0.01, -0.32, -0.06], [0, -0.55, -0.84], [0, -1, 0], 0.20),
    ]);
    mesh(wj, wings, M.bevel);

    // Blazing Sapphire Star Crest + Limb Drops + Luminous Bowstring
    const gems = [
      starGeometry(0.028, 0.044, 0.014, 0.044, 0.008).translate(0, 0, 0.065),
      place(kiteGeometry(0.014, 0.038, 0.014), 0, 0.58, -0.24),
      place(kiteGeometry(0.014, 0.038, 0.014), 0, -0.58, -0.24),
    ];
    if (cinemaFidelity) {
      gems.push(starGeometry(0.018, 0.026, 0.010, 0.026, 0.006).translate(0, 0.34, -0.06));
      gems.push(starGeometry(0.018, 0.026, 0.010, 0.026, 0.006).translate(0, -0.34, -0.06));
    }
    mesh(wj, mergeGeometries(gems), M.gem);
    mesh(wj, strapGeometry([0, 0.66, -0.25], [0, -0.66, -0.25], 0.008, 0.008, [1, 0, 0]), M.bladeTip);
  }

  // Nocked Starlight Crystal Arrow in RIGHT drawing hand (`sword` joint, along +Z)
  mesh(sword, limbGeometry({ length: 1.06, r0: 0.010, r1: 0.009, radial: 6, rings: 2, capSegs: 1 }).translate(0, 0, -0.10), M.blade);
  mesh(sword, mergeGeometries([
    spike(0.24, 0.024, [0, 0, 0.96], [0, 0, 1], [0, 1, 0], 0, 4, 0.35),
    wedge(0.14, 0.024, [0, 0, -0.02], [0, 0.25, -0.96], [0, 1, 0], 0.05),
    wedge(0.14, 0.024, [0, 0, -0.02], [0, -0.25, -0.96], [0, -1, 0], 0.05),
  ]), M.bladeTip);
  mesh(sword, starGeometry(0.024, 0.040, 0.010, 0.020, 0.006).translate(0, 0, 0.98), M.gem);
  return { gem: joint(sword, 0, 0, 0.98) };
}

export const LEGENDARY_WEAPONS = Object.freeze({
  purpleGreatsword: Object.freeze({
    category: 'greatsword',
    style: 'purpleGreatsword',
    summary: '+32% DMG · +48% Poise · Void Flame Wave',
    speedMult: 0.80,
    dmgMult: 1.32,
    poiseMult: 1.48,
    reachAdd: 0.34,
    critMultBonus: 0.14,
    guardCrushBonus: 0.25,
    wave: Object.freeze({
      speed: 20, range: 14, damage: 34, poise: 30, splash: 0.85,
      glyph: '^', color: Object.freeze([1.45, 0.45, 2.55]),
    }),
    trailColor: LEGENDARY_PALETTES.purpleGreatsword.trailPal.core,
    trailPal: LEGENDARY_PALETTES.purpleGreatsword.trailPal,
    palette: LEGENDARY_PALETTES.purpleGreatsword,
  }),
  reaperScythe: Object.freeze({
    category: 'polearm',
    style: 'scythe',
    summary: '+24% DMG · +42cm Reach · Soul Reap Drain & Void Vortex',
    speedMult: 0.94,
    dmgMult: 1.24,
    poiseMult: 1.18,
    reachAdd: 0.42,
    critMultBonus: 0.25,
    lifesteal: Object.freeze({ ratio: 0.12, min: 3, max: 14, killBonus: 6 }),
    slamAoE: Object.freeze({
      radius: 3.3, damage: 38, poise: 30, kind: 'gravity', color: Object.freeze([1.45, 0.45, 2.55]),
    }),
    trailColor: LEGENDARY_PALETTES.reaperScythe.trailPal.core,
    trailPal: LEGENDARY_PALETTES.reaperScythe.trailPal,
    palette: LEGENDARY_PALETTES.reaperScythe,
  }),
  crescentGlaive: Object.freeze({
    category: 'polearm',
    style: 'glaive',
    summary: '+20% DMG · +44cm Reach · Emerald Crescent Wave',
    speedMult: 0.98,
    dmgMult: 1.20,
    poiseMult: 1.26,
    reachAdd: 0.44,
    critMultBonus: 0.12,
    wave: Object.freeze({
      speed: 22, range: 15, damage: 32, poise: 26, splash: 0.80,
      glyph: ')', color: Object.freeze([0.55, 2.05, 1.05]),
    }),
    trailColor: LEGENDARY_PALETTES.crescentGlaive.trailPal.core,
    trailPal: LEGENDARY_PALETTES.crescentGlaive.trailPal,
    palette: LEGENDARY_PALETTES.crescentGlaive,
  }),
  emeraldAxe: Object.freeze({
    category: 'greatsword',
    style: 'greataxe',
    summary: '+38% DMG · +62% Poise · Rune Seismic Shatter',
    speedMult: 0.78,
    dmgMult: 1.38,
    poiseMult: 1.62,
    reachAdd: 0.24,
    critMultBonus: 0.16,
    guardCrushBonus: 0.35,
    slamAoE: Object.freeze({
      radius: 3.6, damage: 46, poise: 44, kind: 'earthshatter', color: Object.freeze([0.35, 2.25, 0.85]),
    }),
    trailColor: LEGENDARY_PALETTES.emeraldAxe.trailPal.core,
    trailPal: LEGENDARY_PALETTES.emeraldAxe.trailPal,
    palette: LEGENDARY_PALETTES.emeraldAxe,
  }),
  cosmicStaff: Object.freeze({
    category: 'mage',
    style: 'tridentStaff',
    summary: 'Cosmic Orbs + Trident Thrusts · Time-Nova Heavy',
    speedMult: 0.96,
    dmgMult: 1.05,
    poiseMult: 1.12,
    reachAdd: 0.44,
    spiritMult: 1.35,
    caster: Object.freeze({
      kind: 'staff',
      boltDmg: 26,
      boltPoise: 20,
      heavyDmg: 42,
      heavyPoise: 34,
      cleaveDmg: Object.freeze([42, 86]),
      speed: 23,
      range: 23,
      splash: 0.95,
      piercing: true,
      spiritBonus: 5,
      glyphs: Object.freeze(['*', 'O', '+', '·']),
      color: Object.freeze([0.78, 1.55, 2.65]),
      colorEnd: Object.freeze([0.28, 0.65, 1.45]),
    }),
    slamAoE: Object.freeze({
      radius: 3.1, damage: 34, poise: 30, kind: 'gravity', color: Object.freeze([0.75, 1.65, 2.65]),
    }),
    trailColor: LEGENDARY_PALETTES.cosmicStaff.trailPal.core,
    trailPal: LEGENDARY_PALETTES.cosmicStaff.trailPal,
    palette: LEGENDARY_PALETTES.cosmicStaff,
  }),
  celestialBow: Object.freeze({
    category: 'bow',
    style: 'bow',
    summary: 'Starlight Crystal Arrows · Piercing Fan Volley',
    speedMult: 1.10,
    dmgMult: 0.95,
    poiseMult: 0.95,
    reachAdd: 0.10,
    spiritMult: 1.25,
    caster: Object.freeze({
      kind: 'bow',
      boltDmg: 24,
      boltPoise: 18,
      heavyDmg: 38,
      heavyPoise: 30,
      cleaveDmg: Object.freeze([38, 82]),
      speed: 32,
      range: 28,
      splash: 0.55,
      piercing: true,
      spiritBonus: 4,
      glyphs: Object.freeze(['>', '-', '*', '+']),
      color: Object.freeze([0.85, 1.72, 2.75]),
      colorEnd: Object.freeze([0.28, 0.72, 1.45]),
    }),
    trailColor: LEGENDARY_PALETTES.celestialBow.trailPal.core,
    trailPal: LEGENDARY_PALETTES.celestialBow.trailPal,
    palette: LEGENDARY_PALETTES.celestialBow,
  }),
});

export const LEGENDARY_WEAPON_ITEMS = Object.freeze([
  {
    id: 'arsenal.purpleGreatsword',
    slot: 'weapon',
    set: 'arsenal',
    param: 'voidgs',
    name: 'Abyssal Flame Greatsword',
    unlockHint: 'Available in Armory',
    summary: LEGENDARY_WEAPONS.purpleGreatsword.summary,
    dims: Object.freeze({ gripBack: 0.26, guard: 0.12, offGrip: 0.09, forte: 0.22, bladeBase: 0.16, gem: 0.12, steelTip: 1.64, drawnTip: 1.58, bladeTip: 1.84, width: 0.14 }),
    weapon: LEGENDARY_WEAPONS.purpleGreatsword,
    build: buildPurpleGreatsword,
  },
  {
    id: 'arsenal.reaperScythe',
    slot: 'weapon',
    set: 'arsenal',
    param: 'scythe',
    name: 'Ethereal Reaper Scythe',
    unlockHint: 'Available in Armory',
    summary: LEGENDARY_WEAPONS.reaperScythe.summary,
    dims: Object.freeze({ gripBack: 0.62, guard: 0.24, offGrip: 0.14, forte: 0.45, bladeBase: 0.45, gem: 1.30, steelTip: 1.68, drawnTip: 1.62, bladeTip: 1.92, width: 0.34 }),
    weapon: LEGENDARY_WEAPONS.reaperScythe,
    build: buildReaperScythe,
  },
  {
    id: 'arsenal.crescentGlaive',
    slot: 'weapon',
    set: 'arsenal',
    param: 'glaive',
    name: 'Emerald Moon Glaive',
    unlockHint: 'Available in Armory',
    summary: LEGENDARY_WEAPONS.crescentGlaive.summary,
    dims: Object.freeze({ gripBack: 0.62, guard: 0.22, offGrip: 0.14, forte: 0.48, bladeBase: 0.48, gem: 1.22, steelTip: 1.72, drawnTip: 1.66, bladeTip: 1.94, width: 0.26 }),
    weapon: LEGENDARY_WEAPONS.crescentGlaive,
    build: buildCrescentGlaive,
  },
  {
    id: 'arsenal.emeraldAxe',
    slot: 'weapon',
    set: 'arsenal',
    param: 'axe',
    name: 'Emerald Runecrest Double Axe',
    unlockHint: 'Available in Armory',
    summary: LEGENDARY_WEAPONS.emeraldAxe.summary,
    dims: Object.freeze({ gripBack: 0.52, guard: 0.20, offGrip: 0.12, forte: 0.36, bladeBase: 0.36, gem: 1.12, steelTip: 1.54, drawnTip: 1.48, bladeTip: 1.74, width: 0.38 }),
    weapon: LEGENDARY_WEAPONS.emeraldAxe,
    build: buildEmeraldAxe,
  },
  {
    id: 'arsenal.cosmicStaff',
    slot: 'weapon',
    set: 'arsenal',
    param: 'trident',
    name: 'Cosmic Hourglass Staff',
    unlockHint: 'Available in Armory',
    summary: LEGENDARY_WEAPONS.cosmicStaff.summary,
    dims: Object.freeze({ gripBack: 0.62, guard: 0.24, offGrip: 0.14, forte: 0.50, bladeBase: 0.50, gem: 1.20, steelTip: 1.78, drawnTip: 1.72, bladeTip: 1.94, width: 0.16 }),
    weapon: LEGENDARY_WEAPONS.cosmicStaff,
    build: buildCosmicStaff,
  },
  {
    id: 'arsenal.celestialBow',
    slot: 'weapon',
    set: 'arsenal',
    param: 'bow',
    name: 'Celestial Winged Bow',
    unlockHint: 'Available in Armory',
    summary: LEGENDARY_WEAPONS.celestialBow.summary,
    dims: Object.freeze({ gripBack: 0.10, guard: 0.08, offGrip: 0.08, forte: 0.16, bladeBase: 0.12, gem: 0.98, steelTip: 1.24, drawnTip: 1.20, bladeTip: 1.55, width: 0.05 }),
    weapon: LEGENDARY_WEAPONS.celestialBow,
    build: buildCelestialBow,
  },
]);

export const LEGENDARY_WEAPON_PARAM = Object.freeze({
  voidgs: 'arsenal.purpleGreatsword',
  scythe: 'arsenal.reaperScythe',
  glaive: 'arsenal.crescentGlaive',
  axe: 'arsenal.emeraldAxe',
  trident: 'arsenal.cosmicStaff',
  bow: 'arsenal.celestialBow',
});
